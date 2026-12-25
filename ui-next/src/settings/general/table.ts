import { BACKGROUND_CAME, patchedBackgroundChecks } from "../../../../src/background-checks.mjs";
import { isClock } from "../../format/times";
import { asksFirst, ASKS_AS_IT_CAME, openAtOf, visibilityOf } from "../next-ui";
import { sameValue } from "../same-value";
import type { Setting } from "../table";
import { nextUiOf, type Settings } from "../values";

// General: how threads behave (SETTINGS-GENERAL-01, SETTINGS-ASK-01, SETTINGS-TIME-01).
const FULL = 85;
const SHARES = [80, FULL, 90, 95];
/** What Trebell looks at by itself, as it is saved, with what came in the place of what is not (SETTINGS-BACKGROUND-01). */
const checksOf = (settings: Settings) => patchedBackgroundChecks(settings["backgroundChecks"] ?? {}, null) ?? BACKGROUND_CAME;
/** Only the desktop app hears that the computer went on battery or was locked. */
const inDesktop = (): boolean => "trebellDesktop" in globalThis;
const at = (percent: string) => ({ value: percent, name: "settings.general.compact.at", values: { percent: `${percent}%` } }) as const;

export const GENERAL: readonly Setting[] = [
  {
    id: "general.followUps", name: "settings.general.followUps", about: "settings.general.followUps.about", place: "first", came: "queue",
    control: { kind: "choice", options: [{ value: "queue", name: "settings.general.followUps.queue" }, { value: "steer", name: "settings.general.followUps.steer" }] },
    read: settings => (settings["followUpMode"] === "steer" ? "steer" : "queue"), change: value => ({ followUpMode: value }),
    words: "queue steer interrupt follow up",
  },
  {
    id: "general.steps", name: "conv.visibility.label", about: "settings.general.steps.about", place: "first", came: "all",
    control: { kind: "choice", options: [{ value: "all", name: "conv.visibility.all" }, { value: "hideFinished", name: "conv.visibility.hideFinished" }, { value: "repliesOnly", name: "conv.visibility.repliesOnly" }] },
    read: visibilityOf, change: value => ({ nextUi: { stepVisibility: value === "all" ? null : value } }),
    words: "tools details quiet verbose activity",
  },
  {
    id: "general.openAt", name: "settings.general.openAt", about: "settings.general.openAt.about", place: "first", came: "left",
    control: { kind: "choice", options: [{ value: "left", name: "settings.general.openAt.left" }, { value: "lastMessage", name: "settings.general.openAt.lastMessage" }] },
    read: openAtOf, change: value => ({ nextUi: { openAt: value === "left" ? null : value } }),
    words: "scroll position start end",
  },
  {
    id: "general.askFirst", name: "settings.general.askFirst", about: "settings.general.askFirst.about", place: "first", came: ASKS_AS_IT_CAME,
    control: { kind: "switches", switches: [
      { value: "unpin", name: "settings.general.askFirst.unpin" }, { value: "archive", name: "settings.general.askFirst.archive" },
      { value: "delete", name: "settings.general.askFirst.delete", note: "settings.general.askFirst.delete.note" },
    ] },
    read: asksFirst, change: value => ({ nextUi: { askFirst: sameValue(value, ASKS_AS_IT_CAME) ? null : value } }),
    words: "confirm warning delete archive unpin",
  },
  {
    id: "general.clock", name: "settings.general.clock", about: "settings.general.clock.about", place: "first", came: "computer",
    control: { kind: "choice", options: [{ value: "computer", name: "settings.general.clock.computer" }, ...["12", "24"].map(hours => ({ value: `${hours}h`, name: "settings.general.clock.hours", values: { hours } }) as const)] },
    read: settings => { const { clock } = nextUiOf(settings); return isClock(clock) ? clock : "computer"; }, change: value => ({ nextUi: { clock: value === "computer" ? null : value } }),
    words: "clock 12 hours 24 hours AM PM date region",
  },
  {
    id: "general.private", name: "settings.general.private", about: "settings.general.private.about", place: "first", came: false, control: { kind: "switch" },
    read: settings => nextUiOf(settings)["coverPrivate"] === true, change: value => ({ nextUi: { coverPrivate: value === true ? true : null } }),
    words: "privacy stream record share screen hide mail",
  },
  {
    id: "general.continue", name: "settings.general.continue", about: "settings.general.continue.about", place: "first", came: false, control: { kind: "switch" },
    read: settings => settings["continueThreadsAfterRestart"] === true, change: value => ({ continueThreadsAfterRestart: value }),
    words: "resume recover crash reboot",
  },
  {
    // One choice stands for the classic's switch and its share, and is saved as both.
    id: "general.compact", name: "settings.general.compact", about: "settings.general.compact.about", place: "more", came: String(FULL), takes: "settings.takes.message",
    control: { kind: "choice", options: [{ value: "off", name: "settings.value.off" }, ...SHARES.map(share => at(String(share)))], other: at },
    read: settings => (settings["autoCompactContext"] === false ? "off" : String(typeof settings["autoCompactThresholdPercent"] === "number" ? settings["autoCompactThresholdPercent"] : FULL)),
    change: value => (value === "off" ? { autoCompactContext: false } : { autoCompactContext: true, autoCompactThresholdPercent: Number(value) }),
    words: "context window shorten summarise tokens",
  },
  {
    id: "general.background", name: "settings.general.background", about: "settings.general.background.about", place: "more", came: BACKGROUND_CAME.pace,
    control: { kind: "choice", options: [{ value: "sparing", name: "settings.general.background.sparing" }, { value: "normal", name: "settings.general.background.normal" }, { value: "full", name: "settings.general.background.full" }] },
    read: settings => checksOf(settings).pace, change: value => ({ backgroundChecks: { pace: value } }),
    words: "battery polling refresh power",
  },
  {
    id: "general.rest", name: "settings.general.rest", about: "settings.general.rest.about", place: "more", came: BACKGROUND_CAME.rest,
    control: { kind: "switches", switches: [{ value: "battery", name: "settings.general.rest.battery" }, { value: "locked", name: "settings.general.rest.locked" }] },
    off: () => (inDesktop() ? null : { id: "settings.general.rest.browserTab" }),
    read: settings => checksOf(settings).rest, change: value => ({ backgroundChecks: { rest: value } }),
    words: "battery lock sleep laptop",
  },
  {
    id: "general.versions", name: "settings.general.versions", about: "settings.general.versions.about", place: "more", came: true, control: { kind: "switch" },
    read: settings => checksOf(settings).harnessVersions, change: value => ({ backgroundChecks: { harnessVersions: value } }),
    words: "update upgrade new version",
  },
];
