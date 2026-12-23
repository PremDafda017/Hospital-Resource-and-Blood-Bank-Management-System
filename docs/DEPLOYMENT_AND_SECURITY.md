# HemoCare 2.0 Security Architecture & Deployment Guide

## Immediate Action Item: Credential Rotation Advisory
During the codebase audit, a previously committed MongoDB Atlas connection string containing database user credentials (`msigf4_db_user`) and a legacy frontend `.env.example` variable (`REACT_APP_RAZORPAY_KEY_SECRET`) were identified and removed from code.
Before production deployment:
1. Rotate the MongoDB Atlas database user password immediately in MongoDB Atlas -> Database Access.
2. Rotate any Clerk Secret Key, SMTP App Password, or Razorpay Key Secret previously stored in `.env` or local archives.
3. Ensure `.env` files are never committed to Git or bundled into source ZIP archives.

## Authentication & Environment Isolation
- Set `ENFORCE_AUTH=true` in production and staging server environments so unauthenticated API calls are rejected cleanly with `401 Unauthorized`.
- Configure `CLERK_JWKS_URL` (or `CLERK_PEM_PUBLIC_KEY`) and `CLERK_ISSUER` per environment (development, staging, production must use separate Clerk instances and separate MongoDB databases).
- Configure `ALLOWED_ORIGINS` strictly to your deployed frontend origins (comma-separated). Do not enable `REACT_APP_ALLOW_REMOTE_FALLBACK=true` in isolated local/staging test builds.

## Payment Security (Razorpay)
- Keep `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` strictly in `server/.env`. Only the public key `REACT_APP_RAZORPAY_KEY_ID` belongs on the client.
- Client components must never trust checkout modal callbacks alone: `RazorpayPayment.jsx` calls `POST /api/payment/create-order` server-side and validates cryptographic HMAC-SHA256 signatures through `POST /api/payment/verify`.
- Set `ALLOW_TEST_PAYMENT_STUB=false` (or omit it) in production; stub orders are strictly blocked when `NODE_ENV=production`.
- Configure `RAZORPAY_WEBHOOK_SECRET` for asynchronous payment/refund reconciliation (`POST /api/payment/webhook`).

## Transactional Email Setup
- Supported providers (`EMAIL_PROVIDER`): `smtp`, `resend`, `brevo`, `sendgrid`.
- Persistent delivery tracking uses the `EmailJob` collection with idempotency keys, exponential retry backoff (`server/jobs/scheduler.js`), and provider webhook support (`POST /api/webhooks/email`).
- Privacy Policy Enforcement: Email notifications do NOT include sensitive clinical diagnoses or raw message bodies. Direct message emails instruct recipients to sign in to HemoCare.

## OWASP & Privacy (DPDP Alignment Readiness)
Implemented technical controls (subject to organizational legal & clinical compliance review):
- **Helmet Security Headers & Rate Limiting**: API, Auth, and Payment rate limiters configured in `server/middleware/security.js`.
- **NoSQL Injection Prevention**: Request body, query, and parameter sanitization strips keys beginning with `$` or containing `.`.
- **Atomic Concurrency Safeguards**: Blood unit FEFO reservation, bed admission/transfer, and inventory deduction use atomic MongoDB `findOneAndUpdate` conditional predicates (`$gte`, `status: "Available"`) to prevent double booking and negative stock.
- **Sensitive Log Redaction & Privacy-Safe QR Verification**: Public verification endpoints (`/api/verify/blood-unit/:unitCode`, `/api/verify/certificate/:certNumber`) omit full patient/donor identities.
- **PWA Safety**: `public/sw.js` caches static shell assets only and explicitly bypasses `/api/` and `/socket.io/` routes so clinical or patient API data is never stored offline indiscriminately.
