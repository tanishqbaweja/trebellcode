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

// What became of a thread's own Codex app-server that died, in the thread's words: how it ended, what it wrote of why, and the turn that
// ended with it. The window shows it as it is (trebellAppServerExit's message).
export function codexAppServerExitText({code=null,signal=null,reason=null,turnRunning=false}={}){
  const how=signal?"was stopped by "+signal:Number.isInteger(code)?"exited with code "+code:"exited";
  return "The Codex app-server running this thread "+how+(reason?` after it wrote "${reason}"`:"")+(turnRunning?", so the turn that was running ended":"")+". Trebell started it again.";
}
