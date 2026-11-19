"use client";
import { Field, Notice, SaveBar, Section, Toggle } from "@/components/shell/Form";
import { Page, PageHeader } from "@/components/shell/ui";
import { ME } from "@/lib/org";

export default function ProfilePage() {
  return (
    <Page>
      <PageHeader title="Profile" subtitle="How you appear to your team and to your AI employees." />
      <Notice />
      <section className="mb-4 flex items-center gap-4 rounded-xl border border-line bg-white p-5">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-accent-soft text-lg font-semibold text-accent ring-1 ring-accent/20">{ME.initials}</span>
        <div>
          <div className="text-lg font-semibold">{ME.name}</div>
          <div className="text-sm text-muted">
            {ME.role} · {ME.workspace}
          </div>
        </div>
      </section>
      <Section title="Personal details">
        <Field label="Full name" value={ME.name} />
        <Field label="Role" value={ME.role} />
        <Field label="Work email" value="kushaj@northwind.example" />
        <Field label="Time zone" value="America/New_York (UTC−05:00)" select />
      </Section>
      <Section title="Preferences">
        <Toggle label="Email me when a case needs me" hint="Only for cases an AI employee can’t finish on its own." on />
        <Toggle label="Show the product tour on new screens" hint="Short tips the first time you reach a screen." on />
      </Section>
      <SaveBar />
    </Page>
  );
}
