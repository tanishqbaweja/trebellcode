import { useEffect, useRef, useState } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { createStore } from "zustand/vanilla";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import { showSection } from "../open";
import type { OwnControl } from "../parts";
import { ReadFailed, useSlow } from "../read";
import { createReads, useReads } from "../reads";
import { plainWords } from "../search";
import { askSettings } from "../values";
import search from "../appearance/Library.module.css";
import body from "../SettingsBody.module.css";
import styles from "./About.module.css";

// The licences of everything Trebell Code is built from (SETTINGS-LICENCES-01), which stand in About's place while they are open.

interface Package {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly license: string;
  /** What Trebell Code uses it for. */
  readonly component: string;
  readonly homepage: string | null;
}
const ask = (path: string): Promise<unknown> => askSettings((url, init) => fetch(url, init), path);
const packages = createReads(async () => ((await ask("/api/licenses")) as { readonly items: readonly Package[] }).items);

/** Whether the list stands in About's place. */
export const licences = createStore<{ readonly open: boolean }>(() => ({ open: false }));
export const OpenLicences = ({ labelledBy, describedBy }: OwnControl) => (
  <button type="button" className={body.link} data-tb="about.licences" aria-labelledby={labelledBy} aria-describedby={describedBy} onClick={pressOnce(() => licences.setState({ open: true }))}>{t("action.open")}</button>
);

/** The package whose text shows, and how the read of that text stands. */
interface Shown {
  readonly id: string;
  readonly text: string | null;
  readonly failed: string | null;
}

export function Licences() {
  const { answer, reading, failed } = useReads(packages);
  const [words, setWords] = useState("");
  const [shown, setShown] = useState<Shown | null>(null);
  const field = useRef<HTMLInputElement>(null), first = useRef<HTMLButtonElement>(null), reads = useRef(0);
  const slow = useSlow(reading && answer === null), slowText = useSlow(shown !== null && shown.text === null && shown.failed === null);
  useEffect(() => {
    field.current!.focus({ preventScroll: true });
    return () => licences.setState({ open: false });
  }, []);
  const show = (id: string): void => {
    // The text of one that was opened before is dropped, however late it comes.
    const read = ++reads.current;
    setShown({ id, text: null, failed: null });
    ask(`/api/licenses/detail?id=${encodeURIComponent(id)}`).then(
      found => { if (read === reads.current) setShown({ id, text: (found as { readonly text: string }).text, failed: null }); },
      (error: unknown) => { if (read === reads.current) setShown({ id, text: null, failed: error instanceof Error ? error.message : String(error) }); },
    );
  };
  const looked = plainWords(words).split(" ").filter(Boolean);
  const matching = (answer ?? []).filter(({ name, version, license, component }) => { const all = plainWords(`${name} ${version} ${license} ${component}`); return looked.every(word => all.includes(word)); });
  return (
    <div className={body.rows} data-tb="licences" data-tb-page="about">
      <button type="button" className={search.back} data-tb="licences.back" onClick={pressOnce(() => {
        licences.setState({ open: false });
        showSection("about", { setting: "about.licences", focus: true });
      })}><CaretLeftIcon aria-hidden="true" focusable="false" />{t("action.back")}</button>
      <h3 className={search.name}>{t("settings.about.licences")}</h3>
      <div className={styles.find}>
        <input ref={field} type="text" className={search.field} data-tb="licences.search" autoComplete="off" spellCheck={false} aria-label={t("settings.about.licences.search")} placeholder={t("settings.about.licences.search")} value={words} onChange={event => setWords(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key !== "Escape" || words === "" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            event.stopPropagation();
            setWords("");
          }} />
        {answer && answer.length > 0 && <span role="status" data-tb="licences.count">{t("settings.about.licences.count", { shown: matching.length, count: answer.length })}</span>}
      </div>
      {failed !== null && <ReadFailed words={t("settings.about.licences.failed")} reason={failed} reading={reading} onRetry={() => void packages.read()} onward={first} />}
      {answer === null && slow && <p className={body.quiet} role="status" data-tb="settings.reading">{t("settings.about.licences.reading")}</p>}
      {answer && matching.length === 0 && <p className={body.quiet} role="status" data-tb="settings.empty">{answer.length === 0 ? t("settings.about.licences.empty") : t("settings.about.licences.none", { words: words.trim() })}</p>}
      <ul className={body.plain}>
        {matching.map(({ id, name, version, license, component, homepage }, at) => {
          const its = shown?.id === id ? shown : null, Caret = its ? CaretDownIcon : CaretRightIcon;
          return (
            <li key={id} className={styles.package} data-tb="licences.item" data-tb-package={id} data-tb-state={its === null ? "closed" : its.failed !== null ? "failed" : its.text === null ? "reading" : "shown"}>
              <button ref={at === 0 ? first : undefined} type="button" aria-expanded={its !== null} data-tb-data="" onClick={pressOnce(() => { if (its) { reads.current += 1; setShown(null); } else show(id); })}>
                <Caret aria-hidden="true" focusable="false" /><span>{name} {version}</span><small>{license}</small><small>{component}</small>
              </button>
              {its && (
                <div className={styles.licence}>
                  {homepage && /^https?:/.test(homepage) && <a className={body.link} href={homepage} target="_blank" rel="noopener noreferrer" data-tb-data="">{homepage}</a>}
                  {its.failed !== null && <ReadFailed words={t("settings.about.licences.textFailed")} reason={its.failed} reading={false} onRetry={() => show(id)} />}
                  {its.failed === null && its.text === null && slowText && <p className={body.quiet} role="status">{t("settings.about.licences.textReading")}</p>}
                  {its.text !== null && <pre tabIndex={0} data-tb="licences.text" data-tb-data="" aria-label={`${name} ${license}`}>{its.text}</pre>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
