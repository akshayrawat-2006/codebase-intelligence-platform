import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import prisma from "./lib/prisma.js";
import { isRedisEnabled } from "./lib/redis.js";
import { startRepoWorker } from "./workers/repoWorker.js";
import authRoutes from "./routes/auth.js";
import repositoryRoutes from "./routes/repositories.js";
import conversationRoutes from "./routes/conversations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const app = express();
const PORT = process.env.PORT || process.env.BACKEND_PORT || 4000;

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "15mb" }));

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", service: "backend", database: "connected" });
  } catch (err) {
    res.status(500).json({
      status: "error",
      service: "backend",
      database: "disconnected",
      error: err.message,
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/repositories", repositoryRoutes);
app.use("/api/conversations", conversationRoutes);

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend server running on port ${PORT}`);
});

if ((process.env.RENDER === "true" || process.env.RUN_WORKER === "true") && isRedisEnabled()) {
  startRepoWorker();
}
