// The hours and days Usage counts by, in the window's own calendar (docs/ui-spec/10-usage.md USAGE-USED-01, USAGE-CHART-01).
import test from "node:test";
import assert from "node:assert/strict";
import { pieces, usageSpan, zoneClock } from "../src/usage-times.mjs";

const HOUR=3_600_000,DAY=24*HOUR,at=text=>Date.parse(text),iso=ms=>new Date(ms).toISOString().slice(0,16);
/** Which hour or day of a span a moment is in, as the sums find it: by its piece, and its steps on the zone's clock. */
const placeIn=(span,ms)=>{const piece=pieces(span.ahead,span.fromMs,span.toMs).find(({from,to})=>ms>=from&&ms<to);return span.placeOf(piece,Math.floor((ms+piece.ahead)/span.step))};

test("USAGE-USED-01 b and i, USAGE-CHART-01 d, LEDGER-USAGE-22: a time is whole days of the window's own calendar, today the last, and a turn just after midnight there stands on that day",()=>{
  // 14:05 on 24 December in Nepal, 5 hours and 45 minutes ahead.
  const now=at("2026-12-24T08:20:00Z"),week=usageSpan({time:"7d",zone:"Asia/Kathmandu",now});
  assert.deepEqual([week.by,week.starts.length,iso(week.fromMs),iso(week.starts.at(-1))],["day",7,"2026-12-17T18:15","2026-12-23T18:15"]);
  const midnight=at("2026-12-22T18:15:00Z");assert.deepEqual([placeIn(week,midnight-1),placeIn(week,midnight+10*60_000),placeIn(week,now)],[4,5,6]);
  assert.deepEqual(["30d","90d","1y"].map(time=>usageSpan({time,zone:"UTC",now}).starts.length),[30,90,365]);
  const all=usageSpan({time:"all",zone:"Australia/Brisbane",now,firstAtMs:at("2026-12-20T14:30:00Z")});assert.deepEqual([all.starts.length,iso(all.fromMs)],[4,"2026-12-20T14:00"]);
  assert.equal(usageSpan({time:"all",zone:"UTC",now}).starts.length,1,"with no record there is today alone");
});

test("USAGE-CHART-01 c: the last 24 hours are the hour that runs and the 23 before it, also where hours begin at a quarter to",()=>{
  const now=at("2026-12-24T08:20:00Z"),span=usageSpan({time:"24h",zone:"Asia/Kathmandu",now});
  // 14:00 there is 08:15 in UTC, and 15:00 of the day before 09:15.
  assert.deepEqual([span.by,span.starts.length,iso(span.starts.at(-1)),iso(span.fromMs)],["hour",24,"2026-12-24T08:15","2026-12-23T09:15"]);
  assert.deepEqual([placeIn(span,at("2026-12-24T08:14:59Z")),placeIn(span,now),placeIn(span,span.fromMs)],[22,23,0]);
});

test("USAGE-USED-01: days stay days where a clock is put forward or back, and a day whose midnight the clock skips begins at its first moment",()=>{
  // New York goes back on 1 November 2026 and forward on 14 March 2027.
  const autumn=usageSpan({time:"7d",zone:"America/New_York",now:at("2026-11-04T17:00:00Z")});assert.deepEqual(autumn.starts.map(iso),["2026-10-29T04:00","2026-10-30T04:00","2026-10-31T04:00","2026-11-01T04:00","2026-11-02T05:00","2026-11-03T05:00","2026-11-04T05:00"]);
  assert.deepEqual([at("2026-11-02T04:59:00Z"),at("2026-11-02T05:00:00Z")].map(ms=>placeIn(autumn,ms)),[3,4]);
  const spring=usageSpan({time:"7d",zone:"America/New_York",now:at("2027-03-16T17:00:00Z")});assert.deepEqual(spring.starts.slice(3,6).map(iso),["2027-03-13T05:00","2027-03-14T05:00","2027-03-15T04:00"]);
  // Midnight of 7 September 2025 is not there in Santiago: 23:59 is followed by 01:00.
  const santiago=usageSpan({time:"7d",zone:"America/Santiago",now:at("2025-09-09T12:00:00Z")}),day=santiago.starts[4];
  assert.equal(new Intl.DateTimeFormat("en-GB",{timeZone:"America/Santiago",day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(day),"07/09, 01:00");assert.deepEqual([placeIn(santiago,day-1),placeIn(santiago,day)],[3,4]);
  assert.ok(santiago.starts.every((start,index)=>index===0||start>santiago.starts[index-1]));
});

test("USAGE-USED-01 g: a span is read in pieces of a month at most, cut where the zone's clock changes and where a price does",()=>{
  const ahead=zoneClock("America/New_York"),from=at("2026-01-01T05:00:00Z"),to=at("2027-01-01T05:00:00Z"),price=at("2026-12-01T00:00:00Z"),all=pieces(ahead,from,to,{cuts:[price,at("2020-01-01T00:00:00Z")]});
  assert.deepEqual([all[0].from,all.at(-1).to],[from,to]);assert.ok(all.every((piece,index)=>piece.to>piece.from&&piece.to-piece.from<=31*DAY&&(index===0||piece.from===all[index-1].to)));
  assert.ok(all.every(piece=>ahead(piece.from)===piece.ahead&&ahead(piece.to-1)===piece.ahead));
  for(const cut of [at("2026-03-08T07:00:00Z"),at("2026-11-01T06:00:00Z"),price])assert.ok(all.some(piece=>piece.from===cut),iso(cut));
  assert.throws(()=>zoneClock("Middle/Earth"),RangeError);
});
