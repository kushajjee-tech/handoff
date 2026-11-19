"use client";
import { useEffect, useRef, useState } from "react";
import { PencilLine } from "lucide-react";
import type { RunResult } from "@/lib/types";
import { Button } from "./ui";

/** Review draft: the work is done, the final action waits for your OK at this trust level. */
export function DraftBox({ r, onApprove }: { r: RunResult; onApprove: (body: string) => void }) {
  const draft = r.draft!;
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(draft.body);
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setBody(draft.body), [draft.body]);
  useEffect(() => {
    if (editing && ta.current) {
      ta.current.focus();
      ta.current.select();
    }
  }, [editing]);

  return (
    <div className="mb-6 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-violet-900">
        <PencilLine className="h-4 w-4" /> Draft for you · {draft.action}
      </div>
      <div className="mt-3 rounded-lg border border-line bg-white text-sm">
        <div className="border-b border-line px-3 py-2 text-muted">
          <div>
            <span className="text-faint">To </span>
            {draft.to}
          </div>
          {draft.subject && (
            <div>
              <span className="text-faint">Subject </span>
              {draft.subject}
            </div>
          )}
        </div>
        {editing ? (
          <textarea
            ref={ta}
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="block w-full resize-none rounded-b-lg px-3 py-2 text-[0.9375rem] leading-relaxed outline-none ring-2 ring-violet-200"
          />
        ) : (
          <p className="px-3 py-2 text-[0.9375rem] leading-relaxed whitespace-pre-line">{body}</p>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Button className="h-9 bg-violet-600 px-4 text-sm hover:bg-violet-700" disabled={!body.trim()} onClick={() => onApprove(body)}>
          Approve
        </Button>
        <Button variant="ghost" className="h-9 px-3 text-sm" onClick={() => setEditing(!editing)}>
          {editing ? "Done editing" : "Edit"}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted">Nothing is sent for real in a dry run.</p>
    </div>
  );
}
