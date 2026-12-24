import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Settings come from backend/.env.local (on the VPS it links to /var/www/apps/ks/shared/.env.local).
const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: path.join(backendRoot, ".env.local") });
dotenv.config({ path: path.join(backendRoot, ".env") });

const portValue = process.env.PORT?.trim() || "4000";
const parsedPort = Number(portValue);
const port = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 4000;

export const config = {
  port,
  databaseUrl: process.env.DATABASE_URL?.trim() || "mysql://ks:ks@127.0.0.1:3306/ks_steel",
  jwtSecret: process.env.JWT_SECRET?.trim() || "ks_steel_superadmin_secret_key_change_in_production_2026",
  superadminEmail: process.env.SUPERADMIN_EMAIL?.trim() || "superadmin@kssteel.com",
  superadminPassword: process.env.SUPERADMIN_PASSWORD?.trim() || "SuperAdmin@123",
  frontendOrigin: process.env.FRONTEND_ORIGIN?.trim() || process.env.FRONTEND_URL?.trim() || "http://localhost:5173",
  nodeEnv: process.env.NODE_ENV?.trim() || "development",
} as const;
