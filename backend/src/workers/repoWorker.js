
import { Worker } from "bullmq";
import prisma from "../lib/prisma.js";
import { getRedisConnection } from "../lib/redis.js";
import { REPO_QUEUE_NAME } from "../queues/repoQueue.js";
import { ingestRepository } from "../services/aiService.js";

const connection = getRedisConnection();

const worker = new Worker(
  REPO_QUEUE_NAME,
  async (job) => {
    const { repositoryId, url, localPath } = job.data;

    console.log(
      `[worker] Starting job ${job.id} for repository ${repositoryId}`
    );

    await prisma.repository.update({
      where: { id: repositoryId },
      data: { status: "INDEXING", errorMessage: null },
    });

    try {
      if (!url) {
        throw new Error(
          "A GitHub URL is required. Local paths are not supported by the deployed AI service."
        );
      }

      const result = await ingestRepository(repositoryId, url);

      await prisma.repository.update({
        where: { id: repositoryId },
        data: {
          status: "READY",
          errorMessage: null,
        },
      });

      console.log(
        `[worker] Finished repository ${repositoryId}: ${result.files_indexed} files, ${result.chunks_created} chunks`
      );

      return result;
    } catch (err) {
      await prisma.repository.update({
        where: { id: repositoryId },
        data: {
          status: "FAILED",
          errorMessage: err.message,
        },
      });

      console.error(
        `[worker] Failed repository ${repositoryId}: ${err.message}`
      );

      throw err;
    }
  },
  {
    connection,
    concurrency: 2,
  }
);

worker.on("ready", () => {
  console.log(
    `[worker] Listening for jobs on queue "${REPO_QUEUE_NAME}"`
  );
});

async function shutdown() {
  await worker.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
