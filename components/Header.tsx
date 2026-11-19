"use client";
import { Check } from "lucide-react";

export type StepKey = 1 | 2 | 3 | 4;
const STEPS: { key: StepKey; label: string }[] = [
  { key: 1, label: "Explain" },
  { key: 2, label: "Fill gaps" },
  { key: 3, label: "Dry run" },
  { key: 4, label: "Hand off" },
];

export function Header({
  current,
  reached,
  onGo,
  onReset,
  showReset,
  note,
  title,
}: {
  /** The employee this flow belongs to. */
  title: string;
  current: StepKey;
  reached: StepKey;
  onGo: (s: StepKey) => void;
  onReset: () => void;
  showReset: boolean;
  /** Small grey line under the stepper (e.g. the replay label). */
  note?: string | null;
}) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-6 max-xl:justify-end">
        <div className="hidden min-w-0 items-center gap-2.5 xl:flex">
          <span className="truncate text-[1.0625rem] font-semibold tracking-tight">{title}</span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          <ol className="flex items-center gap-1 sm:gap-2">
            {STEPS.map((s, i) => {
              const done = s.key < current || (s.key <= reached && s.key !== current);
              const active = s.key === current;
              const clickable = s.key <= reached && !active;
              return (
                <li key={s.key} className="flex items-center gap-1 sm:gap-2">
                  {i > 0 && <span className="hidden h-px w-6 bg-line sm:block" />}
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && onGo(s.key)}
                    className={`flex items-center gap-2 rounded-full px-2 py-1 text-sm transition-colors ${
                      clickable ? "cursor-pointer hover:bg-soft" : "cursor-default"
                    } ${active ? "font-medium text-ink" : done ? "text-ink" : "text-faint"}`}
                  >
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full text-xs font-semibold transition-colors ${
                        active
                          ? "bg-accent text-white"
                          : done
                            ? "bg-accent-soft text-accent"
                            : "border border-line text-faint"
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : s.key}
                    </span>
                    <span className="hidden whitespace-nowrap sm:inline">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          {showReset && (
            <button type="button" onClick={onReset} className="text-sm whitespace-nowrap text-muted hover:text-ink">
              Start over
            </button>
          )}
        </div>
      </div>
      {note && (
        <div className="mx-auto -mt-2 max-w-[1200px] px-6 pb-2 text-right text-xs text-faint">{note}</div>
      )}
    </header>
  );
}
