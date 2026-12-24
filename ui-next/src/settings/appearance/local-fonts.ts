// This computer's fonts (SETTINGS-TYPE-01): the browser lists them, and a line of text measured in one tells whether it is there and whether
// its letters are equally wide.

const LINE = "mmmmmmmmmmlliWi0O&@";
let drawing: CanvasRenderingContext2D | null | undefined;
/** How wide a text is in a font, with another standing behind it. */
function width(text: string, family: string, behind: string): number {
  drawing ??= document.createElement("canvas").getContext("2d");
  if (!drawing) return 0;
  drawing.font = `72px ${JSON.stringify(family)}, ${behind}`;
  return drawing.measureText(text).width;
}
/** Whether the font is on this computer: only then does a line set in it measure the same whatever stands behind it. */
export const isHere = (family: string): boolean => width(LINE, family, "monospace") === width(LINE, family, "serif");
export function isEquallyWide(family: string): boolean {
  const [narrow, wide, digit] = ["i", "W", "0"].map(letter => width(letter, family, "serif")) as [number, number, number];
  return Math.abs(narrow - wide) < 0.1 && Math.abs(digit - wide) < 0.1;
}

/** The fonts of this computer by their names, or null where the browser cannot list them or the person does not let it. */
export async function readFonts(): Promise<readonly string[] | null> {
  const ask = (globalThis as { readonly queryLocalFonts?: () => Promise<readonly { readonly family: string }[]> }).queryLocalFonts;
  const all = await ask?.().catch(() => []);
  return all && all.length > 0 ? [...new Set(all.map(({ family }) => family))].sort((a, b) => a.localeCompare(b)) : null;
}

const measured = new Map<string, boolean>();
/** Those of the fonts whose letters are equally wide. Each is measured once, a few at a time, so the window goes on meanwhile. */
export async function equallyWide(families: readonly string[]): Promise<readonly string[]> {
  let since = performance.now();
  for (const family of families) {
    if (measured.has(family)) continue;
    measured.set(family, isEquallyWide(family));
    if (performance.now() - since < 12) continue;
    await new Promise(resolve => setTimeout(resolve));
    since = performance.now();
  }
  return families.filter(family => measured.get(family));
}
