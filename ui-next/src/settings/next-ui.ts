import { nextUiOf, settingsValues, type Settings } from "./values";

// What the rest of the window reads of the new UI's own settings, each as it came where nothing is saved.

/** How much of the work the conversation shows (CONV-VIS-01). */
export type Visibility = "all" | "hideFinished" | "repliesOnly";
export const visibilityOf = (settings: Settings): Visibility => {
  const { stepVisibility } = nextUiOf(settings);
  return stepVisibility === "hideFinished" || stepVisibility === "repliesOnly" ? stepVisibility : "all";
};

/** Where a thread opens (CONV-SCROLL-04): where the person left it, or at their last message. */
export type OpenAt = "left" | "lastMessage";
export const openAtOf = (settings: Settings): OpenAt => (nextUiOf(settings)["openAt"] === "lastMessage" ? "lastMessage" : "left");

/** What asks before it happens (SETTINGS-ASK-01). */
export const ASKS_AS_IT_CAME: Readonly<Record<string, boolean>> = Object.freeze({ unpin: false, archive: false, delete: true });
export function asksFirst(settings: Settings): Readonly<Record<string, boolean>> {
  const held = nextUiOf(settings)["askFirst"];
  const given = typeof held === "object" && held !== null && !Array.isArray(held) ? (held as Settings) : {};
  return Object.fromEntries(Object.entries(ASKS_AS_IT_CAME).map(([name, came]) => [name, typeof given[name] === "boolean" ? given[name] : came]));
}
/** Whether an action of a thread asks first, by the settings as they are at the press. */
export const asksBefore = (action: string): boolean => asksFirst(settingsValues.store.getState().shown ?? {})[action] === true;
