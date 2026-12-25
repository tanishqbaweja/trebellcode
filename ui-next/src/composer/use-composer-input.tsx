import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { ignorePressRest } from "../press/press-once";
import { t } from "../strings/strings";
import type { ComposerProps } from "./Composer";
import { ComposerMenu, itemKey, type MenuFailure, type MenuItem } from "./ComposerMenu";
import type { Draft } from "./drafts";
import { historyMove, messageHistory } from "./history";
import { enterAction } from "./keys";
import { insertMention, mentionAt, sameProject } from "./mentions";
import { commandAt, commandFailure, commandOptions, commandToken, harnessOptions, knownCommand, runCompact, type SlashCommand } from "./slash";
import { useFileSearch } from "./use-file-search";

/** The text box owns the caret and the keyboard even when its menu is open. Typing ordinary text needs only the draft's one update. */
export function useComposerInput(props: ComposerProps, draft: Draft, input: RefObject<HTMLTextAreaElement | null>, send: () => string, picker: { readonly open: boolean; readonly showModels: () => void }) {
  const { session, draftKey, threadId, store, commands = {}, relay, models, onCompact, onConfigure } = props;
  const { drafts, attacher } = session;
  const project = props.inProject && props.project?.path ? props.project : null;
  const id = useId();
  const composing = useRef(false);
  // Resume a kept draft at its end without taking focus from the page that opened it.
  const place = useRef<number | null>(draft.text ? draft.text.length : null);
  const [caret, setCaret] = useState(draft.text.length);
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [history, setHistory] = useState<{ index: number; entries: string[] } | null>(null);
  const index = history && history.entries[history.index] === draft.text ? history.index : -1;
  const dismissed = draft.menuDismissed;
  const visible = focused && !picker.open && !dismissed && index < 0;
  const command = !props.editing && !dismissed && index < 0 ? commandAt(draft.text) : null;
  const ours = command ? commandOptions(command.name, threadId !== null && !!onCompact, commands) : [];
  // Another harness's own commands are offered while the word is typed. Then the rest is its argument, and the whole goes as a message.
  const harness = relay && { plans: relay.plans, listed: models.commands ?? [] };
  const theirs = command ? harnessOptions(command.name, ours, harness) : [];
  const typed = theirs.some(entry => entry.name.toLowerCase() === command?.name);
  const options: readonly MenuItem[] = command && !/\s/u.test(draft.text) ? [...ours, ...theirs] : ours;
  const paths = draft.chips.map(chip => chip.path);
  const failed = draft.mentionFailure;
  for (const issue of failed?.all ?? []) paths.push(issue.pick.file.relativePath);
  for (const file of draft.files) if (file.pending && file.mention) paths.push(file.mention);
  const word = visible && project ? mentionAt(draft.text, caret, paths) : null;
  const search = useFileSearch(project, draft.text, word);
  const failure: MenuFailure | null = !word && failed && sameProject(project, failed.pick.project)
    ? { message: t("composer.mention.attachFailed", { path: failed.pick.file.relativePath }), reason: failed.reason, retry: () => void attacher.mention(draftKey, failed.pick) }
    : search.error !== null ? { message: t("composer.mention.failed"), reason: search.error, retry: search.retry } : null;
  // A mention gets the keys first. Once it is picked, a matching command still completes or runs with its arguments intact.
  const commandMenu = command && !word && !failure && !(typed && options.length === 0) && (options.length > 0 || !command.rest || caret <= command.name.length + 1);
  const open = visible && !!(commandMenu || word || failure);
  const items: readonly MenuItem[] = commandMenu ? options : search.files;
  const selected = Math.max(0, items.findIndex(item => itemKey(item) === highlight));
  const active = items[selected];

  useLayoutEffect(() => {
    // A reopening thread may not know its project yet. A new draft can change project even while a refused send comes back.
    if (threadId === null || project) attacher.changeProject(draftKey, project);
  }, [attacher, draftKey, threadId, project?.path, project?.environmentId, draft.files, draft.mentionFailure]);
  useLayoutEffect(() => {
    if (place.current === null) return;
    input.current?.setSelectionRange(place.current, place.current);
    place.current = null;
  });
  useEffect(() => {
    const area = input.current;
    // selectionchange also covers a mouse click, Home, End and a caret moved without an input event.
    const moved = () => {
      if (area && (area.value.includes("@") || area.value.startsWith("/"))) setCaret(area.selectionStart === area.selectionEnd ? area.selectionEnd : -1);
    };
    area?.addEventListener("selectionchange", moved);
    return () => area?.removeEventListener("selectionchange", moved);
  }, [input]);
  useEffect(() => {
    if (highlight !== null && (!open || (!search.loading && (!active || itemKey(active) !== highlight)))) setHighlight(null);
  }, [highlight, open, search.loading, active]);

  const edit = (text: string, at?: number) => {
    place.current = at ?? text.length;
    setCaret(place.current);
    setHistory(null);
    setHighlight(null);
    drafts.setText(draftKey, text, at);
  };
  // A native input event also covers pasting over a selected slash with another slash, which React skips for onChange.
  const change = (event: FormEvent<HTMLTextAreaElement>) => {
    const { value, selectionEnd } = event.currentTarget;
    if (history) setHistory(null);
    if (value.includes("@") || value.startsWith("/")) setCaret(selectionEnd);
    if (!focused) setFocused(true);
    drafts.setText(draftKey, value, selectionEnd);
  };
  const compact = (asCommand: boolean) => {
    if (threadId !== null && onCompact) runCompact(store, drafts, draftKey, threadId, onCompact, asCommand);
  };
  // The words stay until they have gone, and one press sends them once.
  const reporting = useRef(false);
  const report = (reason: string) => {
    const asked = draft.text;
    if (reporting.current || !commands.feedback) return;
    reporting.current = true;
    commands.feedback(reason).then(() => {
      if (drafts.get(draftKey).text === asked) drafts.setText(draftKey, "");
      drafts.update(draftKey, held => ({ ...held, note: { kind: "command", lines: [{ id: "composer.slash.feedbackSent" }] } }));
    }, (error: unknown) => commandFailure(drafts, draftKey, "feedback", error instanceof Error ? error.message : String(error))).finally(() => { reporting.current = false; });
  };
  const execute = (name: SlashCommand) => {
    if (name === "compact") return compact(true);
    const tail = command?.rest;
    if (name === "feedback") return report(tail ?? "");
    if (name === "plan" && relay?.plans) {
      session.picks.pickMode(draftKey, "plan");
      return edit(tail ?? "");
    }
    if (name === "plan") return edit(t("composer.plan.prompt") + (tail ? ` ${tail}` : ""));
    edit("");
    // Trebell Native's models come from its provider, set up in Settings. A harness with no model listed has no list to open.
    if (name === "model" && relay && models.state.state === "ready") picker.showModels();
    else if (name === "model") onConfigure();
    else if (name === "new") commands.newChat?.();
    else if (name === "usage") commands.usage?.();
    else commands.commandPalette?.();
  };
  const pick = (item: MenuItem, tab = false) => {
    if (typeof item === "string") {
      if (command?.name === item && !tab) execute(item);
      else edit(commandToken(item) + (command?.rest ? ` ${command.rest}` : ""));
    } else if (!("path" in item)) {
      // Typed out in full it goes as it stands. Completed, it waits for its argument or another Enter.
      if (command?.name === item.name.toLowerCase() && !tab) pressSend(true);
      else edit(`/${item.name} `);
    } else if (project && word) {
      const next = insertMention(draft.text, word, item, search.files);
      edit(next.text, next.caret);
      void attacher.mention(draftKey, { file: item, start: word.start, project });
    }
  };
  const recall = (key: string, area: HTMLTextAreaElement): boolean => {
    if (threadId === null || area.selectionStart !== area.selectionEnd) return false;
    const next = historyMove(key, draft.text, area.selectionEnd, index, draft.files.length + draft.chips.length > 0);
    if (next === null) return false;
    const entries = index < 0 || !history ? messageHistory(store.getState(), threadId) : history.entries;
    if (next >= entries.length) return false;
    const text = entries[next] ?? "";
    setHistory(next < 0 ? null : { entries, index: next });
    drafts.setText(draftKey, text);
    place.current = text.length;
    setCaret(text.length);
    return true;
  };
  const pressSend = (keyboard = false) => {
    if (composing.current) return;
    const full = ours.find(item => item === command?.name);
    if (full) execute(full);
    else if (command && !typed && knownCommand(command.name)) commandFailure(drafts, draftKey, command.name);
    else {
      const result = send();
      // A model picker may take focus now or once the file is in. Neither should see repeats of the Enter that asked for it.
      if (keyboard && (result === "asked" || result === "waiting")) ignorePressRest(true);
      // A press on Send leaves the keyboard on the button, which is Stop from here on. What the person types next is the next message.
      if (!keyboard && result === "sent") input.current?.focus();
    }
  };
  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { key, shiftKey, altKey, ctrlKey, metaKey, repeat, keyCode } = event;
    const isComposing = composing.current || event.nativeEvent.isComposing;
    if (isComposing || keyCode === 229 || event.defaultPrevented) return;
    const enter = enterAction({ key, shiftKey, altKey, ctrlKey, metaKey, repeat, isComposing, keyCode });
    const plain = !shiftKey && !altKey && !ctrlKey && !metaKey;
    if (enter === "repeat") {
      event.preventDefault();
      return;
    }
    if (open && key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      drafts.dismissMenu(draftKey);
      return;
    }
    if (plain && key === "Escape" && props.editing) {
      event.preventDefault();
      if (!props.editing.busy) props.editing.cancel();
      return;
    }
    if (plain && (key === "ArrowDown" || key === "ArrowUp")) {
      if (open && items.length) {
        event.preventDefault();
        const next = (selected + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        setHighlight(itemKey(items[next]!));
      } else if (!open && recall(key, event.currentTarget)) event.preventDefault();
      return;
    }
    const tab = plain && key === "Tab";
    if (open && (tab || enter === "send") && (active || failure)) {
      event.preventDefault();
      if (repeat) return;
      if (!tab) ignorePressRest(true);
      if (failure) failure.retry();
      else if (active) pick(active, tab);
      return;
    }
    if (enter === "send") {
      event.preventDefault();
      pressSend(true);
    }
  };
  return {
    menu: open ? <ComposerMenu id={id} kind={commandMenu ? "command" : "mention"} items={items} selected={selected} loading={search.loading} failure={failure} harness={harness} onPick={pick} /> : null,
    input: {
      "data-tb-history": index,
      "aria-autocomplete": "list" as const,
      "aria-controls": open ? id : undefined,
      "aria-activedescendant": open && active ? `${id}-${selected}` : undefined,
      "aria-describedby": open && !active ? id : undefined,
      onFocus: () => setFocused(true),
      onBlur: () => { composing.current = false; setFocused(false); },
      onCompositionStart: () => { composing.current = true; },
      onCompositionEnd: () => { composing.current = false; },
      onInput: change,
      onKeyDown: keyDown,
    },
    pressSend,
    compact: () => compact(false),
  };
}
