"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useTwinkleStore } from "@/store/useTwinkleStore";

export function Toast() {
  const toast = useTwinkleStore((s) => s.toast);
  const showToast = useTwinkleStore((s) => s.showToast);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(140px+env(safe-area-inset-bottom,0px))] md:bottom-6 z-[60] pointer-events-none w-[min(calc(100vw-32px),380px)] flex justify-center"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto px-4 py-2.5 rounded-full bg-ink text-bg text-sm font-semibold shadow-[var(--shadow-lg)] inline-flex items-center gap-3"
          >
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.onAction;
                  showToast(null);
                  fn?.();
                }}
                className="underline font-bold text-[#9bb0e6] dark:text-[#485b95] cursor-pointer"
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
