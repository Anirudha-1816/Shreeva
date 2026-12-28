# Database Security Audit

## MongoDB owner scoping

The dashboard and feature services consistently pass `userId` into initial matches/queries. Cross-user references are additionally validated in selected task, goal, fitness, and photo workflows.

## Unsafe operators

The app rejects unsafe keys at the HTTP boundary. Mongoose/ObjectId casts also convert invalid IDs to controlled 400 responses in the error handler.

## Refresh-token storage

Only a SHA-256 refresh-token hash is stored. Raw refresh tokens are never returned by refresh/Mongo code, though signup/login controllers expose the cookie and return no raw refresh token.

## Transactions

Account deletion uses `mongoose.startSession()` and `withTransaction()` for MongoDB document deletions. Account deletion also requires Cloudinary cleanup outside that transaction.

MongoDB transactions require replica set or Atlas. Tests cover transaction inventory conceptually but do not exercise a live database.

## Residual database risks

- `MONGO_DB_URL`/`MONGO_URI` mismatch
- No source-code migration framework
- No database backup/restore automation documented
- No MongoDB TLS/network policy can be confirmed from source
- TTL index expiration is available for refresh tokens, subject to MongoDB TTL timing
- No database audit logging or durable security log integration

