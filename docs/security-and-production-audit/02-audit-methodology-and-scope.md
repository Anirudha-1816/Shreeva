# Audit Methodology and Scope

## Audited areas

- Express middleware and route mounting
- JWT, refresh cookies, login/signup, logout
- CORS, origin trust, CSRF exposure
- Zod/Mongoose validation
- MongoDB queries and user ownership
- Express rate limits
- Profile and body-metric uploads
- Cloudinary private assets
- PWA/service-worker caching
- Push subscription handling and scheduler
- Account export/deletion
- Environment validation and deployment files
- Dependency advisories
- Existing documentation versus source implementation

## Evidence sources

- `server/src/app.js`
- `server/src/middleware/`
- `server/src/config/`
- `server/src/modules/*/{routes,controllers,services,models,validations,middleware}/`
- `client/src/api/`, `client/src/features/auth/`, `client/src/App.jsx`, `client/pwa.config.js`, `client/public/push-handler.js`
- `deploy/nginx.conf`, `client/vercel.json`, `server/ecosystem.config.cjs`
- `README.md`, `PROGRESS.md`, `PROJECT_KNOWLEDGE.md`, `handoff.md`, `SMOKE_TEST.md`
- Server/client unit and route tests
- `npm audit --omit=dev`

## Method

1. Trace public and authenticated routes.
2. Trace request data through validator/controller/service/model.
3. Search for owner filters on reads, updates, deletes, and related references.
4. Compare cookie and CORS behavior across same-origin/cross-origin assumptions.
5. Check external asset, push, scheduler, and account-deletion workflows.
6. Separate confirmed behavior, potential risk, and unverified deployment state.

## Not verified

- Deployed MongoDB network policy
- Actual Render/Vercel environment variables
- Reverse-proxy headers and client IP forwarding
- Real Cloudinary account delivery/delete policy
- HTTPS/TLS configuration
- Browser CSRF behavior in production
- Closed-browser push delivery
- Backup, monitoring, and alerting setup
- Redis or multi-instance deployments

