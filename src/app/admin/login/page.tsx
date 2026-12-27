"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lock, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";

export default function AdminLoginPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ locked?: boolean }>) : null))
      .then((data) => {
        if (active && data?.locked === true) {
          window.location.replace("/admin");
        }
      })
      .catch(() => {
        // Ignore transient offline error on login view
      });
    return () => {
      active = false;
    };
  }, []);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      window.location.replace("/admin");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-10 relative">
      <button
        type="button"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        aria-label={mounted ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle color theme"}
        className="absolute top-5 right-5 w-10 h-10 rounded-full bg-surface border border-line grid place-items-center text-ink hover:border-line-strong transition-colors cursor-pointer"
      >
        {isDark ? (
          <Sun className="w-[18px] h-[18px]" strokeWidth={1.8} />
        ) : (
          <Moon className="w-[18px] h-[18px]" strokeWidth={1.8} />
        )}
      </button>

      <div className="w-full max-w-[400px] mx-auto rounded-[1.75rem] sm:rounded-[2rem] bg-surface border border-line p-6 sm:p-8 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-3 mb-6">
          <img
            src="/brand/twinkle-mark.png"
            alt="Twinkle"
            className="w-11 h-11 rounded-2xl object-cover shadow-[var(--shadow-xs)] shrink-0"
          />
          <div className="min-w-0">
            <h1 className="font-display font-semibold text-2xl leading-tight">
              Twinkle
            </h1>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold uppercase tracking-wider text-mute mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-mute absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full h-12 pl-10 pr-4 rounded-2xl bg-soft border border-line text-base sm:text-sm outline-none focus:border-brand-cta"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-err leading-relaxed">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold hover:bg-brand-cta-hover transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-line text-center">
          <Link href="/" className="text-xs font-semibold text-mute hover:text-ink">
            ← Back to store
          </Link>
        </div>
      </div>
    </div>
  );
}
