"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  FileCode2,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";

const STARTER_PROMPTS = [
  "Explain how authentication works in this codebase.",
  "Summarize the main architecture and folder structure.",
  "What API routes or entry points exist in this project?",
];

function RepositoryDetailContent() {
  const { id: repositoryId } = useParams();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [repository, setRepository] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [fileFilter, setFileFilter] = useState("");
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user || !repositoryId) return;

    async function loadWorkspace() {
      setLoading(true);
      setError("");
      try {
        const [repoData, convData] = await Promise.all([
          apiFetch(`/api/repositories/${repositoryId}`),
          apiFetch(`/api/conversations?repositoryId=${repositoryId}`),
        ]);

        setRepository(repoData.repository);
        const convList = convData.conversations || [];
        setConversations(convList);

        if (convList.length > 0) {
          setActiveConversationId(convList[0].id);
        } else {
          const created = await apiFetch("/api/conversations", {
            method: "POST",
            body: JSON.stringify({ repositoryId }),
          });
          setConversations([created.conversation]);
          setActiveConversationId(created.conversation.id);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadWorkspace();
  }, [user, repositoryId]);

  useEffect(() => {
    if (!activeConversationId) return;

    async function loadMessages() {
      try {
        const data = await apiFetch(
          `/api/conversations/${activeConversationId}/messages`
        );
        setMessages(data.conversation?.messages || []);
      } catch (err) {
        setError(err.message);
      }
    }

    loadMessages();
  }, [activeConversationId]);

  async function handleNewChat() {
    setError("");
    try {
      const data = await apiFetch("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ repositoryId }),
      });
      setConversations((prev) => [data.conversation, ...prev]);
      setActiveConversationId(data.conversation.id);
      setMessages([]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || !activeConversationId || asking) return;

    setQuestion("");
    setError("");
    setAsking(true);

    try {
      const data = await apiFetch(
        `/api/conversations/${activeConversationId}/ask`,
        {
          method: "POST",
          body: JSON.stringify({ question: trimmed }),
        }
      );

      setMessages((prev) => [
        ...prev,
        data.userMessage,
        data.assistantMessage,
      ]);

      const convData = await apiFetch(
        `/api/conversations?repositoryId=${repositoryId}`
      );
      setConversations(convData.conversations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setAsking(false);
    }
  }

  function handleAsk(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  if (authLoading || loading) {
    return (
      <div className="flex justify-center py-20">
        <span className="loading loading-spinner loading-md text-primary" />
      </div>
    );
  }

  if (!repository) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <div className="alert alert-error text-sm">
          <span>{error || "Repository not found."}</span>
        </div>
      </div>
    );
  }

  const filteredFiles = (repository.files || []).filter((file) =>
    file.path.toLowerCase().includes(fileFilter.toLowerCase())
  );

  return (
    <div className="mx-auto flex h-[calc(100vh-65px)] max-w-7xl flex-col md:flex-row">
      {/* Left Sidebar: Chats & Indexed Files */}
      <aside className="flex w-full flex-col border-b border-base-content/10 bg-base-200/70 md:w-80 md:border-b-0 md:border-r">
        <div className="border-b border-base-content/10 p-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Dashboard
          </Link>
          <h1 className="mt-1.5 flex items-center gap-2 truncate text-base font-bold">
            <span
              className={`status status-sm ${
                repository.status === "READY"
                  ? "status-success"
                  : repository.status === "FAILED"
                  ? "status-error"
                  : "status-warning animate-pulse"
              }`}
            />
            <span className="truncate">{repository.name}</span>
          </h1>
          <div className="mt-1 flex gap-2">
            <span className="badge badge-xs badge-ghost">
              {repository.files?.length ?? 0} files
            </span>
            <span className="badge badge-xs badge-ghost">
              {repository._count?.chunks ?? 0} chunks
            </span>
          </div>
        </div>

        {/* Conversations */}
        <div className="border-b border-base-content/10 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
              Conversations
            </span>
            <div className="tooltip tooltip-left" data-tip="Start new chat">
              <button
                onClick={handleNewChat}
                className="btn btn-ghost btn-xs gap-1 text-primary"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                New
              </button>
            </div>
          </div>

          <div className="mt-2 max-h-36 space-y-1 overflow-y-auto">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => setActiveConversationId(conv.id)}
                className={`block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                  conv.id === activeConversationId
                    ? "bg-primary/20 font-medium text-primary"
                    : "opacity-75 hover:bg-base-300"
                }`}
              >
                {conv.title}
              </button>
            ))}
          </div>
        </div>

        {/* Files Explorer */}
        <div className="flex flex-1 flex-col overflow-hidden p-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider opacity-60">
            Indexed Files
          </span>
          <label className="input input-bordered input-xs mt-2 flex items-center gap-1.5 bg-base-300">
            <Search className="h-3 w-3 opacity-60" />
            <input
              type="text"
              value={fileFilter}
              onChange={(e) => setFileFilter(e.target.value)}
              placeholder="Filter files..."
              className="grow"
            />
          </label>

          <ul className="mt-2 flex-1 space-y-0.5 overflow-y-auto font-mono text-xs">
            {filteredFiles.map((file) => (
              <li
                key={file.id}
                title={file.path}
                className="flex items-center gap-2 truncate rounded-md px-2 py-1 opacity-80 transition-all duration-150 hover:translate-x-1 hover:bg-base-content/10 hover:text-primary hover:opacity-100"
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-sky-500/80" />
                <span className="truncate">{file.path}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Right Panel: AI Chat */}
      <section className="flex flex-1 flex-col overflow-hidden bg-base-300/60">
        <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
          {error && (
            <div className="alert alert-error py-2 text-xs">
              <span>{error}</span>
            </div>
          )}

          {messages.length === 0 ? (
            <div className="mx-auto mt-10 max-w-xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold">
                Ask anything about {repository.name}
              </h2>
              <p className="mt-1 text-xs opacity-70">
                Try one of these prompts or type your own question below:
              </p>

              <div className="mt-5 flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={asking || repository.status !== "READY"}
                    onClick={() => submitQuestion(prompt)}
                    className="btn btn-outline btn-sm justify-start border-base-content/20 font-normal transition-all duration-200 hover:translate-x-1 hover:border-sky-500/50 hover:bg-sky-500/10"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) =>
              msg.role === "USER" ? (
                <div key={msg.id} className="chat chat-end">
                  <div className="chat-header mb-1 text-[11px] opacity-60">
                    You
                  </div>
                  <div className="chat-bubble chat-bubble-primary max-w-2xl whitespace-pre-wrap text-sm">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="chat chat-start">
                  <div className="chat-header mb-1 flex items-center gap-1 text-[11px] opacity-70">
                    <Bot className="h-3.5 w-3.5 text-sky-400" />
                    CIP AI
                  </div>
                  <div className="chat-bubble max-w-3xl border border-base-content/10 bg-base-200 text-base-content">
                    <div className="whitespace-pre-wrap text-sm leading-relaxed">
                      {msg.content}
                    </div>

                    {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                      <div className="mt-4 border-t border-base-content/10 pt-3">
                        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider opacity-60">
                          Sources ({msg.sources.length})
                        </div>
                        <div className="space-y-1.5">
                          {msg.sources.map((src, idx) => (
                            <details
                              key={`${src.file_path}-${src.start_line}-${idx}`}
                              className="collapse collapse-arrow rounded-lg border border-base-content/10 bg-base-300 text-xs transition-colors hover:border-sky-500/40"
                            >
                              <summary className="collapse-title min-h-0 py-2 font-mono text-xs text-primary">
                                {src.file_path} (lines {src.start_line}–
                                {src.end_line}) · score {src.score}
                              </summary>
                              <div className="collapse-content">
                                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] opacity-85">
                                  {src.snippet}
                                </pre>
                              </div>
                            </details>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )
          )}

          {asking && (
            <div className="chat chat-start">
              <div className="chat-bubble flex items-center gap-2 bg-base-200 text-xs opacity-80">
                <span className="loading loading-dots loading-sm text-primary" />
                Searching pgvector &amp; thinking...
              </div>
            </div>
          )}
        </div>

        {/* Prompt Bar */}
        <form
          onSubmit={handleAsk}
          className="border-t border-base-content/10 bg-base-200 p-3 md:p-4"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={asking || repository.status !== "READY"}
              placeholder={
                repository.status === "READY"
                  ? "Ask how a feature, route, or function works..."
                  : `Repository status: ${repository.status}`
              }
              className="input input-bordered flex-1 bg-base-300 text-sm"
            />
            <button
              type="submit"
              disabled={
                asking || !question.trim() || repository.status !== "READY"
              }
              className="btn border-0 bg-gradient-to-r from-purple-500 to-sky-500 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] gap-1.5"
            >
              <Send className="h-4 w-4" />
              Ask
              <kbd className="kbd kbd-xs hidden bg-white/20 text-white border-0 sm:inline-flex">
                ↵
              </kbd>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function RepositoryDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      }
    >
      <RepositoryDetailContent />
    </Suspense>
  );
}
