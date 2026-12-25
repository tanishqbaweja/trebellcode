import { t, type StringId } from "../strings/strings";
import type { HarnessStatus } from "./status";

// A harness's state in words (HARNESS-STATE-01), the same wherever it is told: a word, and the sentence that says what it means. The server
// gives the state, why and the note, and the window has the words.

const WORDS: Readonly<Record<HarnessStatus["state"], StringId>> = {
  off: "harnesses.state.off",
  checking: "harnesses.state.checking",
  "not-installed": "harnesses.state.notInstalled",
  installing: "action.install.doing",
  "signed-out": "harnesses.state.signedOut",
  "signing-in": "action.signIn.doing",
  "no-key": "harnesses.state.noKey",
  "key-refused": "harnesses.state.keyRefused",
  "wrong-version": "harnesses.state.wrongVersion",
  starting: "harnesses.state.starting",
  "no-models": "harnesses.state.noModels",
  "not-answering": "harnesses.state.notAnswering",
  ready: "harnesses.state.ready",
};
const ABOUT: Readonly<Partial<Record<HarnessStatus["state"], StringId>>> = {
  off: "harnesses.about.off",
  "not-installed": "harnesses.about.notInstalled",
  "signed-out": "harnesses.about.signedOut",
  "no-key": "harnesses.about.noKey",
  "key-refused": "harnesses.about.keyRefused",
  starting: "harnesses.about.starting",
  "no-models": "harnesses.about.noModels",
};
const WHY: Readonly<Record<NonNullable<HarnessStatus["why"]>, StringId>> = {
  unfinished: "harnesses.why.unfinished",
  companion: "harnesses.why.companion",
  "no-provider": "harnesses.why.noProvider",
  "timed-out": "harnesses.why.timedOut",
  ended: "harnesses.why.ended",
  "cannot-start": "harnesses.why.cannotStart",
  "account-unread": "harnesses.why.accountUnread",
  "models-unread": "harnesses.why.modelsUnread",
  "server-password": "harnesses.why.serverPassword",
  "server-closed": "harnesses.why.serverClosed",
  "server-away": "harnesses.why.serverAway",
  "no-ipv6": "harnesses.why.noIpv6",
  "no-folder": "harnesses.why.noFolder",
  "too-old": "harnesses.version.old",
  "too-new": "harnesses.version.new",
  fault: "harnesses.version.fault",
};
const NOTES: Readonly<Partial<Record<NonNullable<HarnessStatus["note"]>, StringId>>> = {
  "own-endpoint": "harnesses.note.ownEndpoint",
  "own-provider": "harnesses.note.ownProvider",
  "sign-in-unchecked": "harnesses.note.signInUnchecked",
};

/** The number in what a program says its version is: "2.1.330 (Claude Code)" is 2.1.330. */
export const versionNumber = (version: string | null | undefined): string | null => /\d+(?:\.\d+)+(?:-[\w.]+)?/.exec(version ?? "")?.[0] ?? null;

const WORK: Readonly<Record<NonNullable<HarnessStatus["work"]>, StringId>> = { install: "action.install.doing", update: "action.update.doing", remove: "action.remove.doing" };
/** What goes on with its program, for the row's button too. */
export const workWord = (work: HarnessStatus["work"] = "install"): StringId => WORK[work];
export const stateWord = ({ state, work }: Pick<HarnessStatus, "state" | "work">): string => t(state === "installing" ? workWord(work) : WORDS[state]);

/** What a state means: the sentence, and under it what the program, its provider or the server said, which is no word of the window's own. */
export function stateAbout(status: HarnessStatus, harness: string, provider: string | null): { readonly words: string | null; readonly said: string | null } {
  const { state, why, note, seconds, said = null, detail = null } = status;
  const version = versionNumber(status.version);
  const id = why !== null ? WHY[why] : state === "ready" ? note !== null ? NOTES[note] : undefined : ABOUT[state];
  // The server's sentence stands in for one this window has no words for. While its program is changed or it signs in it is of the time before.
  if (id === undefined || (why === "timed-out" && seconds === undefined) || (state === "wrong-version" && version === null)) return { words: null, said: ["checking", "installing", "signing-in"].includes(state) || (state === "ready" && note === null) ? null : detail };
  return { words: t(id, { harness, provider: provider ?? harness, count: seconds ?? 0, version: version ?? "" }), said };
}
