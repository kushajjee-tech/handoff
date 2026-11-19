"use client";
import Link from "next/link";
import { History } from "lucide-react";
import { ActivityIcon } from "@/components/shell/ActivityIcon";
import { EmptyState, Page, PageHeader, SampleTag } from "@/components/shell/ui";
import { dateLabel } from "@/lib/org";
import { useOrg } from "@/lib/useOrg";

function dayLabel(ts: number) {
  const d = new Date(ts).toDateString();
  if (d === new Date().toDateString()) return "Today";
  if (d === new Date(Date.now() - 86_400_000).toDateString()) return "Yesterday";
  return dateLabel(ts);
}

/** An audit-style timeline: who did what, to which employee, when. */
export default function ActivityPage() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const { org } = snap;
  const events = [...org.events].sort((a, b) => b.at - a.at);
  const groups: { day: string; items: typeof events }[] = [];
  for (const e of events) {
    const day = dayLabel(e.at);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.items.push(e);
    else groups.push({ day, items: [e] });
  }
  const name = (id?: string) => org.employees.find((e) => e.id === id)?.name;
  return (
    <Page>
      <PageHeader
        title="Activity log"
        subtitle="A record of what was built, taught, approved and handed off."
        action={events.some((e) => e.seeded) ? <SampleTag label="Includes sample data" /> : undefined}
      />
      {events.length === 0 ? (
        <EmptyState icon={History} text="Nothing has happened yet. Build an AI employee and its activity shows up here." action={{ label: "Hand off a new job", href: "/employee/new" }} />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="mb-2 text-xs font-medium tracking-wide text-faint uppercase">{g.day}</h2>
              <ol className="relative space-y-0 rounded-xl border border-line bg-white">
                {g.items.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 border-b border-line px-4 py-3 last:border-0">
                    <ActivityIcon kind={e.kind} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug">{e.text}</p>
                      <p className="mt-0.5 text-xs text-faint">
                        {e.actor}
                        {name(e.employeeId) && (
                          <>
                            {" · "}
                            <Link href={`/employee/${e.employeeId}`} className="hover:text-accent hover:underline">
                              {name(e.employeeId)}
                            </Link>
                          </>
                        )}
                      </p>
                    </div>
                    <time className="shrink-0 pt-0.5 text-xs text-faint">{new Date(e.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
}
