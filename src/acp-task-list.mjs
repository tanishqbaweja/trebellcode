import { isAbsolute, relative, resolve } from "node:path";

// The task list an ACP harness keeps with a tool of its own, which is its turn's plan and no step of the turn (docs/ui-spec/15-wire.md
// WIRE-PLAN-01), as the plan ACP itself has (session/update plan) is. It comes as the tool's own list (todos), or, from Antigravity, as a
// checklist in a file of the agent's (task.md, outside the project), which later calls change piece by piece.

const text=value=>typeof value==="string"?value.trim():"";
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const words=entry=>text(entry?.content)||text(entry?.title)||text(entry?.description)||text(entry?.text);
const LIST_TITLE=/\bto-?dos?\b|\btask list\b|^(?:write|update|set)[\s_]?(?:todos|tasks)$/i;
const STATUS=new Map(Object.entries({completed:"completed",done:"completed",complete:"completed",in_progress:"in_progress",inProgress:"in_progress",doing:"in_progress",active:"in_progress"}));
function givenList(frame){
  const input=record(frame.rawInput);if(!input)return null;
  const list=Array.isArray(input.todos)?input.todos:Array.isArray(input.tasks)&&LIST_TITLE.test(text(frame.title))?input.tasks:null;
  if(!list||!list.every(entry=>record(entry)&&words(entry)))return null;
  return list.filter(entry=>entry.status!=="cancelled").map(entry=>({content:words(entry),status:STATUS.get(entry.status)??"pending"}));
}

const CHECK=/^\s*[-*]\s+\[([ xX/~-])\]\s+(.+?)\s*$/,MARKS={x:"completed",X:"completed","/":"in_progress","~":"in_progress","-":"in_progress"};
const checklist=value=>value.split(/\r?\n/).flatMap(line=>{const [,mark,content]=CHECK.exec(line)??[];return content?[{content,status:MARKS[mark]??"pending"}]:[]});
const outside=(path,cwd)=>{const from=relative(resolve(cwd||"."),resolve(cwd||".",path));return isAbsolute(from)||from.startsWith("..")};

/**
 * One session's list. take(id, frame) reads a tool call's frame, and answers null for a call that is not about the list, or one that failed.
 * Of a call about it: steps, the plan's when the frame changed them, else null, and shown, whether the call was seen as something else
 * before, so that its step is there already.
 */
export class AcpTaskList{
  #written="";#told="";#others=new Set();
  constructor({runtime="",cwd=""}={}){this.runtime=runtime;this.cwd=cwd}
  take(id,frame){
    const steps=frame?.status==="failed"?null:givenList(frame??{})??this.#checklist(frame??{});
    if(!steps){this.#others.add(id);return null}
    const told=JSON.stringify(steps),changed=steps.length>0&&told!==this.#told;if(changed)this.#told=told;
    return {steps:changed?steps:null,shown:this.#others.has(id)};
  }
  #checklist(frame){
    if(this.runtime!=="antigravity")return null;
    const input=record(frame.rawInput)??{},diff=(Array.isArray(frame.content)?frame.content:[]).find(entry=>entry?.type==="diff"),path=text(diff?.path)||text(input.TargetFile);
    if(!/(?:^|[\\/])task\.md$/i.test(path)||!outside(path,this.cwd))return null;
    const before=[diff?.oldText,input.TargetContent].find(value=>typeof value==="string"&&value)??"",after=[diff?.newText,input.CodeContent,input.ReplacementContent].find(value=>typeof value==="string")??"";
    // Every frame of a call brings its change again, which is made once. A piece that is not in what was written before is of a list this
    // session never saw, and what it says is all that is known.
    if(before&&this.#written.includes(before))this.#written=this.#written.replace(before,()=>after);
    else if(after&&!(before&&this.#written.includes(after)))this.#written=after;
    return checklist(this.#written);
  }
}
