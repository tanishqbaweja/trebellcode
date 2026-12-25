import { desktopPart } from "../../shell/desktop";
import { t } from "../../strings/strings";
import { createReads } from "../reads";
import { askSettings, savers, settingsValues, type Settings } from "../values";

// The settings the desktop app keeps in a file of its own (SETTINGS-DESKTOP-01). They show among the app's settings under the key desktop, so
// their rows, the search and What you changed read them as any other, and a change of one goes to the desktop app alone.

/** Whether Trebell Code runs on with its window closed, and what the system says of starting it. */
interface Background {
  readonly enabled: boolean;
  readonly openAtLogin?: boolean;
  readonly executableWillLaunchAtLogin?: boolean;
}
/** The settings of window pictures. */
interface Pictures {
  readonly enabled: boolean;
  readonly shortcut: string;
  readonly includeText: boolean;
  readonly playSound: boolean;
  readonly sound: string;
  readonly flash: boolean;
  readonly animations: boolean;
  readonly platform?: string;
  /** How many pictures wait to go into a draft. */
  readonly pending?: number;
}
type Changed = Pictures & { readonly refused: { readonly code: "taken" | "unreadable" | "not-saved"; readonly reason: string } | null };
interface BackgroundPart {
  get(): Promise<Background>;
  set(enabled: boolean): Promise<unknown>;
}
export interface PicturesPart {
  get(): Promise<Pictures>;
  change(fields: Partial<Pictures>): Promise<Changed>;
  hold(on: boolean): Promise<unknown>;
  capture(): Promise<unknown>;
  onCaptured(taken: () => void): () => void;
}
const background = (): BackgroundPart => desktopPart<BackgroundPart>("background")!;
export const pictures = (): PicturesPart => desktopPart<PicturesPart>("snapshots")!;

/** What the desktop app holds, by the names its settings show under. */
export interface Held extends Pictures {
  readonly keep: boolean;
  /** The entry that starts Trebell Code with the computer is switched off in Windows itself. */
  readonly startIsOff: boolean;
}
const KEY = "desktop";
/** What is held, or null while it was not read. */
export const heldOf = (settings: Settings): Held | null => (settings[KEY] as Held | undefined) ?? null;

/** Both are read as Settings opens and after each change. */
export const desktopRead = createReads(async (): Promise<Held> => {
  const [kept, shots] = await Promise.all([background().get(), pictures().get()]);
  const held = { ...shots, keep: kept.enabled, startIsOff: kept.openAtLogin === true && kept.executableWillLaunchAtLogin === false };
  settingsValues.keep(KEY, held);
  return held;
});

// The desktop app goes first. The classic's own switch follows it, and when that cannot be saved the desktop app goes back.
async function saveKeep(keep: boolean): Promise<void> {
  await background().set(keep);
  try {
    await askSettings((url, init) => fetch(url, init), "/api/settings", { backgroundMode: keep });
  } catch (error) {
    await background().set(!keep).catch(() => {});
    throw error;
  }
}
savers[KEY] = async value => {
  const { keep, ...fields } = value as Partial<Held>;
  if (keep !== undefined) await saveKeep(keep);
  else {
    const { refused } = await pictures().change(fields);
    if (refused) throw new Error(refused.code === "taken" ? t("settings.desktop.pictureKey.taken") : refused.reason);
  }
  await desktopRead.read();
};
