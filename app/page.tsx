"use client";
import { EmployeeCard } from "@/components/EmployeeCard";
import { EmployeeFlow } from "@/components/EmployeeFlow";
import { InfoTip } from "@/components/InfoTip";
import { useOrg } from "@/lib/useOrg";

const STEPS = [
  { n: 1, title: "Understand", text: "I spot what's missing or contradictory in your notes and ask only about that." },
  { n: 2, title: "Test", text: "Watch it handle 8 realistic cases, including surprises." },
  { n: 3, title: "Trust", text: "It earns more freedom one action at a time. Fraud and legal always stay with a person." },
];

const WHY =
  "Companies want AI to do everyday jobs, but only the expert knows how the job is really done.\nExplain it your way. I'll find what's missing, test it, and hand over only what you trust.";

/** Home: the problem, one obvious action (start box), how it works, then the examples already built. */
export default function Home() {
  const snap = useOrg();
  // The hero AP clerk first; anything the visitor builds follows.
  const employees = snap ? [...snap.org.employees].sort((a, b) => Number(b.id === "emp-vendor") - Number(a.id === "emp-vendor")) : [];
  return (
    <div className="mx-auto w-full max-w-[880px] px-6 pt-8 pb-16 sm:pt-10">
      <p className="flex items-center gap-1.5 text-sm font-semibold tracking-wide text-accent uppercase">
        Handoff <InfoTip text={WHY} label="Why Handoff exists" />
      </p>
      <h1 className="mt-2 text-[1.875rem] leading-[1.1] font-semibold tracking-tight [text-wrap:balance] sm:text-[2.75rem]">
        Your team&apos;s best work lives in people&apos;s heads.
      </h1>
      <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
        Explain a job the way you&apos;d tell a new hire. I&apos;ll test it, and you decide how far to hand it off.
      </p>

      <EmployeeFlow routeId="new" variant="home" />

      <div id="how-it-works" data-tour="how" className="mt-10 scroll-mt-20 border-t border-line pt-8">
        <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">How it works</h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3 sm:gap-6">
          {STEPS.map((s) => (
            <li key={s.n} className="flex items-center gap-1.5 font-semibold">
              <span className="text-accent">{s.n}</span> · {s.title}
              <InfoTip text={s.text} label={`About ${s.title}`} />
            </li>
          ))}
        </ol>
      </div>

      {employees.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Already built · explore an example employee</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {employees.map((e, i) => (
              <EmployeeCard key={e.id} employee={e} flow={snap!.flows[e.id]} primary={i === 0} tourId={e.id === "emp-vendor" ? "ap-card" : undefined} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
