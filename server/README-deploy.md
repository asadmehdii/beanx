# Backend deploy (Railway)

- Uses Node 20 base image and installs ffmpeg.
- Build with `npm run build`, start with `npm run start`.
- Environment variables:
  - DATABASE_URL (Postgres/Neon) for production
  - STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (optional in dev)
  - ENABLE_CRON (default disabled)

Health endpoint: `/api/health` returns `{ status: ok, db: connected, driver: postgres|sqlite }`. 