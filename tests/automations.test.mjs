// What the server does with a thread by itself while no classic window is open (docs/ui-spec/15-wire.md WIRE-COEXIST-04).
import test from "node:test";
import assert from "node:assert/strict";
import { createAutomations } from "../src/automations.mjs";

function bench(t,given={}){
  const world={clock:1_000_000,classic:false,asleep:[],settle:[],restarts:[],busy:new Set(),moves:[],kept:[],went:[],said:[],...given};
  const automations=createAutomations({
    classicOpen:()=>world.classic,snoozes:()=>world.asleep,settlements:()=>world.settle,restarts:()=>world.restarts,running:id=>world.busy.has(id),
    move:async(id,name)=>{if(world.refuse?.(id))throw new Error("Thread not found");world.moves.push([id,name]);world.asleep=world.asleep.filter(item=>item.threadId!==id||name!==null);world.settle=world.settle.filter(item=>item.threadId!==id)},
    keep:(id,patch)=>world.kept.push([id,patch]),goOn:async(id,turnId)=>{world.went.push([id,turnId]);if(world.stuck)throw new Error("Codex is not there")},
    now:()=>world.clock,lookMs:world.lookMs??3_600_000,log:words=>world.said.push(words),
  });
  t.after(()=>automations.close());return {world,look:()=>automations.look()};
}
const until=async(test,ms=3000)=>{for(const end=Date.now()+ms;!test();){if(Date.now()>end)throw new Error("It did not happen");await new Promise(resolve=>setTimeout(resolve,5))}};

test("WIRE-COEXIST-04: a snoozed thread wakes at its time and not before, by itself, and its record forgets the time",async t=>{
  const {world,look}=bench(t,{asleep:[{threadId:"a",untilMs:1_000_500},{threadId:"b",untilMs:1_900_000}]});
  await look();assert.deepEqual(world.moves,[]);
  world.clock=1_000_500;await look();assert.deepEqual([world.moves,world.kept],[[["a",null]],[["a",{snoozedUntil:null}]]]);await look();assert.equal(world.moves.length,1);
  // Its time is the next thing planned: nobody has to ask.
  const alone=bench(t,{asleep:[{threadId:"c",untilMs:1_000_040}]});alone.world.clock=1_000_041;await until(()=>alone.world.moves.length===1);
});

test("WIRE-COEXIST-04: a thread whose pull requests are done settles once no turn of it runs, and keeps which state it settled for",async t=>{
  const {world,look}=bench(t,{settle:[{threadId:"a",signature:"merged:7"},{threadId:"b",signature:"closed:9"}],busy:new Set(["a"])});
  await look();assert.deepEqual([world.moves,world.kept],[[["b","Settled"]],[["b",{autoSettlePending:null,autoSettleAppliedSignature:"closed:9",autoSettledAt:1_000_000}]]]);
  world.busy.clear();await look();assert.deepEqual(world.moves,[["b","Settled"],["a","Settled"]]);
});

test("WIRE-COEXIST-04: a turn a restart cut off is carried on once, also when it cannot, and one failure holds nothing else up and is tried again later",async t=>{
  const {world,look}=bench(t,{restarts:[{threadId:"x",turnId:"t1"}],stuck:true,asleep:[{threadId:"gone",untilMs:1},{threadId:"a",untilMs:2}],refuse:id=>id==="gone"&&world.clock<1_060_000});
  await look();await look();assert.deepEqual([world.went,world.moves],[[["x","t1"]],[["a",null]]]);assert.deepEqual(world.said,["A snoozed thread did not wake: Thread not found","A turn cut off by a restart did not go on: Codex is not there"]);
  world.clock=1_060_000;await look();assert.deepEqual(world.moves,[["a",null],["gone",null]]);
});

test("WIRE-COEXIST-04 b: while a classic window is open the server leaves all of it to that window, and takes over once the last one closes",async t=>{
  const {world,look}=bench(t,{classic:true,asleep:[{threadId:"a",untilMs:1}],settle:[{threadId:"b",signature:"merged:1"}],restarts:[{threadId:"x",turnId:"t1"}]});
  await look();assert.deepEqual([world.moves,world.went],[[],[]]);world.classic=false;await look();assert.deepEqual([world.moves,world.went],[[["a",null],["b","Settled"]],[["x","t1"]]]);
});
