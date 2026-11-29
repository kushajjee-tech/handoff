import { NextResponse } from "next/server";
import { readJson } from "@/lib/server/body";
import type { Playbook } from "@/lib/types";
import { CapReached, generateCases } from "@/lib/server/claude";

export const maxDuration = 60;

/** POST { playbook } → { cases }: 6 test cases for the user's own process (the sample uses fixtures). */
export async function POST(req: Request) {
  const parsed = await readJson<{ playbook: Playbook }>(req);
  if ("error" in parsed) return parsed.error;
  const { playbook } = parsed.body;
  if (!playbook) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  try {
    const started = Date.now();
    const cases = await generateCases(playbook);
    return NextResponse.json({ cases, ms: Date.now() - started });
  } catch (err) {
    console.error("[/api/cases]", err);
    if (err instanceof CapReached) return NextResponse.json({ error: "cap" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
