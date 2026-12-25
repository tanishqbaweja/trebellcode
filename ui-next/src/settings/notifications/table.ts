import { SOUNDS, soundsOf, type Calls } from "../../shell/sounds";
import type { StringId } from "../../strings/strings";
import { t } from "../../strings/strings";
import type { Option, Setting } from "../table";
import { nextUiOf, type Settings } from "../values";

// Notifications: alerts and sounds (SETTINGS-ALERTS-01). The classic UI follows the two that are its own too.
const alerts = (settings: Settings): boolean => settings["notifications"] !== false, sounds = (settings: Settings): boolean => settings["notificationSound"] === true;

const NAMES: Readonly<Record<string, StringId>> = {
  chime: "settings.alerts.sound.chime", "two-notes": "settings.alerts.sound.twoNotes", knock: "settings.alerts.sound.knock", bell: "settings.alerts.sound.bell", pop: "settings.alerts.sound.pop", none: "settings.value.none",
};
export const SOUND_CHOICE = { kind: "choice", options: [...SOUNDS, "none"].map((value): Option => ({ value, name: NAMES[value]! })) } as const;

const sound = (calls: Calls, id: string, name: StringId, words: string): Setting => ({
  id, name, place: "more", came: soundsOf({})[calls], words, control: { kind: "part", say: value => t(NAMES[String(value)]!) },
  off: settings => (sounds(settings) ? null : { id: "settings.alerts.needSounds" }),
  read: settings => soundsOf(settings)[calls], change: value => settings => ({ nextUi: { sounds: { ...soundsOf(settings), [calls]: value } } }),
});

export const NOTIFICATIONS: readonly Setting[] = [
  {
    id: "alerts.show", name: "settings.alerts.show", about: "settings.alerts.show.about", place: "first", came: true, control: { kind: "switch" },
    read: alerts, change: value => ({ notifications: value }), words: "notification message pop up",
  },
  {
    id: "alerts.finished", name: "settings.alerts.finished", about: "settings.alerts.finished.about", place: "first", came: true, control: { kind: "switch" },
    off: settings => (alerts(settings) || sounds(settings) ? null : { id: "settings.alerts.needEither" }),
    read: settings => nextUiOf(settings)["alertFinished"] !== false, change: value => ({ nextUi: { alertFinished: value === true ? null : false } }), words: "done finished quiet",
  },
  {
    id: "alerts.sounds", name: "settings.alerts.sounds", about: "settings.alerts.sounds.about", place: "first", came: false, control: { kind: "switch" },
    read: sounds, change: value => ({ notificationSound: value }), words: "sound noise mute silent",
  },
  sound("done", "alerts.soundDone", "settings.alerts.soundDone", "sound finished"),
  sound("waits", "alerts.soundWaits", "settings.alerts.soundWaits", "sound approval question"),
];
