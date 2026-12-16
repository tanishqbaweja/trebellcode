// The task a message's repository context is asked for: the message itself, or, for a message that only continues the last task
// ("continue", "fix it", "yes"), that task with the message as its follow-up. The anchor is the task a later continuation looks back
// to. The server's submit asks for a send's context with it (src/turn-submit.mjs); the classic window keeps the same rule in
// ui/src/context-task.js, which loads with its lazy turn-support chunk, and tests/turn-submit-record.test.mjs holds the two to one
// answer.
const CONTINUATION=/^(?:continue\b.*|keep going\b.*|go on\b.*|carry on\b.*|proceed\b.*|next\b.*|same\b.*|do (?:it|that|this)\b.*|finish (?:it|that|this)\b.*|fix (?:it|that|this)\b.*|try again\b.*|retry\b.*|yes\b.*|yep\b.*|ok\b.*|okay\b.*)$/i;

export function contextTaskText(currentTask,previousTask=""){
  const current=String(currentTask||"").trim(),previous=String(previousTask||"").trim();
  if(!current)return previous;
  if(!previous||!CONTINUATION.test(current))return current;
  return `Previous task: ${previous}\nCurrent follow-up: ${current}`;
}

export function contextTaskAnchor(currentTask,previousTask=""){
  const current=String(currentTask||"").trim(),previous=String(previousTask||"").trim();
  if(!current)return previous;
  return previous&&CONTINUATION.test(current)?previous:current;
}
