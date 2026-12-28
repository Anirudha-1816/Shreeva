# Backend Reliability Audit

## Startup

Startup validates environment, connects MongoDB, initializes push indexes/scheduler, then listens.

Confirmed problems:
- MongoDB mismatch can prevent startup if only `MONGO_URI` is set.
- Production VAPID variables are required even if the feature is intentionally disabled.
- Ephemeral development JWT secrets intentionally invalidate sessions after restart.

## Shutdown

SIGTERM/SIGINT stop the push cron and close the HTTP server. Database connection shutdown is not explicitly handled.

## Errors

The central error handler hides 5xx messages and logs server errors. Development exposes stack traces. Rate-limit responses contain JSON envelopes and `Retry-After`.

## External operations

Cloudinary calls have bounded retrieval timeouts and cleanup logic. Push sends are Promise.all per subscription and update delivery status.

## Account deletion

Cloudinary photo cleanup occurs before MongoDB transaction. A partial external-asset deletion can leave account deletion inconsistent. The transaction requires a replica set.

## Missing production controls

- No durable error monitoring/trace sink
- No backup/restore runbook
- No database migrations
- No load shedding beyond body size and rate limits
- No health detail for MongoDB/dependency status
- Health endpoint does not report dependency readiness
- No explicit DB TLS/pool policy beyond Mongoose defaults

