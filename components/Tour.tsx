"use client";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The 30-second tour: five coach marks on the real UI. Opt-in only: it never starts by itself and has no banner.
 * It is started by the "Take the 30-second tour" link on Home or the avatar menu (a "handoff:tour" event), and it
 * lives in the shell so it can follow the visitor across pages. A small custom popover: no dependency.
 */

interface Step {
  /** Page the step lives on, or null for "wherever you are" (the sidebar). */
  route: string | null;
  /** `data-tour` value of the element to spotlight. */
  target: string;
  /** Used when the target is absent (e.g. the earned-autonomy suggestion was already actioned). */
  fallback?: string;
  text: string;
  /** On a phone the sidebar is a drawer: open it for this step. */
  drawer?: boolean;
}

const STEPS: Step[] = [
  { route: "/", target: "start", text: "Explain a job messily. Or try a sample." },
  {
    route: "/",
    target: "how",
    text: "Three steps: I find what's missing, you watch it handle 8 cases, and it earns trust one action at a time.",
  },
  { route: "/", target: "ap-card", text: "A finished example: already supervised." },
  {
    route: "/employee/emp-vendor?tab=trust",
    target: "suggestion",
    fallback: "trust-header",
    text: "Autonomy is earned one action at a time. You decide.",
  },
  { route: null, target: "needs-you", text: "Anything that needs a human lands here.", drawer: true },
];

const PAD = 6;
const GAP = 14;
const POP_H = 156;
const MAX_WAIT_MS = 5000;

/** The visible element for a `data-tour` value (the sidebar exists twice: desktop and the mobile drawer). */
function find(target: string): HTMLElement | null {
  const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)];
  return els.find((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0) ?? null;
}

export function Tour() {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [missing, setMissing] = useState(false);
  const target = useRef<HTMLElement | null>(null);
  const navigatedFor = useRef<number | null>(null);
  const drawerOpen = useRef(false);

  const setDrawer = useCallback((open: boolean) => {
    if (drawerOpen.current === open) return;
    drawerOpen.current = open;
    window.dispatchEvent(new CustomEvent("handoff:drawer", { detail: open }));
  }, []);

  const close = useCallback(() => {
    setStep(null);
    setRect(null);
    setMissing(false);
    target.current = null;
    navigatedFor.current = null;
    setDrawer(false);
  }, [setDrawer]);

  // Start (or restart) from a link.
  useEffect(() => {
    const start = () => {
      navigatedFor.current = null;
      setRect(null);
      setMissing(false);
      setStep(0);
    };
    window.addEventListener("handoff:tour", start);
    return () => window.removeEventListener("handoff:tour", start);
  }, []);

  // Go to the step's page (once), wait for its target to exist, bring it into view, then spotlight it.
  useEffect(() => {
    if (step === null) return;
    const s = STEPS[step];
    setRect(null);
    setMissing(false);
    target.current = null;

    const phone = window.innerWidth < 1024;
    setDrawer(!!s.drawer && phone);

    const want = s.route?.split("?")[0];
    if (s.route && pathname !== want) {
      if (navigatedFor.current !== step) {
        navigatedFor.current = step;
        router.push(s.route);
      }
      return; // the effect runs again once the page has changed
    }

    const started = Date.now();
    const timer = setInterval(() => {
      const el = find(s.target) ?? (s.fallback ? find(s.fallback) : null);
      if (el) {
        clearInterval(timer);
        const tall = el.getBoundingClientRect().height > window.innerHeight * 0.55;
        el.scrollIntoView({ block: tall ? "start" : "center" });
        target.current = el;
        // Let the scroll (and a drawer sliding in) settle before measuring.
        setTimeout(() => setRect(el.getBoundingClientRect()), 120);
      } else if (Date.now() - started > MAX_WAIT_MS) {
        clearInterval(timer);
        setMissing(true); // never leave a stuck tour: show the note without a spotlight
      }
    }, 100);
    return () => clearInterval(timer);
  }, [step, pathname, router, setDrawer]);

  // Keep the spotlight on its element while the page scrolls or resizes.
  useEffect(() => {
    if (step === null) return;
    const update = () => target.current && setRect(target.current.getBoundingClientRect());
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [step]);

  const go = useCallback(
    (to: number) => {
      if (to < 0) return;
      if (to >= STEPS.length) return close();
      setStep(to);
    },
    [close],
  );

  useEffect(() => {
    if (step === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(step + 1);
      else if (e.key === "ArrowLeft") go(step - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, go, close]);

  if (step === null || (!rect && !missing)) return null;

  const last = step === STEPS.length - 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(320, vw - 32);

  // Beside the target, never over it: below if it fits, else above, else the roomier edge of the screen.
  let top = 16;
  let left = Math.max(16, (vw - width) / 2);
  if (rect) {
    left = Math.max(16, Math.min(rect.left, vw - width - 16));
    if (rect.bottom + PAD + GAP + POP_H <= vh - 8) top = rect.bottom + PAD + GAP;
    else if (rect.top - PAD - GAP - POP_H >= 8) top = rect.top - PAD - GAP - POP_H;
    else top = rect.top > vh / 2 ? 8 : vh - POP_H - 8;
  } else {
    top = Math.max(16, vh / 2 - POP_H / 2);
  }

  return (
    <div className="fixed inset-0 z-[80]" aria-live="polite">
      {rect && (
        <div
          className="pointer-events-none fixed rounded-xl ring-2 ring-accent transition-all duration-200"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(17, 17, 17, 0.42)",
          }}
        />
      )}
      {!rect && <div className="fixed inset-0 bg-ink/40" />}
      <div
        role="dialog"
        aria-label={`Tour, step ${step + 1} of ${STEPS.length}`}
        className="fixed rounded-xl bg-white p-4 shadow-xl"
        style={{ top, left, width, minHeight: POP_H - 24 }}
      >
        <div className="text-xs font-medium text-accent">
          {step + 1} of {STEPS.length}
        </div>
        <p className="mt-1 text-[0.9375rem] leading-snug">{STEPS[step].text}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={close} className="text-sm text-muted hover:text-ink">
            Skip
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => go(step - 1)}
                className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-soft"
              >
                Back
              </button>
            )}
            <button
              type="button"
              autoFocus
              onClick={() => go(step + 1)}
              className="inline-flex h-8 items-center rounded-lg bg-accent px-3 text-sm font-medium text-white hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {last ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
