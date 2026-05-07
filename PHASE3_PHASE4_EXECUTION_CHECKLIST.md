# Phase 3 and Phase 4 Execution Checklist

This checklist converts remaining roadmap items into actionable, verifiable work.

## Phase 3: Quality and Observability

### 1. Testing Coverage Expansion

- [ ] Add missing unit tests for services currently without real test scripts:
  - [ ] `services/api-gateway`
  - [ ] `services/inventory-service`
  - [ ] `services/shipping-service`
  - [ ] `services/seller-service`
  - [ ] `services/messaging-service`
  - [ ] `services/notification-service`
  - [ ] `services/analytics-service`
  - [ ] `services/search-service`
- [ ] Add gateway contract tests for auth/scope-protected routes.
- [ ] Add at least one failure-path integration test per critical event chain:
  - [ ] payment failure/retry/DLQ path
  - [ ] shipping event replay path
  - [ ] review moderation reject/flag path

Acceptance:
- `npm run test:unit:all` passes.
- `npm run test:smoke` passes.
- New tests cover both success and failure paths for critical flows.

### 2. CI Quality Gates Hardening

- [ ] Add lint configuration and scripts at root and service level.
- [ ] Add format check gate (non-mutating) to CI.
- [ ] Convert security scan from informational to enforced threshold by policy.
- [ ] Add test result summary artifact upload in CI.

Acceptance:
- CI fails on lint/format violations.
- CI fails when security threshold policy is breached.

### 3. Observability Baseline

- [ ] Introduce request/correlation ID propagation from gateway through all services and event payloads.
- [ ] Standardize structured logs (JSON, consistent fields).
- [ ] Add core service-level metrics:
  - [ ] request rate, error rate, latency
  - [ ] RabbitMQ consumer lag/retry/DLQ counts
- [ ] Add dashboards and minimum alert rules (service down, error spike, queue growth).

Acceptance:
- A single request can be traced across gateway + at least 2 downstream services.
- Dashboards show system health and queue behavior in real time.

## Phase 4: Product Hardening

### 1. Payment Provider Adapter

- [ ] Introduce payment adapter interface with mock + real provider implementation boundary.
- [ ] Add webhook signature verification.
- [ ] Add idempotent webhook handling and replay safety.

Acceptance:
- Provider can be swapped via config without order-service changes.
- Webhook requests fail closed when signature validation fails.

### 2. Admin and Moderation Depth

- [ ] Add moderation audit trail endpoints and query filters.
- [ ] Add admin operations for dispute/refund moderation workflow.
- [ ] Add seller compliance or fraud-review hooks where applicable.

Acceptance:
- Admin can list and filter moderation actions with actor/time/reason metadata.

### 3. Frontend Productization

- [ ] Add production frontend build pipeline and environment-driven API URL config.
- [ ] Improve role-based navigation/guards (buyer, seller, admin).
- [ ] Improve resilient error UX for gateway failures and retries.

Acceptance:
- Production build is deterministic in CI.
- Role-specific journeys are testable and protected.

## Run Commands

- Unit tests (auto-discovers runnable service tests):

```bash
npm run test:unit:all
```

- Smoke + integration checks:

```bash
npm run test:smoke
```

- Full validation:

```bash
npm run test:all
```

## Current Status Notes

- CI exists: `.github/workflows/ci.yml`
- Unit test aggregator exists: `scripts/run-unit-tests-all.js`
- Remaining work is focused on coverage depth, stricter quality gates, and observability/product hardening.
