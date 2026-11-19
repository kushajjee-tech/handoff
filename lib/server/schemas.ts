import { z } from "zod";

/*
 * Zod schemas for the model's structured output.
 * Kept deliberately flat so the compiled grammar stays small: no ids (the server assigns them),
 * no nullable unions ("" means none), `inferred: boolean` instead of a source enum, and
 * references by name (the server resolves names to ids).
 */

const Trust = z.enum(["do", "draft", "ask"]);
const StepType = z.enum(["action", "check", "decision", "approval", "wait"]);
const PersonKind = z.enum(["approver", "expert", "waits-on", "notify"]);
const ReadinessKey = z.enum([
  "trigger",
  "path",
  "systems",
  "rules",
  "approvals",
  "hardStops",
  "trust",
  "goal",
  "owner",
  "deadlines",
]);

/** Build, call 1 of 3: who/what/when and the typical path. */
export const BuildPathOut = z.object({
  /** false when the text doesn't describe how any work task is done (random words, an essay, a story). */
  describesJob: z.boolean(),
  job: z.object({
    name: z.string(),
    owner: z.string(),
    trigger: z.string(),
    volume: z.string(),
    inferredFields: z.array(z.enum(["owner", "trigger", "volume"])),
  }),
  goal: z.object({ text: z.string(), doneWhen: z.string(), inferred: z.boolean() }),
  voices: z.array(z.object({ name: z.string(), role: z.string(), when: z.string() })),
  systems: z.array(z.object({ name: z.string(), usedFor: z.string(), inferred: z.boolean() })),
  path: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      type: StepType,
      onlyWhen: z.string(),
      waitsOn: z.string(),
      waitTypical: z.string(),
      stopIf: z.string(),
      system: z.string(),
      inferred: z.boolean(),
    }),
  ),
  deadlines: z.array(z.object({ what: z.string(), within: z.string(), inferred: z.boolean() })),
});
export type BuildPathOut = z.infer<typeof BuildPathOut>;

/** Build, call 2 of 3: rules (with who said them), hard stops, people, trust levels. */
export const BuildRulesOut = z.object({
  rules: z.array(
    z.object({ when: z.string(), then: z.string(), saidBy: z.string(), firm: z.boolean(), inferred: z.boolean() }),
  ),
  hardStops: z.array(z.object({ when: z.string(), then: z.string(), person: z.string(), inferred: z.boolean() })),
  people: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      kind: PersonKind,
      about: z.string(),
      typical: z.string(),
      inferred: z.boolean(),
    }),
  ),
  trust: z.array(z.object({ action: z.string(), level: Trust, why: z.string(), inferred: z.boolean() })),
});
export type BuildRulesOut = z.infer<typeof BuildRulesOut>;

const Question = z.object({
  kind: z.enum(["conflict", "gap", "unsure"]),
  question: z.string(),
  why: z.string(),
  suggestedAnswer: z.string(),
  isGuess: z.boolean(),
  impact: z.enum(["high", "medium"]),
  covers: ReadinessKey,
  short: z.string(),
});

/** Build, call 3 of 3: the questions (conflicts first, with both sides quoted). */
export const QuestionsOut = z.object({
  questions: z.array(Question.extend({ sides: z.array(z.object({ name: z.string(), says: z.string() })) })),
});
export type QuestionsOut = z.infer<typeof QuestionsOut>;

/** Apply returns only what changed. Ids identify existing items; new items use the next free id. */
export const PatchOut = z.object({
  path: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      detail: z.string(),
      type: StepType,
      onlyWhen: z.string(),
      waitsOn: z.string(),
      waitTypical: z.string(),
      stopIf: z.string(),
      system: z.string(),
      insertAfter: z.string(),
    }),
  ),
  rules: z.array(
    z.object({
      id: z.string(),
      when: z.string(),
      then: z.string(),
      saidBy: z.string(),
      firm: z.boolean(),
      fromQuestionId: z.string(),
    }),
  ),
  hardStops: z.array(z.object({ id: z.string(), when: z.string(), then: z.string(), person: z.string() })),
  people: z.array(
    z.object({ id: z.string(), name: z.string(), role: z.string(), kind: PersonKind, about: z.string(), typical: z.string() }),
  ),
  trust: z.array(z.object({ id: z.string(), action: z.string(), level: Trust, why: z.string() })),
  deadlines: z.array(z.object({ id: z.string(), what: z.string(), within: z.string() })),
  /** "" = unchanged. */
  goalText: z.string(),
  goalDoneWhen: z.string(),
  newQuestions: z.array(Question),
  skipsSafetyCheck: z.boolean(),
  /** Teach only: which of the other open cases this new rule fully answers. */
  resolvesCaseIds: z.array(z.string()),
});
export type PatchOut = z.infer<typeof PatchOut>;

export const RunOut = z.object({
  status: z.enum(["done", "waiting", "draft", "needs_you"]),
  risk: z.boolean(),
  summary: z.string(),
  /** "" = none. */
  outcome: z.string(),
  waitingOn: z.string(),
  draft: z.object({ action: z.string(), to: z.string(), subject: z.string(), body: z.string() }),
  deadlineWhat: z.string(),
  deadlineDue: z.string(),
  log: z.array(
    z.object({
      stepId: z.string(),
      step: z.string(),
      saw: z.string(),
      did: z.string(),
      mode: z.enum(["did", "drafted", "asked", "waiting"]),
    }),
  ),
  verification: z.string(),
  escalation: z
    .object({
      reason: z.string(),
      evidence: z.array(z.string()),
      question: z.string(),
      suggestedAnswer: z.string(),
      isGuess: z.boolean(),
    })
    .nullable(),
  learnedWhen: z.string(),
  learnedThen: z.string(),
  /** Trust id of the final action ("" if none). */
  actionTrustId: z.string(),
  /** Rule ids the decision relied on. */
  ruleIds: z.array(z.string()),
  /** Hard stop: who it was handed to ("" otherwise). */
  handedTo: z.string(),
});
export type RunOut = z.infer<typeof RunOut>;

export const CasesOut = z.object({
  cases: z.array(
    z.object({
      title: z.string(),
      subtitle: z.string(),
      amount: z.string().nullable(),
      /** "" when amount is the money at stake; otherwise what it is, e.g. "ARR". */
      amountLabel: z.string(),
      curveball: z.boolean(),
      /** When it reached us, "YYYY-MM-DD HH:mm". */
      received: z.string(),
      documents: z.array(
        z.object({ name: z.string(), fields: z.array(z.object({ key: z.string(), value: z.string() })) }),
      ),
    }),
  ),
});
export type CasesOut = z.infer<typeof CasesOut>;
