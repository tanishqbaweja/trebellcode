import { withCodexAppServer } from "./codex-account-probe.mjs";
import { JobFailure, JobRefused } from "./jobs.mjs";
import { signInSaid } from "./sign-in-output.mjs";

// Signing in to Codex and out of it through a short app-server of its own in the profile's folder (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01),
// as OpenAI's app-server protocol describes it. Codex opens no page: it says where one is, listens on this computer for the browser that comes
// back from it, and keeps the sign-in itself.

/** How long Codex has to end a sign-in whose address was pasted, before the page is waited for again. */
const CAME_BACK_MS=10_000;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

/**
 * The address a browser ended on, when it is the one that the page of a sign-in was told to come back to: on this computer, at that port and path and
 * for this very sign-in. null for any other.
 */
export function codexReturn(pasted,page){
  let given,told,state;
  try{const {searchParams}=new URL(page);told=new URL(searchParams.get("redirect_uri"));state=searchParams.get("state");given=new URL(String(pasted).trim())}catch{return null}
  const here=({protocol,hostname})=>protocol==="http:"&&["localhost","127.0.0.1"].includes(hostname);
  if(!here(told)||!here(given)||given.port!==told.port||given.pathname!==told.pathname||(state!==null&&given.searchParams.get("state")!==state))return null;
  return `${told.origin}${told.pathname}${given.search}`;
}

/**
 * Signs in for a job (act, jobs.mjs). byCode: with a code to type on the page in place of a browser that comes back. otherWay(change): is given what
 * goes over to that code while the page is waited for; it rejects with Codex's words where Codex gives none.
 */
export function signInToCodex(act,{byCode=false,otherWay=()=>{},fetchImpl=fetch,...server}){
  return withCodexAppServer(server,async({request,heard,takesTime})=>{
    const ends=new Map(),endOf=id=>{if(!ends.has(id)){let resolve;const ended=new Promise(given=>{resolve=given});ends.set(id,{ended,resolve})}return ends.get(id)};
    heard("account/login/completed",({loginId,success,error})=>endOf(loginId).resolve({success:success===true,error}));
    const begin=async code=>{
      const {loginId,authUrl,verificationUrl,userCode}=await request("account/login/start",{type:code?"chatgptDeviceCode":"chatgpt"});
      if(code)return {id:loginId,needs:{open:verificationUrl,show:userCode}};
      return {id:loginId,page:authUrl,needs:{open:authUrl,paste:true,address:true,check:pasted=>{if(!codexReturn(pasted,authUrl))throw new JobRefused("wrong-address","This is not the address the sign-in waits for.",400)}}};
    };
    const cancel=({id})=>request("account/login/cancel",{loginId:id}).catch(()=>{});
    let login=await begin(byCode),waits=null,changed,change=new Promise(resolve=>{changed=resolve}),over=false;
    // From here on it is the person who takes their time.
    takesTime();
    let changing=null;
    otherWay(()=>changing??=(async()=>{
      if(login.needs.show)return;
      const before=login;login=await begin(true);await cancel(before);act.asks(login.needs);changed();change=new Promise(resolve=>{changed=resolve});
    })().finally(()=>{changing=null}));
    try{
      for(;;){
        const now=login;
        if(!waits){act.step("Waiting for the browser");waits=act.ask(now.needs).then(value=>({value}));waits.catch(()=>{})}
        const came=await Promise.race([endOf(now.id).ended,waits,change]);
        if(came&&"success" in came){
          if(!came.success&&now!==login)continue;
          over=true;act.done();if(came.success)return;
          throw new JobFailure(signInSaid(came.error)??"",{code:"refused"});
        }
        if(!came)continue;
        waits=null;if(!now.page)continue;
        act.step("Checking the account");
        // Codex listens there, so the browser's visit is made up for from here. What it answers is a page for the person.
        await fetchImpl(codexReturn(came.value,now.page),{redirect:"manual",signal:AbortSignal.timeout(CAME_BACK_MS)}).then(answer=>answer.body?.cancel(),()=>{});
        await Promise.race([endOf(now.id).ended,pause(CAME_BACK_MS)]);
      }
    }finally{if(!over)await Promise.race([cancel(login),pause(1000)])}
  });
}
/** Signs the profile's folder out. */
export const signOutOfCodex=server=>withCodexAppServer(server,({request})=>request("account/logout"));
