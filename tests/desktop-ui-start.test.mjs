import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { watchClassicCommit, watchFirstFrame } from "../desktop/ui-start.mjs";

// The page's load, its process and the clock can all report the same failure. Only the first may send the window back.
function start(t,limit){
  t.mock.timers.enable({apis:["setTimeout"]});
  const contents=new EventEmitter(),reasons=[];
  contents.isDestroyed=()=>false;
  const watch=watchFirstFrame(contents,reason=>reasons.push(reason),limit);
  return {watch,contents,reasons,tick:ms=>t.mock.timers.tick(ms)};
}

test("DESKTOP-WATCH-01: the first frame has 15 seconds from the start, not from the end of the load",t=>{
  const {contents,reasons,tick,watch}=start(t);
  tick(14_999);
  contents.emit("did-navigate",{},"http://127.0.0.1/next/",200);
  contents.emit("did-fail-load",{},-2,"failed","about:blank",false);
  assert.deepEqual(reasons,[],"a failed subframe is not the page");
  tick(1);
  assert.match(reasons[0],/first frame/i);
  contents.emit("render-process-gone",{},{reason:"crashed"});
  watch.loadFailed();
  assert.equal(reasons.length,1);
  assert.deepEqual(contents.eventNames(),[]);
});

test("DESKTOP-WATCH-01: after a draw at one second, a later page failure or renderer loss is not a startup failure",t=>{
  const {contents,reasons,tick,watch}=start(t);
  tick(1_000);
  watch.stop();
  tick(19_000);
  contents.emit("did-navigate",{},"http://127.0.0.1/next/",503);
  contents.emit("render-process-gone",{},{reason:"crashed"});
  watch.loadFailed();
  assert.deepEqual(reasons,[]);
  assert.deepEqual(contents.eventNames(),[]);
});

test("DESKTOP-WATCH-01: a failed main load ends the watch at once, a window closed while loading needs no recovery",t=>{
  const {contents,reasons,watch,tick}=start(t,"2000");
  contents.emit("did-fail-load",{},-2,"failed","http://127.0.0.1/next/",true);
  assert.match(reasons[0],/load/i);
  watch.loadFailed();
  const closed=new EventEmitter();
  const closing=watchFirstFrame(closed,reason=>reasons.push(reason));
  closed.emit("destroyed");
  closing.loadFailed();
  tick(20_000);
  assert.equal(reasons.length,1);
  assert.deepEqual(closed.eventNames(),[]);
});

test("DESKTOP-WATCH-01: only a stuck outgoing renderer gets one retry, never a committed page still loading its assets",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const retries=[];
  function leaving(){
    const contents=Object.assign(new EventEmitter(),{
      mainFrame:{},isDestroyed:()=>false,isCrashed:()=>false,
      forcefullyCrashRenderer(){this.emit("render-process-gone",{},{reason:"crashed"})},
    });
    watchClassicCommit(contents,()=>retries.push(contents));
    contents.emit("did-start-navigation",{isMainFrame:true,isSameDocument:false,url:"http://127.0.0.1/"});
    return contents;
  }
  const stuck=leaving(),classic=leaving(),later=leaving(),closed=leaving(),gone=leaving(),changed=leaving();
  t.mock.timers.tick(999);
  assert.deepEqual(retries,[]);
  classic.emit("did-navigate",{},"http://127.0.0.1/",200);
  later.emit("did-navigate",{},"http://127.0.0.1/next/",200);
  closed.emit("destroyed");
  gone.emit("render-process-gone",{},{reason:"crashed"});
  changed.mainFrame={};
  t.mock.timers.tick(1);
  assert.equal(retries[0],stuck);
  t.mock.timers.tick(20_000);
  assert.equal(retries.length,1);
  for(const contents of [stuck,classic,later,closed,gone,changed])assert.deepEqual(contents.eventNames(),[]);
});

test("DESKTOP-WATCH-01: the retry waits for the blocked process to exit and cannot displace a later page",t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  const replacing=[],retries=[];
  function leaving(){
    const contents=Object.assign(new EventEmitter(),{
      mainFrame:{},isDestroyed:()=>false,isCrashed:()=>false,current:true,
      forcefullyCrashRenderer(){replacing.push(this)},
    });
    watchClassicCommit(contents,()=>retries.push(contents),()=>contents.current);
    return contents;
  }
  const stuck=leaving(),later=leaving(),closed=leaving(),quitting=leaving(),otherWindow=leaving();
  quitting.current=false;
  t.mock.timers.tick(1_000);
  assert.deepEqual(retries,[],"a load before the old renderer exits goes to the blocked process");
  assert.deepEqual(replacing,[stuck,later,closed,otherWindow]);
  later.emit("did-navigate",{},"http://127.0.0.1/",200);
  closed.emit("destroyed");
  otherWindow.current=false;
  for(const contents of [stuck,later,closed,quitting,otherWindow]){
    contents.emit("render-process-gone",{},{reason:"crashed"});
    contents.emit("render-process-gone",{},{reason:"crashed"});
    assert.deepEqual(contents.eventNames(),[]);
  }
  assert.deepEqual(retries,[stuck]);
});
