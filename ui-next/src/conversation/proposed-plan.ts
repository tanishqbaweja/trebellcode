// A plan a harness proposes (CONV-PROPOSAL-01), read from its Markdown: what its card is called, the points a person can answer one by one,
// and the file it can go into.

const FENCE = /^\s{0,3}(?:```|~~~)/;
const HEADING = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/;
const POINT = /^(\s*(?:[-*+]|\d{1,3}[.)])\s+)(?:\[[ xX]\]\s+)?(.+?)\s*$/;
const MOST_POINTS = 40;
// A line that begins this far in is code, or stands under the entry above it.
const CODE_INDENT = 4;

/** A line's words as the person reads them: a link by its name, without the marks around words. */
const plain = (words: string): string => words.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`~]+/g, "").trim();

function linesOf(text: string): string[] {
  const lines: string[] = [];
  let fenced = false;
  for (const line of text.split(/\r?\n/)) {
    if (FENCE.test(line)) fenced = !fenced;
    else if (!fenced) lines.push(line);
  }
  return lines;
}

/** The plan's own title: the heading it opens with, or null. */
export function planTitle(text: string): string | null {
  const opens = HEADING.exec(linesOf(text).find(line => line.trim() !== "") ?? "")?.[1];
  return opens ? plain(opens) || null : null;
}

/** Its points in order: its headings but the title, and the entries of its lists, not those under another entry. */
export function planPoints(text: string): readonly string[] {
  const title = planTitle(text);
  const points: string[] = [];
  // How far in the words of the entry above begin: an entry that starts there or further in belongs to that one.
  let inside = CODE_INDENT;
  for (const line of linesOf(text)) {
    const heading = HEADING.exec(line)?.[1];
    const [, mark = "", entry] = heading === undefined ? (POINT.exec(line) ?? []) : [];
    if (entry === undefined) {
      if (/^\S/.test(line)) inside = CODE_INDENT;
    } else {
      if (mark.length - mark.trimStart().length >= inside) continue;
      inside = mark.length;
    }
    const words = plain(heading ?? entry ?? "");
    if (words && !(points.length === 0 && words === title) && !points.includes(words)) points.push(words);
    if (points.length === MOST_POINTS) break;
  }
  return points;
}

/** Whether the card opens folded: a plan that would fill the window on its own. */
export const planIsLong = (text: string): boolean => text.length > 2600 || text.split("\n").length > 26;

/** The name of its file, by its title: letters and digits of any script, so it is a name on every system. */
export function planFile(text: string): string {
  const slug = (planTitle(text) ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48).replace(/-+$/, "");
  return slug ? `plan-${slug}.md` : "plan.md";
}

/** What answers one point in the message box: the point quoted, then room to write. */
export const answerTo = (point: string): string => `> ${point}\n\n`;
