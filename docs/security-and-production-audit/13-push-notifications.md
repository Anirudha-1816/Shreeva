# Push Notification Audit

## Subscription validation

Supported HTTPS push hosts are allowlisted. The endpoint, p256dh, auth, and optional expiration are strict-Zod validated.

Subscription storage:
- endpoint and keys are excluded from normal Mongoose queries
- endpoint is unique
- userId can be reassigned if the endpoint already exists

This is a potential subscription ownership/assignment risk that should be tested.

## Delivery

The IST scheduler runs only if VAPID values are configured. It creates a unique per-user/per-day `DailyReminderDelivery` document before sending. A one-process PM2/scheduler cannot establish duplicate prevention across duplicate worker processes unless Mongo unique creation is used consistently.

Expired subscriptions are deleted. 404/410 subscriptions are removed.

## Payload and click handling

Push payload URLs are constrained to the same origin in `push-handler.js`; invalid origins fall back to `/app/dashboard`.

## Production gaps

- Live delivery unverified
- Scheduler requires a continuously running process
- serverless deployments require an external scheduler
- VAPID private key must be deployment-only
- no distributed scheduler lock beyond the daily Mongo document claim

