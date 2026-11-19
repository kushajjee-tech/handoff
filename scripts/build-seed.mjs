// Builds fixtures/seed-runs.json: one completed dry run per sample, from the recorded replay fixtures,
// passed through the same /api/run route (so hard-stop guards apply) with no answers applied.
// Needs the dev server running:  node scripts/build-seed.mjs [baseUrl]
import { readFileSync, writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const out = {};
for (const sample of ["vendor", "refund"]) {
  const playbook = JSON.parse(readFileSync(`fixtures/${sample}-playbook.json`, "utf8"));
  const cases = JSON.parse(readFileSync(`fixtures/${sample}-cases.json`, "utf8"));
  const results = await Promise.all(
    cases.map(async (c) => {
      const res = await fetch(`${base}/api/run`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playbook, caseId: c.id, sample }),
      });
      const json = await res.json();
      if (!res.ok || !json.replay) throw new Error(`${sample}/${c.id}: ${JSON.stringify(json).slice(0, 120)}`);
      return [c.id, json.result];
    }),
  );
  out[sample] = Object.fromEntries(results);
  console.log(sample, Object.entries(out[sample]).map(([id, r]) => `${id}:${r.status}`).join(" "));
}
writeFileSync("fixtures/seed-runs.json", JSON.stringify(out, null, 1));
