"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot } from "lucide-react";
import { Header, type StepKey } from "@/components/Header";
import { HandoffSummary } from "@/components/HandoffSummary";
import { TrustTab } from "@/components/TrustTab";
import { LEVEL_LABEL, SNOOZE_CASES, nextLevel } from "@/lib/autonomy";
import { EmptyState } from "@/components/shell/ui";
import { Button } from "@/components/ui";
import { ExplainStep, MIN_WORDS, wordCount, type Notice } from "@/components/ExplainStep";
import { PlaybookView } from "@/components/PlaybookView";
import { QuestionsPanel, ReadinessCard } from "@/components/QuestionsPanel";
import { DryRunView } from "@/components/DryRunView";
import { LogDrawer } from "@/components/LogDrawer";
import { TeachBox } from "@/components/TeachBox";
import { Toast, type ToastMsg } from "@/components/Toast";
import { ExportButtons } from "@/components/ExportButtons";
import { questionCounts, readiness, type MissingChip } from "@/lib/readiness";
import { applyTrust } from "@/lib/trustApply";
import { SAMPLES, sampleOf, type SampleId } from "@/lib/sample";
import type { Answer, Case, Playbook, RunResult } from "@/lib/types";
import {
  SAMPLE_CASES,
  earlierRuns,
  employeeName,
  employeeStatus,
  exampleSystems,
  historyFor,
  initialFlow,
  logEvent,
  mutateOrg,
  newEmployeeId,
  readFlow,
  readOrg,
  removeFlow,
  touchEmployee,
  upsertRun,
  writeFlow,
  type Employee,
  type FlowState,
  type Phase,
} from "@/lib/org";
import { EarlierRuns } from "@/components/EarlierRuns";
import { useOrg } from "@/lib/useOrg";
import { toolsSpec, useV2 } from "@/components/V2";
import { contactLabel, pickContact } from "@/lib/contacts";
import { LearnedPanel, type LearnedItem } from "@/components/LearnedPanel";
import { DraftBox } from "@/components/DraftBox";

/** Cards never appear closer together than this, so the run reads as one-by-one. */
const REVEAL_GAP_MS = 400;

/** The flow of a job that hasn't become an employee yet (nothing built). */
const DRAFT_ID = "new";
const NO_JOB =
  "I couldn't find a job in that. Describe how a task gets done, such as what arrives, what you do, and what can go wrong. Or try a sample.";
const SLOW = "That took longer than expected.";
const RESTING = "Live mode is resting for today — try the sample.";
/** Replay plays the recorded build back at its real speed (~9 s). */
const REPLAY_BUILD_MS = 8500;

const stepOf = (p: Phase): StepKey => (p === "playbook" ? 2 : p === "dryrun" ? 3 : p === "handoff" ? 4 : 1);

async function postJSON<T>(url: string, body: unknown, timeoutMs = 32_000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `http_${res.status}`);
    return json as T;
  } finally {
    clearTimeout(t);
  }
}

export function EmployeeFlow({ routeId, variant = "page" }: { routeId: string; variant?: "page" | "home" }) {
  const router = useRouter();
  const snap = useOrg();
  const v2 = useV2();
  const [loaded, setLoaded] = useState(false);
  /** The employee this flow belongs to; null while a new job is still being explained. */
  const [empId, setEmpId] = useState<string | null>(routeId === DRAFT_ID ? null : routeId);
  const [emp, setEmp] = useState<Employee | null>(null);
  const [missing, setMissing] = useState(false);
  const runId = useRef<string | null>(null);
  const deepLink = useRef<URLSearchParams | null>(null);
  /** The Practice tab of an employee that has not practised yet: an explanation and one button, not a surprise run. */
  const [practiceEmpty, setPracticeEmpty] = useState(false);
  /** Supervised employees get a Trust tab next to Practice and Playbook; "flow" is the Practice/Playbook side. */
  const [tab, setTab] = useState<"flow" | "trust">("flow");
  const [phase, setPhase] = useState<Phase>("explain");
  const [reached, setReached] = useState<StepKey>(1);
  const [text, setText] = useState("");
  const [playbook, setPlaybook] = useState<Playbook | null>(null);
  /** Which sample this is (it replays a recorded run), or null for the user's own notes. */
  const [sample, setSample] = useState<SampleId | null>(null);
  const [replay, setReplay] = useState(false);
  const [pending, setPending] = useState<Playbook | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [applyError, setApplyError] = useState<{ answers: Answer[] } | null>(null);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  const [focusRule, setFocusRule] = useState<{ id: string; n: number } | null>(null);
  const [results, setResults] = useState<Record<string, RunResult>>({});
  const [shown, setShown] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<string | null>(null);
  const [rerunning, setRerunning] = useState<string[]>([]);
  const [teaching, setTeaching] = useState<string | null>(null);
  const [teachError, setTeachError] = useState(false);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  /** Test cases generated for the user's own process (the sample uses fixtures). */
  const [ownCases, setOwnCases] = useState<Case[]>([]);
  /** "What I learned": keys the user kept or dropped this session. */
  const [learnedState, setLearnedState] = useState<Record<string, "kept" | "dropped">>({});
  const [casesState, setCasesState] = useState<"idle" | "writing" | "error" | "resting">("idle");
  const taughtIds = useRef<string[]>([]);
  const undoKeep = useRef<Record<string, { playbook: Playbook; results: Record<string, RunResult> }>>({});
  const keptRuleIds = useRef<string[]>([]);
  /** The learned rule as it was when you kept it (a re-run may propose a different one). */
  const keptText = useRef<Record<string, { when: string; then: string }>>({});
  const revealQueue = useRef<string[]>([]);
  const revealing = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const run = useRef(0); // bumps on Start over so late responses are ignored
  const live = useRef({ empId, emp, text, sample, replay });
  live.current = { empId, emp, text, sample, replay };

  // Restore this employee's work (or the unfinished draft of a new job) after a refresh or a visit.
  useEffect(() => {
    const org = readOrg();
    const e = routeId === DRAFT_ID ? null : (org.employees.find((x) => x.id === routeId) ?? null);
    if (routeId !== DRAFT_ID && !e) {
      setMissing(true);
      setLoaded(true);
      return;
    }
    setEmp(e);
    const s: FlowState | null = readFlow(e ? e.id : DRAFT_ID) ?? (e ? initialFlow(e) : null);
    if (variant === "home") {
      // Home is only the start box: it keeps the unfinished text and nothing else.
      setText(s?.text ?? "");
      setLoaded(true);
      return;
    }
    if (s) {
      setText(s.text ?? "");
      setPlaybook(s.playbook ?? null);
      setReached((s.reached ?? 1) as StepKey);
      setSample(s.sample === "vendor" || s.sample === "refund" ? s.sample : null);
      setReplay(!!s.replay);
      setResults(s.results ?? {});
      setShown(s.shown ?? []);
      setOwnCases(s.ownCases ?? []);
      runId.current = s.runId ?? null;
      setPhase(s.phase === "building" ? "explain" : (s.phase ?? "explain"));
    }
    // Deep links: ?tab=practice|playbook|trust, ?step=playbook|dryrun, ?case=<id> (open that case's drawer).
    try {
      // Read the deep link once: dev StrictMode runs this effect twice and the first run clears the URL.
      if (!deepLink.current) deepLink.current = new URLSearchParams(window.location.search);
      const q = deepLink.current;
      const step = q.get("step");
      const hasRun = Object.keys(s?.results ?? {}).length > 0;
      const t = q.get("tab");
      if ((step === "playbook" || t === "playbook") && s?.playbook) setPhase("playbook");
      if ((step === "dryrun" || t === "practice" || q.get("case")) && s?.playbook && hasRun) {
        setPhase("dryrun");
        if (q.get("case")) setDrawer(q.get("case"));
      }
      // Supervised employees open on Trust, unless a link asks for Practice or Playbook.
      if (e?.handedOffAt) setTab(t === "practice" || t === "playbook" || step || q.get("case") ? "flow" : "trust");
      if (q.toString()) window.history.replaceState(null, "", window.location.pathname);
    } catch {}
    setLoaded(true);
  }, [routeId]);

  useEffect(() => {
    if (!loaded || missing) return;
    if (variant === "home") {
      // Keep only the unfinished text between visits.
      writeFlow(DRAFT_ID, { phase: "explain", reached: 1, text, playbook: null, sample: null, replay: false, results: {}, shown: [], ownCases: [], runId: null });
      return;
    }
    const state: FlowState = {
      phase,
      reached,
      text,
      playbook,
      sample,
      replay,
      results,
      shown,
      ownCases,
      runId: runId.current,
    };
    writeFlow(empId ?? DRAFT_ID, state);
  }, [loaded, missing, variant, empId, phase, reached, text, playbook, sample, replay, results, shown, ownCases]);

  // Edits to the playbook bump "last updated" (not the first load).
  const lastPlaybook = useRef<Playbook | null | undefined>(undefined);
  useEffect(() => {
    if (!loaded) return;
    if (lastPlaybook.current === undefined) {
      lastPlaybook.current = playbook;
      return;
    }
    if (lastPlaybook.current !== playbook && empId) touchEmployee(empId);
    lastPlaybook.current = playbook;
  }, [loaded, playbook, empId]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));

  const go = (p: Phase) => {
    setPracticeEmpty(false);
    setPhase(p);
    setReached((r) => Math.max(r, stepOf(p)) as StepKey);
    window.scrollTo({ top: 0 });
  };

  /* ---------- Build ---------- */

  const startBuild = async (briefing: string) => {
    if (wordCount(briefing) < MIN_WORDS) return; // the start box explains this itself
    const id = ++run.current;
    const started = Date.now();
    setNotice(null);
    setPending(null);
    setPhase("building");
    try {
      const res = await postJSON<{ playbook?: Playbook; replay: boolean; sample: SampleId | null; describesJob?: boolean }>(
        "/api/playbook",
        { briefing },
      );
      if (id !== run.current) return;
      // No job in the text (the model says so, or there are no steps): create nothing, stay here, keep the text.
      if (res.describesJob === false || !res.playbook || res.playbook.path.length === 0) {
        setPhase("explain");
        setNotice({ text: NO_JOB, tone: "warn" });
        return;
      }
      const built = res.playbook;
      const wait = res.replay ? Math.max(0, REPLAY_BUILD_MS - (Date.now() - started)) : 0;
      later(() => {
        if (id !== run.current) return;
        setSample(res.sample ?? sampleOf(briefing));
        setReplay(res.replay);
        setPending(built);
      }, wait);
    } catch (err) {
      if (id !== run.current) return;
      setPhase("explain");
      setNotice(
        (err as Error).message === "cap"
          ? { text: RESTING }
          : { text: SLOW, action: { label: "Try again", run: () => startBuild(briefing) } },
      );
    }
  };

  const onSample = (id: SampleId) => {
    const briefing = SAMPLES[id].briefing;
    setText(briefing);
    setNotice(null);
    startBuild(briefing); // a sample fills the box and starts building at once
  };

  const onBuilt = useCallback(() => {
    if (!pending) return;
    const L = live.current; // the progress screen may call an older copy of this function
    if (variant === "home") {
      // Home only starts the build: create the employee, store its first state, and open it.
      const org0 = readOrg();
      const at = Date.now();
      const id0 = newEmployeeId();
      const e0: Employee = {
        id: id0,
        name: employeeName(pending, L.sample, org0.employees),
        job: pending.job.name,
        sample: L.sample,
        briefing: L.text,
        author: "Kushaj Agarwal",
        createdAt: at,
        updatedAt: at,
        startPlaybook: pending,
        replay: L.replay,
      };
      mutateOrg((o) => ({ ...o, employees: [e0, ...o.employees] }));
      writeFlow(id0, { phase: "playbook", reached: 2, text: L.text, playbook: pending, sample: L.sample, replay: L.replay, results: {}, shown: [], ownCases: [], runId: null });
      logEvent("built", `Playbook built for ${e0.name} from pasted notes`, id0);
      removeFlow(DRAFT_ID);
      router.push(`/employee/${id0}`);
      return;
    }
    setPlaybook(pending);
    setPending(null);
    setOwnCases([]); // a new playbook gets new test cases
    setResults({});
    setShown([]);
    runId.current = null;
    // The playbook becomes an employee (a new card on "AI employees"), named from the job.
    const org = readOrg();
    const now = Date.now();
    if (L.empId && org.employees.some((x) => x.id === L.empId)) {
      // Rebuilt from edited notes: same employee, new first playbook.
      touchEmployee(L.empId!, { startPlaybook: pending, briefing: L.text, sample: L.sample, replay: L.replay, job: pending.job.name });
      logEvent("built", `Playbook rebuilt for ${L.emp?.name ?? "employee"}`, L.empId!);
    } else {
      const id = newEmployeeId();
      const e: Employee = {
        id,
        name: employeeName(pending, L.sample, org.employees),
        job: pending.job.name,
        sample: L.sample,
        briefing: L.text,
        author: "Kushaj Agarwal",
        createdAt: now,
        updatedAt: now,
        startPlaybook: pending,
        replay: L.replay,
      };
      mutateOrg((o) => ({ ...o, employees: [e, ...o.employees] }));
      logEvent("built", `Playbook built for ${e.name} from pasted notes`, id);
      removeFlow(DRAFT_ID);
      setEmpId(id);
      setEmp(e);
      try {
        window.history.replaceState(null, "", `/employee/${id}`);
      } catch {}
    }
    go("playbook");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  /* ---------- Edits and answers ---------- */

  const showChange = (next: Playbook, changedIds: string[]) => {
    setPlaybook(next);
    setFlash(new Set(changedIds));
    later(() => setFlash(new Set()), 1000);
  };

  // One request for all answers ("Accept all" included). Answers are applied one batch at a time.
  const applyAnswers = async (answers: Answer[]) => {
    if (!playbook || answers.length === 0 || busy.size > 0) return;
    const id = run.current;
    setApplyError(null);
    setBusy(new Set(answers.map((a) => a.questionId)));
    try {
      const res = await postJSON<{ playbook: Playbook; changedIds: string[] }>("/api/playbook/apply", {
        playbook,
        answers,
        sample,
      });
      if (id !== run.current) return;
      showChange(res.playbook, res.changedIds);
      if (live.current.empId)
        logEvent("answered", `${answers.length === 1 ? "Answer" : `${answers.length} answers`} applied to the playbook`, live.current.empId);
    } catch {
      if (id === run.current) setApplyError({ answers });
    } finally {
      if (id === run.current) setBusy(new Set());
    }
  };

  /* ---------- Practice ---------- */

  // Samples have fixture cases (6 + 2 curveballs); your own notes get 6 generated ones.
  const fixtureCases = sample !== null;
  const cases = sample ? SAMPLE_CASES[sample] : ownCases;
  // What the cards show: each result with your current trust levels re-applied (V3 fix 1).
  const viewResults: Record<string, RunResult> = Object.fromEntries(
    Object.entries(results).map(([k, r]) => [k, applyTrust(r, playbook)]),
  );

  // Reveal finished cards one at a time, even when several land together.
  const reveal = (caseId: string) => {
    revealQueue.current.push(caseId);
    if (revealing.current) return;
    revealing.current = true;
    const tick = () => {
      const next = revealQueue.current.shift();
      if (!next) {
        revealing.current = false;
        return;
      }
      setShown((s) => (s.includes(next) ? s : [...s, next]));
      later(tick, REVEAL_GAP_MS);
    };
    tick();
  };

  const runOne = async (c: Case, pb: Playbook, id: number): Promise<RunResult | null> => {
    try {
      const res = await postJSON<{ result: RunResult }>(
        "/api/run",
        fixtureCases ? { playbook: pb, caseId: c.id, sample } : { playbook: pb, case: c, sample },
        40_000,
      );
      if (id !== run.current) return null;
      setResults((r) => ({ ...r, [c.id]: res.result }));
      reveal(c.id);
      return res.result;
    } catch {
      if (id === run.current) setFailed((f) => [...f, c.id]);
      return null;
    }
  };

  const startDryRun = async () => {
    if (!playbook || playbook.path.length === 0 || busy.size > 0) return; // no steps = nothing to practise; wait for answers still being applied
    const id = ++run.current;
    revealQueue.current = [];
    revealing.current = false;
    setResults({});
    setShown([]);
    setFailed([]);
    setDrawer(null);
    setRerunning([]);
    runId.current = `run-${Date.now()}`;
    if (empId) {
      upsertRun({ id: runId.current, employeeId: empId, at: Date.now(), total: cases.length || 8, done: 0, waiting: 0, draft: 0, needs: 0, learned: 0 });
      logEvent("run", `Practice run on ${cases.length || 6} cases`, empId);
    }
    go("dryrun");

    let toRun = cases;
    // Own process: write 6 test cases from the playbook first (once per playbook).
    if (!fixtureCases && toRun.length === 0) {
      setCasesState("writing");
      try {
        const res = await postJSON<{ cases: Case[] }>("/api/cases", { playbook }, 40_000);
        if (id !== run.current) return;
        toRun = res.cases;
        setOwnCases(res.cases);
        setCasesState("idle");
      } catch (err) {
        if (id === run.current) setCasesState((err as Error).message === "cap" ? "resting" : "error");
        return;
      }
    }
    toRun.forEach((c) => runOne(c, playbook, id));
  };

  /* ---------- Teach: answer once → rule → re-run ---------- */

  /**
   * Teach (an answer in the drawer) and Keep (a learned rule) both go through the same call:
   * the answer becomes a playbook rule, then the case — and only the cases it resolves — re-run.
   */
  const teach = async (caseId: string, answer: string, kind: "teach" | "keep" = "teach") => {
    const c = cases.find((x) => x.id === caseId);
    const r = results[caseId];
    if (!c || !r || !playbook || teaching) return false;
    const id = run.current;
    const before = { playbook, results };
    setTeaching(caseId);
    setTeachError(false);
    // Other cases still waiting on me: the model says which ones this answer actually resolves.
    const openCases = cases
      .filter((x) => x.id !== caseId && viewResults[x.id]?.status === "needs_you" && !results[x.id]?.risk)
      .map((x) => ({ caseId: x.id, question: viewResults[x.id]?.escalation?.question ?? results[x.id]?.summary ?? "" }));
    try {
      const res = await postJSON<{
        playbook: Playbook;
        changedIds: string[];
        refused?: boolean;
        resolvesCaseIds?: string[];
      }>("/api/playbook/apply", {
        playbook,
        teach: { caseId, case: fixtureCases ? undefined : c, result: r, answer, openCases, kind },
        sample,
      });
      if (id !== run.current) return false;
      setPlaybook(res.playbook);
      taughtIds.current = res.changedIds;
      setDrawer(null);
      if (!res.refused && empId)
        logEvent(kind === "keep" ? "kept" : "taught", `${kind === "keep" ? "Learned rule kept" : "Rule taught"}: ${answer.length > 100 ? `${answer.slice(0, 97)}…` : answer} · from ${c.title}`, empId);
      if (kind === "keep") {
        undoKeep.current[`case:${caseId}`] = before;
        keptRuleIds.current.push(...res.changedIds);
      }

      // Re-run this case, plus only the cases the new rule resolves.
      const resolves = new Set(res.resolvesCaseIds ?? []);
      const others = cases.filter((x) => resolves.has(x.id) && x.id !== caseId);
      const targets = [c, ...others];
      setRerunning(targets.map((x) => x.id));
      setToast(
        res.refused
          ? { text: "I didn't add that — it would skip a hard stop." }
          : kind === "keep"
            ? { text: "Kept. It's in the playbook — re-running the case.", action: { label: "See it", run: seeTaught } }
            : { text: "Added your answer to the playbook as a rule.", action: { label: "See it", run: seeTaught } },
      );
      const after = await Promise.all(
        targets.map(async (x) => {
          const out = await runOne(x, res.playbook, id);
          setRerunning((ids) => ids.filter((y) => y !== x.id));
          return out;
        }),
      );
      if (id !== run.current) return true;
      const resolved = after.slice(1).filter((x) => x && x.status !== "needs_you").length;
      if (resolved > 0) {
        setToast({
          text: `Applied your answer to ${resolved} more ${resolved === 1 ? "case" : "cases"}.`,
          action: { label: "See it", run: seeTaught },
        });
      }
      return true;
    } catch {
      if (id === run.current) {
        setTeachError(true);
        if (kind === "keep") setToast({ text: "That took longer than expected. Try Keep again." });
      }
      return false;
    } finally {
      if (id === run.current) setTeaching(null);
    }
  };

  // "See it" in the toast: open the playbook with the taught items highlighted.
  function seeTaught() {
    setToast(null);
    go("playbook");
    later(() => {
      setFlash(new Set(taughtIds.current));
      later(() => setFlash(new Set()), 1200);
    }, 250);
  }

  const retryCase = (caseId: string) => {
    const c = cases.find((x) => x.id === caseId);
    if (!c || !playbook) return;
    setFailed((f) => f.filter((x) => x !== caseId));
    runOne(c, playbook, run.current);
  };

  /* ---------- Drafts and what I learned ---------- */

  // Approving a draft finishes the case (nothing is sent for real in practice).
  const approveDraft = (caseId: string, body: string) => {
    const r = viewResults[caseId];
    if (!r?.draft) return;
    const edited = body.trim() !== r.draft.body.trim();
    const base = r.summary.replace(/[\s,;—–-]*(awaiting|waiting for|ready for|pending)\b.*$/i, "").replace(/\.$/, "");
    setResults((all) => ({
      ...all,
      [caseId]: {
        ...r,
        status: "done",
        approved: true,
        outcome: `${r.draft!.action.split(/[,+]/)[0].trim()} · approved`,
        summary: `${base} · approved · sent in a live run`,
        draft: { ...r.draft!, body },
        verification: `You approved ${edited ? "an edited" : "the"} draft: “${r.draft!.action}”. In a live run I'd send it now.`,
        log: [...r.log, { step: "Your OK", saw: edited ? "Your edited draft" : "The draft", did: "Approved and sent", mode: "did" }],
      },
    }));
    setDrawer(null);
    setToast({ text: "Approved. In a live run I'd send it now." });
    if (empId) logEvent("approved", `Draft approved · ${r.draft.action} (${cases.find((c) => c.id === caseId)?.title ?? caseId})`, empId);
  };

  // Ask first: you give the go-ahead for this one case (the trust level itself stays Ask first).
  const goAhead = (caseId: string) => {
    const raw = results[caseId];
    if (!raw) return;
    const base = raw.summary.replace(/\.$/, "");
    setResults((all) => ({
      ...all,
      [caseId]: {
        ...raw,
        status: "done",
        approved: true,
        outcome: raw.outcome ?? raw.draft?.action ?? "Done",
        summary: `${base} · go-ahead given`,
        log: [...raw.log, { step: "Your go-ahead", saw: "Set to Ask first", did: "You said go ahead; done", mode: "did" }],
      },
    }));
    setDrawer(null);
  };

  // Learned rules: from curveball cases handled safely, plus what you taught during this run.
  const learnedItems: LearnedItem[] = playbook
    ? [
        ...cases
          .filter((c) => c.curveball && results[c.id]?.learned && shown.includes(c.id))
          .map((c) => ({
            key: `case:${c.id}`,
            when: keptText.current[`case:${c.id}`]?.when ?? results[c.id].learned!.when,
            then: keptText.current[`case:${c.id}`]?.then ?? results[c.id].learned!.then,
            from: c.title,
            state: (learnedState[`case:${c.id}`] === "kept" ? "kept" : "new") as LearnedItem["state"],
          }))
          .filter((it) => learnedState[it.key] !== "dropped"),
        ...playbook.rules
          .filter((r) => r.source === "taught" && !keptRuleIds.current.includes(r.id))
          .map((r) => ({ key: `rule:${r.id}`, when: r.when, then: r.then, from: "your answer", state: "kept" as const })),
      ]
    : [];

  // Keep re-runs its source case, exactly like Teach (V3 fix 5).
  const keepLearned = async (key: string) => {
    if (!key.startsWith("case:")) return;
    const r = results[key.slice(5)];
    if (!r?.learned) return;
    const learned = r.learned;
    const ok = await teach(key.slice(5), `${learned.when} → ${learned.then}`, "keep");
    if (ok) {
      keptText.current[key] = learned;
      setLearnedState((s) => ({ ...s, [key]: "kept" }));
    }
  };

  // Undo a Keep: the playbook and the re-run case go back to how they were.
  const undoLearned = (key: string) => {
    const snap = undoKeep.current[key];
    if (snap) {
      setPlaybook(snap.playbook);
      setResults(snap.results);
      delete undoKeep.current[key];
      delete keptText.current[key];
    }
    setLearnedState((s) => ({ ...s, [key]: undefined as unknown as "kept" }));
  };

  const dropLearned = (key: string) => {
    if (!playbook) return;
    if (key.startsWith("rule:")) {
      const ruleId = key.slice(5);
      setPlaybook({ ...playbook, rules: playbook.rules.filter((x) => x.id !== ruleId) });
    }
    setLearnedState((s) => ({ ...s, [key]: "dropped" }));
  };

  // Keep this practice run's row current: counts change as cards land, drafts get approved, rules are taught.
  const learnedCount = Math.max(playbook?.rules.filter((r) => r.source === "taught").length ?? 0, playbook?.taught?.length ?? 0);
  const runSig =
    Object.entries(viewResults)
      .filter(([cid]) => shown.includes(cid))
      .map(([cid, r]) => `${cid}:${r.status}`)
      .join(",") + `|${learnedCount}`;
  useEffect(() => {
    if (!loaded || !empId || !runId.current || shown.length === 0) return;
    const c = { done: 0, waiting: 0, draft: 0, needs: 0 };
    for (const cid of shown) {
      const st = viewResults[cid]?.status;
      if (st === "done") c.done++;
      else if (st === "waiting") c.waiting++;
      else if (st === "draft") c.draft++;
      else if (st === "needs_you") c.needs++;
    }
    upsertRun({
      id: runId.current,
      employeeId: empId,
      at: Number(runId.current.slice(4)) || Date.now(),
      total: cases.length,
      ...c,
      learned: learnedCount,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runSig]);

  // Earned autonomy: move an action up one level (it starts over at 0/20 there), or ask again later.
  const patchAutonomy = (trustId: string, rec: Record<string, unknown> | null) => {
    if (!empId || !emp) return;
    const next = { ...(emp.autonomy ?? {}) };
    if (rec) next[trustId] = rec as unknown as (typeof next)[string];
    touchEmployee(empId, { autonomy: next });
    setEmp((e) => (e ? { ...e, autonomy: next } : e));
  };
  const promoteAction = (trustId: string) => {
    const t = playbook?.trust.find((x) => x.id === trustId);
    const to = t && nextLevel(t.level);
    if (!playbook || !t || !to || !empId) return;
    showChange({ ...playbook, trust: playbook.trust.map((x) => (x.id === trustId ? { ...x, level: to } : x)) }, [trustId]);
    patchAutonomy(trustId, { streak: 0, edits: 0 });
    logEvent("trust", `Trust raised: ${t.action} · ${LEVEL_LABEL[t.level]} → ${LEVEL_LABEL[to]} (approved by Kushaj Agarwal)`, empId);
    setToast({ text: `Moved to ${LEVEL_LABEL[to]}. It starts at 0/20 there.` });
  };
  const snoozeAction = (trustId: string) => {
    const rec = emp?.autonomy?.[trustId];
    if (!rec) return;
    patchAutonomy(trustId, { ...rec, snoozed: true });
    setToast({ text: `Okay — I'll ask again after ${SNOOZE_CASES} more cases.` });
  };

  // Step ④: a simulated hand-off. Nothing goes live; the employee card shows "Supervised".
  const handOff = () => {
    if (!empId) return;
    setTab("flow");
    if (!emp?.handedOffAt) {
      const at = Date.now();
      touchEmployee(empId, { handedOffAt: at });
      setEmp((e) => (e ? { ...e, handedOffAt: at } : e));
      logEvent("handoff", `${emp?.name ?? "Employee"} handed off for a supervised start (simulated)`, empId);
    }
    go("handoff");
  };

  // "Not ready" (an open conflict, or under 50%) can't be handed off: send the user to the questions instead.
  const gate = (() => {
    if (!playbook || readiness(playbook).label !== "Not ready") return null;
    const { open, conflicts } = questionCounts(playbook);
    const n = conflicts || open;
    const noun = conflicts ? "conflict" : "question";
    return {
      note: conflicts
        ? `Not ready to hand off: ${conflicts} ${conflicts === 1 ? "conflict is" : "conflicts are"} still open.`
        : "Not ready to hand off: there are still gaps to fill.",
      label: n > 0 ? `Resolve ${n} ${noun}${n === 1 ? "" : "s"} first` : "Fill the gaps first",
      resolve: () => {
        go("playbook");
        const q = playbook.questions.find((x) => !x.answered && x.kind === "conflict") ?? playbook.questions.find((x) => !x.answered);
        if (q) later(() => setFocus((f) => ({ id: q.id, n: (f?.n ?? 0) + 1 })), 350);
      },
    };
  })();

  // Start over: reset this employee at once (to its first state), with a 10 s Undo instead of a confirm dialog.
  const reset = () => {
    const snapshot = { phase, reached, text, playbook, sample, replay, results, shown, ownCases, runId: runId.current };
    const before = { handedOffAt: emp?.handedOffAt, autonomy: emp?.autonomy };
    clearAll();
    if (emp?.startPlaybook && empId) {
      restore(initialFlow(emp));
      const start = { handedOffAt: emp.startHandedOffAt, autonomy: emp.startAutonomy };
      touchEmployee(empId, start);
      setEmp((e) => (e ? { ...e, ...start } : e));
      setTab("flow");
    }
    if (snapshot.playbook || snapshot.text) {
      setToast({
        text: "Started over.",
        action: {
          label: "Undo",
          run: () => {
            restore(snapshot);
            if (empId) {
              touchEmployee(empId, before);
              setEmp((e) => (e ? { ...e, ...before } : e));
            }
          },
        },
        ms: 10_000,
      });
    }
  };

  const restore = (s: {
    phase: Phase;
    reached: 1 | 2 | 3 | 4;
    text: string;
    playbook: Playbook | null;
    sample: SampleId | null;
    replay: boolean;
    results: Record<string, RunResult>;
    shown: string[];
    ownCases: Case[];
    runId?: string | null;
  }) => {
    setToast(null);
    runId.current = s.runId ?? null;
    setText(s.text);
    setPlaybook(s.playbook);
    setReached(s.reached as StepKey);
    setSample(s.sample);
    setReplay(s.replay);
    setResults(s.results);
    setShown(s.shown);
    setOwnCases(s.ownCases);
    setPhase(s.phase === "building" ? "explain" : s.phase);
  };

  const clearAll = () => {
    run.current++;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase("explain");
    setReached(1);
    setText("");
    setPlaybook(null);
    setPending(null);
    setNotice(null);
    setBusy(new Set());
    setApplyError(null);
    setSample(null);
    setReplay(false);
    setResults({});
    setShown([]);
    setFailed([]);
    setDrawer(null);
    setRerunning([]);
    setTeaching(null);
    setToast(null);
    setOwnCases([]);
    setLearnedState({});
    setCasesState("idle");
    revealQueue.current = [];
    revealing.current = false;
    runId.current = null;
    if (!empId) removeFlow(DRAFT_ID);
  };

  const closeDrawer = useCallback(() => setDrawer(null), []);

  // A "Missing" chip jumps to what's missing: its question, its rule (with Confirm / Edit), or its section.
  const onMissingChip = (chip: MissingChip) => {
    if (chip.questionId) return setFocus((f) => ({ id: chip.questionId!, n: (f?.n ?? 0) + 1 }));
    if (chip.ruleId) return setFocusRule((f) => ({ id: chip.ruleId!, n: (f?.n ?? 0) + 1 }));
    const SECTION: Record<string, string> = {
      trigger: "sec-header", owner: "sec-header", goal: "sec-header", systems: "sec-header",
      path: "sec-path", trust: "sec-trust", deadlines: "sec-deadlines", rules: "sec-rules",
      approvals: "sec-approvals", hardStops: "sec-hardStops",
    };
    const el = document.getElementById(SECTION[chip.section ?? ""] ?? "sec-header");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.classList.add("flash");
    later(() => el?.classList.remove("flash"), 1000);
  };
  const hideToast = useCallback(() => setToast(null), []);
  const onCopied = (ok: boolean) =>
    setToast({ text: ok ? "Copied the playbook as JSON." : "Couldn't reach the clipboard. Try again." });

  const onGo = (s: StepKey) => {
    if (s === 3 && shown.length === 0) return startDryRun();
    go(s === 1 ? "explain" : s === 2 ? "playbook" : s === 3 ? "dryrun" : "handoff");
  };

  if (!loaded) return null;

  if (missing)
    return (
      <div className="mx-auto max-w-[640px] px-6 py-16">
        <EmptyState
          icon={Bot}
          text="That AI employee isn't in this browser. It may have been created on another device."
          action={{ label: "Back to AI employees", href: "/employees" }}
        />
      </div>
    );

  // Home hosts just the start box (and, once the build finishes, opens the new employee).
  if (variant === "home") {
    return (
      <>
        <ExplainStep
          variant="home"
          text={text}
          onText={(t) => {
            setText(t);
            if (notice) setNotice(null);
          }}
          building={phase === "building"}
          dataReady={pending !== null}
          onBuild={() => startBuild(text)}
          onSample={onSample}
          onBuilt={onBuilt}
          notice={notice}
        />
        <Toast msg={toast} onDone={hideToast} />
      </>
    );
  }

  const supervised = !!emp?.handedOffAt;
  const status = employeeStatus(emp, playbook);
  const showTrust = supervised && tab === "trust" && !!playbook && !!emp;
  const org = snap?.org;
  const showTabs = !!emp && !!playbook && phase !== "explain" && phase !== "building";
  const tabs: { key: "practice" | "playbook" | "trust"; label: string; active: boolean; go: () => void }[] = [
    {
      key: "practice",
      label: "Practice",
      active: !showTrust && (phase === "dryrun" || practiceEmpty),
      go: () => {
        setTab("flow");
        if (phase === "dryrun") return;
        if (shown.length === 0 && Object.keys(results).length === 0) {
          setPracticeEmpty(true);
          window.scrollTo({ top: 0 });
        } else go("dryrun");
      },
    },
    {
      key: "playbook",
      label: "Playbook",
      active: !showTrust && phase === "playbook" && !practiceEmpty,
      go: () => {
        setTab("flow");
        go("playbook");
      },
    },
    ...(supervised ? [{ key: "trust" as const, label: "Trust", active: showTrust, go: () => setTab("trust") }] : []),
  ];

  const runDone = cases.length > 0 && cases.every((c) => shown.includes(c.id)) && rerunning.length === 0 && failed.length === 0;

  return (
    <div className="min-h-[calc(100vh-3.5rem)]">
      <Header
        current={stepOf(phase)}
        reached={reached}
        onGo={onGo}
        onReset={reset}
        title={emp?.name ?? "New AI employee"}
        subtitle={emp?.job}
        hideSteps={supervised}
        status={playbook ? { label: status.label, tone: status.tone, left: status.left } : undefined}
        handedOff={status.handedOff}
        systems={emp ? exampleSystems(emp, playbook) : undefined}
        onConnect={emp ? () => v2.open(toolsSpec(() => {})) : undefined}
        showReset={reached > 1 || text.length > 0}
      />

      {showTabs && (
        <div role="tablist" className="mx-auto flex max-w-[1200px] gap-1 border-b border-line px-6">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={t.active}
              onClick={t.go}
              className={`-mb-px h-11 border-b-2 px-3 text-[0.9375rem] transition-colors ${
                t.active ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {showTrust && playbook && emp && (
        <TrustTab
          employee={emp}
          playbook={playbook}
          flash={flash}
          history={org ? historyFor(org, emp.id) : []}
          onPromote={promoteAction}
          onSnooze={snoozeAction}
        />
      )}

      {!showTrust && (
        <>
      {(phase === "explain" || phase === "building") && (
        <ExplainStep
          text={text}
          onText={(t) => {
            setText(t);
            if (notice) setNotice(null);
          }}
          building={phase === "building"}
          dataReady={pending !== null}
          onBuild={() => startBuild(text)}
          onSample={onSample}
          onBuilt={onBuilt}
          notice={notice}
        />
      )}

      {phase === "playbook" && playbook && practiceEmpty && (
        <section className="mx-auto max-w-[640px] px-6 pt-16 pb-24 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">No practice run yet</h2>
          <p className="mt-2 text-muted">
            {playbook.path.length === 0
              ? "No steps were found in this playbook, so there is nothing to practise yet."
              : `Practice runs your playbook on ${sample ? SAMPLE_CASES[sample].length : 6} realistic cases, including surprises, so you can see what it will and won't do alone. Nothing touches real systems.`}
          </p>
          <Button size="lg" className="mt-6" disabled={busy.size > 0 || playbook.path.length === 0} onClick={startDryRun}>
            Run practice on {sample ? SAMPLE_CASES[sample].length : 6} cases <ArrowRight className="h-4 w-4" />
          </Button>
        </section>
      )}

      {phase === "playbook" &&
        playbook &&
        !practiceEmpty &&
        (() => {
          const { score, missing } = readiness(playbook);
          const noSteps = playbook.path.length === 0;
          const open = playbook.questions.filter((q) => !q.answered);
          return (
            <PlaybookView
              playbook={playbook}
              exportSlot={<ExportButtons playbook={playbook} onCopied={onCopied} />}
              briefing={emp?.briefing || text}
              hideCta={supervised}
              onChange={showChange}
              flash={flash}
              onDryRun={startDryRun}
              caseCount={sample ? SAMPLE_CASES[sample].length : 6}
              focusRule={focusRule}
              ctaPrimary={open.length === 0}
              ctaBusy={busy.size > 0 || noSteps}
              ctaNote={
                noSteps
                  ? "No steps were found in this playbook, so there is nothing to practise yet."
                  : status.label === "Not ready" || score < 70
                    ? "You can run it now. I'll just ask more questions during the run."
                    : undefined
              }
              aside={
                <div className="space-y-4">
                  {!supervised && open.length > 0 && <ReadinessCard missing={missing.filter((m) => !m.questionId)} onChip={onMissingChip} />}
                  <QuestionsPanel
                    missing={missing}
                    onChip={onMissingChip}
                    questions={playbook.questions}
                    voices={playbook.voices}
                    busy={busy}
                    focusId={focus}
                    error={applyError ? SLOW : null}
                    onRetry={() => applyError && applyAnswers(applyError.answers)}
                    onAnswer={(qid, t) => applyAnswers([{ questionId: qid, text: t }])}
                    canAcceptAll={!noSteps}
                    askPerson={(q) => contactLabel(pickContact(playbook, q))}
                    onAcceptAll={() => applyAnswers(open.map((q) => ({ questionId: q.id, text: q.suggestedAnswer })))}
                  />
                </div>
              }
            />
          );
        })()}

      {phase === "dryrun" && (
        <div className="pb-28">
          <DryRunView
            cases={cases}
            preparing={cases.length === 0 ? (casesState === "idle" ? "writing" : casesState) : null}
            onRetryCases={startDryRun}
            caption={replay && sample ? "Recorded sample run · try your own notes to see it live" : undefined}
            onPastWork={() => v2.open(toolsSpec(() => {}))}
            askPerson={(q) => (playbook ? contactLabel(pickContact(playbook, q)) : "")}
            exportSlot={playbook && <ExportButtons playbook={playbook} onCopied={onCopied} />}
            learnedSlot={
              playbook && (
                <LearnedPanel
                  items={learnedItems}
                  rules={playbook.rules.length}
                  today={playbook.rules.filter((r) => r.source === "taught").length}
                  onKeep={keepLearned}
                  onDrop={dropLearned}
                  onUndo={undoLearned}
                  busy={teaching}
                />
              )
            }
            results={viewResults}
            shown={shown}
            failed={failed}
            onOpen={(cid) => {
              setTeachError(false);
              setDrawer(cid);
            }}
            onRetry={retryCase}
            rerunning={rerunning}
            history={supervised}
          />
          {emp && org && <EarlierRuns runs={earlierRuns(org, emp.id, runId.current)} />}
        </div>
      )}

      {phase === "dryrun" && runDone && empId && !supervised && (
        <div className="fixed right-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur" style={{ left: "var(--sidebar-w, 0px)" }}>
          <div className="mx-auto flex max-w-[1200px] flex-col flex-wrap items-center justify-center gap-x-5 gap-y-2 px-6 py-4 sm:flex-row">
            <p className="text-center text-sm text-muted">
              {gate ? gate.note : supervised ? "This employee is already supervised." : "Happy with how it handled these? Start it supervised — nothing goes live."}
            </p>
            {gate ? (
              <Button size="lg" onClick={gate.resolve}>
                {gate.label} <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="lg" onClick={handOff}>
                {supervised ? "View hand-off summary" : "Hand off to an AI employee"} <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      )}

      {phase === "handoff" && playbook && !gate && (
        <HandoffSummary name={emp?.name ?? "This employee"} playbook={playbook} cases={cases.length} onOpenTrust={() => setTab("trust")} />
      )}
      {phase === "handoff" && gate && (
        <section className="mx-auto max-w-[640px] px-6 pt-14 pb-24">
          <div className="rounded-2xl border border-line p-8 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">Not ready to hand off yet</h2>
            <p className="mt-2 text-muted">{gate.note}</p>
            <Button size="lg" className="mt-6" onClick={gate.resolve}>
              {gate.label} <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </section>
      )}
        </>
      )}

      <LogDrawer
        open={!!drawer}
        c={cases.find((c) => c.id === drawer)}
        r={drawer ? viewResults[drawer] : undefined}
        playbook={playbook}
        onClose={closeDrawer}
        draftSlot={
          drawer && viewResults[drawer]?.draft ? (
            <DraftBox r={viewResults[drawer]} onApprove={(body) => approveDraft(drawer, body)} />
          ) : undefined
        }
      >
        {drawer && viewResults[drawer]?.askFirst && (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => goAhead(drawer)}
              className="inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-dark"
            >
              Go ahead
            </button>
            <span className="text-xs text-muted">Just this case. It stays set to Ask first.</span>
          </div>
        )}
        {drawer && viewResults[drawer]?.status === "needs_you" && !viewResults[drawer]?.askFirst && (
          <TeachBox
            r={viewResults[drawer]}
            teaching={teaching === drawer}
            error={teachError}
            onTeach={(answer) => teach(drawer, answer)}
          />
        )}
      </LogDrawer>

      <Toast msg={toast} onDone={hideToast} />

    </div>
  );
}
