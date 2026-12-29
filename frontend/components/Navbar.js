"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const themeToggleRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem("cip_theme");
    const isLight = saved === "winter";
    document.documentElement.setAttribute("data-theme", isLight ? "winter" : "night");
    if (themeToggleRef.current) {
      themeToggleRef.current.checked = isLight;
    }
  }, []);

  function handleThemeChange(e) {
    const next = e.target.checked ? "winter" : "night";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("cip_theme", next);
  }

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-50 border-b border-base-content/10 bg-base-200/85 backdrop-blur-md">
      <div className="navbar mx-auto max-w-7xl px-4">
        <div className="flex-1">
          <Link
            href="/"
            className="group flex items-center gap-2.5 font-bold tracking-tight"
          >
            <span className="indicator">
              <span className="indicator-item status status-success status-xs animate-pulse" />
              <span className="flex items-center justify-center rounded-lg bg-[#0e111a] p-1 ring-1 ring-white/10">
                <Image
                  src="/cip-icon.png"
                  alt="CIP Icon"
                  width={555}
                  height={449}
                  priority
                  className="h-8 w-auto transition-transform duration-200 group-hover:scale-105 group-hover:drop-shadow-[0_0_12px_rgba(56,189,248,0.45)]"
                />
              </span>
            </span>
            <span className="text-base font-extrabold tracking-wide">CIP</span>
            <span className="hidden border-l border-base-content/15 pl-2.5 text-xs font-medium opacity-75 transition-opacity group-hover:opacity-100 sm:inline">
              Codebase{" "}
              <span className="cip-gradient-text font-semibold">
                Intelligence
              </span>{" "}
              Platform
            </span>
          </Link>
        </div>

        <nav className="flex items-center gap-2">
          <div className="tooltip tooltip-bottom" data-tip="Switch theme">
            <label className="swap swap-rotate btn btn-ghost btn-sm btn-circle hover:bg-base-content/10">
              <input
                ref={themeToggleRef}
                type="checkbox"
                onChange={handleThemeChange}
                aria-label="Toggle dark and light mode"
              />
              <Sun className="swap-off h-4 w-4 text-amber-400" />
              <Moon className="swap-on h-4 w-4 text-indigo-500" />
            </label>
          </div>

          {!loading && user ? (
            <>
              <Link
                href="/dashboard"
                className="btn btn-ghost btn-sm gap-1.5 transition-all duration-200 hover:bg-base-content/10"
              >
                <LayoutDashboard className="h-4 w-4 text-sky-500" />
                Dashboard
              </Link>
              <div className="hidden sm:flex items-center gap-2 rounded-full border border-base-content/15 bg-base-100/70 px-3 py-1 text-xs transition-colors hover:border-base-content/30">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-r from-purple-500 to-sky-500 text-[10px] font-bold text-white">
                  {user.name?.[0]?.toUpperCase() || "U"}
                </span>
                <span className="opacity-85">{user.name}</span>
              </div>
              <button
                onClick={handleLogout}
                className="btn btn-outline btn-sm gap-1.5 border-base-content/20 transition-all duration-200 hover:bg-base-content/10"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : !loading ? (
            <>
              <Link
                href="/login"
                className="btn btn-ghost btn-sm transition-colors hover:bg-base-content/10"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="btn btn-sm border-0 bg-gradient-to-r from-purple-500 to-sky-500 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(168,85,247,0.45)]"
              >
                Get Started
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  );
}
