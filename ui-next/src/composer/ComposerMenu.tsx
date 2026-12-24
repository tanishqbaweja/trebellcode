import { useLayoutEffect, useRef } from "react";
import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import type { HarnessEntry } from "./catalog";
import type { ProjectFile } from "./mentions";
import { commandToken, commandWords, type HarnessCommands, type SlashCommand } from "./slash";
import styles from "./Menu.module.css";

/** A command of Trebell's, one the harness lists, or a file. */
export type MenuItem = SlashCommand | HarnessEntry | ProjectFile;
export const itemKey = (item: MenuItem) => typeof item === "string" ? item : "path" in item ? item.path : `/${item.name}`;
export interface MenuFailure {
  readonly message: string;
  readonly reason: string | null;
  readonly retry: () => void;
}
interface MenuProps {
  readonly id: string;
  readonly kind: "command" | "mention";
  readonly items: readonly MenuItem[];
  readonly selected: number;
  readonly loading: boolean;
  readonly failure: MenuFailure | null;
  readonly harness?: HarnessCommands;
  readonly onPick: (item: MenuItem) => void;
}

/** Focus stays in the text box. Only the active option scrolls, inside the menu, never the conversation under it. */
export function ComposerMenu({ id, kind, items, selected, loading, failure, harness, onPick }: MenuProps) {
  const list = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const label = t(kind === "mention" ? "composer.mention.label" : "composer.slash.label");
  const state = failure ? "failed" : items.length ? "offering" : loading ? "searching" : "empty";
  useLayoutEffect(() => {
    const element = list.current;
    const row = active.current;
    if (!element || !row) return;
    if (row.offsetTop < element.scrollTop) element.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > element.scrollTop + element.clientHeight) element.scrollTop = row.offsetTop + row.offsetHeight - element.clientHeight;
  }, [items, selected]);
  return (
    <div ref={list} className={styles.menu} data-tb="composer.menu" data-tb-layer="menu" data-tb-kind={kind} data-tb-state={state} onMouseDown={event => event.preventDefault()}>
      {failure ? (
        <div id={id} className={styles.status} role="alert">
          {failure.message}{failure.reason && <> <span data-tb-data="">{failure.reason}</span></>}{" "}
          <button type="button" tabIndex={-1} onClick={pressOnce(failure.retry)}>{t("action.retry")}</button>
        </div>
      ) : items.length === 0 ? (
        <div id={id} className={styles.status} role="status">{t(loading ? "composer.mention.searching" : kind === "mention" ? "composer.mention.none" : "composer.slash.none")}</div>
      ) : (
        <div role="listbox" id={id} aria-label={label}>
          {items.map((item, index) => (
            <button
              type="button" role="option" key={itemKey(item)} id={`${id}-${index}`} tabIndex={-1}
              className={styles.option} ref={index === selected ? active : null} aria-selected={index === selected}
              data-tb="composer.menu.item" data-tb-path={typeof item !== "string" && "path" in item ? item.relativePath : undefined}
              data-tb-command={typeof item === "string" ? item : "path" in item ? undefined : item.name} onClick={pressOnce(() => onPick(item))}
            >
              {typeof item === "string" ? (
                <><span data-tb-data="">{commandToken(item)}</span><span className={styles.detail}>{t(commandWords(item, harness))}</span></>
              ) : !("path" in item) ? (
                <><span data-tb-data="">{itemKey(item)}</span>{item.description && <span className={styles.detail} data-tb-data="" title={item.description}>{item.description}</span>}</>
              ) : <span className={styles.path} data-tb-data="" title={item.relativePath}>{item.relativePath}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
