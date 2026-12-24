import { keyLabel, onMac } from "../../keys/commands";
import type { Setting } from "../table";
import type { Settings } from "../values";
import { heldOf } from "./held";
import { keyOf } from "./keys";

// Desktop: the closed window, and pictures of other windows (SETTINGS-DESKTOP-01). What was not read yet shows nowhere, so nothing reads as it
// came that is not known. Pictures of windows are taken on Windows alone.
export const PICTURE_KEY = "CommandOrControl+Shift+S";
const onWindows = (settings: Settings): boolean => heldOf(settings)?.platform === "win32";
const taking = (settings: Settings): boolean => onWindows(settings) && heldOf(settings)?.enabled === true;

export const DESKTOP: readonly Setting[] = [
  {
    id: "desktop.keep", name: "settings.desktop.keep", about: "settings.desktop.keep.about", place: "first", came: false, control: { kind: "switch" }, alone: true, shows: settings => heldOf(settings) !== null,
    read: settings => heldOf(settings)?.keep === true, change: value => ({ desktop: { keep: value } }),
    words: "tray background start up close quit sign in to Windows",
  },
  {
    id: "desktop.pictures", name: "settings.desktop.pictures", about: "settings.desktop.pictures.about", place: "first", came: false, control: { kind: "switch" }, alone: true, shows: onWindows,
    read: settings => heldOf(settings)?.enabled === true, change: value => ({ desktop: { enabled: value } }),
    words: "screenshot capture snapshot picture",
  },
  {
    id: "desktop.pictureKey", name: "settings.desktop.pictureKey", about: "settings.desktop.pictureKey.about", place: "first", came: PICTURE_KEY, alone: true, shows: taking,
    control: { kind: "part", say: value => keyLabel(keyOf(String(value)), onMac()) },
    read: settings => heldOf(settings)?.shortcut ?? PICTURE_KEY, change: value => ({ desktop: { shortcut: value } }),
    words: "key hotkey screenshot",
  },
  {
    id: "desktop.pictureText", name: "settings.desktop.pictureText", about: "settings.desktop.pictureText.about", place: "more", came: false, control: { kind: "switch" }, alone: true, shows: taking,
    read: settings => heldOf(settings)?.includeText === true, change: value => ({ desktop: { includeText: value } }),
    words: "text accessibility",
  },
  {
    id: "desktop.pictureSound", name: "settings.desktop.pictureSound", place: "more", came: "soft-pop", alone: true, shows: taking,
    control: { kind: "choice", options: [{ value: "none", name: "settings.value.none" }, { value: "soft-pop", name: "settings.desktop.pictureSound.pop" }, { value: "camera-shutter", name: "settings.desktop.pictureSound.shutter" }] },
    read: settings => { const held = heldOf(settings); return held?.playSound === false ? "none" : (held?.sound ?? "soft-pop"); },
    change: value => ({ desktop: value === "none" ? { playSound: false } : { playSound: true, sound: value } }),
    words: "sound shutter click",
  },
  {
    id: "desktop.pictureFlash", name: "settings.desktop.pictureFlash", place: "more", came: true, control: { kind: "switch" }, alone: true, shows: taking,
    read: settings => heldOf(settings)?.flash !== false, change: value => ({ desktop: { flash: value, animations: value } }),
    words: "flash animation",
  },
];
