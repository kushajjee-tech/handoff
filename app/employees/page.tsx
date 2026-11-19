"use client";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { Dot, Page, PageHeader } from "@/components/shell/ui";
import { ago, summarize } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

export default function EmployeesPage() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const { org, flows } = snap;
  return (
    <Page>
      <PageHeader title="Your AI employees" subtitle="Explain a job once, rehearse it, then hand it off gradually." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {org.employees.map((e) => {
          const f = flows[e.id];
          const s = summarize(e, f);
          const last = org.runs.filter((r) => r.employeeId === e.id).sort((a, b) => b.at - a.at)[0];
          return (
            <Link
              key={e.id}
              href={`/employee/${e.id}`}
              className="group flex min-h-[176px] flex-col rounded-xl border border-line bg-white p-5 transition-colors hover:border-accent/50 hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <div className="text-[1.0625rem] font-semibold tracking-tight">{e.name}</div>
              <div className="text-muted">{e.job}</div>
              <div className="mt-4 flex items-center gap-2 text-sm font-medium">
                <Dot tone={s.status.tone} />
                {s.status.text}
                {s.handedOff && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    <Check className="h-3 w-3" strokeWidth={3} /> Hand-off ready
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-sm text-muted">
                {s.rules} rules
                {s.conflicts > 0 && ` · ${s.conflicts} ${s.conflicts === 1 ? "conflict" : "conflicts"}`}
                {s.casesRun > 0 && ` · ${s.casesRun} cases run`}
              </div>
              <div className="mt-auto pt-3 text-sm text-faint">Last run: {last ? ago(last.at) : "—"}</div>
            </Link>
          );
        })}
        <Link
          href="/employee/new"
          className="flex min-h-[176px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 p-5 text-muted transition-colors hover:border-accent hover:bg-accent-soft/40 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full bg-soft">
            <Plus className="h-5 w-5" />
          </span>
          <span className="font-medium">Hand off a new job</span>
        </Link>
      </div>
    </Page>
  );
}
