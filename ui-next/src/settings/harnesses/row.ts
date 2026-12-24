import type { HarnessStatus } from "../../harness/status";
import { stateWord } from "../../harness/words";
import { t, type StringId } from "../../strings/strings";

// What a harness's row says in one line (HARNESS-LIST-01): its mark, its state, its version, what it runs on, and the one thing to do next.

export type Mark = "done" | "working" | "empty" | "failed" | "needs";
export interface Action {
  readonly does: "provider" | "install" | "update" | "signIn" | "addKey" | "replaceKey" | "refresh";
  readonly words: StringId;
}
export interface RowShown {
  readonly mark: Mark;
  readonly words: string;
  readonly version: string | null;
  /** A newer version, where the row's action does not put it in place. */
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
const REFRESH: Action = { does: "refresh", words: "action.refresh" };
const ACTIONS: Readonly<Partial<Record<HarnessStatus["state"], Action>>> = {
  "not-installed": { does: "install", words: "action.install" },
  "signed-out": { does: "signIn", words: "action.signIn" },
  "no-key": { does: "addKey", words: "harnesses.addKey" },
  "key-refused": { does: "replaceKey", words: "harnesses.replaceKey" },
  "wrong-version": REFRESH, starting: REFRESH, "no-models": REFRESH, "not-answering": REFRESH,
};

/** The number in what a program says its version is: "2.1.330 (Claude Code)" is 2.1.330. */
export const versionNumber = (version: string | null | undefined): string | null => /\d+(?:\.\d+)+(?:-[\w.]+)?/.exec(version ?? "")?.[0] ?? null;

function runsOnOf({ state, note, account, authenticated }: HarnessStatus): RunsOn | null {
  if (note === "own-endpoint") return { words: t("harnesses.account.endpoint") };
  const label = account?.label, providers = Number(account?.connectedProviders);
  // A mail address is no name of what it runs on.
  if (typeof label === "string" && label !== "" && !label.includes("@")) return { name: label };
  if (providers > 0) return { words: t("harnesses.account.providers", { count: providers }) };
  return state === "ready" && authenticated === true ? { words: t("harnesses.account.signedIn") } : null;
}

/** One profile's line, or that of a harness with one profile. */
export function rowOf(status: HarnessStatus): RowShown {
  const { state, version, update } = status;
  const latest = update?.newer === true ? (update.latest ?? null) : null;
  const updates = state === "ready" && latest !== null && update?.canUpdate === true;
  return {
    mark: MARKS[state],
    words: stateWord(status),
    version: versionNumber(version),
    newer: updates ? null : latest,
    runsOn: runsOnOf(status),
    action: updates ? { does: "update", words: "action.update" } : (ACTIONS[state] ?? null),
  };
}

/** The status a harness's row is about: that of its own profile, which comes first, or a ready one's where it has several. */
export const speaksFor = (statuses: readonly HarnessStatus[]): HarnessStatus | null => statuses.find(({ state }) => state === "ready") ?? statuses[0] ?? null;

/** The line of a harness with several profiles: how many of those that are on are ready. What one of them needs stands in that profile. */
export function rowOfAll(statuses: readonly HarnessStatus[]): RowShown {
  const row = rowOf(speaksFor(statuses)!);
  const on = statuses.filter(({ state }) => state !== "off");
  if (on.length < 2) return on[0] ? rowOf(on[0]) : row;
  const does = row.action?.does;
  return {
    ...row,
    words: t("harnesses.profilesReady", { ready: on.filter(({ state }) => state === "ready").length, all: on.length }),
    runsOn: null,
    action: does === "install" || does === "update" ? row.action : null,
  };
}
