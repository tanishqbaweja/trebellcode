import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { FONTS, type FontPick, type FontPicks, type FontUse } from "../../appearance/look";
import { Picker, place } from "../../composer/Picker";
import { watchMenu } from "../../keys/focus";
import { ignorePressRest, pressOnce } from "../../press/press-once";
import { desktopWindow } from "../../shell/desktop";
import { t, type StringId } from "../../strings/strings";
import type { PickControl } from "../parts";
import { plainWords } from "../search";
import type { SettingValue } from "../table";
import { equallyWide, isEquallyWide, isHere, readFonts } from "./local-fonts";
import picker from "../../composer/Picker.module.css";
import body from "../SettingsBody.module.css";
import styles from "./Appearance.module.css";

// Fonts (SETTINGS-TYPE-01): where each shows, its font out of this computer's, its size, and a line in it. A change shows in the whole window
// at once, so the lines are drawn with the look's own tokens.

const NAMES: Readonly<Record<FontUse, StringId>> = { interface: "settings.look.fonts.interface", conversation: "settings.look.fonts.conversation", code: "settings.look.fonts.code" };
/** The look's own fonts, by their makers' names. */
const OWN: Readonly<Record<FontUse, string>> = { interface: "Inter", conversation: "Inter", code: "JetBrains Mono" };
/** Letters that are easily taken for each other, in a line of code. */
const CODE = "if (rows[0] !== null) return lines.filter(line => line.id >= 1);";
const pixels = (size: number): string => t("settings.look.fonts.px", { size: String(size) });

/** What stands against a font for a place, or null. */
function refusal(use: FontUse, font: string): string | null {
  if (!isHere(font)) return t("settings.look.fonts.notHere", { font });
  return use === "code" && !isEquallyWide(font) ? t("settings.look.fonts.notEqual", { font }) : null;
}

function FontList({ use, family, name, button, onPick, onClose }: {
  readonly use: FontUse;
  readonly family: string | undefined;
  readonly name: string;
  readonly button: HTMLElement;
  readonly onPick: (family: string | null) => void;
  /** outside: a press beside it, which put the keyboard where it went. */
  readonly onClose: (outside: boolean) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const items = useId();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);
  // Undefined until they are listed, null when they cannot be.
  const [fonts, setFonts] = useState<readonly string[] | null | undefined>(undefined);
  useEffect(() => {
    let here = true;
    void readFonts().then(async all => (all && use === "code" ? equallyWide(all) : all)).then(all => { if (here) setFonts(all); });
    return () => { here = false; };
  }, [use]);
  const words = plainWords(query), found = (fonts ?? []).filter(font => plainWords(font).includes(words));
  // The look's own stands first, until something is typed.
  const options: readonly (string | null)[] = words === "" ? [null, ...found] : found, chosen = Math.min(at, options.length - 1);
  useLayoutEffect(() => { place(list.current!, button); }, [button, options.length, fonts, refused]);
  useLayoutEffect(() => { list.current!.querySelector("input")!.focus({ preventScroll: true }); }, []);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => watchMenu(target => list.current!.contains(target) || button.contains(target), () => close.current(true), button), [button]);
  useEffect(() => { list.current!.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [chosen]);

  const typed = (text: string): void => {
    setQuery(text);
    setAt(0);
    setRefused(null);
  };
  const enter = (): void => {
    const written = query.trim(), exact = found.find(font => plainWords(font) === words);
    if (written === "" || exact !== undefined || found.length > 0) return onPick(exact ?? options[chosen] ?? null);
    const against = refusal(use, written);
    if (against === null) onPick(written);
    else setRefused(against);
  };
  const keys = (event: KeyboardEvent): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length > 0) setAt((chosen + (event.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      ignorePressRest(true);
      enter();
    } else if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      onClose(false);
    }
  };
  return (
    <div ref={list} className={`${picker.list} ${styles.fontList}`} role="dialog" aria-label={name} data-tb="settings.fontList" data-tb-layer="picker" onKeyDown={keys}>
      <input type="text" data-tb="settings.fontField" autoComplete="off" spellCheck={false} role="combobox" aria-expanded="true" aria-controls={items} aria-autocomplete="list" aria-activedescendant={options.length > 0 ? `${items}-${String(chosen)}` : undefined}
        aria-label={t("settings.look.fonts.find")} placeholder={t("settings.look.fonts.find")} aria-invalid={refused !== null || undefined} value={query} onChange={event => typed(event.currentTarget.value)} />
      {refused !== null && <p className={styles.refused} role="alert" data-tb="settings.wrong">{refused}</p>}
      {fonts === undefined && <p role="status">{t("settings.look.fonts.reading")}</p>}
      {fonts === null && <p role="status" data-tb="settings.fontsNotListed">{t("settings.look.fonts.notListed")}</p>}
      <ul id={items} role="listbox" aria-label={name}>
        {options.map((font, index) => (
          <li key={font ?? ""} id={`${items}-${String(index)}`} role="option" aria-selected={index === chosen} data-tb="settings.option" data-tb-value={font ?? ""} data-tb-checked={(font ?? undefined) === family || undefined}
            style={font === null ? undefined : { fontFamily: JSON.stringify(font) }} onClick={pressOnce(() => onPick(font))}>
            {font === null ? t("settings.look.fonts.own", { font: OWN[use] }) : <span data-tb-data="">{font}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FontRow({ use, pick, off, onChange }: { readonly use: FontUse; readonly pick: FontPick; readonly off: boolean; readonly onChange: (pick: FontPick) => void }) {
  const { least, most, came } = FONTS[use], { family, size = came } = pick;
  const label = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [sizes, setSizes] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => setGone(family !== undefined && !isHere(family)), [family]);
  const name = t(NAMES[use]);
  const close = (outside: boolean): void => {
    setOpen(false);
    if (!outside) button.current?.focus();
  };
  const shownIn = { fontFamily: `var(--${FONTS[use].face})`, fontSize: `var(--${FONTS[use].size})` };
  return (
    <li data-tb="settings.font" data-tb-font={use}>
      <span id={label}>{name}</span>
      <button ref={button} type="button" className={`${picker.button} ${body.picker}`} data-tb="settings.fontPick" aria-haspopup="dialog" aria-expanded={open} aria-disabled={off || undefined} aria-labelledby={`${label} ${label}f`} onClick={pressOnce(() => { if (!off) setOpen(!open); })}>
        <span id={`${label}f`}>{family === undefined ? t("settings.look.fonts.own", { font: OWN[use] }) : <span data-tb-data="">{family}</span>}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </button>
      <Picker hook="settings.fontSize" look={body.picker} labelledBy={`${label} ${label}s`} listName={t("settings.look.fonts.size")} open={sizes} onOpen={setSizes} off={off ? "" : null}
        options={Array.from({ length: (most - least) * 2 + 1 }, (_, step) => least + step / 2).map(each => ({ value: String(each), checked: each === size, hook: "settings.option", data: { "data-tb-value": String(each) }, children: pixels(each) }))}
        onPick={next => { onChange({ ...pick, size: Number(next) }); return false; }}>
        <span id={`${label}s`}>{pixels(size)}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
      {use === "code" ? <p style={shownIn} data-tb="settings.fontSample" data-tb-data="">{CODE}</p> : <p style={shownIn} data-tb="settings.fontSample">{t(use === "interface" ? "settings.look.fonts.interface.sample" : "settings.look.fonts.conversation.sample")}</p>}
      {gone && <p role="status" data-tb="settings.fontGone">{t("settings.look.fonts.gone", { font: family!, own: OWN[use] })}</p>}
      {open && createPortal(
        <FontList use={use} family={family} name={name} button={button.current!} onClose={close} onPick={next => {
          const { family: _, ...rest } = pick;
          onChange(next === null ? rest : { ...rest, family: next });
          close(false);
        }} />, button.current!.closest("dialog") ?? document.body)}
    </li>
  );
}

export function Fonts({ value, off, onChange }: PickControl) {
  const picks = value as FontPicks;
  const change = (use: FontUse, { family, size }: FontPick): void => {
    const pick = { ...(family === undefined ? {} : { family }), ...(size === undefined || size === FONTS[use].came ? {} : { size }) }, { [use]: _, ...others } = picks;
    onChange((Object.keys(pick).length > 0 ? { ...others, [use]: pick } : others) as SettingValue);
  };
  return <ul className={styles.fonts}>{(Object.keys(FONTS) as FontUse[]).map(use => <FontRow key={use} use={use} pick={picks[use] ?? {}} off={off} onChange={next => change(use, next)} />)}</ul>;
}

/** The desktop app makes the whole window larger or smaller by itself. */
export const Zoom = () => (desktopWindow() ? <p className={body.quiet} data-tb="settings.zoom">{t("settings.look.fonts.zoom")}</p> : null);
