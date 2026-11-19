import type { Answer, Playbook, PlaybookPatch, Rule, Source } from "./types";

/** Same item apart from its source tag (and step placement hints)? */
function sameContent(a: object, b: object) {
  const strip = (o: object) => {
    const { source: _s, insertAfter: _i, ...rest } = o as Record<string, unknown>;
    return JSON.stringify(Object.keys(rest).sort().map((k) => [k, rest[k] ?? null]));
  };
  return strip(a) === strip(b);
}

/** The owner (who I ask when stuck) defaults to the playbook's owner — never a specialist. */
export function withOwnerDefault(pb: Playbook): Playbook {
  const fixed = pruneStopIf(pb);
  if (fixed.owner?.name.trim() || !fixed.job.owner.trim()) return fixed;
  return { ...fixed, owner: { name: fixed.job.owner, source: "inferred" } };
}

const words = (t: string) => new Set(t.toLowerCase().match(/[a-z]{4,}/g) ?? []);

/**
 * "stop if" belongs only on checks that can trigger a real hard stop (V3 fix 8). A step keeps its
 * stopIf only when it shares a key word with one of the playbook's hard stops (e.g. "bank", "legal").
 */
export function pruneStopIf(pb: Playbook): Playbook {
  if (!pb.path?.some((s) => s.stopIf)) return pb;
  const stopWords = new Set(pb.hardStops.flatMap((h) => [...words(h.when)]));
  const generic = new Set(["details", "differ", "from", "what", "have", "file", "records", "customer", "mentions", "vendor"]);
  const keep = (s: Playbook["path"][number]) =>
    [...words(`${s.title} ${s.stopIf}`)].some((w) => stopWords.has(w) && !generic.has(w));
  return { ...pb, path: pb.path.map((s) => (s.stopIf && !keep(s) ? { ...s, stopIf: undefined } : s)) };
}

/** Something the user stated stays "stated" even when an answer refines it. */
const keepStated = (prev: Source, next: Source): Source => (prev === "stated" ? "stated" : next);

/**
 * Merge a patch into a playbook. Used by the server (live answers) and replay.
 * Patched items are stamped with `source` ("answered" or "taught", but stated stays stated), and
 * the changed ids come from the patch itself, so the highlight never depends on the model listing them.
 *
 * Answering settles a rule (V3 fix 2): any rule an answer returns becomes firm, whether the answer
 * was my suggestion or your edit. (`guessed` is kept for callers but no longer softens anything.)
 */
export function applyPatch(
  input: Playbook,
  patch: PlaybookPatch,
  answers: Answer[],
  source: Extract<Source, "answered" | "taught">,
  guessed: Set<string> = new Set(),
): { playbook: Playbook; changedIds: string[] } {
  const pb: Playbook = structuredClone(input);
  const changed = new Set<string>();
  // An answer that would weaken a hard stop changes nothing in the playbook.
  if (patch.refused) {
    patch = { path: [], rules: [], hardStops: [], people: [], trust: [], deadlines: [], goal: null, newQuestions: [] };
  }

  // Path: replace in place, or insert after `insertAfter` (default: before the last step).
  for (const { insertAfter, ...s } of patch.path) {
    const i = pb.path.findIndex((x) => x.id === s.id);
    if (i >= 0 && sameContent(pb.path[i], s)) continue; // returned unchanged: keep its source
    if (i >= 0) pb.path[i] = { ...s, source: keepStated(pb.path[i].source, source) };
    else {
      const after = insertAfter ? pb.path.findIndex((x) => x.id === insertAfter) : -1;
      const at = after >= 0 ? after + 1 : Math.max(pb.path.length - 1, 0);
      pb.path.splice(at, 0, { ...s, source });
    }
    changed.add(s.id);
  }

  const upsert = <T extends { id: string; source: Source }>(list: T[], items: T[], fix?: (x: T) => T) => {
    for (const raw of items) {
      const item = fix ? fix(raw) : raw;
      const i = list.findIndex((x) => x.id === item.id);
      if (i >= 0 && sameContent(list[i], item)) continue;
      if (i >= 0) list[i] = { ...item, source: keepStated(list[i].source, source) };
      else list.push({ ...item, source });
      changed.add(item.id);
    }
  };
  void guessed;
  upsert(pb.rules, patch.rules, (raw) => {
    const { fromQuestionId: _from, ...r } = raw as Rule & { fromQuestionId?: string };
    return answers.length > 0 ? { ...r, firm: true } : r;
  });
  upsert(pb.hardStops, patch.hardStops);
  upsert(pb.people, patch.people);
  upsert(pb.trust, patch.trust);
  upsert(pb.deadlines, patch.deadlines);

  if (patch.goal && (patch.goal.text !== pb.goal.text || patch.goal.doneWhen !== pb.goal.doneWhen)) {
    pb.goal = { ...patch.goal, source: keepStated(pb.goal.source, source) };
    changed.add("goal");
  }

  for (const a of answers) {
    const q = pb.questions.find((x) => x.id === a.questionId);
    if (q) q.answered = a.text.trim();
  }
  const taken = new Set(pb.questions.map((q) => q.id));
  for (const q of patch.newQuestions) {
    let id = q.id;
    for (let n = pb.questions.length + 1; taken.has(id); n++) id = `q${n}`;
    taken.add(id);
    pb.questions.push({ ...q, id });
  }

  return { playbook: pb, changedIds: [...changed] };
}

/** Record that the user taught me on a dry-run case (drives replay and the hard-stop note). */
export function markTaught(input: Playbook, caseId: string, answer: string): { playbook: Playbook } {
  const pb: Playbook = structuredClone(input);
  pb.taught = [...(pb.taught ?? []).filter((t) => t.caseId !== caseId), { caseId, answer: answer.trim() }];
  return { playbook: pb };
}

/** Answers that are my own guess, accepted unchanged (flagged suggestion, same text). */
export function guessedAnswers(pb: Playbook, answers: Answer[]) {
  return new Set(
    answers
      .filter((a) => {
        const q = pb.questions.find((x) => x.id === a.questionId);
        return !!q?.isGuess && q.suggestedAnswer.trim() === a.text.trim();
      })
      .map((a) => a.questionId),
  );
}
