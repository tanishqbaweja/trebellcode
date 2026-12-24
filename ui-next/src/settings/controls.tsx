import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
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
  /** Not read yet, or ruled out by something else: the keyboard reaches the control, and a press on it changes nothing. */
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
  if (all.length > 3 || all.some(option => option.about || say(option).length > SHORT)) {
    return (
      <Picker hook="settings.control" look={styles.picker} labelledBy={`${labelledBy} ${labelledBy}v`} describedBy={describedBy} listName={name} open={open} onOpen={setOpen} off={off ? "" : null}
        options={all.map(option => ({ value: option.value, checked: option === picked, hook: "settings.option", data: { "data-tb-value": option.value }, children: option.about ? <>{say(option)}<small className={styles.means}>{t(option.about)}</small></> : say(option) }))}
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

/**
 * A number moved along a line (SETTINGS-MOTION-01). Every step shows at once, and one save goes once it has rested or is let go. The keyboard
 * steps it with the arrows, and Home and End go to its ends, as the browser has it.
 */
export function Slider({ control: { min, max, step, say, ends }, value, labelledBy, describedBy, off, onMove, onLand }: Shared & {
  readonly control: Extract<Control, { readonly kind: "slider" }>;
  readonly value: number;
  readonly onMove: (value: number) => void;
  readonly onLand: () => void;
}) {
  const { id, values } = say(value), words = t(id, values);
  return (
    <div className={styles.slider}>
      {ends && <span aria-hidden="true">{t(ends[0])}</span>}
      <input type="range" data-tb="settings.control" min={min} max={max} step={step} value={value} aria-disabled={off || undefined} aria-labelledby={labelledBy} aria-describedby={describedBy} aria-valuetext={words}
        onChange={event => { if (!off) onMove(Number(event.currentTarget.value)); }} onPointerUp={onLand} onBlur={onLand} />
      {ends && <span aria-hidden="true">{t(ends[1])}</span>}
      <span className={styles.slid} data-tb="settings.sliderValue" aria-hidden="true">{words}</span>
    </div>
  );
}

/** What a field's text comes to: its value, or what is wrong with it. */
export type Typed<Value> = { readonly value: Value } | { readonly wrong: string };

/** The number a field's text comes to: a whole one within the limits, or none where the field may be empty. */
export function numberOf(text: string, { min, max, empty, wrong }: Extract<Control, { readonly kind: "number" }>): Typed<number | null> {
  const typed = text.trim();
  const none = empty === undefined ? null : { value: null };
  if (typed === "" && none) return none;
  const number = typed === "" ? NaN : Math.trunc(Number(typed));
  if (Number.isNaN(number)) return { wrong: t(wrong) };
  return number < min ? (none ?? { value: min }) : { value: Math.min(max, number) };
}

/**
 * A field (SETTINGS-SAVE-01). What was typed is saved on Enter, or as the field is left, also by closing Settings. What cannot be used stays in
 * it with what is wrong, while the saved value goes on working, and is dropped as the field is left. Escape brings the saved value back.
 */
export function Field<Value>({ saved, parse, lines, most, hook = "settings.control", numeric = false, placeholder, unit, labelledBy, describedBy, off, onChange }: Shared & {
  /** The saved value as the field writes it. */
  readonly saved: string;
  readonly parse: (text: string) => Typed<Value>;
  readonly lines?: number | undefined;
  /** How many letters it takes. */
  readonly most?: number | undefined;
  readonly hook?: string;
  readonly numeric?: boolean;
  readonly placeholder?: string | undefined;
  readonly unit?: string | undefined;
  readonly onChange: (value: Value) => void;
}) {
  // What was typed and is not saved, or null while the field shows the saved value.
  const [draft, setDraft] = useState<string | null>(null);
  const note = useId();
  const typed = draft === null ? null : parse(draft);
  const wrong = typed && "wrong" in typed ? typed.wrong : null;
  const save = (): void => {
    if (typed && "value" in typed) onChange(typed.value);
  };
  // A field that goes while it holds the keyboard is left too, and React tells it nothing else then.
  const leave = useRef(save);
  useEffect(() => { leave.current = save; });
  useEffect(() => () => leave.current(), []);
  const keys = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && lines === undefined) {
      event.preventDefault();
      if (wrong !== null || event.repeat) return;
      save();
      setDraft(null);
    } else if (event.key === "Escape" && draft !== null) {
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
    }
  };
  const field = {
    "data-tb": hook,
    value: draft ?? saved,
    maxLength: most,
    placeholder,
    autoComplete: "off",
    spellCheck: lines !== undefined,
    readOnly: off,
    "aria-disabled": off || undefined,
    "aria-invalid": wrong !== null || undefined,
    "aria-labelledby": labelledBy,
    "aria-describedby": [describedBy, wrong !== null ? note : null].filter(Boolean).join(" ") || undefined,
    onChange: (event: { readonly currentTarget: { readonly value: string } }) => setDraft(event.currentTarget.value === saved ? null : event.currentTarget.value),
    onKeyDown: keys,
    onBlur: () => {
      save();
      setDraft(null);
    },
  } as const;
  return (
    <div className={lines === undefined ? styles.field : `${styles.field} ${styles.lines}`}>
      {lines === undefined ? <input type="text" inputMode={numeric ? "numeric" : undefined} className={numeric ? styles.number : undefined} {...field} /> : <textarea rows={lines} {...field} />}
      {unit !== undefined && <span>{unit}</span>}
      {wrong !== null && <p id={note} role="status" data-tb="settings.wrong">{wrong}</p>}
    </div>
  );
}
