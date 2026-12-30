import { Worker } from "bullmq";
import prisma from "../lib/prisma.js";
import { getRedisConnection } from "../lib/redis.js";
import { REPO_QUEUE_NAME } from "../queues/repoQueue.js";
import { ingestRepository } from "../services/aiService.js";
import { cloneGithubRepo } from "../services/githubService.js";

const connection = getRedisConnection();

const worker = new Worker(
  REPO_QUEUE_NAME,
  async (job) => {
    const { repositoryId, localPath, url } = job.data;
    console.log(`[worker] Starting job ${job.id} for repository ${repositoryId}`);

    await prisma.repository.update({
      where: { id: repositoryId },
      data: { status: "INDEXING", errorMessage: null },
    });

    try {
      let targetPath = localPath;

      if (!targetPath && url) {
        console.log(`[worker] Cloning ${url} ...`);
        targetPath = await cloneGithubRepo(repositoryId, url);
        await prisma.repository.update({
          where: { id: repositoryId },
          data: { localPath: targetPath },
        });
      }

      const result = await ingestRepository(repositoryId, targetPath);

      await prisma.repository.update({
        where: { id: repositoryId },
        data: { status: "READY", errorMessage: null },
      });

      console.log(
        `[worker] Finished repository ${repositoryId}: ${result.files_indexed} files, ${result.chunks_created} chunks`
      );
      return result;
    } catch (err) {
      await prisma.repository.update({
        where: { id: repositoryId },
        data: { status: "FAILED", errorMessage: err.message },
      });
      console.error(`[worker] Failed repository ${repositoryId}: ${err.message}`);
      throw err;
    }
  },
  {
    connection,
    concurrency: 2,
  }
);

worker.on("ready", () => {
  console.log(`[worker] Listening for jobs on queue "${REPO_QUEUE_NAME}"`);
});

async function shutdown() {
  await worker.close();
  await connection.quit();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
