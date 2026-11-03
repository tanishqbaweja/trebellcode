import { verificationStepWords } from "../../src/verification-step-words.mjs";
import { automaticVerificationContinuationSupported } from "./auto-verification-continuation.js";

export { verificationStepWords };

export function wait(ms){return new Promise(resolve=>setTimeout(resolve,ms))}

export async function requestTurnVerificationPlan({request,threadId,turnId,retries=3,sleep=wait}={}){
  if(typeof request!=="function")throw new Error("Verification planner request function is required.");
  const thread=String(threadId||"").trim(),turn=String(turnId||"").trim();
  if(!thread||!turn)return null;
  let result=null;
  for(let attempt=0;attempt<=Math.max(0,Number(retries)||0);attempt++){
    result=await request("/api/verification/plan-turn",{method:"POST",body:{threadId:thread,turnId:turn}});
    if(result?.supported!==false||result?.reason!=="checkpoint_unavailable"||attempt>=retries)return result;
    await sleep(100*(attempt+1));
  }
  return result;
}

// The row shows the assessment made when the turn ended. Checks the turn already ran count toward it, so a turn that ran them
// reads as verified or failed rather than as a plan still waiting; a check turn whose check was not allowed (stopped) names no next
// check. A next check names what it checks (its id is the planner's own): "next:" when Trebell runs it in a check turn of its own,
// "left to you:" when no check turn takes it (a review of the changes, a browser or visual check). It comes once the turn has ended,
// as a notice of that turn after its steps (notice 2): it reads on the turn's own card, after the steps it judged (App's sealLiveTurn).
export function verificationPlanEvent(result,turnId){
  if(!result?.record)return null;
  const assessment=result.record.assessment||{},summary=assessment.summary||{},count=key=>Math.max(0,Number(summary[key])||0),required=count("required");
  const risk=String(result.record.risk||assessment.risk||result.record.plan?.risk||"unknown");
  const nextStep=result.nextAction?.nextStep,nextId=nextStep?.id?String(nextStep.id):null,next=result.stopped?" · checking stopped":nextId?(automaticVerificationContinuationSupported(result)?" · next: ":" · left to you: ")+verificationStepWords(nextStep):"";
  const checks=n=>`${n} required check${n===1?"":"s"}`,outcome=String(assessment.status||result.record.status||"");
  const row=outcome==="verified"?{title:`Verified · ${risk} risk · ${required?checks(required)+" passed":"no required checks"}`,status:"done"}
    :outcome==="failed"?{title:`Verification failed · ${risk} risk · ${count("failed")} of ${checks(required)} failed`,status:"failed"}
    :outcome==="blocked"?{title:`Verification blocked · ${risk} risk · ${count("blocked")} of ${checks(required)} blocked${next}`,status:"warning"}
    :{title:`Verification planned · ${risk} risk · ${checks(required)}${count("passed")?` · ${count("passed")} passed`:""}${next}`,status:"incomplete"};
  const turn=turnId||result.record.turnId;
  return {
    id:"verification-plan-"+String(turn||Date.now()),
    kind:"verification",
    ...row,
    ...(turn?{turnId:String(turn),notice:2}:{}),
    raw:{recordId:result.record.id||null,rootRecordId:result.rootRecordId||null,risk,required,outcome:outcome||null,nextAction:result.nextAction?.action||null,nextStepId:nextId,changedPaths:result.changedPaths||[]},
  };
}

// A check turn's reading (event, of a chain whose first record is raw.rootRecordId) settles the plan rows its chain's earlier turns
// still show as waiting: each reads as the chain now stands, and once it is decided, that it was checked after that turn. The same
// rows when none changes.
export function settledPlanRows(rows,event){
  const root=event?.raw?.rootRecordId;if(!root||!Array.isArray(rows))return rows;
  let next=null;
  rows.forEach((row,index)=>{
    if(row?.kind!=="verification"||row.id===event.id||row.status!=="incomplete"||!String(row.id).startsWith("verification-plan-")||(row.raw?.recordId!==root&&row.raw?.rootRecordId!==root))return;
    (next??=rows.slice())[index]={...row,title:event.title+(event.status==="incomplete"?"":" · checked after this turn"),status:event.status};
  });
  return next||rows;
}
