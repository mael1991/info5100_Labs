const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const amqp = require('amqplib');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());
app.use((req, res, next) => {
    const rid = req.headers['x-request-id'] || '';
    if (rid) res.setHeader('x-request-id', rid);
    console.log(JSON.stringify({ ts: new Date().toISOString(), rid, method: req.method, path: req.path }));
    next();
});

const PORT = process.env.PORT || 4011;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/analytics_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'analytics-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('Analytics Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const eventSchema = new mongoose.Schema({
    eventType: { type: String, index: true },
    payload: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now }
});

const AnalyticsEvent = mongoose.model('AnalyticsEvent', eventSchema);

const processedEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true, index: true },
    routingKey: { type: String, required: true }
}, { timestamps: true });

const ProcessedEvent = mongoose.model('AnalyticsProcessedEvent', processedEventSchema);

let channel;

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
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'payment.captured');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'shipment.delivered');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'inventory.stock_low');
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
                const payload = JSON.parse(msg.content.toString());

                if (messageId) {
                    const processed = await ProcessedEvent.findOne({ eventId: messageId });
                    if (processed) {
                        channel.ack(msg);
                        return;
                    }
                }

                await AnalyticsEvent.create({
                    eventType: routingKey,
                    payload
                });

                if (messageId) {
                    await ProcessedEvent.create({ eventId: messageId, routingKey });
                }
            } catch (error) {
                console.error('analytics-service event handling failed:', error.message);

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

        console.log('Analytics Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

function requireAnalyticsRole(req, res, next) {
    const role = req.headers['x-user-role'];
    if (!['seller', 'admin'].includes(role)) {
        return res.status(403).json({ error: 'Forbidden' });
    }

    next();
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'analytics-service' });
});

app.get('/stats', requireAnalyticsRole, async (req, res) => {
    try {
        const pipeline = [
            {
                $group: {
                    _id: '$eventType',
                    count: { $sum: 1 }
                }
            },
            { $sort: { count: -1 } }
        ];

        const eventVolume = await AnalyticsEvent.aggregate(pipeline);
        const totalOrders = await AnalyticsEvent.countDocuments({ eventType: 'order.placed' });

        res.json({
            totalOrders,
            eventVolume
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to calculate stats' });
    }
});

app.get('/admin/stats', async (req, res) => {
    try {
        const role = req.headers['x-user-role'];
        if (role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const daily = await AnalyticsEvent.aggregate([
            {
                $group: {
                    _id: {
                        y: { $year: '$createdAt' },
                        m: { $month: '$createdAt' },
                        d: { $dayOfMonth: '$createdAt' }
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { '_id.y': -1, '_id.m': -1, '_id.d': -1 } },
            { $limit: 30 }
        ]);

        res.json({ daily });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch admin stats' });
    }
});

app.listen(PORT, () => {
    console.log(`Analytics Service listening on port ${PORT}`);
});
