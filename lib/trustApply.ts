import type { Playbook, RunResult } from "./types";

/**
 * Re-apply your current trust levels to a run result (V3 fix 1). Results remember which trust item
 * their final action used; if you've moved that action since, the card follows:
 *   done  + now Draft     → Draft for you (the action waits for your OK)
 *   done/draft + now Ask  → Needs you: "This action is set to Ask first. Go ahead?"
 *   draft + now Do        → Done (it would have gone out on its own)
 * Hard stops, waiting cases and anything you approved are left alone.
 */
export function applyTrust(r: RunResult, pb: Playbook | null): RunResult {
  if (!pb || !r.actionTrustId || r.risk || r.approved) return r;
  const t = pb.trust.find((x) => x.id === r.actionTrustId);
  if (!t) return r;

  if (t.level === "ask" && (r.status === "done" || r.status === "draft")) {
    return {
      ...r,
      status: "needs_you",
      askFirst: true,
      escalation: {
        reason: `“${t.action}” is set to Ask first.`,
        evidence: [r.outcome ?? r.draft?.action ?? r.summary],
        question: "This action is set to Ask first. Go ahead?",
        suggestedAnswer: "Go ahead.",
      },
    };
  }
  if (t.level === "draft" && r.status === "done") {
    return {
      ...r,
      status: "draft",
      outcome: undefined,
      draft: {
        action: t.action,
        to: "",
        subject: "",
        body: `I've prepared this and stopped before doing it: ${r.outcome ?? r.summary}. Approve and I'll do it.`,
      },
      summary: `${r.summary.replace(/\.$/, "")} — ready for your OK`,
    };
  }
  if (t.level === "do" && r.status === "draft" && r.draft) {
    return {
      ...r,
      status: "done",
      outcome: r.draft.action,
      summary: `${r.summary.replace(/\.$/, "")} · done on its own (set to Do)`,
    };
  }
  return r;
}
