import { app } from "./app.js";
import { config } from "./config.js";
import { closeDatabase, connectToDatabase } from "./db/mysql.js";
import { seedDatabase } from "./db/seed.js";

async function start(): Promise<void> {
  try {
    await connectToDatabase();
    console.log("[Database] Connected to MySQL");
    await seedDatabase();
  } catch (error) {
    console.warn("[Database] MySQL is not connected yet. Check DATABASE_URL in .env.local.", error);
  }

  const host = process.env.HOST?.trim() || "127.0.0.1"; // only reachable through Nginx
  const server = app.listen(config.port, host, () => {
    console.log(`[Server] K.S. Steel Corporation Backend listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Received ${signal}; shutting down gracefully`);
    server.close(async (error) => {
      if (error) {
        console.error("HTTP server shutdown error:", error);
        process.exitCode = 1;
      }
      await closeDatabase();
    });
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

start().catch((error: unknown) => {
  console.error("Fatal startup error:", error);
  process.exitCode = 1;
});
