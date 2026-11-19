"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion } from "framer-motion";
import { Check, MessageCircle } from "lucide-react";
import { chipLabel, type Playbook } from "@/lib/types";
import type { MissingChip } from "@/lib/readiness";
import { Button } from "./ui";
import { askSpec, useV2, V2Pill } from "./V2";
import { GuessNote } from "./TeachBox";

type Question = Playbook["questions"][number];

/* ---------- Also to confirm ---------- */

/**
 * Missing items that no open question covers (an unsure rule, an empty section). The status and the
 * counts live in the page header; the questions panel lists everything else, so nothing repeats here.
 */
export function ReadinessCard({ missing, onChip }: { missing: MissingChip[]; onChip: (chip: MissingChip) => void }) {
  if (missing.length === 0) return null;
  return (
    <div className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-0.5 text-sm text-muted">Also to confirm:</span>
        {missing.map((m) => (
          <MissingButton key={m.label} m={m} onChip={onChip} />
        ))}
      </div>
    </div>
  );
}

/** Every "Missing" chip is a real button that jumps to what's missing (V3 fixes 3 and 15). */
export function MissingButton({ m, onChip }: { m: MissingChip; onChip: (chip: MissingChip) => void }) {
  return (
    <button
      type="button"
      title="Click to change"
      onClick={() => onChip(m)}
      className={`rounded-full border px-2.5 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
        m.conflict
          ? "border-red-200 bg-red-50 text-red-800 hover:bg-red-100"
          : m.questionId || m.ruleId
            ? "border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 hover:bg-amber-100"
            : "border-line bg-soft text-muted hover:text-ink"
      }`}
    >
      {m.label}
    </button>
  );
}

function useCountUp(target: number) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const ctl = animate(from.current, target, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (x) => {
        from.current = x;
        setV(x);
      },
    });
    return () => ctl.stop();
  }, [target]);
  return v;
}

/* ---------- Questions ---------- */

export function QuestionsPanel({
  questions,
  voices,
  busy,
  focusId,
  onAnswer,
  onAcceptAll,
  canAcceptAll = true,
  askPerson,
  error,
  onRetry,
  missing,
  onChip,
}: {
  questions: Question[];
  /** What readiness still misses: the header never contradicts it (V3 fix 4). */
  missing: MissingChip[];
  onChip: (chip: MissingChip) => void;
  voices: Playbook["voices"];
  error: string | null;
  onRetry: () => void;
  /** Question ids currently being applied to the playbook. */
  busy: Set<string>;
  /** Set by clicking a "Missing" chip: scroll to and flash that question. */
  focusId: { id: string; n: number } | null;
  onAnswer: (id: string, text: string) => void;
  onAcceptAll: () => void;
  /** false for a playbook with no steps: there is nothing to accept suggestions into. */
  canAcceptAll?: boolean;
  /** Who the question would go to ("Meera (Finance lead)"): taken from the playbook, never invented. */
  askPerson: (question: string) => string;
}) {
  // Conflicts first, then gaps, then unsure items.
  const rank = { conflict: 0, gap: 1, unsure: 2 } as const;
  const ordered = [...questions].sort((a, b) => rank[a.kind] - rank[b.kind]);
  const open = ordered.filter((q) => !q.answered);
  const firstOpen = open[0]?.id;
  const anyBusy = busy.size > 0;

  return (
    <div className="rounded-xl border border-line">
      <div className="flex items-start gap-2.5 border-b border-line px-4 py-3.5">
        <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="min-w-0 flex-1 font-medium">
          {open.length > 0
            ? `${countWord(open.length)} open ${open.length === 1 ? "question" : "questions"}`
            : missing.length === 0
              ? "That's everything I needed."
              : `${countWord(missing.length)} ${missing.length === 1 ? "thing" : "things"} left:`}
          {open.length === 0 && missing.length === 0 && (
            <div className="mt-0.5 text-sm font-normal text-muted">Let's try it on real cases.</div>
          )}
          {open.length === 0 && missing.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 font-normal">
              {missing.map((m) => (
                <MissingButton key={m.label} m={m} onChip={onChip} />
              ))}
            </div>
          )}
        </div>
      </div>

      {canAcceptAll && open.length > 1 && (
        <div className="border-b border-line px-4 py-2.5 text-center">
          <button
            type="button"
            disabled={anyBusy}
            onClick={onAcceptAll}
            className="text-[0.9375rem] font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50"
          >
            Accept all suggestions
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 border-b border-line bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          {error}
          <button type="button" onClick={onRetry} className="font-medium underline-offset-4 hover:underline">
            Try again
          </button>
        </div>
      )}

      <ol className="divide-y divide-line">
        {ordered.map((q) => (
          <QuestionItem
            key={q.id}
            q={q}
            voices={voices}
            primary={q.id === firstOpen}
            busy={busy.has(q.id)}
            locked={anyBusy}
            focus={focusId?.id === q.id ? focusId.n : 0}
            onAnswer={(t) => onAnswer(q.id, t)}
            person={askPerson(q.question)}
          />
        ))}
      </ol>

      {canAcceptAll && open.length > 1 && (
        <div className="border-t border-line px-4 py-3 text-center">
          <button
            type="button"
            disabled={anyBusy}
            onClick={onAcceptAll}
            className="text-[0.9375rem] font-medium text-accent underline-offset-4 hover:underline disabled:opacity-50"
          >
            Accept all suggestions
          </button>
        </div>
      )}
    </div>
  );
}

function QuestionItem({
  q,
  voices,
  primary,
  busy,
  locked,
  focus,
  onAnswer,
  person,
}: {
  q: Question;
  voices: Playbook["voices"];
  primary: boolean;
  busy: boolean;
  /** Another answer is being applied; wait so updates never overwrite each other. */
  locked: boolean;
  focus: number;
  onAnswer: (text: string) => void;
  person: string;
}) {
  const v2 = useV2();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(q.suggestedAnswer);
  const [flash, setFlash] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!focus || !ref.current) return;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 1000);
    return () => clearTimeout(t);
  }, [focus]);

  useEffect(() => {
    // Focus and select everything, so typing replaces the suggestion.
    // (Runs right after the textarea mounts; no animation frame, which pauses in background tabs.)
    if (editing && taRef.current) {
      taRef.current.focus();
      taRef.current.select();
    }
  }, [editing]);

  return (
    <li ref={ref} id={`q-${q.id}`} className={`px-4 ${flash ? "flash" : ""}`}>
      {/* No exit animation: it would wait on animation frames, which pause in background tabs. */}
        {q.answered ? (
          <motion.div
            key="done"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2.5 py-3 text-[0.9375rem]"
          >
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
              <Check className="h-3 w-3" strokeWidth={3} />
            </span>
            <span className="min-w-0 truncate">
              <span className="text-muted">{cap(q.short ? chipLabel(q.short, q.question) : "Answer")}: </span>
              {q.answered}
            </span>
          </motion.div>
        ) : (
          <motion.div
            key="open"
            className="py-4"
          >
            {q.kind === "conflict" && q.sides?.length ? (
              <>
                <div className="mb-2 text-xs font-semibold tracking-wide text-red-700 uppercase">Conflict</div>
                <div className="grid grid-cols-2 gap-2">
                  {q.sides.map((side, i) => {
                    const v = voices.find((x) => x.id === side.voiceId);
                    return (
                      <div key={i} className="rounded-lg border border-line bg-soft p-2.5 text-sm">
                        <div className="font-medium">
                          {v?.name ?? "Someone"}
                          {v?.role && <span className="font-normal text-muted">, {v.role}</span>}
                        </div>
                        {v?.when && <div className="text-xs text-faint">{v.when}</div>}
                        <p className="mt-1 leading-snug">&ldquo;{side.says}&rdquo;</p>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[0.9375rem] font-medium">Which one wins?</p>
              </>
            ) : (
              <>
                <div className="mb-1 text-xs font-semibold tracking-wide text-faint uppercase">
                  {q.kind === "unsure" ? "Unsure" : "Gap"}
                </div>
                <p className="text-[0.9375rem] leading-relaxed">{q.question}</p>
              </>
            )}
            <p className="mt-1 text-sm text-muted">Why it matters: {lowerFirst(q.why)}</p>

            {editing ? (
              <textarea
                ref={taRef}
                value={draft}
                rows={2}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && draft.trim() && !locked) {
                    e.preventDefault();
                    onAnswer(draft);
                  }
                  if (e.key === "Escape") setEditing(false);
                }}
                className="mt-3 block w-full resize-none rounded-lg border border-accent/50 bg-white px-3 py-2 text-[0.9375rem] leading-relaxed outline-none ring-2 ring-accent/10"
              />
            ) : (
              <div className="mt-3 rounded-lg border border-accent/15 bg-accent-soft px-3 py-2 text-[0.9375rem] leading-relaxed">
                {q.suggestedAnswer}
              </div>
            )}
            {!editing && q.isGuess && <GuessNote />}

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
              {busy ? (
                <span className="flex items-center gap-2 text-sm text-muted">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
                  Updating the playbook…
                </span>
              ) : editing ? (
                <>
                  <Button className="h-8 px-3 text-sm" disabled={!draft.trim() || locked} onClick={() => onAnswer(draft)}>
                    Save answer
                  </Button>
                  <Button variant="ghost" className="h-8 px-3 text-sm" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant={primary ? "primary" : "secondary"}
                    className="h-8 px-3 text-sm"
                    disabled={locked}
                    onClick={() => onAnswer(q.suggestedAnswer)}
                  >
                    Use this
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-8 px-3 text-sm"
                    disabled={locked}
                    onClick={() => {
                      setDraft(q.suggestedAnswer);
                      setEditing(true);
                    }}
                  >
                    Edit
                  </Button>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() =>
                      v2.open(
                        askSpec({
                          person,
                          question: q.question,
                          answerMyself: () => {
                            setDraft(q.suggestedAnswer);
                            setEditing(true);
                          },
                        }),
                      )
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm text-muted hover:bg-soft hover:text-ink disabled:opacity-50"
                  >
                    Ask someone <V2Pill />
                  </button>
                </>
              )}
            </div>
          </motion.div>
        )}
    </li>
  );
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
const countWord = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
