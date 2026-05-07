const express = require('express');
const mongoose = require('mongoose');
const amqp = require('amqplib');
const axios = require('axios');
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

const PORT = process.env.PORT || 4006;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/review_db?authSource=admin';
const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:4003';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'review-service';

mongoose.connect(MONGO_URI)
    .then(() => console.log('Review Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const reviewSchema = new mongoose.Schema({
    productId: { type: String, required: true, index: true },
    buyerId: { type: String, required: true, index: true },
    orderId: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    body: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'flagged'], default: 'pending' }
}, { timestamps: true });

const Review = mongoose.model('Review', reviewSchema);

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
        console.log('Review Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

async function validateDeliveredPurchase(orderId, buyerId, productId) {
    const response = await axios.get(`${ORDER_SERVICE_URL}/${orderId}`, {
        headers: {
            'x-user-id': buyerId,
            'x-user-role': 'buyer'
        }
    });

    const order = response.data;
    const ownsOrder = order.buyerId === buyerId;
    const delivered = order.status === 'delivered';
    const containsProduct = Array.isArray(order.items) && order.items.some((i) => i.productId === productId);

    return ownsOrder && delivered && containsProduct;
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'review-service' });
});

app.post('/', async (req, res) => {
    try {
        const buyerId = req.headers['x-user-id'];
        if (!buyerId) {
            return res.status(401).json({ error: 'Unauthorized: Missing User ID' });
        }

        const { productId, orderId, rating, body } = req.body;
        if (!productId || !orderId || !rating) {
            return res.status(400).json({ error: 'productId, orderId, rating are required' });
        }

        const isVerified = await validateDeliveredPurchase(orderId, buyerId, productId);
        if (!isVerified) {
            return res.status(403).json({ error: 'Review requires delivered verified purchase' });
        }

        const existing = await Review.findOne({ buyerId, orderId, productId });
        if (existing) {
            return res.status(409).json({ error: 'Review already exists for this order item' });
        }

        const review = await Review.create({
            productId,
            buyerId,
            orderId,
            rating,
            body,
            status: 'pending'
        });

        res.status(201).json({ message: 'Review submitted for moderation', review });
    } catch (error) {
        res.status(500).json({ error: 'Failed to submit review', details: error.message });
    }
});

app.get('/:productId', async (req, res) => {
    try {
        const reviews = await Review.find({
            productId: req.params.productId,
            status: 'approved'
        }).sort({ createdAt: -1 });

        res.json(reviews);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

app.patch('/:reviewId/approve', async (req, res) => {
    try {
        const role = req.headers['x-user-role'];
        if (role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const review = await Review.findByIdAndUpdate(
            req.params.reviewId,
            { status: 'approved' },
            { new: true }
        );

        if (!review) {
            return res.status(404).json({ error: 'Review not found' });
        }

        publishEvent('review.approved', {
            reviewId: String(review._id),
            productId: review.productId,
            rating: review.rating
        });

        res.json(review);
    } catch (error) {
        res.status(500).json({ error: 'Failed to approve review' });
    }
});

app.listen(PORT, () => {
    console.log(`Review Service listening on port ${PORT}`);
});
