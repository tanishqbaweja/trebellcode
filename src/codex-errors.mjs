// Codex's own errors that say nothing to a person, in words they can act on, for both windows (docs/ui-spec/15-wire.md WIRE-CODEX-02).

// One program at a time writes to a chat. Codex names its lock, or gives up waiting for it.
const ELSEWHERE=/already has an active writer|thread writer coordination lock/i;
export const CODEX_OPEN_ELSEWHERE="This chat is open in another Codex: its app, a terminal or an editor. Only one of them can write to a chat at a time. Close it there, then send again.";

/** An error answer of Codex's as a window gets it: the same answer, or one with plain words and Codex's own kept beside them. */
export function codexErrorAnswer(answer){
  const message=String(answer?.error?.message??"");if(!ELSEWHERE.test(message))return answer;
  const data=answer.error.data&&typeof answer.error.data==="object"&&!Array.isArray(answer.error.data)?answer.error.data:{};
  return {...answer,error:{...answer.error,message:CODEX_OPEN_ELSEWHERE,data:{...data,codexMessage:message}}};
}
