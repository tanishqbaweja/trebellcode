// How long the output of a terminal's console may stay idle after its program has exited before the terminal's exit is reported.
export const EXIT_IDLE_MS=100;

// node-pty on Windows reports a terminal's exit when its console's output pipe closes. ConPTY does not close that pipe when the
// program exits, so node-pty's agent closes it itself once the output has stayed idle for a second (its _flushDataAndCleanUp, which
// it calls through the agent when the program exits and again at each later chunk of output). A program's last output follows its
// exit within some tens of milliseconds, so that second only made every finished command (a project action, a worktree's setup, a
// sign-in) show as running a second longer. This gives the terminal's own agent a window of idleMs instead, from the program's exit
// and from each later chunk of output, and leaves node-pty itself as it is. A window that ends closes the pipe only after one more
// turn of the event loop and only if it is still the agent's latest: output already waiting in the pipe, which a held-up event loop
// has not read yet, is read in that turn and opens a window of its own. A console Trebell closes itself (term.consoleClosed,
// terminal-worker.mjs closeConsole) keeps node-pty's own second, also when it is closed while a window runs: the programs on it may
// still be ending and writing. An agent that is not ConPTY's through node-pty's own pipe (winpty, or ConPTY's DLL, which closes the
// pipe itself), or one not laid out as node-pty 1.1.0's, is left as it is. timers: the timer functions it uses, which a test gives
// as its own. Answers whether the agent got the window.
export function shortenWindowsExitWait(term,{idleMs=EXIT_IDLE_MS,timers={setTimeout,clearTimeout,setImmediate}}={}){
  const agent=term?._agent;
  if(agent?._useConpty!==true||agent._useConptyDll!==false||typeof agent._flushDataAndCleanUp!=="function"||typeof agent._cleanUpProcess!=="function")return false;
  const ownWait=agent._flushDataAndCleanUp;
  agent._flushDataAndCleanUp=function(){
    if(term.consoleClosed)return ownWait.call(this);
    if(this._closeTimeout)timers.clearTimeout(this._closeTimeout);
    const window=timers.setTimeout(()=>timers.setImmediate(()=>{
      if(this._closeTimeout!==window)return;
      if(term.consoleClosed)return ownWait.call(this);
      this._cleanUpProcess();
    }),idleMs);
    this._closeTimeout=window;
  };
  return true;
}
