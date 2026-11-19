# Handoff

Explain a job once, in your own messy words. Handoff turns it into a living playbook (goal, typical path with branches and waits, rules with who said them, hard stops, people, what it may do on its own, deadlines), asks the few questions that matter — conflicts first — and proves it with a dry run you can teach. Two samples: vendor invoices (tidy) and refund requests (messy).

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev
```

**Sample replay.** The sample plays back recorded real runs from `/fixtures` (build, answers, dry runs, teaching), so reviewer clicks cost nothing. Set `SAMPLE_LIVE=true` to run it live. Edited answers always go live.

**Check and re-record** (dev server running): `npm run check` runs both samples' dry runs live and compares every case with the expected statuses (handoff-SPEC-v2 §5.2 / §5.3), recording nothing. `npm run record -- --sample refund` re-records a sample (best of 3 builds against the spec checklist, then answers); add `--runs` to re-record its dry runs and teaches. `BASE_URL` defaults to `http://localhost:3000`.

**Live calls** (your own notes, edited answers) use `MODEL_BUILD` / `MODEL_RUN` (default `claude-haiku-5-5`) and stop for the day after `DAILY_CALL_CAP` calls. A taught answer can never turn a fraud or security stop into "done", and answers that would weaken one are not added to the playbook.

## Product shell (routes)

| Route | What it is |
|---|---|
| `/` | Overview: KPIs, 7-day chart, what needs you, recent activity (seeded numbers carry a "Sample data" tag) |
| `/employees` | Your AI employees (the two samples are pre-seeded in their starting state) |
| `/employee/new`, `/employee/[id]` | The 4-step flow: Explain → Fill gaps → Dry run → Hand off |
| `/inbox`, `/runs`, `/briefings`, `/playbooks`, `/activity` | Cross-employee views built from real localStorage data |
| `/integrations`, `/settings`, `/profile` | Finished-looking placeholders ("Not in this prototype") |

Everything lives in localStorage (`handoff:org:v1` for employees, runs and activity; `handoff:flow:<id>` per employee).
Deep links: `?step=playbook|dryrun`, `?case=<id>` (opens that case's drawer), `?tour=1`.

## Seed data

On first load both samples are employees with one stored dry run (`fixtures/seed-runs.json`, built from the replay
recordings by `node scripts/build-seed.mjs` with the dev server running). The AP clerk is already supervised, with
simulated history for "earned autonomy". The org key is `handoff:org:v2`; clear `handoff:*` in localStorage to reseed.
