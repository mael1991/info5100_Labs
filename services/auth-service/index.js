const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const crypto = require('crypto');
const mongoose = require('mongoose');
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

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-ecommerce-key';
const JWT_ISSUER = process.env.JWT_ISSUER || 'ecom-auth-service';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'ecom-api-gateway';
const ACCESS_TTL = process.env.ACCESS_TTL || '1h';
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const ACCESS_TOKEN_EXPIRES_IN_SECONDS = Number(process.env.ACCESS_TOKEN_EXPIRES_IN_SECONDS || 3600);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/auth_db';

const { ROLE_SCOPES, normalizeEmail, isValidEmail, isStrongPassword, isSafeToken, parseRequestedScopes } = require('./utils');

const oauthClients = [
    {
        clientId: process.env.CLIENT_ID || 'web-client',
        clientSecret: process.env.CLIENT_SECRET || 'web-client-secret',
        redirectUris: ['http://localhost:3000/callback', 'http://localhost:5173/callback']
    }
];

const userSchema = new mongoose.Schema(
    {
        id: { type: String, required: true, unique: true, index: true },
        email: { type: String, required: true, unique: true, index: true },
        password: { type: String, required: true },
        role: { type: String, enum: ['buyer', 'seller', 'admin'], required: true },
        storeId: { type: String, default: null }
    },
    { timestamps: true }
);

const authCodeSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, unique: true, index: true },
        userId: { type: String, required: true, index: true },
        clientId: { type: String, required: true },
        redirectUri: { type: String, required: true },
        scopes: [{ type: String, required: true }],
        expiresAt: { type: Date, required: true }
    },
    { timestamps: true }
);

authCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const refreshTokenSchema = new mongoose.Schema(
    {
        token: { type: String, required: true, unique: true, index: true },
        userId: { type: String, required: true, index: true },
        scopes: [{ type: String, required: true }],
        expiresAt: { type: Date, required: true },
        revokedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const User = mongoose.model('User', userSchema);
const AuthCode = mongoose.model('AuthCode', authCodeSchema);
const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);

async function connectMongo() {
    await mongoose.connect(MONGO_URI);
    console.log('Auth Service connected to MongoDB');
}

async function nextUserId(role) {
    const count = await User.countDocuments({ role });
    return `${role}-${count + 1}`;
}

async function seedUsers() {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
        return;
    }

    await User.insertMany([
        {
            id: 'buyer-1',
            email: 'buyer@example.com',
            password: await bcrypt.hash('Password123!', 10),
            role: 'buyer'
        },
        {
            id: 'seller-1',
            email: 'seller@example.com',
            password: await bcrypt.hash('Password123!', 10),
            role: 'seller',
            storeId: 'store-001'
        },
        {
            id: 'admin-1',
            email: 'admin@example.com',
            password: await bcrypt.hash('Password123!', 10),
            role: 'admin'
        }
    ]);
}

async function issueTokens(user, scopes) {
    const payload = {
        sub: user.id,
        role: user.role,
        storeId: user.storeId || null,
        scopes
    };

    const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TTL, issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
    const refreshToken = crypto.randomBytes(32).toString('hex');

    await RefreshToken.create({
        token: refreshToken,
        userId: user.id,
        scopes,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS)
    });

    return { accessToken, refreshToken };
}

function findClient(clientId, clientSecret) {
    return oauthClients.find((c) => c.clientId === clientId && c.clientSecret === clientSecret);
}

app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'auth-service' });
});

app.post('/auth/register', async (req, res) => {
    try {
        const { password, role, storeId } = req.body;
        const email = normalizeEmail(req.body.email);

        if (!email || !password || !role) {
            return res.status(400).json({ error: 'Email, password, and role are required' });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ error: 'Invalid email format' });
        }

        if (!isStrongPassword(password)) {
            return res.status(400).json({ error: 'Password must be 10-128 chars and include upper, lower, number, and symbol' });
        }

        if (!['buyer', 'seller'].includes(role)) {
            return res.status(400).json({ error: 'Role must be buyer or seller' });
        }

        if (role === 'seller' && (!storeId || String(storeId).length > 64)) {
            return res.status(400).json({ error: 'storeId is required for seller registration' });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ error: 'User already exists' });
        }

        const user = await User.create({
            id: await nextUserId(role),
            email,
            password: await bcrypt.hash(password, 10),
            role,
            storeId: role === 'seller' ? storeId : undefined
        });

        res.status(201).json({ message: 'User registered', userId: user.id });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/oauth/authorize', async (req, res) => {
    try {
        const { response_type, client_id, redirect_uri, scope, password } = req.query;
        const email = normalizeEmail(req.query.email);

        if (response_type !== 'code') {
            return res.status(400).json({ error: 'Only response_type=code is supported' });
        }

        const client = oauthClients.find((c) => c.clientId === client_id);
        if (!client) {
            return res.status(400).json({ error: 'Invalid client_id' });
        }

        if (!client.redirectUris.includes(redirect_uri)) {
            return res.status(400).json({ error: 'Invalid redirect_uri' });
        }

        if (!isValidEmail(email) || typeof password !== 'string') {
            return res.status(400).json({ error: 'Invalid user credentials format' });
        }

        const user = await User.findOne({ email });
        if (!user || !(await bcrypt.compare(password || '', user.password))) {
            return res.status(401).json({ error: 'Invalid user credentials' });
        }

        const scopes = parseRequestedScopes(scope, user.role);
        if (!scopes) {
            return res.status(403).json({ error: 'Requested scopes are not allowed for this role' });
        }

        const code = crypto.randomBytes(20).toString('hex');
        await AuthCode.create({
            code,
            userId: user.id,
            clientId: client.clientId,
            redirectUri: redirect_uri,
            scopes,
            expiresAt: new Date(Date.now() + 1000 * 60 * 5)
        });

        res.json({ code, redirectUri: `${redirect_uri}?code=${code}` });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/oauth/token', async (req, res) => {
    const { grant_type, client_id, client_secret, code, redirect_uri } = req.body;

    if (grant_type !== 'authorization_code') {
        return res.status(400).json({ error: 'Unsupported grant_type' });
    }

    if (!isSafeToken(code)) {
        return res.status(400).json({ error: 'Invalid authorization code format' });
    }

    const client = findClient(client_id, client_secret);
    if (!client) {
        return res.status(401).json({ error: 'Invalid client credentials' });
    }

    try {
        const record = await AuthCode.findOne({ code });
        if (!record || record.clientId !== client.clientId || record.redirectUri !== redirect_uri || record.expiresAt.getTime() < Date.now()) {
            return res.status(400).json({ error: 'Invalid or expired authorization code' });
        }

        await AuthCode.deleteOne({ code });

        const user = await User.findOne({ id: record.userId });
        if (!user) {
            return res.status(400).json({ error: 'User not found' });
        }

        const tokens = await issueTokens(user, record.scopes);
        res.json({
            token_type: 'Bearer',
            access_token: tokens.accessToken,
            refresh_token: tokens.refreshToken,
            expires_in: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
            scope: record.scopes.join(' ')
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/oauth/refresh', async (req, res) => {
    const { client_id, client_secret, refresh_token } = req.body;
    if (!isSafeToken(refresh_token)) {
        return res.status(400).json({ error: 'Invalid refresh token format' });
    }

    const client = findClient(client_id, client_secret);
    if (!client) {
        return res.status(401).json({ error: 'Invalid client credentials' });
    }

    try {
        const refreshRecord = await RefreshToken.findOne({ token: refresh_token, revokedAt: null });
        if (!refreshRecord || refreshRecord.expiresAt.getTime() < Date.now()) {
            return res.status(401).json({ error: 'Invalid or expired refresh token' });
        }

        const user = await User.findOne({ id: refreshRecord.userId });
        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        refreshRecord.revokedAt = new Date();
        await refreshRecord.save();

        const tokens = await issueTokens(user, refreshRecord.scopes);

        res.json({
            token_type: 'Bearer',
            access_token: tokens.accessToken,
            refresh_token: tokens.refreshToken,
            expires_in: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
            scope: refreshRecord.scopes.join(' ')
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/oauth/revoke', async (req, res) => {
    const { client_id, client_secret, refresh_token } = req.body;
    if (!isSafeToken(refresh_token)) {
        return res.status(400).json({ error: 'Invalid refresh token format' });
    }

    const client = findClient(client_id, client_secret);
    if (!client) {
        return res.status(401).json({ error: 'Invalid client credentials' });
    }

    try {
        const refreshRecord = await RefreshToken.findOne({ token: refresh_token, revokedAt: null });
        if (refreshRecord) {
            refreshRecord.revokedAt = new Date();
            await refreshRecord.save();
        }

        res.json({ revoked: true });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/auth/login', async (req, res) => {
    const { password, scope } = req.body;
    const email = normalizeEmail(req.body.email);

    if (!isValidEmail(email) || typeof password !== 'string') {
        return res.status(400).json({ error: 'Invalid login input' });
    }

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password || '', user.password))) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    const scopes = parseRequestedScopes(scope, user.role);
    if (!scopes) {
        return res.status(403).json({ error: 'Requested scopes are not allowed for this role' });
    }

    const tokens = await issueTokens(user, scopes);
    res.json({ role: user.role, storeId: user.storeId || null, ...tokens });
});

app.post('/auth/verify', (req, res) => {
    const { token } = req.body;

    if (!isSafeToken(token)) {
        return res.status(401).json({ valid: false, error: 'Token is required' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET, { issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
        return res.json({ valid: true, user: decoded });
    } catch (error) {
        return res.status(401).json({ valid: false, error: 'Invalid or expired token' });
    }
});

app.get('/auth/me', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
        return res.status(401).json({ error: 'Missing bearer token' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET, { issuer: JWT_ISSUER, audience: JWT_AUDIENCE });
        res.json(decoded);
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

const PORT = process.env.PORT || 4001;

async function start() {
    try {
        await connectMongo();
        await seedUsers();
        app.listen(PORT, () => {
            console.log(`Auth Service running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Auth Service startup failed:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    start();
}

module.exports = { app, connectMongo };
