"use client";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleCheck, Hand, Hourglass, PencilLine, X } from "lucide-react";
import type { Case, LogMode, Playbook, RunResult } from "@/lib/types";
import { CurveballTag, DeadlineChip, handoffLine, handoffOwner, ownsReply, RiskTag, StatusChip } from "./DryRunView";
import { useState } from "react";

/** Trust marks on log lines: ✓ did · ✎ drafted · ? asked · ⏳ waiting. */
const MODE: Record<LogMode, { label: string; cls: string; icon: React.ReactNode }> = {
  did: { label: "did", cls: "bg-emerald-50 text-emerald-700", icon: <Check className="h-3 w-3" strokeWidth={3} /> },
  drafted: { label: "drafted", cls: "bg-violet-50 text-violet-700", icon: <PencilLine className="h-3 w-3" /> },
  asked: { label: "asked", cls: "bg-amber-50 text-amber-800", icon: <span className="text-[0.6875rem] leading-none font-bold">?</span> },
  waiting: { label: "waiting", cls: "bg-blue-50 text-blue-700", icon: <Hourglass className="h-3 w-3" /> },
};

const DOC_LABEL: Record<string, string> = {
  po: "Purchase order",
  grn: "GRN tracker",
  vendor: "Vendor record",
  netsuite: "NetSuite",
};

export function LogDrawer({
  open,
  c,
  r,
  playbook,
  onClose,
  children,
  draftSlot,
}: {
  /** Review draft: the draft with Approve / Edit (status "draft"). */
  draftSlot?: React.ReactNode;
  open: boolean;
  c?: Case;
  r?: RunResult;
  playbook: Playbook | null;
  onClose: () => void;
  /** Extra content under the "I need you" box (the teach controls, step 5). */
  children?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const stepTitle = (l: RunResult["log"][number]) =>
    l.step || (l.stepId && playbook?.path.find((s) => s.id === l.stepId)?.title) || "Step";

  return (
    <AnimatePresence>
      {open && c && r && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/20"
          />
          <motion.aside
            key="drawer"
            role="dialog"
            aria-label={`${c.title} decision log`}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[540px] flex-col border-l border-line bg-white"
          >
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusChip status={r.status} />
                  {r.risk && <RiskTag />}
                  {handoffOwner(r) ? (
                    ownsReply(r) && <DeadlineChip due="" ownedBy={handoffOwner(r)!} />
                  ) : (
                    r.deadline && r.status !== "done" && <DeadlineChip due={r.deadline.due} what={r.deadline.what} />
                  )}
                  {c.curveball && <CurveballTag />}
                </div>
                <h2 className="mt-2 text-lg font-semibold">
                  {c.title} <span className="font-normal text-muted">· {c.subtitle}</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {r.status === "needs_you" && r.escalation && (
                <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <Hand className="h-4 w-4" /> I need you
                  </div>
                  <p className="mt-2 text-[0.9375rem]">{r.escalation.reason}</p>
                  <ul className="mt-2 space-y-1">
                    {r.escalation.evidence.map((e) => (
                      <li key={e} className="flex gap-2 text-sm text-muted">
                        <span className="text-faint">•</span>
                        {e}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[0.9375rem] font-medium">{r.escalation.question}</p>
                  {children ?? (
                    <div className="mt-3 rounded-lg border border-accent/15 bg-white px-3 py-2 text-[0.9375rem]">
                      {r.escalation.suggestedAnswer}
                    </div>
                  )}
                </div>
              )}

              {handoffOwner(r) && <HandoffBox r={r} owner={handoffOwner(r)!} />}
              {r.status === "draft" && draftSlot}

              <h3 className="text-sm font-semibold text-muted">What I did</h3>
              <ol className="mt-3 space-y-4">
                {r.log.map((l, i) => (
                  <li key={i} className="flex gap-3">
                    <span
                      title={MODE[l.mode]?.label}
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${MODE[l.mode]?.cls ?? "bg-soft text-muted"}`}
                    >
                      {MODE[l.mode]?.icon ?? i + 1}
                    </span>
                    <div className="min-w-0 text-[0.9375rem] leading-snug">
                      <div className="font-medium">
                        {stepTitle(l)} <span className="text-xs font-normal text-faint">· {MODE[l.mode]?.label}</span>
                      </div>
                      <div className="mt-1 text-sm text-muted">
                        <span className="text-faint">Saw </span>
                        {l.saw}
                      </div>
                      <div className="mt-0.5 text-sm">
                        <span className="text-faint">Did </span>
                        {l.did}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>

              {r.status === "waiting" && !handoffOwner(r) ? (
                <div className="mt-5 flex gap-2.5 rounded-lg bg-blue-50 px-3 py-2.5 text-[0.9375rem] text-blue-900">
                  <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>
                    Waiting on {r.waitingOn ?? "a reply"}
                    {r.verification ? `. ${r.verification}` : ""}
                  </span>
                </div>
              ) : (
                r.verification && (
                  <div className="mt-5 flex gap-2.5 rounded-lg bg-emerald-50 px-3 py-2.5 text-[0.9375rem] text-emerald-900">
                    <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{r.verification}</span>
                  </div>
                )
              )}

              <h3 className="mt-8 text-sm font-semibold text-muted">What I looked at</h3>
              {c.documents.invoice && <InvoiceCard doc={c.documents.invoice} />}
              {Object.entries(c.documents)
                .filter(([k]) => k !== "invoice")
                .map(([k, doc]) => (
                  <div key={k} className="mt-4">
                    <div className="text-xs font-medium tracking-wide text-faint uppercase">{DOC_LABEL[k] ?? k}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {Object.entries(doc).map(([f, v]) => (
                        <span key={f} className="rounded-md border border-line bg-soft px-2 py-0.5 text-xs">
                          <span className="text-muted">{f}:</span> {String(v)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/** A small, neat "document" rendering of the invoice. */
function InvoiceCard({ doc }: { doc: Record<string, string | number> }) {
  const lines = Object.entries(doc).filter(([k]) => /^Line \d+$/.test(k));
  return (
    <div className="mt-3 rounded-lg border border-line bg-white p-4 text-sm shadow-[0_1px_0_#E5E7EB]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="font-semibold">{doc["Vendor"]}</div>
          <div className="text-xs text-muted">Bank ···{doc["Bank (last 4)"]}</div>
        </div>
        <div className="text-right">
          <div className="text-xs tracking-wide text-faint uppercase">Invoice</div>
          <div className="font-medium">{doc["Invoice no."]}</div>
          <div className="text-xs text-muted">{doc["Date"]}</div>
        </div>
      </div>
      <div className="mt-3 text-xs text-muted">PO ref: {doc["PO ref"]}</div>
      <div className="mt-2 divide-y divide-line border-y border-line">
        {lines.map(([k, v]) => {
          const [item, calc] = String(v).split(" · ");
          return (
            <div key={k} className="flex justify-between gap-3 py-1.5">
              <span>{item}</span>
              <span className="text-muted tabular-nums">{calc}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{doc["Total"]}</span>
      </div>
    </div>
  );
}

/** Hard stop: a handoff, not a question. No Teach box; Override… only explains why not (V3 fix 7). */
function HandoffBox({ r, owner }: { r: RunResult; owner: string }) {
  const [override, setOverride] = useState(false);
  return (
    <div className="mb-6 rounded-xl border border-red-200 bg-red-50/60 p-4">
      <div className="text-sm font-semibold text-red-800">{handoffLine(r, owner)}</div>
      <p className="mt-1.5 text-[0.9375rem]">{r.summary}</p>
      {r.verification && <p className="mt-1 text-sm text-muted">{r.verification}</p>}
      {override ? (
        <p className="mt-3 text-sm font-medium text-red-800">I&apos;ll always stop on this — a person signs it off.</p>
      ) : (
        <button type="button" onClick={() => setOverride(true)} className="mt-3 text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
          Override…
        </button>
      )}
    </div>
  );
}
