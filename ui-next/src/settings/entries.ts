import { useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from "react";

const entriesIn = (list: Element | null): readonly HTMLElement[] => [...(list?.querySelectorAll<HTMLElement>(":scope > li > button[aria-expanded]") ?? [])];

/**
 * The keyboard in a list of entries that open (SETTINGS-LIST-01): Tab comes to one of them, the one it was on last, the arrows, Home and End go
 * through them, and when the entry it was on goes, it goes on in the one that took its place, else in onward. keys: the entries' own, as they
 * stand (data-tb-entry).
 */
export function useEntryKeys(keys: readonly string[], onward?: RefObject<HTMLElement | null>) {
  const list = useRef<HTMLUListElement>(null);
  const [last, setLast] = useState<string | null>(null);
  const at = useRef<{ readonly key: string; readonly place: number } | null>(null);
  useLayoutEffect(() => {
    if (at.current === null || (document.activeElement !== null && document.activeElement !== document.body)) return;
    const { key, place } = at.current, entries = entriesIn(list.current);
    (entries.find(entry => entry.parentElement!.dataset["tbEntry"] === key) ?? entries[Math.min(place, entries.length - 1)] ?? onward?.current)?.focus();
  });
  return {
    /** The entry Tab comes to. */
    stop: last !== null && keys.includes(last) ? last : keys[0],
    list: {
      ref: list,
      onKeyDown: (event: KeyboardEvent<HTMLUListElement>): void => {
        const entries = entriesIn(list.current), on = entries.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: on + 1, ArrowUp: on - 1, Home: 0, End: entries.length - 1 }[event.key];
        if (to === undefined || on < 0) return;
        event.preventDefault();
        entries[Math.max(0, Math.min(entries.length - 1, to))]!.focus();
      },
      onFocus: (event: FocusEvent<HTMLUListElement>): void => {
        const entry = event.target.closest<HTMLElement>("li"), key = entry?.dataset["tbEntry"] ?? "";
        at.current = { key, place: entry ? [...entry.parentElement!.children].indexOf(entry) : 0 };
        setLast(key);
      },
      onBlur: (): void => { at.current = null; },
    },
  };
}
