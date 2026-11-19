"use client";
import { Info } from "lucide-react";
import { card, useShell } from "@/components/shell/ui";

/** A form that looks finished but isn't wired up: every control shows "Not in this prototype". */
export function Notice() {
  return (
    <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-line bg-soft px-4 py-3 text-sm text-muted">
      <Info className="h-4 w-4 shrink-0" /> Not in this prototype — these settings are shown for the full picture and can’t be changed yet.
    </div>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={`${card} mb-4 p-5`}>
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function Field({ label, value, select }: { label: string; value: string; select?: boolean }) {
  const { soon } = useShell();
  return (
    <label className="block" onClick={() => soon()}>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <span className="relative block cursor-not-allowed">
        <input
          disabled
          value={value}
          readOnly
          className="pointer-events-none h-10 w-full rounded-lg border border-line bg-soft px-3 text-[0.9375rem] text-muted"
        />
        {select && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-faint">▾</span>}
      </span>
    </label>
  );
}

export function Toggle({ label, hint, on }: { label: string; hint: string; on: boolean }) {
  const { soon } = useShell();
  return (
    <div className="flex cursor-not-allowed items-start justify-between gap-4 sm:col-span-2" onClick={() => soon()}>
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-sm text-muted">{hint}</div>
      </div>
      <span aria-hidden className={`mt-0.5 flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 opacity-60 ${on ? "bg-accent" : "bg-gray-300"}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
      </span>
    </div>
  );
}

export function SaveBar() {
  const { soon } = useShell();
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => soon()}
        className="inline-flex h-10 items-center rounded-lg bg-gray-200 px-4 text-[0.9375rem] font-medium text-gray-500"
      >
        Save changes
      </button>
    </div>
  );
}
