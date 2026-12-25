import type { HarnessStatus } from "../../harness/status";
import { stateWord, versionNumber, workWord } from "../../harness/words";
import { harnessWords } from "../../sidebar/rows";
import { t } from "../../strings/strings";
import type { Words } from "../table";
import type { HarnessDefinition } from "./list";

// What a harness's row says in one line (HARNESS-LIST-01): its mark, its state, its version, what it runs on, and the one thing to do next.

export type Mark = "done" | "working" | "empty" | "failed" | "needs";
export interface Action {
  /** page: its maker's page, which says how to install it. version: another version in the place of one that does not work here. */
  readonly does: "provider" | "install" | "page" | "update" | "version" | "remove" | "signIn" | "addKey" | "replaceKey" | "refresh";
  readonly words: Words;
  /** It is under way: the button says so and takes no press. */
  readonly busy?: true;
}
export interface RowShown {
  readonly mark: Mark;
  readonly words: string;
  readonly version: string | null;
  /** A newer version, where the row's action does not put it in place and it is not on its way. */
  readonly newer: string | null;
  readonly runsOn: RunsOn | null;
  readonly action: Action | null;
}
/** What it runs on: words of the window's, or a name the harness gave. */
export type RunsOn = { readonly words: string } | { readonly name: string };

const MARKS: Readonly<Record<HarnessStatus["state"], Mark>> = {
  ready: "done", checking: "working", starting: "working", installing: "working", "signing-in": "working", off: "empty", "not-installed": "empty",
  "not-answering": "failed", "key-refused": "failed", "wrong-version": "failed", "signed-out": "needs", "no-key": "needs", "no-models": "needs",
};
const REFRESH: Action = { does: "refresh", words: { id: "action.refresh" } };
const ACTIONS: Readonly<Partial<Record<HarnessStatus["state"], Action>>> = {
  "not-installed": { does: "install", words: { id: "action.install" } },
  "signed-out": { does: "signIn", words: { id: "action.signIn" } },
  "no-key": { does: "addKey", words: { id: "harnesses.addKey" } },
  "key-refused": { does: "replaceKey", words: { id: "harnesses.replaceKey" } },
  "wrong-version": REFRESH, starting: REFRESH, "no-models": REFRESH, "not-answering": REFRESH,
};

function runsOnOf({ state, note, account, authenticated }: HarnessStatus): RunsOn | null {
  if (note === "own-endpoint") return { words: t("harnesses.account.endpoint") };
  const label = account?.label, providers = Number(account?.connectedProviders);
  // A mail address is no name of what it runs on.
  if (typeof label === "string" && label !== "" && !label.includes("@")) return { name: label };
  if (providers > 0) return { words: t("harnesses.account.providers", { count: providers }) };
  return state === "ready" && authenticated === true ? { words: t("harnesses.account.signedIn") } : null;
}

/** The one thing that helps, by the state alone. */
function helps({ kind, state, work, install, update }: HarnessStatus, installWith: HarnessDefinition["installWith"]): Action | null {
  if (state === "installing") return { does: work ?? "install", words: { id: workWord(work) }, busy: true };
  if (state === "not-installed" && installWith === "page") return { does: "page", words: { id: "harnesses.install.page", values: { harness: harnessWords(kind) } } };
  if (state === "wrong-version" && install && update?.canUpdate === true) return { does: "version", words: { id: "harnesses.version.install", values: { version: install } } };
  return ACTIONS[state] ?? null;
}

/** One profile's line, or that of a harness with one profile. */
export function rowOf(status: HarnessStatus, installWith?: HarnessDefinition["installWith"]): RowShown {
  const { state, version, update } = status;
  // What puts a version that does not work here right is the row's action, whether it is newer or not.
  const latest = update?.newer === true && state !== "wrong-version" ? (update.latest ?? null) : null;
  const updates = state === "ready" && latest !== null && update?.canUpdate === true;
  return {
    mark: MARKS[state],
    words: stateWord(status),
    version: versionNumber(version),
    newer: updates || state === "installing" ? null : latest,
    runsOn: runsOnOf(status),
    action: updates ? { does: "update", words: { id: "action.update" } } : helps(status, installWith),
  };
}

/** The status a harness's row is about: that of its own profile, which comes first, or a ready one's where it has several. */
export const speaksFor = (statuses: readonly HarnessStatus[]): HarnessStatus | null => statuses.find(({ state }) => state === "ready") ?? statuses[0] ?? null;

/** The line of a harness with several profiles: how many of those that are on are ready. What one of them needs stands in that profile. */
export function rowOfAll(statuses: readonly HarnessStatus[], installWith?: HarnessDefinition["installWith"]): RowShown {
  const row = rowOf(speaksFor(statuses)!, installWith);
  const on = statuses.filter(({ state }) => state !== "off");
  if (on.length < 2) return on[0] ? rowOf(on[0], installWith) : row;
  return {
    ...row,
    // What goes on with the program goes on for all of them.
    words: row.action?.busy ? row.words : t("harnesses.profilesReady", { ready: on.filter(({ state }) => state === "ready").length, all: on.length }),
    runsOn: null,
    action: ["install", "page", "update", "version", "remove"].includes(row.action?.does ?? "") ? row.action : null,
  };
}
