"use client";
import { ChevronDown } from "lucide-react";
import { dateTimeLabel, type RunRecord } from "@/lib/org";

/**
 * "Earlier practice runs": a collapsed, plain list. Summary rows only, so nothing here is clickable:
 * the one run you can open is the current one above.
 */
export function EarlierRuns({ runs }: { runs: RunRecord[] }) {
  if (runs.length === 0) return null;
  const n = (v: number, cls: string) => <span className={v > 0 ? `font-medium ${cls}` : "text-faint"}>{v}</span>;
  return (
    <details className="group mx-auto mt-10 max-w-[1200px] px-6">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        Earlier practice runs <span className="rounded-full bg-soft px-2 py-0.5 text-xs tabular-nums">{runs.length}</span>
      </summary>
      <p className="mt-2 text-xs text-faint">Summary only</p>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white text-sm">
        {runs.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2.5">
            <span className="w-36 text-muted">{dateTimeLabel(r.at)}</span>
            <span className="text-muted">{r.total} cases</span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>Done {n(r.done, "text-emerald-700")}</span>
              <span>Waiting {n(r.waiting, "text-sky-700")}</span>
              <span>Draft {n(r.draft, "text-violet-700")}</span>
              <span>Needs you {n(r.needs, "text-amber-700")}</span>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
