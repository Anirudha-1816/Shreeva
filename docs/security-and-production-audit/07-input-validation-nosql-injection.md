# Input Validation and NoSQL Injection Audit

## Key rejection

`server/src/app.js` recursively rejects:
- keys starting with `$`
- keys containing `.`
- `__proto__`
- `constructor`
- `prototype`

It checks `req.body`, `req.query`, and `req.params` before routes. This is a strong baseline against MongoDB operator and prototype-key abuse.

## Zod validation

Many write routes use Zod schemas:
- auth
- tasks
- habits
- finance
- fitness
- food
- journal
- goals
- settings
- pushes
- reviews

`validate()` replaces `req.body` with transformed Zod output. Controllers generally use the service payload only.

## Mongoose and ownership

Mongoose schemas enforce selected types, enums, lengths, ranges, and required fields. Some query parameters remain route/controller-specific rather than uniformly Zod-validated.

## Positive tests

Server tests cover invalid dates, ownership references, malformed workout data, validation envelope details, and unsupported fields. The 88-test server suite passed.

## Residual risk

- Query parameter schemas are not uniform across every feature.
- Numeric parsing may allow unexpected values in some endpoint-specific code.
- Pagination limits should be audited endpoint by endpoint for large-result and resource-exhaustion behavior.
- Regex searches, if used, should escape user input rather than compile raw regex.

No confirmed NoSQL operator-injection vulnerability was found in the source inspected.

