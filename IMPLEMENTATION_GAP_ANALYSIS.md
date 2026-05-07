# Implementation Gap Analysis and Build Roadmap

Update (April 2026): A GitHub Actions CI workflow is now present at `.github/workflows/ci.yml` and runs unit + smoke/integration checks. Remaining CI work is to harden quality gates (linting/formatting enforcement, stricter security fail thresholds, and expanded automated checks), not to create CI from scratch.

## Current Coverage Snapshot

The codebase already includes the full microservice set and core event-driven architecture:

- API gateway with auth verification, scope checks, and rate limiting.
- Auth service with OAuth2 code flow, token issue, and refresh.
- Core domain services for catalog, inventory, order, payment, shipping, review, seller, messaging, notification, analytics, search.
- RabbitMQ integration with topic events across services.
- Docker Compose orchestration for local stack.

## Priority Gaps (What Must Be Built/Upgraded)

### P0: Production blockers

1. Service-to-service URL configuration in containers
- Current gateway service URLs are hardcoded to localhost, which breaks in Docker networking.
- Requirement: use environment-based internal hostnames (example: http://auth-service:4001) for container mode and localhost for local mode.

2. Auth persistence and token durability
- Users, auth codes, and refresh tokens are in-memory.
- Requirement: persist users and refresh tokens in database, and add token revocation/blacklist strategy.

3. Secrets and credential management
- Secrets and defaults are embedded in source and compose.
- Requirement: move all secrets to environment variables and secure secret store patterns.

4. Event reliability hardening
- Consumers ack after try/catch, but no dead-letter exchange, retry policy, or poison message handling.
- Requirement: durable exchange/queues, retry with backoff, DLQ, and idempotency keys.

### P1: Release-critical quality and operations

1. Test coverage is insufficient
- Only one frontend Selenium-style test currently exists.
- Requirement: service unit tests, gateway contract tests, integration tests for RabbitMQ flows, and end-to-end purchase path tests.

2. Observability baseline is incomplete
- Basic logs exist, but no metrics/tracing/alerts dashboards are defined.
- Requirement: structured logs, request ID propagation across all services, metrics, traces, and alert thresholds.

3. Environment contracts and config docs
- No .env example files per service.
- Requirement: document required env vars, defaults, and per-environment overrides.

4. CI pipeline
- CI workflow exists and executes unit tests plus smoke/integration checks.
- Requirement: add stricter staged gates (lint/format/security enforcement), and broaden automated checks coverage.

### P2: Feature completeness improvements

1. Payment provider abstraction
- Current payment appears simulated.
- Requirement: provider adapter boundary and webhook signature verification.

2. Seller/admin operations depth
- Core endpoints exist, but richer admin workflows and audit views are minimal.
- Requirement: moderation audit trail and admin-level management endpoints.

3. Frontend productization
- Frontend exists as a static file application and test harness.
- Requirement: production frontend build pipeline, API base-url handling, error UX, and role-based page controls.

## Requirement-to-Status Matrix

1. Identity and OAuth2: Partial
- Implemented: register/login/authorize/token/refresh/verify.
- Missing: persistent auth state, revocation strategy, secret rotation plan.

2. Gateway auth and authorization: Partial
- Implemented: JWT verify via auth service, scope checks, rate limiting.
- Missing: environment-aware upstream URLs and stronger resilience patterns.

3. Core commerce domain (catalog, inventory, orders, shipping, reviews): Mostly implemented
- Implemented: essential routes and event hooks.
- Missing: stronger validation rules, idempotency, replay safety, and dispute/refund depth.

4. Event-driven architecture: Partial
- Implemented: event publish/consume for required major topics.
- Missing: DLQ, retries, durable topology, consumer monitoring.

5. Search, analytics, notifications, messaging: Implemented baseline
- Missing: SLO metrics, abuse controls, advanced filtering/performance, lifecycle retention policy.

6. Security and compliance: Partial
- Missing: hardened secret handling, security tests, audit immutability policy.

7. Testing and CI/CD: Not sufficient
- Missing: multi-layer testing and automated pipelines.

## Execution Roadmap (Recommended)

### Phase 1 (Stabilize and make deployable)

1. Fix gateway service discovery for Docker and local modes.
2. Add per-service .env.example files and central config docs.
3. Externalize secrets and remove hardcoded defaults.
4. Add healthcheck endpoints into compose with startup ordering by readiness.

Acceptance criteria:
- Full Docker stack boots and all health endpoints pass.
- End-to-end smoke flow works through gateway in container mode.

### Phase 2 (Reliability and security hardening)

1. Persist auth users/refresh tokens in DB.
2. Implement token revocation and rotation handling.
3. Upgrade RabbitMQ topology to durable queues/exchange + DLQ/retries.
4. Add idempotency checks on payment/order event handlers.

Acceptance criteria:
- Service restarts do not lose auth/session state.
- Duplicate event delivery does not duplicate business actions.

### Phase 3 (Quality gates and observability)

1. Add unit tests for each service core logic.
2. Add contract tests for gateway routes and auth scopes.
3. Add integration tests for event flows.
4. Add metrics and trace instrumentation + alerting baselines.

Acceptance criteria:
- CI runs tests on each push/PR.
- Dashboard shows request/error/latency and queue lag.

### Phase 4 (Product polish)

1. Harden frontend UX and role views.
2. Expand admin/moderation workflows.
3. Add production-ready payment provider adapter.

Acceptance criteria:
- Buyer, seller, and admin journeys are fully testable in UI and API.

## Immediate Next Build Tasks (Top 10)

1. Parameterize gateway upstream URLs via environment variables.
2. Create root-level environment guide and service env templates.
3. Replace auth in-memory stores with MongoDB models.
4. Add refresh token revocation endpoint and policy.
5. Add RabbitMQ DLQ and retry exchanges for all consumers.
6. Add idempotency key handling in payment and order transitions.
7. Add integration test: order.placed -> payment.captured -> shipment.created -> shipment.delivered.
8. Add integration test: verified purchase review approval updates catalog rating.
9. Add CI workflow for lint, unit, integration, and security checks.
10. Add runbook for incident recovery and message replay.
