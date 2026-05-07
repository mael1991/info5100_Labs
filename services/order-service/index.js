const express = require('express');
const mongoose = require('mongoose');
const amqp = require('amqplib');
const cors = require('cors');
require('dotenv').config();
const { isNonEmptyString, isSafeNumber, validateOrderItem, validateShippingAddress, computeOrderStatus } = require('./utils');

const app = express();
app.use(express.json());
app.use(cors());
app.use((req, res, next) => {
    const rid = req.headers['x-request-id'] || '';
    if (rid) res.setHeader('x-request-id', rid);
    console.log(JSON.stringify({ ts: new Date().toISOString(), rid, method: req.method, path: req.path }));
    next();
});

const PORT = process.env.PORT || 4003;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/order_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'order-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

mongoose.connect(MONGO_URI)
    .then(() => console.log('Order Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const orderItemSchema = new mongoose.Schema({
    productId: { type: String, required: true },
    sellerId: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true }
}, { _id: false });

const timelineSchema = new mongoose.Schema({
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
}, { _id: false });

const perSellerSchema = new mongoose.Schema({
    sellerId: { type: String, required: true },
    status: {
        type: String,
        enum: ['pending', 'paid', 'processing', 'shipped', 'delivered'],
        default: 'pending'
    }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    buyerId: { type: String, required: true },
    items: [orderItemSchema],
    totalAmount: { type: Number, required: true },
    shippingAddress: {
        street: String,
        city: String,
        zip: String,
        country: String
    },
    perSeller: [perSellerSchema],
    timeline: [timelineSchema],
    buyerDeliveryConfirmed: { type: Boolean, default: false },
    buyerDeliveryConfirmedAt: { type: Date, default: null },
    status: {
        type: String,
        enum: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'],
        default: 'pending'
    }
}, { timestamps: true });

const Order = mongoose.model('Order', orderSchema);

const processedEventSchema = new mongoose.Schema({
    eventId: { type: String, required: true, unique: true, index: true },
    routingKey: { type: String, required: true }
}, { timestamps: true });

const ProcessedEvent = mongoose.model('OrderProcessedEvent', processedEventSchema);

let channel;

const MAX_ITEMS_PER_ORDER = 100;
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

async function transitionOrder(orderId, status) {
    const order = await Order.findById(orderId);
    if (!order) {
        return;
    }

    if (order.status === status) {
        return;
    }

    if (status === 'paid') {
        order.perSeller = order.perSeller.map((s) => ({ ...s.toObject(), status: 'paid' }));
    }

    order.status = status;
    order.timeline.push({ status, timestamp: new Date() });
    await order.save();
}

async function markSellerStatus(orderId, sellerId, sellerStatus) {
    const order = await Order.findById(orderId);
    if (!order) {
        return;
    }

    const sellerRow = order.perSeller.find((s) => s.sellerId === sellerId);
    if (!sellerRow) {
        return;
    }

    if (sellerRow.status === sellerStatus) {
        return;
    }

    sellerRow.status = sellerStatus;
    order.status = computeOrderStatus(order);
    order.timeline.push({ status: order.status, timestamp: new Date() });
    await order.save();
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

        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'payment.captured');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'shipment.created');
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

                if (routingKey === 'payment.captured') {
                    await transitionOrder(event.orderId, 'paid');
                }
                if (routingKey === 'shipment.created') {
                    await markSellerStatus(event.orderId, event.sellerId, 'shipped');
                }
                if (routingKey === 'shipment.delivered') {
                    await markSellerStatus(event.orderId, event.sellerId, 'delivered');
                }

                if (messageId) {
                    await ProcessedEvent.create({ eventId: messageId, routingKey });
                }
            } catch (error) {
                console.error('order-service event handling failed:', error.message);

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

        console.log('Order Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'order-service' });
});

app.post('/', async (req, res) => {
    try {
        const buyerId = req.headers['x-user-id'];
        if (!buyerId) {
            return res.status(401).json({ error: 'Unauthorized: Missing User ID' });
        }

        const { items, shippingAddress } = req.body;
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({ error: 'items is required' });
        }

        if (items.length > MAX_ITEMS_PER_ORDER) {
            return res.status(400).json({ error: `items cannot exceed ${MAX_ITEMS_PER_ORDER}` });
        }

        if (!items.every(validateOrderItem)) {
            return res.status(400).json({ error: 'Invalid order item payload' });
        }

        if (!validateShippingAddress(shippingAddress)) {
            return res.status(400).json({ error: 'Invalid shipping address payload' });
        }

        const totalAmount = items.reduce((sum, item) => sum + (item.price * item.qty), 0);
        const sellerIds = [...new Set(items.map((item) => item.sellerId))];

        const order = new Order({
            buyerId,
            items,
            totalAmount,
            shippingAddress,
            perSeller: sellerIds.map((sellerId) => ({ sellerId, status: 'pending' })),
            timeline: [{ status: 'pending', timestamp: new Date() }]
        });

        await order.save();

        publishEvent('order.placed', {
            orderId: String(order._id),
            buyerId,
            items: order.items,
            totalAmount: order.totalAmount
        });

        res.status(201).json({ message: 'Order placed', order });
    } catch (error) {
        res.status(500).json({ error: 'Failed to place order', details: error.message });
    }
});

app.get('/my-orders', async (req, res) => {
    const buyerId = req.headers['x-user-id'];
    if (!buyerId) {
        return res.status(401).json({ error: 'Unauthorized: Missing User ID' });
    }

    try {
        const orders = await Order.find({ buyerId }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch orders' });
    }
});

app.get('/seller-orders', async (req, res) => {
    const storeId = req.headers['x-user-store-id'];
    const role = req.headers['x-user-role'];
    if (!storeId || role !== 'seller') {
        return res.status(403).json({ error: 'Forbidden: Sellers only' });
    }

    try {
        const orders = await Order.find({ 'items.sellerId': storeId }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch seller orders' });
    }
});

app.get('/:id', async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        const role = req.headers['x-user-role'];
        const userId = req.headers['x-user-id'];
        const userStoreId = req.headers['x-user-store-id'];

        if (role === 'buyer' && order.buyerId !== userId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (role === 'seller' && !order.items.some((i) => i.sellerId === userStoreId)) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch order' });
    }
});

app.patch('/:id/status', async (req, res) => {
    try {
        const role = req.headers['x-user-role'];
        const storeId = req.headers['x-user-store-id'];
        if (!['seller', 'admin'].includes(role)) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const { status } = req.body;
        if (!['processing', 'shipped', 'delivered'].includes(status)) {
            return res.status(400).json({ error: 'status must be one of: processing, shipped, delivered' });
        }

        const nextStatusForSeller = {
            paid: 'processing',
            processing: 'shipped',
            shipped: 'delivered'
        };

        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (order.status === 'cancelled') {
            return res.status(409).json({ error: 'Cannot update a cancelled order' });
        }

        const changedSellerIds = [];

        if (role === 'seller') {
            const row = order.perSeller.find((s) => s.sellerId === storeId);
            if (!row) {
                return res.status(403).json({ error: 'Forbidden' });
            }

            const expectedNext = nextStatusForSeller[row.status];
            if (!expectedNext || expectedNext !== status) {
                return res.status(409).json({ error: `Invalid transition from ${row.status} to ${status}` });
            }

            row.status = status;
            changedSellerIds.push(row.sellerId);
        } else {
            for (const row of order.perSeller) {
                const expectedNext = nextStatusForSeller[row.status];
                if (!expectedNext || expectedNext !== status) {
                    return res.status(409).json({ error: `Invalid transition from ${row.status} to ${status} for seller ${row.sellerId}` });
                }
            }

            order.perSeller = order.perSeller.map((s) => {
                changedSellerIds.push(s.sellerId);
                return { ...s.toObject(), status };
            });
        }

        order.status = computeOrderStatus(order);
        order.timeline.push({ status: order.status, timestamp: new Date() });
        await order.save();

        if (status === 'shipped') {
            changedSellerIds.forEach((sellerId) => {
                publishEvent('shipment.created', {
                    orderId: String(order._id),
                    sellerId,
                    status: 'created'
                });
            });
        }

        if (status === 'delivered') {
            changedSellerIds.forEach((sellerId) => {
                publishEvent('shipment.delivered', {
                    orderId: String(order._id),
                    sellerId,
                    status: 'delivered'
                });
            });
        }

        res.json(order);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update order status' });
    }
});

app.post('/:id/confirm-delivery', async (req, res) => {
    try {
        const role = req.headers['x-user-role'];
        const userId = req.headers['x-user-id'];

        if (role !== 'buyer' || !userId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (order.buyerId !== userId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (order.status === 'cancelled') {
            return res.status(409).json({ error: 'Cannot confirm delivery for a cancelled order' });
        }

        if (order.buyerDeliveryConfirmed) {
            return res.json({ message: 'Delivery already confirmed', order });
        }

        const changedSellerIds = [];
        for (const row of order.perSeller) {
            if (row.status === 'shipped') {
                row.status = 'delivered';
                changedSellerIds.push(row.sellerId);
                continue;
            }

            if (row.status !== 'delivered') {
                return res.status(409).json({ error: `Order is not ready for delivery confirmation (current seller status: ${row.status})` });
            }
        }

        const previousStatus = order.status;
        order.status = computeOrderStatus(order);
        if (changedSellerIds.length > 0 || previousStatus !== order.status) {
            order.timeline.push({ status: order.status, timestamp: new Date() });
        }
        order.buyerDeliveryConfirmed = true;
        order.buyerDeliveryConfirmedAt = new Date();
        await order.save();

        changedSellerIds.forEach((sellerId) => {
            publishEvent('shipment.delivered', {
                orderId: String(order._id),
                sellerId,
                status: 'delivered'
            });
        });

        res.json({ message: 'Delivery confirmed', order });
    } catch (error) {
        res.status(500).json({ error: 'Failed to confirm delivery' });
    }
});

app.post('/:id/cancel', async (req, res) => {
    try {
        const role = req.headers['x-user-role'];
        const userId = req.headers['x-user-id'];

        const order = await Order.findById(req.params.id);
        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        if (role === 'buyer' && order.buyerId !== userId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (!['pending'].includes(order.status)) {
            return res.status(409).json({ error: `Cannot cancel an order with status: ${order.status}` });
        }

        order.status = 'cancelled';
        order.timeline.push({ status: 'cancelled', timestamp: new Date() });
        await order.save();

        publishEvent('order.cancelled', {
            orderId: String(order._id),
            buyerId: order.buyerId,
            items: order.items
        });

        res.json({ message: 'Order cancelled', order });
    } catch (error) {
        res.status(500).json({ error: 'Failed to cancel order' });
    }
});

app.listen(PORT, () => {
    console.log(`Order Service listening on port ${PORT}`);
});
