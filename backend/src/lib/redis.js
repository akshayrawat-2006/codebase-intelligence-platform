import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import IORedis from "ioredis";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export function isRedisEnabled() {
  return Boolean(process.env.REDIS_URL?.trim());
}

export function getRedisConnection() {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const options = {
    // Required by BullMQ for blocking worker connections
    maxRetriesPerRequest: null,
  };

  if (redisUrl.startsWith("rediss://")) {
    options.tls = {};
  }

  const client = new IORedis(redisUrl, options);
  client.on("error", (err) => {
    console.error("[redis] Connection error:", err.message);
  });
  return client;
}
