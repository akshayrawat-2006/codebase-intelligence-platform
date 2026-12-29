import { Router } from "express";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { askRepository } from "../services/aiService.js";

const router = Router();
router.use(requireAuth);

// GET /api/conversations?repositoryId=...
router.get("/", async (req, res) => {
  const where = { userId: req.user.id };
  if (req.query.repositoryId) {
    where.repositoryId = String(req.query.repositoryId);
  }

  const conversations = await prisma.conversation.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      repository: { select: { id: true, name: true, status: true } },
    },
  });

  res.json({ conversations });
});

// POST /api/conversations
router.post("/", async (req, res) => {
  const repositoryId = req.body?.repositoryId;
  const title = req.body?.title?.trim() || "New Conversation";

  if (!repositoryId) {
    return res.status(400).json({ error: "repositoryId is required" });
  }

  const repository = await prisma.repository.findFirst({
    where: { id: repositoryId, userId: req.user.id },
  });

  if (!repository) {
    return res.status(404).json({ error: "Repository not found" });
  }

  const conversation = await prisma.conversation.create({
    data: {
      title,
      userId: req.user.id,
      repositoryId,
    },
  });

  res.status(201).json({ conversation });
});

// GET /api/conversations/:id/messages
router.get("/:id/messages", async (req, res) => {
  const conversation = await prisma.conversation.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: {
      repository: { select: { id: true, name: true, status: true } },
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  res.json({ conversation });
});

// POST /api/conversations/:id/ask
router.post("/:id/ask", async (req, res) => {
  const question = req.body?.question?.trim();
  const topK = Number(req.body?.topK) || 5;

  if (!question) {
    return res.status(400).json({ error: "question is required" });
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: req.params.id, userId: req.user.id },
    include: { repository: true },
  });

  if (!conversation) {
    return res.status(404).json({ error: "Conversation not found" });
  }

  if (conversation.repository.status !== "READY") {
    return res.status(400).json({
      error: `Repository is not ready yet (status: ${conversation.repository.status})`,
    });
  }

  // Save the user's question first
  const userMessage = await prisma.message.create({
    data: {
      role: "USER",
      content: question,
      conversationId: conversation.id,
    },
  });

  // Ask Python AI Service (RAG + Gemini)
  const aiResult = await askRepository(conversation.repositoryId, question, topK);

  // Save the AI's reply and source references
  const assistantMessage = await prisma.message.create({
    data: {
      role: "ASSISTANT",
      content: aiResult.answer,
      sources: aiResult.sources,
      conversationId: conversation.id,
    },
  });

  // Give new conversations a helpful title from the first question
  if (conversation.title === "New Conversation") {
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { title: question.slice(0, 60) },
    });
  }

  res.json({ userMessage, assistantMessage });
});

export default router;
