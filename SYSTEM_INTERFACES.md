# E-Commerce Microservices System Interfaces

## System Overview
Multi-vendor e-commerce platform with 14 microservices communicating via REST API (Gateway) and event-driven messaging (RabbitMQ).

---

## 1. API GATEWAY (Port 4000)
**Role**: Single entry point, routing, authentication, rate limiting, request ID injection

### Authentication & Authorization
- **Middleware**: `authenticate()` - Validates Bearer token via Auth Service
- **Authorization**: `authorizeScope()` - Scope-based access control
- **Rate Limiting**: 120 requests/min per client (configurable)

### Routes

#### Public Routes (No Auth Required)
```
GET  /health                           → API Gateway health check
GET  /catalog                          → List products
GET  /catalog/:id                      → Get product details
GET  /reviews/:productId               → Get approved reviews (public)
GET  /search                           → Full-text product search
POST /auth/register                    → User registration
GET  /auth/login                       → Login endpoint
GET  /oauth/authorize                  → OAuth2 authorization
POST /oauth/token                      → OAuth2 token exchange
GET  /seller/profile/:storeId          → Public seller profile
POST /shipping/webhook/carrier/:trackingId → Carrier webhooks
GET  /notifications                    → Notification stream
```

#### Protected Routes (Auth + Scope Required)
```
POST /catalog [scope: catalog:write]
  → Create/Update product

PATCH /catalog/:id [scope: catalog:write]
  → Update product details

POST /orders [scope: orders:create]
  → Create new order
  Request: { items: [{ productId, sellerId, qty, price }], shippingAddress: {...} }
  Response: { orderId, status: 'pending', totalAmount }

GET /orders/my-orders [scope: orders:read]
  → Buyer's orders

GET /orders/seller-orders [scope: orders:fulfil]
  → Seller's incoming orders

GET /orders/:id [scope: orders:read]
  → Order details

POST /orders/:id/cancel [scope: orders:create]
  → Cancel order (if pending)

PATCH /orders/:id/status [scope: orders:fulfil]
  → Update order status (seller only)

GET /payments/:orderId [scope: payments:*]
  → Get payment status & escrow splits

POST /inventory/update [scope: inventory:write]
  → Reserve/deduct stock
  Request: { productId, qty, action: 'reserve|deduct|release' }

GET /inventory/:productId [scope: inventory:write]
  → Get stock level

POST /reviews [scope: reviews:write]
  → Submit review (must be verified purchase)
  Request: { productId, orderId, rating: 1-5, body: string }

PATCH /reviews/:reviewId/approve [scope: reviews:moderate]
  → Admin approval (admin only)

POST /shipping/create [scope: shipping:write]
  → Create shipment after payment

GET /shipping/order/:orderId [scope: orders:read]
  → Get shipment tracking

POST /seller/profile [scope: catalog:write]
  → Create/Update seller profile

GET /seller/dashboard [scope: analytics:read]
  → Seller dashboard metrics

POST /messages [scope: messages:write]
  → Send message to seller/buyer

GET /messages/thread/:threadId [scope: messages:read]
  → Get conversation thread

GET /analytics/stats [scope: analytics:read]
  → User analytics

GET /analytics/admin/stats [scope: analytics:*]
  → Platform-wide analytics
```

---

## 2. AUTH SERVICE (Port 4001)
**Role**: User authentication, JWT issuance, OAuth2 flow, token verification

### Data Models
```javascript
User {
  id: string (unique, indexed)
  email: string (unique, indexed)
  password: string (bcrypt hashed)
  role: enum ['buyer', 'seller', 'admin']
  storeId: string (seller-only)
  timestamps: { createdAt, updatedAt }
}

RefreshToken {
  token: string (unique, indexed)
  userId: string (indexed)
  scopes: string[]
  expiresAt: Date (indexed, TTL: 30 days)
  revokedAt: Date (optional)
}

AuthCode {
  code: string (unique, indexed)
  userId: string (indexed)
  clientId: string
  redirectUri: string
  scopes: string[]
  expiresAt: Date (indexed, TTL: 10 minutes)
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'auth-service' }

POST /auth/register
  Request: { email, password, role: 'buyer'|'seller', storeId? }
  Validation:
    - Email format required
    - Password: 10-128 chars, uppercase, lowercase, number, symbol
    - Seller requires storeId (max 64 chars)
  Response: { message, userId }
  Error: 400 (validation), 409 (user exists)

GET /oauth/authorize?email=X&password=X&response_type=code&client_id=X&redirect_uri=X&scope=X
  → Redirect to redirect_uri with authorization code

POST /oauth/token
  Request: { code, client_id, client_secret }
  Response: { accessToken, refreshToken }

POST /auth/verify (called by Gateway)
  Request: { token }
  Response: { valid: bool, user: { sub, role, scopes, storeId } }

POST /auth/refresh
  Request: { refreshToken }
  Response: { accessToken, refreshToken }

POST /auth/logout
  Request: { refreshToken }
  → Revokes token
```

### Scopes by Role
```
buyer: [
  'catalog:read',
  'orders:create',
  'orders:read',
  'reviews:write',
  'messages:read',
  'messages:write'
]

seller: [
  'catalog:write',
  'inventory:write',
  'orders:fulfil',
  'shipping:write',
  'analytics:read'
]

admin: [
  'orders:*',
  'sellers:*',
  'payments:*',
  'reviews:moderate',
  'analytics:*'
]
```

### Seeded Users
```
buyer-1: buyer@example.com / Password123!
seller-1: seller@example.com / Password123! (store: store-001)
admin-1: admin@example.com / Password123!
```

---

## 3. CATALOG SERVICE (Port 4002)
**Role**: Product management, product catalog, event stream subscriber

### Data Models
```javascript
Product {
  _id: ObjectId (MongoDB)
  sellerId: string (indexed)
  title: string (<=140 chars)
  description: string (<=2000 chars)
  category: string (<=80 chars, indexed)
  price: number (0-1,000,000)
  images: string[] (max 20, each <=2048 chars)
  attributes: Map<string, any> (seller-defined)
  avgRating: number (default 0)
  ratingCount: number (default 0)
  status: enum ['active', 'paused', 'deleted'] (default: 'active')
  timestamps: { createdAt, updatedAt }
  indexes: { title: text, description: text }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'catalog-service' }

POST /
  [scope: catalog:write]
  Request: {
    title: string,
    description?: string,
    category: string,
    price: number,
    images?: string[],
    attributes?: object,
    initialQuantity?: number (default 0),
    lowStockThreshold?: number (default 3)
  }
  Response: { productId, status: 'active', createdAt }

GET /:productId
  Response: { _id, title, price, avgRating, ratingCount, seller, status, ... }

PUT /:productId
  [scope: catalog:write]
  Request: { title?, description?, price?, status?, ... }
  Response: { message: 'Updated', product }

DELETE /:productId
  [scope: catalog:write]
  → Marks product as deleted (soft delete)

GET /seller/:sellerId
  Response: [{ ...product }, ...]
```

### Events Published
```
Topic: product.created
  { eventId, source, timestamp, productId, sellerId, title, price, category }

Topic: product.updated
  { eventId, source, timestamp, productId, changes }

Topic: product.deleted
  { eventId, source, timestamp, productId }
```

### Events Consumed
```
Topic: review.approved
  → Updates product.avgRating and product.ratingCount
```

---

## 4. ORDER SERVICE (Port 4003)
**Role**: Order lifecycle management, order state coordination

### Data Models
```javascript
Order {
  _id: ObjectId
  buyerId: string
  items: [
    {
      productId: string,
      sellerId: string,
      qty: number (1-1000),
      price: number
    }
  ],
  totalAmount: number
  shippingAddress: {
    street: string,
    city: string,
    zip: string,
    country: string
  },
  perSeller: [
    {
      sellerId: string,
      status: enum ['pending', 'paid', 'processing', 'shipped', 'delivered']
    }
  ],
  timeline: [
    { status: string, timestamp: Date }
  ],
  status: enum ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled']
  timestamps: { createdAt, updatedAt }
}

ProcessedEvent {
  eventId: string (unique, indexed)
  routingKey: string
  timestamps: { createdAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'order-service' }

POST /
  [scope: orders:create]
  Request: {
    items: [
      { productId, sellerId, qty, price },
      ...
    ],
    shippingAddress: { street, city, zip, country }
  }
  Validation:
    - Max 100 items per order
    - Each productId/sellerId: <=128 chars
    - qty: 1-1000
    - price: 0-1,000,000
    - Shipping address: all fields required, <=128 chars each
  Response: { orderId, status: 'pending', totalAmount, timeline, perSeller }

GET /my-orders
  [scope: orders:read]
  Header: x-user-id
  Response: [{ orderId, status, totalAmount, createdAt }, ...]

GET /seller-orders
  [scope: orders:fulfil]
  Header: x-user-id (seller)
  Response: [{ orderId, items, status, timeline }, ...]

GET /:orderId
  [scope: orders:read]
  Response: { _id, buyerId, items, status, timeline, perSeller }

POST /:orderId/cancel
  [scope: orders:create]
  → Only if status = 'pending'
  Response: { message: 'Cancelled', status: 'cancelled' }

PATCH /:orderId/status
  [scope: orders:fulfil]
  Request: { sellerId, status: 'processing'|'shipped'|'delivered' }
  → Updates perSeller[sellerId].status and recomputes order status
  Response: { orderId, status, perSeller }
```

### Events Published
```
Topic: order.placed
  { orderId, buyerId, items, totalAmount, shippingAddress }

Topic: order.status.changed
  { orderId, newStatus, previousStatus, timeline }
```

### Events Consumed
```
Topic: payment.captured
  → Updates order.status to 'paid', perSeller[*].status to 'paid'

Topic: shipment.created
  → Updates perSeller[sellerId].status to 'shipped'

Topic: shipment.delivered
  → Updates perSeller[sellerId].status to 'delivered'
```

### Order Status Computation
```
- If all perSeller.status === 'delivered': order.status = 'delivered'
- Else if all perSeller.status in ['shipped', 'delivered']: order.status = 'shipped'
- Else if any perSeller.status === 'processing': order.status = 'processing'
- Else if all perSeller.status in ['paid', 'processing', 'shipped', 'delivered']: order.status = 'paid'
- Else: order.status = 'pending'
```

---

## 5. INVENTORY SERVICE (Port 4004)
**Role**: Stock management, reservation, deduction

### Data Models
```javascript
Inventory {
  productId: string (unique, indexed)
  available: number (current stock)
  reserved: number (pending payment)
  sold: number (delivered)
  lowStockThreshold: number (alert level)
  timestamps: { createdAt, updatedAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'inventory-service' }

POST /
  [scope: inventory:write]
  Request: { productId, initialQuantity: number, lowStockThreshold?: number }
  Response: { productId, available, reserved, sold }

GET /:productId
  Response: { productId, available, reserved, sold, lowStockThreshold }

POST /reserve
  Request: { productId, qty }
  → Moves qty from available to reserved
  Response: { available, reserved }

POST /deduct
  Request: { productId, qty }
  → Moves qty from reserved to sold (on payment)
  Response: { available, reserved, sold }

POST /release
  Request: { productId, qty }
  → Moves qty from reserved back to available (on cancellation)
  Response: { available, reserved }
```

### Events Published
```
Topic: inventory.lowstock
  { productId, available, threshold }
```

### Events Consumed
```
Topic: order.placed
  → Reserves stock

Topic: payment.captured
  → Deducts stock

Topic: order.cancelled
  → Releases stock
```

---

## 6. PAYMENT SERVICE (Port 4005)
**Role**: Payment capture, escrow management, seller settlement

### Data Models
```javascript
Payment {
  orderId: string (unique)
  buyerId: string
  totalAmount: number
  status: enum ['held_in_escrow', 'released_to_seller', 'refunded', 'failed']
  items: [
    { productId, sellerId, qty, price }
  ],
  splits: [
    {
      sellerId: string,
      amount: number,
      released: boolean (default: false)
    }
  ],
  timestamps: { createdAt, updatedAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'payment-service' }

POST /
  [scope: payments:*]
  Request: { orderId, buyerId, totalAmount, items: [...] }
  → Calculates splits by seller
  Response: { orderId, status: 'held_in_escrow', splits: [...] }

GET /:orderId
  Response: { orderId, status, totalAmount, splits: [{ sellerId, amount, released }] }

POST /release/:orderId/:sellerId
  [scope: payments:*]
  → Releases payment to seller on shipment
  Response: { splits: [...], status: 'released_to_seller'? }

POST /refund/:orderId
  [scope: payments:*]
  → Refunds full order to buyer
  Response: { status: 'refunded' }
```

### Events Published
```
Topic: payment.captured
  { orderId, items, status: 'captured' }

Topic: payment.released
  { orderId, sellerId, amount, timestamp }

Topic: payment.refunded
  { orderId, totalAmount, reason }
```

### Events Consumed
```
Topic: order.placed
  → Creates escrow hold
```

### Split Logic
```
For each seller in order.items:
  sellerAmount = SUM(item.price * item.qty) for all items by that seller
  splits[sellerId] = { amount: sellerAmount, released: false }

On shipment.delivered:
  Release split for that seller
If all splits.released:
  status = 'released_to_seller'
```

---

## 7. SHIPPING SERVICE (Port 4007)
**Role**: Shipment creation, tracking, carrier webhooks

### Data Models
```javascript
Shipment {
  orderId: string (indexed)
  trackingId: string (unique, indexed)
  carrier: string (enum: 'fedex', 'ups', 'dhl')
  status: enum ['created', 'in_transit', 'delivered']
  deliveryDate?: Date
  timestamps: { createdAt, updatedAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'shipping-service' }

POST /
  [scope: shipping:write]
  Request: { orderId, carrier, trackingId }
  Response: { shipmentId, trackingId, status: 'created' }

GET /order/:orderId
  [scope: orders:read]
  Response: { orderId, shipments: [{ trackingId, carrier, status, deliveryDate }] }

POST /webhook/carrier/:trackingId
  (Public, no auth)
  Request: { status: 'in_transit'|'delivered', deliveryDate? }
  → Updates shipment status, publishes event
  Response: { success: true }
```

### Events Published
```
Topic: shipment.created
  { shipmentId, orderId, trackingId, carrier, status: 'created' }

Topic: shipment.in_transit
  { shipmentId, orderId, trackingId, status: 'in_transit' }

Topic: shipment.delivered
  { shipmentId, orderId, trackingId, status: 'delivered', deliveryDate }
```

---

## 8. REVIEW SERVICE (Port 4006)
**Role**: Product reviews, moderation workflow

### Data Models
```javascript
Review {
  productId: string (indexed)
  buyerId: string (indexed)
  orderId: string (indexed)
  rating: number (1-5)
  body: string (optional)
  status: enum ['pending', 'approved', 'flagged']
  timestamps: { createdAt, updatedAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'review-service' }

POST /
  [scope: reviews:write]
  Header: x-user-id
  Request: { productId, orderId, rating: 1-5, body?: string }
  Validation:
    - User must own order (x-user-id === order.buyerId)
    - Order status must be 'delivered'
    - Order must contain productId
    - One review per buyer per order-item
  Response: { message, review: { _id, status: 'pending', rating, body } }

GET /:productId
  Response: [{ _id, rating, body, buyerId, createdAt }, ...]
  → Returns only 'approved' reviews

PATCH /:reviewId/approve
  [scope: reviews:moderate]
  Header: x-user-role (admin only)
  Request: { reviewId }
  → Updates status to 'approved', publishes event
  Response: { _id, status: 'approved' }
```

### Events Published
```
Topic: review.approved
  { reviewId, productId, rating }
  → Consumed by Catalog Service to update avgRating, ratingCount
```

---

## 9. SELLER SERVICE (Port 4008)
**Role**: Seller profiles, store metadata, dashboard

### Endpoints
```
GET /health
  → { status: 'ok', service: 'seller-service' }

POST /profile
  [scope: catalog:write]
  Request: { storeId, storeName, description, logo }
  Response: { storeId, storeName, description, logo, createdAt }

GET /profile/:storeId
  Response: { storeId, storeName, description, logo, createdAt }

GET /dashboard
  [scope: analytics:read]
  Header: x-user-id (seller), x-user-store-id
  Response: {
    totalSales: number,
    totalOrders: number,
    topProducts: [{ productId, sales }],
    avgRating: number,
    reviewCount: number
  }
```

---

## 10. MESSAGING SERVICE (Port 4009)
**Role**: Buyer-Seller messaging threads

### Data Models
```javascript
Message {
  threadId: string (indexed)
  senderId: string
  recipientId: string
  body: string
  attachments?: string[] (URLs)
  timestamps: { createdAt }
}

Thread {
  threadId: string (unique)
  participantIds: string[] (buyer + seller)
  lastMessageAt: Date
  timestamps: { createdAt }
}
```

### Endpoints
```
GET /health
  → { status: 'ok', service: 'messaging-service' }

POST /
  [scope: messages:write]
  Header: x-user-id
  Request: { threadId?, recipientId, body, attachments?: [] }
  Response: { messageId, threadId, body, createdAt }

GET /thread/:threadId
  [scope: messages:read]
  Header: x-user-id
  Response: [{ _id, senderId, body, attachments, createdAt }, ...]

GET /threads
  [scope: messages:read]
  Header: x-user-id
  Response: [{ threadId, participantIds, lastMessageAt }, ...]
```

---

## 11. NOTIFICATION SERVICE (Port 4010)
**Role**: Event-driven notifications via WebSocket/SSE

### Endpoints
```
GET /health
  → { status: 'ok', service: 'notification-service' }

GET /stream
  [scope: Any authenticated user]
  Header: x-user-id
  Response: Server-Sent Events stream
  Events:
    - order.status.changed
    - payment.captured
    - review.approved
    - message.received
    - inventory.lowstock
    - shipment.delivered

GET /subscribe/:eventType
  [scope: messages:read]
  → Subscribe to specific event types via WebSocket
  Response: Real-time event objects
```

### Events Consumed
```
Topic: order.*
Topic: payment.*
Topic: review.*
Topic: shipment.*
Topic: inventory.lowstock
```

---

## 12. ANALYTICS SERVICE (Port 4011)
**Role**: Business metrics, seller performance, platform insights

### Endpoints
```
GET /health
  → { status: 'ok', service: 'analytics-service' }

GET /stats
  [scope: analytics:read]
  Header: x-user-id (seller), x-user-store-id
  Response: {
    period: 'month',
    totalSales: number,
    totalOrders: number,
    avgOrderValue: number,
    topProducts: [{ productId, revenue, orders }],
    conversionRate: number,
    avgRating: number
  }

GET /admin/stats
  [scope: analytics:*]
  Header: x-user-id (admin)
  Response: {
    totalGMV: number,
    totalOrders: number,
    activeVendors: number,
    activeBuyers: number,
    topProducts: [...],
    topSellers: [...],
    paymentMethods: { ... },
    regional: { ... }
  }
```

### Events Consumed
```
Topic: order.placed
Topic: payment.captured
Topic: shipment.delivered
Topic: review.approved
```

---

## 13. SEARCH SERVICE (Port 4012)
**Role**: Full-text product search and filtering

### Endpoints
```
GET /health
  → { status: 'ok', service: 'search-service' }

GET /
  Query: { q: 'search term', category?: 'electronics', sort?: 'price', limit?: 20 }
  Response: [
    {
      _id: productId,
      title: string,
      description: string,
      price: number,
      seller: string,
      avgRating: number,
      category: string
    },
    ...
  ]

GET /categories
  Response: ['electronics', 'clothing', 'home', ...]

GET /filters/:category
  Response: { priceRange: [min, max], sellers: [...], attributes: [...] }
```

### Events Consumed
```
Topic: product.created
Topic: product.updated
Topic: product.deleted
Topic: review.approved (to update avgRating in search index)
```

---

## 14. EVENT EXCHANGE (RabbitMQ)
**Role**: Event-driven communication backbone

### Configuration
```
Exchange: ecom.events (topic)
Retry Exchange: ecom.events.retry (topic)
DLX Exchange: ecom.events.dlx (topic)

Queue Pattern Per Service:
  - {service-name}.events (consumer queue)
  - {service-name}.retry (retry queue, TTL-based)
  - {service-name}.dlq (dead letter queue)

Retry Logic:
  - Max Retries: 3 (configurable)
  - Retry Delay: 5s (configurable)
  - Dead Letter: DLQ after max retries exceeded
```

### Event Message Format
```javascript
{
  eventId: string (unique UUID),
  source: string (publishing service),
  timestamp: ISO8601 string,
  ...payload (service-specific data)
}

Headers:
  - x-retry-count: number (incremented on each retry)
  - x-last-error: string (error message from last attempt)
  - content-type: 'application/json'
  - messageId: string (unique for idempotency)
```

### All Events
```
Order Service:
  - order.placed
  - order.status.changed
  - order.cancelled

Payment Service:
  - payment.captured
  - payment.released
  - payment.refunded

Review Service:
  - review.approved

Shipping Service:
  - shipment.created
  - shipment.in_transit
  - shipment.delivered

Catalog Service:
  - product.created
  - product.updated
  - product.deleted

Inventory Service:
  - inventory.lowstock
```

---

## Request/Response Headers

### Default Headers (All Requests)
```
Content-Type: application/json
x-request-id: UUID (injected by Gateway)
Authorization: Bearer {token} (if protected route)
```

### User Context Headers (Set by Gateway Auth Middleware)
```
x-user-id: string (user ID from JWT sub)
x-user-role: enum ['buyer', 'seller', 'admin']
x-user-store-id: string (seller store ID, empty if buyer)
x-user-scopes: space-separated scopes
```

### Rate Limit Headers (Gateway)
```
Response:
  RateLimit-Limit: 120
  RateLimit-Remaining: 119
  RateLimit-Reset: Unix timestamp
  Retry-After: seconds (if rate limited)
```

---

## Error Response Format

### Standard Error Response
```javascript
{
  error: {
    code: string ('UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'RATE_LIMITED', etc.),
    message: string,
    requestId: string,
    details?: object (optional)
  }
}
```

### Common HTTP Status Codes
```
200 OK         - Success
201 Created    - Resource created
400 Bad Request - Validation error
401 Unauthorized - Missing/invalid token
403 Forbidden  - Token valid but insufficient scope
404 Not Found  - Resource not found
409 Conflict   - Resource already exists
429 Too Many Requests - Rate limited
500 Internal Server Error
```

---

## Data Flow Examples

### Order Placement Flow
```
1. POST /orders (Gateway) 
   → validates JWT, checks 'orders:create' scope
   
2. Order Service
   → saves order with status='pending'
   → publishes order.placed event
   
3. Inventory Service (consumes order.placed)
   → reserves stock for each item
   
4. Payment Service (consumes order.placed)
   → creates escrow hold with split calculation
   → publishes payment.captured event
   
5. Order Service (consumes payment.captured)
   → updates order.status = 'paid'
   → marks all perSeller[*].status = 'paid'
   
6. Notification Service (consumes payment.captured)
   → sends notification to seller: new order ready to process
```

### Review & Rating Update Flow
```
1. User submits review (status: pending)
2. Admin approves review
   → Review Service publishes review.approved event
   
3. Catalog Service (consumes review.approved)
   → finds product by productId
   → recalculates avgRating = (oldAvg * count + newRating) / (count + 1)
   → increments ratingCount
   
4. Search Service (consumes review.approved)
   → updates search index with new rating
```

---

## Deployment Ports
```
4000: API Gateway
4001: Auth Service
4002: Catalog Service
4003: Order Service
4004: Inventory Service
4005: Payment Service
4006: Review Service
4007: Shipping Service
4008: Seller Service
4009: Messaging Service
4010: Notification Service
4011: Analytics Service
4012: Search Service
27017: MongoDB (shared)
5672: RabbitMQ (message broker)
```

---

## Environment Variables
```
# Common
MONGO_URI=mongodb://admin:adminpassword@localhost:27017/[service]_db?authSource=admin
RABBITMQ_URL=amqp://localhost
EVENT_EXCHANGE=ecom.events

# Auth Service
JWT_SECRET=super-secret-ecommerce-key
ACCESS_TTL=1h
ACCESS_TOKEN_EXPIRES_IN_SECONDS=3600
CLIENT_ID=web-client
CLIENT_SECRET=web-client-secret

# Gateway
GATEWAY_RATE_LIMIT=120
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
MAX_BODY_SIZE=1mb

# Service URLs (gateway uses these to proxy)
AUTH_SERVICE_URL=http://localhost:4001
CATALOG_SERVICE_URL=http://localhost:4002
... etc
```

