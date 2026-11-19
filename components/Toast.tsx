"use client";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export interface ToastMsg {
  text: string;
  action?: { label: string; run: () => void };
  /** How long it stays up (default 6 s). */
  ms?: number;
}

/** One short message at the bottom of the screen, gone after a few seconds. */
export function Toast({ msg, onDone }: { msg: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onDone, msg.ms ?? 6000);
    return () => clearTimeout(t);
  }, [msg, onDone]);

  return (
    <AnimatePresence>
      {msg && (
        <motion.div
          key={msg.text}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2 }}
          role="status"
          className="fixed inset-x-0 bottom-24 z-[60] mx-auto flex w-fit max-w-[calc(100%-32px)] items-center gap-3 rounded-xl bg-ink px-4 py-3 text-[0.9375rem] text-white shadow-lg"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>{msg.text}</span>
          {msg.action && (
            <button
              type="button"
              onClick={msg.action.run}
              className="font-medium text-emerald-300 hover:text-emerald-200"
            >
              {msg.action.label}
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
