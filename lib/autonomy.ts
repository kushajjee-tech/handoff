import type { Playbook, Trust } from "@/lib/types";
import type { Employee } from "@/lib/org";

/**
 * Earned autonomy (prototype, simulated data): an action moves up one level after GOAL correct
 * cases in a row; one mistake moves it back. Hard-stop actions never move.
 */

export const GOAL = 20;
export const SNOOZE_CASES = 10;

export interface ActionRecord {
  /** Correct in a row at the current level. */
  streak: number;
  /** Times a person edited its work. */
  edits: number;
  lastMistake?: string;
  /** "scheduled 20 payments": how the suggestion describes the track record. */
  phrase?: string;
  /** "schedule payments": the action in a few words, for "let it … on its own". */
  short?: string;
  /** "Not yet" was pressed: ask again after SNOOZE_CASES more cases. */
  snoozed?: boolean;
  /** Seeded history, not real cases. */
  simulated?: boolean;
}
export type Autonomy = Record<string, ActionRecord>;

export const LEVEL_LABEL: Record<Trust, string> = { do: "Do", draft: "Draft", ask: "Ask first" };
export const nextLevel = (l: Trust): Trust | null => (l === "ask" ? "draft" : l === "draft" ? "do" : null);

const STOP_WORDS = new Set(["vendor", "customer", "what", "have", "file", "signs", "from", "with", "that", "this", "request", "mentions", "anything", "process"]);

/** An Ask-first action tied to a hard stop (bank details, legal, fraud): it always asks, so it's locked. */
export function isLocked(pb: Playbook, t: Playbook["trust"][number]): boolean {
  if (t.level !== "ask") return false;
  if (/\b(bank|fraud|legal|lawyer|chargeback|security)\b/i.test(t.action)) return true;
  const words = new Set(
    pb.hardStops.flatMap((h) => h.when.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !STOP_WORDS.has(w)),
  );
  return (t.action.toLowerCase().match(/[a-z]{4,}/g) ?? []).some((w) => words.has(w));
}

export interface Suggestion {
  employeeId: string;
  employeeName: string;
  trustId: string;
  action: string;
  from: Trust;
  to: Trust;
  text: string;
  /** The action in a few words ("schedule payments"). */
  short: string;
}

/** Actions that have earned a move up a level and haven't been snoozed. */
export function suggestionsFor(e: Employee, pb: Playbook | null): Suggestion[] {
  if (!pb || !e.handedOffAt || !e.autonomy) return [];
  const out: Suggestion[] = [];
  for (const t of pb.trust) {
    const rec = e.autonomy[t.id];
    const to = nextLevel(t.level);
    if (!rec || !to || rec.snoozed || rec.streak < GOAL || isLocked(pb, t)) continue;
    const did = rec.phrase ?? `did “${t.action}” ${GOAL} times`;
    out.push({
      employeeId: e.id,
      employeeName: e.name,
      trustId: t.id,
      action: t.action,
      from: t.level,
      to,
      short: rec.short ?? t.action.charAt(0).toLowerCase() + t.action.slice(1),
      text:
        to === "do"
          ? `${e.name} ${did} in a row with no edits. Let it do this on its own?`
          : `${e.name} ${did} in a row with no edits. Let it prepare this as a draft instead of asking first?`,
    });
  }
  return out;
}
