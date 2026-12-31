import { Queue } from "bullmq";
import { getRedisConnection, isRedisEnabled } from "../lib/redis.js";

export const REPO_QUEUE_NAME = "repo-indexing";

let repoQueue = null;

function getRepoQueue() {
  if (!repoQueue) {
    repoQueue = new Queue(REPO_QUEUE_NAME, {
      connection: getRedisConnection(),
    });
  }
  return repoQueue;
}

export async function enqueueRepoIndexing({ repositoryId, localPath, url, files }) {
  if (!isRedisEnabled()) {
    return null;
  }

  return getRepoQueue().add(
    "index-repository",
    { repositoryId, localPath, url, files },
    {
      removeOnComplete: 50,
      removeOnFail: 50,
    }
  );
}
