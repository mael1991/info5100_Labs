# Operational Runbook: Incident Recovery & DLQ Management

This document provides standardized procedures for handling production downtime, stuck processing states, and RabbitMQ Dead Letter Queue (DLQ) message replay.

## 1. Verifying System Health

If a service is suspected of being down or unresponsive:
1. **Check Gateway Status**: Call `GET http://localhost:4000/health`. If it fails, the API Gateway is down.
2. **Check Container Status**: Run `docker compose ps` to verify all services are in an `Up` state.
3. **Check Service Logs**: Use `docker compose logs --tail=100 <service-name>` (e.g., `docker compose logs catalog-service`) to look for fatal exceptions or `Connection Refused` errors indicating MongoDB/RabbitMQ connectivity issues.

## 2. Handling Stuck Orders & Payments

Due to the event-driven architecture, a failure in a downstream service might leave orders in an intermediate state (e.g., `pending` but never `paid`).

- **Symptom:** Order placed, but payment escrow fails.
- **Diagnosis:** The `order.placed` event was successfully published, but `payment-service` crashed before catching it.
- **Resolution:** The RabbitMQ broker securely holds the unacknowledged `order.placed` message. Once `payment-service` is restarted, it will automatically consume the message and complete the flow. 
- **If Retries Exhausted:** If the service consumes the message but throws an error (e.g., database constraint failure) 3 times, the message is banished to to the DLQ (`payment-service.dlq`). See Section 3.

## 3. Managing the Dead Letter Queue (DLQ)

Poison messages—events that repeatedly crash a service—are routed to a DLQ to prevent blocking the entire event pipeline.

### Inspecting Poison Messages
1. Open the RabbitMQ Management UI: `http://localhost:15672` (Username: `guest` / Password: `guest`)
2. Navigate to the **Queues** tab and locate the specific DLQ (e.g., `order-service.dlq`).
3. Click "Get Message" to inspect the payload.
4. **Crucial Step:** Expand the `headers` block of the message. You will see an `x-last-error` field. This tells you exactly *why* the message failed during its final retry attempt (e.g., `MongoServerError: E11000 duplicate key error`).

## 4. DLQ Replay Execution

Once you have identified the root cause of the broken message (e.g., fixed a bug in the code, or repaired broken database state), you must REPLAY the message back to the main exchange so the service can process it again.

We have an automated script for this.

**Usage:**
```bash
npm run runbook:replay -- --service <service-name>
```

**Example (Recovering failed payment events):**
```bash
npm run runbook:replay -- --service payment-service
```

> [!WARNING]
> The replay script processes the entire DLQ at once in bulk. Ensure the underlying bug is completely resolved before running the script, otherwise the messages will just fail 3 more times and end up back in the DLQ!
