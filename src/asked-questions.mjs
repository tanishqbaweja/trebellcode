import { attachmentName, readableTextNote } from "./attachment-line.mjs";
import { SETTLED_ITEM_STATUSES } from "./item-status.mjs";

// What an agent asked the person in a turn and what they answered, as the thread keeps it (docs/ui-spec/05-requests.md REQUEST-KEPT-01):
// one shape for every harness, made from the questions their card was asked with and the answers a window gave. The card itself goes once
// it is answered, and most harnesses keep neither the choices nor the words, so without this nobody can look up later why the agent went
// the way it did.

// An agent can ask pages. What the thread keeps of one request is bounded.
const MOST=Object.freeze({questions:20,words:4000,options:50,label:400,said:20_000});
const list=value=>Array.isArray(value)?value:[];
const cut=(value,most)=>{const words=String(value??"").trim();return words.length>most?words.slice(0,most)+"…":words};
const choiceOf=option=>typeof option==="string"?{label:option,value:option}:{label:String(option?.label??""),value:String(option?.value||option?.label||"")};

// The files of an answer come as text of their own, under this line (ui-next/src/requests/question-sheet.ts, ui/src/App.jsx).
const FILES="Attached files:\n",TEXT_FILE=readableTextNote("\0").slice(0,-1);
const fileNames=value=>value.slice(FILES.length).split("\n").filter(line=>line.startsWith("- ")).map(line=>cut(attachmentName(line.slice(2).split(TEXT_FILE)[0]),MOST.label));

const answersOf=value=>(Array.isArray(value)?value:Array.isArray(value?.answers)?value.answers:value==null?[]:[value]).map(String).filter(words=>words.trim());

function kept(question,values){
  const picked=[],others=[],said=[],files=[],left=[...values],secret=question?.secret===true;
  for(const option of list(question?.options).slice(0,MOST.options)){
    const {label,value}=choiceOf(option),at=left.indexOf(value);if(!label)continue;
    if(at>=0)left.splice(at,1);
    (at>=0?picked:others).push(cut(label,MOST.label));
  }
  // What the person typed where a secret was asked for is kept nowhere: only that they answered.
  if(!secret)for(const value of left)if(value.startsWith(FILES))files.push(...fileNames(value));else said.push(value);
  return {
    header:cut(question?.header,MOST.label),question:cut(question?.question,MOST.words),answered:values.length>0,
    picked,others,said:cut(said.join("\n"),MOST.said),files,...(secret?{secret:true}:{}),
  };
}

/**
 * The questions of one request as their thread keeps them, with the answers a window gave: by question id, each its choices' values, the
 * person's own words and the files they attached. answers: undefined while the card waits, null once it went away unanswered.
 */
export function askedQuestions(questions,answers=undefined){
  const given=list(questions).slice(0,MOST.questions).map(question=>kept(question,answersOf(answers?.[question?.id])));
  return {state:given.some(question=>question.answered)?"answered":answers===undefined?"waiting":"unanswered",questions:given};
}

/** The kept questions of a call that failed although the person answered: why their answer did not reach the agent (note). */
export function answerNotTaken(asked,why){
  if(asked?.state!=="answered"||asked.note)return asked;
  return {...asked,note:cut(why,500)||"The agent did not get this answer."};
}

/** The answers as the person's own message to their agent, each under the question it answers, or "" for none. */
export function answerMessage(questions,answers){
  return list(questions).map(question=>{
    const labels=new Map(list(question?.options).map(choiceOf).map(({label,value})=>[value,label])),given=answersOf(answers?.[question?.id]).map(value=>labels.get(value)??value);
    return given.length?`${question.question}\n${given.join("\n")}`:"";
  }).filter(Boolean).join("\n\n");
}

/** The kept questions as the timeline has them, from the stored item that holds them. A turn that ended, or a Trebell that stopped, answers none. */
export const questionItem=({id,status,asked})=>({type:"question",id,...asked,...(asked.state==="waiting"&&SETTLED_ITEM_STATUSES.has(status)?{state:"unanswered"}:{})});

const firstLine=words=>words.split("\n").find(line=>line.trim())?.trim()||"";
const answerWords=({answered,secret,picked,said,files})=>!answered?"Not answered":secret?"Answered":[picked.join(", "),said,files.length?`Attached: ${files.join(", ")}`:""].filter(Boolean).join("\n");
/**
 * The stored item of questions whose harness shows no call for them. The classic card shows it as a finished call of the harness's own,
 * by its title and its text (textOutput), as it shows the harness's notices.
 */
export function storedQuestion(id,asked){
  const {state,questions}=asked;
  return {
    type:"dynamicToolCall",id,namespace:"agent",tool:questions.length===1?`Asked: ${firstLine(questions[0].question)||questions[0].header}`:`Asked ${questions.length} questions`,
    arguments:null,status:state==="waiting"?"inProgress":"completed",contentItems:null,success:state==="waiting"?null:true,textOutput:true,
    rawOutput:state==="waiting"?"":questions.map(question=>`${question.question}\n${answerWords(question)}`).join("\n\n"),asked,
  };
}
