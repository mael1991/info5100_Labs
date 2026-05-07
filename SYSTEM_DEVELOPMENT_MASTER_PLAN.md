# System Development Master Plan

## 1. Objective

Build and operate a production-ready multi-vendor e-commerce platform with microservices, event-driven communication, secure access control, and complete buyer/seller/admin workflows.

## 2. Software and Tools Required

### 2.1 Core runtime

- Node.js 20+
- npm 10+
- Docker Desktop (Windows) with Docker Compose v2
- PowerShell 7+ (recommended for Windows automation)

### 2.2 Core infrastructure services

- MongoDB 6.0+ (containerized in local compose)
- RabbitMQ 3.12+ with management plugin
- Redis 7 (optional caching, already present in compose)

### 2.3 Developer tooling

- VS Code + GitHub Copilot
- Git
- Postman or Insomnia for API testing
- curl for scriptable smoke tests
- Chrome + Chromedriver (already used for frontend automated test)

### 2.4 Testing and quality tooling

- Jest for unit/integration test execution
- Selenium WebDriver for frontend flow tests
- ESLint + Prettier (recommended to add if not already standardized)

### 2.5 Observability and operations tooling (target state)

- Centralized logs (ELK/OpenSearch or hosted equivalent)
- Metrics and dashboards (Prometheus + Grafana or managed equivalent)
- Tracing (OpenTelemetry collector + Jaeger/Tempo)

## 3. Required Servers and Services

### 3.1 Application servers (Node microservices)

- API Gateway (4000)
- Auth Service (4001)
- Catalog Service (4002)
- Order Service (4003)
- Inventory Service (4004)
- Payment Service (4005)
- Review Service (4006)
- Shipping Service (4007)
- Seller Service (4008)
- Messaging Service (4009)
- Notification Service (4010)
- Analytics Service (4011)
- Search Service (4012)

### 3.2 Infrastructure servers

- MongoDB server (27017)
- RabbitMQ server (5672)
- RabbitMQ Management UI (15672)
- Redis server (6379)

## 4. API Surface Needed

### 4.1 Gateway entry APIs

- /auth and /oauth for identity and token workflows
- /catalog and /search for discovery
- /orders, /payments, /shipping for commerce flow
- /reviews for UGC moderation pipeline
- /seller for seller profile/dashboard
- /messages for buyer-seller communication
- /notifications for user notifications
- /analytics for reporting

### 4.2 Internal service APIs

- Service health endpoints (/health)
- Domain CRUD/read/update endpoints in each service
- Auth verify endpoint for JWT validation from gateway
- Carrier webhook endpoint for shipping updates

### 4.3 Event APIs (RabbitMQ topics)

- order.placed
- payment.captured
- shipment.created
- shipment.delivered
- review.approved
- inventory.stock_low
- product.created
- product.updated
- product.deleted

## 5. Environment and Configuration Requirements

- Per-service .env.example files are required and now present.
- API gateway must read upstream URLs from environment variables.
- Secrets must come from environment and never be hardcoded.
- Production must use separate credentials and TLS-protected endpoints.

## 6. Security Requirements (Build-time and Runtime)

- JWT signing secret management and rotation strategy.
- Password hashing using bcrypt.
- Scope-based authorization on protected routes.
- Input validation for all write endpoints.
- Rate limiting and abuse controls at gateway.
- Audit logs for moderation and payout-critical events.

## 7. Testing Requirements

- Unit tests for each service core logic.
- Contract tests for gateway-to-service behavior.
- Integration tests for event chains and Mongo persistence.
- End-to-end tests for buyer and seller flows.
- Smoke tests in CI and before deployment.

## 8. CI/CD Requirements

- CI stages: install, lint, unit, integration, security scan, build.
- Artifact/version strategy per service.
- CD stages: dev -> staging -> production.
- Rollback strategy and release notes for each deployment.

## 9. Build Sequence (Start Now)

### Phase 1: Foundation stabilization (completed)

1. Environment-based gateway service URLs. (done)
2. Service-level environment templates. (done)
3. Docker compose network wiring for internal service routing. (done)

### Phase 2: Persistence and reliability (completed)

1. Persist auth users and refresh tokens in MongoDB. (done)
2. Add token revocation endpoint. (done)
3. Add DLQ/retry/idempotency for event consumers. (done)

### Phase 3: Quality and observability (in progress)

1. Add test suites across services.
2. Add metrics/log/tracing instrumentation.
3. Add CI workflow with required quality gates.

### Phase 4: Product hardening

1. Payment provider adapter.
2. Expanded admin and moderation controls.
3. Performance and security hardening.

## 10. Completion Criteria

- Full stack starts with Docker and all services healthy.
- Critical buyer flow (login -> browse -> order -> pay -> ship -> notify) passes.
- Core tests pass in CI.
- No unresolved critical security findings.
- Observability dashboards and alerts are active.
