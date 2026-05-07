# Multi-Vendor E-Commerce Microservices

This workspace now implements the architecture from your document with:

- 12 microservices + API gateway
- OAuth2 authorization-code + refresh flow
- JWT scope-based authorization in gateway
- Multi-seller order model and escrow split payouts
- Event-driven state transitions through RabbitMQ
- Verified-purchase review moderation
- Search index service, analytics service, notifications, and messaging with WebSocket
- Docker Compose for full local orchestration (MongoDB + RabbitMQ + optional Redis)

## Prerequisites

- Node.js 20+
- Docker Desktop with Compose v2
- PowerShell (Windows) or Bash (Linux/macOS)

## Environment Setup

- Copy `.env.example` and service-level `.env.example` files as needed.
- API gateway upstream service URLs are now environment-driven and support both local and Docker routing.
- Configure `CORS_ALLOWED_ORIGINS` and `MAX_BODY_SIZE` for gateway security controls.

## Services and Ports

- API Gateway: 4000
- Auth: 4001
- Catalog: 4002
- Order: 4003
- Inventory: 4004
- Payment: 4005
- Review: 4006
- Shipping: 4007
- Seller: 4008
- Messaging: 4009
- Notification: 4010
- Analytics: 4011
- Search: 4012

## Run with Docker

```bash
docker compose up --build
```

## Run Smoke Test

After services are up:

```bash
npm run smoke:e2e
```

Optional gateway override:

```bash
GATEWAY_URL=http://localhost:4000 npm run smoke:e2e
```

Run event-chain integration check (order -> payment -> shipping -> delivery):

```bash
npm run test:integration:event-chain
```

Run all currently configured service unit tests:

```bash
npm run test:unit:all
```

Run both smoke checks:

```bash
npm run test:smoke
```

## CI

- GitHub Actions workflow runs on push and pull requests.
- CI includes a baseline dependency vulnerability scan (`npm audit`) across root, frontend, and services.
- CI boots the full Docker Compose stack, waits for gateway health, and executes:
	- `npm run smoke:e2e`
	- `npm run test:integration:event-chain`
	- `npm run test:integration:review`

## Run locally without Docker

1. Start MongoDB and RabbitMQ locally.
2. From workspace root:

```bash
npm run start:all
```

## OAuth2 Quick Flow

1. Register buyer and seller:

```bash
curl -X POST http://localhost:4000/auth/register -H "Content-Type: application/json" -d '{"email":"buyer2@example.com","password":"Password123!","role":"buyer"}'
curl -X POST http://localhost:4000/auth/register -H "Content-Type: application/json" -d '{"email":"seller2@example.com","password":"Password123!","role":"seller","storeId":"store-002"}'
```

2. Authorization code request:

```bash
curl "http://localhost:4000/oauth/authorize?response_type=code&client_id=web-client&redirect_uri=http://localhost:3000/callback&scope=orders:create%20orders:read&email=buyer2@example.com&password=Password123!"
```

3. Exchange code:

```bash
curl -X POST http://localhost:4000/oauth/token -H "Content-Type: application/json" -d '{"grant_type":"authorization_code","client_id":"web-client","client_secret":"web-client-secret","code":"<CODE>","redirect_uri":"http://localhost:3000/callback"}'
```

4. Use `access_token` in `Authorization: Bearer <token>` through gateway routes.

5. Refresh access token:

```bash
curl -X POST http://localhost:4000/oauth/refresh -H "Content-Type: application/json" -d '{"client_id":"web-client","client_secret":"web-client-secret","refresh_token":"<REFRESH_TOKEN>"}'
```

6. Revoke refresh token:

```bash
curl -X POST http://localhost:4000/oauth/revoke -H "Content-Type: application/json" -d '{"client_id":"web-client","client_secret":"web-client-secret","refresh_token":"<REFRESH_TOKEN>"}'
```

## Event Topics Implemented

- order.placed
- payment.captured
- shipment.created
- shipment.delivered
- review.approved
- inventory.stock_low
- product.created
- product.updated
- product.deleted

## Event Reliability

- Core commerce and projection services now use durable RabbitMQ exchanges and queues.
- Retry and dead-letter controls are environment-driven:
	- `RABBITMQ_MAX_RETRIES`
	- `RABBITMQ_RETRY_DELAY_MS`
- Failed messages are retried via a retry exchange and then sent to service-specific DLQ routes after max retries.
- Published domain events include `eventId`, `source`, and `timestamp` metadata.
- Consumer idempotency checks are implemented in order, payment, inventory, catalog, analytics, and search services.

## Input Validation

- Auth endpoints enforce email/password/token format checks.
- Order creation validates item list and shipping address structure.
- Catalog create/update validates and sanitizes product payload fields.
- Inventory and shipping write endpoints enforce numeric/string bounds and required field checks.

## Notes

- All services keep independent MongoDB databases.
- Auth service persists users, authorization codes, and refresh tokens in MongoDB.
- Search service builds and queries a product text index projection.
- Notification service uses Nodemailer JSON transport for dev-safe emails.
- Messaging service supports REST + WebSocket delivery.
