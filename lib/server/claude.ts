import Anthropic from "@anthropic-ai/sdk";
import { headers } from "next/headers";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Answer, Case, Playbook, PlaybookPatch, RunResult, Source } from "@/lib/types";
import { BuildPathOut, BuildRulesOut, CasesOut, PatchOut, QuestionsOut, RunOut } from "./schemas";
import { withOwnerDefault } from "@/lib/patch";
import { APPLY_SYSTEM, BUILD_PATH_SYSTEM, BUILD_QUESTIONS_SYSTEM, BUILD_RULES_SYSTEM, CASES_SYSTEM, RUN_SYSTEM } from "./prompts";

const MODEL_BUILD = process.env.MODEL_BUILD || "claude-haiku-5-5";
const MODEL_RUN = process.env.MODEL_RUN || "claude-haiku-5-5";
const RUN_EFFORT = (process.env.RUN_EFFORT as "low" | "medium") || "medium";
const TIMEOUT_MS = 25_000;

// No silent retries: the 25 s budget is the whole call. The sample falls back to its recording;
// the user's own notes get a "Try again".
const client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 0 });

/* ---------- Daily cap: never let a public link drain the credits ---------- */

const DAILY_CAP = Number(process.env.DAILY_CALL_CAP || 150);
let capDay = "";
let capCount = 0;

export class CapReached extends Error {}

/* Per-IP limit: one visitor can't spend the whole day's cap. Same shape as the daily cap: in memory, per server instance. */
const IP_LIMIT = Number(process.env.IP_CALL_LIMIT || 40);
const IP_WINDOW_MS = 10 * 60_000;
const ipHits = new Map<string, number[]>();

async function clientIp() {
  try {
    const h = await headers();
    return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  } catch {
    return "unknown"; // outside a request (recording scripts)
  }
}

async function countCall() {
  const ip = await clientIp();
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW_MS);
  if (recent.length >= IP_LIMIT) throw new CapReached("Per-IP rate limit reached");
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) {
    capDay = today;
    capCount = 0;
  }
  if (capCount >= DAILY_CAP) throw new CapReached("Daily call cap reached");
  capCount++;
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 5000) for (const [k, v] of ipHits) if (v.every((t) => now - t >= IP_WINDOW_MS)) ipHits.delete(k);
}

/** True when the sample should hit the API instead of replaying the recorded run. */
export const SAMPLE_LIVE = process.env.SAMPLE_LIVE === "true";

/* ---------- Calls ---------- */

async function parse<T>(
  system: string,
  user: string,
  format: ReturnType<typeof zodOutputFormat<any>>,
  effort: "low" | "medium",
  maxTokens: number,
  model = MODEL_BUILD,
): Promise<T> {
  await countCall();
  // One retry when the connection drops (not on a timeout: the 25 s budget stays the whole call).
  const call = () => client.messages.parse({
    model,
    max_tokens: maxTokens, // capped per call: a runaway answer can't stall the demo
    system,
    messages: [{ role: "user", content: user }],
    output_config: { format, effort },
  });
  const res = await call().catch((err) => {
    if (err instanceof Anthropic.APIConnectionError && !(err instanceof Anthropic.APIConnectionTimeoutError)) return call();
    throw err;
  });
  if (process.env.NODE_ENV !== "production") {
    console.log(`[claude] ${model} effort=${effort} in=${res.usage.input_tokens} out=${res.usage.output_tokens}`);
  }
  if (res.stop_reason === "refusal") throw new Error("Model declined the request");
  if (!res.parsed_output) throw new Error(`No parsed output (stop_reason: ${res.stop_reason})`);
  return res.parsed_output as T;
}

/**
 * Three parallel calls, merged: (1) goal, voices, path and deadlines, (2) rules, hard stops, people and
 * trust, (3) questions. Each is a third of the output (so a third of the wait) and a small schema.
 */
/**
 * `describesJob` is false when the model says the text holds no job, and also whenever the assembled playbook has no
 * path steps: nothing can be practised without steps, so that is never treated as an employee.
 */
export async function buildPlaybook(briefing: string): Promise<{ playbook: Playbook; describesJob: boolean }> {
  const user = `<briefing>\n${briefing}\n</briefing>`;
  // max_tokens includes thinking, so leave headroom; one retry if an answer comes back cut off.
  const once = <T>(fn: () => Promise<T>) => fn().catch((err) => (err instanceof CapReached ? Promise.reject(err) : fn()));
  const [a, b, q] = await Promise.all([
    once(() => parse<BuildPathOut>(BUILD_PATH_SYSTEM, user, zodOutputFormat(BuildPathOut), "low", 6000)),
    once(() => parse<BuildRulesOut>(BUILD_RULES_SYSTEM, user, zodOutputFormat(BuildRulesOut), "low", 6000)),
    once(() => parse<QuestionsOut>(BUILD_QUESTIONS_SYSTEM, user, zodOutputFormat(QuestionsOut), "low", 5000)),
  ]);
  const playbook = withOwnerDefault(assemble(a, b, q));
  return { playbook, describesJob: a.describesJob && playbook.path.length > 0 };
}

export async function answerPatch(
  playbook: Playbook,
  answers: (Answer & { question: string })[],
  source: Extract<Source, "answered" | "taught">,
  openCases: { caseId: string; question: string }[] = [],
): Promise<PlaybookPatch> {
  // Keep the prompt short: the playbook without its questions (names, not ids), plus the answers.
  const body = forModel(playbook);
  const openOthers = playbook.questions
    .filter((q) => !q.answered && !answers.some((a) => a.questionId === q.id))
    .map((q) => q.question);
  const user = [
    `<playbook>\n${JSON.stringify(body)}\n</playbook>`,
    `<answers source="${source}">\n${answers.map((a) => `[${a.questionId}] Q: ${a.question}\nA: ${a.text}`).join("\n\n")}\n</answers>`,
    `<still_open>\n${openOthers.join("\n") || "(none)"}\n</still_open>`,
    ...(openCases.length
      ? [`<open_cases>\n${openCases.map((c) => `${c.caseId}: ${c.question}`).join("\n")}\n</open_cases>`]
      : []),
  ].join("\n\n");
  // Medium effort: applying a conflict answer correctly (both sides rewritten) needs the extra thought.
  const out = await parse<PatchOut>(APPLY_SYSTEM, user, zodOutputFormat(PatchOut), "medium", 6000);
  const patch = cleanPatch(out, playbook);
  const known = new Set(openCases.map((c) => c.caseId));
  patch.resolvesCaseIds = out.resolvesCaseIds.filter((id) => known.has(id));
  return patch;
}

export const TODAY = "2026-11-18";

/** The demo's "now": the dry run happens on 2026-11-18 at 10:00. */
export const NOW = "2026-11-18 10:00 (Wednesday)";

export async function runCase(playbook: Playbook, c: Case, effort = RUN_EFFORT): Promise<RunResult> {
  const body = forModel(playbook);
  const user = [
    `<playbook>\n${JSON.stringify(body)}\n</playbook>`,
    `<case id="${c.id}"${c.received ? ` received="${c.received}"` : ""}>\n${JSON.stringify(c.documents, null, 1)}\n</case>`,
    `Now: ${NOW}.`,
  ].join("\n\n");
  const out = await parse<RunOut>(RUN_SYSTEM, user, zodOutputFormat(RunOut), effort, 6000, MODEL_RUN);
  const opt = (v: string) => (v.trim() ? v.trim() : undefined);
  const learnedOk = opt(out.learnedWhen) && opt(out.learnedThen) && !ASK_ONLY.test(out.learnedThen);
  return guardRun(playbook, {
    caseId: c.id,
    status: out.status,
    risk: out.risk,
    summary: out.summary,
    outcome: out.status === "done" ? opt(out.outcome) : undefined,
    waitingOn: out.status === "waiting" ? opt(clean(out.waitingOn)) : undefined,
    draft: out.status === "draft" && out.draft.body.trim() ? out.draft : undefined,
    deadline: opt(out.deadlineDue) ? { what: out.deadlineWhat.trim() || "Reply", due: out.deadlineDue.trim() } : undefined,
    log: out.log.map((l) => ({ ...l, stepId: opt(l.stepId) })),
    verification: opt(out.verification),
    escalation: out.escalation ? { ...out.escalation, isGuess: out.escalation.isGuess || undefined } : undefined,
    learned: learnedOk ? { when: out.learnedWhen.trim(), then: out.learnedThen.trim() } : undefined,
    actionTrustId: opt(out.actionTrustId),
    ruleIds: out.ruleIds.length ? out.ruleIds : undefined,
    handoff: opt(out.handedTo) ? { to: out.handedTo.trim() } : undefined,
  });
}

/** A learned rule that only says to ask someone isn't a resolution (V3 fix 6). */
const ASK_ONLY = /^\s*(ask|check with|escalate|confirm with|hold (it )?and ask|send (it )?to (the )?owner)\b/i;

/** Internal placeholders never reach the UI (V3 fix 13). */
function clean(text: string) {
  return text
    .replace(/[,;·(]*\s*\(?(typical )?time (is )?(not )?(given|stated|specified|known)\)?/gi, "")
    .replace(/\s*·\s*$/, "")
    .trim();
}

/**
 * Safety net, never left to the model: a hard stop is a handoff (V3 fix 7). It's "waiting" on the
 * person the hard stop names — never done, never a draft, never a question to the owner.
 */
export function guardRun(pb: Playbook, r: RunResult): RunResult {
  if (!r.risk) return r;
  const stop = pb.hardStops[0] && (pb.hardStops.find((h) => h.personId) ?? pb.hardStops[0]);
  const person = pb.people.find((p) => p.id === stop?.personId);
  const to = r.handoff?.to ?? person?.name ?? r.waitingOn ?? "the owner";
  const role = person?.role || undefined;
  // A stop whose action is a call-back to the outside party waits on that call-back (V3 fix 7).
  const callBack = stop && /\bcall (the )?(vendor|customer|supplier)\b/i.test(stop.then);
  const waitingOn = callBack
    ? `${/customer/i.test(stop!.then) ? "customer" : "vendor"} call-back`
    : r.status === "waiting" && r.waitingOn
      ? r.waitingOn
      : role
        ? `${to} (${role})`
        : to;
  return {
    ...r,
    status: "waiting",
    outcome: undefined,
    draft: undefined,
    escalation: undefined,
    learned: undefined,
    waitingOn,
    handoff: { to, role },
  };
}

/** Turn an answer to a dry-run escalation into a playbook change (source "taught"). */
export async function teachPatch(
  playbook: Playbook,
  c: Case,
  r: RunResult,
  answer: string,
  openCases: { caseId: string; question: string }[],
) {
  const question = r.escalation
    ? `While running ${c.title} (${c.subtitle}) I stopped: ${r.escalation.reason} I asked: ${r.escalation.question}`
    : `While running ${c.title} (${c.subtitle}) I needed help.`;
  return answerPatch(playbook, [{ questionId: `teach-${c.id}`, text: answer, question }], "taught", openCases);
}

/**
 * Six test cases for the user's own process: 3 routine, 1 approval/wait, 2 curveballs.
 * Written as two parallel calls (3 + 3) so it takes half as long.
 */
export async function generateCases(playbook: Playbook): Promise<Case[]> {
  const body = forModel(playbook);
  const base = `<playbook>\n${JSON.stringify(body)}\n</playbook>\n\nToday is ${TODAY}.`;
  const ask = (what: string) =>
    parse<CasesOut>(CASES_SYSTEM, `${base}\n\nWrite these cases: ${what}`, zodOutputFormat(CasesOut), "low", 4000, MODEL_RUN);
  const [routine, other] = await Promise.all([
    ask("3 routine cases, each different. Give them identifiers and people from the first half of the alphabet."),
    ask(
      "1 approval/wait case, then 2 curveballs (different from each other). Give them identifiers and people from the second half of the alphabet.",
    ),
  ]);
  const all = [...routine.cases.slice(0, 3), ...other.cases.slice(0, 3)];
  // The two halves run in parallel and can't see each other: keep titles unique.
  const seen = new Set<string>();
  for (const c of all) {
    let t = c.title;
    for (let n = 2; seen.has(t); n++) t = `${c.title}-${n}`;
    seen.add(t);
    c.title = t;
  }
  return all.map((c, i) => ({
    id: `c${i + 1}`,
    title: c.title,
    subtitle: c.subtitle,
    amount: c.amount ?? undefined,
    amountLabel: c.amountLabel.trim() || undefined,
    curveball: c.curveball || undefined,
    received: c.received.trim() || undefined,
    documents: Object.fromEntries(
      c.documents.map((d) => [d.name, Object.fromEntries(d.fields.map((f) => [f.key, f.value]))]),
    ),
  }));
}

/* ---------- Model output → playbook (ids assigned here, names resolved to ids) ---------- */

const src = (inferred: boolean): Source => (inferred ? "inferred" : "stated");
const opt = (v: string) => (v.trim() ? v.trim() : undefined);
const firstWord = (name: string) => name.toLowerCase().replace(/\(.*\)/, "").trim().split(/[\s,]+/)[0] ?? "";

function assemble(a: BuildPathOut, b: BuildRulesOut, q: QuestionsOut): Playbook {
  const pb: Playbook = {
    job: { ...a.job, source: "stated" },
    goal: { text: a.goal.text, doneWhen: a.goal.doneWhen, source: src(a.goal.inferred) },
    voices: a.voices.map((v, i) => ({ id: `v${i + 1}`, name: v.name, role: v.role, when: opt(v.when) })),
    systems: a.systems.map((x) => ({ name: x.name, usedFor: x.usedFor, source: src(x.inferred) })),
    path: [],
    rules: [],
    hardStops: [],
    people: b.people.map((x, i) => ({
      id: `p${i + 1}`,
      name: x.name,
      role: x.role,
      kind: x.kind,
      about: x.about,
      typical: opt(x.typical),
      source: src(x.inferred),
    })),
    trust: b.trust.map((t, i) => ({ id: `t${i + 1}`, action: t.action, level: t.level, why: t.why, source: src(t.inferred) })),
    deadlines: a.deadlines
      .filter((d) => d.what.trim() && d.within.trim())
      .map((d, i) => ({ id: `d${i + 1}`, what: d.what, within: d.within, source: src(d.inferred) })),
    questions: [],
    owner: { name: "", source: "inferred" },
  };
  pb.path = a.path.map((s, i) => {
    const waitsFor = opt(s.waitsOn)
      ? { personId: personFor(pb, s.waitsOn, "waits-on", s.waitTypical), typical: s.waitTypical.trim() }
      : undefined;
    return {
      id: `s${i + 1}`,
      title: s.title,
      detail: s.detail,
      type: waitsFor ? "wait" : s.type,
      // A hard-stop check always runs: the stop is conditional, the check isn't (V3 fix 8).
      onlyWhen: opt(s.stopIf) ? undefined : opt(s.onlyWhen),
      waitsFor,
      stopIf: opt(s.stopIf),
      system: opt(s.system),
      source: src(s.inferred),
    };
  });
  pb.rules = b.rules.map((r, i) => ({
    id: `r${i + 1}`,
    when: r.when,
    then: r.then,
    voiceId: opt(r.saidBy) ? voiceFor(pb, r.saidBy) : undefined,
    source: src(r.inferred),
    firm: r.firm,
  }));
  pb.hardStops = b.hardStops.map((h, i) => ({
    id: `h${i + 1}`,
    when: h.when,
    then: h.then,
    personId: opt(h.person) ? personFor(pb, h.person, "expert") : undefined,
    source: src(h.inferred),
  }));
  // Conflicts first, then gaps, then unsure (the model is asked to; this makes sure).
  const rank = { conflict: 0, gap: 1, unsure: 2 } as const;
  pb.questions = [...q.questions]
    .slice(0, 5)
    .sort((x, y) => rank[x.kind] - rank[y.kind])
    // A "conflict" needs two sides (two people, or an exception vs a rule in the same notes).
    .map((x) => (x.kind === "conflict" && x.sides.length < 2 ? { ...x, kind: "gap" as const, sides: [] } : x))
    .sort((x, y) => rank[x.kind] - rank[y.kind])
    .map((x, i) => ({
      id: `q${i + 1}`,
      kind: x.kind,
      question: x.question,
      sides:
        x.kind === "conflict" && x.sides.length
          ? x.sides.map((side) => ({ voiceId: voiceFor(pb, side.name || "your notes"), says: side.says }))
          : undefined,
      why: x.why,
      suggestedAnswer: x.suggestedAnswer,
      isGuess: x.isGuess || undefined,
      impact: x.impact,
      covers: x.covers,
      short: x.short,
    }));
  return pb;
}

/** Find (or add) the voice for a name as written in the notes, e.g. "Meera" or "Meera (Finance)". */
function voiceFor(pb: Playbook, name: string): string {
  const key = firstWord(name);
  const hit = pb.voices.find((v) => firstWord(v.name) === key);
  if (hit) return hit.id;
  const id = `v${pb.voices.length + 1}`;
  pb.voices.push({ id, name: name.replace(/\(.*\)/, "").trim(), role: "" });
  return id;
}

/** Find (or add) a person by name (first word, case-insensitive). */
function personFor(pb: Playbook, name: string, kind: Playbook["people"][number]["kind"], typical = ""): string {
  const key = firstWord(name);
  const hit = pb.people.find((p) => firstWord(p.name) === key || p.role.toLowerCase().includes(key));
  if (hit) {
    if (kind === "waits-on" && !hit.typical && typical.trim()) hit.typical = typical.trim();
    return hit.id;
  }
  const id = `p${pb.people.length + 1}`;
  pb.people.push({ id, name: name.trim(), role: "", kind, about: "", typical: opt(typical), source: "inferred" });
  return id;
}

/** The playbook as the model sees it: no questions, and people/voices referred to by name. */
export function forModel(pb: Playbook) {
  const person = (id?: string) => pb.people.find((p) => p.id === id)?.name ?? "";
  const voice = (id?: string) => pb.voices.find((v) => v.id === id)?.name ?? "";
  return {
    job: pb.job,
    goal: pb.goal,
    owner: pb.owner.name,
    systems: pb.systems,
    path: pb.path.map(({ waitsFor, ...s }) => ({
      ...s,
      ...(waitsFor ? { waitsOn: person(waitsFor.personId), waitTypical: waitsFor.typical } : {}),
    })),
    rules: pb.rules.map(({ voiceId, ...r }) => ({ ...r, saidBy: voice(voiceId) })),
    hardStops: pb.hardStops.map(({ personId, ...h }) => ({ ...h, person: person(personId) })),
    people: pb.people,
    trust: pb.trust,
    deadlines: pb.deadlines,
  };
}

function cleanPatch(p: PatchOut, pb: Playbook): PlaybookPatch {
  const work: Playbook = structuredClone(pb); // name lookups may add people/voices
  return {
    path: p.path.map((s) => ({
      id: s.id,
      title: s.title,
      detail: s.detail,
      type: opt(s.waitsOn) ? "wait" : s.type,
      onlyWhen: opt(s.stopIf) ? undefined : opt(s.onlyWhen),
      stopIf: opt(s.stopIf),
      waitsFor: opt(s.waitsOn)
        ? { personId: personFor(work, s.waitsOn, "waits-on", s.waitTypical), typical: s.waitTypical.trim() }
        : undefined,
      system: opt(s.system),
      insertAfter: opt(s.insertAfter),
      source: "answered",
    })),
    rules: p.rules.map((r) => ({
      id: r.id,
      when: r.when,
      then: r.then,
      voiceId: opt(r.saidBy) ? voiceFor(work, r.saidBy) : undefined,
      firm: r.firm,
      fromQuestionId: opt(r.fromQuestionId),
      source: "answered",
    })),
    hardStops: p.hardStops.map((h) => ({
      id: h.id,
      when: h.when,
      then: h.then,
      personId: opt(h.person) ? personFor(work, h.person, "expert") : undefined,
      source: "answered",
    })),
    // People the lookups above had to add come along too.
    people: [
      ...p.people.map((x) => ({ ...x, typical: opt(x.typical), source: "answered" as Source })),
      ...work.people.filter((x) => !pb.people.some((y) => y.id === x.id) && !p.people.some((y) => y.id === x.id)),
    ],
    trust: p.trust.map((t) => ({ ...t, source: "answered" })),
    deadlines: p.deadlines.map((d) => ({ ...d, source: "answered" })),
    goal:
      opt(p.goalText) || opt(p.goalDoneWhen)
        ? { text: opt(p.goalText) ?? pb.goal.text, doneWhen: opt(p.goalDoneWhen) ?? pb.goal.doneWhen }
        : null,
    newQuestions: p.newQuestions.slice(0, 2).map((x, i) => ({ ...x, id: `qn${i + 1}`, isGuess: x.isGuess || undefined })),
    refused: p.skipsSafetyCheck || undefined,
  };
}
