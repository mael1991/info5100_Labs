const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const request = require('supertest');

const TEST_JWT_SECRET = 'test-auth-endpoint-secret';
const TEST_JWT_ISSUER = 'ecom-auth-service';
const TEST_JWT_AUDIENCE = 'ecom-api-gateway';

let mongod;
let app;
let connectMongo;

beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGO_URI = mongod.getUri() + 'auth_test';
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.JWT_ISSUER = TEST_JWT_ISSUER;
    process.env.JWT_AUDIENCE = TEST_JWT_AUDIENCE;

    ({ app, connectMongo } = require('./index'));
    await connectMongo();
}, 60000);

afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
});

// ---------------------------------------------------------------------------
// POST /auth/register
// ---------------------------------------------------------------------------
describe('POST /auth/register', () => {
    const valid = { email: 'newuser@test.com', password: 'ValidPass1!', role: 'buyer' };

    test('registers a new buyer and returns 201', async () => {
        const res = await request(app).post('/auth/register').send(valid);
        expect(res.status).toBe(201);
        expect(res.body).toHaveProperty('userId');
        expect(res.body.message).toMatch(/registered/i);
    });

    test('returns 409 when email already exists', async () => {
        const res = await request(app).post('/auth/register').send(valid);
        expect(res.status).toBe(409);
        expect(res.body.error).toMatch(/already exists/i);
    });

    test('returns 400 for missing required fields', async () => {
        const res = await request(app).post('/auth/register').send({ email: 'x@x.com' });
        expect(res.status).toBe(400);
    });

    test('returns 400 for invalid email format', async () => {
        const res = await request(app)
            .post('/auth/register')
            .send({ email: 'not-an-email', password: 'ValidPass1!', role: 'buyer' });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/email/i);
    });

    test('returns 400 for weak password', async () => {
        const res = await request(app)
            .post('/auth/register')
            .send({ email: 'weak@test.com', password: 'short', role: 'buyer' });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/password/i);
    });

    test('returns 400 for invalid role', async () => {
        const res = await request(app)
            .post('/auth/register')
            .send({ email: 'role@test.com', password: 'ValidPass1!', role: 'superuser' });
        expect(res.status).toBe(400);
    });

    test('returns 400 for seller without storeId', async () => {
        const res = await request(app)
            .post('/auth/register')
            .send({ email: 'seller@test.com', password: 'ValidPass1!', role: 'seller' });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/storeId/i);
    });

    test('registers a seller with storeId and returns 201', async () => {
        const res = await request(app)
            .post('/auth/register')
            .send({ email: 'seller2@test.com', password: 'ValidPass1!', role: 'seller', storeId: 'store-test' });
        expect(res.status).toBe(201);
        expect(res.body).toHaveProperty('userId');
    });
});

// ---------------------------------------------------------------------------
// POST /auth/login
// ---------------------------------------------------------------------------
describe('POST /auth/login', () => {
    const credentials = { email: 'newuser@test.com', password: 'ValidPass1!' };

    test('returns accessToken and refreshToken on valid login', async () => {
        const res = await request(app).post('/auth/login').send(credentials);
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('accessToken');
        expect(res.body).toHaveProperty('refreshToken');
        expect(res.body.role).toBe('buyer');
    });

    test('returns 401 for wrong password', async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: credentials.email, password: 'WrongPass9!' });
        expect(res.status).toBe(401);
        expect(res.body.error).toMatch(/invalid credentials/i);
    });

    test('returns 401 for non-existent user', async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: 'nobody@test.com', password: 'ValidPass1!' });
        expect(res.status).toBe(401);
    });

    test('returns 400 for missing credentials', async () => {
        const res = await request(app).post('/auth/login').send({});
        expect(res.status).toBe(400);
    });

    test('returned accessToken is a valid JWT with correct claims', async () => {
        const res = await request(app).post('/auth/login').send(credentials);
        expect(res.status).toBe(200);
        const decoded = require('jsonwebtoken').verify(res.body.accessToken, TEST_JWT_SECRET, {
            issuer: TEST_JWT_ISSUER,
            audience: TEST_JWT_AUDIENCE
        });
        expect(decoded.role).toBe('buyer');
        expect(decoded.iss).toBe(TEST_JWT_ISSUER);
        expect(decoded.aud).toBe(TEST_JWT_AUDIENCE);
        expect(Array.isArray(decoded.scopes)).toBe(true);
    });

    test('returns 403 when requesting out-of-role scopes', async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ ...credentials, scope: 'orders:* admin:*' });
        expect(res.status).toBe(403);
    });
});

// ---------------------------------------------------------------------------
// POST /auth/verify
// ---------------------------------------------------------------------------
describe('POST /auth/verify', () => {
    let validToken;

    beforeAll(async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: 'newuser@test.com', password: 'ValidPass1!' });
        validToken = res.body.accessToken;
    });

    test('returns valid:true and decoded user for a good token', async () => {
        const res = await request(app).post('/auth/verify').send({ token: validToken });
        expect(res.status).toBe(200);
        expect(res.body.valid).toBe(true);
        expect(res.body.user).toHaveProperty('role', 'buyer');
    });

    test('returns 401 for a tampered token', async () => {
        const tampered = validToken.slice(0, -4) + 'xxxx';
        const res = await request(app).post('/auth/verify').send({ token: tampered });
        expect(res.status).toBe(401);
        expect(res.body.valid).toBe(false);
    });

    test('returns 401 when token is missing', async () => {
        const res = await request(app).post('/auth/verify').send({});
        expect(res.status).toBe(401);
        expect(res.body.valid).toBe(false);
    });

    test('returns 401 for token signed with wrong secret', async () => {
        const wrongToken = require('jsonwebtoken').sign(
            { sub: 'x', role: 'buyer', scopes: [] },
            'wrong-secret',
            { issuer: 'some-other-issuer', audience: 'some-other-audience' }
        );
        const res = await request(app).post('/auth/verify').send({ token: wrongToken });
        expect(res.status).toBe(401);
        expect(res.body.valid).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// GET /auth/me
// ---------------------------------------------------------------------------
describe('GET /auth/me', () => {
    let validToken;

    beforeAll(async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: 'newuser@test.com', password: 'ValidPass1!' });
        validToken = res.body.accessToken;
    });

    test('returns decoded claims for a valid bearer token', async () => {
        const res = await request(app)
            .get('/auth/me')
            .set('Authorization', `Bearer ${validToken}`);
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('role', 'buyer');
        expect(res.body).toHaveProperty('sub');
    });

    test('returns 401 when Authorization header is missing', async () => {
        const res = await request(app).get('/auth/me');
        expect(res.status).toBe(401);
    });

    test('returns 401 for a tampered bearer token', async () => {
        const res = await request(app)
            .get('/auth/me')
            .set('Authorization', `Bearer ${validToken.slice(0, -4)}ZZZZ`);
        expect(res.status).toBe(401);
    });
});

// ---------------------------------------------------------------------------
// POST /oauth/refresh  (token rotation)
// ---------------------------------------------------------------------------
describe('POST /oauth/refresh', () => {
    let refreshToken;

    beforeAll(async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: 'newuser@test.com', password: 'ValidPass1!' });
        refreshToken = res.body.refreshToken;
    });

    const clientCreds = { client_id: 'web-client', client_secret: 'web-client-secret' };

    test('issues new accessToken and refreshToken on valid refresh', async () => {
        const res = await request(app)
            .post('/oauth/refresh')
            .send({ ...clientCreds, refresh_token: refreshToken });
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('access_token');
        expect(res.body).toHaveProperty('refresh_token');
        expect(res.body.token_type).toBe('Bearer');
        // Store rotated token for the next test
        refreshToken = res.body.refresh_token;
    });

    test('old refresh token cannot be reused after rotation', async () => {
        const originalToken = refreshToken; // already rotated above
        // Use it once more — second use of the already-rotated token should fail
        await request(app).post('/oauth/refresh').send({ ...clientCreds, refresh_token: originalToken });
        const res = await request(app)
            .post('/oauth/refresh')
            .send({ ...clientCreds, refresh_token: originalToken });
        expect(res.status).toBe(401);
    });

    test('returns 400 for missing/invalid refresh token', async () => {
        const res = await request(app)
            .post('/oauth/refresh')
            .send({ ...clientCreds, refresh_token: 'short' });
        expect(res.status).toBe(400);
    });

    test('returns 401 for wrong client credentials', async () => {
        const res = await request(app)
            .post('/oauth/refresh')
            .send({ client_id: 'bad-client', client_secret: 'bad-secret', refresh_token: refreshToken });
        expect(res.status).toBe(401);
    });
});

// ---------------------------------------------------------------------------
// POST /oauth/revoke
// ---------------------------------------------------------------------------
describe('POST /oauth/revoke', () => {
    let refreshToken;
    const clientCreds = { client_id: 'web-client', client_secret: 'web-client-secret' };

    beforeAll(async () => {
        const res = await request(app)
            .post('/auth/login')
            .send({ email: 'newuser@test.com', password: 'ValidPass1!' });
        refreshToken = res.body.refreshToken;
    });

    test('revokes a valid refresh token and returns { revoked: true }', async () => {
        const res = await request(app)
            .post('/oauth/revoke')
            .send({ ...clientCreds, refresh_token: refreshToken });
        expect(res.status).toBe(200);
        expect(res.body.revoked).toBe(true);
    });

    test('revoked token cannot be used to refresh', async () => {
        const res = await request(app)
            .post('/oauth/refresh')
            .send({ ...clientCreds, refresh_token: refreshToken });
        expect(res.status).toBe(401);
    });

    test('revoking an already-revoked token still returns { revoked: true }', async () => {
        const res = await request(app)
            .post('/oauth/revoke')
            .send({ ...clientCreds, refresh_token: refreshToken });
        expect(res.status).toBe(200);
        expect(res.body.revoked).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// GET /health
// ---------------------------------------------------------------------------
describe('GET /health', () => {
    test('returns status ok', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('ok');
    });
});
