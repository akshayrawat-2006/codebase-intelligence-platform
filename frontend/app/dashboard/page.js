"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FolderCode,
  FolderGit2,
  GitBranch,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  ".venv",
  "venv",
  "__pycache__",
  ".next",
  "dist",
  "build",
]);

const SKIP_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "poetry.lock",
  "Cargo.lock",
]);

const CODE_EXTENSIONS = new Set([
  ".js", ".jsx", ".mjs", ".cjs",
  ".ts", ".tsx",
  ".py", ".sql", ".prisma",
  ".json", ".md", ".yml", ".yaml",
  ".css", ".html", ".sh",
]);

function isSupportedCodeFile(relPath, size) {
  if (!relPath || size === 0 || size > 200_000) return false;
  const parts = relPath.split("/");
  if (parts.some((p) => SKIP_DIRS.has(p))) return false;
  const fileName = parts[parts.length - 1];
  if (
    SKIP_FILES.has(fileName) ||
    fileName.endsWith(".min.js") ||
    fileName.endsWith(".min.css")
  ) {
    return false;
  }
  const dot = fileName.lastIndexOf(".");
  if (dot === -1) return false;
  return CODE_EXTENSIONS.has(fileName.slice(dot).toLowerCase());
}

const STATUS_BADGE = {
  READY: "badge-success",
  INDEXING: "badge-warning",
  PENDING: "badge-info",
  FAILED: "badge-error",
};

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [repositories, setRepositories] = useState([]);
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [sourceType, setSourceType] = useState("github");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const folderInputRef = useRef(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [authLoading, user, router]);

  function showToast(message) {
    setToast(message);
    setTimeout(() => setToast(""), 3000);
  }

  async function fetchRepositories() {
    try {
      const data = await apiFetch("/api/repositories");
      setRepositories(data.repositories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingRepos(false);
    }
  }

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    async function load() {
      try {
        const data = await apiFetch("/api/repositories");
        if (!cancelled) {
          setRepositories(data.repositories || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoadingRepos(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const hasActiveJobs = repositories.some(
    (repo) => repo.status === "PENDING" || repo.status === "INDEXING"
  );

  useEffect(() => {
    if (!user || !hasActiveJobs) return;
    const timer = setInterval(fetchRepositories, 2500);
    return () => clearInterval(timer);
  }, [user, hasActiveJobs]);

  async function handleFolderSelect(e) {
    setError("");
    const fileList = Array.from(e.target.files || []);
    const valid = [];
    let rootFolder = "";

    for (const file of fileList) {
      const rel = file.webkitRelativePath || file.name;
      if (!rootFolder && rel.includes("/")) {
        rootFolder = rel.split("/")[0];
      }
      if (!isSupportedCodeFile(rel, file.size)) continue;
      const content = await file.text();
      // Strip top folder prefix when possible so file paths look clean
      const cleanPath = rel.includes("/")
        ? rel.split("/").slice(1).join("/")
        : rel;
      valid.push({ path: cleanPath, content });
    }

    setSelectedFiles(valid);
    if (!name.trim() && rootFolder) {
      setName(rootFolder);
    }
    if (valid.length === 0 && fileList.length > 0) {
      setError("No supported code files found in that folder.");
    }
  }

  async function handleAddRepository(e) {
    e.preventDefault();
    setError("");

    if (sourceType === "local" && selectedFiles.length === 0) {
      setError("Please choose a folder with code files first.");
      return;
    }

    setSubmitting(true);

    const payload =
      sourceType === "github"
        ? { name: name.trim(), url: url.trim() }
        : { name: name.trim(), files: selectedFiles };

    try {
      await apiFetch("/api/repositories", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setName("");
      setUrl("");
      setSelectedFiles([]);
      if (folderInputRef.current) {
        folderInputRef.current.value = "";
      }
      showToast("Repository queued for indexing!");
      await fetchRepositories();
    } catch (err) {
      setError(err.message);
      await fetchRepositories();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await apiFetch(`/api/repositories/${id}`, { method: "DELETE" });
      setRepositories((prev) => prev.filter((repo) => repo.id !== id));
      showToast("Repository deleted");
    } catch (err) {
      setError(err.message);
    }
  }

  if (authLoading || !user) {
    return (
      <div className="flex justify-center py-20">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    );
  }

  const readyCount = repositories.filter((r) => r.status === "READY").length;
  const totalChunks = repositories.reduce(
    (sum, r) => sum + (r._count?.chunks ?? 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* DaisyUI Stats */}
      <div className="stats stats-vertical sm:stats-horizontal mb-8 w-full border border-base-content/10 bg-base-200 shadow-lg">
        <div className="stat">
          <div className="stat-figure text-purple-500">
            <FolderGit2 className="h-7 w-7" />
          </div>
          <div className="stat-title">Repositories</div>
          <div className="stat-value text-2xl">{repositories.length}</div>
          <div className="stat-desc">Connected codebases</div>
        </div>

        <div className="stat">
          <div className="stat-figure text-success">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="stat-title">Ready to Chat</div>
          <div className="stat-value text-2xl text-success">{readyCount}</div>
          <div className="stat-desc">Indexed in pgvector</div>
        </div>

        <div className="stat">
          <div className="stat-figure text-sky-500">
            <Layers className="h-7 w-7" />
          </div>
          <div className="stat-title">Indexed Chunks</div>
          <div className="stat-value text-2xl text-sky-500">{totalChunks}</div>
          <div className="stat-desc">768-dim Gemini vectors</div>
        </div>
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Connect Repository Card with subtle DaisyUI Aura */}
        <section className="w-full shrink-0 lg:w-96">
          <div className="aura aura-dual aura-sm w-full rounded-2xl text-sky-500/70">
            <div className="card w-full border border-base-content/10 bg-base-200 text-base-content shadow-xl">
              <div className="card-body">
                <h2 className="card-title text-base">
                  <Plus className="h-4 w-4 text-primary" />
                  Connect Repository
                </h2>
                <p className="text-xs opacity-70">
                  Clone a public GitHub repo or index a local folder into
                  pgvector.
                </p>

                <div
                  role="tablist"
                  className="tabs tabs-box mt-3 grid grid-cols-2 bg-base-300"
                >
                  <button
                    type="button"
                    role="tab"
                    onClick={() => setSourceType("github")}
                    className={`tab text-xs gap-1.5 ${
                      sourceType === "github" ? "tab-active" : ""
                    }`}
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    GitHub URL
                  </button>
                  <button
                    type="button"
                    role="tab"
                    onClick={() => setSourceType("local")}
                    className={`tab text-xs gap-1.5 ${
                      sourceType === "local" ? "tab-active" : ""
                    }`}
                  >
                    <FolderCode className="h-3.5 w-3.5" />
                    Local Folder
                  </button>
                </div>

                {error && (
                  <div className="alert alert-error mt-3 py-2 text-xs">
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleAddRepository} className="mt-3 space-y-3">
                  {sourceType === "github" ? (
                    <label className="form-control w-full">
                      <span className="label-text mb-1 text-xs">
                        GitHub Repository URL
                      </span>
                      <input
                        type="url"
                        required
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://github.com/owner/repo"
                        className="input input-bordered w-full bg-base-100 font-mono text-xs"
                      />
                    </label>
                  ) : (
                    <label className="form-control w-full">
                      <span className="label-text mb-1 text-xs">
                        Choose Folder From Your PC
                      </span>
                      <input
                        ref={(el) => {
                          folderInputRef.current = el;
                          if (el) el.webkitdirectory = true;
                        }}
                        type="file"
                        multiple
                        onChange={handleFolderSelect}
                        className="file-input file-input-bordered file-input-sm w-full bg-base-100 text-xs"
                      />
                      {selectedFiles.length > 0 && (
                        <span className="mt-1.5 text-[11px] text-success">
                          {selectedFiles.length} code files ready to index
                        </span>
                      )}
                    </label>
                  )}

                  <label className="form-control w-full">
                    <span className="label-text mb-1 text-xs">
                      Repository Name (optional)
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        sourceType === "github"
                          ? "Auto-detected from URL if empty"
                          : "Auto-detected from folder name"
                      }
                      className="input input-bordered w-full bg-base-100 text-sm"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn w-full border-0 bg-gradient-to-r from-purple-500 to-sky-500 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)]"
                  >
                    {submitting && (
                      <span className="loading loading-spinner loading-xs" />
                    )}
                    {submitting ? "Queuing..." : "Index Repository"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* Repositories List */}
        <section className="flex-1">
          <h1 className="text-xl font-bold">Your Repositories</h1>

          {loadingRepos ? (
            <div className="mt-4 space-y-3">
              <div className="skeleton h-24 w-full rounded-xl" />
              <div className="skeleton h-24 w-full rounded-xl" />
            </div>
          ) : repositories.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-base-content/20 p-10 text-center text-sm opacity-70">
              No repositories indexed yet. Connect one on the left to start
              chatting!
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {repositories.map((repo) => {
                const isBusy =
                  repo.status === "PENDING" || repo.status === "INDEXING";
                return (
                  <div
                    key={repo.id}
                    className="group card border border-base-content/10 bg-base-200 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-500/40 hover:shadow-[0_8px_24px_rgba(56,189,248,0.1)]"
                  >
                    <div className="card-body gap-3 p-4">
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {repo.url ? (
                              <GitBranch className="h-4 w-4 text-primary" />
                            ) : (
                              <FolderCode className="h-4 w-4 text-secondary" />
                            )}
                            <h3 className="font-semibold">{repo.name}</h3>
                            <span
                              className={`badge badge-sm badge-soft gap-1.5 ${
                                STATUS_BADGE[repo.status] || "badge-ghost"
                              }`}
                            >
                              {isBusy ? (
                                <span className="loading loading-spinner loading-xs" />
                              ) : repo.status === "READY" ? (
                                <span className="status status-success status-xs" />
                              ) : null}
                              {repo.status}
                            </span>
                          </div>

                          <p className="mt-1 truncate font-mono text-xs opacity-60">
                            {repo.url || repo.localPath}
                          </p>

                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="badge badge-xs badge-ghost">
                              {repo._count?.files ?? 0} files
                            </span>
                            <span className="badge badge-xs badge-ghost">
                              {repo._count?.chunks ?? 0} chunks
                            </span>
                            <span className="badge badge-xs badge-ghost">
                              {repo._count?.conversations ?? 0} chats
                            </span>
                          </div>

                          {repo.errorMessage && (
                            <p className="mt-2 text-xs text-error">
                              {repo.errorMessage}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Link
                            href={`/repositories/${repo.id}`}
                            className="btn btn-sm border-0 bg-gradient-to-r from-purple-500/90 to-sky-500/90 text-white transition-all duration-200 hover:-translate-y-0.5 hover:from-purple-500 hover:to-sky-500 gap-1"
                          >
                            Open Chat
                            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </Link>
                          <div className="tooltip" data-tip="Delete repository">
                            <button
                              onClick={() => handleDelete(repo.id)}
                              className="btn btn-ghost btn-sm text-error transition-transform duration-150 hover:scale-105 hover:bg-error/15"
                              aria-label="Delete repository"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {isBusy && (
                        <ul className="steps steps-horizontal w-full pt-2 text-[11px]">
                          <li className="step step-primary">Queued</li>
                          <li
                            className={`step ${
                              repo.status === "INDEXING" ? "step-primary" : ""
                            }`}
                          >
                            Chunk &amp; Embed
                          </li>
                          <li className="step">Ready</li>
                        </ul>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* DaisyUI Toast */}
      {toast && (
        <div className="toast toast-end toast-bottom z-50">
          <div className="alert alert-success py-2 text-xs shadow-lg">
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
