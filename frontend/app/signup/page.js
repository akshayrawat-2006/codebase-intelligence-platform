"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await signup(name, email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="bg-grid cip-hero-glow flex min-h-[calc(100vh-65px)] items-center justify-center px-4">
      <div className="card w-full max-w-md border border-base-content/10 bg-base-200 shadow-2xl transition-all duration-300 hover:border-purple-500/35">
        <div className="card-body">
          <div className="flex flex-col items-center text-center">
            <div className="rounded-xl bg-[#0e111a] px-4 py-2">
              <Image
                src="/cip-logo.png"
                alt="CIP — Codebase Intelligence Platform"
                width={1232}
                height={539}
                className="h-14 w-auto object-contain transition-transform duration-200 hover:scale-105"
              />
            </div>
            <h1 className="mt-3 text-xl font-bold">Create your CIP account</h1>
            <p className="text-xs opacity-70">
              Codebase Intelligence Platform
            </p>
          </div>

          {error && (
            <div className="alert alert-error mt-4 py-2 text-xs">
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <label className="form-control w-full">
              <span className="label-text mb-1 text-xs">Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Akshay"
                className="input input-bordered w-full bg-base-100 text-sm transition-colors focus:border-sky-500"
              />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-xs">Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input input-bordered w-full bg-base-100 text-sm transition-colors focus:border-sky-500"
              />
            </label>

            <label className="form-control w-full">
              <span className="label-text mb-1 text-xs">Password</span>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="input input-bordered w-full bg-base-100 text-sm transition-colors focus:border-sky-500"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn w-full border-0 bg-gradient-to-r from-purple-500 to-sky-500 text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)]"
            >
              {submitting && <span className="loading loading-spinner loading-xs" />}
              {submitting ? "Creating account..." : "Sign Up"}
            </button>
          </form>

          <p className="mt-3 text-center text-xs opacity-75">
            Already have an account?{" "}
            <Link href="/login" className="link link-primary">
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
