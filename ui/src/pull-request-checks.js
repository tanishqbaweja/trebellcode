// What the Git panel shows of a pull request's checks. Only the panel reads them, so this loads with its chunk, not with the inspector's
// labels, which the Files and Diff tabs, Settings and the Context tab load too.

// A pull request's checks as a person reads them: each one's name and whether it passed, failed, was cancelled, is still pending or
// was skipped, with the host's own word (`detail`, such as TIMED_OUT) kept for its tooltip. GitHub sends check runs (a status, then a
// conclusion once completed) and commit statuses (a state); GitLab sends its pipeline (a status). A run someone cancelled did not
// fail, and GitLab's canceling is one on its way to cancelled; anything else not yet finished is pending.
const CHECK_STATES={SUCCESS:"passed",NEUTRAL:"passed",FAILURE:"failed",FAILED:"failed",ERROR:"failed",TIMED_OUT:"failed",CANCELLED:"cancelled",CANCELED:"cancelled",CANCELING:"cancelled",ACTION_REQUIRED:"failed",STARTUP_FAILURE:"failed",SKIPPED:"skipped",STALE:"skipped"};
export function pullRequestChecks(rollup=[]){
  return (Array.isArray(rollup)?rollup:[]).filter(Boolean).map(check=>{
    const status=String(check.status||"").toUpperCase(),detail=String(status&&status!=="COMPLETED"?status:check.conclusion||check.state||status).toUpperCase();
    return {name:String(check.name||check.context||(check.id!=null?"Pipeline #"+check.id:"Check")),state:CHECK_STATES[detail]||"pending",detail};
  });
}
