"use client";
import { useEffect, useState } from "react";
import { flowOf, readOrg, ORG_EVENT, type FlowState, type Org } from "@/lib/org";

export interface OrgSnapshot {
  org: Org;
  flows: Record<string, FlowState>;
}

function snapshot(): OrgSnapshot {
  const org = readOrg();
  return { org, flows: Object.fromEntries(org.employees.map((e) => [e.id, flowOf(e)])) };
}

/** The organisation (employees, runs, activity) and each employee's flow, or null before it loads. */
export function useOrg(refreshOn?: unknown): OrgSnapshot | null {
  const [snap, setSnap] = useState<OrgSnapshot | null>(null);
  useEffect(() => {
    const load = () => setSnap(snapshot());
    load();
    window.addEventListener(ORG_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(ORG_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, [refreshOn]);
  return snap;
}
