import { harnessTakesApiKey } from "../../../../src/harness-auth.mjs";
import { HARNESS_SENDERS } from "../../../../src/relay-thread-view.mjs";
import { harnessName, harnessWords } from "../../sidebar/rows";
import type { StringId } from "../../strings/strings";
import type { Setting, ValueSetting } from "../table";
import type { Settings } from "../values";

// Harnesses: which of them the person uses (HARNESS-USE-01) and how long a check of one may take (HARNESS-TIME-01). Each harness is found by
// its name as its row, and in that row stand its own settings, each found once for every harness that has it.

/** Every harness but Trebell Native, which is part of the app and always there. */
const OTHERS: readonly string[] = HARNESS_SENDERS.filter(harness => harness !== "native");
const KEYS = ["harnessesOff"] as const;
const offOf = (settings: Settings): readonly string[] => (Array.isArray(settings["harnessesOff"]) ? settings["harnessesOff"].map(String) : []);
const nameId = (harness: string): StringId => {
  const name = harnessName(harness);
  return "id" in name ? name.id : "sidebar.harness.agent";
};
/** The list with one harness switched on or off in it. */
const withSwitch = (off: readonly string[], harness: string, on: boolean): readonly string[] => OTHERS.filter(each => (each === harness ? !on : off.includes(each)));

const useOf = (harness: string): ValueSetting => ({
  id: `harnesses.${harness}.use`, name: "harnesses.use", named: { harness: harnessWords(harness) }, about: "harnesses.use.about", of: harness, place: "first", came: true, control: { kind: "switch" }, project: KEYS,
  read: settings => !offOf(settings).includes(harness),
  change: value => settings => ({ harnessesOff: withSwitch(offOf(settings), harness, value === true) }),
  follow: (own, general) => {
    const list = withSwitch(offOf({ ...general, ...own }), harness, !offOf(general).includes(harness));
    // A list that has come to be the general one is no list of the place's own.
    return { harnessesOff: OTHERS.every(each => list.includes(each) === offOf(general).includes(each)) ? undefined : list };
  },
  words: "enable disable hide turn off switch off",
});

/** The harnesses that can run on an API key in place of their own sign-in (HARNESS-KEY-01). */
export const ON_A_KEY: readonly string[] = OTHERS.filter(harness => harnessTakesApiKey(harness));
export const runsOnId = (harness: string): string => `harnesses.${harness}.runsOn`;
const runsOnOf = (harness: string): Setting => ({
  id: runsOnId(harness), name: "harnesses.runsOn", about: "harnesses.runsOn.about", takes: "settings.takes.message", of: harness, place: "first", control: { kind: "own" }, more: () => harnessWords(harness),
  words: "API key plan billing how it pays subscription",
});

/** Whether Trebell Code looks for new versions of the harnesses at all (SETTINGS-BACKGROUND-01). */
const looksForVersions = (settings: Settings): boolean => (settings["backgroundChecks"] as { readonly harnessVersions?: unknown } | undefined)?.harnessVersions !== false;

export const HARNESSES: readonly Setting[] = [
  {
    id: "harnesses.keepUpdated", name: "harnesses.keepUpdated", about: "harnesses.keepUpdated.about", place: "first", came: false, control: { kind: "switch" },
    read: settings => settings["harnessAutoUpdate"] === true && looksForVersions(settings), change: value => ({ harnessAutoUpdate: value === true }),
    off: settings => (looksForVersions(settings) ? null : { id: "harnesses.keepUpdated.off", go: "general.versions" }),
    words: "automatic updates upgrade newest version by itself",
  },
  ...HARNESS_SENDERS.flatMap((harness): readonly Setting[] => {
    const row: Setting = { id: `harnesses.${harness}`, name: nameId(harness), of: harness, place: "first", control: { kind: "own" }, words: "install update version state sign in sign out log in login log out logout account password switch account" };
    return harness === "native" ? [{ ...row, words: "provider key state" }] : [row, useOf(harness), ...(ON_A_KEY.includes(harness) ? [runsOnOf(harness)] : [])];
  }),
  {
    id: "harnesses.checkTime", name: "harnesses.checkTime", about: "harnesses.checkTime.about", place: "more", came: "1",
    control: { kind: "choice", options: [{ value: "1", name: "harnesses.checkTime.normal" }, { value: "2", name: "harnesses.checkTime.twice" }, { value: "4", name: "harnesses.checkTime.four" }] },
    read: settings => ([2, 4].includes(settings["harnessCheckTime"] as number) ? String(settings["harnessCheckTime"]) : "1"), change: value => ({ harnessCheckTime: Number(value) }),
    words: "timeout slow computer not answering wait",
  },
];

/** The same switches as one setting, for a project or a system: its own list is its whole list. */
export const HARNESSES_OF_A_PROJECT: ValueSetting = {
  id: "harness.use", name: "settings.section.harnesses", about: "harnesses.use.here", place: "first", project: KEYS, came: Object.fromEntries(OTHERS.map(harness => [harness, true])),
  control: { kind: "switches", switches: OTHERS.map(harness => ({ value: harness, name: "harnesses.use", named: { harness: harnessWords(harness) } })) },
  read: settings => Object.fromEntries(OTHERS.map(harness => [harness, !offOf(settings).includes(harness)])),
  change: value => ({ harnessesOff: OTHERS.filter(harness => (value as Readonly<Record<string, boolean>>)[harness] !== true) }),
  words: "",
};
