import { redactSecretText } from "./secret-redactor.mjs";

// The plan a turn keeps (WIRE-PLAN-01): the last one its harness gave, in its own words, bounded and without secrets.
const PLAN_STEPS=200,PLAN_STEP_CHARS=4000;
const PLAN_STATUSES=new Set(["pending","inProgress","completed","cancelled","failed"]);
export function keptPlanSteps(plan=[],env=process.env){
  return plan.slice(0,PLAN_STEPS).map(({step,status,priority,format})=>({
    text:redactSecretText(String(step??""),{environment:env}).slice(0,PLAN_STEP_CHARS),status:PLAN_STATUSES.has(status)?status:"pending",
    ...(["high","medium","low"].includes(priority)?{priority}:{}),...(format?{format:String(format)}:{}),
  })).filter(step=>step.text.trim());
}
