"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Check, Play, Sparkles } from "lucide-react";
import { Button } from "./ui";
import { SAMPLES, type SampleId } from "@/lib/sample";

export interface Notice {
  text: string;
  action?: { label: string; run: () => void };
}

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
  onTour,
}: {
  onTour: () => void;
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

  // Auto-grow the textarea (capped so the page never scrolls away from the button).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 340) + "px";
  }, [text]);

  const empty = text.trim().length === 0;

  return (
    <section className="mx-auto max-w-[760px] px-6 pt-16 pb-24 sm:pt-20">
      <h1 className="text-[2.5rem] leading-[1.1] font-semibold tracking-tight">Explain a job once.</h1>
      <p className="mt-3 text-lg text-muted [text-wrap:balance]">
        I&apos;ll turn it into a playbook an AI employee can run — then prove it on real-looking cases.
      </p>

      <div
        data-tour="textbox"
        className={`mt-8 rounded-xl border bg-white transition-colors focus-within:border-accent/60 ${
          building ? "border-line bg-soft" : "border-line"
        }`}
      >
        <textarea
          ref={ref}
          value={text}
          readOnly={building}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !empty) onBuild();
          }}
          placeholder="Tell me how this job is done — the way you'd explain it to a new hire. Messy is fine."
          rows={5}
          className={`block w-full resize-none rounded-t-xl bg-transparent px-5 pt-4 pb-2 text-[0.9375rem] leading-relaxed outline-none placeholder:text-faint ${
            building ? "text-muted" : ""
          }`}
        />
        <div className="flex items-center justify-end px-3 pb-3">
          {!building && (
            <Button onClick={onBuild} disabled={empty}>
              Build playbook <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* No exit animation here: exits wait on animation frames, which pause in background tabs,
          and the build must finish even if the viewer switches tabs. */}
      {building ? (
        <BuildProgress key="progress" dataReady={dataReady} onDone={onBuilt} />
      ) : (
          <motion.div key="below" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {notice && (
              <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] text-ink">
                <Sparkles className="h-4 w-4 shrink-0 text-accent" />
                {notice.text}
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
            <div data-tour="samples" className="mt-6 flex flex-wrap items-center gap-3">
              <span className="text-muted">No notes handy? Try a sample:</span>
              {(Object.keys(SAMPLES) as SampleId[]).map((id) => (
                <Button key={id} variant="secondary" onClick={() => onSample(id)}>
                  {SAMPLES[id].label}
                </Button>
              ))}
            </div>
            <HowItWorks onTour={onTour} />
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

/** "How it works": three calm steps under the input, so the page explains itself (V3 §2.1). */
function HowItWorks({ onTour }: { onTour: () => void }) {
  const steps = [
    { n: 1, title: "Explain", text: "Paste notes, a Slack thread or an SOP." },
    { n: 2, title: "Fill gaps", text: "I draft the playbook and ask only what I can't work out." },
    {
      n: 3,
      title: "Dry run",
      text: "I run it on 8 realistic cases, including 2 curveballs, and learn from what I get wrong.",
    },
  ];
  return (
    <div className="mt-14 border-t border-line pt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">How it works</h2>
        <button
          type="button"
          onClick={onTour}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Play className="h-3.5 w-3.5 fill-current" /> Take the 30-second tour
        </button>
      </div>
      <ol className="mt-4 grid gap-6 sm:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="flex gap-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
              {s.n}
            </span>
            <div>
              <div className="font-medium">{s.title}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
