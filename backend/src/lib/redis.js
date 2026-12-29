import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import IORedis from "ioredis";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

export function getRedisConnection() {
  return new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
    // Required by BullMQ for blocking worker connections
    maxRetriesPerRequest: null,
  });
}
