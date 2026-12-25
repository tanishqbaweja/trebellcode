import { useId, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { useStore } from "zustand";
import { KEYBINDING_CONTEXTS, shortcutSignature } from "../../../../ui/src/keybindings.js";
import { hasCommand, keyLabel, onMac, parseKey } from "../../keys/commands";
import { savedRules, type KeyRule } from "../../keys/rules";
import { pressOnce } from "../../press/press-once";
import { desktopWindow } from "../../shell/desktop";
import { t, type StringId, type StringValues } from "../../strings/strings";
import { Field } from "../controls";
import { createReads, useReads } from "../reads";
import { SaveFailed } from "../SettingRow";
import { plainWords } from "../search";
import type { ListProps } from "../SettingsBody";
import { askSettings, settingsValues, useSettings } from "../values";
import { heldOf } from "../desktop/held";
import { keyOf } from "../desktop/keys";
import { clashesOf } from "./clashes";
import { actionCommand, cameAs, COMMANDS, GROUPS } from "./commands";
import { keyProblem, whenProblem, type Problem } from "./problems";
import { Recorder } from "./Recorder";
import { ownRules, saveShortcuts, type OwnRule } from "./save";
import { rulesNow } from "./table";
import body from "../SettingsBody.module.css";
import styles from "./Shortcuts.module.css";

// Every command with its keys (SETTINGS-KEYS-01): a press records a key, and each command is saved by itself.

const NAMES: Readonly<Record<string, StringId>> = {
  chatFocus: "settings.shortcuts.name.chatFocus", codexRuntime: "settings.shortcuts.name.codexRuntime", threadSearch: "settings.shortcuts.name.threadSearch", terminalFocus: "settings.shortcuts.name.terminalFocus",
  terminalOpen: "settings.shortcuts.name.terminalOpen", previewFocus: "settings.shortcuts.name.previewFocus", modelPickerOpen: "settings.shortcuts.name.modelPickerOpen", textInputFocus: "settings.shortcuts.name.textInputFocus",
  projectOpen: "settings.shortcuts.name.projectOpen", threadOpen: "settings.shortcuts.name.threadOpen", running: "settings.shortcuts.name.running", queueHeld: "settings.shortcuts.name.queueHeld", modalOpen: "settings.shortcuts.name.modalOpen",
  rightPanelOpen: "settings.shortcuts.name.rightPanelOpen", sidebarOpen: "settings.shortcuts.name.sidebarOpen", undoAvailable: "settings.shortcuts.name.undoAvailable", pullRequestOpen: "settings.shortcuts.name.pullRequestOpen", desktop: "settings.shortcuts.name.desktop",
};
/** The keys a browser never gives to a page. */
const BROWSERS = new Set(["n", "t", "w"].flatMap(key => [`ctrl+${key}`, `ctrl+shift+${key}`]));

interface Action {
  readonly id: string;
  readonly name: string;
}
interface ActionsOf {
  readonly id: string;
  readonly name: string;
  readonly scripts?: readonly Action[];
}
/** The projects that have actions of their own. */
const actionsRead = createReads(async () => ((await askSettings((url, init) => fetch(url, init), "/api/projects")) as { readonly projects: readonly ActionsOf[] }).projects.filter(({ scripts }) => (scripts?.length ?? 0) > 0));

const say = ({ id, values }: Problem): string => t(id, values);
const label = (key: string): string => keyLabel(key, onMac());

/** One command of the list, or a project's action. */
interface Shown {
  readonly command: string;
  readonly name: StringId;
  readonly named?: StringValues | undefined;
}
type Placed = KeyRule & { readonly at: number };

function Row({ shown: { command, name, named }, rules, all, clashes, marked, nameOf }: {
  readonly shown: Shown;
  readonly rules: readonly Placed[];
  readonly all: readonly KeyRule[];
  readonly clashes: ReturnType<typeof clashesOf>;
  readonly marked: boolean;
  /** What another command is called. */
  readonly nameOf: (command: string) => Shown;
}) {
  const id = useId(), row = useRef<HTMLLIElement>(null);
  // Which key is recorded: its place among the command's, or their number for one more.
  const [recording, setRecording] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const failure = useStore(settingsValues.store, state => state.failed[`shortcuts.${command}`] ?? null);
  // The key a picture of a window is taken with is the picture's, in this window too.
  const pictureKey = useSettings(settings => { const held = heldOf(settings); return held?.enabled ? (shortcutSignature(keyOf(held.shortcut)) as string) : null; });
  const came = cameAs(command), keys = rules.filter(({ key }) => key !== ""), own = ownRules(command, rules);
  const save = (next: readonly OwnRule[] | null): void => saveShortcuts(command, next, name, named);
  const faults = rules.flatMap(({ key, when, at }) => [keyProblem(key), whenProblem(when)].flatMap((problem, part) => (problem ? [{ problem, id: `${String(at)}${String(part)}` }] : [])));
  const taken = keys.filter(({ at }) => clashes.takenBy.has(at)), changed = rules.length !== 1 || rules[0]!.key !== came.key || rules[0]!.when !== came.when;
  const state = faults.length > 0 ? "broken" : taken.length > 0 ? "taken" : changed ? (keys.length === 0 && came.key !== "" ? "none" : "changed") : keys.length === 0 ? "none" : "as-came";
  const called = (other: string): string => { const { name: its, named: held } = nameOf(other); return t(its, held); };
  const back = (at: number): void => { queueMicrotask(() => { (row.current?.querySelectorAll<HTMLElement>('[data-tb="shortcuts.key"] > button:first-child')[at] ?? row.current?.querySelector<HTMLElement>('[data-tb="shortcuts.add"]'))?.focus({ preventScroll: true }); }); };
  const record = (at: number) => (
    <Recorder onEnd={kept => { setRecording(null); if (kept) back(at); }} onKey={key => {
      const same = keys.find((each, index) => index !== at && shortcutSignature(each.key) === shortcutSignature(key));
      if (same) return { id: "settings.shortcuts.bad.same", values: { keys: label(key) } };
      const when = own[at]?.when ?? own[0]?.when ?? null, next = [...own.filter(rule => rule.key !== "")];
      next[at] = { key, when };
      save(next);
      return null;
    }} />
  );
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  return (
    <li ref={row} className={styles.row} data-tb="shortcuts.row" data-tb-command={command} data-tb-setting={`shortcuts.${command}`} data-tb-state={state} data-tb-marked={marked || undefined}>
      <span id={`${id}n`} className={styles.name}>{t(name, named)}</span>
      <span className={styles.keys}>
        {keys.map(({ key, at }, index) => recording === index ? <span key={at}>{record(index)}</span> : (
          <span key={at} className={styles.chip} data-tb="shortcuts.key" data-tb-key={key}>
            <button type="button" title={t("settings.shortcuts.change", { keys: label(key) })} aria-describedby={`${id}n`} onClick={pressOnce(() => setRecording(index))}><span data-tb-data="">{label(key)}</span></button>
            <button type="button" data-tb="shortcuts.remove" aria-label={t("settings.shortcuts.remove", { keys: label(key) })} aria-describedby={`${id}n`} onClick={pressOnce(() => {
              const next = own.filter((rule, place) => rule.key !== "" && rules[place]!.at !== at);
              save(next.length > 0 ? next : [{ key: "", when: own[0]?.when ?? null }]);
              back(Math.min(index, next.length - 1));
            })}><XIcon aria-hidden="true" focusable="false" /></button>
          </span>
        ))}
        {recording === keys.length ? record(keys.length) : (
          <>
            {keys.length === 0 && <span className={body.quiet}>{t("settings.shortcuts.noKey")}</span>}
            <button type="button" className={body.back} data-tb="shortcuts.add" aria-describedby={`${id}n`} onClick={pressOnce(() => setRecording(keys.length))}>{t("settings.shortcuts.add")}</button>
          </>
        )}
        {changed && <button type="button" className={body.back} data-tb="settings.putBack" aria-describedby={`${id}n`} onClick={pressOnce(() => { save(null); back(0); })}>{t("action.putBack")}</button>}
        <button type="button" className={styles.fold} data-tb="shortcuts.fold" aria-expanded={open} aria-controls={open ? `${id}f` : undefined} aria-describedby={`${id}n`} onClick={pressOnce(() => setOpen(!open))}><Caret aria-hidden="true" focusable="false" />{t("settings.shortcuts.when")}</button>
      </span>
      <div className={styles.notes}>
        {faults.map(({ problem, id: which }) => <p key={which} data-tb="shortcuts.problem">{say(problem)} {t("settings.shortcuts.broken")}</p>)}
        {taken.map(({ key, at }) => (
          <p key={at} data-tb="shortcuts.taken">
            {t("settings.shortcuts.takenBy", { command: clashes.takenBy.get(at)!.map(place => called(all[place]!.command)).join(", "), keys: label(key) })}{" "}
            <button type="button" className={body.back} data-tb="shortcuts.take" onClick={pressOnce(() => {
              for (const winner of new Set(clashes.takenBy.get(at)!.map(place => all[place]!.command))) {
                const its = all.filter(rule => rule.command === winner), rest = its.filter(rule => shortcutSignature(rule.key) !== shortcutSignature(key)), { name: other, named: held } = nameOf(winner);
                saveShortcuts(winner, rest.length > 0 ? ownRules(winner, rest) : [{ key: "", when: ownRules(winner, its)[0]?.when ?? null }], other, held);
              }
              back(0);
            })}>{t("settings.shortcuts.take", { keys: label(key) })}</button>
          </p>
        ))}
        {keys.flatMap(({ key, at }) => (clashes.takes.get(at) ?? []).map(loser => <p key={`${String(at)}-${String(loser)}`} data-tb="shortcuts.takes">{t("settings.shortcuts.takes", { keys: label(key), command: called(all[loser]!.command) })}</p>))}
        {keys.some(({ key }) => { const parsed = parseKey(key); return parsed !== null && !parsed.ctrl && !parsed.meta && !parsed.mod && !parsed.alt; }) && <p data-tb="shortcuts.plain">{t("settings.shortcuts.outsideFields")}</p>}
        {pictureKey !== null && keys.some(({ key }) => shortcutSignature(key) === pictureKey) && <p data-tb="shortcuts.picture">{t("settings.desktop.pictureKey.same", { command: t(name, named) })}</p>}
        {!hasCommand(command) && <p data-tb="shortcuts.classicOnly">{t("settings.shortcuts.classicOnly")}</p>}
        {!desktopWindow() && keys.some(({ key }) => BROWSERS.has(shortcutSignature(key) as string)) && <p data-tb="shortcuts.browserKeeps">{t("settings.shortcuts.browserKeeps")}</p>}
      </div>
      {failure && <SaveFailed failure={failure} onRetry={() => settingsValues.retry(`shortcuts.${command}`)} />}
      {open && (
        <div id={`${id}f`} className={styles.fields}>
          {rules.map(({ key, when, at }, index) => (
            <div key={at}>
              <span id={`${id}t${String(at)}`}>{t("settings.shortcuts.asText")}</span>
              <Field<string> hook="shortcuts.asText" saved={key === "" ? "" : label(key)} labelledBy={`${id}t${String(at)} ${id}n`} off={false} onChange={text => { if (text !== label(key)) save(own.map((rule, place) => (place === index ? { ...rule, key: text } : rule))); }}
                parse={text => { const problem = keyProblem(text); return problem ? { wrong: key === "" || keyProblem(key) ? say(problem) : `${say(problem)} ${t("settings.shortcuts.until", { keys: label(key) })}` } : { value: text.trim() }; }} />
              <span id={`${id}w${String(at)}`}>{t("settings.shortcuts.when")}</span>
              <Field<string> hook="shortcuts.when" saved={when} placeholder={t("settings.shortcuts.when.always")} labelledBy={`${id}w${String(at)} ${id}n`} off={false} onChange={text => { if (text !== when) save(own.map((rule, place) => (place === index ? { ...rule, when: text === came.when ? null : text } : rule))); }}
                parse={text => { const problem = whenProblem(text.trim()); return problem ? { wrong: whenProblem(when) ? say(problem) : `${say(problem)} ${t("settings.shortcuts.untilWhen")}` } : { value: text.trim() }; }} />
            </div>
          ))}
          <dl>{(KEYBINDING_CONTEXTS as readonly string[]).map(context => <div key={context}><dt data-tb-data="">{context}</dt><dd>{t(NAMES[context]!)}</dd></div>)}</dl>
        </div>
      )}
    </li>
  );
}

export function Shortcuts({ marked }: ListProps) {
  const settings = useSettings(shown => shown);
  const { answer: projects } = useReads(actionsRead);
  const [words, setWords] = useState("");
  // The keys to look for, or null; and whether the next ones pressed are to be those.
  const [pressed, setPressed] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const finds = useRef<HTMLButtonElement>(null);
  const rules = rulesNow(settings), clashes = clashesOf(rules);
  const placed = (command: string): readonly Placed[] => {
    const own = rules.flatMap((rule, at) => (rule.command === command ? [{ ...rule, at }] : []));
    return own.length > 0 ? own : [{ command, ...cameAs(command), at: -1 }];
  };
  const groups = [
    ...GROUPS.map(({ name, commands }) => ({ key: name as string, heading: t(name), rows: commands.map(({ id, name: its, number }): Shown => ({ command: id, name: its, named: number === undefined ? undefined : { number } })) })),
    ...(projects ?? []).map(project => ({ key: project.id, heading: t("settings.shortcuts.group.actions", { project: project.name }), rows: (project.scripts ?? []).map(({ id, name }): Shown => ({ command: actionCommand(id), name: "settings.shortcuts.runAction", named: { action: name } })) })),
  ];
  const every = groups.flatMap(({ rows }) => rows), nameOf = (command: string): Shown => every.find(each => each.command === command) ?? { command, name: "settings.shortcuts.runAction", named: { action: command } };
  const looked = plainWords(words), matches = ({ command, name, named }: Shown): boolean => {
    const keys = placed(command).map(({ key }) => key).filter(Boolean);
    if (pressed !== null) return keys.some(key => shortcutSignature(key) === shortcutSignature(pressed));
    return looked === "" || plainWords(t(name, named)).includes(looked) || keys.some(key => plainWords(label(key)).includes(looked));
  };
  const shown = groups.map(group => ({ ...group, rows: group.rows.filter(matches) })).filter(({ rows }) => rows.length > 0);
  const known = new Set([...COMMANDS.map(({ id }) => id), ...every.map(({ command }) => command)]);
  const strange = projects === null ? 0 : savedRules(settings).filter(({ command }) => !known.has(String(command))).length;
  return (
    <div className={styles.shortcuts}>
      <div className={styles.find}>
        <input type="text" data-tb="shortcuts.find" autoComplete="off" spellCheck={false} aria-label={t("settings.shortcuts.find")} placeholder={t("settings.shortcuts.find")} value={pressed === null ? words : label(pressed)}
          onChange={event => { setPressed(null); setWords(event.currentTarget.value); }} />
        {asking ? <Recorder onEnd={kept => { setAsking(false); if (kept) queueMicrotask(() => finds.current?.focus()); }} onKey={key => { setPressed(key); return null; }} />
          : <button ref={finds} type="button" className={styles.byKeys} data-tb="shortcuts.findByKeys" onClick={pressOnce(() => setAsking(true))}>{t("settings.shortcuts.findByKeys")}</button>}
      </div>
      {shown.length === 0 && <p className={body.quiet} role="status" data-tb="shortcuts.none">{t("settings.shortcuts.none")}</p>}
      {shown.map(({ key, heading, rows }) => (
        <section key={key}>
          <h3 className={body.group}>{heading}</h3>
          <ul className={body.plain}>{rows.map(each => <Row key={each.command} shown={each} rules={placed(each.command)} all={rules} clashes={clashes} marked={marked === `shortcuts.${each.command}`} nameOf={nameOf} />)}</ul>
        </section>
      ))}
      {strange > 0 && <p className={body.quiet} data-tb="shortcuts.kept" data-tb-count={strange}>{t("settings.shortcuts.kept", { count: strange })}</p>}
    </div>
  );
}
