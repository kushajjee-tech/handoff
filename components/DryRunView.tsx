"use client";
import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, Hand, Hourglass, PencilLine, ShieldAlert, Shuffle, Timer, TriangleAlert } from "lucide-react";
import type { Case, RunResult, RunStatus } from "@/lib/types";
import { INFO, InfoTip } from "./InfoTip";
import { askSpec, useV2, V2Pill } from "./V2";

/** Only 4 statuses (V2 §3.1). */
export const STATUS: Record<RunStatus, { label: string; Icon: React.ComponentType<{ className?: string }>; chip: string; icon: string; border: string }> = {
  done: { label: "Done", Icon: CircleCheck, chip: "bg-emerald-50 text-emerald-700", icon: "text-emerald-600", border: "border-line" },
  waiting: { label: "Waiting", Icon: Hourglass, chip: "bg-blue-50 text-blue-700", icon: "text-blue-600", border: "border-line" },
  draft: { label: "Draft for you", Icon: PencilLine, chip: "bg-violet-50 text-violet-700", icon: "text-violet-600", border: "border-violet-200" },
  needs_you: { label: "Needs you", Icon: Hand, chip: "bg-amber-50 text-amber-800", icon: "text-amber-600", border: "border-amber-200" },
};

/** The demo's clock: the dry run happens on 2026-11-18 at 10:00. */
const NOW = new Date("2026-11-18T10:00:00");

/** ⏱ chip: "reply due in 1d 4h" (green) · "due today" (amber) · "overdue" (red). */
export function DeadlineChip({ due, what, ownedBy }: { due: string; what?: string; ownedBy?: string }) {
  // A hard stop hands the reply to someone else: no countdown, just who owns it now.
  if (ownedBy) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted">
        <Timer className="h-3 w-3" />
        Reply owned by {ownedBy}
      </span>
    );
  }
  const at = new Date(due.replace(" ", "T"));
  if (Number.isNaN(at.getTime())) return null;
  const mins = Math.round((at.getTime() - NOW.getTime()) / 60000);
  const sameDay = at.toDateString() === NOW.toDateString();
  const verb = (what ?? "reply").toLowerCase().startsWith("reply") ? "reply" : "";
  let text: string;
  let cls: string;
  if (mins < 0) {
    text = "overdue";
    cls = "bg-red-50 text-red-700";
  } else if (sameDay) {
    text = `${verb ? `${verb} ` : ""}due today`;
    cls = "bg-amber-50 text-amber-800";
  } else {
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    text = `${verb ? `${verb} ` : ""}due in ${d}d${h ? ` ${h}h` : ""}`;
    cls = "bg-emerald-50 text-emerald-700";
  }
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <Timer className="h-3 w-3" />
      {text}
    </span>
  );
}

export function StatusChip({ status }: { status: RunResult["status"] }) {
  const s = STATUS[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap ${s.chip}`}>
      <s.Icon className="h-3.5 w-3.5" />
      {s.label}
    </span>
  );
}

export function RiskTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-red-700">
      <TriangleAlert className="h-3 w-3" /> risk
    </span>
  );
}

export function DryRunView({
  cases,
  results,
  shown,
  failed,
  onOpen,
  onRetry,
  rerunning,
  caption,
  history,
  preparing,
  onRetryCases,
  exportSlot,
  learnedSlot,
  onPastWork,
  askPerson,
}: {
  /** "What I learned from this run" panel. */
  learnedSlot?: React.ReactNode;
  /** Opens the "practice on your own past cases" placeholder. */
  onPastWork: () => void;
  /** Who a question would go to, from the playbook's own people. */
  askPerson: (question: string) => string;
  cases: Case[];
  /** Own process: test cases are still being written (or that failed). */
  preparing: "writing" | "error" | "resting" | null;
  onRetryCases: () => void;
  exportSlot?: React.ReactNode;
  /** Cases re-running after a taught answer (shimmer in place). */
  rerunning: string[];
  /** "Recorded sample run · …" for the sample employees. */
  caption?: string;
  /** A supervised employee: this run is history from before the hand-off. */
  history?: boolean;
  results: Record<string, RunResult>;
  /** Case ids in the order their cards were revealed. */
  shown: string[];
  failed: string[];
  onOpen: (caseId: string) => void;
  onRetry: (caseId: string) => void;
}) {
  const visible = shown.map((id) => results[id]).filter(Boolean);
  const count = (s: RunStatus) => visible.filter((r) => r.status === s).length;
  const finished = cases.length > 0 && shown.length + failed.length === cases.length && rerunning.length === 0;
  // The sentence above the cards uses the very same numbers as the counters.
  const needYou = count("needs_you");
  const drafts = count("draft");
  const hardStops = visible.filter((r) => r.status === "needs_you" && r.guardNote).length;
  const caseWord = (n: number) => (n === 1 ? "1 case needs" : `${n} cases need`);
  const draftWord = drafts === 1 ? "1 draft is" : `${drafts} drafts are`;

  if (preparing) return <Preparing state={preparing} onRetry={onRetryCases} />;

  return (
    <section className="mx-auto max-w-[1200px] px-6 pt-10 pb-24">
      <h1 className="flex items-center gap-2 text-[1.75rem] leading-tight font-semibold tracking-tight">
        Practice
        <InfoTip text={`A safe rehearsal on ${cases.length} realistic cases. Nothing touches real systems.`} label="About Practice" />
        {!finished && <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />}
      </h1>
      {caption && <p className="mt-1.5 text-muted">{caption}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span className="text-muted">Cases:</span>
        <div className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-line p-0.5">
          <span aria-current="true" className="rounded-md bg-soft px-2.5 py-1 font-medium">
            Sample cases
          </span>
          <button
            type="button"
            onClick={onPastWork}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-muted hover:bg-soft hover:text-ink"
          >
            From your past work <V2Pill />
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 rounded-xl border border-line px-5 py-3.5">
        {(["done", "waiting", "draft", "needs_you"] as const).map((s) => {
          const { label, Icon, icon } = STATUS[s];
          return (
            <span key={s} className="flex items-center gap-2 text-[0.9375rem]">
              <Icon className={`h-4 w-4 ${icon}`} />
              {label}
              <motion.span
                key={count(s)}
                initial={{ scale: 1.35, opacity: 0.4 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="min-w-4 font-semibold tabular-nums"
              >
                {count(s)}
              </motion.span>
            </span>
          );
        })}
        <InfoTip text={INFO.statuses} label="What do the statuses mean?" />
      </div>

      {history && finished && (
        <p className="mt-4 text-[0.9375rem] text-muted">
          The practice run from before hand-off. Live work now comes through the Trust tab and the Needs you page.
        </p>
      )}
      <AnimatePresence>
        {!history && finished && needYou > 0 && (
          <motion.p
            key={`${needYou}-${hardStops}`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 text-[0.9375rem]"
          >
            {caseWord(needYou)} you.{" "}
            <span className="text-muted">
              {hardStops === needYou
                ? `${needYou === 1 ? "It's a hard stop" : "They're hard stops"} — a person signs ${needYou === 1 ? "it" : "them"} off. Everything else is handled.`
                : hardStops > 0
                  ? `Answer once and I'll turn it into a rule. ${hardStops} ${hardStops === 1 ? "is a hard stop" : "are hard stops"} a person signs off.`
                  : "Answer once and I'll turn it into a rule."}
              {drafts > 0 && ` ${draftWord} waiting for your OK.`}
            </span>
          </motion.p>
        )}
        {!history && finished && needYou === 0 && (
          <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-4 text-[0.9375rem]">
            No case needs you.{" "}
            <span className="text-muted">
              {drafts > 0 ? `${draftWord} waiting for your OK.` : "Everything I can handle is handled."}
            </span>
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cases.map((c) => {
          const r = shown.includes(c.id) ? results[c.id] : undefined;
          const isFailed = failed.includes(c.id);
          return (
            // Swap straight from placeholder to card (no exit animation, so it never waits on frames).
            r ? (
                <ResultCard key={c.id} c={c} r={r} rerunning={rerunning.includes(c.id)} onOpen={() => onOpen(c.id)} askPerson={askPerson} />
              ) : (
                <div
                  key={c.id}
                  className="flex min-h-[176px] flex-col rounded-xl border border-dashed border-line p-4 text-faint"
                >
                  <div className="text-[0.9375rem] font-medium">{c.title}</div>
                  <div className="text-sm">{c.subtitle}</div>
                  <div className="mt-auto flex items-center gap-2 text-sm">
                    {isFailed ? (
                      <>
                        <span className="text-muted">That took longer than expected.</span>
                        <button
                          type="button"
                          onClick={() => onRetry(c.id)}
                          className="font-medium text-accent underline-offset-4 hover:underline"
                        >
                          Try again
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="h-2 w-2 animate-pulse rounded-full bg-accent/60" />
                        Working on it…
                      </>
                    )}
                  </div>
                </div>
              )
          );
        })}
      </div>

      {finished && learnedSlot}
      {finished && exportSlot && <div className="mt-8 flex justify-center">{exportSlot}</div>}
    </section>
  );
}

function Preparing({ state, onRetry }: { state: "writing" | "error" | "resting"; onRetry: () => void }) {
  return (
    <section className="mx-auto max-w-[1200px] px-6 pt-10 pb-24">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Dry run</h1>
      <p className="mt-1.5 text-muted">
        {state === "writing" && (
          <>
            Writing 6 test cases from your playbook, 2 of them curveballs…
            <span className="ml-2 inline-block h-2 w-2 animate-pulse rounded-full bg-accent align-middle" />
          </>
        )}
        {state === "resting" && "Live mode is resting for today — try the sample."}
        {state === "error" && (
          <>
            That took longer than expected.{" "}
            <button type="button" onClick={onRetry} className="font-medium text-accent underline-offset-4 hover:underline">
              Try again
            </button>
          </>
        )}
      </p>
      {state === "writing" && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="relative min-h-[176px] overflow-hidden rounded-xl border border-dashed border-line">
              <div className="shimmer absolute inset-0" />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function CurveballTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-violet-700">
      <Shuffle className="h-3 w-3" /> Curveball · not in your notes
    </span>
  );
}

function ResultCard({
  c,
  r,
  rerunning,
  onOpen,
  askPerson,
}: {
  c: Case;
  r: RunResult;
  rerunning: boolean;
  onOpen: () => void;
  askPerson: (question: string) => string;
}) {
  const v2 = useV2();
  const needs = r.status === "needs_you" && !r.guardNote;
  const deadlineOpen = r.deadline && r.status !== "done";
  const owner = handoffOwner(r);
  return (
    <motion.div
      key={`${r.status}-${r.summary}-${r.outcome ?? ""}`} // a new result flips the card
      initial={{ opacity: 0, rotateX: -60, y: 6 }}
      animate={{ opacity: 1, rotateX: 0, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      style={{ transformPerspective: 800 }}
      className={`relative flex min-h-[176px] min-w-0 flex-col overflow-hidden rounded-xl border bg-white p-4 ${
        r.guardNote ? "border-line" : STATUS[r.status].border
      }`}
    >
      {rerunning && (
        <div className="absolute inset-0 z-10 flex items-end bg-white/70 p-4 backdrop-blur-[1px]">
          <div className="shimmer absolute inset-0" />
          <span className="relative flex items-center gap-2 text-sm font-medium text-accent">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
            Re-running with your answer…
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={r.status} />
        {r.risk && <RiskTag />}
        {owner ? (
          ownsReply(r) && <DeadlineChip due="" ownedBy={owner} />
        ) : (
          deadlineOpen && <DeadlineChip due={r.deadline!.due} what={r.deadline!.what} />
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-[0.9375rem] font-semibold">{c.title}</span>
        {c.amount &&
          (c.amountLabel ? (
            <span className="text-xs text-faint tabular-nums">
              {c.amountLabel} {c.amount}
            </span>
          ) : (
            <span className="text-[0.9375rem] tabular-nums">{c.amount}</span>
          ))}
      </div>
      <div className="text-sm text-muted">{c.subtitle}</div>
      <p className="mt-2 text-sm leading-snug">{r.summary}</p>
      {owner && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {handoffLine(r, owner)}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {r.status === "done" && r.outcome && (
          <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">{r.outcome}</span>
        )}
        {r.status === "waiting" && r.waitingOn && (!owner || isCallBack(r)) && (
          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800">on {r.waitingOn}</span>
        )}
        {c.curveball && <CurveballTag />}
      </div>
      {r.guardNote && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-700">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {r.guardNote}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center pt-3">
        {needs ? (
          <>
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-8 items-center rounded-lg bg-amber-500 px-3 text-sm font-medium text-white transition-colors hover:bg-amber-600"
          >
            Answer
          </button>
          <button
            type="button"
            onClick={() => {
              const question = r.escalation?.question ?? r.summary;
              v2.open(askSpec({ person: askPerson(question), question, answerMyself: onOpen }));
            }}
            className="ml-1 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm text-muted hover:bg-soft hover:text-ink"
          >
            Ask someone <V2Pill />
          </button>
          </>
        ) : r.status === "draft" && r.draft ? (
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-8 items-center rounded-lg bg-violet-600 px-3 text-sm font-medium text-white transition-colors hover:bg-violet-700"
          >
            Review draft
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            View log
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** For a hard-stop handoff: who owns it now — the role if known ("Legal"), else who/what we wait on. */
export function handoffOwner(r: RunResult): string | null {
  if (!r.risk || r.status !== "waiting") return null;
  if (isCallBack(r)) return r.waitingOn!;
  return r.handoff?.role?.replace(/^(head of |the )/i, "") || r.waitingOn || r.handoff?.to || "a person";
}

/** A stop that waits on a call-back to the outside party (e.g. verifying changed bank details). */
export const isCallBack = (r: RunResult) => !!r.risk && /call-back/i.test(r.waitingOn ?? "");

/** The "Reply owned by …" chip only replaces a reply clock; other deadlines just disappear. */
export const ownsReply = (r: RunResult) => !!r.deadline && /^reply/i.test(r.deadline.what ?? "reply") && !isCallBack(r);

/** The one line on a hard-stop card / drawer. */
export function handoffLine(r: RunResult, owner: string) {
  return isCallBack(r)
    ? `Hard stop: waiting on a ${owner}. I won't pay or act.`
    : `Hard stop: handed to ${owner}. I won't reply or act.`;
}
