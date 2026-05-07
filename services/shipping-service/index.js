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

const PORT = process.env.PORT || 4007;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/shipping_db?authSource=admin';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'shipping-service';

mongoose.connect(MONGO_URI)
    .then(() => console.log('Shipping Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const shipmentSchema = new mongoose.Schema({
    orderId: { type: String, required: true, index: true },
    sellerId: { type: String, required: true, index: true },
    carrier: { type: String, required: true },
    trackingNumber: { type: String, required: true, unique: true },
    status: {
        type: String,
        enum: ['created', 'in_transit', 'out_for_delivery', 'delivered'],
        default: 'created'
    },
    estimatedDelivery: Date
}, { timestamps: true });

const Shipment = mongoose.model('Shipment', shipmentSchema);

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
        console.log('Shipping Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'shipping-service' });
});

app.post('/create', async (req, res) => {
    try {
        const sellerId = req.headers['x-user-store-id'];
        const { orderId, carrier, trackingNumber, estimatedDelivery } = req.body;

        if (!sellerId || typeof sellerId !== 'string' || sellerId.length > 128) {
            return res.status(401).json({ error: 'Unauthorized: Missing seller store id' });
        }

        if (typeof orderId !== 'string' || !orderId.trim() || orderId.length > 128) {
            return res.status(400).json({ error: 'Invalid orderId' });
        }

        if (typeof carrier !== 'string' || !carrier.trim() || carrier.length > 64) {
            return res.status(400).json({ error: 'Invalid carrier' });
        }

        if (typeof trackingNumber !== 'string' || !trackingNumber.trim() || trackingNumber.length > 128) {
            return res.status(400).json({ error: 'Invalid trackingNumber' });
        }

        let parsedEstimatedDelivery;
        if (estimatedDelivery !== undefined && estimatedDelivery !== null) {
            parsedEstimatedDelivery = new Date(estimatedDelivery);
            if (Number.isNaN(parsedEstimatedDelivery.getTime())) {
                return res.status(400).json({ error: 'Invalid estimatedDelivery' });
            }
        }

        const shipment = new Shipment({
            orderId: orderId.trim(),
            sellerId,
            carrier: carrier.trim(),
            trackingNumber: trackingNumber.trim(),
            status: 'created',
            estimatedDelivery: parsedEstimatedDelivery
        });

        await shipment.save();

        publishEvent('shipment.created', {
            shipmentId: String(shipment._id),
            orderId: shipment.orderId,
            sellerId: shipment.sellerId,
            trackingNumber: shipment.trackingNumber,
            status: shipment.status
        });

        res.status(201).json(shipment);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create shipment', details: error.message });
    }
});

app.get('/order/:orderId', async (req, res) => {
    try {
        const shipments = await Shipment.find({ orderId: req.params.orderId });
        res.json(shipments);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch shipments' });
    }
});

app.post('/webhook/carrier/:trackingId', async (req, res) => {
    try {
        const trackingNumber = req.params.trackingId;
        const { status } = req.body;
        const allowedStatuses = new Set(['in_transit', 'out_for_delivery', 'delivered']);

        if (!status || !allowedStatuses.has(status)) {
            return res.status(400).json({ error: 'status must be one of: in_transit, out_for_delivery, delivered' });
        }

        if (!trackingNumber || trackingNumber.length > 128) {
            return res.status(400).json({ error: 'Invalid tracking id' });
        }

        const shipment = await Shipment.findOne({ trackingNumber });
        if (!shipment) {
            return res.status(404).json({ error: 'Shipment not found' });
        }

        shipment.status = status;
        await shipment.save();

        publishEvent(`shipment.${status}`, {
            shipmentId: String(shipment._id),
            orderId: shipment.orderId,
            sellerId: shipment.sellerId,
            trackingNumber: shipment.trackingNumber,
            status
        });

        res.json({ message: 'Webhook processed', shipment });
    } catch (error) {
        res.status(500).json({ error: 'Failed to process webhook' });
    }
});

app.listen(PORT, () => {
    console.log(`Shipping Service listening on port ${PORT}`);
});
