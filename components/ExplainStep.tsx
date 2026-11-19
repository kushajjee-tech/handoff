"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, CircleAlert, Paperclip, Sparkles } from "lucide-react";
import { uploadSpec, useV2, V2Pill } from "./V2";
import { Button } from "./ui";
import { SAMPLES, type SampleId } from "@/lib/sample";

export interface Notice {
  text: string;
  action?: { label: string; run: () => void };
  /** "warn": the input needs changing (amber), not just a status. */
  tone?: "warn";
}

/** Enough to say what the job is: who sends the work, a step or two, what can go wrong. */
export const MIN_WORDS = 8;
export const wordCount = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const SHORT_HINT = "Add a bit more: who sends the work, the steps, and what can go wrong.";

const BUILD_LINES = [
  "Reading your notes…",
  "Finding the steps…",
  "Spotting rules and approvals…",
  "Looking for what's missing…",
];

export function ExplainStep({
  text,
  onText,
  building,
  dataReady,
  onBuild,
  onSample,
  onBuilt,
  notice,
  variant = "page",
}: {
  /** "home": just the start box (the page around it is the Home page). */
  variant?: "home" | "page";
  text: string;
  onText: (t: string) => void;
  building: boolean;
  /** True once the playbook data has arrived. The last line never finishes before this. */
  dataReady: boolean;
  onBuild: () => void;
  onSample: (id: SampleId) => void;
  onBuilt: () => void;
  notice: Notice | null;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const v2 = useV2();

  // Auto-grow the textarea (capped so the page never scrolls away from the button).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 340) + "px";
  }, [text]);

  const empty = text.trim().length === 0;
  // Too short to build from: the button looks disabled, but stays clickable so a tap or Enter is answered, never ignored.
  const tooShort = wordCount(text) < MIN_WORDS;
  const [attempted, setAttempted] = useState(false);
  const showHint = !building && tooShort && (attempted || !empty);
  const tryBuild = () => {
    if (tooShort) {
      setAttempted(true);
      ref.current?.focus();
      return;
    }
    setAttempted(false);
    onBuild();
  };

  return (
    <section className={variant === "home" ? "" : "mx-auto max-w-[760px] px-6 pt-16 pb-24 sm:pt-20"}>
      {variant === "page" && (
        <>
          <h1 className="text-[2.5rem] leading-[1.1] font-semibold tracking-tight">Explain a job once.</h1>
          <p className="mt-3 text-lg text-muted [text-wrap:balance]">
            I&apos;ll turn it into a playbook an AI employee can run, then prove it on real-looking cases.
          </p>
        </>
      )}

      <div
        data-tour={variant === "home" ? "start" : undefined}
        className={`${variant === "home" ? "mt-7" : "mt-8"} rounded-xl border bg-white transition-colors ${
          building
            ? "border-line bg-soft"
            : showHint
              ? "border-amber-400 focus-within:border-amber-500"
              : "border-line focus-within:border-accent/60"
        }`}
      >
        <textarea
          ref={ref}
          value={text}
          readOnly={building}
          aria-describedby={showHint ? "start-hint" : undefined}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              tryBuild();
            }
          }}
          placeholder="Describe the process… the way you'd explain it to a new hire. Messy is fine."
          rows={variant === "home" ? 4 : 5}
          className={`block w-full resize-none rounded-t-xl bg-transparent px-5 pt-4 pb-2 text-[0.9375rem] leading-relaxed outline-none placeholder:text-faint ${
            building ? "text-muted" : ""
          }`}
        />
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 px-3 pb-3">
          {!building && (
            <button
              type="button"
              onClick={() => v2.open(uploadSpec(() => ref.current?.focus()))}
              className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-[0.9375rem] text-muted transition-colors hover:bg-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Paperclip className="h-4 w-4" /> Upload a guide <V2Pill />
            </button>
          )}
          {!building && (
            <Button
              onClick={tryBuild}
              aria-disabled={tooShort}
              className={tooShort ? "cursor-not-allowed bg-gray-200! text-gray-400! hover:bg-gray-200!" : ""}
            >
              Build playbook <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {showHint && (
        <p id="start-hint" role="status" className="mt-2 flex items-start gap-1.5 text-sm text-amber-700">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {SHORT_HINT}
        </p>
      )}

      {/* No exit animation here: exits wait on animation frames, which pause in background tabs,
          and the build must finish even if the viewer switches tabs. */}
      {building ? (
        <BuildProgress key="progress" dataReady={dataReady} onDone={onBuilt} />
      ) : (
          <motion.div key="below" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {notice && (
              <p
                role={notice.tone === "warn" ? "alert" : undefined}
                className={`mt-4 flex flex-wrap items-start gap-x-2 gap-y-1 text-[0.9375rem] ${notice.tone === "warn" ? "text-amber-800" : "text-ink"}`}
              >
                {notice.tone === "warn" ? (
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                ) : (
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                )}
                <span className="min-w-0 flex-1">{notice.text}</span>
                {notice.action && (
                  <button
                    type="button"
                    onClick={notice.action.run}
                    className="font-medium text-accent underline-offset-4 hover:underline"
                  >
                    {notice.action.label}
                  </button>
                )}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="text-muted">No notes handy? Try a sample:</span>
              {(Object.keys(SAMPLES) as SampleId[]).map((id) => (
                <Button key={id} variant="secondary" onClick={() => onSample(id)}>
                  {SAMPLES[id].label}
                </Button>
              ))}
            </div>
            {variant === "home" && (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("handoff:tour"))}
                className="mt-3 text-sm font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Take the 30-second tour
              </button>
            )}
          </motion.div>
      )}
    </section>
  );
}

const LINE_MS = 1600;

function BuildProgress({ dataReady, onDone }: { dataReady: boolean; onDone: () => void }) {
  // `done` = number of lines finished. Lines tick on a timer, but the last one waits for data.
  const [done, setDone] = useState(0);
  const last = BUILD_LINES.length - 1;

  useEffect(() => {
    if (done < last) {
      const t = setTimeout(() => setDone((d) => d + 1), LINE_MS);
      return () => clearTimeout(t);
    }
    if (done === last && dataReady) {
      const t = setTimeout(() => setDone(BUILD_LINES.length), LINE_MS);
      return () => clearTimeout(t);
    }
    if (done === BUILD_LINES.length) {
      const t = setTimeout(onDone, 450);
      return () => clearTimeout(t);
    }
  }, [done, dataReady, last, onDone]);

  return (
    <motion.ul
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="mt-6 space-y-2.5"
      aria-live="polite"
    >
      {BUILD_LINES.map((line, i) =>
        i <= done ? (
          <motion.li
            key={line}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            className="flex w-80 items-center justify-between text-[0.9375rem]"
          >
            <span className={i < done ? "text-ink" : "text-ink"}>{line}</span>
            {i < done ? (
              <Check className="h-4 w-4 text-accent" strokeWidth={2.5} />
            ) : (
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
            )}
          </motion.li>
        ) : null,
      )}
    </motion.ul>
  );
}
