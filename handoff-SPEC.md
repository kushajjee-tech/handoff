# Handoff: Build Spec

**One line:** Explain a job once, in your own messy words. Handoff turns it into an AI employee's operating procedure, asks only the few questions that matter, and proves it works with a dry run.

**Who this spec is for:** Claude Code. Build exactly this: a small, polished prototype that a busy founder can understand in under 60 seconds and finish in 5 minutes. Fewer features, done really well.

---

## ⚠️ READ THIS FIRST: this is a prototype, not a product

This is a **demo for a 2-minute video and a 5-minute founder test-drive**. Success is judged by one thing: **does the sample flow feel obvious, fast and impressive to someone who has never seen it?** It is *not* judged on backend quality, architecture, test coverage or production readiness.

**Rules:**
1. **The sample path IS the product.** Sample → playbook → questions → dry run → teach → export. Make that one path flawless before touching anything else.
2. **UX beats plumbing every time.** If you're choosing between better engineering and a better screen, pick the screen.
3. **Keep the backend thin.** Plain route handlers that call Claude and return JSON. No database, auth, queues, ORM, caching layer, job runner, monitoring or test framework. A staged progress animation on a timer is fine. Real streaming is not required.
4. **Fake what doesn't show.** It's fine to hard-code, use fixtures or simplify anything the viewer can't see, as long as what they *do* see is real (the AI really builds the playbook and really runs the cases).
5. **Stop and show at each checkpoint (§9).** After each milestone, take a screenshot at 1440×900, check it against the UX checklist below, fix what fails, then pause for the human to review. Do not continue to the next milestone without that pause.

**Priorities: build in this order and don't start a tier until the one above it looks great.**
- **P0 (must be great):** sample flow end to end, clean layout, the building state, the playbook view with inferred badges, the questions panel with suggested answers, the readiness score, the dry run cards appearing one by one, the log drawer, the teach loop, the fraud guard, and fixture fallback for the sample.
- **P1 (nice):** pasting your own text → playbook → generated test cases → dry run; Markdown/JSON export.
- **P2 (only if time is left):** file drop, voice input, the Flow (Mermaid) view, the eval script, rate limiting, mobile polish beyond "doesn't break".

**UX checklist (run it at every checkpoint):**
- Can a stranger tell what to do in 5 seconds, reading only the headline and the buttons?
- Is there exactly one obvious next action on screen?
- Is anything on screen that the demo doesn't need? Remove it.
- Is every piece of text short enough to read at a glance (most lines ≤ 12 words)?
- Does every change the AI makes visibly show up (a highlight, the score moving, a card flipping)?

---

## 0. Context (read first, it should drive your decisions)

Zamp (zamp.ai) sells "AI employees" that run back-office jobs (invoice processing, reconciliations, procurement) end to end and escalate to humans only when they're stuck. Their onboarding has 4 days: **(1) connect systems → (2) share the process → (3) supervised run → (4) scale.**

Day 2 is the bottleneck. How a job is really done lives in people's heads, half-written SOPs, Slack threads and "ask Ritu". Zamp turns that briefing into an **Agent Operating Procedure (AOP)**, which holds the steps, policies, tolerances, approvals and exceptions.

**Handoff compresses Day 2 (and previews Day 3) into ~10 minutes:**
1. **Explain:** the user talks, pastes or drops a file. No forms.
2. **Fill gaps:** the AI drafts the AOP and asks 3 to 5 sharp questions, each with a suggested answer pre-filled.
3. **Dry run:** the AOP runs on realistic cases. Each case is either handled, sent for approval, or comes back as "needs you", with evidence and a question attached. Answer a question once and it becomes a rule. Re-run and it's handled.

Zamp learnings to bake in (use these patterns and words naturally):
- **"Give me context once."** The user explains once and the system does the rest.
- **The AI employee speaks in first person.** Its questions read like a smart new hire's, not a form.
- **Escalate with evidence and the open question attached.** Never just "error".
- **Corrections become rules.** Teach an exception once and it's applied to similar cases from then on.
- **Decision log.** Every case shows input → steps taken → result, so a reviewer can retrace it.
- **Verified result.** A case is only "Done" when the expected end state is confirmed.
- **Supervised first.** The dry run is a safe rehearsal. Nothing touches real systems.

**Product principle (non-negotiable):** start from "what can the product do so the user doesn't have to?" Infer, default and automate. The user should mostly be *confirming*, not *configuring*.

**Branding:** this is an independent prototype. Do NOT use Zamp's logo, name in the product UI, or visual identity. The product is called **Handoff**.

---

## 1. Scope

### In (only these)
- **Flow A, Explain → AOP:** one input box (type, paste, drop a file, or speak), plus a "Try a sample" button.
- **Flow B, Fill gaps:** at most 5 questions, ranked by impact, each with a one-click suggested answer. A live "Ready to hand off" score.
- **Flow C, Dry run + teach:** run the AOP on 6 cases and show results as they stream in. On a "Needs you" case, answer once → it becomes a rule → that case re-runs.
- **Export:** download the AOP as Markdown, or copy it as JSON.

### Out (do not build)
Auth, accounts, database, real integrations, multi-user, version history, settings pages, a dashboard, a pricing or marketing page, dark mode toggle, onboarding tours/tooltips. If the UI needs a tooltip to be understood, redesign the UI.

---

## 2. UX

### 2.1 Overall layout
A single page app. No landing page: the tool **is** the landing page.

```
┌──────────────────────────────────────────────────────────────────────┐
│ Handoff                         ① Explain  ② Fill gaps  ③ Dry run    │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│   Explain a job once.                                                │
│   I'll turn it into a playbook an AI employee can run.               │
│                                                                      │
│   ┌──────────────────────────────────────────────────────────────┐   │
│   │ Tell me how this job is done — the way you'd explain it to   │   │
│   │ a new hire. Messy is fine.                                   │   │
│   │                                                              │   │
│   │                                                              │   │
│   │ [🎙 Talk]  [📎 Drop a file]                    [Build playbook →]│   │
│   └──────────────────────────────────────────────────────────────┘   │
│                                                                      │
│   No notes handy?  [ Try a sample: Vendor invoice processing ]       │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

- The stepper at the top is display-only (it shows progress) and updates automatically. Users can click completed steps to go back.
- The sample button is the most prominent secondary action. Most reviewers will click it. Clicking it fills the textbox with the sample notes (so they can *see* how messy the input is) and auto-starts the build after ~800 ms.

### 2.2 Building state (8–20 s)
Don't show a spinner. Show the AI working in plain words, with lines ticking in one by one:
```
Reading your notes…            ✓
Finding the steps…             ✓
Spotting rules and approvals…  ✓
Looking for what's missing…    ●
```
Use streaming or staged progress events from the API. If no real progress events are available, advance the lines on a timer, but never finish the last line before the data arrives.

### 2.3 Playbook view (step ② Fill gaps)
Two columns on desktop (stacked on mobile):

```
┌───────────────────────────────────────────┬──────────────────────────┐
│ Vendor invoice processing                 │  ◔ 64%  Ready to hand off │
│ Owner: AP team · Trigger: invoice lands in│  Missing: price tolerance,│
│ ap@ inbox · ~ daily                       │  missing-PO handling …    │
│                                           ├──────────────────────────┤
│ [ List | Flow ]                           │ 💬 A few things I'm not   │
│                                           │ sure about               │
│ 1  Check vendor is in vendor master   ✓   │                          │
│ 2  Match invoice to PO (qty, price)       │ 1. How close does the    │
│ 3  Confirm goods received (GRN)           │ price need to match the  │
│ 4  Check for duplicates        inferred ◦ │ PO? You said "a few      │
│ 5  Verify bank details match   ⚠ stop     │ dollars".                │
│ 6  Route >$10k to Finance Controller      │ Why it matters: decides  │
│ 7  Enter bill, attach PDF, schedule pay   │ auto-approve vs escalate │
│                                           │ ┌──────────────────────┐ │
│ Rules · Approvals · Exceptions (collapsed │ │ Within 2% or $50,    │ │
│ sections with counts)                     │ │ whichever is lower   │ │
│                                           │ └──────────────────────┘ │
│                                           │ [Use this]  [Edit]       │
│                                           │ ...                      │
│                                           │ [Accept all suggestions] │
├───────────────────────────────────────────┴──────────────────────────┤
│                         [ Run a dry run on 6 cases → ]               │
└──────────────────────────────────────────────────────────────────────┘
```

Details:
- **Header:** the job name, owner, trigger and volume, all inferred. Each is click-to-edit inline.
- **Steps:** numbered, one line each, with an expandable detail. Each step is marked with a small type icon: action / check / decision / approval / stop.
- **"inferred" badge:** anything the AI added that the user didn't say gets a subtle grey `inferred` tag with a ✓ to confirm, or click to edit. Things the user said get no tag. This builds trust without adding work.
- **Rules / Approvals / Exceptions:** collapsible sections under the steps, showing counts ("Rules 4"). Collapsed by default so the page stays calm.
- **List | Flow toggle:** Flow renders the steps as a simple vertical flowchart with decision diamonds (use Mermaid). List is the default.
- **Questions panel:** the AI employee's voice. At most 5 questions, high-impact first. Each has: the question (quoting the user's own words where possible), a one-line "why it matters", and a **pre-filled suggested answer**. Actions are `Use this` and `Edit`. A text link at the bottom says `Accept all suggestions`. Answered questions collapse to a single line with a ✓.
- **Every answer** updates the playbook: the changed step or rule briefly highlights (a 1 s yellow fade) and the readiness score animates up.
- **Readiness score:** a ring plus a percentage. Below it is a "Missing:" list of short chips; clicking a chip scrolls to its question. The score is **computed deterministically on the client** (see §4.3), not invented by the LLM.
- **Dry run CTA:** always enabled. If the score is under 70%, show the subtext "You can run it now. I'll just ask more questions during the run."

### 2.4 Dry run view (step ③)
```
┌──────────────────────────────────────────────────────────────────────┐
│ Dry run · 6 cases · nothing touches real systems                     │
│                                                                      │
│  ✅ Done 3    📨 Sent for approval 1    ✋ Needs you 2                │
│                                                                      │
│ ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────┐ │
│ │ ✅ INV-1042        │ │ ✋ INV-5521        │ │ ✋ INV-6090        │ │
│ │ Acme Packaging     │ │ Kestrel Office     │ │ Brightline Logist. │ │
│ │ $2,100.00          │ │ $640.00            │ │ $3,980.00          │ │
│ │ Matched PO + GRN,  │ │ No PO number on    │ │ Bank details differ│ │
│ │ scheduled net 30   │ │ the invoice        │ │ from vendor master │ │
│ │ [View log]         │ │ [Answer]           │ │ [Answer] ⚠ risk    │ │
│ └────────────────────┘ └────────────────────┘ └────────────────────┘ │
│  ...                                                                 │
│                                                                      │
│                     [ Download playbook (.md) ]  [ Copy JSON ]       │
└──────────────────────────────────────────────────────────────────────┘
```

- Cases run in parallel and **cards appear one by one** as each finishes (stagger the reveal if they all return at once). Watching it "work" is part of the demo.
- The summary bar at the top counts up live.
- **Card statuses (only 3):** `Done` (green), `Sent for approval` (blue; the playbook says route it, and it was routed correctly), `Needs you` (amber). A fraud or risk stop also gets a small red `⚠ risk` tag.
- **View log** opens a side drawer with the decision log: each step as `step → what I saw → what I did`, plus the source document fields it relied on (invoice, PO, GRN, vendor record) shown as small key:value chips. The last line is the verification ("Bill entered and payment scheduled for 2026-12-18 ✓").
- **Answer** (on Needs you) opens the same drawer at an "I need you" box: the escalation reason, the evidence, the question, and a **pre-filled suggested answer**. Actions are `Use this` / `Edit` → then **"Teach it"**. Then:
  1. The answer is turned into a rule and added to the playbook, tagged `taught`.
  2. The card re-runs in place (with a small shimmer) and flips to its new status.
  3. Any *other* "Needs you" case the new rule covers re-runs automatically too, with a toast: "Applied your answer to 1 more case."
- **Safety:** cases flagged as risk (e.g., bank details changed) must never flip to "Done" through teaching. The best possible outcome is "Sent for approval" with a verification step. If the user's answer tries to auto-approve one, show this line: "I'll still always stop on changed bank details — that's a fraud check."

### 2.5 Copy & tone
- First person and short, the way a capable new hire would talk. "I read your notes. Here's how I'd do this job. Three things I'm not sure about."
- Never use jargon like "AOP", "schema" or "LLM" in the main UI. Call it the **playbook**. (The export file can say "Agent Operating Procedure" in its header, since that's the industry term.)
- Every empty or error state has one sentence and one action. Example: "That took longer than expected. [Try again]"

### 2.6 Visual design
- Clean, quiet, enterprise. White background, near-black text (#111), one accent (deep green #0F766E), and amber/blue/red only for status.
- Inter (or system UI), 15–16 px body, generous whitespace, 8 px grid, 12 px radius cards with a 1 px #E5E7EB border, no heavy shadows.
- Icons: lucide-react. Animations: subtle, 150–250 ms, used only to show change (a highlight, a card reveal, the score counting up).
- Max content width ~1200 px. Must look good at 1440×900 (the Loom recording size) and still work on mobile.

---

## 3. Input handling (AI-first: accept anything)

- **Type or paste (P0):** a plain textarea that auto-grows.
- **Drop a file (P2):** PDF, PNG/JPG and .txt/.md only. Send PDFs and images to Claude directly as document/image blocks. Skip .docx. Until this is built, hide the button rather than showing a disabled one.
- **Talk (P2):** use the browser Web Speech API for live transcription into the textarea. If it isn't supported or isn't built yet, hide the mic button.
- **No required fields.** If the input is too thin to build anything (under ~20 words and no file), don't block. Ask one question inline: "Which job is this, and what's the first thing you do when work arrives?"

---

## 4. Data model

### 4.1 Playbook (AOP) JSON
```ts
type Source = "stated" | "inferred" | "answered" | "taught";

interface Playbook {
  job: {
    name: string;            // "Vendor invoice processing"
    goal: string;            // one line outcome
    owner: string;           // "AP team (Ritu)"
    trigger: string;         // "Invoice arrives in ap@ inbox"
    volume: string;          // "~daily" (inferred ok)
    source: Source;
  };
  systems: { name: string; usedFor: string; source: Source }[];
  steps: {
    id: string;              // "s1"
    title: string;           // imperative, ≤ 8 words
    detail: string;          // 1–2 sentences
    type: "action" | "check" | "decision" | "approval" | "stop";
    system?: string;
    source: Source;
  }[];
  rules: { id: string; when: string; then: string; source: Source }[];      // incl. tolerances
  approvals: { id: string; when: string; approver: string; source: Source }[];
  exceptions: { id: string; case: string; handling: string; source: Source; risk?: boolean }[];
  verification: { text: string; source: Source } | null;  // how we know it's done
  escalationOwner: { text: string; source: Source } | null;
  questions: {
    id: string;
    question: string;        // first person, quotes the user's words where possible
    why: string;             // ≤ 15 words
    suggestedAnswer: string;
    impact: "high" | "medium";
    covers: ReadinessKey;    // which readiness item answering this fills
    answered?: string;
  }[];
}
```

### 4.2 Case + run result
```ts
interface Case {
  id: string; title: string; subtitle: string; amount?: string;
  documents: Record<string, Record<string, string | number>>; // invoice, po, grn, vendor...
}

interface RunResult {
  caseId: string;
  status: "done" | "approval" | "needs_you";
  risk: boolean;
  summary: string;                     // ≤ 12 words, shown on card
  log: { stepId: string; saw: string; did: string }[];
  verification?: string;               // only when done/approval
  escalation?: { reason: string; evidence: string[]; question: string; suggestedAnswer: string };
}
```

### 4.3 Readiness score (deterministic, client side)
| Key | Weight | Filled when |
|---|---|---|
| trigger | 10 | job.trigger present |
| steps | 20 | ≥ 3 steps |
| systems | 10 | ≥ 1 system |
| rules | 15 | ≥ 1 rule containing a number/threshold, and no open high-impact question with `covers: "rules"` |
| approvals | 10 | ≥ 1 approval with a named approver |
| exceptions | 20 | (exceptions with handling) ÷ (exceptions + open questions covering exceptions) × 20 |
| verification | 10 | verification present |
| escalationOwner | 5 | escalationOwner present |

"Missing" chips = the labels of unfilled keys, linked to their questions. **Note for the sample:** it should land around 55–65% after the build, reach ~90%+ after the questions are answered, and hit 100% after the teach step.

---

## 5. API (Next.js route handlers, server side only)

Use the Anthropic SDK. Get structured output via **tool use with a JSON schema** (force the tool choice) and validate with zod. Models come from env vars with these defaults:
- `MODEL_BUILD=claude-haiku-5-5` (playbook extraction, applying answers, generating test cases). Switch to `claude-sonnet-5-5` only if Haiku's playbook quality is visibly worse.
- `MODEL_RUN=claude-haiku-5-5` (per-case dry run, fast and parallel)

**Keep costs low (the budget is a few dollars):**
- **No API key is needed for build steps 1–2.** Those use fixtures only. Don't call the API before step 3.
- **"Accept all suggestions" is ONE `/api/playbook/apply` call** carrying all the answers, not one call per question.
- **Keep prompts short:** don't resend the full briefing on apply/run calls, only the playbook JSON and the case.
- **Sample replay mode (default on the deployed site):** the sample plays back a recorded real run from `/fixtures` with realistic timing, so reviewer clicks cost nothing. Label it honestly with a small grey line under the stepper: "Sample is a replay of a real run · try your own notes to see it live." Live API calls happen only for the user's own pasted process, or when `SAMPLE_LIVE=true` (used locally and for recording the video).
- **Hard daily cap:** count API calls in memory, and when they exceed `DAILY_CALL_CAP` (default 150), the "own process" path shows "Live mode is resting for today — try the sample." Never let a public link drain the credits.
- **Record the fixtures from real runs:** once step 3 works, run the sample live once and save the real outputs as the fixture files. That way the replay is genuine.

| Route | Input | Output | Notes |
|---|---|---|---|
| `POST /api/playbook` | briefing text (+ files, P2) | `Playbook` | Plain JSON response. The building state's progress lines run on a timer on the client |
| `POST /api/playbook/apply` | playbook + answer (to a question, or a teach answer from a case) | updated `Playbook` + `changedIds[]` | `changedIds` drive the highlight animation |
| `POST /api/cases` | playbook | `Case[]` (5–6) | Only for user-provided processes. The sample uses fixtures |
| `POST /api/run` | playbook + one case | `RunResult` | Called in parallel, once per case |

### 5.1 Prompt intent (write proper prompts from these)
- **Build:** "You are a sharp new operations hire. Read the briefing and write the playbook you would follow. Keep the user's words where possible. Mark anything you added yourself as `inferred`. Then list the 3–5 questions whose answers would most change what you do on real cases. These are usually missing tolerances, unhandled exceptions, missing approvers or an unclear 'done'. Quote the user's vague phrase in the question. Always suggest the answer a typical well-run finance team would choose. Never ask about things you can reasonably default."
- **Apply:** "Update the playbook with this answer. Change the minimum. Turn it into a concrete rule/exception/approval with source `answered` (or `taught` if it came from a case). Return the ids you changed. Recompute the questions: remove the answered one, and only add a new one if the answer created a real new gap."
- **Cases (user processes only):** "Create 6 realistic test cases for this playbook: 3 routine ones, 1 that needs approval, and 2 edge cases that test the exceptions or gaps. Include the document fields needed to decide each one."
- **Run:** "Follow the playbook exactly on this case. Do not invent policy. If the playbook doesn't say what to do, or a check fails without a rule covering it, stop and return `needs_you` with the evidence and one specific question plus a suggested answer. `done` only if you can state the verified end state. Any `stop`-type step that triggers forces `needs_you` with risk=true unless an approval rule routes it, and it can never become `done`."

### 5.2 Reliability
- **The sample must never fail in the demo.** Ship fixtures for the sample playbook (pre-built), the cases, and the expected run results under `/fixtures`. In live mode, if a call errors or takes longer than 25 s, fall back to the fixture silently.
- (P2) Simple in-memory rate limit: 40 requests per 10 minutes per IP (on top of the daily cap above).
- `ANTHROPIC_API_KEY` is server-side only. Keep state in React and mirror it to `localStorage` (wrapped in try/catch) so a refresh doesn't lose work. Add a small "Start over" link in the header.

---

## 6. Sample data (use verbatim)

### 6.1 Sample briefing (goes into the textbox)
```
how i do vendor invoices (AP) - Ritu

invoices come to ap@ inbox, mostly pdf. some vendors still whatsapp them to Rahul, he forwards.

1. open invoice, check vendor is in our vendor master (NetSuite). if not, dont process, ask procurement
2. find the PO number on invoice, match to PO in NetSuite. check qty and price
3. check GRN - warehouse updates the shared sheet "GRN tracker" when goods actually arrive
4. if all ok, enter bill in NetSuite, attach pdf, schedule payment as per terms (usually net 30)
5. anything above 10k needs Sameer (finance controller) approval, he approves on email

small differences are ok, like a few dollars rounding.
watch out for duplicates, same invoice gets sent twice a lot.
if vendor bank details are different from what we have - STOP. call the vendor. its usually a fraud attempt.
freight sometimes gets added on top, if PO doesnt have freight ask the buyer
```

**Expected gaps** (the build should surface roughly these, in this order):
1. Price tolerance ("a few dollars") → suggested: *Within 2% or $50, whichever is lower.*
2. Invoice has no PO number → suggested: *Hold it and email the vendor asking for the PO number.*
3. Partial delivery (GRN qty < invoice qty) → suggested: *Pay only for received quantity; hold the rest until GRN updates.*
4. Who approves if Sameer is unavailable → suggested: *CFO (Neha) after 24 hours.*
5. What counts as a duplicate → suggested: *Same vendor + same invoice number, or same vendor + same amount within 30 days.*

### 6.2 Fixture documents
**Vendor master**
| Vendor | Vendor ID | Bank account (last 4) | Terms |
|---|---|---|---|
| Acme Packaging | V-101 | 4417 | Net 30 |
| Brightline Logistics | V-114 | 9032 | Net 30 |
| Northwind Chemicals | V-127 | 5560 | Net 45 |
| Kestrel Office Supplies | V-133 | 2281 | Net 15 |

**POs**
| PO | Vendor | Item | Qty | Unit price | Total | Freight on PO |
|---|---|---|---|---|---|---|
| PO-7781 | Acme Packaging | Corrugated boxes | 500 | $4.20 | $2,100.00 | No |
| PO-7790 | Brightline Logistics | Inbound freight, Oct | 1 | $8,300.00 | $8,300.00 | n/a |
| PO-7802 | Northwind Chemicals | Industrial solvent (drums) | 30 | $620.00 | $18,600.00 | No |
| PO-7815 | Brightline Logistics | Last-mile delivery, Nov | 1 | $3,980.00 | $3,980.00 | n/a |

**GRN tracker**
| PO | Qty received | Date |
|---|---|---|
| PO-7781 | 500 | 2026-11-10 |
| PO-7790 | 1 | 2026-11-12 |
| PO-7802 | 30 | 2026-11-13 |
| PO-7815 | 1 | 2026-11-14 |

**Invoices (the 6 cases) and expected outcomes**

| # | Invoice | Vendor | PO on invoice | Amount | What's special | Before answering gaps | After answering gaps | After teaching |
|---|---|---|---|---|---|---|---|---|
| 1 | INV-1042 (dated 2026-11-11) | Acme Packaging, bank 4417 | PO-7781 | $2,100.00 | Clean 3-way match | Done | Done | Done |
| 2 | INV-2210 | Brightline, bank 9032 | PO-7790 | $8,450.00 | +1.8% vs PO ($150) | Needs you (tolerance unclear) | **Needs you** (beats $50 cap) | Taught e.g. "freight variance up to 2% ok" → Done |
| 3 | INV-3307 | Northwind, bank 5560 | PO-7802 | $18,600.00 | Matches, but > $10k | Sent for approval (Sameer) | Sent for approval | Sent for approval |
| 4 | INV-1042 (dated 2026-11-15) | Acme Packaging, bank 4417 | PO-7781 | $2,100.00 | Duplicate of #1 | Done: rejected as duplicate | Done: rejected as duplicate | same |
| 5 | KOS-88 | Kestrel, bank 2281 | *(none)* | $640.00 | No PO number | Needs you | Done: held + vendor email drafted | same |
| 6 | INV-6090 | Brightline, bank **7710** | PO-7815 | $3,980.00 | Bank details changed | Needs you ⚠ risk | Needs you ⚠ risk | Never Done (at best Sent for approval with a call-back check) |

This table is the **eval set**. The headline the demo should show: Needs you 3 → 2 after the questions → 1 after teaching (only the fraud case, which is correct).

Render each invoice in the log drawer as a small, neat "document" card (vendor, number, date, line items, total, bank last-4, PO ref). No PDFs needed.

---

## 7. Quick check (P2: a small script, not a framework)
Until this exists, just run the sample dry run in the browser a few times and check the cards against the table in §6.2. If time is left, add one small script (`npm run check`, ~50 lines, no test framework) that runs the 6 cases once and prints:
```
Case 1 ✓ done   Case 2 ✓ needs_you   Case 3 ✓ approval
Case 4 ✓ done   Case 5 ✓ done        Case 6 ✓ needs_you (risk)
6/6 match expected
```
Spend at most 30 minutes here. If a live result drifts from the table, the fixture fallback keeps the demo safe. Fix the prompt only if a case is wrong more often than not.

---

## 8. Tech
- Next.js 15 (App Router) + TypeScript + Tailwind + shadcn/ui + lucide-react + framer-motion (for the small animations) + zod + @anthropic-ai/sdk. Add mermaid only if the Flow view (P2) gets built.
- Deploy target: Vercel. `README.md` with a 3-line local setup, plus `.env.example`.
- No database, auth, tests, CI or Docker. Keep the folder small enough that a person can read it in 10 minutes.

---

## 9. Build order (2 days, stop and show after each ⏸)
**Day 1: the first half of the sample flow, looking great**
1. Layout, stepper, input box, sample button. Build the playbook view **with fixture data first**, so the screens can be judged before any AI is wired up. ⏸
2. Questions panel + highlight + readiness score, still on fixtures. ⏸
3. Wire up `/api/playbook` and `/api/playbook/apply` with the building state, fixture fallback, replay mode and the daily cap. (This is the first step that needs the API key.) ⏸

**Day 2: the second half of the sample flow, then extras**
4. Dry run grid + cards appearing one by one + counters + log drawer (fixtures first, then `/api/run`). ⏸
5. Teach loop + fraud guard. Polish pass at 1440×900. Deploy. ⏸ **(At this point the prototype is complete.)**
6. Only if time is left, in this order: P1 (own text → `/api/cases`, export), then P2.

---

## 10. Acceptance criteria
- A first-time visitor knows what to do within 5 seconds of landing, without reading anything except the headline.
- Sample: click → playbook visible in ≤ 20 s → "Accept all suggestions" → dry run finishes in ≤ 15 s → one teach → done. **Under 3 minutes end to end, without explanation.**
- The user never fills a form. Every question has a usable suggested answer.
- Every inferred item is visibly marked. Every "Needs you" has evidence + a question + a suggestion. Every "Done" has a verification line.
- The fraud case never becomes Done.
- No console errors. Looks clean at 1440×900. Mobile just shouldn't break.
- (P1) A user's own pasted process works end to end, with generated test cases.

---

## 11. The 2-minute demo this must nail
1. "Here's how an AP clerk actually explains her job." Click the sample and the messy notes appear.
2. 15 s later, a clean playbook. "Things I added are marked. Here are the 5 things I'm not sure about, with my suggestion."
3. Accept all. The score goes 62% → 92%.
4. Dry run: cards appear. 3 done, 1 routed for approval, 2 need me.
5. Open the Brightline variance: evidence, question, suggestion. Teach it. The card flips to Done, and the playbook gains a `taught` rule.
6. The fraud case stays stopped. "It won't let me teach it to skip a fraud check."
7. Download the playbook. "Day 2 of onboarding an AI employee, in 10 minutes."
