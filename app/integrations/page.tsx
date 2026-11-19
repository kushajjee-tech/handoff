"use client";
import { Building2, Cloud, CreditCard, Database, LifeBuoy, Mail, MessageSquare, Snowflake, Ticket } from "lucide-react";
import { Page, PageHeader, SampleTag, useShell } from "@/components/shell/ui";

type Icon = React.ComponentType<{ className?: string }>;
const APPS: { name: string; blurb: string; icon: Icon; connected: boolean }[] = [
  { name: "NetSuite", blurb: "Vendor master, purchase orders and bills", icon: Building2, connected: true },
  { name: "Salesforce", blurb: "Accounts, contracts and order forms", icon: Cloud, connected: false },
  { name: "Chargebee", blurb: "Subscriptions, invoices and refunds", icon: CreditCard, connected: false },
  { name: "Zendesk", blurb: "Support tickets and customer replies", icon: LifeBuoy, connected: true },
  { name: "Slack", blurb: "Team threads and quick approvals", icon: MessageSquare, connected: true },
  { name: "Gmail", blurb: "Shared inboxes like ap@ and support@", icon: Mail, connected: true },
  { name: "Snowflake", blurb: "Usage and product data", icon: Snowflake, connected: false },
  { name: "Jira", blurb: "Issues, feature requests and bugs", icon: Ticket, connected: false },
];

export default function IntegrationsPage() {
  const { soon } = useShell();
  const n = APPS.filter((a) => a.connected).length;
  return (
    <Page wide>
      <PageHeader
        title="Integrations"
        subtitle="Where your AI employees read and act. In dry runs nothing is sent or changed in these systems."
        action={
          <span className="flex items-center gap-2 text-sm text-muted">
            {n} connected · {APPS.length - n} available <SampleTag />
          </span>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {APPS.map(({ name, blurb, icon: Icon, connected }) => (
          <div key={name} className="flex flex-col rounded-xl border border-line bg-white p-5">
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-soft text-muted">
                <Icon className="h-5 w-5" />
              </span>
              {connected && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Connected
                </span>
              )}
            </div>
            <div className="mt-4 font-semibold">{name}</div>
            <p className="mt-0.5 flex-1 text-sm text-muted">{blurb}</p>
            <button
              type="button"
              onClick={() => soon()}
              className={`mt-4 inline-flex h-9 items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                connected ? "border border-line text-muted hover:bg-soft hover:text-ink" : "bg-accent-soft text-accent hover:bg-[#e3faf5]"
              }`}
            >
              {connected ? "Manage" : "Connect"}
            </button>
          </div>
        ))}
      </div>
    </Page>
  );
}
