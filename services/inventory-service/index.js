const express = require('express');
const mongoose = require('mongoose');
const amqp = require('amqplib');
const cors = require('cors');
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

const PORT = process.env.PORT || 4004;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/inventory_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'inventory-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('Inventory Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const inventorySchema = new mongoose.Schema({
    productId: { type: String, required: true, unique: true },
    sellerId: { type: String, required: true, index: true },
    quantity: { type: Number, default: 0 },
    reserved: { type: Number, default: 0 },
    lowStockThreshold: { type: Number, default: 3 }
}, { timestamps: true });

inventorySchema.virtual('available').get(function available() {
    return this.quantity - this.reserved;
});

const Inventory = mongoose.model('Inventory', inventorySchema);

const processedEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true, index: true },
    routingKey: { type: String, required: true }
}, { timestamps: true });

const ProcessedEvent = mongoose.model('InventoryProcessedEvent', processedEventSchema);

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

async function emitLowStockIfNeeded(inventoryDoc) {
    if (!channel || !inventoryDoc) {
        return;
    }

    const available = inventoryDoc.quantity - inventoryDoc.reserved;
    if (available <= inventoryDoc.lowStockThreshold) {
        publishEvent('inventory.stock_low', {
            productId: inventoryDoc.productId,
            sellerId: inventoryDoc.sellerId,
            available,
            threshold: inventoryDoc.lowStockThreshold
        });
    }
}

async function reserveStock(productId, qty) {
    const inventory = await Inventory.findOneAndUpdate(
        {
            productId,
            $expr: { $gte: [{ $subtract: ['$quantity', '$reserved'] }, qty] }
        },
        { $inc: { reserved: qty } },
        { new: true }
    );

    if (!inventory) {
        throw new Error(`Insufficient stock for ${productId}`);
    }

    await emitLowStockIfNeeded(inventory);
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
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'order.cancelled');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'product.created');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'payment.captured');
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
                    for (const item of event.items) {
                        await reserveStock(item.productId, item.qty);
                    }
                }

                if (routingKey === 'order.cancelled') {
                    for (const item of event.items) {
                        await Inventory.findOneAndUpdate({ productId: item.productId }, { $inc: { reserved: -item.qty } });
                    }
                }

                if (routingKey === 'payment.captured') {
                    // Commit the reservation: deduct from both quantity and reserved
                    const items = event.items || [];
                    for (const item of items) {
                        await Inventory.findOneAndUpdate(
                            { productId: item.productId },
                            { $inc: { quantity: -item.qty, reserved: -item.qty } }
                        );
                    }
                }

                if (routingKey === 'product.created') {
                    await Inventory.findOneAndUpdate(
                        { productId: event.productId },
                        {
                            productId: event.productId,
                            sellerId: event.sellerId,
                            quantity: event.quantity || 0,
                            reserved: 0,
                            lowStockThreshold: event.lowStockThreshold || 3
                        },
                        { upsert: true, new: true, setDefaultsOnInsert: true }
                    );
                }

                if (messageId) {
                    await ProcessedEvent.create({ eventId: messageId, routingKey });
                }
            } catch (error) {
                console.error('inventory-service event handling failed:', error.message);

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

        console.log('Inventory Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'inventory-service' });
});

app.post('/update', async (req, res) => {
    try {
        const sellerStoreId = req.headers['x-user-store-id'];
        const { productId, quantity, lowStockThreshold } = req.body;

        if (!sellerStoreId || typeof sellerStoreId !== 'string' || sellerStoreId.length > 128) {
            return res.status(401).json({ error: 'Unauthorized: Missing seller store id' });
        }

        if (typeof productId !== 'string' || !productId.trim() || productId.length > 128) {
            return res.status(400).json({ error: 'productId is required' });
        }

        const parsedQuantity = Number(quantity);
        if (!Number.isInteger(parsedQuantity) || parsedQuantity < 0 || parsedQuantity > 1_000_000) {
            return res.status(400).json({ error: 'productId and quantity are required' });
        }

        if (lowStockThreshold !== undefined) {
            const parsedThreshold = Number(lowStockThreshold);
            if (!Number.isInteger(parsedThreshold) || parsedThreshold < 0 || parsedThreshold > 10_000) {
                return res.status(400).json({ error: 'Invalid lowStockThreshold' });
            }
        }

        const inventory = await Inventory.findOneAndUpdate(
            { productId },
            {
                productId,
                sellerId: sellerStoreId,
                quantity: parsedQuantity,
                ...(lowStockThreshold ? { lowStockThreshold: Number(lowStockThreshold) } : {})
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        await emitLowStockIfNeeded(inventory);
        res.json(inventory);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update stock' });
    }
});

app.get('/:productId', async (req, res) => {
    try {
        const inventory = await Inventory.findOne({ productId: req.params.productId });
        if (!inventory) {
            return res.status(404).json({ error: 'Inventory not found' });
        }

        res.json({
            ...inventory.toObject(),
            available: inventory.quantity - inventory.reserved
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch stock' });
    }
});

app.listen(PORT, () => {
    console.log(`Inventory Service listening on port ${PORT}`);
});
