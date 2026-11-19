"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * The 30-second product tour (V3 §2.2): 5 coach marks pointing at the real UI.
 * Steps 1–2 show on the landing, 3–4 on the playbook, 5 on the dry run — each the first time you
 * reach that screen. Skippable at every step; the header "?" (or the landing button) replays it.
 * A small custom popover: no dependency.
 */

export type TourStage = "landing" | "playbook" | "dryrun";

const STEPS: Record<TourStage, { target: string; text: string }[]> = {
  landing: [
    { target: "textbox", text: "Describe a job the way you'd brief a new hire. Messy is fine." },
    { target: "samples", text: "Short on time? Try the messy one — it has conflicts and curveballs." },
  ],
  playbook: [
    { target: "questions", text: "I only ask what I can't infer. Each question has a suggested answer." },
    { target: "trust", text: "You decide what I do alone, what I draft, and what I always ask about." },
  ],
  dryrun: [{ target: "statusbar", text: "Every case shows what I did, what I'm waiting on, and where I need you." }],
};
const ORDER: TourStage[] = ["landing", "playbook", "dryrun"];
const TOTAL = ORDER.reduce((n, s) => n + STEPS[s].length, 0);
const KEY = "handoff:tour-seen";

function readSeen(): TourStage[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}
function writeSeen(seen: TourStage[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {}
}

export function Tour({
  stage,
  replay,
  onNext,
}: {
  stage: TourStage | null;
  replay: number;
  /** The last step of a screen was passed with Next: take the visitor on to the next screen so the tour keeps going. */
  onNext?: (stage: TourStage) => void;
}) {
  const [active, setActive] = useState<{ stage: TourStage; i: number } | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);

  // First time on a screen: start its steps (after it has rendered and settled).
  useEffect(() => {
    if (!stage || active) return;
    const seen = readSeen();
    if (seen.includes(stage)) return;
    // Later screens only continue a tour that has begun; a new visitor always starts at step 1 (the invite handles that).
    if (stage !== "landing" && !seen.includes("landing")) return;
    const t = setTimeout(() => start(stage), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  // "?" / "Take the tour": forget what was seen, and start on the current screen.
  useEffect(() => {
    if (!replay) return;
    writeSeen([]);
    if (stage) start(stage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay]);

  function start(s: TourStage) {
    writeSeen([...new Set([...readSeen(), s])]);
    setActive({ stage: s, i: 0 });
  }

  const step = active ? STEPS[active.stage][active.i] : null;
  const number = active ? ORDER.slice(0, ORDER.indexOf(active.stage)).reduce((n, s) => n + STEPS[s].length, 0) + active.i + 1 : 0;

  // Keep the spotlight on its element (scroll it into view, follow scroll/resize).
  const measure = useCallback(() => {
    if (!step) return setRect(null);
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [step]);

  useEffect(() => {
    if (!step) return;
    const el = document.querySelector(`[data-tour="${step.target}"]`);
    // Tall targets (the questions panel) show their top, never their middle: leave them if their
    // top is already in the upper half of the screen, otherwise scroll their top into view.
    const r = el?.getBoundingClientRect();
    const tall = r ? r.height > window.innerHeight * 0.6 : false;
    const block: ScrollLogicalPosition = tall ? "start" : "center";
    if (!tall || (r && (r.top < 0 || r.top > window.innerHeight * 0.5))) el?.scrollIntoView({ block, behavior: "smooth" });
    measure();
    const t = setTimeout(measure, 450);
    // Smooth scrolling can stall (e.g. a background tab): if the target is still off-screen, jump.
    const jump = setTimeout(() => {
      const now = el?.getBoundingClientRect();
      if (now && (now.bottom < 24 || now.top > window.innerHeight - 24)) el!.scrollIntoView({ block });
      measure();
    }, 600);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t);
      clearTimeout(jump);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [step, measure]);

  const skip = () => {
    writeSeen(ORDER); // skipping ends the whole tour, not just this screen's part
    setActive(null);
  };
  const next = () => {
    if (!active) return;
    if (active.i + 1 < STEPS[active.stage].length) setActive({ ...active, i: active.i + 1 });
    else {
      setActive(null);
      onNext?.(active.stage);
    }
  };

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
      // preventDefault: the focused "Next" button would otherwise also click itself on Enter, advancing twice.
      if (e.key === "Enter" || e.key === "ArrowRight") {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!active || !step || !rect) return null;

  const pad = 6;
  // Clip the spotlight to the screen so a target taller than the viewport still shows its edges.
  const vTop = Math.max(rect.top, pad + 2);
  const vBottom = Math.min(rect.bottom, window.innerHeight - pad - 2);
  const box = { top: vTop, bottom: vBottom, left: rect.left, width: rect.width, height: Math.max(0, vBottom - vTop) };
  if (vBottom - vTop < 24) return null; // still scrolling the target into view; the scroll listener re-measures
  const last = number === TOTAL;
  const POP = 150;
  const width = Math.min(300, window.innerWidth - 32);
  const left = Math.max(16, Math.min(box.left, window.innerWidth - width - 16));
  // Below the target if it fits, else above it, else over its lower part (a target that fills the screen).
  const top =
    box.bottom + pad + 10 + POP < window.innerHeight
      ? box.bottom + pad + 10
      : box.top - pad - 10 - POP >= 16
        ? box.top - pad - 10 - POP
        : window.innerHeight - POP - 24;

  return (
    <div className="fixed inset-0 z-[80]" aria-live="polite">
      {/* Spotlight: a hole over the real element; the rest of the page dims. */}
      <div
        className="pointer-events-none fixed rounded-xl ring-2 ring-accent transition-all duration-200"
        style={{
          top: box.top - pad,
          left: box.left - pad,
          width: box.width + pad * 2,
          height: box.height + pad * 2,
          boxShadow: "0 0 0 9999px rgba(17, 17, 17, 0.38)",
        }}
      />
      <div
        role="dialog"
        aria-label={`Tour, step ${number} of ${TOTAL}`}
        className="fixed rounded-xl bg-white p-4 shadow-xl"
        style={{ top, left, width }}
      >
        <div className="text-xs font-medium text-accent">
          {number} of {TOTAL}
        </div>
        <p className="mt-1 text-[0.9375rem] leading-snug">{step.text}</p>
        <div className="mt-3 flex items-center justify-between">
          <button type="button" onClick={skip} className="text-sm text-muted hover:text-ink">
            Skip tour
          </button>
          <button
            type="button"
            autoFocus
            onClick={next}
            className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-sm font-medium text-white hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {last ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
