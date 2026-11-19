"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { INFO, InfoTip } from "./InfoTip";

export interface LearnedItem {
  key: string;
  when: string;
  then: string;
  /** Where it came from: a curveball case, or something you taught. */
  from: string;
  state: "new" | "kept";
}

/** "What I learned from this run": the playbook grows from real work. */
export function LearnedPanel({
  items,
  rules,
  today,
  onKeep,
  onDrop,
  onUndo,
  busy,
}: {
  items: LearnedItem[];
  /** Undo a Keep (puts the playbook and the re-run case back). */
  onUndo: (key: string) => void;
  /** A Keep or Teach is in flight (its case id). */
  busy: string | null;
  rules: number;
  today: number;
  onKeep: (key: string) => void;
  onDrop: (key: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-8 rounded-xl border border-line">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-medium">
          <Sparkles className="h-4 w-4 text-accent" /> What I learned from this run
          <InfoTip text={INFO.learned} label="What is this?" align="left" />
        </h2>
        <span className="text-sm text-muted">
          Playbook:{" "}
          <motion.span
            key={rules}
            initial={{ scale: 1.3, color: "#0F766E" }}
            animate={{ scale: 1, color: "#111111" }}
            transition={{ duration: 0.5 }}
            className="inline-block font-semibold tabular-nums"
          >
            {rules} rules
          </motion.span>
          {today > 0 && <span className="text-accent"> (+{today} today)</span>}
        </span>
      </div>
      <ul className="divide-y divide-line">
        <AnimatePresence initial={false}>
          {items.map((it) => (
            <motion.li
              key={it.key}
              layout
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
            >
              <span className="min-w-0 flex-1 text-[0.9375rem]">
                <span className="mr-1.5 font-semibold text-accent">+</span>
                <span className="font-medium">{it.when}</span> <span className="text-faint">→</span> {it.then}
                <span className="ml-2 text-xs text-faint">from {it.from}</span>
              </span>
              {it.state === "kept" ? (
                <span className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                    <Check className="h-3 w-3" strokeWidth={3} /> In the playbook
                  </span>
                  {it.key.startsWith("case:") ? (
                    <button type="button" onClick={() => onUndo(it.key)} className="text-sm text-muted hover:text-ink">
                      Undo
                    </button>
                  ) : (
                    <button type="button" onClick={() => onDrop(it.key)} className="text-sm text-muted hover:text-ink">
                      Drop
                    </button>
                  )}
                </span>
              ) : (
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => onKeep(it.key)}
                    className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-sm font-medium text-white hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                  >
                    {busy === it.key.slice(5) ? "Keeping…" : "Keep"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDrop(it.key)}
                    className="inline-flex h-8 items-center rounded-lg px-3 text-sm text-muted hover:bg-soft hover:text-ink"
                  >
                    Drop
                  </button>
                </span>
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
