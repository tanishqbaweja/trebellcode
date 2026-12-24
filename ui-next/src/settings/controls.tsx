import { useRef, useState, type KeyboardEvent } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Picker } from "../composer/Picker";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import type { Control, Option } from "./table";
import styles from "./SettingsBody.module.css";

// The controls of a setting's row (SETTINGS-ROW-01). A value the keyboard only passes is never saved: the arrows move, Space and Enter pick.

interface Shared {
  readonly labelledBy: string;
  readonly describedBy?: string | undefined;
  /** Not read yet: the control stands still. */
  readonly off: boolean;
}

/** A switch, whose name is true while it is on. option: which of a row's switches it is. */
export function Switch({ on, option, labelledBy, describedBy, off, onChange }: Shared & { readonly on: boolean; readonly option?: string; readonly onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" className={styles.switch} data-tb={option === undefined ? "settings.control" : "settings.option"} data-tb-value={option} aria-checked={on} aria-disabled={off || undefined}
      aria-labelledby={labelledBy} aria-describedby={describedBy} onClick={pressOnce(() => { if (!off) onChange(!on); })}>
      <span aria-hidden="true" />
    </button>
  );
}

/** Values up to this long stand side by side when there are two or three of them. */
const SHORT = 16;

export function Choice({ control: { options, other }, value, name, labelledBy, describedBy, off, onChange }: Shared & {
  readonly control: Extract<Control, { readonly kind: "choice" }>;
  readonly value: string;
  readonly name: string;
  readonly onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const group = useRef<HTMLDivElement>(null);
  const say = (option: Option): string => t(option.name, option.values);
  // A value from elsewhere that is none of the options shows as it is, until another is picked.
  const all = options.some(option => option.value === value) || !other ? options : [...options, other(value)];
  const picked = all.find(option => option.value === value) ?? all[0]!;
  if (all.length > 3 || all.some(option => say(option).length > SHORT)) {
    return (
      <Picker hook="settings.control" look={styles.picker} labelledBy={`${labelledBy} ${labelledBy}v`} describedBy={describedBy} listName={name} open={open} onOpen={setOpen} off={off ? "" : null}
        options={all.map(option => ({ value: option.value, checked: option === picked, hook: "settings.option", data: { "data-tb-value": option.value }, children: say(option) }))}
        onPick={next => { onChange(next); return false; }}>
        <span id={`${labelledBy}v`}>{say(picked)}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
    );
  }
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const radios = [...group.current!.querySelectorAll<HTMLElement>('[role="radio"]')], at = radios.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: radios.length - 1 }[event.key];
    if (to === undefined || at < 0) return;
    event.preventDefault();
    radios[(to + radios.length) % radios.length]!.focus();
  };
  return (
    <div ref={group} className={styles.segments} role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy} onKeyDown={move}>
      {all.map(option => (
        <button key={option.value} type="button" role="radio" data-tb={option === picked ? "settings.control" : "settings.option"} data-tb-value={option.value} aria-checked={option === picked} aria-disabled={off || undefined}
          tabIndex={option === picked ? 0 : -1} onClick={pressOnce(() => { if (!off) onChange(option.value); })}>{say(option)}</button>
      ))}
    </div>
  );
}
