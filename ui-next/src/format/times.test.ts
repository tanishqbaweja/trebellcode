import assert from "node:assert/strict";
import test from "node:test";
import { localeOf, setClock, setRegion, times, timesIn } from "./times";

// A quarter to six in the evening, in the time zone the test runs in.
const AT = new Date(2026, 11, 24, 17, 45).getTime();
const plain = (text: string): string => text.replace(/[\u00a0\u2009\u202f]/g, " ");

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
  // Early in the morning a time beside a date reads as one that stands alone.
  const early = new Date(2026, 11, 25, 4, 52, 57).getTime();
  assert.deepEqual([british.clock(early), british.log(early), british.coming(early, early - 20 * day)].map(plain), ["04:52", "25 Dec, 04:52:57", "25 Dec, 04:52"]);
  assert.deepEqual([timesIn("en-US").log(early), timesIn("en-US").coming(early, early - 20 * day)].map(plain), ["Dec 25, 4:52:57 AM", "Dec 25, 4:52 AM"]);
});

test("SETTINGS-TIME-01, USAGE-CHART-01: a moment gone by reads as its time today and with its date before, and a week and a month as the region writes them", () => {
  const british = timesIn("en-GB"), day = 24 * 60 * 60_000;
  assert.deepEqual([british.past(AT - 3_600_000, AT), british.past(AT - day, AT), british.past(new Date(2025, 11, 24, 9, 5).getTime(), AT)].map(plain), ["16:45", "23 Dec, 17:45", "24 Dec 2025, 09:05"]);
  assert.deepEqual([british.days(new Date(2026, 11, 21).getTime(), new Date(2026, 11, 27, 23).getTime(), AT), british.month(AT)].map(plain), ["21–27 Dec", "Dec 2026"]);
  assert.match(plain(timesIn("en-US").days(new Date(2025, 11, 29).getTime(), new Date(2026, 0, 4).getTime(), AT)), /^Dec 29, 2025 – Jan 4, 2026$/);
});

test("SETTINGS-TIME-01 a and b: the desktop app's word on the region counts before the window's language, with its clock where the person changed that alone, and a component hears of each change once", t => {
  t.after(() => { setRegion({ locale: "en-US", hour12: true }); setClock("computer"); });
  const seen: string[] = [], look = (): void => { seen.push(plain(times().clock(AT))); };
  for (const region of [{ locale: "de-DE", hour12: false }, { locale: "en-IN", hour12: false }, { locale: "en-IN", hour12: true }]) { setRegion(region); look(); }
  assert.deepEqual([seen[0], seen[1], seen[2]?.toLowerCase()], ["17:45", "17:45", "5:45 pm"]);
  setRegion({ locale: "de-DE", hour12: false });
  assert.equal(plain(times().full(AT)), "24 Dec 2026, 17:45");
  setClock("12h");
  assert.match(plain(times().clock(AT)), /^5:45 pm$/i, "Settings overrule the region");
  setClock("computer");
  assert.equal(plain(times().clock(AT)), "17:45");
  const held = times();
  setRegion({ locale: "de-DE", hour12: false });
  assert.equal(times(), held, "the same region again changes nothing");
});
