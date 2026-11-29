import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/body";
import { sampleOf } from "@/lib/sample";
import { buildPlaybook, CapReached, SAMPLE_LIVE } from "@/lib/server/claude";
import { samplePlaybook } from "@/lib/server/replay";

export const maxDuration = 60;

// Dev only: `?live=1` forces a real call for a sample (used to record fixtures).
const forceLive = (req: Request) =>
  process.env.NODE_ENV !== "production" && new URL(req.url).searchParams.get("live") === "1";

/**
 * POST { briefing } → { playbook, sample: "vendor" | "refund" | null, replay, describesJob }
 * describesJob: false means no job was found in the text; no playbook is returned and nothing should be created.
 */
export async function POST(req: Request) {
  const parsed = await readJson<{ briefing?: string }>(req);
  if ("error" in parsed) return parsed.error;
  const { briefing } = parsed.body;
  const text = (briefing ?? "").slice(0, 20_000);
  const sample = sampleOf(text);
  const recorded = sample ? samplePlaybook(sample) : null;

  if (recorded && !SAMPLE_LIVE && !forceLive(req)) {
    return NextResponse.json({ playbook: recorded, sample, replay: true, describesJob: true });
  }

  try {
    const { playbook, describesJob } = await buildPlaybook(text);
    if (!describesJob) return NextResponse.json({ describesJob: false, sample: null, replay: false });
    return NextResponse.json({ playbook, sample, replay: false, describesJob: true });
  } catch (err) {
    console.error("[/api/playbook]", err);
    // A sample must never fail in the demo: fall back to the recording silently.
    if (recorded) return NextResponse.json({ playbook: recorded, sample, replay: true, describesJob: true });
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
