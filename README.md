# Handoff

Explain a job once, in your own messy words. Handoff turns it into a living playbook (goal, typical path with branches and waits, rules with who said them, hard stops, people, what it may do on its own, deadlines), asks the few questions that matter — conflicts first — and proves it with a dry run you can teach. Two samples: vendor invoices (tidy) and refund requests (messy).

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY
npm run dev
```

**Sample replay.** The sample plays back recorded real runs from `/fixtures` (build, answers, dry runs, teaching), so reviewer clicks cost nothing. Set `SAMPLE_LIVE=true` to run it live. Edited answers always go live.

**Check and re-record** (dev server running): `npm run check` runs both samples' dry runs live and compares every case with the expected statuses (handoff-SPEC-v2 §5.2 / §5.3), recording nothing. `npm run record -- --sample refund` re-records a sample (best of 3 builds against the spec checklist, then answers); add `--runs` to re-record its dry runs and teaches. `BASE_URL` defaults to `http://localhost:3000`.

**Live calls** (your own notes, edited answers) use `MODEL_BUILD` / `MODEL_RUN` (default `claude-haiku-5-5`) and stop for the day after `DAILY_CALL_CAP` calls. Each visitor is also limited to `IP_CALL_LIMIT` model calls per 10 minutes (default 40), and request bodies over 400 KB are rejected. Both limits live in memory, per server instance; the API key never leaves the server. A taught answer can never turn a fraud or security stop into "done", and answers that would weaken one are not added to the playbook.

## Routes (v4.1: one job, one journey)

| Route | What it is |
|---|---|
| `/` | Home: the problem, the start box (samples start building at once), how it works, the example employees |
| `/employees` | AI employees (same cards as Home) |
| `/employee/[id]` | Practice · Playbook · Trust (Trust only once Supervised). Not-ready employees keep the 4-step stepper |
| `/inbox` | "Needs you": every case, draft and trust suggestion waiting on a decision |
| `/account` | One read-only page: profile and workspace details (opened from the avatar menu) |

`/runs`, `/briefings`, `/playbooks`, `/activity` redirect to `/employees`; `/integrations` and `/employee/new` redirect to `/`; `/settings` and `/profile` redirect to `/account`.

Everything lives in localStorage (`handoff:org:v3` for employees, runs and history; `handoff:flow:<id>` per employee).
Deep links: `?tab=practice|playbook|trust`, `?case=<id>` (opens that case's drawer).

## Seed data

On first load both samples are employees with one stored practice run (`fixtures/seed-runs.json`, built from the replay
recordings by `node scripts/build-seed.mjs` with the dev server running). The AP clerk is already supervised, with
simulated history for "earned autonomy". Clear `handoff:*` in localStorage to reseed.
