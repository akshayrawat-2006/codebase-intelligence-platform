import { pathToFileURL } from "node:url";
import { Worker } from "bullmq";
import prisma from "../lib/prisma.js";
import { getRedisConnection } from "../lib/redis.js";
import { REPO_QUEUE_NAME } from "../queues/repoQueue.js";
import { ingestRepository } from "../services/aiService.js";

export async function processRepository({ repositoryId, localPath, url, files }) {
  await prisma.repository.update({
    where: { id: repositoryId },
    data: { status: "INDEXING", errorMessage: null },
  });

  try {
    const result = await ingestRepository(repositoryId, {
      localPath,
      url,
      files,
    });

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
}

export function startRepoWorker() {
  const connection = getRedisConnection();

  const worker = new Worker(
    REPO_QUEUE_NAME,
    async (job) => {
      console.log(
        `[worker] Starting job ${job.id} for repository ${job.data.repositoryId}`
      );
      return processRepository(job.data);
    },
    {
      connection,
      concurrency: 2,
    }
  );

  worker.on("ready", () => {
    console.log(`[worker] Listening for jobs on queue "${REPO_QUEUE_NAME}"`);
  });

  return { worker, connection };
}

// Run standalone when launched via `npm run worker`
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { worker, connection } = startRepoWorker();

  async function shutdown() {
    await worker.close();
    await connection.quit();
    await prisma.$disconnect();
    process.exit(0);
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
