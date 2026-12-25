import type { Settings } from "../settings/values";
import { keepLook, shownLook } from "./appearance";
import type { ColourTheme, Mode, Tokens } from "./colours";
import { pickOf, workOut } from "./look";

// Works the look out in the window: the look's own values come from the tokens file, which the page has as styles, and a theme of the themes
// folder from the folder as it was read last.

const NAMES = ["canvas", "sidebar", "card", "raised", "border", "border-strong", "text", "text-2", "text-3", "primary-bg", "primary-fg", "accent", "accent-soft", "needs", "needs-soft", "fail", "add", "del", "code-bg", "term-blue", "term-magenta", "term-cyan", "user-bg", "focus-ring", "font-ui", "font-conv", "font-mono"];
let own: Readonly<Record<Mode, Tokens>> | null = null;
/** The look's own values in both modes. */
export function ownTokens(): Readonly<Record<Mode, Tokens>> {
  if (own) return own;
  const read = (mode: Mode): Tokens => {
    const probe = document.createElement("div");
    probe.dataset["theme"] = mode;
    probe.dataset["tbOwn"] = "";
    probe.hidden = true;
    // What the person's look sets on the root would be inherited, so the probe takes the file's values again.
    document.body.append(probe);
    const style = getComputedStyle(probe), values = Object.fromEntries(NAMES.map(name => [name, style.getPropertyValue(`--${name}`).trim()]));
    probe.remove();
    return values;
  };
  return (own = { dark: read("dark"), light: read("light") });
}

/** The themes of the folder, or null until they are read. */
let folder: readonly ColourTheme[] | null = null;
export function workOutLook(settings: Settings, of: string): void {
  const look = shownLook();
  keepLook({ mode: look.mode, of, ...workOut(settings, folder, ownTokens(), look) });
}
/** Takes the folder's themes as they were just read, and shows a picked one as it is now. */
export function takeFolder(themes: readonly ColourTheme[], settings: Settings): void {
  folder = themes;
  const { of } = shownLook();
  if (of !== undefined && (pickOf(settings, "dark").startsWith("folder:") || pickOf(settings, "light").startsWith("folder:"))) workOutLook(settings, of);
}
