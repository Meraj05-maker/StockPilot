# Deployment

Use Node.js 24 and PostgreSQL. Set DATABASE_URL with sslmode=require or verify-full, JWT_SECRET (at least 32 characters), NODE_ENV=production and HOST=0.0.0.0 on Render. Build: `npm ci --include=dev && npm run build`. Start: `node server/server.js`. Health check: `/healthz`. Back up existing data before deployment. Never commit credentials.
