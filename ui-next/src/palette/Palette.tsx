import { Suspense, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { createStore, useStore } from "zustand";
import { lazyPart } from "../app/lazy-part";
import { fetchProjects, type ProjectList } from "../app/projects";
import { modalOpen, showModalAtCaret } from "../keys/focus";
import { ignorePressRest, pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import styles from "./Palette.module.css";

// The field belongs to the shell. Each open starts the project read alongside the lazy list, never on a keystroke or a render.
const PaletteList = lazyPart(() => import("./PaletteList"));
const palette = createStore<{ read: Promise<ProjectList> | null }>(() => ({ read: null }));
const close = (): void => palette.setState({ read: null });
export function togglePalette(): void {
  if (palette.getState().read) close();
  else if (!modalOpen()) palette.setState({ read: fetchProjects() });
}

export function Palette() {
  const read = useStore(palette, state => state.read);
  return read && createPortal(<PaletteWindow read={read} />, document.body);
}

function PaletteWindow({ read }: { readonly read: Promise<ProjectList> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const dismiss = useRef<() => void>(null);
  useLayoutEffect(() => {
    dismiss.current = showModalAtCaret(dialog.current!);
    field.current?.focus({ preventScroll: true });
    return dismiss.current;
  }, []);

  // Native close gives focus back to the opener before a command takes it, including one opening a second dialog.
  const run = (action: () => void): void => {
    if (palette.getState().read !== read) return;
    dismiss.current?.();
    close();
    action();
  };
  const keys = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.nativeEvent.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
    const { key } = event;
    if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) {
        ignorePressRest(true);
        close();
      }
    } else if (key === "Tab") {
      event.preventDefault();
      const retry = event.currentTarget.querySelector<HTMLElement>('[data-tb="palette.retry"], [data-tb="part.reload"]');
      (retry && event.target === field.current ? retry : field.current)?.focus();
    } else if (event.target === field.current && !event.ctrlKey && !event.altKey && !event.metaKey) {
      if (key === "Enter") {
        event.preventDefault();
        if (event.repeat) return;
        ignorePressRest(true);
        setPending(true);
      } else if (["ArrowDown", "ArrowUp", "PageDown", "PageUp"].includes(key)) {
        event.preventDefault();
        const list = event.currentTarget.querySelector<HTMLElement>('[role="listbox"]');
        const row = list?.querySelector<HTMLElement>('[aria-selected="true"]');
        const step = key.startsWith("Page") && row && list ? Math.max(1, Math.floor(list.clientHeight / row.offsetHeight)) : 1;
        setIndex(at => Math.max(0, Math.min(count === null ? Infinity : count - 1, at + (key.endsWith("Down") ? step : -step))));
      }
    }
  };
  const selected = Math.min(index, (count ?? 0) - 1);
  return (
    <dialog ref={dialog} className={styles.palette} data-tb="palette" data-tb-state={count === null ? "loading" : "open"}
      data-tb-layer="palette" aria-label={t("palette.name")} onKeyDown={keys} onCancel={event => event.preventDefault()}
      onClick={event => { if (event.target === event.currentTarget) pressOnce(close)(event); }}>
      <div>
        <input ref={field} className={styles.field} data-tb="palette.field" role="combobox" autoComplete="off"
          placeholder={t("palette.field")} aria-label={t("palette.field")} aria-autocomplete="list" aria-expanded={count !== null}
          aria-controls={count === null ? undefined : "tb-palette-list"} aria-activedescendant={selected < 0 ? undefined : `tb-option-${selected}`}
          value={query} onChange={event => { setQuery(event.currentTarget.value); setIndex(0); setPending(false); }} />
        <Suspense fallback={<p className={styles.loading} role="status">{t("palette.loading")}</p>}>
          <PaletteList read={read} query={query} index={index} pending={pending} run={run} onCount={setCount}
            cancelEnter={() => setPending(false)} focus={() => field.current?.focus()} />
        </Suspense>
      </div>
    </dialog>
  );
}
