import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { config } from "../config.js";
import { SCHEMA_SQL } from "./schema.js";

let pool: Pool | undefined;
let schemaReady = false;

export async function connectToDatabase(): Promise<Pool> {
  if (!pool) {
    pool = mysql.createPool({
      uri: config.databaseUrl,
      connectionLimit: 10,
      timezone: "Z", // store and read DATETIME values as UTC
      charset: "utf8mb4",
      multipleStatements: false,
    });
  }
  await pool.query("SELECT 1");
  if (!schemaReady) {
    await ensureSchema(pool);
    schemaReady = true;
  }
  return pool;
}

async function ensureSchema(db: Pool): Promise<void> {
  const statements = SCHEMA_SQL
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  for (const statement of statements) {
    await db.query(statement);
  }
}

export function getPool(): Pool {
  if (!pool) throw new Error("MySQL has not been connected yet");
  return pool;
}

/** SELECT helper: returns typed rows. */
export async function select<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await getPool().query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

/** INSERT/UPDATE/DELETE helper. */
export async function execute(sql: string, params: unknown[] = []): Promise<ResultSetHeader> {
  const [result] = await getPool().execute<ResultSetHeader>(sql, params as never[]);
  return result;
}

export async function closeDatabase(): Promise<void> {
  await pool?.end();
  pool = undefined;
  schemaReady = false;
}

/** Parse a JSON text column, falling back when empty or invalid. */
export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined || value === "") return fallback;
  if (typeof value === "object") return value as T;
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return fallback;
  }
}

/** Escape LIKE wildcards in user input. */
export function likeEscape(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
