import assert from "node:assert/strict";
import test from "node:test";
import { chartName, replyParts } from "./charts";

const CHART = '::codex-inline-vis{path="charts/latency.html"}';

test("CONV-TEXT-03, LEDGER-CONV-262: a reply's words show without the charts it names, in the current form and the older one, and only an HTML file is a chart", () => {
  const text = `Here are the charts.\n\n${CHART}\n\n\uFFFCvisualize\uFFFC{"file":"H:/work/errors.htm","mode":"wide"}\uFFFC\n\nBoth cover last week.`;
  const { text: words, charts } = replyParts(text, true);
  assert.equal(words, "Here are the charts.\n\nBoth cover last week.");
  assert.deepEqual(charts, [{ path: "charts/latency.html", mode: "default" }, { file: "H:/work/errors.htm", mode: "wide" }]);
  assert.deepEqual(charts.map(chartName), ["latency.html", "errors.htm"]);
  const unsafe = 'No chart: ::codex-inline-vis{path="run.exe"}';
  assert.deepEqual(replyParts(unsafe, true), { text: unsafe, charts: [] });
});

test("CONV-TEXT-03, CONV-STREAM-01: a directive still being written shows nothing of itself, and a reply that names no chart is its text as it stands", () => {
  const text = `Done.\n\n${CHART}`;
  for (let length = text.indexOf("::") + 2; length < text.length; length += 1) assert.deepEqual(replyParts(text.slice(0, length), false), { text: "Done.\n\n".slice(0, length), charts: [] }, text.slice(0, length));
  assert.deepEqual(replyParts(text, false).charts.map(chartName), ["latency.html"]);
  assert.equal(replyParts("Done.\n\n::codex-inl", true).text, "Done.\n\n::codex-inl", "text that ended there is only text");
  for (const other of ["Use std::vector here", "a :: b", "Nothing else.\n", "::note{read this}"]) for (const done of [true, false]) assert.deepEqual(replyParts(other, done), { text: other, charts: [] });
});
