// The times Usage counts by (docs/ui-spec/10-usage.md USAGE-USED-01): whole hours or days of the calendar where the window is, whose clock can be
// put forward or back in between.

const HOUR=3_600_000,DAY=24*HOUR;
/** The times a window can ask for: the hours or days each has, or null for all there is. */
export const USAGE_TIMES=Object.freeze({"24h":{hours:24},"7d":{days:7},"30d":{days:30},"90d":{days:90},"1y":{days:365},all:{days:null}});

/** How far a zone's clock is ahead of UTC at a moment, in ms. Throws for a name that is no zone's. */
export function zoneClock(zone){
  const format=new Intl.DateTimeFormat("en-US",{timeZone:zone,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"});
  const ask=ms=>{
    const at=Math.floor(ms/1000)*1000,now=Object.fromEntries(format.formatToParts(at).map(({type,value})=>[type,Number(value)]));
    return Date.UTC(now.year,now.month-1,now.day,now.hour,now.minute,now.second)-at;
  };
  // Years of days are asked for, so each day in UTC is asked about once: a clock that is as far ahead at both its ends is so all day.
  const days=new Map(),begins=day=>days.get(day)??days.set(day,ask(day*DAY)).get(day);
  return ms=>{const day=Math.floor(ms/DAY),ahead=begins(day);return ahead===begins(day+1)?ahead:ask(ms)};
}

/** The first moment from one to another at which a question has another answer than at the first, to the second. They have to differ. */
function change(ask,from,to){
  const before=ask(from);let lo=from,hi=to;
  while(hi-lo>1000){const middle=Math.floor((lo+hi)/2000)*1000;if(middle<=lo)break;if(ask(middle)===before)lo=middle;else hi=middle}
  return hi;
}

/**
 * From one moment to another in pieces: {from, to, ahead}. Within one the zone's clock is as far ahead throughout, none of cuts lies in it, and it is
 * no longer than most.
 */
export function pieces(ahead,from,to,{cuts=[],most=31*DAY}={}){
  const all=[],stops=[...cuts.filter(cut=>cut>from&&cut<to)].sort((a,b)=>a-b);let at=from;
  while(at<to){
    let until=Math.min(to,at+most);while(stops.length&&stops[0]<=at)stops.shift();if(stops.length&&stops[0]<until)until=stops[0];
    const own=ahead(at);
    // A week never holds two changes of a clock that cancel each other out.
    for(let look=at;look<until;look+=7*DAY){const next=Math.min(until,look+7*DAY);if(ahead(next-1)!==own){until=change(ahead,look,next);break}}
    all.push({from:at,to:until,ahead:own});at=until;
  }
  return all;
}

/**
 * The span a time asks for as it is now: {fromMs, toMs, by, starts, step, placeOf}. starts: when each of its hours or days begins. step: how long one is
 * on the clock. placeOf(piece, count): which of them is the one the count of steps names, in a piece of the span (pieces, usageGroups).
 * firstAtMs: when the first record is from, where "all" begins.
 */
export function usageSpan({time,zone,now=Date.now(),firstAtMs=null}){
  const {hours,days}=USAGE_TIMES[time],ahead=zoneClock(zone),dayOf=ms=>Math.floor((ms+ahead(ms))/DAY),toMs=now+1;
  if(hours){
    const offset=ahead(now),running=Math.floor((now+offset)/HOUR)*HOUR-offset,starts=Array.from({length:hours},(_,index)=>running-(hours-1-index)*HOUR);
    return {fromMs:starts[0],toMs,by:"hour",starts,step:HOUR,ahead,placeOf:(piece,count)=>Math.max(0,Math.min(hours-1,Math.floor((count*HOUR-piece.ahead-starts[0])/HOUR)))};
  }
  // A day begins at midnight, or where the clock skips that, at the first moment after.
  const startOf=day=>{const near=day*DAY-ahead(day*DAY-ahead(day*DAY));return dayOf(near)===day&&dayOf(near-1)!==day?near:change(dayOf,day*DAY-ahead(day*DAY)-DAY/2,day*DAY-ahead(day*DAY)+DAY/2)};
  const today=dayOf(now),first=days===null?Math.min(today,dayOf(firstAtMs??now)):today-days+1,starts=Array.from({length:today-first+1},(_,index)=>startOf(first+index));
  return {fromMs:starts[0],toMs,by:"day",starts,step:DAY,ahead,placeOf:(piece,count)=>count-first};
}
