import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { useStore } from "zustand";
import { tryOn } from "../../appearance/appearance";
import { themeColours, type ColourTheme, type Mode } from "../../appearance/colours";
import { ownTokens } from "../../appearance/follow";
import { strengthOf, tokensOf } from "../../appearance/look";
import { Picker } from "../../composer/Picker";
import { pressOnce } from "../../press/press-once";
import { t, type StringId } from "../../strings/strings";
import { useSettings } from "../values";
import { end, made, makeFor, point, rename, restart, save, setColour, type Made } from "./making";
import { colourAt, type Seen } from "./point";
import { FIRST, MORE, movedColours, type ThemeColour } from "./roles";
import { themeGroups, themesFolder } from "./themes";
import { ThemeSample } from "./ThemeSample";
import body from "../SettingsBody.module.css";
import styles from "./Editor.module.css";

// A theme while it is made (SETTINGS-THEMES-01): the card at the window's right edge that Settings becomes. The view behind it shows every
// colour as it is picked, and can be pointed at to find the colour of a part.

function Colour({ of, theme, shown, wrong, moved }: {
  readonly of: ThemeColour;
  readonly theme: ColourTheme;
  /** What it shows as now, named or worked out. */
  readonly shown: string;
  readonly wrong: string | undefined;
  readonly moved: string | undefined;
}) {
  const id = useId(), { role, name } = of, colour = of.read(theme);
  const note = wrong !== undefined ? t("settings.look.edit.notColour") : moved !== undefined ? t("settings.look.edit.moved", { colour: moved }) : null;
  return (
    <li data-tb="settings.themeColour" data-tb-role={role}>
      <span id={id}>{t(name)}</span>
      <input type="color" className={styles.swatch} data-tb="settings.themeSwatch" aria-labelledby={id} value={colour ?? shown} onChange={event => setColour(of, event.currentTarget.value)} />
      <Typed labelledBy={id} note={note === null ? undefined : `${id}n`} wrong={wrong} saved={colour ?? ""} empty={role === "canvas" ? undefined : t("settings.look.edit.workedOut")} onChange={text => setColour(of, text)} />
      {note !== null && <p id={`${id}n`} role="status" data-tb={wrong !== undefined ? "settings.wrong" : "settings.themeMoved"}>{note}</p>}
    </li>
  );
}
/** The field of a colour, which takes each letter as it is typed and shows the colour as it is kept once it is left. */
function Typed({ labelledBy, note, wrong, saved, empty, onChange }: { readonly labelledBy: string; readonly note: string | undefined; readonly wrong: string | undefined; readonly saved: string; readonly empty: string | undefined; readonly onChange: (text: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input type="text" data-tb="settings.themeField" autoComplete="off" spellCheck={false} maxLength={9} aria-labelledby={labelledBy} aria-describedby={note} aria-invalid={wrong !== undefined || undefined} placeholder={empty}
      value={wrong ?? typed ?? saved} onChange={event => { setTyped(event.currentTarget.value); onChange(event.currentTarget.value); }} onBlur={() => setTyped(null)} />
  );
}

/** A sheet over the view that takes every press, outlines the part under the pointer and names its colour. */
function Pointer({ onPick }: { readonly onPick: (colour: ThemeColour) => void }) {
  const sheet = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const waits = useRef(0);
  useEffect(() => () => cancelAnimationFrame(waits.current), []);
  const look = (x: number, y: number): Seen | null => {
    // The sheet lets the pointer through for as long as it takes to see what is under it.
    const { style } = sheet.current!;
    style.pointerEvents = "none";
    const found = colourAt(x, y);
    style.pointerEvents = "";
    return found;
  };
  const box = seen?.box;
  return (
    <div ref={sheet} className={styles.sheet} data-tb="settings.themeSheet"
      onPointerMove={({ clientX: x, clientY: y }) => {
        cancelAnimationFrame(waits.current);
        waits.current = requestAnimationFrame(() => setSeen(look(x, y)));
      }}
      onClick={event => {
        event.stopPropagation();
        const found = look(event.clientX, event.clientY);
        if (found) onPick(found.colour);
      }}>
      {box && (
        <div className={styles.outline} data-tb="settings.themeSeen" data-tb-role={seen.colour.role} style={{ left: box.left, top: box.top, width: box.width, height: box.height }}>
          <span className={box.top < 28 ? styles.under : undefined}>{t(seen.colour.name)}</span>
        </div>
      )}
    </div>
  );
}

function StartFrom({ theme, from }: { readonly theme: ColourTheme; readonly from: string }) {
  const settings = useSettings(shown => shown), folder = useStore(themesFolder.store, state => state.answer?.themes);
  const [open, setOpen] = useState(false);
  const label = useId(), mode = theme.appearance, [first, ...others] = themeGroups(mode, settings, folder ?? []);
  const all = [first!, ...others].flatMap(({ choices }) => choices), used = all.find(({ id }) => id === from) ?? all[0]!;
  const option = (choice: (typeof all)[number]) => ({ value: choice.id, checked: choice === used, hook: "settings.option", data: { "data-tb-value": choice.id }, children: <span className={styles.choice}><ThemeSample theme={choice.theme} mode={mode} /><span data-tb-data="">{choice.name}</span></span> });
  return (
    <div className={styles.field}>
      <span id={label}>{t("settings.look.edit.from")}</span>
      <Picker hook="settings.themeFrom" look={body.picker} labelledBy={`${label} ${label}v`} listName={t("settings.look.edit.from")} open={open} onOpen={setOpen} options={first!.choices.map(option)}
        after={others.map(({ heading, choices }) => ({ name: t(heading!), heading: t(heading!), options: choices.map(option) }))} onPick={next => { restart(next); return false; }}>
        <ThemeSample theme={used.theme} mode={mode} />
        <span id={`${label}v`} data-tb-data="">{used.name}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
    </div>
  );
}

const MODES: readonly (readonly [Mode, StringId])[] = [["dark", "settings.look.mode.dark"], ["light", "settings.look.mode.light"]];
function Card({ made: { theme, from, wrong, pointing } }: { readonly made: Made }) {
  const card = useRef<HTMLFormElement>(null);
  const strength = useSettings(strengthOf);
  const [more, setMore] = useState(false);
  const [wanted, setWanted] = useState<string | null>(null);
  const label = useId(), mode = theme.appearance, own = ownTokens()[mode], shown = themeColours(theme, mode, own), moved = movedColours(theme, mode, own);
  useEffect(() => { tryOn({ mode, tokens: tokensOf(theme, mode, own, strength) }); }, [theme, mode, own, strength]);
  useEffect(() => () => tryOn(null), []);
  useLayoutEffect(() => { card.current!.querySelector<HTMLInputElement>('[data-tb="settings.themeName"]')!.select(); }, []);
  // While something is pointed at, the view behind must be there to be seen by the page itself, which a modal window keeps it from.
  const was = useRef(false);
  useLayoutEffect(() => {
    if (pointing === was.current) return;
    was.current = pointing;
    const dialog = card.current!.closest("dialog")!, held = document.activeElement as HTMLElement | null;
    dialog.close();
    if (pointing) dialog.show();
    else dialog.showModal();
    held?.focus({ preventScroll: true });
  }, [pointing]);
  useLayoutEffect(() => {
    if (wanted === null) return;
    const field = card.current!.querySelector<HTMLInputElement>(`[data-tb-role="${wanted}"] [data-tb="settings.themeField"]`);
    if (!field) return;
    field.scrollIntoView({ block: "nearest" });
    field.select();
    setWanted(null);
  }, [wanted, more]);
  const list = (colours: readonly ThemeColour[]) => <ul className={styles.colours}>{colours.map(colour => <Colour key={colour.role} of={colour} theme={theme} shown={shown[colour.role]!} wrong={wrong[colour.role]} moved={moved[colour.role]} />)}</ul>;
  const Caret = more ? CaretDownIcon : CaretRightIcon, stands = Object.keys(wrong).length > 0;
  return (
    <form ref={card} className={styles.card} data-tb="settings.themeEditor" aria-label={from === null ? theme.name : t("settings.look.own.make")} onSubmit={event => { event.preventDefault(); save(); }}
      // The view behind takes no key while it is pointed at.
      onKeyDown={event => { if (pointing && event.key === "Tab") event.preventDefault(); }}>
      {pointing && <Pointer onPick={({ role }) => {
        point(false);
        if (MORE.some(each => each.role === role)) setMore(true);
        setWanted(role);
      }} />}
      <h2>{t(from === null ? "action.edit" : "settings.look.own.make")}</h2>
      <div className={styles.fields}>
        {from !== null && <StartFrom theme={theme} from={from} />}
        <label className={styles.field}><span>{t("settings.field.name")}</span><input type="text" data-tb="settings.themeName" autoComplete="off" spellCheck={false} maxLength={80} value={theme.name} onChange={event => rename(event.currentTarget.value)} /></label>
        <div className={styles.field}>
          <span id={`${label}m`}>{t("settings.look.edit.madeFor")}</span>
          <div className={body.segments} role="radiogroup" aria-labelledby={`${label}m`}>
            {MODES.map(([each, words]) => <button key={each} type="button" role="radio" data-tb="settings.themeFor" data-tb-value={each} aria-checked={mode === each} onClick={pressOnce(() => makeFor(each))}>{t(words)}</button>)}
          </div>
        </div>
        {list(FIRST)}
        <button type="button" className={body.more} data-tb="settings.themeMore" aria-expanded={more} onClick={pressOnce(() => setMore(!more))}><Caret aria-hidden="true" focusable="false" />{t("settings.look.edit.more")}</button>
        {more && list(MORE)}
        <button type="button" className={styles.point} data-tb="settings.themePoint" aria-pressed={pointing} onClick={pressOnce(() => point(!pointing))}>{t("settings.look.edit.point")}</button>
        {pointing && <p className={body.quiet} role="status">{t("settings.look.edit.pointing")}</p>}
      </div>
      <div className={styles.buttons}>
        <button type="button" data-tb="settings.formCancel" onClick={pressOnce(() => end())}>{t("action.cancel")}</button>
        <button type="submit" data-tb="settings.formSave" aria-disabled={stands || undefined}>{t("action.save")}</button>
      </div>
    </form>
  );
}
export function Editor() {
  const now = useStore(made, state => state.made);
  return now && <Card made={now} />;
}
