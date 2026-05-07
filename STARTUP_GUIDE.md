# System Startup Guide

## Prerequisites
- ✅ Docker Desktop installed and running
- ✅ Node.js 20+ installed locally
- ✅ npm 10+ installed
- ✅ PowerShell 7+ (for Windows automation scripts)

## Step 1: Start Docker Desktop
**Windows:** Open Docker Desktop from Start menu and wait ~2 minutes for daemon to be ready.

## Step 2: Verify All Services Are Configured
All services **already have**:
- ✅ Environment variables set in docker-compose.yml
- ✅ MongoDB connection strings with auth
- ✅ RabbitMQ topology (durable exchanges/queues)
- ✅ Service-to-service container URLs (http://service-name:port)
- ✅ Health check endpoints (/health on each service)

## Step 3: Start the Full Stack

```bash
cd "c:\Users\User\Documents\Final Project"

# Build and start all services
docker compose up -d --build

# Wait 15-20 seconds for services to initialize
Start-Sleep -Seconds 20

# Check status
docker compose ps
```

## Step 4: Verify Services Are Running

```bash
# Check gateway health
curl http://localhost:4000/health

# Check all service health in sequence
curl http://localhost:4001/health  # auth-service
curl http://localhost:4002/health  # catalog-service
curl http://localhost:4003/health  # order-service
curl http://localhost:4005/health  # payment-service
curl http://localhost:4006/health  # review-service
```

## Step 5: Run Smoke Tests

```bash
# Run comprehensive test suite
npm run smoke:e2e
npm run test:integration:event-chain
npm run test:integration:review
```

## Troubleshooting

### Issue: "Connection refused" in gateway logs
**Root cause:** Services still initializing or not reachable at container names
**Fix:** 
```bash
docker compose logs -f api-gateway
docker compose logs -f order-service
```
Wait for "listening on port X" messages.

### Issue: MongoDB connection error
**Root cause:** MongoDB pod not initialized yet
**Fix:**
```bash
docker compose stop mongodb
docker compose rm mongodb
docker compose up -d mongodb
Start-Sleep -Seconds 10
docker compose up -d
```

### Issue: RabbitMQ connection timeout
**Root cause:** RabbitMQ still starting
**Fix:**
```bash
docker compose logs -f rabbitmq
# Wait for "completed with 3 plugins"
```

### View all logs together
```bash
docker compose logs -f --tail=50
```

### View specific service logs
```bash
docker compose logs -f auth-service --tail=100
docker compose logs -f order-service --tail=100
docker compose logs -f api-gateway --tail=100
```

## Full Stack Teardown

```bash
# Stop all containers
docker compose down

# Remove volumes (clean data)
docker compose down -v

# Full reset
docker compose down -v --remove-orphans
```

## Environment Variables Reference

### Gateway (4000)
- `AUTH_SERVICE_URL` → http://auth-service:4001
- `CATALOG_SERVICE_URL` → http://catalog-service:4002
- `ORDER_SERVICE_URL` → http://order-service:4003
- `PAYMENT_SERVICE_URL` → http://payment-service:4005

### Auth Service (4001)
- `MONGO_URI` → mongodb://admin:adminpassword@mongodb:27017/auth_db?authSource=admin
- `JWT_SECRET` → super-secret-ecommerce-key (DEFAULT)
- `CLIENT_SECRET` → web-client-secret (DEFAULT)

### Order/Payment/Catalog Services
- `MONGO_URI` → [service-specific database]
- `RABBITMQ_URL` → amqp://rabbitmq
- `EVENT_EXCHANGE` → ecom.events

## Success Indicators

✅ All services report "listening on port X"
✅ `GET /health` returns `{ "status": "ok", "service": "..." }`
✅ Can register user: `POST /auth/register`
✅ Can place order: `POST /orders`
✅ RabbitMQ dashboard: http://localhost:15672 (guest/guest)
✅ MongoDB accessible on port 27017

## API Quick Test

```bash
# Register a buyer
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"TestPass123!","role":"buyer"}'

# Login
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"TestPass123!","scope":"orders:create orders:read"}'

# Query health of all services
for port in 4000 4001 4002 4003 4004 4005 4006 4007 4008 4009 4010 4011 4012; do
  Write-Host "Port $port:" (curl -s http://localhost:$port/health | ConvertFrom-Json).service
done
```
