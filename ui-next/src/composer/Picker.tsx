import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { CheckIcon } from "@phosphor-icons/react/dist/csr/Check";
import { watchMenu } from "../keys/focus";
import { pressOnce } from "../press/press-once";
import type { TooltipHandlers } from "../sidebar/Tooltip";
import styles from "./Picker.module.css";

// A picker of the composer's footer (COMPONENT-MENU-01): a button that names what is picked, and the list of what can be picked, which
// opens from it as a layer of its own (KEYS-LAYER-01). The list is drawn over the page, under the button or over it where the window has
// no room below, whole inside the window, and scrolls inside itself when it is taller than the room. One list is open at a time in the
// window: opening one closes another. The keyboard goes to the checked option, else the first (or to the first, for a list a send opened
// to ask, COMPOSER-MODEL-01); ArrowUp and ArrowDown move, Home and End go to the ends, Enter or Space picks, and Escape, Tab or a press
// outside closes it with nothing picked. Picking closes it. Closing gives the keyboard back to the button, except after a press outside,
// which put it where it went, and a pick that moves it on (a model picked gives it to the text box). Each press acts once
// (COMPONENT-PRESS-01). Whoever shows the picker holds whether it is open, so a send or the window's command can open it too. An option can
// also open more of the list under it (another provider's models, PROVIDER-MODELS-01): a press or ArrowRight opens it, ArrowLeft closes it,
// from what stands under it too, and the list stays.

/** An option of the list. */
export interface PickerOption {
  readonly value: string;
  readonly checked: boolean;
  /** It cannot be picked now. What it shows says why, and the keyboard still reaches it. */
  readonly off?: boolean;
  /** Its data-tb hook where its item names one (composer.model.option), and its other data-tb attributes. */
  readonly hook?: string;
  readonly data?: Readonly<Record<string, string>>;
  /** What it shows: its name, with a tag or a line under it. */
  readonly children: ReactNode;
  /** What a press on it does instead of picking it. The list stays open. */
  readonly onPress?: () => void;
  /** Whether what stands under it shows, for one that opens more of the list. */
  readonly expanded?: boolean;
  /** The option it stands under, by its value. */
  readonly under?: string;
}
/** Options under a heading of their own. */
export interface PickerGroup {
  readonly name?: string;
  readonly heading?: ReactNode;
  readonly options: readonly PickerOption[];
}

export interface PickerProps {
  /** The button's data-tb hook (composer.model) and its other data-tb attributes (COMPONENT-HOOKS-01). */
  readonly hook: string;
  readonly data?: Readonly<Record<string, string>>;
  /** What the button shows. */
  readonly children: ReactNode;
  /** The list's name for a screen reader. */
  readonly listName: string;
  /** The heading the options go under, which names their group too; none for a list of one kind. */
  readonly group?: { readonly name: string; readonly heading: ReactNode } | null;
  readonly options: readonly PickerOption[];
  /** More options after those. */
  readonly after?: readonly PickerGroup[];
  /** The options are things to do, none of which is the one picked now, so no place is kept for a check. */
  readonly actions?: boolean;
  readonly open: boolean;
  /** Where the keyboard goes as the list opens: the checked option (else the first), or the first. */
  readonly start?: "checked" | "first";
  readonly onOpen: (open: boolean) => void;
  /** The person picked an option. It returns true when it put the keyboard somewhere itself; else the keyboard goes back to the button. */
  readonly onPick: (value: string) => boolean;
  /** Why the picker cannot open now, which describes it for a screen reader as its tooltip says it; null while it can. */
  readonly off?: string | null;
  /** A look of its own for the button, and what names and describes it, where it stands outside the composer's footer. */
  readonly look?: string | undefined;
  readonly labelledBy?: string;
  readonly describedBy?: string | undefined;
  /** The handlers of the button's tooltip, which shows its whole words and its command's key. */
  readonly tip?: { readonly handlers: TooltipHandlers; readonly tip: ReactNode } | null;
  /** The window's command that opens the picker (data-tb-shortcut), when it has one. */
  readonly shortcut?: string;
}

const GAP = 4;
const EDGE = 8;

/**
 * Places the list under its button, or over it where the window has more room above, whole inside the window, scrolling inside. In a dialog it
 * stays inside that. It begins where the button begins, or where there is no room to its right ends where the button ends.
 */
export function place(list: HTMLElement, button: HTMLElement): void {
  const at = button.getBoundingClientRect(), scrolled = list.scrollTop;
  list.style.maxHeight = "";
  const natural = list.getBoundingClientRect().height;
  const below = window.innerHeight - at.bottom - GAP - EDGE;
  const above = at.top - GAP - EDGE;
  const downward = natural <= below || below >= above;
  const room = Math.max(0, Math.floor(downward ? below : above));
  const height = Math.min(natural, room);
  list.style.maxHeight = `${String(room)}px`;
  const width = list.getBoundingClientRect().width;
  const top = downward ? at.bottom + GAP : at.top - GAP - height;
  const inside = button.closest("dialog")?.getBoundingClientRect(), last = Math.min(inside?.right ?? Infinity, window.innerWidth) - EDGE;
  const left = Math.max(EDGE, at.left + width <= last ? at.left : Math.min(at.right, last) - width);
  list.style.transform = `translate(${String(Math.round(left))}px, ${String(Math.round(top))}px)`;
  list.style.visibility = "visible";
  list.scrollTop = scrolled;
}

const optionsIn = (list: HTMLElement | null): HTMLElement[] => [...(list?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];

export function Picker(props: PickerProps) {
  const { hook, data, children, listName, group = null, options, after = [], actions = false, open, start = "checked", onOpen, onPick, off = null, tip = null, shortcut, look, labelledBy, describedBy } = props;
  const button = useRef<HTMLButtonElement | null>(null);
  const list = useRef<HTMLDivElement | null>(null);
  const listId = `picker-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const latestOpen = useRef(onOpen);
  latestOpen.current = onOpen;
  // Whether the list was open, and whether a press outside closed it, which leaves the keyboard where the press put it.
  const wasOpen = useRef(false);
  const pressedOutside = useRef(false);

  // A list closed while it had the keyboard (the window's command, or whoever shows the picker) gives it back to the button, so it never
  // falls to the page (KEYS-RETURN-01); a press outside leaves it where that press put it.
  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      pressedOutside.current = false;
      return;
    }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    const lost = document.activeElement === null || document.activeElement === document.body;
    if (lost && !pressedOutside.current) button.current?.focus();
  }, [open]);

  // Placed as it opens, with the keyboard on its checked option, or its first, in view however far down the list it is.
  useLayoutEffect(() => {
    const element = list.current;
    if (!open || !element || !button.current) return;
    place(element, button.current);
    const items = optionsIn(element);
    const first = start === "checked" ? (items.find(item => item.getAttribute("aria-checked") === "true") ?? items[0]) : items[0];
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest" });
  }, [open, start]);
  // A list that grew or shrank under an option that opens more of it is placed again.
  const all = [options, ...after.map(more => more.options)].flat();
  useLayoutEffect(() => { if (open && list.current && button.current) place(list.current, button.current); }, [open, all.length]);

  // A press outside closes it, and the keyboard stays where that press put it. A press on its own button is the button's, which closes it.
  useEffect(() => {
    if (!open) return;
    return watchMenu(target => !!list.current?.contains(target) || !!button.current?.contains(target), () => {
      pressedOutside.current = true;
      latestOpen.current(false);
    }, button.current);
  }, [open]);

  const close = (): void => {
    onOpen(false);
    button.current?.focus();
  };
  const pick = (value: string): void => {
    const moved = onPick(value);
    onOpen(false);
    if (!moved) button.current?.focus();
  };

  const onListKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = optionsIn(list.current);
    const at = items.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === "ArrowDown") next = at < 0 ? 0 : (at + 1) % items.length;
    else if (event.key === "ArrowUp") next = at < 0 ? items.length - 1 : (at - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "Escape" || event.key === "Tab") {
      // Escape closes this layer and nothing under it; Tab closes it too, and the keyboard goes back to the button rather than on.
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const opens = event.key === "ArrowRight", option = all[at], fold = opens || option?.expanded !== undefined ? option : all.find(each => each.value === option?.under);
      if (fold?.expanded !== !opens) return;
      event.preventDefault();
      items[all.indexOf(fold)]?.focus();
      fold.onPress?.();
    }
    if (next === null) return;
    event.preventDefault();
    items[next]?.focus();
  };
  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    tip?.handlers.onKeyDown(event);
    if (event.defaultPrevented || off !== null || open) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      onOpen(true);
    }
  };

  const draw = (some: readonly PickerOption[]) => some.map(option => (
    <button
      key={option.value}
      type="button"
      role={actions || option.onPress ? "menuitem" : "menuitemradio"}
      aria-checked={actions || option.onPress ? undefined : option.checked}
      aria-expanded={option.expanded}
      aria-disabled={option.off || undefined}
      tabIndex={-1}
      className={option.under === undefined ? styles.option : `${styles.option} ${styles.under}`}
      data-tb={option.hook}
      {...option.data}
      onClick={pressOnce(event => {
        if (option.off && !option.onPress) return;
        if (!option.onPress) return pick(option.value);
        // What it stood under keeps the keyboard when a press takes the option itself away.
        if (option.expanded === undefined) optionsIn(list.current)[all.findIndex(each => each.value === option.under)]?.focus();
        else event.currentTarget.focus();
        option.onPress();
      })}
    >
      {option.expanded !== undefined ? option.expanded ? <CaretDownIcon className={styles.fold} aria-hidden="true" focusable="false" /> : <CaretRightIcon className={styles.fold} aria-hidden="true" focusable="false" />
        : !actions && <CheckIcon className={styles.check} aria-hidden="true" focusable="false" />}
      <span className={styles.words}>{option.children}</span>
    </button>
  ));
  return (
    <>
      <button
        ref={button}
        type="button"
        className={look ? `${styles.button} ${look}` : styles.button}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        data-tb={hook}
        {...data}
        data-tb-shortcut={shortcut}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-disabled={off === null ? undefined : true}
        aria-description={off || undefined}
        onClick={pressOnce(() => {
          if (off === null) onOpen(!open);
        })}
        onPointerEnter={tip?.handlers.onPointerEnter}
        onPointerLeave={tip?.handlers.onPointerLeave}
        onFocus={tip?.handlers.onFocus}
        onBlur={tip?.handlers.onBlur}
        onKeyDown={onButtonKey}
      >
        {children}
      </button>
      {tip?.tip}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div ref={list} id={listId} className={styles.list} role="menu" aria-label={listName} data-tb-layer="picker" onKeyDown={onListKey}>
            {group === null ? (
              draw(options)
            ) : (
              <div role="group" aria-label={group.name}>
                <div className={styles.heading} aria-hidden="true">
                  {group.heading}
                </div>
                {draw(options)}
              </div>
            )}
            {after.map((more, at) => (
              <div key={more.name ?? at} className={styles.after} role={more.name === undefined ? undefined : "group"} aria-label={more.name}>
                {more.heading !== undefined && <div className={styles.heading} aria-hidden="true">{more.heading}</div>}
                {draw(more.options)}
              </div>
            ))}
          </div>,
          // Under a window that is modal the rest of the page takes no press.
          button.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}
