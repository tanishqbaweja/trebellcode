import { useRef, useSyncExternalStore } from "react";
import { offerUndo } from "../../app/undo";
import { onPictures, trustedSites, trustSites } from "../../markdown/pictures";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import type { OwnControl } from "../parts";
import body from "../SettingsBody.module.css";
import styles from "./Sites.module.css";

/** The sites whose pictures show by themselves (SETTINGS-ACCESS-01). The person let each do so where one of its pictures waited (CONV-TEXT-04). */
export function Sites({ labelledBy }: OwnControl) {
  const sites = [...useSyncExternalStore(onPictures, trustedSites)];
  const list = useRef<HTMLDivElement>(null);
  const remove = (site: string, at: number): void => {
    // The keyboard goes on at the next site, else the one before, else at the list that has none left.
    const buttons = list.current!.querySelectorAll("button");
    (buttons[at + 1] ?? buttons[at - 1] ?? list.current!).focus();
    trustSites(sites.filter(each => each !== site));
    offerUndo(t("settings.access.pictures.removed", { site }), () => trustSites([...trustedSites()].toSpliced(at, 0, site)));
  };
  return (
    <div ref={list} className={styles.sites} tabIndex={-1} data-tb="settings.list" data-tb-setting="access.pictures">
      {sites.length === 0 ? <p className={body.quiet} data-tb="settings.empty">{t("settings.access.pictures.none")}</p> : (
        <ul className={body.plain} aria-labelledby={labelledBy}>
          {sites.map((site, at) => (
            <li key={site} data-tb="settings.entry" data-tb-entry={site}>
              <span id={`tb-site-${String(at)}`} data-tb-data="">{site}</span>
              <button type="button" className={body.link} data-tb="settings.remove" aria-describedby={`tb-site-${String(at)}`} onClick={pressOnce(() => remove(site, at))}>{t("action.remove")}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
