"use client";
import { Check } from "lucide-react";

export type StepKey = 1 | 2 | 3 | 4;
const STEPS: { key: StepKey; label: string }[] = [
  { key: 1, label: "Explain" },
  { key: 2, label: "Fill gaps" },
  { key: 3, label: "Practice" },
  { key: 4, label: "Hand off" },
];

export function Header({
  current,
  reached,
  onGo,
  onReset,
  showReset,
  title,
  subtitle,
  hideSteps,
  status,
  handedOff,
  systems,
}: {
  /** The employee this flow belongs to (shown once, here). */
  title: string;
  /** What job it does. */
  subtitle?: string;
  /** The employee's status chip (one source: employeeStatus). */
  status?: { label: string; tone: "red" | "amber" | "green"; left?: string };
  /** Example systems from the seed data; nothing is connected, so the line says "Example". */
  systems?: string[];
  /** Hand off only counts as done once the employee really was handed off. */
  handedOff?: boolean;
  /** Hide the 4-step stepper (the Trust tab is not part of the flow). */
  hideSteps?: boolean;
  current: StepKey;
  reached: StepKey;
  onGo: (s: StepKey) => void;
  onReset: () => void;
  showReset: boolean;
}) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-xl leading-tight font-semibold tracking-tight">{title}</h1>
            {status && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-xs font-medium whitespace-nowrap">
                <span className={`h-2 w-2 rounded-full ${{ red: "bg-red-500", amber: "bg-amber-500", green: "bg-emerald-500" }[status.tone]}`} />
                {status.label}
              </span>
            )}
            {status?.left && <span className="text-sm text-muted">{status.left}</span>}
          </div>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
          {systems && systems.length > 0 && <p className="truncate text-xs text-faint">Example systems: {systems.join(" · ")}</p>}
        </div>

        <div className="flex items-center gap-4 sm:gap-6">
          {!hideSteps && (
            <ol className="flex items-center gap-1 sm:gap-2">
              {STEPS.map((s, i) => {
                const active = s.key === current;
                const done = s.key === 4 && !handedOff && !active ? false : s.key < current || (s.key <= reached && s.key !== current);
                const clickable = s.key <= reached && !active && (s.key !== 4 || !!handedOff);
                return (
                  <li key={s.key} className="flex items-center gap-1 sm:gap-2">
                    {i > 0 && <span className="hidden h-px w-4 bg-line sm:block" />}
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
          )}
          {showReset && !hideSteps && (
            <button type="button" onClick={onReset} className="text-sm whitespace-nowrap text-muted hover:text-ink">
              Start over
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
