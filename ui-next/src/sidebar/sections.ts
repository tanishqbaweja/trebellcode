import type { ThreadFeedRecord } from "../protocol/wire";

// The thread list's sections (SIDEBAR-LIST-01): Pinned, General (General chats in no other section), Active (threads of a project in no
// other section), a section of its own for each other section a thread is in, by its name, in the order the sections first appear in the
// feed, then Snoozed and Settled, as the classic shows them (ui/src/thread-sidebar-groups.js:38-47). Every thread is in exactly one
// section, as its record says, and within a section the threads keep the feed's order, newest activity first: the sidebar never sorts by
// anything else. A section with no thread does not show.

export type SectionKind = ThreadFeedRecord["section"]["kind"];

export interface SidebarSection {
  /** The section's key, which keeps its fold: its kind, or for a named section "named:" and its name. */
  readonly key: string;
  readonly kind: SectionKind;
  /** A named section's name as the feed gives it; null for the others, whose headings are the UI's own words. */
  readonly name: string | null;
  readonly threadIds: readonly string[];
}

const BEFORE_NAMED: readonly SectionKind[] = ["pinned", "general", "active"];
const AFTER_NAMED: readonly SectionKind[] = ["snoozed", "settled"];

/** A section's key: its kind, or a named section's name after "named:". */
export const sectionKey = (section: ThreadFeedRecord["section"]): string => (section.kind === "named" ? `named:${section.name ?? ""}` : section.kind);

/** Snoozed and Settled start folded; every other section starts open. */
export const startsFolded = (kind: SectionKind): boolean => kind === "snoozed" || kind === "settled";

/** Whether a section is folded: as the person left it in this window, else as its kind starts. */
export const isFolded = (section: Pick<SidebarSection, "key" | "kind">, folded: Readonly<Record<string, boolean>>): boolean => folded[section.key] ?? startsFolded(section.kind);

/** The sections of the threads in the feed's order, each thread in the one its record names, the empty ones left out. */
export function sidebarSections(order: readonly string[], records: Readonly<Record<string, ThreadFeedRecord>>): readonly SidebarSection[] {
  const fixed = new Map<SectionKind, string[]>();
  const named = new Map<string, { name: string; ids: string[] }>();
  const seen = new Set<string>();
  for (const id of order) {
    const record = records[id];
    if (!record || seen.has(id)) continue;
    seen.add(id);
    const { section } = record;
    if (section.kind === "named") {
      const key = sectionKey(section);
      const held = named.get(key) ?? { name: section.name ?? "", ids: [] };
      held.ids.push(id);
      named.set(key, held);
      continue;
    }
    const ids = fixed.get(section.kind) ?? [];
    ids.push(id);
    fixed.set(section.kind, ids);
  }
  const of = (kind: SectionKind): SidebarSection[] => {
    const ids = fixed.get(kind);
    return ids ? [{ key: kind, kind, name: null, threadIds: ids }] : [];
  };
  return [
    ...BEFORE_NAMED.flatMap(of),
    ...[...named].map(([key, { name, ids }]): SidebarSection => ({ key, kind: "named", name, threadIds: ids })),
    ...AFTER_NAMED.flatMap(of),
  ];
}

/** An entry of the drawn list: a section's heading, or a thread's row under an open heading. */
export type ListEntry =
  | { readonly kind: "heading"; readonly key: string; readonly section: SidebarSection; readonly folded: boolean }
  | { readonly kind: "row"; readonly key: string; readonly threadId: string };

/** The list's entries in order: each section's heading, and under an open one its rows. */
export function listEntries(sections: readonly SidebarSection[], folded: Readonly<Record<string, boolean>>): readonly ListEntry[] {
  const entries: ListEntry[] = [];
  for (const section of sections) {
    const shut = isFolded(section, folded);
    entries.push({ kind: "heading", key: `section:${section.key}`, section, folded: shut });
    if (!shut) for (const threadId of section.threadIds) entries.push({ kind: "row", key: `row:${threadId}`, threadId });
  }
  return entries;
}

/** How many threads the sections hold, the heading's count (SIDEBAR-LIST-01). */
export const threadCount = (sections: readonly SidebarSection[]): number => sections.reduce((sum, section) => sum + section.threadIds.length, 0);
