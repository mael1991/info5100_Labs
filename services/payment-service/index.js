const express = require('express');
const mongoose = require('mongoose');
const amqp = require('amqplib');
const cors = require('cors');
require('dotenv').config();
const { computeSplitAmounts } = require('./utils');

const app = express();
app.use(express.json());
app.use(cors());
app.use((req, res, next) => {
    const rid = req.headers['x-request-id'] || '';
    if (rid) res.setHeader('x-request-id', rid);
    console.log(JSON.stringify({ ts: new Date().toISOString(), rid, method: req.method, path: req.path }));
    next();
});

const PORT = process.env.PORT || 4005;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/payment_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'payment-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('Payment Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const paymentSchema = new mongoose.Schema({
    orderId: { type: String, required: true, unique: true },
    buyerId: { type: String, required: true },
    totalAmount: { type: Number, required: true },
    status: {
        type: String,
        enum: ['held_in_escrow', 'released_to_seller', 'refunded', 'failed'],
        default: 'held_in_escrow'
    },
    items: [{
        productId: String,
        sellerId: String,
        qty: Number,
        price: Number
    }],
    splits: [{
        sellerId: String,
        amount: Number,
        released: { type: Boolean, default: false }
    }]
}, { timestamps: true });

const Payment = mongoose.model('Payment', paymentSchema);

const processedEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true, index: true },
    routingKey: { type: String, required: true }
}, { timestamps: true });

const ProcessedEvent = mongoose.model('PaymentProcessedEvent', processedEventSchema);

let channel;

function publishEvent(routingKey, payload, options = {}) {
    if (!channel) {
        return;
    }

    const messageId = options.messageId || `${SERVICE_NAME}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const body = {
        eventId: messageId,
        source: SERVICE_NAME,
        timestamp: new Date().toISOString(),
        ...payload
    };

    channel.publish(
        EVENT_EXCHANGE,
        routingKey,
        Buffer.from(JSON.stringify(body)),
        {
            persistent: true,
            contentType: 'application/json',
            messageId,
            headers: options.headers || {}
        }
    );
}

async function handleEscrowHold(orderEvent) {
    const existing = await Payment.findOne({ orderId: orderEvent.orderId });
    if (existing) {
        return;
    }

    const payment = new Payment({
        orderId: orderEvent.orderId,
        buyerId: orderEvent.buyerId,
        totalAmount: orderEvent.totalAmount,
        status: 'held_in_escrow',
        items: orderEvent.items || [],
        splits: computeSplitAmounts(orderEvent.items)
    });

    await payment.save();

    publishEvent('payment.captured', {
        orderId: payment.orderId,
        items: payment.items,
        status: 'captured'
    });
}

async function releaseFunds(orderId, sellerId) {
    const payment = await Payment.findOne({ orderId });
    if (!payment) {
        return;
    }

    const split = payment.splits.find((s) => s.sellerId === sellerId);
    if (!split || split.released) {
        return;
    }

    split.released = true;
    if (payment.splits.every((s) => s.released)) {
        payment.status = 'released_to_seller';
    }

    await payment.save();
}

async function connectRabbitMQ() {
    try {
        const connection = await amqp.connect(RABBITMQ_URL);
        channel = await connection.createChannel();
        await channel.assertExchange(EVENT_EXCHANGE, 'topic', { durable: true });
        await channel.assertExchange(RETRY_EXCHANGE, 'topic', { durable: true });
        await channel.assertExchange(DLX_EXCHANGE, 'topic', { durable: true });

        await channel.assertQueue(CONSUMER_QUEUE, { durable: true });
        await channel.assertQueue(RETRY_QUEUE, {
            durable: true,
            arguments: {
                'x-dead-letter-exchange': EVENT_EXCHANGE
            }
        });
        await channel.assertQueue(DLQ_QUEUE, { durable: true });

        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'order.placed');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'shipment.delivered');
        await channel.bindQueue(RETRY_QUEUE, RETRY_EXCHANGE, '#');
        await channel.bindQueue(DLQ_QUEUE, DLX_EXCHANGE, '#');

        await channel.prefetch(20);

        channel.consume(CONSUMER_QUEUE, async (msg) => {
            if (!msg) {
                return;
            }

            const routingKey = msg.fields.routingKey;
            const retryCount = Number(msg.properties?.headers?.['x-retry-count'] || 0);
            const messageId = msg.properties?.messageId;

            try {
                const event = JSON.parse(msg.content.toString());

                if (messageId) {
                    const processed = await ProcessedEvent.findOne({ eventId: messageId });
                    if (processed) {
                        channel.ack(msg);
                        return;
                    }
                }

                if (routingKey === 'order.placed') {
                    await handleEscrowHold(event);
                }
                if (routingKey === 'shipment.delivered') {
                    await releaseFunds(event.orderId, event.sellerId);
                }

                if (messageId) {
                    await ProcessedEvent.create({ eventId: messageId, routingKey });
                }
            } catch (error) {
                console.error('payment-service event handling failed:', error.message);

                if (retryCount < MAX_RETRIES) {
                    channel.publish(RETRY_EXCHANGE, routingKey, msg.content, {
                        persistent: true,
                        contentType: msg.properties.contentType || 'application/json',
                        messageId: messageId || `${SERVICE_NAME}-retry-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                        expiration: String(RETRY_DELAY_MS),
                        headers: {
                            ...(msg.properties.headers || {}),
                            'x-retry-count': retryCount + 1,
                            'x-last-error': error.message
                        }
                    });
                } else {
                    channel.publish(DLX_EXCHANGE, `${routingKey}.failed`, msg.content, {
                        persistent: true,
                        contentType: msg.properties.contentType || 'application/json',
                        messageId: messageId || `${SERVICE_NAME}-dlq-${Date.now()}-${Math.random().toString(16).slice(2)}`,
                        headers: {
                            ...(msg.properties.headers || {}),
                            'x-retry-count': retryCount,
                            'x-last-error': error.message
                        }
                    });
                }
            }

            channel.ack(msg);
        });

        console.log('Payment Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'payment-service' });
});

app.get('/:orderId', async (req, res) => {
    try {
        const payment = await Payment.findOne({ orderId: req.params.orderId });
        if (!payment) {
            return res.status(404).json({ error: 'Payment not found' });
        }

        res.json(payment);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch payment info' });
    }
});

app.listen(PORT, () => {
    console.log(`Payment Service listening on port ${PORT}`);
});
