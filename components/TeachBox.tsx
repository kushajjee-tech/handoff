"use client";
import { useEffect, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { RunResult } from "@/lib/types";
import { Button } from "./ui";

/** The answer half of the "I need you" box: suggested answer → Edit → Teach it. */
export function TeachBox({
  r,
  teaching,
  error,
  onTeach,
}: {
  r: RunResult;
  teaching: boolean;
  error: boolean;
  onTeach: (answer: string) => void;
}) {
  const suggested = r.escalation?.suggestedAnswer ?? "";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggested);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDraft(suggested);
    setEditing(false);
  }, [suggested]);
  useEffect(() => {
    // Focus and select everything, so typing replaces the suggestion.
    // (Runs right after the textarea mounts; no animation frame, which pauses in background tabs.)
    if (editing && ta.current) {
      ta.current.focus();
      ta.current.select();
    }
  }, [editing]);

  if (r.guardNote) {
    return (
      <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[0.9375rem] text-red-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        <span>{r.guardNote}</span>
      </div>
    );
  }

  const answer = editing ? draft : suggested;
  return (
    <div className="mt-3">
      {editing ? (
        <textarea
          ref={ta}
          rows={3}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && draft.trim() && !teaching) {
              e.preventDefault();
              onTeach(draft);
            }
            if (e.key === "Escape") {
              e.stopPropagation();
              setEditing(false);
            }
          }}
          className="block w-full resize-none rounded-lg border border-accent/50 bg-white px-3 py-2 text-[0.9375rem] leading-relaxed outline-none ring-2 ring-accent/10"
        />
      ) : (
        <div className="rounded-lg border border-accent/15 bg-white px-3 py-2 text-[0.9375rem] leading-relaxed">
          {suggested}
        </div>
      )}
      {!editing && r.escalation?.isGuess && <GuessNote />}
      <div className="mt-3 flex items-center gap-2">
        {teaching ? (
          <span className="flex items-center gap-2 text-sm text-muted">
            <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
            Turning this into a rule…
          </span>
        ) : (
          <>
            <Button className="h-9 px-4 text-sm" disabled={!answer.trim()} onClick={() => onTeach(answer)}>
              Teach it
            </Button>
            {!editing && (
              <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setEditing(true)}>
                Edit
              </Button>
            )}
            {editing && (
              <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            )}
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-amber-900">That took longer than expected. Try again.</p>}
      {!teaching && !error && (
        <p className="mt-2 text-xs text-muted">I&apos;ll add it to the playbook and re-run this case.</p>
      )}
    </div>
  );
}

export function GuessNote() {
  return <p className="mt-1.5 text-xs text-faint">My guess — not in your notes.</p>;
}
