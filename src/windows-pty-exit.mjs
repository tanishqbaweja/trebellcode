// How long the output of a terminal's console may stay idle after its program has exited before the terminal's exit is reported.
export const EXIT_IDLE_MS=100;
// The least time from a program's exit to the report of its terminal's exit, however soon its output goes idle: on a machine under
// load (40 busy threads) a program's last output came up to 119 ms after its exit, past a window of a tenth of a second from it.
export const EXIT_MIN_MS=250;

// node-pty on Windows reports a terminal's exit when its console's output pipe closes. ConPTY does not close that pipe when the
// program exits, so node-pty's agent closes it itself once the output has stayed idle for a second (its _flushDataAndCleanUp, which
// it calls through the agent when the program exits and again at each later chunk of output). A program's last output follows its
// exit within some tens of milliseconds, a little over a hundred under load, so that second only made every finished command (a
// project action, a worktree's setup, a sign-in) show as running a second longer. This gives the terminal's own agent a window of
// idleMs instead, from the program's exit and from each later chunk of output, that ends no sooner than minMs after the exit, and
// leaves node-pty itself as it is. A window that ends closes the pipe only after one more turn of the event loop and only if it is
// still the agent's latest: output already waiting in the pipe, which a held-up event loop has not read yet, is read in that turn
// and opens a window of its own. A console Trebell closes itself (term.consoleClosed, terminal-worker.mjs closeConsole) keeps
// node-pty's own second, also when it is closed while a window runs: the programs on it may still be ending and writing. An agent
// that is not ConPTY's through node-pty's own pipe (winpty, or ConPTY's DLL, which closes the pipe itself), or one not laid out as
// node-pty 1.1.0's, is left as it is. timers: the timer functions it uses and its clock (now), which a test gives as its own.
// Answers whether the agent got the window.
export function shortenWindowsExitWait(term,{idleMs=EXIT_IDLE_MS,minMs=EXIT_MIN_MS,timers={setTimeout,clearTimeout,setImmediate,now:()=>performance.now()}}={}){
  const agent=term?._agent;
  if(agent?._useConpty!==true||agent._useConptyDll!==false||typeof agent._flushDataAndCleanUp!=="function"||typeof agent._cleanUpProcess!=="function")return false;
  const ownWait=agent._flushDataAndCleanUp;
  // When the program exited: node-pty's agent asks for its wait first then.
  let exitedAt=null;
  agent._flushDataAndCleanUp=function(){
    if(term.consoleClosed)return ownWait.call(this);
    if(this._closeTimeout)timers.clearTimeout(this._closeTimeout);
    const now=timers.now();exitedAt??=now;
    const window=timers.setTimeout(()=>timers.setImmediate(()=>{
      if(this._closeTimeout!==window)return;
      if(term.consoleClosed)return ownWait.call(this);
      this._cleanUpProcess();
    }),Math.max(idleMs,exitedAt+minMs-now));
    this._closeTimeout=window;
  };
  return true;
}
