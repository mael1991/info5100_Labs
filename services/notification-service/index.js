const express = require('express');
const cors = require('cors');
const amqp = require('amqplib');
const nodemailer = require('nodemailer');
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

const PORT = process.env.PORT || 4010;
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EVENT_EXCHANGE = process.env.EVENT_EXCHANGE || 'ecom.events';
const SERVICE_NAME = 'notification-service';
const RETRY_EXCHANGE = `${EVENT_EXCHANGE}.retry`;
const DLX_EXCHANGE = `${EVENT_EXCHANGE}.dlx`;
const MAX_RETRIES = Number(process.env.RABBITMQ_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.RABBITMQ_RETRY_DELAY_MS || 5000);
const CONSUMER_QUEUE = `${SERVICE_NAME}.events`;
const RETRY_QUEUE = `${SERVICE_NAME}.retry`;
const DLQ_QUEUE = `${SERVICE_NAME}.dlq`;

const transport = nodemailer.createTransport({ jsonTransport: true });
const sentNotifications = [];
const processedMessageIds = new Set();
let channel;

async function sendMail(subject, payload) {
    const info = await transport.sendMail({
        from: 'no-reply@multivendor.local',
        to: payload.email || 'user@example.com',
        subject,
        text: JSON.stringify(payload)
    });

    sentNotifications.push({ subject, payload, envelope: info.envelope, createdAt: new Date() });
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
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'shipment.created');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'shipment.delivered');
        await channel.bindQueue(CONSUMER_QUEUE, EVENT_EXCHANGE, 'inventory.stock_low');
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
                if (messageId && processedMessageIds.has(messageId)) {
                    channel.ack(msg);
                    return;
                }

                const event = JSON.parse(msg.content.toString());
                await sendMail(`Event: ${routingKey}`, event);

                if (messageId) {
                    processedMessageIds.add(messageId);
                    if (processedMessageIds.size > 5000) {
                        const first = processedMessageIds.values().next().value;
                        processedMessageIds.delete(first);
                    }
                }
            } catch (error) {
                console.error('notification-service event handling failed:', error.message);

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

        console.log('Notification Service connected to RabbitMQ');
    } catch (error) {
        console.error('RabbitMQ Connection Error:', error);
    }
}

connectRabbitMQ();

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'notification-service' });
});

app.get('/', (req, res) => {
    res.json({
        status: 'ok',
        service: 'notification-service',
        routes: ['/health', '/sent']
    });
});

app.get('/sent', (req, res) => {
    res.json(sentNotifications.slice(-100));
});

app.listen(PORT, () => {
    console.log(`Notification Service listening on port ${PORT}`);
});
