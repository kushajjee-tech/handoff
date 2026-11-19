"use client";
import Link from "next/link";
import { EmployeeCard } from "@/components/EmployeeCard";
import { Page, PageHeader } from "@/components/shell/ui";
import { INFO } from "@/components/InfoTip";
import { useOrg } from "@/lib/useOrg";

export default function EmployeesPage() {
  const snap = useOrg();
  if (!snap) return <Page />;
  const { org, flows } = snap;
  return (
    <Page>
      <PageHeader title="AI employees" info={INFO.employees} />
      <div className="grid gap-4 sm:grid-cols-2">
        {org.employees.map((e) => (
          <EmployeeCard key={e.id} employee={e} flow={flows[e.id]} />
        ))}
      </div>
      <p className="mt-6 text-sm text-muted">
        Have another job to hand off?{" "}
        <Link href="/" className="font-medium text-accent hover:underline">
          Explain it from Home
        </Link>
        .
      </p>
    </Page>
  );
}
