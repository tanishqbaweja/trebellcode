import { t } from "../strings/strings";
import { sectionOf, type SectionPlace } from "./sections";
import { heldBy, nameNow, type Setting } from "./table";
import type { Settings } from "./values";

// The search of Settings (SETTINGS-SEARCH-01). A name that is the words comes first, then one that starts with them, one that holds them,
// other words people use for the setting, its sentence, its section, and last a setting that has every word somewhere. The commands of
// Shortcuts are many: one whose name neither is the words nor starts with them comes after every other setting.

/** Letters and digits in lower case without their accents, each run of anything else a space. */
export const plainWords = (text: string): string => text.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** From two letters on the search answers. */
export const searches = (query: string): boolean => plainWords(query).length >= 2;

export function findSettings(query: string, settings: readonly Setting[], sections: readonly SectionPlace[], values: Settings = {}): readonly Setting[] {
  const words = plainWords(query);
  if (words.length < 2) return [];
  const rank = (setting: Setting): number => {
    const section = sections.find(({ id }) => id === sectionOf(setting.id));
    if (!section) return -1;
    const name = plainWords(nameNow(setting, values));
    if (name === words) return 0;
    if (name.startsWith(words)) return 1;
    const places = [name, plainWords(`${setting.words} ${setting.more?.(values) ?? ""}`), plainWords(setting.about ? t(setting.about, heldBy(setting, values)) : ""), plainWords(t(section.name))];
    const at = places.findIndex(place => place.includes(words));
    if (at >= 0) return 2 + at;
    const all = places.join(" ");
    return words.split(" ").every(word => all.includes(word)) ? 6 : -1;
  };
  return settings
    .map((setting, index) => ({ setting, index, rank: rank(setting) }))
    .map(found => (found.setting.within === "list" && found.rank > 1 ? { ...found, rank: found.rank + 10 } : found))
    .filter(found => found.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(found => found.setting);
}
