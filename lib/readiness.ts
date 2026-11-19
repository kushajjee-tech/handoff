import { chipLabel, type Playbook, type ReadinessKey } from "./types";

/**
 * Honest readiness (V2 §4). Deterministic, client side, never invented by the LLM.
 *
 * Label first, and it always agrees with the percentage (V3 fix 12):
 *   Not ready                   any open conflict, or below 50%
 *   Ready for a supervised run  50–89% with no conflicts (or 90%+ with something still missing)
 *   Ready to hand off           90% or more, with nothing missing
 *
 * Percentage: coverage (V1-style: an area with an open question about it doesn't count yet),
 * minus 15 per open conflict, 8 per open high-impact gap and 4 per soft rule. Floor 10.
 */

const WEIGHTS: Record<ReadinessKey, number> = {
  trigger: 5,
  path: 15,
  systems: 5,
  rules: 15,
  approvals: 10,
  hardStops: 15,
  trust: 10,
  goal: 10,
  owner: 5,
  deadlines: 10,
};

export const KEY_LABEL: Record<ReadinessKey, string> = {
  trigger: "trigger",
  path: "typical path",
  systems: "systems",
  rules: "rules",
  approvals: "approver",
  hardStops: "hard stops",
  trust: "trust levels",
  goal: "done check",
  owner: "owner",
  deadlines: "deadlines",
};

export type ReadinessLabel = "Not ready" | "Ready for a supervised run" | "Ready to hand off";

/** Every chip points somewhere (V3 fix 3): a question, a soft rule, or a section. */
export interface MissingChip {
  label: string;
  questionId?: string;
  ruleId?: string;
  section?: ReadinessKey;
  conflict?: boolean;
}

export function readiness(pb: Playbook): { score: number; label: ReadinessLabel; missing: MissingChip[] } {
  const open = pb.questions.filter((q) => !q.answered);
  const openFor = (k: ReadinessKey) => open.filter((q) => q.covers === k).length;
  const conflicts = open.filter((q) => q.kind === "conflict");
  const softRules = pb.rules.filter((r) => !r.firm);

  const filled: Record<ReadinessKey, number> = {
    trigger: pb.job.trigger.trim() ? 1 : 0,
    path: pb.path.length >= 3 ? 1 : 0,
    systems: pb.systems.length >= 1 ? 1 : 0,
    rules: pb.rules.length >= 1 && openFor("rules") === 0 ? 1 : 0,
    approvals: pb.people.some((p) => p.kind === "approver") && openFor("approvals") === 0 ? 1 : 0,
    hardStops: (() => {
      const denom = pb.hardStops.length + openFor("hardStops");
      return denom === 0 ? 1 : pb.hardStops.length / denom;
    })(),
    // Trust levels I inferred count once someone has looked at them (a chip clicked, an answer).
    trust:
      pb.trust.length === 0 || openFor("trust") > 0
        ? 0
        : pb.trust.filter((t) => t.source !== "inferred").length / pb.trust.length,
    goal: pb.goal.doneWhen.trim() && openFor("goal") === 0 ? 1 : 0,
    owner: pb.owner?.name.trim() ? 1 : 0,
    deadlines: openFor("deadlines") === 0 ? 1 : 0,
  };

  const coverage = (Object.keys(WEIGHTS) as ReadinessKey[]).reduce((sum, k) => sum + WEIGHTS[k] * filled[k], 0);
  const highGaps = open.filter((q) => q.kind === "gap" && q.impact === "high").length;
  const score = Math.max(
    10,
    Math.min(100, Math.round(coverage - 15 * conflicts.length - 8 * highGaps - 4 * softRules.length)),
  );


  // Chips: conflicts first, then the other open questions (high impact first), then soft rules
  // nobody has a question about, then any empty area.
  const order = (q: Playbook["questions"][number]) => (q.kind === "conflict" ? 0 : q.impact === "high" ? 1 : 2);
  const missing: MissingChip[] = [...open]
    .sort((a, b) => order(a) - order(b))
    .map((q) => ({ label: q.short ? chipLabel(q.short, q.question) : KEY_LABEL[q.covers], questionId: q.id, conflict: q.kind === "conflict" }));
  // Soft rules nobody has a question about: one chip each, pointing at the rule.
  for (const r of softRules) {
    if (open.length === 0) missing.push({ label: `unsure: ${shorten(r.when)}`, ruleId: r.id });
  }
  for (const k of Object.keys(WEIGHTS) as ReadinessKey[]) {
    if (filled[k] < 1 && openFor(k) === 0 && k !== "trust") missing.push({ label: KEY_LABEL[k], section: k });
  }

  const label: ReadinessLabel =
    conflicts.length > 0 || score < 50
      ? "Not ready"
      : score >= 90 && missing.length === 0
        ? "Ready to hand off"
        : "Ready for a supervised run";
  return { score, label, missing };
}

function shorten(text: string) {
  const words = text.replace(/[.]$/, "").split(/\s+/);
  return words.length <= 5 ? words.join(" ").toLowerCase() : `${words.slice(0, 5).join(" ").toLowerCase()}…`;
}

/** One source for "how many questions / conflicts are open": cards, notifications, the gate and the panel all read this. */
export function questionCounts(pb: Playbook) {
  const open = pb.questions.filter((q) => !q.answered);
  return { open: open.length, conflicts: open.filter((q) => q.kind === "conflict").length };
}

/** What is left to do, in plain words from the same counts: "1 conflict · 4 open questions". Zeros are hidden. */
export function leftLabel(pb: Playbook): string {
  const { open, conflicts } = questionCounts(pb);
  const gaps = open - conflicts;
  return [
    conflicts ? `${conflicts} ${conflicts === 1 ? "conflict" : "conflicts"}` : "",
    gaps ? `${gaps} open ${gaps === 1 ? "question" : "questions"}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Plain-language status for a playbook that hasn't been handed off. The percentage is never shown. */
export function statusWord(label: string): "Not ready" | "Ready for a supervised start" {
  return label === "Not ready" ? "Not ready" : "Ready for a supervised start";
}
