import { cycleAppearance } from "../appearance/appearance";
import { knownProjects } from "../app/projects";
import { togglePalette } from "../palette/Palette";
import { toggleModelPicker } from "../composer/model-picker-command";
import { currentRoute } from "../router/router";
import { desktopWindow } from "../shell/desktop";
import { maximizePanel, togglePanel } from "../shell/panel";
import { openSettings } from "../settings/open";
import { feedback, undoLast } from "../sidebar/actions";
import { turnRunsIn } from "../sidebar/app-source";
import { sidebarState, toggleSidebar } from "../sidebar/layout";
import { listEntries, sidebarSections } from "../sidebar/sections";
import type { SidebarSource } from "../sidebar/source";
import { appTimeline } from "../socket/connection";
import { canStopShownThread, hasShownQueue, sendOldestNow, stopShownThread } from "../composer/turn-commands";
import { startCommands } from "./commands";
import { dismissMenus, inField, modalOpen, startFocus } from "./focus";

/** The header's route, not the last resume to answer, owns the keyboard and palette commands. */
function currentThread(source: SidebarSource) {
  const route = currentRoute();
  return route.name === "thread" ? source.store.getState().feed.records[route.threadId] : undefined;
}

const searchField = () => document.querySelector<HTMLInputElement>('[data-tb="sidebar.search"]');
function searchThreads(source: SidebarSource): void {
  const { layout, setPanel } = source.store.getState();
  if (sidebarState(window.innerWidth, layout.sidebar) === "hidden") toggleSidebar(source.store, window.innerWidth);
  if (searchField()?.closest("[inert]")) setPanel("closed");
  const focus = (): void => {
    const field = searchField();
    field?.focus();
    field?.select();
  };
  if (searchField()?.closest("[hidden], [inert]")) requestAnimationFrame(focus);
  else focus();
}

/** Resolve the target at the time of each press. Both entry points run these same actions, including Stop. */
export function windowCommands(source: SidebarSource) {
  const current = () => currentThread(source);
  const move = (action: "pin" | "settle"): void => {
    const record = current();
    if (!record || !source.offers(action, record)) return;
    if (action === "pin") source.act(record.section.kind === "pinned" ? "unpin" : "pin", record);
    else source.act(record.section.kind === "settled" ? "unsettle" : "settle", record);
  };
  const step = (by: number): void => {
    const record = current();
    if (!record) return;
    const { threads, feed, layout } = source.store.getState();
    const search = { query: searchField()?.value ?? "", records: feed.records, projects: knownProjects() };
    const rows = listEntries(sidebarSections(threads.order, feed.records), layout.sidebar.folded, search).filter(entry => entry.kind === "row");
    const index = rows.findIndex(row => row.threadId === record.id);
    const next = rows[index + by];
    if (index !== -1 && next) source.openThread(next.threadId);
  };
  return {
    commandPalette: togglePalette, projectSearch: () => searchThreads(source),
    newChat: () => source.newThread(), modelPicker: toggleModelPicker,
    sidebarToggle: () => {
      // A row menu lives outside the sidebar, but hiding it still hands focus to the header through the Hide button.
      const active = document.activeElement;
      const fromSidebar = active?.closest('[data-tb="layout.sidebar"], [data-tb="sidebar.menu"]');
      const toggle = fromSidebar ? document.querySelector<HTMLButtonElement>('[data-tb="sidebar.hide"]')
        : active?.closest<HTMLButtonElement>('[data-tb="header.sidebarToggle"]');
      if (fromSidebar) dismissMenus();
      if (toggle) toggle.click();
      else toggleSidebar(source.store, window.innerWidth);
    },
    rightPanelToggle: () => {
      if (source.store.getState().layout.panel === "closed") dismissMenus();
      togglePanel();
    },
    rightPanelMaximize: maximizePanel,
    rightPanelClose: () => { if (desktopWindow() && source.store.getState().layout.panel !== "closed") togglePanel(); },
    threadSettle: () => move("settle"), threadPin: () => move("pin"), threadPrevious: () => step(-1), threadNext: () => step(1),
    threadStop: () => {
      if (canStopShownThread()) return stopShownThread();
      const record = current();
      if (record) appTimeline()?.interruptOpening(record.id);
    },
    steerQueued: sendOldestNow,
    settings: () => openSettings(), undoThreadAction: undoLast, cycleAppearance,
  };
}

export function startWindowKeys(source: SidebarSource): () => void {
  const stopCommands = startCommands(windowCommands(source), window, skipInField => {
    // A custom plain shortcut outside a field must not make every typed letter scan the page for layers and pickers.
    const textInputFocus = inField();
    if (skipInField && textInputFocus) return null;
    const record = currentThread(source);
    const state = source.store.getState();
    return {
      threadOpen: !!record || canStopShownThread(), running: canStopShownThread() || turnRunsIn(state, record?.id ?? null), queueHeld: hasShownQueue(), projectOpen: !!record?.project,
      modalOpen: modalOpen(), paletteOpen: !!document.querySelector('[data-tb-layer="palette"]'), textInputFocus, chatFocus: !!document.activeElement?.closest('[data-tb-area="composer"]'),
      rightPanelOpen: state.layout.panel !== "closed", sidebarOpen: sidebarState(window.innerWidth, state.layout.sidebar) !== "hidden",
      undoAvailable: !!feedback.getState().undo, desktop: !!desktopWindow(), modelPickerOpen: !!document.querySelector('[data-tb="composer.model"][aria-expanded="true"]'),
    };
  });
  const stopFocus = startFocus();
  return () => { stopCommands(); stopFocus(); };
}
