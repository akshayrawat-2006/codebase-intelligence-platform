
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";

const REPOS_DIR = path.resolve("repos");

// Check whether the URL is a valid GitHub repository URL
export function isValidGithubUrl(url) {
  return /^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(url);
}

// Extract repository name from URL
export function extractRepoName(url) {
  const parts = url.replace(/\/$/, "").split("/");
  return `${parts[3]}/${parts[4]}`;
}

// Download repository from GitHub
export async function cloneGithubRepo(repositoryId, url) {
  if (!isValidGithubUrl(url)) {
    throw new Error("Invalid GitHub repository URL");
  }

  const targetDir = path.join(REPOS_DIR, repositoryId);

  // Create repos directory if it doesn't exist
  await fs.mkdir(REPOS_DIR, { recursive: true });

  // Download the GitHub repository
  await new Promise((resolve, reject) => {
    execFile(
      "git",
      ["clone", "--depth", "1", url, targetDir],
      (error) => {
        if (error) reject(error);
        else resolve();
      }
    );
  });

  return targetDir;
}

// Delete downloaded repository
export async function removeClonedRepo(repositoryId) {
  const targetDir = path.join(REPOS_DIR, repositoryId);

  await fs.rm(targetDir, {
    recursive: true,
    force: true,
  });
}
