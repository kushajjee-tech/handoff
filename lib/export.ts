import type { Playbook, Source } from "./types";

const tag = (s: Source) => (s === "stated" ? "" : ` _(${s})_`);

/** The playbook as a Markdown Agent Operating Procedure (the export may use the industry term). */
export function playbookMarkdown(pb: Playbook): string {
  const lines: string[] = [];
  const add = (...l: string[]) => lines.push(...l);
  const person = (id?: string) => pb.people.find((p) => p.id === id)?.name;
  const voice = (id?: string) => pb.voices.find((v) => v.id === id);
  const LEVEL = { do: "Do", draft: "Draft for you", ask: "Ask first" } as const;

  add(`# Agent Operating Procedure: ${pb.job.name}`, "");
  add(`**Goal:** ${pb.goal.text}${tag(pb.goal.source)}`, `**Done when:** ${pb.goal.doneWhen}`, "");
  add(`- **Owner:** ${pb.job.owner}`, `- **Trigger:** ${pb.job.trigger}`, `- **Volume:** ${pb.job.volume}`);
  if (pb.owner?.name) add(`- **When stuck, ask:** ${pb.owner.name}`);
  if (pb.systems.length) add(`- **Systems:** ${pb.systems.map((s) => `${s.name} (${s.usedFor})`).join("; ")}`);
  if (pb.deadlines.length) {
    add("", "## Deadlines", "");
    pb.deadlines.forEach((d) => add(`- ⏱ ${d.what} within ${d.within}, starting when work arrives${tag(d.source)}`));
  }
  add("", "## Typical path", "", "_The usual order. Each case is planned from the goal, rules and hard stops._", "");
  pb.path.forEach((s, i) => {
    const extra = [
      s.onlyWhen ? `only when ${s.onlyWhen}` : "",
      s.waitsFor ? `⏳ waits on ${person(s.waitsFor.personId) ?? "someone"}${s.waitsFor.typical ? ` · ${s.waitsFor.typical}` : ""}` : "",
    ].filter(Boolean);
    add(`${i + 1}. **${s.title}** [${s.type}]${extra.length ? ` (${extra.join("; ")})` : ""}${tag(s.source)} — ${s.detail}`);
  });
  if (pb.trust.length) {
    add("", "## What I do on my own", "");
    (["do", "draft", "ask"] as const).forEach((lvl) => {
      const items = pb.trust.filter((t) => t.level === lvl);
      if (items.length) add(`- **${LEVEL[lvl]}:** ${items.map((t) => `${t.action}${tag(t.source)}`).join("; ")}`);
    });
  }
  if (pb.rules.length) {
    add("", "## Rules", "");
    pb.rules.forEach((r) => {
      const v = voice(r.voiceId);
      add(`- **${r.when}** → ${r.then}${v ? ` — ${v.name}${v.role ? `, ${v.role}` : ""}` : ""}${r.firm ? "" : " _(unsure)_"}${tag(r.source)}`);
    });
  }
  if (pb.hardStops.length) {
    add("", "## Hard stops", "");
    pb.hardStops.forEach((h) => add(`- ⚠ **${h.when}** → ${h.then}${person(h.personId) ? ` — ${person(h.personId)}` : ""}${tag(h.source)}`));
  }
  if (pb.people.length) {
    add("", "## People", "");
    pb.people.forEach((p) => add(`- **${p.name}**${p.role ? ` (${p.role})` : ""} — ${p.kind}${p.about ? `: ${p.about}` : ""}${p.typical ? `, usually ${p.typical}` : ""}`));
  }
  const open = pb.questions.filter((q) => !q.answered);
  const answered = pb.questions.filter((q) => q.answered);
  if (answered.length) {
    add("", "## Answered questions", "");
    answered.forEach((q) => add(`- ${q.question}`, `  - ${q.answered}`));
  }
  if (open.length) {
    add("", "## Open questions", "");
    open.forEach((q) => add(`- [${q.kind}] ${q.question} _(suggested: ${q.suggestedAnswer}${q.isGuess ? " — a guess" : ""})_`));
  }
  add("", "---", "_Sources: (inferred) = added by the AI, (answered) = answered before the dry run, (taught) = taught during the dry run. Untagged = stated in the notes._", "");
  return lines.join("\n");
}

export function downloadMarkdown(pb: Playbook) {
  const blob = new Blob([playbookMarkdown(pb)], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${pb.job.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "playbook"}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyJSON(pb: Playbook) {
  const text = JSON.stringify(pb, null, 2);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for unfocused or embedded pages, where the async clipboard API is blocked.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    if (!ok) throw new Error("copy failed");
  }
}
