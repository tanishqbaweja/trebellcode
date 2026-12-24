import { parseVisualizationMessage } from "../../../ui/src/visualization-utils.js";

// The charts a reply names (CONV-TEXT-03): HTML files the model wrote, each named in its text by a directive of its own, or in older
// threads by a content reference. The words of the reply show without them, and each chart shows as a card below the words.

/** A chart's file, by its path in the thread's folder or by its name alone, which the server looks for among the thread's charts. */
export interface ReplyChart {
  readonly path?: string;
  readonly file?: string;
  readonly mode: "default" | "wide";
}

export interface ReplyParts {
  readonly text: string;
  readonly charts: readonly ReplyChart[];
}

const NONE: readonly ReplyChart[] = [];
const DIRECTIVE = "::codex-inline-vis{";
const NAMES_CHART = /::codex-inline-vis\{|[\uFFFC\uFFFD]visualize/;

// Where a directive the text still streams begins, or the text's end: its first characters are no words of the reply.
function openDirective(text: string): number {
  const at = text.lastIndexOf("::");
  if (at < 0) return text.length;
  const rest = text.slice(at);
  return !rest.includes("}") && (rest.startsWith(DIRECTIVE) || DIRECTIVE.startsWith(rest)) ? at : text.length;
}

/** A reply's words and the charts it names, in order. done: the text has ended, so what is left of a directive is only text. */
export function replyParts(text: string, done: boolean): ReplyParts {
  const said = done ? text : text.slice(0, openDirective(text));
  if (!NAMES_CHART.test(said)) return { text: said, charts: NONE };
  const { text: words, visualizations } = parseVisualizationMessage(said);
  return { text: words, charts: visualizations as ReplyChart[] };
}

/** A chart's file name, all the person ever sees of where it is. */
export const chartName = (chart: ReplyChart): string => (chart.path ?? chart.file ?? "").split(/[\\/]/).pop() ?? "";
