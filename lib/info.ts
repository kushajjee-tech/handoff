/** Helper copy that lives behind an ⓘ: short, plain, no jargon. Line breaks render as lines. */
export const INFO = {
  statuses:
    "Done: finished, and I checked the result.\nWaiting: stuck on a person or a system.\nDraft for you: ready, needs your OK.\nNeeds you: I'm stuck and need your call.",
  trustLevels: "Do: I act alone.\nDraft: I prepare it, you approve.\nAsk first: I check with a person.",
  trustDo: "Acts on its own.",
  trustDraft: "Prepares it; you approve.",
  trustAsk: "Always checks with a person.",
  employees: "Each employee earns more freedom one action at a time.",
  needsYou: "Cases, drafts and suggestions waiting for your decision.",
  account: "Who you are in this workspace.",
  profile: "How you appear to your AI employees.",
  playbook: "How I'd do this job, based on your notes.",
  practice: "A safe rehearsal on realistic cases. Nothing touches real systems.",
  path: "The usual order of steps. I adapt it to each case.",
  mine: "Click an action to change its level.",
  autonomy:
    "After 20 correct cases in a row (a demo setting), I suggest moving an action up one level. You decide.\nOne mistake moves it back. Fraud, bank details and legal never move.",
} as const;
