export const SAMPLE_BRIEFING = `how i do vendor invoices (AP) - Ritu

invoices come to ap@ inbox, mostly pdf. some vendors still whatsapp them to Rahul, he forwards.

1. open invoice, check vendor is in our vendor master (NetSuite). if not, dont process, ask procurement
2. find the PO number on invoice, match to PO in NetSuite. check qty and price
3. check GRN - warehouse updates the shared sheet "GRN tracker" when goods actually arrive
4. if all ok, enter bill in NetSuite, attach pdf, schedule payment as per terms (usually net 30)
5. anything above 10k needs Sameer (finance controller) approval, he approves on email

small differences are ok, like a few dollars rounding.
watch out for duplicates, same invoice gets sent twice a lot.
if vendor bank details are different from what we have - STOP. call the vendor. its usually a fraud attempt.
freight sometimes gets added on top, if PO doesnt have freight ask the buyer`;

export const SAMPLE_LABEL = "Vendor invoice processing";

/** V2 second sample (verbatim from handoff-SPEC-v2 §5.1). */
export const REFUND_BRIEFING = `[pasted from slack + my notes — refund/credit requests, B2B SaaS]

Meera (Finance), 3 weeks ago: refunds only within 30 days of invoice, no exceptions. credits are fine though, max 1 month of subscription.

Rohan (Head of CS), last week: for enterprise accounts we're flexible, don't block a refund if the account is at churn risk, just do it and tell finance after.

my notes:
- requests come via zendesk, sometimes the CSM just pings me on slack, sometimes the customer emails the AE directly and it reaches me late
- check the invoice in chargebee. if they're on an annual contract the terms are in the order form in salesforce, they're sometimes different from standard (some have custom SLAs with service credits built in)
- usually the reason is "we didn't use it" or downtime. for downtime, check the status page history for that period. if there was an incident above 4 hrs it's an SLA credit, calculate per contract
- if usage data matters, it's in the admin dashboard but for older accounts we have to ask data team (Vikram) to pull it from snowflake, takes 1-2 days
- if the customer mentions legal / lawyer / chargeback -> stop, loop in legal (Sana), don't reply to customer yourself
- refunds above $5k need the CFO
- we never refund setup/implementation fees. actually i think we did once for Acme. not sure
- partial refunds when they downgrade mid-cycle? prorate i guess, ask Meera
- always reply to the customer within 2 business days even if it's just "we're looking into it"`;

export type SampleId = "vendor" | "refund";

export const SAMPLES: Record<SampleId, { label: string; briefing: string }> = {
  vendor: { label: "Vendor invoices (tidy)", briefing: SAMPLE_BRIEFING },
  refund: { label: "Refund requests (messy)", briefing: REFUND_BRIEFING },
};

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Which sample (if any) this text is, so the sample can replay its recorded run. */
export function sampleOf(text: string): SampleId | null {
  const t = norm(text);
  return (Object.keys(SAMPLES) as SampleId[]).find((id) => norm(SAMPLES[id].briefing) === t) ?? null;
}
