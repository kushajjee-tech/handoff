import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/body";
import { applyPatch, guessedAnswers, markTaught } from "@/lib/patch";
import type { Answer, Case, Playbook, RunResult } from "@/lib/types";
import { answerPatch, CapReached, SAMPLE_LIVE, teachPatch } from "@/lib/server/claude";
import type { SampleId } from "@/lib/sample";
import { canReplay, canReplayTeach, replayAnswers, replayTeach, sampleCases, sampleId, sleep } from "@/lib/server/replay";

export const maxDuration = 60;

const forceLive = (req: Request) =>
  process.env.NODE_ENV !== "production" && new URL(req.url).searchParams.get("live") === "1";

interface Teach {
  caseId: string;
  case?: Case; // own process (the sample's cases live on the server)
  result: RunResult;
  answer: string;
  /** Other cases still waiting on me; the model says which ones the new rule resolves. */
  openCases?: { caseId: string; question: string }[];
  /** "keep": a learned rule from "What I learned" (recorded separately from a Teach on the same case). */
  kind?: "teach" | "keep";
}

/**
 * POST { playbook, answers, sample }                → answers to the gap questions (source "answered")
 * POST { playbook, teach: {…}, sample }             → an answer given during the dry run (source "taught")
 * Both → { playbook, changedIds, resolvesCaseIds?, refused?, patch? }
 */
export async function POST(req: Request) {
  const parsed = await readJson<{ playbook: Playbook; answers?: Answer[]; teach?: Teach; sample?: unknown }>(req);
  if ("error" in parsed) return parsed.error;
  const body = parsed.body;
  const { playbook } = body;
  const sample = sampleId(body.sample);
  if (!playbook) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const live = !sample || SAMPLE_LIVE || forceLive(req);
  if (body.teach) return teach(playbook, body.teach, sample, live);

  const answers = body.answers ?? [];
  if (answers.length === 0) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  // Sample replay: suggested answers play back the recorded run with its real timing.
  if (sample && !live && canReplay(sample, answers)) {
    const { ms, ...result } = replayAnswers(sample, playbook, answers);
    await sleep(Math.min(ms, 3500));
    return NextResponse.json({ ...result, replay: true });
  }

  const withQuestions = answers.map((a) => ({
    ...a,
    question: playbook.questions.find((q) => q.id === a.questionId)?.question ?? "",
  }));

  try {
    const started = Date.now();
    const patch = await answerPatch(playbook, withQuestions, "answered");
    const result = applyPatch(playbook, patch, answers, "answered", guessedAnswers(playbook, answers));
    return NextResponse.json({ ...result, patch, ms: Date.now() - started });
  } catch (err) {
    console.error("[/api/playbook/apply]", err);
    if (sample && canReplay(sample, answers)) {
      return NextResponse.json({ ...replayAnswers(sample, playbook, answers), replay: true });
    }
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}

async function teach(playbook: Playbook, t: Teach, sample: SampleId | null, live: boolean) {
  const answer = (t.answer ?? "").trim();
  const c = (sample && sampleCases(sample).find((x) => x.id === t.caseId)) || t.case;
  if (!c || !t.result || !answer) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  if (sample && !live && canReplayTeach(sample, playbook, teachKey(c.id, t.kind), answer)) {
    const { ms, ...out } = replayTeach(sample, playbook, teachKey(c.id, t.kind), answer, c.id);
    await sleep(Math.min(ms, 3500));
    return NextResponse.json({ ...withKeptRule(out, t), replay: true });
  }

  try {
    const started = Date.now();
    const openCases = (t.openCases ?? []).filter((o) => o.caseId !== c.id);
    const patch = await teachPatch(playbook, c, t.result, answer, openCases);
    const applied = applyPatch(playbook, patch, [], "taught");
    const { playbook: next } = markTaught(applied.playbook, c.id, answer);
    const kept = withKeptRule({ playbook: next, changedIds: applied.changedIds }, t);
    return NextResponse.json({
      playbook: kept.playbook,
      changedIds: kept.changedIds,
      resolvesCaseIds: patch.refused ? [] : (patch.resolvesCaseIds ?? []),
      refused: !!patch.refused,
      patch,
      ms: Date.now() - started,
    });
  } catch (err) {
    console.error("[/api/playbook/apply teach]", err);
    if (sample && canReplayTeach(sample, playbook, teachKey(c.id, t.kind), answer)) {
      const { ms: _ms, ...out } = replayTeach(sample, playbook, teachKey(c.id, t.kind), answer, c.id);
      return NextResponse.json({ ...out, replay: true });
    }
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}

/** Recordings key a Keep separately from a Teach on the same case. */
const teachKey = (caseId: string, kind?: string) => (kind === "keep" ? `keep:${caseId}` : caseId);

/**
 * Keep always grows the playbook (V3 fix 5): the learned rule goes in as its own "taught" rule,
 * even when the model also refined an existing one.
 */
function withKeptRule<T extends { playbook: Playbook; changedIds: string[] }>(out: T, t: Teach): T {
  if (t.kind !== "keep" || !t.result.learned) return out;
  const { when, then } = t.result.learned;
  if (out.playbook.rules.some((r) => r.when.trim() === when.trim() && r.then.trim() === then.trim())) return out;
  let n = out.playbook.rules.length + 1;
  while (out.playbook.rules.some((r) => r.id === `r${n}`)) n++;
  const rule = { id: `r${n}`, when, then, source: "taught" as const, firm: true };
  return { ...out, playbook: { ...out.playbook, rules: [...out.playbook.rules, rule] }, changedIds: [...out.changedIds, rule.id] };
}
