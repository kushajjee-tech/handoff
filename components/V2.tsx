"use client";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Building2,
  Cloud,
  CreditCard,
  FileText,
  LifeBuoy,
  Mail,
  MessageSquare,
  Ticket,
  UserRound,
  X,
} from "lucide-react";

/**
 * "Coming in V2": honest placeholders. One pill and one dialog, reused by every entry point. Nothing here
 * connects, uploads or sends: the dialog says what is coming and offers one button that works today.
 */

export function V2Pill({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-gray-100 px-1.5 py-px text-[0.625rem] font-medium tracking-wide whitespace-nowrap text-gray-500 ${className}`}
    >
      Coming in V2
    </span>
  );
}

export interface V2Spec {
  title: string;
  text: string;
  visual?: React.ReactNode;
  /** The one real thing to do today. */
  fallback: { label: string; run: () => void };
}

const V2Context = createContext<{ open: (spec: V2Spec) => void }>({ open: () => {} });
export const useV2 = () => useContext(V2Context);

export function V2Provider({ children }: { children: React.ReactNode }) {
  const [spec, setSpec] = useState<V2Spec | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const open = useCallback((s: V2Spec) => {
    opener.current = document.activeElement as HTMLElement | null;
    setSpec(s);
  }, []);
  const close = useCallback(() => {
    setSpec(null);
    opener.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!spec) return;
    primary.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "Tab" && panel.current) {
        // Keep focus inside the dialog.
        const els = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]")];
        if (els.length === 0) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [spec, close]);

  const ctx = useMemo(() => ({ open }), [open]);

  return (
    <V2Context.Provider value={ctx}>
      {children}
      {spec &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4"
            onMouseDown={(e) => e.target === e.currentTarget && close()}
          >
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="max-h-[calc(100dvh-32px)] w-full max-w-[480px] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <V2Pill />
                <button
                  type="button"
                  aria-label="Close"
                  onClick={close}
                  className="-mt-1 -mr-1 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
              <h2 id={titleId} className="mt-3 text-xl font-semibold tracking-tight">
                {spec.title}
              </h2>
              <p className="mt-2 text-muted">{spec.text}</p>
              {spec.visual && <div className="mt-5">{spec.visual}</div>}
              <button
                ref={primary}
                type="button"
                onClick={() => {
                  const run = spec.fallback.run;
                  close();
                  setTimeout(run, 0); // after focus is handed back, so the action can move it
                }}
                className="mt-6 inline-flex h-10 w-full items-center justify-center rounded-lg bg-accent px-4 text-[0.9375rem] font-medium text-white transition-colors hover:bg-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {spec.fallback.label}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </V2Context.Provider>
  );
}

/* ---------- Feature 1: practice on your own past cases ---------- */

const TOOLS: { name: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { name: "NetSuite", icon: Building2 },
  { name: "Gmail", icon: Mail },
  { name: "Slack", icon: MessageSquare },
  { name: "Zendesk", icon: LifeBuoy },
  { name: "Salesforce", icon: Cloud },
  { name: "Chargebee", icon: CreditCard },
  { name: "Jira", icon: Ticket },
];

export function toolsSpec(keep: () => void): V2Spec {
  return {
    title: "Practice on your own past cases",
    text: "Connect the tools where this work already happens. Handoff will pick real past cases to practise on, instead of sample ones.",
    visual: (
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Tools coming in V2">
        {TOOLS.map(({ name, icon: Icon }) => (
          <li key={name} className="flex items-center gap-2 rounded-lg border border-line bg-soft px-2.5 py-2 text-gray-400">
            <Icon className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
            <span className="rounded bg-gray-200 px-1 text-[0.625rem] font-medium text-gray-500">V2</span>
          </li>
        ))}
      </ul>
    ),
    fallback: { label: "Keep using sample cases", run: keep },
  };
}

/* ---------- Feature 2: start from a guide you already have ---------- */

export function uploadSpec(pasteInstead: () => void): V2Spec {
  return {
    title: "Start from a guide you already have",
    text: "Upload an SOP, onboarding doc or checklist (PDF, Word or Google Doc). Handoff will read it and only ask about what's missing.",
    visual: (
      <div
        aria-disabled="true"
        className="flex flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-gray-300 bg-soft px-4 py-8 text-center text-gray-400"
      >
        <FileText className="h-7 w-7" />
        <span className="text-sm font-medium">Drop a file here</span>
        <span className="text-xs">Uploads arrive in V2</span>
      </div>
    ),
    fallback: { label: "Paste the text instead", run: pasteInstead },
  };
}

/* ---------- Feature 3: ask the person who knows ---------- */

export function askSpec({ person, question, answerMyself }: { person: string; question: string; answerMyself: () => void }): V2Spec {
  return {
    title: "Ask the person who knows",
    text: "Some answers only finance or legal know. Handoff will send the question to them and add their reply as a rule.",
    visual: (
      <div className="space-y-3">
        <div className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-soft text-muted">
            <UserRound className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="text-xs text-muted">Suggested person</div>
            <div className="truncate font-medium">{person}</div>
          </div>
        </div>
        <div>
          <div className="mb-1 text-xs text-muted">The question that would be sent</div>
          <blockquote className="max-h-32 overflow-y-auto rounded-lg border-l-2 border-gray-300 bg-soft px-3 py-2 text-sm text-ink">
            {question}
          </blockquote>
        </div>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex h-9 w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-line bg-gray-100 px-3 text-sm font-medium text-gray-400"
        >
          Send on Slack <V2Pill />
        </button>
      </div>
    ),
    fallback: { label: "Answer it myself", run: answerMyself },
  };
}
