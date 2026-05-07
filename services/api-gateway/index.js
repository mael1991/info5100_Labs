const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const axios = require('axios');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
require('dotenv').config();

const app = express();

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Origin not allowed by CORS'));
    }
}));
app.use(express.json({ limit: process.env.MAX_BODY_SIZE || '1mb' }));

const PORT = process.env.PORT || 4000;

const serviceUrl = (envName, fallbackPort) => process.env[envName] || `http://localhost:${fallbackPort}`;

const SERVICES = {
    AUTH: serviceUrl('AUTH_SERVICE_URL', 4001),
    CATALOG: serviceUrl('CATALOG_SERVICE_URL', 4002),
    ORDER: serviceUrl('ORDER_SERVICE_URL', 4003),
    INVENTORY: serviceUrl('INVENTORY_SERVICE_URL', 4004),
    PAYMENT: serviceUrl('PAYMENT_SERVICE_URL', 4005),
    REVIEW: serviceUrl('REVIEW_SERVICE_URL', 4006),
    SHIPPING: serviceUrl('SHIPPING_SERVICE_URL', 4007),
    SELLER: serviceUrl('SELLER_SERVICE_URL', 4008),
    MESSAGING: serviceUrl('MESSAGING_SERVICE_URL', 4009),
    NOTIFICATION: serviceUrl('NOTIFICATION_SERVICE_URL', 4010),
    ANALYTICS: serviceUrl('ANALYTICS_SERVICE_URL', 4011),
    SEARCH: serviceUrl('SEARCH_SERVICE_URL', 4012)
};

const withRequestId = (req, res, next) => {
    const existing = req.headers['x-request-id'];
    req.requestId = existing || crypto.randomUUID();
    res.setHeader('x-request-id', req.requestId);
    next();
};

const limiter = rateLimit({
    windowMs: 60 * 1000,
    max: Number(process.env.GATEWAY_RATE_LIMIT || 120),
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.headers['x-client-id'] || req.query.client_id || req.ip,
    message: {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Retry later.'
        }
    }
});

app.use(withRequestId);
app.use(limiter);

const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing or invalid token', requestId: req.requestId } });
    }

    const token = authHeader.split(' ')[1];

    try {
        const response = await axios.post(`${SERVICES.AUTH}/auth/verify`, { token });

        if (!response.data.valid) {
            return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Unauthorized', requestId: req.requestId } });
        }

        req.user = response.data.user;
        req.headers['x-user-id'] = response.data.user.sub;
        req.headers['x-user-role'] = response.data.user.role;
        req.headers['x-user-store-id'] = response.data.user.storeId || '';
        req.headers['x-user-scopes'] = (response.data.user.scopes || []).join(' ');
        next();
    } catch (error) {
        res.status(401).json({ error: { code: 'AUTH_FAILED', message: 'Failed to authenticate token', requestId: req.requestId } });
    }
};

const hasScope = (grantedScopes, requiredScope) => {
    if (!requiredScope) {
        return true;
    }

    if (grantedScopes.includes(requiredScope)) {
        return true;
    }

    const [prefix] = requiredScope.split(':');
    return grantedScopes.includes(`${prefix}:*`);
};

const fixProxyRequestBody = (proxyReq, req) => {
    if (req.requestId) {
        proxyReq.setHeader('x-request-id', req.requestId);
    }

    if (!req.body || !Object.keys(req.body).length) {
        return;
    }

    const contentType = proxyReq.getHeader('Content-Type') || req.get('content-type') || 'application/json';
    if (!String(contentType).includes('application/json')) {
        return;
    }

    const bodyData = JSON.stringify(req.body);
    proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyData));
    proxyReq.write(bodyData);
};

const authorizeScope = (requiredScope) => (req, res, next) => {
    const scopes = req.user?.scopes || [];
    if (!hasScope(scopes, requiredScope)) {
        return res.status(403).json({
            error: {
                code: 'FORBIDDEN',
                message: `Missing scope: ${requiredScope}`,
                requestId: req.requestId
            }
        });
    }

    next();
};

const forwardWithAxios = (target) => async (req, res, next) => {
    try {
        const response = await axios({
            method: req.method,
            url: `${target}${req.originalUrl}`,
            data: req.body,
            headers: {
                ...req.headers,
                host: undefined,
                connection: undefined,
                'content-length': undefined
            },
            validateStatus: () => true,
            timeout: Number(process.env.UPSTREAM_TIMEOUT_MS || 30000)
        });

        Object.entries(response.headers || {}).forEach(([header, value]) => {
            const h = header.toLowerCase();
            if (h === 'transfer-encoding' || h === 'connection' || h === 'keep-alive') {
                return;
            }
            if (value !== undefined) {
                res.setHeader(header, value);
            }
        });

        return res.status(response.status).send(response.data);
    } catch (error) {
        return next(error);
    }
};

const proxyFor = (target, basePath, rewrite = true) => createProxyMiddleware({
    target,
    changeOrigin: true,
    on: {
        proxyReq: fixProxyRequestBody
    },
    pathRewrite: rewrite
        ? (path) => path.replace(new RegExp(`^${basePath}`), '') || '/'
        : undefined
});

const guardedProxy = (basePath, target, scope) => [authenticate, authorizeScope(scope), proxyFor(target, basePath)];

app.get('/', (req, res) => {
    res.json({
        service: 'api-gateway',
        status: 'ok',
        message: 'Gateway is running. Use /health for liveness and feature routes below.',
        routes: [
            '/health',
            '/auth/*',
            '/oauth/*',
            '/catalog',
            '/search/*',
            '/orders/*',
            '/inventory/*',
            '/payments/:orderId',
            '/reviews/*',
            '/shipping/*',
            '/seller/*',
            '/messages/*',
            '/analytics/*',
            '/notifications/*'
        ]
    });
});

app.get('/health', (req, res) => res.json({ status: 'API Gateway is running' }));

app.get('/orders', (req, res) => {
    res.json({
        service: 'order-service',
        message: 'Use one of the order endpoints below.',
        endpoints: [
            { method: 'POST', path: '/orders', scope: 'orders:create' },
            { method: 'GET', path: '/orders/my-orders', scope: 'orders:read' },
            { method: 'GET', path: '/orders/seller-orders', scope: 'orders:fulfil' },
            { method: 'GET', path: '/orders/:id', scope: 'orders:read' },
            { method: 'POST', path: '/orders/:id/confirm-delivery', scope: 'orders:read' },
            { method: 'POST', path: '/orders/:id/cancel', scope: 'orders:create' },
            { method: 'PATCH', path: '/orders/:id/status', scope: 'orders:fulfil' }
        ]
    });
});

app.get('/inventory', (req, res) => {
    res.json({
        service: 'inventory-service',
        message: 'Use one of the inventory endpoints below.',
        endpoints: [
            { method: 'POST', path: '/inventory/update', scope: 'inventory:write' },
            { method: 'GET', path: '/inventory/:productId', scope: 'inventory:write' }
        ]
    });
});

app.get('/payments', (req, res) => {
    res.json({
        service: 'payment-service',
        message: 'Payment lookup requires an orderId path parameter.',
        endpoints: [
            { method: 'GET', path: '/payments/:orderId', scope: 'orders:read' }
        ]
    });
});

app.get('/shipping', (req, res) => {
    res.json({
        service: 'shipping-service',
        message: 'Use one of the shipping endpoints below.',
        endpoints: [
            { method: 'POST', path: '/shipping/create', scope: 'shipping:write' },
            { method: 'GET', path: '/shipping/order/:orderId', scope: 'orders:read' },
            { method: 'POST', path: '/shipping/webhook/carrier/:trackingId', scope: 'public' }
        ]
    });
});

app.get('/seller', (req, res) => {
    res.json({
        service: 'seller-service',
        message: 'Use one of the seller endpoints below.',
        endpoints: [
            { method: 'POST', path: '/seller/profile', scope: 'catalog:write' },
            { method: 'GET', path: '/seller/profile/:storeId', scope: 'public' },
            { method: 'GET', path: '/seller/dashboard', scope: 'analytics:read' }
        ]
    });
});

app.get('/messages', (req, res) => {
    res.json({
        service: 'messaging-service',
        message: 'Use one of the messaging endpoints below.',
        endpoints: [
            { method: 'POST', path: '/messages', scope: 'messages:write' },
            { method: 'GET', path: '/messages/thread/:threadId', scope: 'messages:read' }
        ]
    });
});

app.get('/analytics', (req, res) => {
    res.json({
        service: 'analytics-service',
        message: 'Use one of the analytics endpoints below.',
        endpoints: [
            { method: 'GET', path: '/analytics/stats', scope: 'analytics:read' },
            { method: 'GET', path: '/analytics/admin/stats', scope: 'analytics:*' }
        ]
    });
});

app.use('/auth', forwardWithAxios(SERVICES.AUTH));
app.use('/oauth', forwardWithAxios(SERVICES.AUTH));

app.get('/catalog', proxyFor(SERVICES.CATALOG, '/catalog'));
app.get('/catalog/:id', proxyFor(SERVICES.CATALOG, '/catalog'));
app.use('/catalog', ...guardedProxy('/catalog', SERVICES.CATALOG, 'catalog:write'));

app.use('/search', proxyFor(SERVICES.SEARCH, '/search'));

app.post('/orders', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:create'));
app.get('/orders/my-orders', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:read'));
app.get('/orders/seller-orders', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:fulfil'));
app.post('/orders/:id/confirm-delivery', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:read'));
app.post('/orders/:id/cancel', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:create'));
app.get('/orders/:id', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:read'));
app.patch('/orders/:id/status', ...guardedProxy('/orders', SERVICES.ORDER, 'orders:fulfil'));

app.post('/inventory/update', ...guardedProxy('/inventory', SERVICES.INVENTORY, 'inventory:write'));
app.get('/inventory/:productId', ...guardedProxy('/inventory', SERVICES.INVENTORY, 'inventory:write'));

app.get('/payments/:orderId', ...guardedProxy('/payments', SERVICES.PAYMENT, 'orders:read'));

app.post('/reviews', ...guardedProxy('/reviews', SERVICES.REVIEW, 'reviews:write'));
app.get('/reviews/:productId', proxyFor(SERVICES.REVIEW, '/reviews'));
app.patch('/reviews/:reviewId/approve', ...guardedProxy('/reviews', SERVICES.REVIEW, 'reviews:moderate'));

app.post('/shipping/create', ...guardedProxy('/shipping', SERVICES.SHIPPING, 'shipping:write'));
app.get('/shipping/order/:orderId', ...guardedProxy('/shipping', SERVICES.SHIPPING, 'orders:read'));
app.post('/shipping/webhook/carrier/:trackingId', proxyFor(SERVICES.SHIPPING, '/shipping'));

app.post('/seller/profile', ...guardedProxy('/seller', SERVICES.SELLER, 'catalog:write'));
app.get('/seller/profile/:storeId', proxyFor(SERVICES.SELLER, '/seller'));
app.get('/seller/dashboard', ...guardedProxy('/seller', SERVICES.SELLER, 'analytics:read'));

app.post('/messages', ...guardedProxy('/messages', SERVICES.MESSAGING, 'messages:write'));
app.get('/messages/thread/:threadId', ...guardedProxy('/messages', SERVICES.MESSAGING, 'messages:read'));

app.get('/analytics/stats', ...guardedProxy('/analytics', SERVICES.ANALYTICS, 'analytics:read'));
app.get('/analytics/admin/stats', ...guardedProxy('/analytics', SERVICES.ANALYTICS, 'analytics:*'));

app.use('/notifications', proxyFor(SERVICES.NOTIFICATION, '/notifications'));

app.use((req, res) => {
    res.status(404).json({
        error: {
            code: 'NOT_FOUND',
            message: 'Route not found',
            requestId: req.requestId
        }
    });
});

app.use((err, req, res, next) => {
    const status = err.status || 500;
    res.status(status).json({
        error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message || 'Unexpected error',
            requestId: req.requestId
        }
    });
});

app.listen(PORT, () => {
    console.log(`API Gateway listening on port ${PORT}`);
});
