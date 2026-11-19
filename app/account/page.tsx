import { InfoTip } from "@/components/InfoTip";
import { INFO } from "@/lib/info";
import { Page, PageHeader } from "@/components/shell/ui";
import { ME } from "@/lib/org";

/** One read-only page. Nothing here is a control: it only shows who and where you are. */
export default function AccountPage() {
  const rows = (items: [string, string][]) => (
    <dl className="divide-y divide-line">
      {items.map(([k, v]) => (
        <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3">
          <dt className="text-sm text-muted">{k}</dt>
          <dd className="font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <Page>
      <PageHeader title="Account" info={INFO.account} />
      <div className="max-w-[720px] space-y-4">
        <section className="rounded-xl border border-line bg-white px-5 py-4">
          <div className="flex items-center gap-4 border-b border-line pb-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-base font-semibold text-accent ring-1 ring-accent/20">
              {ME.initials}
            </span>
            <div>
              <h2 className="flex items-center gap-1.5 font-semibold">
                Profile <InfoTip text={INFO.profile} label="About Profile" />
              </h2>
            </div>
          </div>
          {rows([
            ["Name", ME.name],
            ["Role", ME.role],
            ["Email", ME.email],
          ])}
        </section>

        <section className="rounded-xl border border-line bg-white px-5 py-4">
          <h2 className="border-b border-line pb-3 font-semibold">Workspace</h2>
          {rows([
            ["Name", ME.workspace],
            ["Type", "Prototype · one workspace"],
          ])}
        </section>

        <p className="text-sm text-muted">Not in this prototype: these details can&apos;t be edited yet.</p>
      </div>
    </Page>
  );
}
