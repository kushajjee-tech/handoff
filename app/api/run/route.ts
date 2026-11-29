import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/body";
import type { Case, Playbook, RunResult } from "@/lib/types";
import { CapReached, guardRun, runCase, SAMPLE_LIVE } from "@/lib/server/claude";
import { nearestRun, recordedRun, replayIfUnaffected, sampleCases, sampleId, sampleRunState, sleep } from "@/lib/server/replay";

export const maxDuration = 60;

const forceLive = (req: Request) =>
  process.env.NODE_ENV !== "production" && new URL(req.url).searchParams.get("live") === "1";

/** A taught answer never lifts a fraud/security stop; say so instead of silently ignoring it. */
const GUARD_NOTE = "I'll always stop on this — a person signs it off.";
function withGuard(pb: Playbook, caseId: string, raw: RunResult): RunResult {
  // Recordings go through the same hard-stop guard as live runs.
  const r = guardRun(pb, raw);
  return r.risk && pb.taught?.some((t) => t.caseId === caseId) ? { ...r, guardNote: GUARD_NOTE } : r;
}

/** POST { playbook, caseId, sample } (sample) or { playbook, case } (own process) → RunResult */
export async function POST(req: Request) {
  const parsed = await readJson<{ playbook: Playbook; caseId?: string; case?: Case; sample?: unknown }>(req);
  if ("error" in parsed) return parsed.error;
  const body = parsed.body;
  const { playbook } = body;
  const sample = sampleId(body.sample);
  const c = (sample && sampleCases(sample).find((x) => x.id === body.caseId)) || body.case;
  if (!playbook || !c) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  // Sample replay: a recorded real run of this exact playbook state, at its real speed.
  if (sample && !SAMPLE_LIVE && !forceLive(req)) {
    const state = sampleRunState(sample, playbook);
    // Exact recorded state, or an edited playbook whose edits don't touch this case's rules.
    const rec = (state && recordedRun(sample, state, c.id)) || replayIfUnaffected(sample, playbook, c.id);
    if (rec) {
      await sleep(Math.min(rec.ms, 6000)); // keep the sample snappy
      return NextResponse.json({ result: withGuard(playbook, c.id, rec.result), replay: true });
    }
  }

  try {
    const started = Date.now();
    // Dev only: `?effort=medium` to compare run quality against the default.
    const effort = process.env.NODE_ENV !== "production" ? new URL(req.url).searchParams.get("effort") : null;
    const result = await runCase(playbook, c, effort === "medium" ? "medium" : undefined);
    return NextResponse.json({ result: withGuard(playbook, c.id, result), ms: Date.now() - started });
  } catch (err) {
    console.error("[/api/run]", err);
    const rec = sample ? nearestRun(sample, playbook, c.id) : null;
    if (rec) return NextResponse.json({ result: withGuard(playbook, c.id, rec.result), replay: true });
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
