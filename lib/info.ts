/** Helper copy that lives behind an ⓘ. Plain module, so server pages can import it too. */
export const INFO = {
  statuses:
    "Done: finished within its trust level, with the end result checked. Waiting: parked on a person or thing, like an approver or a hard-stop handoff. Draft for you: the work is done and the last step needs your OK. Needs you: I'm stuck on a conflict, a gap or something new. Answer once and it becomes a rule.",
  trustLevels: "Do: I act alone. Draft for you: I prepare it, you approve. Ask first: I always check with a person.",
  trustDo: "Acts on its own.",
  trustDraft: "Prepares it, you approve.",
  trustAsk: "Always checks with a person.",
  employees: "Each one earns trust one action at a time.",
  needsYou: "Everything waiting on a decision from you.",
  account: "Who you are in this workspace.",
  profile: "How you appear to your AI employees.",
  playbook: "I read your notes. Here's how I'd do this job.",
  practice: "A safe rehearsal on realistic cases. Nothing touches real systems.",
  path: "The usual order. I plan each case myself.",
  mine: "Click an action to change its level.",
  autonomy:
    "After 20 correct cases in a row on an action, I'll suggest moving it up one level, and you decide. 20 is a prototype default; in a real deployment it would be set per action. One mistake moves it back. Actions tied to fraud, money-details changes or legal never move.",
} as const;
