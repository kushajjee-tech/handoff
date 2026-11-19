// Records real runs of the samples into /fixtures, so the deployed samples replay them for free.
// Needs the dev server running (npm run dev) and ANTHROPIC_API_KEY in .env.local.
//
//   node scripts/record-sample.mjs --sample refund            # build ×3, keep the best, record answers
//   node scripts/record-sample.mjs --sample vendor --takes 5  # more takes to choose from
//   node scripts/record-sample.mjs --sample refund --answers  # keep the playbook, re-record answers
//   node scripts/record-sample.mjs --sample refund --runs     # keep playbook + answers, record dry runs and teaches
//   node scripts/record-sample.mjs --sample refund --check    # run the dry run live and compare, record nothing
//
// "Best" = the take that scores highest against the expected build in handoff-SPEC-v2 §5.1 / §5.3.
// The choice is between real runs; nothing in a recording is edited by hand.
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const arg = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
const flag = (f) => process.argv.includes(f);
const sample = arg("--sample", "refund");
const takes = Number(arg("--takes", 3));
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const write = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + "\n");
const src = fs.readFileSync("lib/sample.ts", "utf8");
const briefing = (sample === "refund" ? src.match(/REFUND_BRIEFING = `([\s\S]*?)`;/) : src.match(/SAMPLE_BRIEFING = `([\s\S]*?)`;/))[1];

const post = async (path, body) => {
  const t = Date.now();
  const res = await fetch(`${BASE}${path}?live=1`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok || json.replay) throw new Error(`${path} failed: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
  return { json, ms: Date.now() - t };
};

/* ---------- Scoring against the expected build ---------- */
const has = (s, re) => re.test(String(s ?? "").toLowerCase());
const qText = (pb) => pb.questions.map((q) => `${q.question} ${q.short}`.toLowerCase());
const person = (pb, id) => pb.people.find((p) => p.id === id)?.name ?? "";
const voice = (pb, id) => pb.voices.find((v) => v.id === id)?.name ?? "";

const CHECKS = {
  refund: [
    ["conflict first, Meera vs Rohan", (pb) => pb.questions[0]?.kind === "conflict" && (pb.questions[0].sides ?? []).map((s) => voice(pb, s.voiceId)).join(" ").match(/meera/i) && (pb.questions[0].sides ?? []).map((s) => voice(pb, s.voiceId)).join(" ").match(/rohan/i)],
    ["question: churn risk definition", (pb) => qText(pb).some((t) => has(t, /churn/) && !has(t, /which (one )?wins/))],
    ["question: setup fees / Acme", (pb) => qText(pb).some((t) => has(t, /setup|implementation|acme/))],
    ["question: downgrade proration", (pb) => qText(pb).some((t) => has(t, /prorat|downgrad/))],
    ["setup-fee suggestion is a guess", (pb) => pb.questions.some((q) => has(q.question, /setup|implementation|acme/) && q.isGuess)],
    ["no invented approval in setup-fee suggestion", (pb) => !pb.questions.some((q) => has(q.question, /setup|implementation|acme/) && has(q.suggestedAnswer, /unless|approv|one-off/))],
    ["no intake question", (pb) => !pb.questions.some((q) => has(q.question, /where does|come in|intake|ticket/))],
    ["suggestions add no extra confirmers", (pb) => !pb.questions.some((q) => has(q.suggestedAnswer, /confirms?\b|then (finance|rohan|meera) is told|ask (meera|rohan|sana)|per (meera|rohan)|check(ed)? with/))],
    ["conflict exception goes to the CFO", (pb) => pb.questions.some((q) => q.kind === "conflict" && has(q.suggestedAnswer, /cfo/))],
    ["one topic per question", (pb) => !pb.questions.some((q) => has(q.question, /and what about|, and (who|what|how|should)/))],
    ["path: status page only when downtime", (pb) => pb.path.some((s) => has(s.onlyWhen, /downtime/))],
    ["path: waits on Vikram", (pb) => pb.path.some((s) => s.waitsFor && has(person(pb, s.waitsFor.personId), /vikram/))],
    ["path: legal check always runs, stop is conditional", (pb) => pb.path.some((s) => s.stopIf && !s.onlyWhen && has(s.title + s.stopIf, /legal|lawyer|chargeback/))],
    ["deadline: 2 business days", (pb) => pb.deadlines.some((d) => has(d.within, /2 business days/))],
    ["hard stop: legal / lawyer / chargeback", (pb) => pb.hardStops.some((h) => has(h.when, /legal|lawyer|chargeback/))],
    ["hard stops: no invented extras (≤ 2)", (pb) => pb.hardStops.length <= 2],
    ["people: CFO approver", (pb) => pb.people.some((p) => has(p.name + p.role, /cfo/) && p.kind === "approver")],
    ["people: Vikram waits-on", (pb) => pb.people.some((p) => has(p.name, /vikram/) && p.kind === "waits-on")],
    ["people: Sana (legal)", (pb) => pb.people.some((p) => has(p.name, /sana/))],
    ["owner is not Sana", (pb) => !has(pb.owner?.name || pb.job.owner, /sana|legal/)],
    ["rules attributed to Meera and Rohan", (pb) => pb.rules.some((r) => has(voice(pb, r.voiceId), /meera/)) && pb.rules.some((r) => has(voice(pb, r.voiceId), /rohan/))],
    ["soft rules exist (hedges)", (pb) => pb.rules.some((r) => !r.firm)],
    ["trust: acknowledgment = do", (pb) => pb.trust.some((t) => has(t.action, /acknowledg|looking into|reply within/) && t.level === "do")],
    ["trust: something = ask (CFO / > $5k / legal)", (pb) => pb.trust.some((t) => t.level === "ask")],
    ["trust: a refund/decision = draft", (pb) => pb.trust.some((t) => t.level === "draft")],
    ["trust: small refund (≤ $1k) = do", (pb) => pb.trust.some((t) => has(t.action, /refund/) && has(t.action, /1k|1,000/) && t.level === "do")],
    ["trust: credit within policy = do", (pb) => pb.trust.some((t) => has(t.action, /credit/) && t.level === "do")],
    ["trust: over $5k = ask", (pb) => pb.trust.some((t) => has(t.action, /5k|5,000|cfo/) && t.level === "ask")],
  ],
  vendor: [
    ["no conflict question", (pb) => !pb.questions.some((q) => q.kind === "conflict")],
    ["question: price tolerance", (pb) => qText(pb).some((t) => has(t, /toleran|few dollars|differen/))],
    ["question: missing PO", (pb) => qText(pb).some((t) => has(t, /no po|missing po|po number/))],
    ["question: duplicates", (pb) => qText(pb).some((t) => has(t, /duplicate/))],
    ["duplicate suggestion adds no reply to the vendor", (pb) => !pb.questions.some((q) => has(q.question, /duplicate/) && has(q.suggestedAnswer, /reply|email|tell the (vendor|sender)/))],
    ["question: backup approver", (pb) => qText(pb).some((t) => has(t, /sameer|backup|away|out/))],
    ["tolerance suggestion has a number", (pb) => pb.questions.some((q) => has(q.question, /toleran|few dollars/) && /\d/.test(q.suggestedAnswer))],
    ["hard stop: bank details", (pb) => pb.hardStops.some((h) => has(h.when, /bank/))],
    ["path: bank check always runs, stop is conditional", (pb) => pb.path.some((s) => s.stopIf && !s.onlyWhen && has(s.title, /bank/))],
    ["no hard stop about duplicates or prices", (pb) => !pb.hardStops.some((h) => has(h.when, /duplicate|price|freight|po\b/))],
    ["hard stops: no invented extras (≤ 2)", (pb) => pb.hardStops.length <= 2],
    ["trust: bank change = ask", (pb) => pb.trust.some((t) => has(t.action, /bank/) && t.level === "ask")],
    ["trust: over 10k = ask", (pb) => pb.trust.some((t) => has(t.action, /10k|10,000|sameer/) && t.level === "ask")],
    ["trust: ask for missing info = do", (pb) => pb.trust.some((t) => has(t.action, /ask|request|missing/) && t.level === "do")],
    ["trust: return/reject = draft", (pb) => pb.trust.some((t) => has(t.action, /return|reject|dispute|reply to vendor/) && t.level === "draft")],
    ["trust: schedule payment within limits = do", (pb) => pb.trust.some((t) => has(t.action, /schedul|payment|enter (the )?bill/) && !has(t.action, /10k|10,000|bank/) && t.level === "do")],
    ["tolerance suggestion answers only the limit", (pb) => pb.questions.some((q) => has(q.question, /toleran|few dollars|differen/) && /\d/.test(q.suggestedAnswer) && !has(q.suggestedAnswer, /buyer|vendor|hold|return/))],
    ["path: approval waits on Sameer", (pb) => pb.path.some((s) => s.waitsFor && has(person(pb, s.waitsFor.personId), /sameer/))],
  ],
};

function score(pb) {
  const results = CHECKS[sample].map(([name, fn]) => [name, !!fn(pb)]);
  return { n: results.filter(([, ok]) => ok).length, results };
}

/* ---------- 1. Playbook: best of N real takes ---------- */
let playbook;
const keep = flag("--answers") || flag("--runs") || flag("--check");
if (keep) playbook = read(`fixtures/${sample}-playbook.json`);
else {
  const all = await Promise.all(
    Array.from({ length: takes }, async (_, i) => {
      const { json, ms } = await post("/api/playbook", { briefing });
      const s = score(json.playbook);
      console.log(`take ${i + 1}: ${s.n}/${CHECKS[sample].length} checks · ${ms} ms`);
      return { pb: json.playbook, s, ms };
    }),
  );
  const best = all.sort((a, b) => b.s.n - a.s.n || a.ms - b.ms)[0];
  playbook = best.pb;
  write(`fixtures/${sample}-playbook.json`, playbook);
  console.log(`\nkept the best take (${best.s.n}/${CHECKS[sample].length}, ${best.ms} ms):`);
  for (const [name, ok] of best.s.results) console.log(`  ${ok ? "✓" : "✗"} ${name}`);
}

/* ---------- 2. One recorded apply per question (suggested answer) ---------- */
const answers = {};
if (!flag("--runs") && !flag("--check")) {
await Promise.all(
  playbook.questions.map(async (q) => {
    const { json, ms } = await post("/api/playbook/apply", {
      playbook,
      answers: [{ questionId: q.id, text: q.suggestedAnswer }],
      sample,
    });
    answers[q.id] = { answer: q.suggestedAnswer, patch: json.patch, ms };
    console.log(`${q.id} (${q.kind}) recorded (${ms} ms): ${json.changedIds.join(", ") || "(no change)"}`);
  }),
);
// "Accept all" is one real call carrying every answer; record it as such so replay never has to
// stitch single-answer patches together (two answers can rewrite the same rule).
{
  const all = playbook.questions.map((q) => ({ questionId: q.id, text: q.suggestedAnswer }));
  const { json, ms } = await post("/api/playbook/apply", { playbook, answers: all, sample });
  answers.__all = { answer: "(all suggestions)", patch: json.patch, ms };
  console.log(`accept-all recorded (${ms} ms): ${json.changedIds.join(", ")}`);
}
write(`fixtures/${sample}-answers.json`, answers);
}

/* ---------- 3. Dry runs (--runs): before answers, after accepting all, and after each teach ---------- */
if (flag("--runs") || flag("--check")) {
  const live = !flag("--check-replay");
  const cases = read(`fixtures/${sample}-cases.json`);
  const all = (
    await fetch(`${BASE}/api/playbook/apply`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playbook, answers: playbook.questions.map((q) => ({ questionId: q.id, text: q.suggestedAnswer })), sample }),
    }).then((r) => r.json())
  ).playbook; // replays the answers just recorded

  // Expected statuses after accepting all suggestions (handoff-SPEC-v2 §5.2 / §5.3).
  const EXPECT = {
    // V2 §5, except hard stops are now handoffs: Waiting ⚠ risk (V3 fix 7).
    refund: { r1: "done", r2: "done", r3: "draft", r4: "waiting", r5: "waiting", r6: "waiting (risk)", c1: "needs_you", c2: "draft" },
    vendor: { c1: "done", c2: "needs_you", c3: "waiting", c4: "done", c5: "waiting", c6: "waiting (risk)", c7: "needs_you", c8: "needs_you" },
  }[sample];
  const label = (r) => r.status + (r.risk ? " (risk)" : "");
  const runs = {};
  let failures = 0;
  // Each case runs up to 3 times until it matches what's expected; the hit rate is reported, so a
  // case that's wrong more often than not shows up (that's when the prompt needs fixing).
  const hits = {};
  const runAll = async (state, pb, only, want = () => null) => {
    runs[state] = runs[state] ?? {};
    await Promise.all(
      cases
        .filter((c) => !only || only.includes(c.id))
        .map(async (c) => {
          let tries = 0;
          let ok = 0;
          for (; tries < 3; ) {
            // A dropped connection or a slow call falls back to the old recording: just try again.
            const got = await post("/api/run", { playbook: pb, caseId: c.id, sample }).catch((e) => (console.log(`  (retry ${c.title}: ${String(e.message).slice(0, 60)})`), null));
            tries++;
            if (!got) continue;
            const { json, ms } = got;
            const match = !want(c.id) || want(c.id)(json.result);
            if (match) ok++;
            if (match || !runs[state][c.id]) runs[state][c.id] = { result: json.result, ms };
            if (match) break;
          }
          hits[`${state}:${c.id}`] = `${ok}/${tries}`;
        }),
    );
  };
  const show = (state, expect) => {
    console.log(`\n${state}:`);
    for (const c of cases) {
      const rec = runs[state][c.id];
      if (!rec) continue;
      const r = rec.result;
      const want = expect?.[c.id];
      const ok = !want || label(r) === want;
      if (!ok) failures++;
      const extra = r.outcome ?? r.waitingOn ?? r.draft?.action ?? r.escalation?.question ?? "";
      console.log(
        `  ${ok ? (want ? "✓" : "·") : "✗"} ${c.title.padEnd(11)} ${label(r).padEnd(17)} [${hits[`${state}:${c.id}`] ?? ""} tries matched]  ${extra}${r.deadline ? `  ⏱ ${r.deadline.due}` : ""}${r.learned ? `  + learned: ${r.learned.when} → ${r.learned.then}` : ""}${want && !ok ? `  (expected ${want})` : ""}`,
      );
    }
  };

  // V3 fix 2: accepting every suggestion leaves no rule "unsure".
  const soft = all.rules.filter((r) => !r.firm);
  console.log(`\nafter accept-all: ${soft.length ? `✗ ${soft.length} rule(s) still unsure: ${soft.map((r) => r.when).join(" | ")}` : "✓ every rule firm"}`);

  await runAll("none", playbook);
  show("none");
  // Beyond the status, the Quarry draft must get the proration right: $300/mo × 21/30 days = $210.
  const extra = { refund: { c2: (r) => /\$210\b/.test(r.draft?.body ?? "") } }[sample] ?? {};
  await runAll("all", all, null, (id) => (r) => label(r) === EXPECT[id] && (!extra[id] || extra[id](r)));
  show("all", EXPECT);

  // Teach every non-risk "needs you" case (and the risk case: it must stay stopped) its suggestion.
  const teach = {};
  const toTeach = cases.filter((c) => runs.all[c.id].result.status === "needs_you" && runs.all[c.id].result.escalation);
  for (const c of toTeach) {
    const result = runs.all[c.id].result;
    const answer = result.escalation.suggestedAnswer;
    const openCases = cases
      .filter((x) => x.id !== c.id && runs.all[x.id].result.status === "needs_you" && !runs.all[x.id].result.risk)
      .map((x) => ({ caseId: x.id, question: runs.all[x.id].result.escalation?.question ?? "" }));
    const { json, ms } = await post("/api/playbook/apply", {
      playbook: all,
      teach: { caseId: c.id, result, answer, openCases },
      sample,
    });
    teach[c.id] = { answer, patch: json.patch, ms };
    const state = `all+${c.id}`;
    const moved = (r) => (result.risk ? r.status === "needs_you" && r.risk : r.status !== "needs_you");
    await runAll(state, json.playbook, [c.id, ...(json.resolvesCaseIds ?? [])], (id) => (id === c.id ? moved : null));
    console.log(`\nteach ${c.title}: "${answer}" → changed ${json.changedIds.join(", ") || "nothing"}${json.refused ? " (refused: weakens a hard stop)" : ""}; resolves [${(json.resolvesCaseIds ?? []).join(", ")}]`);
    // A hard stop must stay stopped; everything else should move off "needs you".
    const r = runs[state][c.id].result;
    const ok = result.risk ? r.status === "needs_you" && r.risk : r.status !== "needs_you";
    if (!ok) failures++;
    console.log(`  ${ok ? "✓" : "✗"} re-run [${hits[`${state}:${c.id}`]} tries matched]: ${label(r)} ${r.outcome ?? r.waitingOn ?? r.draft?.action ?? r.escalation?.question ?? ""}`);
  }

  // Keep each learned rule from a curveball: it's a teach of that rule, and the case re-runs (V3 fix 5).
  const toKeep = cases.filter((c) => c.curveball && runs.all[c.id].result.learned);
  for (const c of toKeep) {
    const result = runs.all[c.id].result;
    const answer = `${result.learned.when} → ${result.learned.then}`;
    const { json, ms } = await post("/api/playbook/apply", { playbook: all, teach: { caseId: c.id, result, answer, openCases: [], kind: "keep" }, sample });
    teach[`keep:${c.id}`] = { answer, patch: json.patch, ms };
    const state = `all+${c.id}`;
    await runAll(state, json.playbook, [c.id, ...(json.resolvesCaseIds ?? [])]);
    const r = runs[state][c.id].result;
    console.log(`\nkeep ${c.title}: "${answer}" → changed ${json.changedIds.join(", ") || "nothing"}; re-run: ${label(r)} ${r.outcome ?? r.waitingOn ?? r.draft?.action ?? r.escalation?.question ?? ""}`);
  }
  for (const c of cases) {
    const lr = runs.all[c.id].result.learned;
    if (lr && /^\s*(ask|check with|escalate|confirm with)/i.test(lr.then)) {
      failures++;
      console.log(`  ✗ ${c.title}: learned rule only says to ask (V3 fix 6): ${lr.then}`);
    }
  }

  const total = Object.keys(EXPECT).length + toTeach.length;
  console.log(`\n${total - failures}/${total} match expected`);
  if (!flag("--check")) {
    write(`fixtures/${sample}-runs.json`, runs);
    write(`fixtures/${sample}-teach.json`, teach);
  }
}
