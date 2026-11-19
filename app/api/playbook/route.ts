import { NextResponse } from "next/server";
import { sampleOf } from "@/lib/sample";
import { buildPlaybook, CapReached, SAMPLE_LIVE } from "@/lib/server/claude";
import { samplePlaybook } from "@/lib/server/replay";

export const maxDuration = 60;

// Dev only: `?live=1` forces a real call for a sample (used to record fixtures).
const forceLive = (req: Request) =>
  process.env.NODE_ENV !== "production" && new URL(req.url).searchParams.get("live") === "1";

/** POST { briefing } → { playbook, sample: "vendor" | "refund" | null, replay } */
export async function POST(req: Request) {
  const { briefing } = (await req.json()) as { briefing?: string };
  const text = (briefing ?? "").slice(0, 20_000);
  const sample = sampleOf(text);
  const recorded = sample ? samplePlaybook(sample) : null;

  if (recorded && !SAMPLE_LIVE && !forceLive(req)) {
    return NextResponse.json({ playbook: recorded, sample, replay: true });
  }

  try {
    const playbook = await buildPlaybook(text);
    return NextResponse.json({ playbook, sample, replay: false });
  } catch (err) {
    console.error("[/api/playbook]", err);
    // A sample must never fail in the demo: fall back to the recording silently.
    if (recorded) return NextResponse.json({ playbook: recorded, sample, replay: true });
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
