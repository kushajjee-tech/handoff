# Handoff: V3 Update Spec (final polish)

**Read `handoff-SPEC.md` (V1) and `handoff-SPEC-v2.md` (V2) first.** This file changes them, and **V3 wins** wherever they conflict. The prototype rules still apply: UX comes first, the backend stays thin, and you stop and show at each checkpoint. After V3 we record the demo video, so polish matters more than new features.

---

## 0. What V3 is for
1. **Fix what's wrong.** These were found by testing V2 end to end, on both samples and on an own-process paste.
2. **Make it self-explanatory.** A first-time visitor (a founder with 5 minutes) understands what it is and what every label means, with no one explaining.
3. **Show the bigger picture lightly.** Handoff is where a company sets up *many* AI employees and hands work to them gradually. Add only enough "product shell" to make that visible: no auth, no profile, no settings.

---

## 1. Fixes (P0, in this order)

1. **Replay must respect the user's edits.** Today, if a trust level changes (e.g., "Refund up to $1k" moved from Do → Draft), the replayed sample still shows Brightwave as "Done · refund issued". Fix:
   - In every recorded run result, tag each final action with the `trust.id` it used.
   - Client side, recompute the status. If that action's trust level is now `draft`, the status becomes **Draft for you**. If it's now `ask`, the status becomes **Needs you** with the question "This action is set to Ask first. Go ahead?".
   - If any *answer* or *rule* differs from the recorded run, run only the affected cases live (fall back to the recorded result after 25 s).
2. **Answering a question settles its rule.** Using an `unsure` question's suggestion (or editing it) must set the related rule to `firm: true`. Today the proration rule stays "unsure" after it's answered, so readiness is stuck at "1 unconfirmed rule".
3. **Every "Missing" chip is clickable.** It scrolls to the item and highlights it. For a soft rule with no open question, show an inline `Confirm` / `Edit` on that rule.
4. **The questions panel never contradicts readiness.** Show "That's everything I needed" only when nothing is missing. Otherwise say "N things left: [chips]".
5. **Keeping a learned rule re-runs its source case**, the same as Teach does (use `resolvesCaseIds`). After Keep, replace `Drop` with `Undo`.
6. **Learned rules must be real resolutions, not "ask the owner".** A learned rule proposes what to *do* (e.g., "EUR invoice on a USD PO → convert at the invoice-date rate, then apply the normal tolerance"). If the AI genuinely has no safe suggestion, don't propose a learned rule. Leave the case as Needs you.
7. **Hard-stop cases are handoffs, not questions to the owner.**
   - Status: **Waiting · on Sana (Legal)**, plus the red `⚠ risk` tag. Card line: "Hard stop: handed to Legal. I won't reply or act."
   - The reply-deadline chip becomes `Reply owned by Legal` (grey). It no longer counts down.
   - The drawer shows the evidence and "Handed to Sana at 09:41" in the log. No "Teach it" box. Instead, a small `Override…` link opens the V1 refusal line: "I'll always stop on this — a person signs it off."
   - Apply the same pattern to the bank-detail fraud case in the invoice sample (Waiting · on vendor call-back, ⚠ risk).
8. **Hard stops are not path branches.** A check always runs; only the *stop* is conditional. In the path, show "Check vendor bank details" with no `only when` chip, and a red `stop if changed` chip.
9. **One message to the customer, not two.** If a case ends in a draft reply, don't also send a separate acknowledgment. Put the apology or acknowledgment inside the draft (the log line becomes "Folded the acknowledgment into the draft"). If the case is *Waiting*, send the acknowledgment on its own as before.
10. **Card summaries update after actions.** After `Approve`, the summary changes from "…awaiting approval" to "…approved · sent in a live run".
11. **The money slot on a card shows the amount at stake, labeled when it isn't the case amount.** For non-money jobs (e.g., feature requests), show `ARR $412k` in small grey text, or nothing. Never an unlabeled `$412,000.00`.
12. **The readiness label and percentage must agree.**
    - **Not ready:** any open conflict, or below 50%.
    - **Ready for a supervised run:** 50–89% with no conflicts.
    - **Ready to hand off:** 90% or more, with nothing missing.
    Also: when a stated exception contradicts a stated rule (e.g., "CEO requests are always high" vs the priority rules), classify the question as `conflict`, not `gap`.
13. **Copy leaks:** never show internal placeholders such as "typical time not given". Omit the field instead. Stop status chips wrapping in the drawer header (let the row wrap as a whole, or shorten to icon + word).
14. **`Accept all suggestions`** appears at the **top** of the questions panel as well as the bottom.
15. **Accessibility basics:** trust chips, rule rows and "Missing" chips are real `<button>`s with focus rings, and show a tooltip "Click to change" on hover.

---

## 2. Make it self-explanatory

### 2.1 Landing (Explain step)
Fill the empty lower half. Keep it calm, and don't turn it into a marketing page.
```
Explain a job once.
I'll turn it into a playbook an AI employee can run — then prove it on real-looking cases.

[ textbox ………………………………………………………… ] [Build playbook →]
No notes handy? Try a sample: [Vendor invoices (tidy)] [Refund requests (messy)]

How it works                                                     [▶ Take the 30-second tour]
① Explain            ② Fill gaps                     ③ Dry run
Paste notes, a       I draft the playbook and ask    I run it on 8 realistic cases,
Slack thread or SOP. only what I can't work out.     including 2 curveballs, and
                                                     learn from what I get wrong.
```

### 2.2 Product tour (coach marks)
- It auto-starts on the **first visit** only (remember this in localStorage, wrapped in try/catch). It's skippable at every step, and a `?` button in the header replays it.
- 5 steps, each one short sentence, pointing at the real UI:
  1. **Textbox:** "Describe a job the way you'd brief a new hire. Messy is fine."
  2. **Samples:** "Short on time? Try the messy one — it has conflicts and curveballs."
  3. **(on the playbook) Questions panel:** "I only ask what I can't infer. Each question has a suggested answer."
  4. **Trust columns:** "You decide what I do alone, what I draft, and what I always ask about."
  5. **(on the dry run) Status bar:** "Every case shows what I did, what I'm waiting on, and where I need you."
- Steps 3–5 show when the user first reaches those screens (not all at once on the landing page).
- Build it with a light library (e.g., `driver.js`) or a small custom popover. Don't add a heavy dependency.

### 2.3 Info icons (ⓘ) with hover/tap popovers
Each popover is one or two short lines.
| Where | Text |
|---|---|
| "Dry run" title | "A safe rehearsal: I work 8 realistic cases end to end. Nothing is sent or changed in real systems." |
| Done | "Finished within its trust level, with the end result checked." |
| Waiting | "Parked on a person or thing — an approver, a data pull, a reply, or a hard-stop handoff." |
| Draft for you | "Work is done; the final step needs your OK at this trust level. Review, edit or approve." |
| Needs you | "I'm stuck — a conflict, a gap, or something your notes never covered. Answer once and it becomes a rule." |
| Curveball tag | "A case your notes never mention. It tests whether I handle the unexpected safely." |
| Deadline chip | "The reply clock from your notes, started when the request arrived." |
| Trust columns header | "Do: I act alone. Draft: I prepare it, you approve. Ask first: I always check with a person." |
| Readiness | "How ready this playbook is to run unsupervised. Conflicts and unsure rules pull it down." |
| What I learned | "Rules I picked up from this run. Keep them and the playbook grows." |

---

## 3. A light product shell (only enough to show the bigger picture)

### 3.1 "Your AI employees" home
A simple roster page at `/` (the 3-step flow moves to `/employee/[id]`). It holds no account, profile or settings.
```
Handoff                                                         [?]
Your AI employees
┌────────────────────────┐ ┌────────────────────────┐ ┌───────────────┐
│ AP clerk               │ │ Refund desk            │ │  + Hand off a │
│ Vendor invoices        │ │ Refund requests        │ │    new job    │
│ ● Supervised run       │ │ ● Not ready            │ │               │
│ 10 rules · 8 cases run │ │ 9 rules · 2 conflicts  │ │               │
│ Last run: today        │ │ Last run: —            │ │               │
└────────────────────────┘ └────────────────────────┘ └───────────────┘
```
- The two samples are pre-seeded as employees in their *starting* state. Clicking one opens its flow at the right step.
- `+ Hand off a new job` opens the Explain step. When it's built, the playbook becomes a new card, named by the AI (e.g., "PM triage desk").
- Store everything in localStorage (wrapped in try/catch). `Start over` inside an employee resets only that employee, with Undo.
- Header on every page: `Handoff` (links home) · breadcrumb `Your AI employees / Refund desk` · the stepper · `?` (tour).

### 3.2 Step ④ "Hand off": the closing moment
After the dry run, a final CTA: `Hand off to an AI employee →` opens a short summary screen. It's a simulation: nothing goes live.
```
Refund desk is ready to start — supervised.
• Starts on Do / Draft / Ask as you set them
• First 20 real cases: everything comes to you for a quick OK
• Trust grows by action type: after 20 correct in a row, I'll suggest moving it up a level
• You'll see a daily digest: done · waiting · needs you · what I learned

[Download playbook (.md)]   [Back to your AI employees]
```
- This screen is where the **progressive autonomy** story lands. Keep it to one screen with one action.
- The employee card on the home page then shows "● Supervised" with a small "hand-off ready" check.

---

## 4. Build order (stop and show after each ⏸)
1. Fixes 1–15 (§1). ⏸
2. Landing "How it works" + info icons (§2.1, §2.3). ⏸
3. Product tour (§2.2). ⏸
4. AI employees home + routing + step ④ Hand off (§3). Re-record the sample fixtures if any outputs changed. ⏸ **(V3 complete. Ready to record.)**

## 5. V3 acceptance (final check before recording)
- Change any trust chip, re-run the sample, and the affected cards change status to match.
- Accepting every suggestion on the refund sample reaches **Ready to hand off**, with no stuck "unconfirmed" chip.
- Hard-stop cases show **Waiting · on Legal / vendor call-back ⚠ risk**, never a deadline countdown, never a Teach box.
- Keeping a learned rule re-runs its source case, and the playbook counter goes up.
- A first-time visitor gets the tour. Every status, tag and section has an ⓘ.
- The home page lists both samples plus any built employee. Hand off ends on the summary screen.
- No unlabeled amounts, no placeholder copy, no wrapping chips. Clean at 1440×900, usable on mobile.

## 6. Still out of scope
"Add more", "Ask someone else", SOP upload, real integrations, auth, profiles, settings, multi-user.
