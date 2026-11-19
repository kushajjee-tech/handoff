"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  GitBranch,
  Hand,
  Hourglass,
  PencilLine,
  Play,
  ScanSearch,
  ShieldAlert,
  Target,
  Timer,
  UserCheck,
} from "lucide-react";
import type { JobField, PathStep, Playbook, Source, Trust } from "@/lib/types";
import { EditableText, InferredTag } from "./Editable";
import { Button } from "./ui";
import { INFO, InfoTip } from "./InfoTip";

type Change = (next: Playbook, changedIds: string[]) => void;

const TYPE_ICON: Record<PathStep["type"], React.ComponentType<{ className?: string }>> = {
  action: Play,
  check: ScanSearch,
  decision: GitBranch,
  approval: UserCheck,
  wait: Hourglass,
};

export const TRUST: Record<Trust, { label: string; Icon: React.ComponentType<{ className?: string }>; tone: string; chip: string }> = {
  do: { label: "Do", Icon: Check, tone: "text-emerald-700", chip: "border-emerald-200 bg-emerald-50 text-emerald-900 hover:border-emerald-300" },
  draft: { label: "Draft for you", Icon: PencilLine, tone: "text-violet-700", chip: "border-violet-200 bg-violet-50 text-violet-900 hover:border-violet-300" },
  ask: { label: "Ask first", Icon: Hand, tone: "text-amber-700", chip: "border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300" },
};
const NEXT_TRUST: Record<Trust, Trust> = { do: "draft", draft: "ask", ask: "do" };

export function PlaybookView({
  playbook,
  onChange,
  flash,
  onDryRun,
  aside,
  ctaPrimary = true,
  ctaNote,
  ctaBusy = false,
  exportSlot,
  caseCount = 6,
  focusRule,
  briefing,
  hideCta = false,
}: {
  /** Set by a "Missing" chip: open Rules, scroll to this rule and offer Confirm / Edit. */
  focusRule?: { id: string; n: number } | null;
  playbook: Playbook;
  onChange: Change;
  flash: Set<string>;
  onDryRun: () => void;
  aside?: React.ReactNode;
  /** Practice is always enabled; it only becomes the primary action once the questions are done. */
  ctaPrimary?: boolean;
  ctaNote?: string;
  /** Answers are still being applied: hold practice for a moment. */
  ctaBusy?: boolean;
  exportSlot?: React.ReactNode;
  caseCount?: number;
  /** The notes the playbook was built from, shown collapsed as "What you told me". */
  briefing?: string;
  /** Supervised employees have no practice call-to-action here. */
  hideCta?: boolean;
}) {
  const pb = playbook;

  return (
    <>
      <div
        className={`mx-auto grid gap-8 px-6 pt-10 ${hideCta ? "pb-16" : "pb-32"} ${
          aside ? "max-w-[1200px] lg:grid-cols-[minmax(0,1fr)_400px]" : "max-w-[840px]"
        }`}
      >
        <main className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-semibold">
              Playbook <InfoTip text={INFO.playbook} label="About the Playbook" />
            </p>
            {exportSlot}
          </div>
          {briefing && (
            <details className="group mb-5 rounded-xl border border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 font-medium hover:bg-soft/70 [&::-webkit-details-marker]:hidden">
                What you told me
                <ChevronDown className="h-4 w-4 text-faint transition-transform group-open:rotate-180" />
              </summary>
              <p className="max-h-72 overflow-y-auto border-t border-line px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-muted">{briefing}</p>
            </details>
          )}
          <div id="sec-header">
            <JobHeader pb={pb} onChange={onChange} flash={flash} />
          </div>
          <div id="sec-deadlines">
            <Deadlines pb={pb} flash={flash} />
          </div>
          <div id="sec-path">
            <TypicalPath pb={pb} onChange={onChange} flash={flash} />
          </div>
          <div id="sec-trust">
            <TrustColumns pb={pb} onChange={onChange} flash={flash} />
          </div>
          <Sections pb={pb} onChange={onChange} flash={flash} focusRule={focusRule ?? null} />
        </main>
        {aside && <aside className="min-w-0">{aside}</aside>}
      </div>

      {!hideCta && (
        <div className="fixed right-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur" style={{ left: "var(--sidebar-w, 0px)" }}>
          <div className="mx-auto flex max-w-[1200px] flex-col flex-wrap items-center justify-center gap-x-5 gap-y-2 px-6 py-4 sm:flex-row">
            {ctaNote && <p className="text-center text-sm text-muted">{ctaNote}</p>}
            <Button size="lg" variant={ctaPrimary ? "primary" : "secondary"} disabled={ctaBusy} onClick={onDryRun}>
              Run practice on {caseCount} cases <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Header: name, owner, volume, trigger, goal ---------- */

function JobHeader({ pb, onChange, flash }: { pb: Playbook; onChange: Change; flash: Set<string> }) {
  const inferred = new Set(pb.job.inferredFields ?? []);
  const setField = (f: JobField | "name", v: string) => {
    const nextInferred = (pb.job.inferredFields ?? []).filter((x) => x !== f);
    onChange({ ...pb, job: { ...pb.job, [f]: v, inferredFields: nextInferred } }, [`job.${f}`]);
  };
  const confirm = (f: JobField) =>
    onChange(
      { ...pb, job: { ...pb.job, inferredFields: (pb.job.inferredFields ?? []).filter((x) => x !== f) } },
      [`job.${f}`],
    );

  const meta: { f: JobField; label: string }[] = [
    { f: "owner", label: "Owner" },
    { f: "volume", label: "Volume" },
    { f: "trigger", label: "Trigger" },
  ];

  return (
    <div className="mb-5">
      <h1 className={`text-[1.75rem] leading-tight font-semibold tracking-tight ${flash.has("job.name") ? "flash" : ""}`}>
        <EditableText value={pb.job.name} onSave={(v) => setField("name", v)} />
      </h1>
      <div className="mt-2 flex flex-col items-start gap-y-1.5 text-[0.9375rem] text-muted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
        {meta.map(({ f, label }) => (
          <span key={f} className={`inline-flex items-center gap-1.5 rounded-md ${flash.has(`job.${f}`) ? "flash" : ""}`}>
            <span>{label}:</span>
            <EditableText value={pb.job[f]} onSave={(v) => setField(f, v)} className="text-ink" />
            {inferred.has(f) && <InferredTag onConfirm={() => confirm(f)} />}
          </span>
        ))}
      </div>
      <div className={`mt-3 flex items-start gap-2 rounded-md text-[0.9375rem] ${flash.has("goal") ? "flash" : ""}`}>
        <Target className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span className="min-w-0 flex-1">
          <span className="text-muted">Goal: </span>
          <EditableText
            value={pb.goal.text}
            onSave={(v) => onChange({ ...pb, goal: { ...pb.goal, text: v, source: "stated" } }, ["goal"])}
          />
          <span className="text-muted"> Done when </span>
          <EditableText
            value={lowerFirst(pb.goal.doneWhen)}
            onSave={(v) => onChange({ ...pb, goal: { ...pb.goal, doneWhen: v, source: "stated" } }, ["goal"])}
          />
        </span>
        {pb.goal.source === "inferred" && (
          <InferredTag onConfirm={() => onChange({ ...pb, goal: { ...pb.goal, source: "stated" } }, ["goal"])} />
        )}
      </div>
    </div>
  );
}

/* ---------- Deadlines: a thin bar above the path ---------- */

function Deadlines({ pb, flash }: { pb: Playbook; flash: Set<string> }) {
  if (pb.deadlines.length === 0) return null;
  return (
    <div className="mb-3 space-y-1.5">
      {pb.deadlines.map((d) => (
        <div
          key={d.id}
          className={`flex items-center gap-2 rounded-lg bg-soft px-3 py-2 text-sm ${flash.has(d.id) ? "flash" : ""}`}
        >
          <Timer className="h-4 w-4 shrink-0 text-accent" />
          <span>
            <span className="font-medium">
              {d.what} within {d.within}
            </span>
            <span className="text-muted">, starts when work arrives</span>
          </span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Typical path (with branches and waits) ---------- */

function TypicalPath({ pb, onChange, flash }: { pb: Playbook; onChange: Change; flash: Set<string> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const person = (id?: string) => pb.people.find((p) => p.id === id)?.name ?? "someone";

  const update = (id: string, patch: Partial<PathStep>) =>
    onChange({ ...pb, path: pb.path.map((s) => (s.id === id ? { ...s, ...patch } : s)) }, [id]);

  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-1.5 font-medium">
          Typical path <InfoTip text={INFO.path} label="About Typical path" />
        </h2>
      </div>
      <ol className="divide-y divide-line">
        {pb.path.map((s, i) => {
          const Icon = TYPE_ICON[s.type] ?? Play;
          const isOpen = open === s.id;
          return (
            <li key={s.id} className={flash.has(s.id) ? "flash" : ""}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setOpen(isOpen ? null : s.id)}
                onKeyDown={(e) => e.key === "Enter" && setOpen(isOpen ? null : s.id)}
                className="group flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3 hover:bg-soft/70"
              >
                <span className="w-5 shrink-0 text-right text-sm text-faint tabular-nums">{i + 1}</span>
                <Icon className={`h-4 w-4 shrink-0 ${s.type === "wait" ? "text-blue-600" : "text-faint"}`} />
                <span className="min-w-0 flex-1">
                  <EditableText
                    value={s.title}
                    editing={editing === s.id}
                    onEditingChange={(e) => setEditing(e ? s.id : null)}
                    onSave={(v) => update(s.id, { title: v, source: s.source === "inferred" ? "stated" : s.source })}
                  />
                </span>
                {s.onlyWhen && (
                  <span className="inline-flex max-w-[240px] shrink-0 items-center gap-1 truncate rounded-full border border-line bg-soft px-2 py-0.5 text-xs text-muted">
                    <GitBranch className="h-3 w-3 shrink-0" />
                    <span className="truncate">only when: {s.onlyWhen}</span>
                  </span>
                )}
                {s.stopIf && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                    <ShieldAlert className="h-3 w-3" />
                    stop if {s.stopIf}
                  </span>
                )}
                {s.waitsFor && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    ⏳ waits on {person(s.waitsFor.personId)}
                    {s.waitsFor.typical ? ` · ${s.waitsFor.typical}` : ""}
                  </span>
                )}
                {s.type === "approval" && !s.waitsFor && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    approval
                  </span>
                )}
                <SourceTag source={s.source} onConfirm={() => update(s.id, { source: "stated" })} onEdit={() => setEditing(s.id)} />
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-faint transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                />
              </div>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-3.5 pl-[76px] text-[0.9375rem] leading-relaxed text-muted">
                      <EditableText multiline value={s.detail} onSave={(v) => update(s.id, { detail: v })} />
                      {s.system && <span className="ml-2 text-sm text-faint">· {s.system}</span>}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------- What I do on my own: Do · Draft for you · Ask first ---------- */

function TrustColumns({ pb, onChange, flash }: { pb: Playbook; onChange: Change; flash: Set<string> }) {
  if (pb.trust.length === 0) return null;
  // Clicking a chip moves it to the next level; once you've touched it, it's yours (no longer inferred).
  const cycle = (id: string) =>
    onChange(
      { ...pb, trust: pb.trust.map((t) => (t.id === id ? { ...t, level: NEXT_TRUST[t.level], source: "stated" } : t)) },
      [id],
    );

  return (
    <div className="mt-4 rounded-xl border border-line">
      <div className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-1.5 font-medium">
          What I do on my own <InfoTip text={`${INFO.mine}\n${INFO.trustLevels}`} label="About What I do on my own" />
        </h2>
      </div>
      <div className="grid gap-3 p-3 sm:grid-cols-3">
        {(["do", "draft", "ask"] as const).map((level) => {
          const { label, Icon, tone, chip } = TRUST[level];
          const items = pb.trust.filter((t) => t.level === level);
          return (
            <div key={level} className="min-w-0">
              <div className={`mb-2 flex items-center gap-1.5 px-1 text-sm font-medium ${tone}`}>
                <Icon className="h-4 w-4" />
                {label}
                <span className="font-normal text-faint tabular-nums">{items.length}</span>
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((t) => (
                  <motion.button
                    layout
                    key={t.id}
                    type="button"
                    onClick={() => cycle(t.id)}
                    title="Click to change"
                    aria-label={`${t.action}: ${TRUST[t.level].label}. Click to change.`}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-[0.8125rem] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${chip} ${
                      flash.has(t.id) ? "flash" : ""
                    }`}
                  >
                    {t.action}
                    {t.source === "inferred" && <span className="ml-1 text-[0.6875rem] opacity-50">· inferred</span>}
                  </motion.button>
                ))}
                {items.length === 0 && <span className="px-1 text-xs text-faint">Nothing here</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Rules · Hard stops · People ---------- */

function Sections({
  pb,
  onChange,
  flash,
  focusRule,
}: {
  pb: Playbook;
  onChange: Change;
  flash: Set<string>;
  focusRule: { id: string; n: number } | null;
}) {
  const [activeRule, setActiveRule] = useState<string | null>(null);
  const [editingRule, setEditingRule] = useState<string | null>(null);
  const [draftThen, setDraftThen] = useState("");
  // A "Missing" chip for a rule: open Rules, scroll to it, highlight it, show Confirm / Edit.
  useEffect(() => {
    if (!focusRule) return;
    setActiveRule(focusRule.id);
    const t = setTimeout(() => document.getElementById(`rule-${focusRule.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 250);
    return () => clearTimeout(t);
  }, [focusRule]);
  const saveRule = (id: string) => {
    const v = draftThen.trim();
    if (v) onChange({ ...pb, rules: pb.rules.map((r) => (r.id === id ? { ...r, then: v, firm: true, source: "stated" } : r)) }, [id]);
    setEditingRule(null);
    setActiveRule(null);
  };
  const voice = (id?: string) => pb.voices.find((v) => v.id === id);
  const person = (id?: string) => pb.people.find((p) => p.id === id);
  const confirmRule = (id: string) =>
    onChange({ ...pb, rules: pb.rules.map((r) => (r.id === id ? { ...r, firm: true, source: r.source === "inferred" ? "stated" : r.source } : r)) }, [id]);
  const confirmSource = <K extends "hardStops" | "people">(key: K, id: string) =>
    onChange(
      { ...pb, [key]: (pb[key] as { id: string; source: Source }[]).map((x) => (x.id === id ? { ...x, source: "stated" } : x)) },
      [id],
    );
  const soft = pb.rules.filter((r) => !r.firm).length;

  return (
    <div className="mt-4 space-y-2">
      <Section
        title="Rules"
        id="sec-rules"
        count={pb.rules.length}
        note={soft ? `${soft} unsure` : undefined}
        flashed={pb.rules.some((r) => flash.has(r.id)) || !!(focusRule && pb.rules.some((r) => r.id === focusRule.id))}
        focusKey={focusRule?.n}
      >
        {pb.rules.map((r) => {
          const v = voice(r.voiceId);
          const active = activeRule === r.id;
          return (
            <Item
              key={r.id}
              id={`rule-${r.id}`}
              flash={flash.has(r.id) || (active && focusRule?.id === r.id)}
              source={r.source}
              onConfirm={() => confirmRule(r.id)}
            >
              <button
                type="button"
                title="Click to change"
                onClick={() => setActiveRule(active ? null : r.id)}
                className={`rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  r.firm ? "" : "decoration-faint decoration-dotted underline-offset-4 [text-decoration-line:underline]"
                }`}
              >
                <span className="font-medium">{r.when}</span> <span className="text-faint">→</span> {r.then}
              </button>
              {v && (
                <span className="ml-1.5 text-sm text-faint">
                  — {v.name}
                  {v.role ? `, ${v.role}` : ""}
                </span>
              )}
              {!r.firm && (
                <span className="ml-2 inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 align-middle text-xs text-amber-800">
                  unsure
                </span>
              )}
              {active && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {editingRule === r.id ? (
                    <>
                      <textarea
                        autoFocus
                        rows={2}
                        value={draftThen}
                        onChange={(e) => setDraftThen(e.target.value)}
                        onFocus={(e) => e.currentTarget.select()}
                        className="block w-full resize-none rounded-lg border border-accent/50 px-3 py-2 text-[0.9375rem] outline-none ring-2 ring-accent/10"
                      />
                      <Button className="h-8 px-3 text-sm" onClick={() => saveRule(r.id)}>
                        Save
                      </Button>
                      <Button variant="ghost" className="h-8 px-3 text-sm" onClick={() => setEditingRule(null)}>
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      {!r.firm && (
                        <Button
                          className="h-8 px-3 text-sm"
                          onClick={() => {
                            confirmRule(r.id);
                            setActiveRule(null);
                          }}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} /> Confirm
                        </Button>
                      )}
                      <Button
                        variant={r.firm ? "secondary" : "ghost"}
                        className="h-8 px-3 text-sm"
                        onClick={() => {
                          setDraftThen(r.then);
                          setEditingRule(r.id);
                        }}
                      >
                        Edit
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Item>
          );
        })}
      </Section>

      <Section title="Hard stops" id="sec-hardStops" count={pb.hardStops.length} flashed={pb.hardStops.some((h) => flash.has(h.id))}>
        {pb.hardStops.map((h) => (
          <Item key={h.id} flash={flash.has(h.id)} source={h.source} onConfirm={() => confirmSource("hardStops", h.id)}>
            <ShieldAlert className="mr-1.5 mb-0.5 inline h-4 w-4 text-red-600" />
            <span className="font-medium">{h.when}</span> <span className="text-faint">→</span> {h.then}
            {person(h.personId) && <span className="ml-1.5 text-sm text-faint">— {person(h.personId)!.name}</span>}
          </Item>
        ))}
      </Section>

      <Section title="People" id="sec-approvals" count={pb.people.length} flashed={pb.people.some((p) => flash.has(p.id))}>
        {pb.people.map((p) => (
          <Item key={p.id} flash={flash.has(p.id)} source={p.source} onConfirm={() => confirmSource("people", p.id)}>
            <span className="font-medium">{p.name}</span>
            {p.role && <span className="text-muted"> ({p.role})</span>}
            <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${KIND[p.kind].cls}`}>{KIND[p.kind].label}</span>
            {p.about && <span className="text-muted"> · {p.about}</span>}
            {p.typical && <span className="text-muted"> · usually {p.typical}</span>}
          </Item>
        ))}
      </Section>
    </div>
  );
}

const KIND: Record<Playbook["people"][number]["kind"], { label: string; cls: string }> = {
  approver: { label: "approves", cls: "bg-blue-50 text-blue-700" },
  expert: { label: "expert", cls: "bg-soft text-muted" },
  "waits-on": { label: "we wait on", cls: "bg-blue-50 text-blue-700" },
  notify: { label: "keep informed", cls: "bg-soft text-muted" },
};

function Section({
  title,
  id,
  count,
  note,
  flashed,
  focusKey,
  children,
}: {
  title: string;
  id?: string;
  count: number;
  note?: string;
  flashed: boolean;
  focusKey?: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null; // appears (already open) once an answer adds the first item
  return (
    <div id={id}>
      <SectionBody title={title} count={count} note={note} flashed={flashed} focusKey={focusKey}>
        {children}
      </SectionBody>
    </div>
  );
}

function SectionBody({
  title,
  count,
  note,
  flashed,
  focusKey,
  children,
}: {
  title: string;
  count: number;
  note?: string;
  flashed: boolean;
  focusKey?: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Open automatically when something inside changes (or a chip points here), so it's visible.
  useEffect(() => {
    if (flashed) setOpen(true);
  }, [flashed, focusKey]);
  return (
    <div className="rounded-xl border border-line">
      {/* A row, not a <button>, so the ⓘ inside can be its own button. */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(!open);
          }
        }}
        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-4 py-3 text-left hover:bg-soft/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span className="font-medium">{title}</span>
        <span className="rounded-full bg-soft px-2 py-0.5 text-xs text-muted tabular-nums">{count}</span>
        {note && <span className="text-xs text-amber-700">{note}</span>}
        <ChevronDown className={`ml-auto h-4 w-4 text-faint transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-line"
          >
            {children}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function Item({
  children,
  id,
  source,
  flash,
  onConfirm,
}: {
  children: React.ReactNode;
  id?: string;
  source: Source;
  flash: boolean;
  onConfirm: () => void;
}) {
  return (
    <li id={id} className={`flex items-start gap-3 px-4 py-2.5 text-[0.9375rem] leading-relaxed ${flash ? "flash" : ""}`}>
      <span className="min-w-0 flex-1">{children}</span>
      <span className="mt-0.5">
        <SourceTag source={source} onConfirm={onConfirm} />
      </span>
    </li>
  );
}

/** Inferred items get the grey tag; taught get a quiet accent tag. Stated and answered get nothing. */
function SourceTag({ source, onConfirm, onEdit }: { source: Source; onConfirm: () => void; onEdit?: () => void }) {
  if (source === "inferred") return <InferredTag onConfirm={onConfirm} onEdit={onEdit} />;
  if (source === "taught")
    return <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">taught</span>;
  return null;
}

function lowerFirst(s: string) {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
