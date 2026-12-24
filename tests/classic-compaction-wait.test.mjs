// How long the classic UI waits for a harness's own compaction before it goes on without its end (CONV-COMPACT-01).
import test from "node:test";
import assert from "node:assert/strict";
import { requestThreadCompaction } from "../ui/src/turn-support.js";

test("CONV-COMPACT-01, LEDGER-CONV-68: a classic window waits for Antigravity's compaction as long as its model takes, as it does for Grok Build's",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});const given=[];
  for(const agentRuntime of ["antigravity","grok","cursor"])requestThreadCompaction({agentRuntime,agentRuntimeLabel:agentRuntime,activeThreadRef:{current:null},compactionWaitersRef:{current:new Map()},rpcRef:{current:{request:()=>new Promise(()=>{})}},settleCompactionWaiter:(_id,error)=>given.push([agentRuntime,error.message])},"thread");
  t.mock.timers.tick(45_000);assert.deepEqual(given.map(([name])=>name),["cursor"]);t.mock.timers.tick(555_000);assert.deepEqual(given.map(([name])=>name),["cursor","antigravity","grok"]);assert.match(given[1][1],/after 10 minutes; antigravity may still be compacting/);
});
