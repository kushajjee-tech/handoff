import type { Answer, Case, Playbook, PlaybookPatch, RunResult } from "@/lib/types";
import type { SampleId } from "@/lib/sample";
import { applyPatch, guessedAnswers, markTaught, withOwnerDefault } from "@/lib/patch";
import vendorPlaybook from "@/fixtures/vendor-playbook.json";
import vendorAnswers from "@/fixtures/vendor-answers.json";
import vendorCases from "@/fixtures/vendor-cases.json";
import vendorRuns from "@/fixtures/vendor-runs.json";
import vendorTeach from "@/fixtures/vendor-teach.json";
import refundPlaybook from "@/fixtures/refund-playbook.json";
import refundAnswers from "@/fixtures/refund-answers.json";
import refundCases from "@/fixtures/refund-cases.json";
import refundRuns from "@/fixtures/refund-runs.json";
import refundTeach from "@/fixtures/refund-teach.json";

/* Recorded real runs of the two samples (see scripts/record-sample.mjs). */

type Recorded = { answer: string; patch: PlaybookPatch; ms: number };
interface SampleData {
  playbook: Playbook | null;
  answers: Record<string, Recorded>;
  cases: Case[];
  runs: Record<string, Record<string, { result: RunResult; ms: number }>>;
  teach: Record<string, Recorded>;
}

// The same cleanup a live build gets (owner default, stop chips only on real hard stops).
const asPlaybook = (x: unknown) => ((x as Playbook)?.job ? withOwnerDefault(x as Playbook) : null);

const DATA: Record<SampleId, SampleData> = {
  vendor: {
    playbook: asPlaybook(vendorPlaybook),
    answers: vendorAnswers as unknown as Record<string, Recorded>,
    cases: vendorCases as unknown as Case[],
    runs: vendorRuns as unknown as SampleData["runs"],
    teach: vendorTeach as unknown as Record<string, Recorded>,
  },
  refund: {
    playbook: asPlaybook(refundPlaybook),
    answers: refundAnswers as unknown as Record<string, Recorded>,
    cases: refundCases as unknown as Case[],
    runs: refundRuns as unknown as SampleData["runs"],
    teach: refundTeach as unknown as Record<string, Recorded>,
  },
};

export const samplePlaybook = (id: SampleId) => DATA[id].playbook;
export const sampleCases = (id: SampleId) => DATA[id].cases;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const same = (a?: string, b?: string) => !!a && !!b && a.trim() === b.trim();

/** Accepts the sample id, or `true` from older clients (the vendor sample). */
export function sampleId(x: unknown): SampleId | null {
  if (x === true) return "vendor";
  return x === "vendor" || x === "refund" ? x : null;
}

/* ---------- Answers to the gap questions ---------- */

/** Can every answer be replayed from the recording (i.e. the suggested answer was used)? */
export function canReplay(id: SampleId, answers: Answer[]) {
  return answers.every((a) => same(DATA[id].answers[a.questionId]?.answer, a.text));
}

/** Replay recorded patches one by one. Ids a recording added fresh are renumbered if taken. */
export function replayAnswers(id: SampleId, playbook: Playbook, answers: Answer[]) {
  const base = DATA[id].playbook ?? playbook;
  // Accept all on a fresh playbook: replay the one recorded call that carried every answer.
  const all = DATA[id].answers.__all;
  const everyQuestion =
    all &&
    !playbook.questions.some((q) => q.answered) &&
    playbook.questions.length === answers.length &&
    playbook.questions.every((q) => answers.some((a) => a.questionId === q.id && same(a.text, q.suggestedAnswer)));
  if (everyQuestion) {
    const { playbook: next, changedIds } = applyPatch(playbook, all.patch, answers, "answered", guessedAnswers(playbook, answers));
    return { playbook: next, changedIds, ms: all.ms };
  }
  let pb = playbook;
  const changed = new Set<string>();
  let ms = 0;
  for (const a of answers) {
    const rec = DATA[id].answers[a.questionId];
    if (!rec) continue;
    const guessed = guessedAnswers(pb, [a]);
    const { playbook: next, changedIds } = applyPatch(pb, rebaseNewIds(base, pb, rec.patch), [a], "answered", guessed);
    pb = next;
    changedIds.forEach((x) => changed.add(x));
    ms = Math.max(ms, rec.ms);
  }
  return { playbook: pb, changedIds: [...changed], ms };
}

/** The sample after accepting every suggestion: the base the teach recordings were made on. */
function allAnswered(id: SampleId) {
  const pb = DATA[id].playbook;
  if (!pb) return null;
  return replayAnswers(id, pb, pb.questions.map((q) => ({ questionId: q.id, text: q.suggestedAnswer }))).playbook;
}

function rebaseNewIds(base: Playbook, pb: Playbook, patch: PlaybookPatch): PlaybookPatch {
  const fix = <T extends { id: string }>(baseList: T[], current: T[], items: T[]): T[] => {
    const used = new Set(current.map((x) => x.id));
    return items.map((item) => {
      if (baseList.some((x) => x.id === item.id) || !used.has(item.id)) {
        used.add(item.id);
        return item;
      }
      const prefix = item.id.replace(/\d+$/, "");
      let n = current.length + 1;
      while (used.has(`${prefix}${n}`)) n++;
      used.add(`${prefix}${n}`);
      return { ...item, id: `${prefix}${n}` };
    });
  };
  return {
    ...patch,
    path: fix(base.path, pb.path, patch.path),
    rules: fix(base.rules, pb.rules, patch.rules),
    hardStops: fix(base.hardStops, pb.hardStops, patch.hardStops),
    people: fix(base.people, pb.people, patch.people),
    trust: fix(base.trust, pb.trust, patch.trust),
    deadlines: fix(base.deadlines, pb.deadlines, patch.deadlines),
  };
}

/* ---------- Teaching from a dry-run case ---------- */

/** Replayable when the playbook is the "all answers accepted" sample and the suggestion is taught. */
export function canReplayTeach(id: SampleId, pb: Playbook, key: string, answer: string) {
  return sampleRunState(id, pb)?.startsWith("all") === true && same(DATA[id].teach[key]?.answer, answer);
}

/** key = the case id for a Teach, "keep:<case id>" for a Keep. */
export function replayTeach(id: SampleId, pb: Playbook, key: string, answer: string, caseId = key) {
  const rec = DATA[id].teach[key];
  const base = allAnswered(id) ?? pb;
  const { playbook, changedIds } = applyPatch(pb, rebaseNewIds(base, pb, rec.patch), [], "taught");
  return {
    ...markTaught(playbook, caseId, answer),
    changedIds,
    resolvesCaseIds: rec.patch.resolvesCaseIds ?? [],
    ms: rec.ms,
  };
}

/* ---------- Dry run ---------- */

/**
 * Which recorded playbook state this is: "none" (no answers), "all" (every suggestion accepted),
 * then "+c2", "+c6"… for each dry-run case taught with its suggested answer. Anything else runs live.
 */
export function sampleRunState(id: SampleId, pb: Playbook): string | null {
  const recorded = DATA[id].playbook;
  if (!recorded) return null;
  const answered = pb.questions.filter((q) => q.answered);
  let base: string;
  if (answered.length === 0) base = "none";
  else {
    const all =
      answered.length === recorded.questions.length &&
      recorded.questions.every((sq) => same(pb.questions.find((x) => x.id === sq.id)?.answered, sq.suggestedAnswer));
    if (!all) return null;
    base = "all";
  }
  const taught = pb.taught ?? [];
  if (taught.length === 0) return base;
  const rec = (t: { caseId: string; answer: string }) => DATA[id].teach[t.caseId] ?? DATA[id].teach[`keep:${t.caseId}`];
  if (base !== "all" || !taught.every((t) => same(rec(t)?.answer, t.answer) || same(DATA[id].teach[`keep:${t.caseId}`]?.answer, t.answer)))
    return null;
  return [base, ...taught.map((t) => t.caseId).sort()].join("+");
}

export function recordedRun(id: SampleId, state: string, caseId: string) {
  return DATA[id].runs[state]?.[caseId] ?? null;
}

/** Closest recording, used when a live sample run fails. */
export function nearestRun(id: SampleId, pb: Playbook, caseId: string) {
  const exact = sampleRunState(id, pb);
  if (exact && recordedRun(id, exact, caseId)) return recordedRun(id, exact, caseId);
  const base = pb.questions.some((q) => q.answered) ? "all" : "none";
  const taught = (pb.taught ?? []).map((t) => t.caseId).sort();
  return (
    recordedRun(id, [base, ...taught].join("+"), caseId) ??
    recordedRun(id, base, caseId) ??
    recordedRun(id, "none", caseId)
  );
}

/* ---------- Edited playbooks: run only the cases an edit touches (V3 fix 1) ---------- */

/**
 * When your answers or rules differ from the recording, a recorded result is still valid if none
 * of the rules it relied on changed. Trust-level changes don't count: the client re-applies them.
 * Returns the recording to replay, or null when the case must run live.
 */
export function replayIfUnaffected(id: SampleId, pb: Playbook, caseId: string) {
  const recorded = DATA[id].playbook;
  if (!recorded) return null;
  const answered = pb.questions.some((q) => q.answered);
  const state = answered ? "all" : "none";
  const base = answered ? allAnswered(id) : recorded;
  const rec = recordedRun(id, state, caseId);
  if (!base || !rec) return null;

  const key = (r: Playbook["rules"][number]) => `${r.when}|${r.then}|${r.firm}`;
  const before = new Map(base.rules.map((r) => [r.id, key(r)]));
  const changed = new Set(pb.rules.filter((r) => before.get(r.id) !== key(r)).map((r) => r.id));
  for (const r of base.rules) if (!pb.rules.some((x) => x.id === r.id)) changed.add(r.id);
  if (changed.size === 0) return rec;
  // A brand-new rule could apply anywhere: run live. Otherwise only cases that used a changed rule.
  if ([...changed].some((rid) => !before.has(rid))) return null;
  const used = rec.result.ruleIds ?? [];
  return used.some((rid) => changed.has(rid)) ? null : rec;
}
