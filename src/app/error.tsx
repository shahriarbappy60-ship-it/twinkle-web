"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Twinkle route error:", error);
  }, [error]);

  return (
    <div className="max-w-[520px] mx-auto px-4 py-20 text-center">
      <div className="rounded-[2rem] bg-surface border border-line p-9 shadow-[var(--shadow-sm)]">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-brand-cta">
          Something paused
        </p>
        <h1 className="mt-2 font-display font-semibold text-3xl">
          Let’s try that again
        </h1>
        <p className="mt-2.5 text-sm text-mute leading-relaxed">
          An unexpected hiccup happened while loading this page. Your bag and saved items are safe.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="h-11 px-6 rounded-full bg-brand-cta text-brand-cta-ink text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reload page
          </button>
          <Link
            href="/"
            className="h-11 px-6 rounded-full bg-soft text-sm font-semibold inline-flex items-center"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
