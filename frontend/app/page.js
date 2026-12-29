import Image from "next/image";
import Link from "next/link";
import { ArrowRight, FileCode2, GitBranch, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <div className="bg-grid cip-hero-glow">
      <div className="mx-auto max-w-6xl px-4 py-14 md:py-20">
        {/* Hero */}
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-medium text-primary">
              <span className="inline-grid *:[grid-area:1/1]">
                <span className="status status-primary animate-ping" />
                <span className="status status-primary" />
              </span>
              LangChain · Gemini · pgvector · BullMQ
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight md:text-5xl">
              <span className="text-rotate duration-6000">
                <span className="justify-items-start">
                  <span className="cip-gradient-text">Understand</span>
                  <span className="cip-gradient-text">Search</span>
                  <span className="cip-gradient-text">Explain</span>
                  <span className="cip-gradient-text">Explore</span>
                </span>
              </span>{" "}
              any codebase with{" "}
              <span className="cip-gradient-text">CIP</span>
            </h1>

            <p className="mt-4 text-base opacity-75 md:text-lg">
              Connect a GitHub repository or local folder, embed your source
              code into PostgreSQL with pgvector, and ask Gemini how any
              feature works — with exact file paths and line numbers.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="aura aura-holo aura-sm rounded-xl">
                <Link
                  href="/signup"
                  className="group btn border-0 bg-gradient-to-r from-purple-600 to-sky-500 text-white transition-transform duration-200 hover:scale-[1.02] gap-2"
                >
                  Start Exploring
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </div>
              <Link
                href="/dashboard"
                className="btn btn-outline border-base-content/20 transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-500/50 hover:bg-base-content/5"
              >
                Open Dashboard
              </Link>
            </div>
          </div>

          {/* Right Column: DaisyUI Hover-3D + Aura Logo Card + Mockup Terminal */}
          <div className="space-y-5">
            <div className="aura aura-holo aura-sm w-full rounded-2xl">
              <div className="hover-3d w-full">
                <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#0e111a] p-6 shadow-2xl">
                  <Image
                    src="/cip-logo.png"
                    alt="CIP — Codebase Intelligence Platform"
                    width={1232}
                    height={539}
                    priority
                    className="h-36 w-auto object-contain sm:h-44"
                  />
                </div>
                <div />
                <div />
                <div />
                <div />
                <div />
                <div />
                <div />
                <div />
              </div>
            </div>

            <div className="mockup-code border border-base-content/15 bg-[#0e111a] text-xs text-zinc-100 shadow-2xl transition-transform duration-300 hover:-translate-y-0.5">
              <pre data-prefix="$">
                <code>
                  cip ask &quot;How does JWT authentication work?&quot;
                </code>
              </pre>
              <pre data-prefix=">" className="text-sky-400">
                <code>Searching pgvector top-5 semantic matches...</code>
              </pre>
              <pre data-prefix="✓" className="text-success">
                <code>
                  Found requireAuth() in middleware/auth.js (lines 13–28)
                </code>
              </pre>
            </div>
          </div>
        </div>

        {/* 3-Step Architecture Cards */}
        <div className="mt-16 grid gap-5 md:grid-cols-3">
          <div className="group card border border-base-content/10 bg-base-200/80 transition-all duration-300 hover:-translate-y-1 hover:border-purple-500/45 hover:shadow-[0_10px_30px_rgba(168,85,247,0.14)]">
            <div className="card-body">
              <div className="flex items-center justify-between">
                <GitBranch className="h-6 w-6 text-purple-500 transition-transform duration-200 group-hover:scale-110" />
                <span className="badge badge-xs badge-soft badge-secondary">
                  BullMQ
                </span>
              </div>
              <h2 className="card-title text-base">1. Async GitHub Cloning</h2>
              <p className="text-sm opacity-75">
                Redis + BullMQ clone and index repositories in the background so
                the dashboard stays fast and responsive.
              </p>
            </div>
          </div>

          <div className="group card border border-base-content/10 bg-base-200/80 transition-all duration-300 hover:-translate-y-1 hover:border-sky-500/45 hover:shadow-[0_10px_30px_rgba(56,189,248,0.14)]">
            <div className="card-body">
              <div className="flex items-center justify-between">
                <Sparkles className="h-6 w-6 text-sky-500 transition-transform duration-200 group-hover:scale-110" />
                <span className="badge badge-xs badge-soft badge-info">
                  pgvector
                </span>
              </div>
              <h2 className="card-title text-base">2. Vector Code Search</h2>
              <p className="text-sm opacity-75">
                LangChain splits source code with line tracking and stores
                Gemini 768-dim embeddings in pgvector.
              </p>
            </div>
          </div>

          <div className="group card border border-base-content/10 bg-base-200/80 transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/45 hover:shadow-[0_10px_30px_rgba(129,140,248,0.14)]">
            <div className="card-body">
              <div className="flex items-center justify-between">
                <FileCode2 className="h-6 w-6 text-indigo-500 transition-transform duration-200 group-hover:scale-110" />
                <span className="badge badge-xs badge-soft badge-primary">
                  Gemini AI
                </span>
              </div>
              <h2 className="card-title text-base">3. Grounded Citations</h2>
              <p className="text-sm opacity-75">
                Every answer cites exact files, line ranges, similarity scores,
                and code snippets you can inspect.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
