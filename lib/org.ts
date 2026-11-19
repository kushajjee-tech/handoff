import type { Case, Playbook, RunResult } from "@/lib/types";
import { withOwnerDefault } from "@/lib/patch";
import { applyTrust } from "@/lib/trustApply";
import { readiness } from "@/lib/readiness";
import { REFUND_BRIEFING, SAMPLE_BRIEFING, type SampleId } from "@/lib/sample";
import vendorPlaybook from "@/fixtures/vendor-playbook.json";
import refundPlaybook from "@/fixtures/refund-playbook.json";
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
  kind: "built" | "answered" | "taught" | "kept" | "approved" | "run" | "handoff" | "connected" | "created";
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

const ORG_KEY = "handoff:org:v1";
const flowKey = (id: string) => `handoff:flow:${id}`;
export const ORG_EVENT = "handoff:org";
export const ME = { name: "Kushaj Agarwal", initials: "KA", role: "Ops lead", workspace: "Northwind Inc." };

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/* ---------- Seed: the two samples as employees, in their starting state ---------- */

function seed(): Org {
  const now = Date.now();
  const vendor = withOwnerDefault(vendorPlaybook as unknown as Playbook);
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
      seeded: true,
    },
    {
      id: "emp-refund",
      name: "Refund desk",
      job: "Refund requests",
      sample: "refund",
      briefing: REFUND_BRIEFING,
      author: "Meera Shah",
      createdAt: now - 3 * DAY,
      updatedAt: now - 3 * DAY,
      startPlaybook: refund,
      replay: true,
      seeded: true,
    },
  ];
  const run = (n: string, emp: string, ago: number, c: [number, number, number, number], learned: number): RunRecord => ({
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
  const runs: RunRecord[] = [
    run("1", "emp-vendor", 5 * DAY + 3 * HOUR, [3, 2, 0, 3], 0),
    run("2", "emp-vendor", 4 * DAY + 2 * HOUR, [4, 2, 0, 2], 2),
    run("3", "emp-vendor", 2 * DAY + 5 * HOUR, [5, 2, 0, 1], 3),
    run("4", "emp-refund", 2 * DAY + 20 * HOUR, [2, 2, 0, 4], 0),
    run("5", "emp-refund", 1 * DAY + 4 * HOUR, [3, 2, 1, 2], 1),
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
    ev("2", "connected", 6 * DAY + 20 * HOUR, "Kushaj Agarwal", "Connected Zendesk"),
    ev("3", "built", 6 * DAY, "Ritu Sharma", "Playbook built for AP clerk from pasted notes", "emp-vendor"),
    ev("4", "run", 5 * DAY + 3 * HOUR, "Handoff", "Dry run on 8 cases · AP clerk", "emp-vendor"),
    ev("5", "taught", 4 * DAY + 2 * HOUR, "Ritu Sharma", "Rule taught: EUR invoice on a USD PO → convert at the invoice-date rate", "emp-vendor"),
    ev("6", "built", 3 * DAY, "Meera Shah", "Playbook built for Refund desk from pasted notes", "emp-refund"),
    ev("7", "connected", 2 * DAY + 22 * HOUR, "Kushaj Agarwal", "Connected Slack"),
    ev("8", "approved", 2 * DAY + 5 * HOUR, "Ritu Sharma", "Draft approved · INV-3312 payment scheduled (sample run)", "emp-vendor"),
    ev("9", "run", 1 * DAY + 4 * HOUR, "Handoff", "Dry run on 8 cases · Refund desk", "emp-refund"),
  ];
  return { v: 1, employees, runs, events };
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
  const fresh = seed();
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

export const initialFlow = (e: Employee): FlowState => ({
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
    return { ...o, runs: has ? o.runs.map((x) => (x.id === r.id ? { ...x, ...r } : x)) : [r, ...o.runs] };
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
  const conflicts = pb ? pb.questions.filter((q) => q.kind === "conflict" && !q.answered).length : 0;
  const handedOff = !!e.handedOffAt;
  const status = handedOff
    ? { text: "Supervised", tone: "green" as const }
    : r.label === "Not ready"
      ? { text: "Not ready", tone: "red" as const }
      : r.label === "Ready to hand off"
        ? { text: "Ready to hand off", tone: "green" as const }
        : { text: "Supervised run", tone: "amber" as const };
  return {
    rules: pb?.rules.length ?? 0,
    conflicts,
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
  status: "needs_you" | "draft";
  reason: string;
  at: number;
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
        reason:
          r.status === "draft"
            ? (r.draft?.action ?? r.summary)
            : (r.escalation?.question ?? r.waitingOn ?? r.summary),
        at: lastRun?.at ?? e.updatedAt,
      });
    }
  }
  // Needs you first, then drafts; newest first inside each.
  return items.sort((a, b) => (a.status === b.status ? b.at - a.at : a.status === "needs_you" ? -1 : 1));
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
