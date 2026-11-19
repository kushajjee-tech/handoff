"use client";
import { Field, Notice, SaveBar, Section, Toggle } from "@/components/shell/Form";
import { Page, PageHeader } from "@/components/shell/ui";
import { ME } from "@/lib/org";

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Settings" subtitle={`Workspace preferences for ${ME.workspace}`} />
      <Notice />
      <Section title="Workspace">
        <Field label="Workspace name" value={ME.workspace} />
        <Field label="Timezone" value="America/New_York (UTC−05:00)" select />
        <Field label="Business hours" value="Mon–Fri, 9:00–18:00" select />
        <Field label="Language" value="English (US)" select />
      </Section>
      <Section title="Default trust levels" hint="Where a new AI employee starts, before you change it per action.">
        <Field label="Reading data and looking things up" value="Do" select />
        <Field label="Replying to customers and vendors" value="Draft for you" select />
        <Field label="Moving money" value="Ask first" select />
        <Field label="Anything legal or fraud-related" value="Ask first (always)" select />
      </Section>
      <Section title="Notifications">
        <Toggle label="Daily digest" hint="Done · waiting · needs you · what I learned, every weekday at 9:00." on />
        <Toggle label="Needs-you alerts" hint="Tell me right away when a case is stuck on a decision." on />
        <Toggle label="Weekly summary" hint="Hours saved and accuracy by employee." on={false} />
      </Section>
      <SaveBar />
    </Page>
  );
}
