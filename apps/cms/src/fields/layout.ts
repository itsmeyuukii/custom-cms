// Where each field goes in an edit view (docs/ADMIN_UI_PLAN.md §3, §6):
// its `admin.tab` ("Content" by default), or the sidebar for
// `admin.position: "sidebar"`. Tabs keep the order fields first use
// them, with Content first.

import type { Field } from "./types";

export const DEFAULT_TAB = "Content";

export type FieldGroups = {
  tabs: { label: string; fields: Field[] }[];
  sidebar: Field[];
};

export function groupFields(fields: readonly Field[]): FieldGroups {
  const sidebar: Field[] = [];
  const byTab = new Map<string, Field[]>([[DEFAULT_TAB, []]]);
  for (const field of fields) {
    if (field.admin?.position === "sidebar") {
      sidebar.push(field);
      continue;
    }
    const tab = field.admin?.tab ?? DEFAULT_TAB;
    byTab.set(tab, [...(byTab.get(tab) ?? []), field]);
  }
  const tabs = [...byTab]
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, fields: list }));
  return { tabs, sidebar };
}
