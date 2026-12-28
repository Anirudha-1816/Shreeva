# Production Infrastructure Audit

## Deployment modes

The repository contains:
- Vercel rewrite to a hardcoded Render API
- Nginx upstream on port 5000
- PM2 fork configuration

The topology is not uniquely authoritative.

## Nginx

`deploy/nginx.conf`:
- redirects HTTP to HTTPS
- TLS protocols 1.2/1.3
- 30-second proxy timeouts
- 6 MB photo-route body limit
- security headers
- static asset cache
- SPA fallback
- proxy forwarding headers

Missing from the file:
- certificate values
- HSTS
- CSP
- Referrer-Policy
- Permissions-Policy
- certificate validation process
- backup/monitoring

## Vercel

`client/vercel.json` proxies `/api/*` to Render. This can keep browser requests same-site and allow `SameSite=Lax`.

The hardcoded destination must be operationally confirmed.

## Multi-instance risk

The Express limiter is in-process. PM2/Nginx/Render topology and trust proxy settings determine whether IP protection works. The push scheduler can execute once per running process unless Mongo claims are sufficient.

## Required runtime verification

- HTTPS/TLS
- proxy client-IP headers
- cookie domain/SameSite
- database network source restrictions
- Cloudinary account restrictions
- persistent worker or external scheduler
- logging and backups
- secrets outside source control

