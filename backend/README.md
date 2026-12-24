# KS Steel backend

TypeScript-only Node.js API backed by MySQL / MariaDB (migrated from MongoDB in Dec 2026).

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create `.env.local` with `DATABASE_URL=mysql://user:password@127.0.0.1:3306/ks_steel`
   (plus `JWT_SECRET`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `PORT`).

3. Create the database (`CREATE DATABASE ks_steel CHARACTER SET utf8mb4;`). Tables are created on
   startup (src/db/schema.ts) and an empty catalogue is filled with the built-in products.

4. Start the development server:

   ```powershell
   npm run dev
   ```

The API listens on `http://localhost:4000` by default. Check
`http://localhost:4000/api/health` to verify both the API and database connection.

## Production build

```powershell
npm run build
npm start
```

The MongoDB client is created once and reused for the lifetime of the process.
Connection pool and timeout values intentionally use the official driver's
defaults until the deployment workload and MongoDB topology are known.

## Production (Hostinger VPS)

Pushing to `main` runs `.github/workflows/deploy-vps.yml`: GitHub builds the frontend and the API and
publishes them as the `vps-latest` release. The VPS installs it within ~2 minutes (pm2 app `ks`,
port 4102, settings in `/var/www/apps/ks/shared/.env.local`, uploads in `/var/www/apps/ks/shared/uploads`).

One-time data copy from MongoDB: `scripts/migrate-from-mongo.mjs` (see the comment at the top).
