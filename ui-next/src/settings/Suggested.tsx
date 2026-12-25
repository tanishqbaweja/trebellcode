import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { place } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import { plainWords } from "./search";
import picker from "../composer/Picker.module.css";
import styles from "./Suggested.module.css";

export interface Suggestion {
  readonly value: string;
  /** What it is called, where that says more than the value. */
  readonly name?: string;
}
/** So many show. The next letter finds what is not among them. */
const MOST = 50;

/** A field that offers what is known as the person types. The arrows go through it, Enter or a press takes one, and any other text stays as it is typed. */
export function Suggested({ id, hook, data, value, options, name, describedBy, invalid = false, readOnly = false, onChange }: {
  readonly id: string;
  readonly hook: string;
  readonly data?: Readonly<Record<string, string>>;
  readonly value: string;
  readonly options: readonly Suggestion[];
  /** The list's name for a screen reader. */
  readonly name: string;
  readonly describedBy?: string | undefined;
  readonly invalid?: boolean;
  readonly readOnly?: boolean;
  readonly onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const items = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const words = plainWords(value).split(" ").filter(Boolean);
  const found = options.filter(option => { const all = plainWords(`${option.value} ${option.name ?? ""}`); return words.every(word => all.includes(word)); }).slice(0, MOST);
  const shows = open && !readOnly && found.length > 0 && !(found.length === 1 && found[0]!.value === value), chosen = Math.min(at, found.length - 1);
  useLayoutEffect(() => { if (shows) place(list.current!, input.current!); });
  useEffect(() => { if (shows) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [shows, chosen]);
  // The field can move under the list as the page around it scrolls.
  useEffect(() => {
    if (!shows) return;
    const close = (event: Event): void => { if (!(event.target instanceof Node && list.current?.contains(event.target))) setOpen(false); };
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [shows]);
  const take = (option: Suggestion): void => {
    onChange(option.value);
    setOpen(false);
    setAt(-1);
  };
  const keys = (event: KeyboardEvent): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!shows) return setOpen(true);
      setAt((chosen + (event.key === "ArrowDown" ? 1 : found.length - (chosen < 0 ? 0 : 1))) % found.length);
    } else if (event.key === "Enter" && shows && chosen >= 0) {
      event.preventDefault();
      if (!event.repeat) take(found[chosen]!);
    } else if (event.key === "Escape" && shows) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  };
  return (
    <>
      <input ref={input} id={id} type="text" autoComplete="off" spellCheck={false} data-tb={hook} {...data} role="combobox" aria-expanded={shows} aria-controls={shows ? items : undefined} aria-autocomplete="list"
        aria-activedescendant={shows && chosen >= 0 ? `${items}-${String(chosen)}` : undefined} aria-describedby={describedBy} aria-invalid={invalid || undefined} readOnly={readOnly} value={value} onKeyDown={keys} onBlur={() => setOpen(false)}
        onChange={event => {
          setOpen(true);
          setAt(-1);
          onChange(event.currentTarget.value);
        }} />
      {shows && createPortal(
        <ul ref={list} id={items} className={`${picker.list} ${styles.list}`} role="listbox" aria-label={name} data-tb="settings.suggestions">
          {found.map((option, index) => (
            // The keyboard stays in the field while the mouse picks.
            <li key={option.value} id={`${items}-${String(index)}`} role="option" aria-selected={index === chosen} data-tb="settings.option" data-tb-value={option.value} onMouseDown={event => event.preventDefault()} onClick={pressOnce(() => take(option))}>
              <span data-tb-data="">{option.name ?? option.value}</span>{option.name !== undefined && option.name !== option.value && <small data-tb-data="">{option.value}</small>}
            </li>
          ))}
        </ul>, input.current!.closest("dialog") ?? document.body)}
    </>
  );
}
