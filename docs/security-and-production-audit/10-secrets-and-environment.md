# Secrets and Environment Audit

## JWT secrets

`server/src/config/env.js` validates:
- production JWT access/refresh secrets are present
- each secret is at least 32 characters
- placeholder values are rejected
- access and refresh secrets differ

Development intentionally generates ephemeral secrets and warns that sessions reset after restart.

## VAPID

Production requires public key, private key, and subject together. Private keys are not documented in source and `server/.env` is excluded by `.gitignore`.

## Cloudinary

`CLOUD_NAME`, `CLOUD_API`, and `CLOUD_SECRET` are read at operation time. Missing configuration returns 503 rather than storing public assets.

## Database mismatch

`server/src/config/env.js` accepts `MONGO_URI` or `MONGO_DB_URL`, but `server/src/config/dataBaseConnection.js` reads only `MONGO_DB_URL`. This is a confirmed deployment startup defect.

## Repository secret check

No literal secrets were found in tracked source. Local `.env` files are present but excluded by `.gitignore`.

Runtime verification is required for:
- production secret values and rotation
- Cloudinary private delivery mode
- VAPID configuration
- auth cookie domain and SameSite
- MongoDB URI and network restrictions
