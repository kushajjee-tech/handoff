import type { Case, Playbook, RunResult } from "@/lib/types";
import { withOwnerDefault } from "@/lib/patch";
import { applyTrust } from "@/lib/trustApply";
import { openLabel, questionCounts, readiness } from "@/lib/readiness";
import type { Autonomy } from "@/lib/autonomy";
import { suggestionsFor, type Suggestion } from "@/lib/autonomy";
import { REFUND_BRIEFING, SAMPLE_BRIEFING, type SampleId } from "@/lib/sample";
import vendorPlaybook from "@/fixtures/vendor-playbook.json";
import refundPlaybook from "@/fixtures/refund-playbook.json";
import seedRuns from "@/fixtures/seed-runs.json";
import vendorCases from "@/fixtures/vendor-cases.json";
import refundCases from "@/fixtures/refund-cases.json";

/**
 * The product shell's data: a small "organisation" in localStorage (employees, runs, activity), plus
 * one flow state per employee. No backend, no accounts. Every read and write is wrapped in try/catch.
 */

export const SAMPLE_CASES: Record<SampleId, Case[]> = {
  vendor: vendorCases as unknown as Case[],
  refund: refundCases as unknown as Case[],
};

export type Phase = "explain" | "building" | "playbook" | "dryrun" | "handoff";

/** Everything the 4-step flow keeps for one employee. */
export interface FlowState {
  phase: Phase;
  reached: 1 | 2 | 3 | 4;
  text: string;
  playbook: Playbook | null;
  sample: SampleId | null;
  replay: boolean;
  results: Record<string, RunResult>;
  shown: string[];
  ownCases: Case[];
  /** The dry run these results belong to (a RunRecord id). */
  runId?: string | null;
}

export interface Employee {
  id: string;
  /** "AP clerk", "Refund desk", "PM triage desk" */
  name: string;
  /** "Vendor invoices" */
  job: string;
  sample: SampleId | null;
  briefing: string;
  author: string;
  createdAt: number;
  updatedAt: number;
  /** The playbook as first built. "Start over" goes back to it. */
  startPlaybook: Playbook | null;
  replay: boolean;
  /** Set when the user finished step ④ (a simulation: nothing goes live). */
  handedOffAt?: number;
  /** Earned autonomy: track record per trust item id (simulated history for the seeded employee). */
  autonomy?: Autonomy;
  /** What "Start over" returns to. */
  startHandedOffAt?: number;
  startAutonomy?: Autonomy;
  seeded?: boolean;
}

export interface RunRecord {
  id: string;
  employeeId: string;
  at: number;
  total: number;
  done: number;
  waiting: number;
  draft: number;
  needs: number;
  /** Rules learned / taught during the run. */
  learned: number;
  seeded?: boolean;
}

export interface ActivityEvent {
  id: string;
  at: number;
  kind: "built" | "answered" | "taught" | "kept" | "approved" | "run" | "handoff" | "connected" | "created" | "trust";
  text: string;
  actor: string;
  employeeId?: string;
  seeded?: boolean;
}

export interface Org {
  v: 1;
  employees: Employee[];
  runs: RunRecord[];
  events: ActivityEvent[];
}

const ORG_KEY = "handoff:org:v2";
const flowKey = (id: string) => `handoff:flow:${id}`;
export const ORG_EVENT = "handoff:org";
export const ME = { name: "Kushaj Agarwal", initials: "KA", role: "Ops lead", workspace: "Northwind Inc." };

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/* ---------- Seed: the two samples as employees, in their starting state ---------- */

function seed(): { org: Org; flows: Record<string, FlowState> } {
  const now = Date.now();
  // The AP clerk is already supervised: its first actions all come to a person as drafts.
  const vendorBase = withOwnerDefault(vendorPlaybook as unknown as Playbook);
  const vendor: Playbook = {
    ...vendorBase,
    trust: vendorBase.trust.map((t) => (t.id === "t3" || t.id === "t5" ? { ...t, level: "draft" as const } : t)),
  };
  const apAutonomy: Autonomy = {
    t5: { streak: 20, edits: 0, phrase: "scheduled 20 payments", simulated: true },
    t3: { streak: 12, edits: 0, simulated: true },
    t9: { streak: 7, edits: 1, lastMistake: "Returned INV-3305 citing the wrong reason; you edited the draft last week.", simulated: true },
  };
  const apHandedOff = now - 2 * DAY;
  const refund = withOwnerDefault(refundPlaybook as unknown as Playbook);
  const employees: Employee[] = [
    {
      id: "emp-vendor",
      name: "AP clerk",
      job: "Vendor invoices",
      sample: "vendor",
      briefing: SAMPLE_BRIEFING,
      author: "Ritu Sharma",
      createdAt: now - 6 * DAY,
      updatedAt: now - 6 * DAY,
      startPlaybook: vendor,
      replay: true,
      handedOffAt: apHandedOff,
      startHandedOffAt: apHandedOff,
      autonomy: apAutonomy,
      startAutonomy: apAutonomy,
      seeded: true,
    },
    {
      id: "emp-refund",
      name: "Refund desk",
      job: "Refund requests",
      sample: "refund",
      briefing: REFUND_BRIEFING,
      author: "Kushaj Agarwal",
      createdAt: now - 3 * DAY,
      updatedAt: now - 3 * DAY,
      startPlaybook: refund,
      replay: true,
      seeded: true,
    },
  ];
  const older = (n: string, emp: string, ago: number, c: [number, number, number, number], learned: number): RunRecord => ({
    id: `seed-run-${n}`,
    employeeId: emp,
    at: now - ago,
    total: c[0] + c[1] + c[2] + c[3],
    done: c[0],
    waiting: c[1],
    draft: c[2],
    needs: c[3],
    learned,
    seeded: true,
  });
  // Each sample's latest dry run is stored, so it opens; older rows are summaries only.
  const latestAt: Record<string, number> = { "emp-vendor": now - 2 * DAY - 2 * HOUR, "emp-refund": now - 2 * HOUR };
  const flows: Record<string, FlowState> = {};
  const latest: RunRecord[] = employees.map((e) => {
    const f = seedFlow(e);
    f.runId = `seed-run-latest-${e.id}`;
    flows[e.id] = f;
    const c = counts(f);
    return { id: f.runId, employeeId: e.id, at: latestAt[e.id], total: f.shown.length, done: c.done, waiting: c.waiting, draft: c.draft, needs: c.needs, learned: 0 };
  });
  const runs: RunRecord[] = [
    ...latest,
    older("1", "emp-vendor", 5 * DAY + 3 * HOUR, [3, 2, 0, 3], 0),
    older("2", "emp-vendor", 4 * DAY + 2 * HOUR, [4, 2, 0, 2], 2),
    older("3", "emp-vendor", 3 * DAY + 5 * HOUR, [5, 2, 0, 1], 3),
    older("4", "emp-refund", 2 * DAY + 20 * HOUR, [2, 2, 0, 4], 0),
  ];
  const ev = (n: string, kind: ActivityEvent["kind"], ago: number, actor: string, text: string, employeeId?: string): ActivityEvent => ({
    id: `seed-ev-${n}`,
    at: now - ago,
    kind,
    text,
    actor,
    employeeId,
    seeded: true,
  });
  const events: ActivityEvent[] = [
    ev("1", "created", 7 * DAY, "Kushaj Agarwal", "Workspace Northwind Inc. created"),
    ev("2", "connected", 6 * DAY + 22 * HOUR, "Kushaj Agarwal", "Connected NetSuite and Gmail"),
    ev("3", "built", 6 * DAY, "Ritu Sharma", "Playbook built for AP clerk from pasted notes", "emp-vendor"),
    ev("4", "run", 5 * DAY + 3 * HOUR, "Handoff", "Dry run on 8 cases · AP clerk", "emp-vendor"),
    ev("5", "taught", 4 * DAY + 2 * HOUR, "Ritu Sharma", "Rule taught: EUR invoice on a USD PO → convert at the invoice-date rate", "emp-vendor"),
    ev("6", "connected", 3 * DAY + 20 * HOUR, "Kushaj Agarwal", "Connected Zendesk, Slack, Chargebee and Salesforce"),
    ev("7", "built", 3 * DAY, "Kushaj Agarwal", "Playbook built for Refund desk from pasted notes", "emp-refund"),
    ev("8", "run", 2 * DAY + 2 * HOUR, "Handoff", "Dry run on 8 cases · AP clerk", "emp-vendor"),
    ev("9", "handoff", 2 * DAY, "Ritu Sharma", "AP clerk handed off for a supervised start (simulated)", "emp-vendor"),
    ev("10", "run", 2 * HOUR, "Handoff", "Dry run on 8 cases · Refund desk", "emp-refund"),
  ];
  return { org: { v: 1, employees, runs, events }, flows };
}

/** A sample employee's stored first dry run: no answers applied, results from the replay recordings. */
export function seedFlow(e: Employee): FlowState {
  const sample = e.sample!;
  const results = (seedRuns as unknown as Record<string, Record<string, RunResult>>)[sample] ?? {};
  return {
    phase: "dryrun",
    reached: e.startHandedOffAt ? 4 : 3,
    text: e.briefing,
    playbook: e.startPlaybook,
    sample,
    replay: true,
    results,
    shown: SAMPLE_CASES[sample].map((c) => c.id),
    ownCases: [],
    runId: null,
  };
}

/* ---------- Read / write ---------- */

export function readOrg(): Org {
  try {
    const raw = localStorage.getItem(ORG_KEY);
    if (raw) {
      const o = JSON.parse(raw) as Org;
      if (o?.v === 1 && Array.isArray(o.employees)) return o;
    }
  } catch {}
  const { org: fresh, flows } = seed();
  fresh.employees.forEach((e) => writeFlow(e.id, flows[e.id]));
  writeOrg(fresh, false);
  return fresh;
}

export function writeOrg(o: Org, notify = true) {
  try {
    localStorage.setItem(ORG_KEY, JSON.stringify(o));
  } catch {}
  if (notify) {
    try {
      window.dispatchEvent(new Event(ORG_EVENT));
    } catch {}
  }
}

export function mutateOrg(fn: (o: Org) => Org) {
  writeOrg(fn(readOrg()));
}

export const initialFlow = (e: Employee): FlowState =>
  e.seeded && e.sample ? { ...seedFlow(e), runId: `seed-run-latest-${e.id}` } : startFlow(e);

const startFlow = (e: Employee): FlowState => ({
  phase: e.startPlaybook ? "playbook" : "explain",
  reached: e.startPlaybook ? 2 : 1,
  text: e.briefing,
  playbook: e.startPlaybook,
  sample: e.sample,
  replay: e.replay,
  results: {},
  shown: [],
  ownCases: [],
  runId: null,
});

export function readFlow(id: string): FlowState | null {
  try {
    const raw = localStorage.getItem(flowKey(id));
    return raw ? (JSON.parse(raw) as FlowState) : null;
  } catch {
    return null;
  }
}
export function writeFlow(id: string, s: FlowState) {
  try {
    localStorage.setItem(flowKey(id), JSON.stringify(s));
  } catch {}
}
export function removeFlow(id: string) {
  try {
    localStorage.removeItem(flowKey(id));
  } catch {}
}
export const flowOf = (e: Employee): FlowState => readFlow(e.id) ?? initialFlow(e);

export function logEvent(kind: ActivityEvent["kind"], text: string, employeeId?: string) {
  mutateOrg((o) => ({
    ...o,
    events: [{ id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), kind, text, actor: ME.name, employeeId }, ...o.events].slice(0, 200),
  }));
}

export function touchEmployee(id: string, patch: Partial<Employee> = {}) {
  mutateOrg((o) => ({ ...o, employees: o.employees.map((e) => (e.id === id ? { ...e, updatedAt: Date.now(), ...patch } : e)) }));
}

export function upsertRun(r: RunRecord) {
  mutateOrg((o) => {
    const has = o.runs.some((x) => x.id === r.id);
    return { ...o, runs: has ? o.runs.map((x) => (x.id === r.id ? { ...x, ...r, at: x.at } : x)) : [r, ...o.runs] };
  });
}

/** "PM triage desk": the AI names the employee from the job it was given. */
export function employeeName(pb: Playbook, sample: SampleId | null, existing: Employee[]): string {
  const base =
    sample === "vendor"
      ? "AP clerk"
      : sample === "refund"
        ? "Refund desk"
        : (() => {
            const words = pb.job.name
              .replace(/\b(process|processing|handling|requests?|management|workflow)\b/gi, "")
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 3);
            const t = words.join(" ") || "New";
            const cased = t.charAt(0).toUpperCase() + t.slice(1);
            return /\b(desk|clerk|team|agent|analyst|coordinator)$/i.test(cased) ? cased : `${cased} desk`;
          })();
  const n = existing.filter((e) => e.name === base || e.name.startsWith(`${base} · `)).length;
  return n === 0 ? base : `${base} · ${n + 1}`;
}

export function newEmployeeId() {
  return `emp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/* ---------- Derived, for cards and tables ---------- */

export const casesOf = (f: FlowState): Case[] => (f.sample ? SAMPLE_CASES[f.sample] : f.ownCases);

export function viewResults(f: FlowState): Record<string, RunResult> {
  return Object.fromEntries(Object.entries(f.results).map(([k, r]) => [k, applyTrust(r, f.playbook)]));
}

export interface EmployeeSummary {
  rules: number;
  conflicts: number;
  /** "5 open questions · 1 conflict" */
  open: string;
  casesRun: number;
  score: number;
  label: string;
  /** Short card label: "Not ready" · "Supervised run" · "Ready to hand off" · "Supervised" (handed off). */
  status: { text: string; tone: "red" | "amber" | "green" };
  handedOff: boolean;
}

export function summarize(e: Employee, f: FlowState): EmployeeSummary {
  const pb = f.playbook;
  const r = pb ? readiness(pb) : { score: 0, label: "Not ready" };
  const conflicts = pb ? questionCounts(pb).conflicts : 0;
  const handedOff = !!e.handedOffAt;
  const status = handedOff
    ? { text: "Supervised", tone: "green" as const }
    : r.label === "Not ready"
      ? { text: "Not ready", tone: "red" as const }
      : r.label === "Ready to hand off"
        ? { text: "Ready to hand off", tone: "green" as const }
        : { text: "Supervised", tone: "amber" as const };
  return {
    rules: pb?.rules.length ?? 0,
    conflicts,
    open: pb ? openLabel(pb) : "",
    casesRun: f.shown.length,
    score: r.score,
    label: r.label,
    status,
    handedOff,
  };
}

export interface InboxItem {
  employeeId: string;
  employeeName: string;
  caseId: string;
  caseTitle: string;
  caseSubtitle: string;
  status: "needs_you" | "draft" | "suggestion";
  reason: string;
  at: number;
  /** Where clicking the item goes. */
  href: string;
}

/** Every Needs you and Draft for you case across employees, from their real dry runs. */
export function inboxItems(org: Org, flows: Record<string, FlowState>): InboxItem[] {
  const items: InboxItem[] = [];
  for (const e of org.employees) {
    const f = flows[e.id];
    if (!f) continue;
    const view = viewResults(f);
    const lastRun = org.runs.filter((r) => r.employeeId === e.id && !r.seeded).sort((a, b) => b.at - a.at)[0];
    for (const c of casesOf(f)) {
      const r = view[c.id];
      if (!r || !f.shown.includes(c.id)) continue;
      if (r.status !== "needs_you" && r.status !== "draft") continue;
      items.push({
        employeeId: e.id,
        employeeName: e.name,
        caseId: c.id,
        caseTitle: c.title,
        caseSubtitle: c.subtitle,
        status: r.status,
        href: `/employee/${e.id}?case=${encodeURIComponent(c.id)}`,
        reason:
          r.status === "draft"
            ? (r.draft?.action ?? r.summary)
            : (r.escalation?.question ?? r.waitingOn ?? r.summary),
        at: lastRun?.at ?? e.updatedAt,
      });
    }
  }
  // Earned-autonomy suggestions: an action has 20 correct in a row and could move up a level.
  for (const e of org.employees) {
    for (const g of suggestionsFor(e, flows[e.id]?.playbook ?? null)) items.push(suggestionItem(e, g));
  }
  const rank = { needs_you: 0, draft: 1, suggestion: 2 } as const;
  return items.sort((a, b) => (a.status === b.status ? b.at - a.at : rank[a.status] - rank[b.status]));
}

export function counts(f: FlowState) {
  const view = viewResults(f);
  const c = { done: 0, waiting: 0, draft: 0, needs: 0 };
  for (const id of f.shown) {
    const s = view[id]?.status;
    if (s === "done") c.done++;
    else if (s === "waiting") c.waiting++;
    else if (s === "draft") c.draft++;
    else if (s === "needs_you") c.needs++;
  }
  return c;
}

/* ---------- Time ---------- */

export function ago(ts: number, now = Date.now()): string {
  const d = Math.max(0, now - ts);
  if (d < MIN) return "just now";
  if (d < HOUR) return `${Math.floor(d / MIN)} min ago`;
  const same = new Date(ts).toDateString() === new Date(now).toDateString();
  if (same) return `${Math.floor(d / HOUR)} h ago`;
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
  return days <= 1 ? "yesterday" : `${days} days ago`;
}
const startOfDay = (t: number) => new Date(new Date(t).toDateString()).getTime();

export function dateLabel(ts: number): string {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
export function dateTimeLabel(ts: number): string {
  return `${dateLabel(ts)}, ${new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function suggestionItem(e: Employee, g: Suggestion): InboxItem {
  return {
    employeeId: e.id,
    employeeName: e.name,
    caseId: g.trustId,
    caseTitle: g.action,
    caseSubtitle: `${g.from === "ask" ? "Ask first" : "Draft"} → ${g.to === "do" ? "Do" : "Draft"}`,
    status: "suggestion",
    reason: g.text,
    at: e.handedOffAt ?? e.updatedAt,
    href: `/employee/${e.id}?tab=trust`,
  };
}
