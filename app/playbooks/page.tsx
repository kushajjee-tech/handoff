"use client";
import Link from "next/link";
import { BookOpen, Download } from "lucide-react";
import { Dot, EmptyState, Page, PageHeader } from "@/components/shell/ui";
import { downloadMarkdown } from "@/lib/export";
import { ago, summarize } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

export default function PlaybooksPage() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const { org, flows } = snap;
  const rows = org.employees.filter((e) => flows[e.id]?.playbook);
  const th = "px-4 py-2.5 text-left text-xs font-medium tracking-wide text-faint uppercase";
  return (
    <Page wide>
      <PageHeader title="Playbooks" subtitle="One living playbook per AI employee. Download it any time." />
      {rows.length === 0 ? (
        <EmptyState icon={BookOpen} text="No playbooks yet. Explain a job once and I’ll write one." action={{ label: "Hand off a new job", href: "/employee/new" }} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line bg-soft">
              <tr>
                <th className={th}>Playbook</th>
                <th className={th}>Employee</th>
                <th className={`${th} text-right`}>Rules</th>
                <th className={th}>Readiness</th>
                <th className={th}>Last updated</th>
                <th className={`${th} text-right`}>Export</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((e) => {
                const pb = flows[e.id].playbook!;
                const s = summarize(e, flows[e.id]);
                return (
                  <tr key={e.id} className="hover:bg-soft">
                    <td className="px-4 py-3">
                      <Link href={`/employee/${e.id}?step=playbook`} className="font-medium hover:text-accent hover:underline">
                        {pb.job.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{e.name}</td>
                    <td className="px-4 py-3 text-right">{pb.rules.length}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <Dot tone={s.status.tone} /> {s.status.text} <span className="text-faint">{s.score}%</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{ago(e.updatedAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => downloadMarkdown(pb)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-white hover:text-ink"
                      >
                        <Download className="h-4 w-4" /> Download .md
                      </button>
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
