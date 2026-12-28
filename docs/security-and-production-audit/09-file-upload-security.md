# File Upload Security Audit

## Profile photos

`server/src/modules/auth/middleware/profilePhotoUpload.js`:
- Multer memory storage
- 5 MB limit
- exactly one file
- signature detection for JPEG, PNG, and WebP

`server/src/modules/auth/services/profilePhotoService.js`:
- rechecks size and signature
- stores in Cloudinary as authenticated/private assets
- uses random public IDs
- fetches private assets through 60-second signed URLs
- validates downloaded size and signature
- sends image bytes only with `X-Content-Type-Options: nosniff`

## Body-metric photos

`server/src/modules/fitness/middleware/bodyMetricPhotoUpload.js` and `bodyMetricPhotoService.js` implement the same 5 MB, signature, private-asset, owner-scoped, and short-lived retrieval pattern.

## Confirmed controls

- No disk writes on the Express server
- Owner scoping for metric photo operations
- Private asset type
- Size and signature revalidation
- No public Cloudinary URL is returned
- Tests cover MIME signatures and limits

## Residual risks

- Signature checks do not fully parse/decode image structure and cannot prove image safety.
- MIME signatures alone do not detect polyglot or malformed image files.
- Cloudinary processing configuration and account restrictions were not inspected.
- Multer `fields: 0` and `parts: 1` are used for profile uploads, but route-level behavior should be integration-tested.
- Private-download and Cloudinary credential configuration is deployment-dependent.

*** Add File: docs/security-and-production-audit/10-secrets-and-environment.md
# Secrets and Environment Audit

## JWT secrets

`server/src/config/env.js` validates:
- production JWT access/refresh secrets are present
- each is at least 32 characters
- placeholder values are rejected
- access and refresh secrets differ

Development intentionally generates ephemeral secrets and warns that sessions reset after restart.

## VAPID

Production requires public key, private key, and subject together. Private keys are not documented in source and `.env` is excluded by `.gitignore`.

## Cloudinary

`CLOUD_NAME`, `CLOUD_API`, and `CLOUD_SECRET` are read at operation time. Missing configuration returns 503 rather than storing public assets.

## Database mismatch

`env.js` accepts `MONGO_URI` or `MONGO_DB_URL`, but `dataBaseConnection.js` reads only `MONGO_DB_URL`. This is a confirmed deployment startup defect.

## Secret risk

No literal secrets were found in tracked source. `.env` files are present locally but excluded by `.gitignore`.

Runtime verification is required for:
- production secret values and rotation
- Cloudinary private delivery mode
- VAPID configuration
- auth cookie domain/SameSite
- MongoDB URI and network restrictions

