export type Source = "stated" | "inferred" | "answered" | "taught";
export type Trust = "do" | "draft" | "ask";

/** Playbook areas the readiness score covers; each question says which one it fills. */
export type ReadinessKey =
  | "trigger"
  | "path"
  | "systems"
  | "rules"
  | "approvals"
  | "hardStops"
  | "trust"
  | "goal"
  | "owner"
  | "deadlines";

export type JobField = "owner" | "trigger" | "volume";

/**
 * V2 playbook: a living document, not a checklist.
 * Goal · Typical path (with branches and waits) · Rules (with who said them) · Hard stops ·
 * People · What I do on my own (trust levels) · Deadlines.
 */
export interface Playbook {
  job: {
    name: string;
    owner: string;
    trigger: string;
    volume: string;
    source: Source;
    /** Which header fields the AI added itself (shown with an `inferred` tag). */
    inferredFields?: JobField[];
  };
  goal: { text: string; doneWhen: string; source: Source };
  /** Who said things, e.g. "Meera, Finance, 3 weeks ago". */
  voices: { id: string; name: string; role: string; when?: string }[];
  systems: { name: string; usedFor: string; source: Source }[];
  /** The typical path: guidance, not a script. */
  path: PathStep[];
  /** firm=false for "i guess", "not sure", "usually". */
  rules: { id: string; when: string; then: string; voiceId?: string; source: Source; firm: boolean }[];
  /** Things that always stop the work and go to a person. */
  hardStops: { id: string; when: string; then: string; personId?: string; source: Source }[];
  people: {
    id: string;
    name: string;
    role: string;
    kind: "approver" | "expert" | "waits-on" | "notify";
    about: string;
    typical?: string;
    source: Source;
  }[];
  /** What I do on my own: each kind of action at Do · Draft for you · Ask first. */
  trust: { id: string; action: string; level: Trust; why: string; source: Source }[];
  /** Clocks that start when work arrives. */
  deadlines: { id: string; what: string; within: string; source: Source }[];
  questions: Question[];
  /** Who I go to when I'm stuck: the playbook's owner, never a specialist. */
  owner: { name: string; source: Source };
  /** Dry-run cases the user taught me on, in order. */
  taught?: { caseId: string; answer: string }[];
}

export interface PathStep {
  id: string;
  title: string;
  detail: string;
  type: "action" | "check" | "decision" | "approval" | "wait";
  /** Branch condition, e.g. "reason is downtime". */
  onlyWhen?: string;
  /** e.g. Vikram, "1–2 days". */
  waitsFor?: { personId: string; typical: string };
  /** A check whose failure is a hard stop: it always runs, only the stop is conditional (e.g. "changed"). */
  stopIf?: string;
  system?: string;
  source: Source;
}

export interface Question {
  id: string;
  /** Conflicts always come first. */
  kind: "conflict" | "gap" | "unsure";
  question: string;
  /** For conflicts: the two quotes side by side. */
  sides?: { voiceId: string; says: string }[];
  why: string;
  suggestedAnswer: string;
  /** The suggestion isn't in the notes: shown as "My guess — not in your notes." */
  isGuess?: boolean;
  impact: "high" | "medium";
  covers: ReadinessKey;
  /** 1–3 word label for the "Missing" chip, e.g. "price tolerance". */
  short?: string;
  answered?: string;
}

export type Rule = Playbook["rules"][number];
export type HardStop = Playbook["hardStops"][number];
export type Person = Playbook["people"][number];
export type TrustItem = Playbook["trust"][number];
export type Deadline = Playbook["deadlines"][number];

/** What /api/playbook/apply asks the model for: only the items that changed. */
export interface PlaybookPatch {
  path: (PathStep & { insertAfter?: string })[];
  /** fromQuestionId: which answered question produced the rule (guesses stay soft). */
  rules: (Rule & { fromQuestionId?: string })[];
  hardStops: HardStop[];
  people: Person[];
  trust: TrustItem[];
  deadlines: Deadline[];
  /** null = unchanged. */
  goal: { text: string; doneWhen: string } | null;
  newQuestions: Question[];
  /** The answer tried to skip or weaken a fraud/security stop, so nothing was changed. */
  refused?: boolean;
  /** Teach only: other open cases the new rule fully answers (only these re-run). */
  resolvesCaseIds?: string[];
}

export interface Answer {
  questionId: string;
  text: string;
}

/** Use the question's own casing for words in its chip label, e.g. "missing po" → "missing PO". */
export function chipLabel(short: string, question: string) {
  return short.replace(/[A-Za-z]+/g, (w) => {
    const m = question.match(new RegExp(`\\b${w}\\b`, "i"));
    return m && m[0].length > 1 && m[0] === m[0].toUpperCase() ? m[0] : w;
  });
}

/* ---------- Dry run ---------- */

export interface Case {
  id: string;
  title: string; // invoice number, ticket id…
  subtitle: string; // vendor, customer…
  amount?: string;
  /** Set when `amount` isn't the money at stake in the case, e.g. "ARR" → shown small and grey. */
  amountLabel?: string;
  /** A realistic situation the notes never mention. */
  curveball?: boolean;
  /** When the work reached us (starts the deadline clock), e.g. "2026-11-17 15:00". */
  received?: string;
  /** invoice, po, account, status page … each a flat record of fields. */
  documents: Record<string, Record<string, string | number>>;
}

export type RunStatus = "done" | "waiting" | "draft" | "needs_you";
/** How each log line was carried out: ✓ did · ✎ drafted · ? asked · ⏳ waiting. */
export type LogMode = "did" | "drafted" | "asked" | "waiting";

export interface RunResult {
  caseId: string;
  status: RunStatus;
  /** A hard stop (fraud, legal…): never becomes Done. */
  risk: boolean;
  summary: string; // ≤ 12 words, shown on the card
  /** Done: what happened, e.g. "Refund issued", "SLA credit $800", "Rejected · duplicate". */
  outcome?: string;
  /** Waiting: on whom/what, e.g. "CFO", "Vikram · 1–2 days", "vendor reply". */
  waitingOn?: string;
  /** Draft for you: the final action, ready for your OK. */
  draft?: { action: string; to: string; subject: string; body: string };
  /** The case's deadline (e.g. reply within 2 business days), due by this date-time. */
  deadline?: { what: string; due: string };
  log: { stepId?: string; step: string; saw: string; did: string; mode: LogMode }[];
  /** The trust item (`trust.id`) the final action used, so a changed trust level can be applied. */
  actionTrustId?: string;
  /** Rule ids the decision relied on, so only cases touched by an edited rule are re-run. */
  ruleIds?: string[];
  /** The final action now needs a go-ahead because its trust level was changed to Ask first. */
  askFirst?: boolean;
  /** You approved it (a draft, or an Ask-first go-ahead): trust levels no longer change it. */
  approved?: boolean;
  /** Hard stop: handed to a person (status "waiting", risk). */
  handoff?: { to: string; role?: string };
  verification?: string; // the confirmed end state, or what it's waiting on
  escalation?: { reason: string; evidence: string[]; question: string; suggestedAnswer: string; isGuess?: boolean };
  /** A rule worth adding after handling a situation the playbook didn't cover. */
  learned?: { when: string; then: string };
  /** Shown when a taught answer could not lift a hard stop. */
  guardNote?: string;
}
