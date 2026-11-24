// A Windows terminal's exit is reported once its console's output has stayed idle a tenth of a second after its program exited, and no
// sooner than a quarter of a second after that exit, not node-pty's second (shortenWindowsExitWait). A stand-in for node-pty 1.1.0's
// Windows agent runs on a clock of the test's own, whose timers fire only when the test says: no terminal is started.
import test from "node:test";
import assert from "node:assert/strict";
import { EXIT_IDLE_MS, EXIT_MIN_MS, shortenWindowsExitWait } from "../src/windows-pty-exit.mjs";

// Timers that wait for the test: fire("timeout") runs the timeouts set so far, fire("turn") the callbacks set for the event loop's next
// turn; pending lists what waits, in the order it was set, a timeout by its milliseconds. Its time stands still, at what at(ms) sets.
function testClock(){
  const pending=new Map();let next=1,time=0;
  const add=(kind,fn,ms=null)=>{const id=next++;pending.set(id,{kind,fn,ms});return id};
  return {
    timers:{setTimeout:(fn,ms)=>add("timeout",fn,ms),clearTimeout:id=>{pending.delete(id)},setImmediate:fn=>add("turn",fn),now:()=>time},
    at(ms){time=ms},
    fire(kind){for(const [id,entry] of [...pending])if(entry.kind===kind){pending.delete(id);entry.fn()}},
    get pending(){return [...pending.values()].map(entry=>entry.kind==="timeout"?entry.ms:"turn")},
  };
}
// node-pty 1.1.0's Windows agent as far as a terminal's end goes (lib/windowsPtyAgent.js), on the test's clock: the program's exit
// (_$onProcessExit) starts its wait for the end of the output, a second, which each later chunk of output starts again through the
// agent, and the close of its output pipe (_cleanUpProcess, counted) is what reports the terminal's exit.
class FakeAgent{
  constructor(clock,{useConpty=true,useConptyDll=false}={}){Object.assign(this,{clock,_useConpty:useConpty,_useConptyDll:useConptyDll,_closeTimeout:null,dataListeners:[],closes:0})}
  _$onProcessExit(exitCode){
    this._exitCode=exitCode;
    if(this._useConptyDll)return;
    this._flushDataAndCleanUp();this.dataListeners.push(()=>this._flushDataAndCleanUp());
  }
  // A chunk of the console's output read from the agent's pipe.
  output(){for(const listener of this.dataListeners)listener()}
  _flushDataAndCleanUp(){
    if(this._useConptyDll)return;
    if(this._closeTimeout)this.clock.timers.clearTimeout(this._closeTimeout);
    this._closeTimeout=this.clock.timers.setTimeout(()=>this._cleanUpProcess(),1000);
  }
  _cleanUpProcess(){if(!this._useConptyDll)this.closes++}
}
function terminal(agentOptions){
  const clock=testClock(),term={consoleClosed:false};term._agent=new FakeAgent(clock,agentOptions);
  return {clock,term,agent:term._agent,installed:shortenWindowsExitWait(term,{timers:clock.timers})};
}

test("a terminal's program that exits is reported ended once its output has been idle a tenth of a second, and no sooner than a quarter of a second after its exit, not node-pty's second",()=>{
  const {clock,agent,installed}=terminal();
  agent._$onProcessExit(0);
  assert.deepEqual(clock.pending,[EXIT_MIN_MS],"the window from the program's exit runs a quarter of a second, where node-pty waits a second");
  // A machine under load gave a program's last output up to 119 ms after its exit.
  clock.at(119);agent.output();
  assert.deepEqual(clock.pending,[EXIT_MIN_MS-119],"output soon after the exit starts the window again, which still ends a quarter of a second after the exit, and only one waits");
  clock.at(EXIT_MIN_MS-20);agent.output();
  assert.deepEqual(clock.pending,[EXIT_IDLE_MS],"output near the end of that quarter of a second starts a window of a tenth of a second, which ends after it");
  clock.fire("timeout");
  assert.deepEqual([clock.pending,agent.closes],[["turn"],0],"the window's end waits one more turn, for output already in the pipe");
  clock.fire("turn");
  assert.equal(agent.closes,1,"then the pipe closes, which reports the exit");
  assert.equal(installed,true);
});

test("output a held-up event loop reads after the window ended keeps the pipe open, and a window of its own waits",()=>{
  const {clock,agent}=terminal();
  agent._$onProcessExit(0);
  clock.at(EXIT_MIN_MS);clock.fire("timeout");
  // The event loop was held up past the window, so output waiting in the pipe is read in the turn before the close's.
  clock.at(EXIT_MIN_MS+30);agent.output();
  clock.fire("turn");
  assert.deepEqual([agent.closes,clock.pending],[0,[EXIT_IDLE_MS]],"the window that ended does not close the pipe, and a new one waits");
  clock.fire("timeout");clock.fire("turn");
  assert.equal(agent.closes,1);
});

test("a console Trebell closes keeps node-pty's own second, also when it is closed while a window runs",()=>{
  // Closed before its program exits, as Stop and a closed tab close it.
  const closed=terminal();
  closed.term.consoleClosed=true;
  closed.agent._$onProcessExit(0);closed.agent.output();
  assert.deepEqual(closed.clock.pending,[1000],"node-pty's own second, for the programs still ending on the console, from its last output");
  closed.clock.fire("timeout");
  assert.equal(closed.agent.closes,1);
  // Closed while a window runs, with no output after it: the window's end starts node-pty's own second instead of closing the pipe.
  const during=terminal();
  during.agent._$onProcessExit(0);during.term.consoleClosed=true;
  during.clock.fire("timeout");during.clock.fire("turn");
  assert.deepEqual([during.agent.closes,during.clock.pending],[0,[1000]],"closed while a window ran");
  during.clock.fire("timeout");
  assert.equal(during.agent.closes,1);
  // Closed after a window ended, with output read before the close's turn: that output starts node-pty's own second.
  const after=terminal();
  after.agent._$onProcessExit(0);after.clock.fire("timeout");
  after.term.consoleClosed=true;after.agent.output();
  after.clock.fire("turn");
  assert.deepEqual([after.agent.closes,after.clock.pending],[0,[1000]],"closed as a window ended");
});

test("an agent that is not ConPTY's through node-pty's own pipe, or not laid out as node-pty's, keeps node-pty's wait",()=>{
  for(const [shows,options] of [["winpty",{useConpty:false}],["ConPTY's DLL, which closes the pipe itself",{useConpty:true,useConptyDll:true}]]){
    const {installed,agent}=terminal(options);
    assert.deepEqual([installed,Object.hasOwn(agent,"_flushDataAndCleanUp")],[false,false],shows);
  }
  assert.equal(shortenWindowsExitWait({_agent:{_useConpty:true,_useConptyDll:false}}),false,"an agent without node-pty 1.1.0's methods");
  assert.equal(shortenWindowsExitWait({}),false,"a terminal with no agent, as off Windows");
});
