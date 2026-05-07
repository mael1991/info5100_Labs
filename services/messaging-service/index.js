const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { WebSocketServer } = require('ws');
const http = require('http');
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

const PORT = process.env.PORT || 4009;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://admin:adminpassword@localhost:27017/messaging_db?authSource=admin';

mongoose.connect(MONGO_URI)
    .then(() => console.log('Messaging Service connected to MongoDB'))
    .catch((err) => console.error('MongoDB connection error:', err));

const messageSchema = new mongoose.Schema({
    threadId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    recipientId: { type: String, required: true },
    productId: { type: String, default: null },
    orderId: { type: String, default: null },
    body: { type: String, required: true },
    readAt: { type: Date, default: null }
}, { timestamps: true });

const Message = mongoose.model('Message', messageSchema);

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const socketsByUser = new Map();

wss.on('connection', (socket, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const userId = url.searchParams.get('userId');
    if (!userId) {
        socket.close();
        return;
    }

    if (!socketsByUser.has(userId)) {
        socketsByUser.set(userId, new Set());
    }

    socketsByUser.get(userId).add(socket);

    socket.on('close', () => {
        const sockets = socketsByUser.get(userId);
        if (!sockets) {
            return;
        }
        sockets.delete(socket);
        if (sockets.size === 0) {
            socketsByUser.delete(userId);
        }
    });
});

function pushToUser(userId, event) {
    const sockets = socketsByUser.get(userId);
    if (!sockets) {
        return;
    }

    for (const socket of sockets) {
        if (socket.readyState === 1) {
            socket.send(JSON.stringify(event));
        }
    }
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'messaging-service' });
});

app.post('/', async (req, res) => {
    try {
        const senderId = req.headers['x-user-id'];
        if (!senderId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { threadId, recipientId, body, productId, orderId } = req.body;
        if (!threadId || !recipientId || !body) {
            return res.status(400).json({ error: 'threadId, recipientId, body are required' });
        }

        const message = await Message.create({
            threadId,
            senderId,
            recipientId,
            productId,
            orderId,
            body
        });

        pushToUser(recipientId, { type: 'message.received', payload: message });
        res.status(201).json(message);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create message' });
    }
});

app.get('/thread/:threadId', async (req, res) => {
    try {
        const userId = req.headers['x-user-id'];
        if (!userId) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const messages = await Message.find({ threadId: req.params.threadId }).sort({ createdAt: 1 });

        await Message.updateMany(
            { threadId: req.params.threadId, recipientId: userId, readAt: null },
            { $set: { readAt: new Date() } }
        );

        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch thread' });
    }
});

server.listen(PORT, () => {
    console.log(`Messaging Service listening on port ${PORT}`);
});
