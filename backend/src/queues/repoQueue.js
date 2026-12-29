import { Queue } from "bullmq";
import { getRedisConnection } from "../lib/redis.js";

export const REPO_QUEUE_NAME = "repo-indexing";

export const repoQueue = new Queue(REPO_QUEUE_NAME, {
  connection: getRedisConnection(),
});

export async function enqueueRepoIndexing({ repositoryId, localPath, url }) {
  return repoQueue.add(
    "index-repository",
    { repositoryId, localPath, url },
    {
      removeOnComplete: 50,
      removeOnFail: 50,
    }
  );
}
