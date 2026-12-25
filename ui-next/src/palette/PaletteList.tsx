import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { backToClassic } from "../app/desktop-ui";
import { useModelPickerReady } from "../composer/model-picker-command";
import { useFolderPickerReady } from "../app/new-draft";
import { adoptProjects, fetchProjects, useProjects, type ProjectList } from "../app/projects";
import { useCommandKey, type CommandId } from "../keys/commands";
import { windowCommands } from "../keys/window-keys";
import { pressOnce } from "../press/press-once";
import { nextUiOf, settingsValues, useSettings } from "../settings/values";
import { titleOf } from "../sidebar/actions";
import { appSidebarSource, showMain, turnRunsIn } from "../sidebar/app-source";
import { useSidebarShown } from "../sidebar/layout";
import { ageOf } from "../sidebar/rows";
import { containsWords, listEntries, projectName, sidebarSections, wordsOf } from "../sidebar/sections";
import { TipKey } from "../sidebar/Tooltip";
import { selectFeedRecords, selectPanel, selectThreadOrder, useTrebell } from "../store/store";
import { t, type StringId } from "../strings/strings";
import { openUsage } from "../usage/open";
import styles from "./PaletteList.module.css";

interface Props {
  readonly read: Promise<ProjectList>;
  readonly query: string;
  readonly index: number;
  readonly pending: boolean;
  readonly run: (action: () => void) => void;
  readonly onCount: (count: number) => void;
  readonly cancelEnter: () => void;
  readonly focus: () => void;
}

interface Entry {
  readonly command?: string;
  readonly shortcut?: CommandId;
  readonly threadId?: string;
  readonly projectId?: string;
  readonly project?: string;
  readonly age?: string;
  readonly label: string;
  readonly action: () => void;
}

function Shortcut({ command }: { readonly command: CommandId }) {
  const key = useCommandKey(command);
  return key && <TipKey>{key}</TipKey>;
}

/** Only offer live commands. A project from this read can be newer than Home's cache. */
function useEntries(query: string, list: ProjectList) {
  const source = appSidebarSource();
  const actions = useMemo(() => windowCommands(source), [source]);
  const current = source.useCurrentThread();
  const records = useTrebell(selectFeedRecords);
  const order = useTrebell(selectThreadOrder);
  const row = current ? records[current] : undefined;
  const running = useTrebell(state => turnRunsIn(state, current));
  const sidebar = useSidebarShown(source.store);
  const panel = useTrebell(selectPanel);
  const covered = useSettings(settings => nextUiOf(settings)["coverPrivate"] === true);
  const modelsReady = useModelPickerReady();
  const pickerReady = useFolderPickerReady();
  const cached = useProjects();
  const projects = list.state === "ready" ? list.projects : cached.state === "ready" ? cached.projects : [];
  const now = useSyncExternalStore(source.clock.subscribe, () => source.clock.now());
  const words = wordsOf(query);
  const commands: Entry[] = [];
  const offer = (command: string, name: StringId, action: () => void, shortcut?: CommandId): void => {
    const label = t(name);
    if (containsWords(label, words)) commands.push({ command, label, action, shortcut });
  };
  const key = (id: keyof typeof actions, label: StringId): void => offer(id, label, actions[id], id);
  key("newChat", "palette.cmd.newThread");
  offer("newGeneral", "palette.cmd.newGeneral", () => source.newThread(null));
  if (current || pickerReady) offer("openFolder", "palette.cmd.openFolder", () => source.newThread("openFolder"));
  if (row && source.offers("pin", row)) {
    if (running && row.run !== "stopping") key("threadStop", "palette.cmd.stop");
    key("threadPin", row.section.kind === "pinned" ? "palette.cmd.unpin" : "palette.cmd.pin");
    key("threadSettle", row.section.kind === "settled" ? "palette.cmd.unsettle" : "palette.cmd.settle");
    offer("rename", "palette.cmd.rename", () => {
      const title = document.querySelector<HTMLButtonElement>('[data-tb="header.title"]');
      showMain(source.store, () => title?.click());
    });
  }
  if (row) offer("copyId", "palette.cmd.copyId", () => source.act("copyId", row));
  key("sidebarToggle", sidebar.state === "hidden" ? "palette.cmd.showSidebar" : "palette.cmd.hideSidebar");
  key("rightPanelToggle", panel === "closed" ? "palette.cmd.showPanel" : "palette.cmd.hidePanel");
  key("cycleAppearance", document.documentElement.dataset.theme === "dark" ? "palette.cmd.light" : "palette.cmd.dark");
  offer("coverPrivate", covered ? "palette.cmd.showPrivate" : "palette.cmd.coverPrivate", () => settingsValues.save("general.private", { nextUi: { coverPrivate: covered ? null : true } }, "settings.general.private"));
  key("projectSearch", "palette.cmd.searchThreads");
  if (modelsReady) key("modelPicker", "palette.cmd.model");
  key("settings", "palette.cmd.settings");
  offer("usage", "palette.cmd.usage", () => openUsage());
  offer("backToClassic", "palette.cmd.backToClassic", backToClassic);

  // The feed is newest first. A narrowed list follows the sidebar's section order, including matches in folded sections.
  const ids = words.length
    ? listEntries(sidebarSections(order, records), {}, { query, records, projects }).filter(entry => entry.kind === "row").slice(0, 50).map(entry => entry.threadId)
    : order.filter(id => records[id] && !records[id].archived).slice(0, 8);
  const threads: Entry[] = ids.map(threadId => {
    const record = records[threadId]!;
    const age = ageOf(record.activityAtMs, now);
    return { threadId, label: titleOf(record), project: projectName(record, projects), age: "data" in age ? age.data : t(age.id, age.values),
      action: () => source.openThread(threadId) };
  });
  const drafts: Entry[] = list.state === "ready" ? list.projects
    .filter(project => containsWords(`${project.name} ${project.path}`, words))
    .map(project => ({ projectId: project.id, label: t("palette.project", { project: project.name }), action: () => {
      adoptProjects(list.projects);
      source.newThread({ path: project.path, environmentId: project.environmentId });
    } })) : [];
  return { commands, threads, projects: drafts };
}

const names = { commands: "palette.group.commands", threads: "palette.group.threads", projects: "palette.group.projects" } as const;
const loading: ProjectList = { state: "loading", reason: "" };
export default function PaletteList({ read, query, index, pending, onCount, run, cancelEnter, focus }: Props) {
  const [request, setRequest] = useState(read);
  const [projects, setProjects] = useState<ProjectList>(loading);
  useEffect(() => {
    let live = true;
    void request.then(answer => { if (live) setProjects(answer); });
    return () => { live = false; };
  }, [request]);
  const groups = useEntries(query, projects);
  const entries = [...groups.commands, ...groups.threads, ...groups.projects];
  const active = entries[Math.min(index, entries.length - 1)];
  const list = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    onCount(entries.length);
    if (pending) {
      if (active) run(active.action);
      else if (projects.state !== "loading") cancelEnter();
    }
  }, [entries.length, pending, active, projects.state, onCount, run, cancelEnter]);
  useLayoutEffect(() => {
    const view = list.current, row = selected.current;
    if (!view || !row) return;
    if (!index) view.scrollTop = 0;
    else if (row.offsetTop < view.scrollTop) view.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > view.scrollTop + view.clientHeight) view.scrollTop = row.offsetTop + row.offsetHeight - view.clientHeight;
  }, [index, query, entries.length]);

  const retry = (): void => {
    focus();
    setProjects(loading);
    setRequest(fetchProjects());
  };
  return (
    <div ref={list} id="tb-palette-list" role="listbox" aria-label={t("palette.name")} className={styles.list}>
      {(["commands", "threads", "projects"] as const).map(name => {
        const items = groups[name];
        const status = name === "projects" && projects.state !== "ready";
        if (!items.length && !status) return null;
        const offset = name === "commands" ? 0 : groups.commands.length + (name === "projects" ? groups.threads.length : 0);
        return (
          <div key={name} role="group" aria-labelledby={`tb-group-${name}`} data-tb="palette.group" data-tb-group={name}>
            <h2 id={`tb-group-${name}`}>{t(names[name])}</h2>
            {status && (projects.state === "loading" ? <p role="status">{t("projects.loading")}</p> : (
              <p role="alert" data-tb="palette.projectsFailed">
                {t("projects.failed")} <span data-tb-data="">{projects.reason}</span>{" "}
                <button type="button" className={styles.retry} data-tb="palette.retry" onClick={pressOnce(retry)}>{t("action.retry")}</button>
              </p>
            ))}
            {items.map((entry, i) => (
              <button key={entry.command ?? entry.threadId ?? entry.projectId} ref={entry === active ? selected : null} type="button"
                role="option" tabIndex={-1} aria-selected={entry === active} id={`tb-option-${offset + i}`} className={styles.item}
                data-tb="palette.item" data-tb-command={entry.command} data-tb-shortcut={entry.shortcut}
                data-tb-thread-id={entry.threadId} data-tb-project={entry.projectId} data-tb-action={entry.command === "backToClassic" ? entry.command : undefined}
                onMouseDown={event => event.preventDefault()} onClick={pressOnce(() => run(entry.action))}>
                <span data-tb-data={entry.threadId ? "" : undefined}>{entry.label}</span>
                {entry.shortcut && <Shortcut command={entry.shortcut} />}
                {entry.threadId && <><span className={styles.project} data-tb-data="">{entry.project}</span><span data-tb-data="">{entry.age}</span></>}
              </button>
            ))}
          </div>
        );
      })}
      {!entries.length && projects.state === "ready" && <p role="status" data-tb="palette.none">{t("palette.none")}</p>}
    </div>
  );
}
