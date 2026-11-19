"use client";
import Link from "next/link";
import { ChevronRight, FileText } from "lucide-react";
import { EmptyState, Page, PageHeader, SampleTag } from "@/components/shell/ui";
import { dateLabel } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

/** The history of notes people pasted to create employees: go back to any older conversation. */
export default function BriefingsPage() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const list = snap.org.employees.filter((e) => e.briefing.trim()).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Page>
      <PageHeader
        title="Briefings"
        subtitle="The notes behind every AI employee. Open one to see the playbook it became."
        action={list.some((e) => e.seeded) ? <SampleTag label="Includes sample data" /> : undefined}
      />
      {list.length === 0 ? (
        <EmptyState icon={FileText} text="No briefings yet. Paste notes about a job and they’ll be kept here." action={{ label: "Hand off a new job", href: "/employee/new" }} />
      ) : (
        <ul className="space-y-3">
          {list.map((e) => (
            <li key={e.id}>
              <Link
                href={`/employee/${e.id}?step=playbook`}
                className="group flex items-start gap-4 rounded-xl border border-line bg-white p-5 transition-colors hover:border-accent/50 hover:bg-accent-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold">{e.job}</span>
                    <span className="rounded-full bg-soft px-2 py-0.5 text-xs font-medium text-muted">{e.name}</span>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{e.briefing.replace(/\s+/g, " ").trim()}</p>
                  <div className="mt-2 text-xs text-faint">
                    {dateLabel(e.createdAt)} · {e.author}
                  </div>
                </div>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-faint group-hover:text-accent" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
