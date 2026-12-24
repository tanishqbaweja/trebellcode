import assert from "node:assert/strict";
import test from "node:test";
import { localeOf, setClock, times, timesIn } from "./times";

// A quarter to six in the evening, in the time zone the test runs in.
const AT = new Date(2026, 11, 24, 17, 45).getTime();
const plain = (text: string): string => text.replace(/[\u00a0\u202f]/g, " ");

test("SETTINGS-TIME-01: times are written in English as the region of this computer writes them", () => {
  assert.deepEqual(["de-DE", "de", "en-GB", "en-US", "pt-BR", "ja-JP", undefined, "not a language"].map(localeOf), ["en-DE", "en-DE", "en-GB", "en-US", "en-GB", "en-US", "en-US", "en-US"].map((name, at) => (at === 5 ? localeOf("ja-JP") : name)));
  // A region with no English of its own: the month comes first only where its own short date has it first.
  assert.equal(localeOf("ja-JP"), "en-GB");
  assert.equal(plain(timesIn("en-DE").clock(AT)), "17:45");
  assert.equal(plain(timesIn("en-DE").day(AT)), "Thu, 24 Dec");
});

test("SETTINGS-TIME-01 a: 12 hours and 24 hours overrule the region's clock, in every form a time has", t => {
  t.after(() => setClock("computer"));
  const before = times();
  setClock("12h");
  assert.notEqual(times(), before, "a component that holds the old way works its times out again");
  assert.match(plain(timesIn("en-DE").clock(AT)), /^5:45 pm$/i);
  assert.match(plain(timesIn("en-DE").full(AT)), /24 Dec 2026, 5:45 pm/i);
  assert.match(plain(timesIn("en-DE").coming(AT, AT - 60_000)), /Thu.*5:45 pm/i);
  setClock("24h");
  assert.equal(plain(timesIn("en-US").clock(AT)), "17:45");
  assert.equal(plain(timesIn("en-US").clock(new Date(2026, 11, 24, 0, 5).getTime())), "00:05", "midnight is no 24");
  setClock("computer");
  assert.match(plain(timesIn("en-US").clock(AT)), /^5:45 PM$/);
});

test("SETTINGS-TIME-01: a date carries its year only when that is not this year's, and a moment to come its day", () => {
  const british = timesIn("en-GB");
  assert.deepEqual([british.date(AT, AT), british.date(new Date(2025, 0, 3).getTime(), AT)], ["24 Dec", "3 Jan 2025"]);
  const day = 24 * 60 * 60_000;
  assert.deepEqual([british.comingDay(AT + day, AT), british.comingDay(AT + 20 * day, AT)], ["Friday", "13 January"]);
  assert.match(plain(british.coming(AT + 20 * day, AT)), /^13 Jan, 17:45$/);
});
