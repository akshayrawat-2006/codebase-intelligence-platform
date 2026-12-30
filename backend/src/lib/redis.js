
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import IORedis from "ioredis";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export function getRedisConnection() {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    throw new Error("REDIS_URL environment variable is missing");
  }

  const connection = new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
  });

  connection.on("connect", () => {
    console.log("[Redis] Connecting...");
  });

  connection.on("ready", () => {
    console.log("[Redis] Connection ready!");
  });

  connection.on("error", (err) => {
    console.error("[Redis] Connection error:", err.message);
  });

  return connection;
}
