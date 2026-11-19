"use client";
import { motion } from "framer-motion";
import { ArrowRight, Check, Lightbulb, Lock, Sparkles } from "lucide-react";
import { ActivityIcon } from "@/components/shell/ActivityIcon";
import { INFO, InfoTip } from "@/components/InfoTip";
import { GOAL, LEVEL_LABEL, SNOOZE_CASES, isLocked, suggestionsFor, type ActionRecord } from "@/lib/autonomy";
import { ago, type ActivityEvent, type Employee } from "@/lib/org";
import type { Playbook, Trust } from "@/lib/types";

const GROUPS: { level: Trust; title: string; hint: string; cls: string }[] = [
  { level: "do", title: "Do", hint: INFO.trustDo, cls: "text-emerald-700" },
  { level: "draft", title: "Draft for you", hint: INFO.trustDraft, cls: "text-violet-700" },
  { level: "ask", title: "Ask first", hint: INFO.trustAsk, cls: "text-amber-700" },
];

/**
 * "Trust" tab (earned autonomy): every action from the trust columns with its level, its track
 * record, the edits a person made and its last mistake. Seeded history is simulated.
 */
export function TrustTab({
  employee,
  playbook,
  flash,
  history,
  onPromote,
  onSnooze,
}: {
  employee: Employee;
  playbook: Playbook;
  flash: Set<string>;
  /** This employee's Activity entries, newest first. */
  history: ActivityEvent[];
  onPromote: (trustId: string) => void;
  onSnooze: (trustId: string) => void;
}) {
  const records = employee.autonomy ?? {};
  const suggestions = suggestionsFor(employee, playbook);
  const simulated = Object.values(records).some((r) => r.simulated);

  return (
    <section className="mx-auto max-w-[1040px] px-6 pt-8 pb-24">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 data-tour="trust-header" className="flex items-center gap-1.5 text-2xl font-semibold tracking-tight">
            Trust
            <InfoTip
              text={`What ${employee.name} does alone, what it drafts, and what it always asks about. ${INFO.autonomy}`}
              label="About Trust and earned autonomy"
            />
          </h2>
        </div>
        {simulated && (
          <span
            title="Seeded for the demo. Real supervised cases will replace it."
            className="rounded-full bg-soft px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted"
          >
            Simulated supervised cases
          </span>
        )}
      </div>

      {suggestions.map((g) => (
        <div key={g.trustId} data-tour="suggestion" className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-blue-700">
              <Lightbulb className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-blue-950">{g.text}</p>
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-blue-900">
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium">{g.action}</span>
                <span className="inline-flex items-center gap-1 font-medium">
                  {LEVEL_LABEL[g.from]} <ArrowRight className="h-3.5 w-3.5" /> {LEVEL_LABEL[g.to]}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPromote(g.trustId)}
                  className="inline-flex h-9 items-center rounded-lg bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  Move to {LEVEL_LABEL[g.to]}
                </button>
                <button
                  type="button"
                  onClick={() => onSnooze(g.trustId)}
                  className="inline-flex h-9 items-center rounded-lg border border-blue-200 bg-white px-4 text-sm font-medium text-blue-900 hover:bg-blue-100"
                >
                  Not yet
                </button>
                <span className="text-xs text-blue-900/80">If it gets one wrong, it drops back to Draft automatically.</span>
              </div>
            </div>
          </div>
        </div>
      ))}

      <div className="space-y-5">
        {GROUPS.map(({ level, title, hint, cls }) => {
          const items = playbook.trust.filter((t) => t.level === level);
          return (
            <div key={level}>
              <div className={`mb-2 flex items-center gap-1.5 text-sm font-semibold ${cls}`}>
                {title}
                <InfoTip text={hint} label={`What does ${title} mean?`} />
                <span className="font-normal text-faint">{items.length}</span>
              </div>
              <div className="overflow-hidden rounded-xl border border-line bg-white">
                <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_5rem_minmax(0,1.5fr)] gap-4 border-b border-line bg-soft px-4 py-2 text-xs font-medium tracking-wide text-faint uppercase md:grid">
                  <span>Action</span>
                  <span>Track record</span>
                  <span className="text-right">Edits</span>
                  <span>Last mistake</span>
                </div>
                {items.length === 0 && <div className="px-4 py-4 text-sm text-faint">Nothing here yet.</div>}
                {items.map((t) => (
                  <Row
                    key={t.id}
                    id={t.id}
                    action={t.action}
                    level={t.level}
                    locked={isLocked(playbook, t)}
                    rec={records[t.id]}
                    flashing={flash.has(t.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-10">
        <h3 className="font-semibold">History</h3>
        <p className="mt-0.5 text-sm text-muted">Corrections you make become rules in the Playbook.</p>
        <ol className="mt-3 divide-y divide-line rounded-xl border border-line bg-white">
          {history.length === 0 && <li className="px-4 py-4 text-sm text-faint">Nothing yet.</li>}
          {history.map((e) => (
            <li key={e.id} className="flex items-start gap-3 px-4 py-3">
              <ActivityIcon kind={e.kind} />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">{e.text}</p>
                <p className="mt-0.5 text-xs text-faint">{e.actor}</p>
              </div>
              <time className="shrink-0 pt-0.5 text-xs text-faint">{ago(e.at)}</time>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Row({
  id,
  action,
  level,
  locked,
  rec,
  flashing,
}: {
  id: string;
  action: string;
  level: Trust;
  locked: boolean;
  rec?: ActionRecord;
  flashing: boolean;
}) {
  const streak = rec?.streak ?? 0;
  const pct = Math.min(100, Math.round((streak / GOAL) * 100));
  const earned = streak >= GOAL;
  return (
    <motion.div
      layout
      layoutId={`trust-${id}`}
      transition={{ duration: 0.35, ease: "easeInOut" }}
      className={`grid gap-x-4 gap-y-1.5 border-b border-line bg-white px-4 py-3 last:border-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_5rem_minmax(0,1.5fr)] md:items-center ${flashing ? "flash" : ""}`}
    >
      <div className="flex min-w-0 items-center gap-2 font-medium">
        {locked && <Lock className="h-3.5 w-3.5 shrink-0 text-faint" aria-label="Locked" />}
        <span className="min-w-0">{action}</span>
      </div>

      <div className="min-w-0">
        {locked ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted">
            <Lock className="h-3.5 w-3.5" /> Always asks — locked
          </span>
        ) : level === "do" && !rec ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-emerald-700">
            <Check className="h-3.5 w-3.5" strokeWidth={3} /> Acts on its own
          </span>
        ) : (
          <div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-valuenow={streak} aria-valuemin={0} aria-valuemax={GOAL}>
              <div className={`h-full rounded-full transition-all ${earned ? "bg-blue-600" : "bg-accent"}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
              <span className={earned ? "font-medium text-blue-700" : ""}>
                {streak}/{GOAL} correct in a row{level === "do" ? " at Do" : ""}
              </span>
              {earned && <Sparkles className="h-3 w-3 text-blue-600" />}
              {rec?.snoozed && <span className="text-faint">· asking again in {SNOOZE_CASES} cases</span>}
            </div>
          </div>
        )}
      </div>

      <div className="text-sm md:text-right">
        <span className="text-faint md:hidden">Edits: </span>
        {locked ? <span className="text-faint">—</span> : (rec?.edits ?? 0)}
      </div>

      <div className="min-w-0 text-sm text-muted">
        <span className="text-faint md:hidden">Last mistake: </span>
        {locked ? "—" : (rec?.lastMistake ?? "None")}
      </div>
    </motion.div>
  );
}
