import { NextResponse } from "next/server";

/** Largest request body the API routes accept. A real playbook is tens of KB; this stops a client padding prompts. */
export const MAX_BODY_BYTES = 400_000;

/** Read a JSON body, or return a 413/400 response. */
export async function readJson<T>(req: Request): Promise<{ body: T } | { error: NextResponse }> {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return { error: NextResponse.json({ error: "too_large" }, { status: 413 }) };
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return { error: NextResponse.json({ error: "too_large" }, { status: 413 }) };
  try {
    return { body: JSON.parse(text) as T };
  } catch {
    return { error: NextResponse.json({ error: "bad_request" }, { status: 400 }) };
  }
}
