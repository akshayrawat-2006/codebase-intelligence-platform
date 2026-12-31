import { Router } from "express";
import prisma from "../lib/prisma.js";
import { isRedisEnabled } from "../lib/redis.js";
import { requireAuth } from "../middleware/auth.js";
import { enqueueRepoIndexing } from "../queues/repoQueue.js";
import { processRepository } from "../workers/repoWorker.js";
import {
  extractRepoName,
  isValidGithubUrl,
  removeClonedRepo,
} from "../services/githubService.js";

const router = Router();
router.use(requireAuth);

// GET /api/repositories
router.get("/", async (req, res) => {
  const repositories = await prisma.repository.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { files: true, chunks: true, conversations: true } },
    },
  });

  res.json({ repositories });
});

// GET /api/repositories/:id
router.get("/:id", async (req, res) => {
  const repository = await prisma.repository.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: {
      files: {
        orderBy: { path: "asc" },
        select: { id: true, path: true, language: true, size: true },
      },
      _count: { select: { chunks: true, conversations: true } },
    },
  });

  if (!repository) {
    return res.status(404).json({ error: "Repository not found" });
  }

  res.json({ repository });
});

// POST /api/repositories
router.post("/", async (req, res) => {
  const url = req.body?.url?.trim() || null;
  const localPath = req.body?.localPath?.trim() || null;
  const files = Array.isArray(req.body?.files) ? req.body.files : null;
  let name = req.body?.name?.trim() || "";

  const hasUploadedFiles = files && files.length > 0;
  if (!url && !localPath && !hasUploadedFiles) {
    return res
      .status(400)
      .json({ error: "Please provide a GitHub URL or choose a local folder" });
  }

  if (url && !isValidGithubUrl(url)) {
    return res.status(400).json({
      error: "Please enter a valid GitHub URL (e.g. https://github.com/owner/repo)",
    });
  }

  if (!name && url) {
    name = extractRepoName(url);
  }
  if (!name && hasUploadedFiles) {
    name = files[0].path?.split("/")[0] || "Uploaded Folder";
  }

  if (!name) {
    return res.status(400).json({ error: "Repository name is required" });
  }

  const storedPath = hasUploadedFiles
    ? `Uploaded folder (${files.length} files)`
    : localPath;

  const repository = await prisma.repository.create({
    data: {
      name,
      localPath: storedPath,
      url,
      status: "PENDING",
      userId: req.user.id,
    },
  });

  try {
    if (isRedisEnabled()) {
      const job = await enqueueRepoIndexing({
        repositoryId: repository.id,
        localPath,
        url,
        files,
      });

      return res.status(202).json({
        message: "Repository queued for indexing",
        jobId: job?.id,
        repository,
      });
    }

    // Fallback when Redis is not configured (e.g. free single-service hosting)
    setImmediate(() => {
      processRepository({
        repositoryId: repository.id,
        localPath,
        url,
        files,
      }).catch(() => {});
    });

    return res.status(202).json({
      message: "Repository indexing started",
      repository,
    });
  } catch (err) {
    const failedRepo = await prisma.repository.update({
      where: { id: repository.id },
      data: { status: "FAILED", errorMessage: err.message },
    });

    res.status(500).json({
      error: "Failed to queue repository for indexing",
      details: err.message,
      repository: failedRepo,
    });
  }
});

// DELETE /api/repositories/:id
router.delete("/:id", async (req, res) => {
  const repository = await prisma.repository.findFirst({
    where: { id: req.params.id, userId: req.user.id },
  });

  if (!repository) {
    return res.status(404).json({ error: "Repository not found" });
  }

  await prisma.repository.delete({ where: { id: repository.id } });
  await removeClonedRepo(repository.id);
  res.json({ message: "Repository deleted" });
});

export default router;
