const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const amqp = require('amqplib');
require('dotenv').config();
const { isNonEmptyString, isSafeNumber, validateImages, sanitizeProductInput } = require('./utils');

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
    const rid = req.headers['x-request-id'] || '';
    if (rid) res.setHeader('x-request-id', rid);
    console.log(JSON.stringify({ ts: new Date().toISOString(), rid, method: req.method, path: req.path }));
    next();
});

const PORT = process.env.PORT || 4002;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/catalog_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'catalog-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('Catalog Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const productSchema = new mongoose.Schema({
    sellerId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: { type: String, required: true, index: true },
    price: { type: Number, required: true },
    images: [{ type: String }],
    attributes: { type: Map, of: mongoose.Schema.Types.Mixed, default: {} },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    status: { type: String, enum: ['active', 'paused', 'deleted'], default: 'active' }
}, { timestamps: true });

productSchema.index({ title: 'text', description: 'text' });

const Product = mongoose.model('Product', productSchema);

const processedEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true, index: true },
    routingKey: { type: String, required: true }
}, { timestamps: true });

const ProcessedEvent = mongoose.model('CatalogProcessedEvent', processedEventSchema);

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

        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'review.approved');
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

                if (routingKey === 'review.approved') {
                    const product = await Product.findById(event.productId);
                    if (product) {
                        const newCount = product.ratingCount + 1;
                        product.avgRating = ((product.avgRating * product.ratingCount) + event.rating) / newCount;
                        product.ratingCount = newCount;
                        await product.save();
                    }
                }

                if (messageId) {
                    await ProcessedEvent.create({ eventId: messageId, routingKey });
                }
            } catch (error) {
                console.error('catalog-service event handling failed:', error.message);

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

        console.log('Catalog Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'catalog-service' });
});

app.get('/', async (req, res) => {
    try {
        const { category, q, minPrice, maxPrice, sellerId } = req.query;
        const query = { status: 'active' };

        if (sellerId) {
            query.sellerId = sellerId;
        }

        if (category) {
            query.category = category;
        }

        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) {
                query.price.$gte = Number(minPrice);
            }
            if (maxPrice) {
                query.price.$lte = Number(maxPrice);
            }
        }

        let products;
        if (q) {
            products = await Product.find({ ...query, $text: { $search: q } }, { score: { $meta: 'textScore' } })
                .sort({ score: { $meta: 'textScore' } });
        } else {
            products = await Product.find(query).sort({ createdAt: -1 });
        }

        res.json(products);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

app.get('/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product || product.status === 'deleted') {
            return res.status(404).json({ error: 'Product not found' });
        }

        res.json(product);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch product' });
    }
});

app.post('/', async (req, res) => {
    try {
        const sellerId = req.headers['x-user-store-id'];
        const userRole = req.headers['x-user-role'];

        if (userRole !== 'seller' || !sellerId) {
            return res.status(403).json({ error: 'Only sellers can create products' });
        }

        const sanitized = sanitizeProductInput(req.body, false);
        if (!sanitized) {
            return res.status(400).json({ error: 'Invalid product payload' });
        }

        const product = await Product.create({
            ...sanitized.product,
            sellerId
        });

        publishEvent('product.created', {
            productId: String(product._id),
            sellerId: product.sellerId,
            quantity: sanitized.initialQuantity,
            lowStockThreshold: sanitized.lowStockThreshold,
            title: product.title,
            description: product.description,
            category: product.category,
            price: product.price,
            status: product.status
        });

        res.status(201).json(product);
    } catch (error) {
        res.status(400).json({ error: 'Failed to create product', details: error.message });
    }
});

app.put('/:id', async (req, res) => {
    try {
        const sellerId = req.headers['x-user-store-id'];
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }

        if (product.sellerId !== sellerId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const sanitized = sanitizeProductInput(req.body, true);
        if (!sanitized || Object.keys(sanitized.product).length === 0) {
            return res.status(400).json({ error: 'Invalid product update payload' });
        }

        Object.assign(product, sanitized.product);
        await product.save();

        publishEvent('product.updated', {
            productId: String(product._id),
            sellerId: product.sellerId,
            title: product.title,
            description: product.description,
            category: product.category,
            price: product.price,
            status: product.status
        });

        res.json(product);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update product' });
    }
});

app.delete('/:id', async (req, res) => {
    try {
        const sellerId = req.headers['x-user-store-id'];
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }

        if (product.sellerId !== sellerId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        product.status = 'deleted';
        await product.save();

        publishEvent('product.deleted', { productId: String(product._id) });

        res.json({ message: 'Product deleted' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

app.listen(PORT, () => {
    console.log(`Catalog Service listening on port ${PORT}`);
});
