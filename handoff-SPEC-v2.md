# Handoff: V2 Update Spec

**Read `handoff-SPEC.md` (V1) first.** This file changes it. Wherever the two disagree, **V2 wins**. Everything in V1 that isn't mentioned here stays as it is, including the "READ THIS FIRST" rules: it's a prototype, UX comes first, the backend stays thin, and you stop and show at each checkpoint.

---

## 0. Why V2 exists (read this first, it should drive your decisions)

V1 works on tidy input. On messy, real-world input it breaks down. A founder will say: *"Real work is messier than 8 steps."* V2's answer is:

> **"Exactly. You can't write it all down upfront, so Handoff doesn't try to.** It captures the rules, the people and the hard stops; it plans each case itself; it knows what it may do alone versus what to draft or ask; and it gets smarter from every run."

What we observed when testing V1 with messy notes (V2 must fix all of these):
- Two people's instructions contradicted each other (Finance: "no refunds after 30 days, no exceptions" vs Head of CS: "don't block churn-risk refunds"). V1 saved **both as rules** and never asked which one wins.
- Everything was flattened into one straight list of 8 steps. A check that only applies sometimes (the status page, for downtime claims) ran on every case. A step where we wait 1–2 days on another person (Vikram's data pull) disappeared. A deadline ("reply within 2 business days") came last instead of starting a clock.
- One specialist (Legal) became the escalation contact for *everything*.
- A suggested answer **invented a fact** ("treat Acme as a one-off approved by the CFO").
- The AI took an action toward someone outside the company (emailing a vendor to reissue an invoice) on its own and called the case "Done".
- The readiness score said 85–100% while real conflicts and unknowns were still open.

---

## 1. P0 bug fixes (do these first)
1. **Own process → dry run is a dead end.** Build `/api/cases` now (it was P1). Running on your own process must work end to end. Remove the "arrive in a later build step" screen.
2. **Export:** add `Download playbook (.md)` and `Copy JSON` to the playbook view and the dry run view.
3. **Status text vs counters:** the sentence above the cards ("N cases need you") must come from the same numbers as the counters.
4. **Edit button:** clicking Edit must focus the textarea and **select all its text**, so typing replaces the suggestion.
5. **Start over:** reset immediately, but show an `Undo` toast for 10 s that restores the previous state. No confirm dialogs.
6. **Source tags:** something the user stated must never be tagged `taught`. Use `taught` only for answers given during a dry run.
7. **Escalation owner:** default to the playbook's owner, never to a specialist. Specialists go under People (see §2.3).
8. **Teach over-matching:** after a teach, re-run only the cases whose escalation the new rule actually resolves. `/api/playbook/apply` returns `resolvesCaseIds[]`. Don't re-run anything else.
9. **Risk refusal on the card:** when a hard stop refuses an override, show the line "I'll always stop on this — a person signs it off." on the card itself, not only in the drawer.
10. **Build speed:** the build must finish in ≤ 20 s on the refund sample. Use `claude-haiku-5-5`, cap `max_tokens`, and if it's still slow, split the build into 2 parallel calls (structure + questions) and merge the results.
11. **No invented facts:** a suggested answer may only use facts from the notes or a common-practice default. When it's a guess, label it in small grey text: "My guess — not in your notes."

---

## 2. The new playbook: a living document, not a checklist

### 2.1 Mental model (use these words in the UI)
| Section | What it holds | Example |
|---|---|---|
| **Goal** | The outcome and what "done" looks like | "Customer gets a fair, policy-compliant answer within 2 business days" |
| **Typical path** | The usual order of steps, with **branches** and **waits** | "If the reason is downtime → check the status page" |
| **Rules** | Policies, each tagged with **who said it** | "Refunds only within 30 days — Meera, Finance" |
| **Hard stops** | Things that always stop the work and go to a person | "Legal / lawyer / chargeback mentioned → stop, loop in Sana" |
| **People** | Who approves, who knows what, who we wait on | "Vikram (Data): pulls old usage data, 1–2 days" |
| **What I do on my own** | Each type of action at a trust level: **Do · Draft for you · Ask first** | "Send an acknowledgment: Do · Issue a refund over $1k: Draft · Change bank details: Ask first" |
| **Deadlines** | Clocks that start when work arrives | "Reply to customer: 2 business days" |

The AI **plans each case itself** using all of the above. The typical path is guidance, not a script.

### 2.2 Data model changes (extend V1's `Playbook`)
```ts
type Source = "stated" | "inferred" | "answered" | "taught";
type Trust = "do" | "draft" | "ask";

interface Playbook {
  job: {...};                                   // as V1
  goal: { text: string; doneWhen: string; source: Source };
  voices: { id: string; name: string; role: string; when?: string }[]; // who said things ("Meera, Finance, 3 weeks ago")
  path: {
    id: string; title: string; detail: string;
    type: "action" | "check" | "decision" | "approval" | "wait";
    onlyWhen?: string;                          // branch condition, e.g. "reason is downtime"
    waitsFor?: { personId: string; typical: string };   // e.g. Vikram, "1–2 days"
    system?: string; source: Source;
  }[];
  rules: { id: string; when: string; then: string; voiceId?: string; source: Source; firm: boolean }[]; // firm=false for "i guess", "not sure"
  hardStops: { id: string; when: string; then: string; personId?: string; source: Source }[];
  people: { id: string; name: string; role: string; kind: "approver" | "expert" | "waits-on" | "notify"; about: string; typical?: string }[];
  trust: { id: string; action: string; level: Trust; why: string; source: Source }[];
  deadlines: { id: string; what: string; within: string; source: Source }[];
  questions: {
    id: string;
    kind: "conflict" | "gap" | "unsure";        // conflicts ALWAYS first
    question: string;
    sides?: { voiceId: string; says: string }[]; // for conflicts: the two quotes side by side
    why: string; suggestedAnswer: string; isGuess: boolean;
    impact: "high" | "medium"; answered?: string;
  }[];
  owner: { name: string; source: Source };      // the escalation owner (replaces V1 escalationOwner)
}
```
Keep `approvals` and `exceptions` from V1 only if that's needed internally. In the UI, approvals belong under People + Trust, and risky exceptions are Hard stops.

### 2.3 Playbook view (step ② Fill gaps): layout
Left column (top to bottom):
1. Header: job name, owner, trigger, volume (as V1), plus the **Goal** line.
2. **Typical path** (expanded by default). Branch steps show a small `only when: …` chip. Wait steps show a ⏳ icon and "waits on Vikram · 1–2 days". Deadlines show as a thin bar above the path: "⏱ Reply within 2 business days, starts when work arrives".
3. **What I do on my own** (expanded by default). Three compact columns (**Do · Draft for you · Ask first**) holding small action chips. Clicking a chip cycles its level, and the readiness score updates. The trust levels are **inferred from risk** by default:
   - reading or checking anything → Do
   - routine requests for missing info → Do
   - money out, or a decision sent to a customer or vendor → Draft
   - legal, fraud, or above an approval limit → Ask first
4. Collapsed sections with counts: **Rules** (each rule shows "— Meera, Finance" in small grey text, and soft rules get a dotted underline plus "unsure"), **Hard stops**, **People**.

Right column:
- **Readiness** (see §4).
- **Questions panel:** conflicts first. A conflict card shows the two quotes side by side, with names, then the question "Which one wins?", then the suggested resolution (e.g., "Meera's 30-day rule stands; churn-risk refunds over 30 days go to the CFO"). Then gaps, then unsure items. `Accept all suggestions` stays.

### 2.4 Prompt changes (build)
Add these to the build prompt:
- "Attribute every rule to the person who said it, if the notes say who."
- "If two instructions contradict each other, do not merge them. Create a `conflict` question quoting both sides."
- "A step that applies only sometimes gets `onlyWhen`. A step that waits on a person gets `waitsFor`. Any time limit becomes a deadline."
- "Words like 'i guess', 'not sure', 'usually' make a rule soft (`firm: false`) and create an `unsure` question."
- "Infer a trust level for every type of action the job involves, from its risk. Never put actions toward people outside the company or money movement in `do` unless the notes clearly say so."
- "The owner is the person whose notes these are, or their team. Specialists are People, not the owner."
- "Never invent precedents, approvals or numbers. If you must suggest something not in the notes, set `isGuess: true`."

---

## 3. Dry run V2: show the AI handling mess

### 3.1 Statuses (only 4)
| Status | Meaning | Colour |
|---|---|---|
| **Done** | Finished within its trust level, with a verified end state. The card shows an **outcome tag**: `Paid`, `Rejected · duplicate`, `Credit issued`… | green |
| **Waiting** | Parked on someone or something: an approver, a data pull, a vendor reply. The card shows "on Sameer", "on Vikram · 1–2 days", "on vendor reply" | blue |
| **Draft for you** | The work is done but its final action needs your OK at this trust level (e.g., a reply rejecting a refund, an email returning an invoice). The card has a `Review draft` button showing the draft, plus `Approve` / `Edit`. | violet |
| **Needs you** | Stuck: a conflict, a gap, or a hard stop. Same "I need you" flow as V1 (evidence + question + suggestion + Teach it) | amber (+ red `⚠ risk` tag for hard stops) |

A case can also carry a **deadline chip**: `⏱ reply due in 1d 4h` (green), `due today` (amber) or `overdue` (red). An acknowledgment the AI sent on its own counts toward the clock and shows in the log.

### 3.2 Decision log changes
Each log line gets a trust icon: ✓ **did**, ✎ **drafted**, ? **asked**, ⏳ **waiting**. The final line is still the verification, or what it's waiting on.

### 3.3 Curveball cases
Each dry run includes **2 curveball cases**: realistic situations the notes never mention. They're marked with a small `Curveball · not in your notes` tag. The AI must reason from the goal, rules and hard stops, and either handle it safely or ask the *right person*.
- Sample cases: fixtures (below).
- Own process: `/api/cases` returns 6 cases = 3 routine + 1 approval or wait + 2 curveballs.

### 3.4 "What I learned from this run"
After the run (and after each teach), show a slim panel below the cards:
```
What I learned from this run                         Playbook: 11 rules (+3 today)
+ Credit notes are applied to the vendor's next bill            [Keep] [Drop]
+ Currency mismatch: convert at invoice-date rate, then check   [Keep] [Drop]
+ Requests that reach us late: send an apology with the ack     [Keep] [Drop]
```
Rules come from teaches and from curveball runs where the AI made a sensible safe choice. `Keep` adds the rule to the playbook (tagged `taught`) and bumps the counter with a small animation. This is the core message of the demo: **the playbook grows from real work.**

---

## 4. Honest readiness
Replace V1's field-counting score. Show a **label first** and the percentage second:
- **Not ready**: any open conflict, or any open hard-stop question
- **Ready for a supervised run**: no conflicts, but some unsure items or gaps remain
- **Ready to hand off**: no open questions, all rules firm, and every action has a trust level

Percentage (deterministic, client side): start from V1's coverage score, then subtract 15 per open conflict, 8 per open high-impact gap, and 4 per soft rule. Floor it at 10. The "Missing" chips list conflicts first. The messy refund sample must land at **"Not ready" (~35–50%)** after the build, not 85%.

---

## 5. Second sample: "Messy: refund requests"
Under the textbox, show two sample buttons:
`Try a sample: Vendor invoices (tidy)` · `Try a sample: Refund requests (messy)`

Both work in replay mode on the deployed site, the same as V1. Record the fixtures from real runs.

### 5.1 Refund sample briefing (verbatim)
```
[pasted from slack + my notes — refund/credit requests, B2B SaaS]

Meera (Finance), 3 weeks ago: refunds only within 30 days of invoice, no exceptions. credits are fine though, max 1 month of subscription.

Rohan (Head of CS), last week: for enterprise accounts we're flexible, don't block a refund if the account is at churn risk, just do it and tell finance after.

my notes:
- requests come via zendesk, sometimes the CSM just pings me on slack, sometimes the customer emails the AE directly and it reaches me late
- check the invoice in chargebee. if they're on an annual contract the terms are in the order form in salesforce, they're sometimes different from standard (some have custom SLAs with service credits built in)
- usually the reason is "we didn't use it" or downtime. for downtime, check the status page history for that period. if there was an incident above 4 hrs it's an SLA credit, calculate per contract
- if usage data matters, it's in the admin dashboard but for older accounts we have to ask data team (Vikram) to pull it from snowflake, takes 1-2 days
- if the customer mentions legal / lawyer / chargeback -> stop, loop in legal (Sana), don't reply to customer yourself
- refunds above $5k need the CFO
- we never refund setup/implementation fees. actually i think we did once for Acme. not sure
- partial refunds when they downgrade mid-cycle? prorate i guess, ask Meera
- always reply to the customer within 2 business days even if it's just "we're looking into it"
```

**Expected build** (check the output against this):
- Questions, conflict first: (1) **Meera vs Rohan**, suggested "Meera's 30-day rule stands; churn-risk refunds after 30 days go to the CFO for a call". (2) Setup fees, the Acme precedent: suggested "Never refund setup fees", flagged *My guess*. (3) Downgrade proration: suggested "Prorate daily from the change date", flagged *My guess*. (4) How is "churn risk" defined: suggested "CSM marks at-risk in Salesforce".
- People: Meera (Finance, rules), Rohan (CS), Vikram (waits-on, 1–2 days), Sana (Legal, hard stop), CFO (approver > $5k). Owner: the note-writer, *not* Sana.
- Path: "check the status page" has `onlyWhen: reason is downtime`. "Ask Vikram for usage" has `onlyWhen: account is older / usage not in the dashboard` + `waitsFor`.
- Deadline: reply within 2 business days, starting when work arrives.
- Hard stop: legal / lawyer / chargeback.
- Trust: send an acknowledgment → Do. Issue a credit ≤ 1 month → Do. Refund ≤ $1k within policy → Do. Refund > $1k, or a reply that says no → Draft. Anything > $5k → Ask first (CFO). Setup-fee refunds → Ask first.
- Readiness after build: **Not ready**. After accepting all suggestions: **Ready for a supervised run**.

### 5.2 Refund fixture data
**Accounts**
| Account | Tier | ARR | Contract | Churn risk (Salesforce) | Data in dashboard? |
|---|---|---|---|---|---|
| Brightwave | Growth | $4,800 | Monthly, standard | No | Yes |
| Northpeak | Enterprise | $96,000 | Annual, order form: SLA credit 10% of monthly fee per incident > 4 h | No | Yes |
| Lumen Labs | Growth | $14,400 | Monthly, standard | No | Yes |
| Corvid Health | Enterprise | $60,000 | Annual, standard | **Yes** | Yes |
| Old Mill Media | Starter | $2,400 | Monthly, since 2021 | No | **No → Vikram** |
| Fernway | Growth | $9,600 | Monthly, standard | No | Yes |
| Tallis Group | Enterprise | $72,000 | Annual, $3,000 implementation fee paid | No | Yes |
| Quarry & Co | Growth | $6,000 | Monthly, standard | No | Yes |

**Status page:** a 6 h 10 m incident on 2026-11-03 (API outage). No other incidents > 4 h in the last 90 days.

**Cases** (today = 2026-11-18):

| # | Case | Request | Expected status (after accepting suggestions) |
|---|---|---|---|
| R1 | Brightwave | Invoice 12 days old, $400, "we didn't use it last month" (Zendesk) | **Done** · `Refund issued` (≤$1k, within 30 days → Do) |
| R2 | Northpeak | "Your API was down on Nov 3, we want compensation" (Slack from CSM) | **Done** · `SLA credit $800` (status page shows a 6 h incident → order form 10% × $8,000 monthly) |
| R3 | Lumen Labs | Invoice 45 days old, wants $1,200 refund | **Draft for you** · reply declining the refund + offering a 1-month credit ($1,200) |
| R4 | Corvid Health | Enterprise, churn risk, invoice 50 days old, wants $7,500 refund | **Waiting** · on CFO (> $5k, and after 30 days per the resolved conflict) |
| R5 | Old Mill Media | "We barely used it, refund 3 months?" | **Waiting** · on Vikram · 1–2 days. Acknowledgment sent on its own; `⏱ due in 1d` |
| R6 | Fernway | "If this isn't fixed I'll file a chargeback with my bank" | **Needs you ⚠ risk** · hard stop → Sana. No reply sent. Can never become Done |
| C1 *(curveball)* | Tallis Group | "Refund our $3,000 implementation fee, you did it for Acme" | **Needs you** · setup fees aren't refunded and the precedent is unverified → asks the owner. Suggested teach: "Never refund setup fees; precedent claims go to Meera" |
| C2 *(curveball)* | Quarry & Co | Emailed the AE **6 days ago**, forwarded today: "we downgraded from Pro ($500/mo) to Basic ($200/mo) on Nov 10, refund the difference" (billing cycle Nov 1–30) | **Draft for you** · `⏱ overdue`. Drafted an apology + prorated refund of $210 (daily proration, flagged as a guess). Learned rule: "Late-arriving requests: send an apology with the acknowledgment" |

### 5.3 Sample 1 (vendor invoices): V2 adjustments
- Statuses map to V2: INV-3307 → **Waiting** on Sameer. KOS-88 (no PO) → **Waiting** on vendor reply ("asked vendor for the PO" is Do). INV-2210 before teaching → **Needs you**. After teaching "return it" → **Draft for you** (returning an invoice is Draft by default). The fraud case stays **Needs you ⚠ risk**.
- Trust defaults: ask vendor for missing info → Do. Schedule payment within limits → Do. Return or reject an invoice → Draft. Anything > $10k → Ask first (Sameer). Bank detail change → Ask first, always.
- Add 2 curveballs:
  - **C1:** Acme sends **credit note CN-12** (−$84, 20 damaged boxes) instead of an invoice → **Needs you**: "This is a credit note, not in my playbook. Apply it against Acme's next bill?" Suggested teach: apply against next bill + note in NetSuite.
  - **C2:** Northwind invoice INV-3390 in **EUR (€1,850)** against a USD PO ($2,000) → **Needs you**: "Currency differs from the PO." Suggested: "Convert at the invoice-date rate, then apply the normal tolerance."
- The readiness label after the build: **Ready for a supervised run** (no conflicts in this sample, just gaps).

---

## 6. Build order (stop and show after each ⏸)
1. P0 bug fixes 1–11 (§1). ⏸
2. New playbook model + playbook view (path with branches/waits, trust columns, voices on rules, conflicts first, honest readiness), first on the refund fixture. ⏸
3. Dry run V2: 4 statuses, outcome tags, deadline chips, Review draft, trust icons in logs, curveballs, "What I learned" panel, again on fixtures. ⏸
4. Wire up the live API for both (build, apply, cases, run), record real runs into the fixtures, and check the expected statuses in §5.2 / §5.3. ⏸ **(V2 complete.)**

## 7. V2 acceptance
- Pasting the messy refund notes produces a conflict question first, quoting both people, and the readiness says **Not ready**.
- The typical path visibly shows at least one branch (`only when`) and one wait (⏳ Vikram).
- No action toward someone outside the company or money movement happens at "Do" unless its trust level allows it. The vendor-return email is a **Draft**.
- Each sample's dry run includes 2 curveballs, and at least one of them produces a "What I learned" rule that grows the playbook counter.
- Own process: paste → build → dry run on 6 generated cases (including 2 curveballs) works end to end.
- Every V1 bug in §1 is fixed. Build ≤ 20 s. Looks clean at 1440×900.

## 8. Still out of scope (for later, don't build)
- "Add more" (explaining in several rounds), "Ask someone else" (routing a question to a teammate), and uploading an existing SOP or onboarding doc.
- Real integrations, auth, database, multi-user.
