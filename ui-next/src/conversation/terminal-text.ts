// What a program printed for a terminal, as lines to read (CONV-STEP-02): the colours it gave its words are kept, and a line it drew again
// and again, a progress bar, is that one line as it last stood. Everything else a terminal would act on (a title, a cursor it hides, a
// screen it clears) leaves no sign in the text.

/** A colour a program gave its words. A shade it mixed itself is the nearest of these, so it reads in the light look and the dark one. */
export type Hue = "red" | "green" | "yellow" | "blue" | "magenta" | "cyan" | "dim";
export interface TerminalPiece {
  readonly text: string;
  readonly hue: Hue | null;
  readonly strong: boolean;
}

// Strings (a title, a link) up to their end, then CSI sequences with their parameters and last byte, then every other escape.
const SEQUENCE = /\x1b(?:[\]PX^_][^\x07\x1b]*(?:\x07|\x1b\\)?|\[([\x30-\x3f]*)[\x20-\x2f]*([\x40-\x7e]?)|[\x20-\x2f]+[\x30-\x7e]?|[\x30-\x7e])?/g;
const ACTS = /[\x1b\b]|\r(?!\n|$)/;

const HUES: readonly (Hue | null)[] = [null, "red", "green", "yellow", "blue", "magenta", "cyan", null];

/** The nearest hue of a mixed shade: none for a grey as light as text, dim for one that is not, else by its angle on the colour circle. */
function nearest(red: number, green: number, blue: number): Hue | null {
  const most = Math.max(red, green, blue);
  const spread = most - Math.min(red, green, blue);
  if (spread < 40) return most > 60 && most < 170 ? "dim" : null;
  const angle = most === red ? ((green - blue) / spread) * 60 : most === green ? 120 + ((blue - red) / spread) * 60 : 240 + ((red - green) / spread) * 60;
  const at = (angle + 360) % 360;
  return at < 25 || at >= 340 ? "red" : at < 75 ? "yellow" : at < 165 ? "green" : at < 200 ? "cyan" : at < 260 ? "blue" : "magenta";
}
const CUBE = [0, 95, 135, 175, 215, 255];
function numbered(index: number): Hue | null {
  if (index < 16) return index === 8 ? "dim" : (HUES[index % 8] ?? null);
  if (index > 231) return nearest(8 + (index - 232) * 10, 8 + (index - 232) * 10, 8 + (index - 232) * 10);
  const at = index - 16;
  return nearest(CUBE[Math.floor(at / 36)] ?? 0, CUBE[Math.floor(at / 6) % 6] ?? 0, CUBE[at % 6] ?? 0);
}

interface Look {
  hue: Hue | null;
  ground: Hue | null;
  strong: boolean;
  faint: boolean;
}
const PLAIN: Look = { hue: null, ground: null, strong: false, faint: false };

/** The look after an SGR sequence. Words on a coloured ground take the ground's colour, as nothing here is drawn on one. */
function styled(look: Look, parameters: string): Look {
  let next = { ...look };
  const codes = parameters.split(/[;:]/).map(Number);
  for (let at = 0; at < codes.length; at += 1) {
    const code = codes[at] ?? 0;
    if (code === 0) next = { ...PLAIN };
    else if (code === 1) next.strong = true;
    else if (code === 2) next.faint = true;
    else if (code === 22) Object.assign(next, { strong: false, faint: false });
    else if (code === 38 || code === 48) {
      const mixed = codes[at + 1] === 2;
      const hue = mixed ? nearest(codes[at + 2] ?? 0, codes[at + 3] ?? 0, codes[at + 4] ?? 0) : numbered(codes[at + 2] ?? 0);
      if (code === 38) next.hue = hue;
      else next.ground = hue;
      at += mixed ? 4 : 2;
    } else if (code >= 30 && code <= 37) next.hue = HUES[code - 30] ?? null;
    else if (code === 39) next.hue = null;
    else if (code >= 40 && code <= 47) next.ground = HUES[code - 40] ?? null;
    else if (code === 49) next.ground = null;
    else if (code >= 90 && code <= 97) next.hue = code === 90 ? "dim" : (HUES[code - 90] ?? null);
    else if (code >= 100 && code <= 107) next.ground = HUES[code - 100] ?? null;
  }
  return next;
}

interface Cell {
  readonly sign: string;
  readonly look: Look;
}

/** The lines a program's output shows, each in pieces of one look. A text no terminal would act on is its lines as they are. */
export function terminalLines(output: string): readonly (readonly TerminalPiece[])[] {
  if (!ACTS.test(output)) return output.split(/\r?\n/).map(line => (line ? [{ text: line, hue: null, strong: false }] : []));
  const lines: Cell[][] = [[]];
  let row = 0;
  let column = 0;
  let look = PLAIN;
  const line = (): Cell[] => (lines[row] ??= []);
  const write = (text: string): void => {
    for (const sign of text) {
      if (sign === "\n") {
        row += 1;
        column = 0;
        line();
      } else if (sign === "\r") column = 0;
      else if (sign === "\b") column = Math.max(0, column - 1);
      else if (sign >= " " || sign === "\t") {
        const cells = line();
        while (cells.length < column) cells.push({ sign: " ", look: PLAIN });
        cells[column] = { sign, look };
        column += 1;
      }
    }
  };
  let from = 0;
  for (const match of output.matchAll(SEQUENCE)) {
    write(output.slice(from, match.index));
    from = match.index + match[0].length;
    const [, parameters = "", last = ""] = match;
    const count = Number(/\d+/.exec(parameters)?.[0] ?? 1) || 1;
    if (last === "m") look = styled(look, parameters);
    // A program that redraws several lines goes up over them. It never goes above the first line it printed.
    else if (last === "A" || last === "F") {
      row = Math.max(0, row - count);
      if (last === "F") column = 0;
    } else if (last === "B" || last === "E") {
      row = Math.min(lines.length - 1, row + count);
      if (last === "E") column = 0;
    } else if (last === "C") column += Math.min(count, 500);
    else if (last === "D") column = Math.max(0, column - count);
    else if (last === "G") column = Math.min(count, 500) - 1;
    else if (last === "K") {
      const cells = line();
      if (parameters === "" || parameters === "0") cells.length = Math.min(cells.length, column);
      else if (parameters === "1") cells.fill({ sign: " ", look: PLAIN }, 0, Math.min(cells.length, column));
      else cells.length = 0;
    } else if (last === "J" && (parameters === "" || parameters === "0")) {
      line().length = Math.min(line().length, column);
      lines.length = row + 1;
    }
  }
  write(output.slice(from));
  return lines.map(cells => {
    const pieces: { text: string; hue: Hue | null; strong: boolean }[] = [];
    let end = cells.length;
    while (end > 0 && cells[end - 1]?.sign === " " && cells[end - 1]?.look === PLAIN) end -= 1;
    for (const { sign, look: at } of cells.slice(0, end)) {
      const hue = at.ground ?? at.hue ?? (at.faint ? "dim" : null);
      const strong = at.strong || at.ground !== null;
      const last = pieces.at(-1);
      if (last && last.hue === hue && last.strong === strong) last.text += sign;
      else pieces.push({ text: sign, hue, strong });
    }
    return pieces;
  });
}

// More than this of an output's end is never shown: its last lines are what an opened step holds.
const VIEW_CHARS = 128_000;

/** An output's last lines as they stand, at most limit of them, and how many came before. The line a program ended has none after it. */
export function terminalView(output: string, limit: number): { readonly lines: readonly (readonly TerminalPiece[])[]; readonly left: number } {
  const start = output.length > VIEW_CHARS ? output.indexOf("\n", output.length - VIEW_CHARS) + 1 : 0;
  let before = 0;
  for (let at = output.indexOf("\n"); at >= 0 && at < start; at = output.indexOf("\n", at + 1)) before += 1;
  const lines = terminalLines(output.slice(start));
  const all = lines.at(-1)?.length === 0 ? lines.slice(0, -1) : lines;
  return { lines: all.slice(-limit), left: before + Math.max(0, all.length - limit) };
}

// So much of an output's end is read for a line or two of it: what a program drew before says nothing of how it stands now.
const TAIL_CHARS = 16_000;

/** The last lines of a running program's output as they stand, without their colours (CONV-LIVE-03). */
export function terminalTail(output: string, count: number): string {
  const start = output.length > TAIL_CHARS ? output.indexOf("\n", output.length - TAIL_CHARS) + 1 : 0;
  const lines = terminalLines(output.slice(start)).map(pieces => pieces.map(piece => piece.text).join(""));
  while (lines.length > 1 && lines.at(-1) === "") lines.pop();
  return lines.slice(-count).join("\n");
}
