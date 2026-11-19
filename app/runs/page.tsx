"use client";
import Link from "next/link";
import { Play } from "lucide-react";
import { EmptyState, Page, PageHeader, SampleTag, useShell } from "@/components/shell/ui";
import { dateTimeLabel } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

const num = (n: number, cls: string) => <span className={n > 0 ? `font-medium ${cls}` : "text-faint"}>{n}</span>;

export default function RunsPage() {
  const snap = useOrg();
  const { soon } = useShell();
  if (!snap) return <Page />;
  const { org } = snap;
  const name = (id: string) => org.employees.find((e) => e.id === id)?.name ?? "Employee";
  const real = org.runs.filter((r) => !r.seeded && org.employees.some((e) => e.id === r.employeeId)).sort((a, b) => b.at - a.at);
  const seeded = org.runs.filter((r) => r.seeded).sort((a, b) => b.at - a.at);
  const rows = [...real, ...seeded];
  const th = "px-4 py-2.5 text-left text-xs font-medium tracking-wide text-faint uppercase";
  return (
    <Page wide>
      <PageHeader
        title="Runs"
        subtitle="Every dry run, newest first. Open one to see each case and what was done."
        action={seeded.length > 0 ? <SampleTag label="Includes sample data" /> : undefined}
      />
      {rows.length === 0 ? (
        <EmptyState icon={Play} text="No runs yet. A dry run rehearses your playbook on realistic cases." action={{ label: "Go to AI employees", href: "/employees" }} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-line bg-soft">
              <tr>
                <th className={th}>Employee</th>
                <th className={th}>Date</th>
                <th className={`${th} text-right`}>Cases</th>
                <th className={`${th} text-right`}>Done</th>
                <th className={`${th} text-right`}>Waiting</th>
                <th className={`${th} text-right`}>Draft</th>
                <th className={`${th} text-right`}>Needs you</th>
                <th className={`${th} text-right`}>Rules learned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => {
                const cells = (
                  <>
                    <td className="px-4 py-3 font-medium">{name(r.employeeId)}</td>
                    <td className="px-4 py-3 text-muted">{dateTimeLabel(r.at)}</td>
                    <td className="px-4 py-3 text-right">{r.total}</td>
                    <td className="px-4 py-3 text-right">{num(r.done, "text-emerald-700")}</td>
                    <td className="px-4 py-3 text-right">{num(r.waiting, "text-sky-700")}</td>
                    <td className="px-4 py-3 text-right">{num(r.draft, "text-violet-700")}</td>
                    <td className="px-4 py-3 text-right">{num(r.needs, "text-amber-700")}</td>
                    <td className="px-4 py-3 text-right">{num(r.learned, "text-accent")}</td>
                  </>
                );
                const row = "group relative cursor-pointer transition-colors hover:bg-accent-soft/60";
                return r.seeded ? (
                  <tr key={r.id} className={row} onClick={() => soon("Older runs aren’t stored in this prototype")}>
                    {cells}
                  </tr>
                ) : (
                  <tr key={r.id} className={row}>
                    {cells}
                    <td className="absolute inset-0 p-0">
                      <Link href={`/employee/${r.employeeId}?step=dryrun`} aria-label={`Open the ${name(r.employeeId)} run from ${dateTimeLabel(r.at)}`} className="block h-full w-full" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  );
}
