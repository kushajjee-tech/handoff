import type { Playbook } from "@/lib/types";

/** Someone already named in a playbook. Handoff never invents people to ask. */
export interface Contact {
  name: string;
  role: string;
}

export function contactsOf(pb: Playbook): Contact[] {
  const out: Contact[] = [];
  const add = (name: string, role: string) => {
    if (name && !out.some((c) => c.name.toLowerCase() === name.toLowerCase())) out.push({ name, role });
  };
  pb.people.forEach((p) => add(p.name, p.role));
  pb.voices.forEach((v) => add(v.name, v.role));
  return out;
}

const finance = /financ|controller|account/i;
const rules: { text: RegExp; role: RegExp[] }[] = [
  { text: /legal|lawyer|chargeback|contract|complian|sanction/i, role: [/legal|counsel/i] },
  { text: /usage|data|report|analytics|snowflake/i, role: [/data|analytic/i] },
  { text: /refund|credit|invoice|payment|price|tolerance|bank|amount|\$|approv|limit|budget|fee/i, role: [finance, /cfo/i] },
];

/** The person to ask: picked by role when the question makes it obvious, otherwise the playbook's owner. */
export function pickContact(pb: Playbook, question: string): Contact {
  const people = contactsOf(pb);
  for (const r of rules) {
    if (!r.text.test(question)) continue;
    for (const role of r.role) {
      const hit = people.find((p) => role.test(p.role) || role.test(p.name));
      if (hit) return hit;
    }
  }
  return { name: pb.owner.name, role: "Playbook owner" };
}

/** "Meera (Finance lead)", or just the name when the role adds nothing. */
export const contactLabel = (c: Contact) =>
  c.role && c.role.toLowerCase() !== c.name.toLowerCase() ? `${c.name} (${c.role})` : c.name;
