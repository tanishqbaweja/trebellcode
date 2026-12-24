// Why a Codex app-server stopped, in its own words: the line of what it wrote to stderr that says what went wrong. A Codex that fails
// prints "Error: ..." (its main returning an error) or "thread 'main' panicked at ...", and a launcher in front of it (a Node script,
// cmd.exe) can follow that with stack frames or a line that only gives the exit code, so the last line was often one of those.
// stderr: the server's log entries ({stream, text}, startAppServer's logs) or the text itself.

// Lines that say nothing of why: Trebell's own note of the exit, Codex's warnings, a stack frame, Rust's hint about backtraces, and a
// launcher's summary of the exit code.
const NOISE=[/^(?:remote )?app-server exited /,/^WARNING\b/,/^at\s/,/^note: run with `RUST_BACKTRACE/,/\bexit(?:ed)?(?: with)? (?:code|status)\s*-?\d+\.?$/i];
// A line that says what failed: one whose first word, before its colon (or a bracketed code), is "fatal" or a kind of error
// ("Error", "TypeError", "error"), or a panic.
function saysWhy(line){
  if(/panicked at/.test(line))return true;
  const head=/^([A-Za-z_]+)(?:\s?\[[^\]]*\])?:\s*\S/.exec(line)?.[1]?.toLowerCase();
  return head==="fatal"||Boolean(head?.endsWith("error"));
}

export function codexStopReason(stderr,{maxChars=300}={}){
  const text=Array.isArray(stderr)?stderr.filter(entry=>entry?.stream==="stderr").map(entry=>String(entry.text??"")).join(""):String(stderr??"");
  const lines=text.split(/\r?\n/).map(line=>line.replace(/\s+/g," ").trim()).filter(line=>line&&!NOISE.some(pattern=>pattern.test(line)));
  const line=lines.findLast(saysWhy)||lines.at(-1);
  if(!line)return null;
  const said=line.replace(/^Error:\s*/,"");
  return said.length>maxChars?said.slice(0,maxChars-3)+"...":said;
}

// Why one of the person's hooks stopped a Codex turn, from Codex's hook/completed for its run (status "stopped"): the event it ran on,
// whose hook it is (its source) and what it said when it stopped the turn (its "stop" entries), so the turn does not end without a
// word of why. A source the person would not look under by name is given as Codex names it.
const HOOK_OWNERS={user:"Your",project:"The project's",plugin:"A plugin's"};
/** A run of a Codex hook by whose it is and what it ran on: "The project's PreToolUse hook". */
export function codexHookName(run){
  const event=String(run?.eventName||"").trim(),source=String(run?.source||"").trim();
  return (HOOK_OWNERS[source]||"A")+(event?" "+event[0].toUpperCase()+event.slice(1):"")+" hook"+(source&&!HOOK_OWNERS[source]&&source!=="unknown"?" ("+source.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase()+")":"");
}
export function codexHookStopText(run,{maxChars=600}={}){
  const said=(Array.isArray(run?.entries)?run.entries:[]).filter(entry=>entry?.kind==="stop").map(entry=>String(entry.text??"").replace(/\s+/g," ").trim()).filter(Boolean).join(" ");
  const text=codexHookName(run)+" stopped this turn"+(said?": "+said:".");
  return text.length>maxChars?text.slice(0,maxChars-3)+"...":text;
}

// An MCP server Codex could not start for a thread (its mcpServer/startupStatus/updated, status "failed"), in the thread's words:
// which server, Codex's error, and that its tools are missing, so the person is not left guessing why the agent never used them. Another
// harness's says the same way that it needs a sign-in (signInRequired), which may be its first (mcp-server-news.mjs).
export function codexMcpStartFailureText({name=null,error=null,failureReason=null}={}){
  const server=String(name??"").trim(),said=String(error??"").replace(/\s+/g," ").trim().replace(/\.+$/,"").slice(0,400);
  const again=failureReason==="reauthenticationRequired",why=again||failureReason==="signInRequired"?"it needs you to sign in to it"+(again?" again":"")+(said?" ("+said+")":""):said;
  return (server?`The MCP server "${server}"`:"An MCP server")+" did not start"+(why?": "+why:"")+". Its tools are not available in this thread.";
}

// What became of a thread's own Codex app-server that died, in the thread's words: how it ended, what it wrote of why, and the turn that
// ended with it. The window shows it as it is (trebellAppServerExit's message).
export function codexAppServerExitText({code=null,signal=null,reason=null,turnRunning=false}={}){
  const how=signal?"was stopped by "+signal:Number.isInteger(code)?"exited with code "+code:"exited";
  return "The Codex app-server running this thread "+how+(reason?` after it wrote "${reason}"`:"")+(turnRunning?", so the turn that was running ended":"")+". Trebell started it again.";
}
