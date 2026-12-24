// A scripted ACP agent over stdio, run by the tests as the harness: it answers from the JSON scenario named by
// TREBELL_ACP_SCENARIO and logs each message it receives, and each answer to a request of its own, to TREBELL_ACP_LOG.
// Scenario: {initialize, sessionNew, prompts:[{steps:[{update} | {notify:{method,params}} | {request:{method,params}} | {wait:ms} | {waitForRelease:true}], stopReason,
// error, hang}]} (hang: the prompt is never answered; waitForRelease with a name in place of true waits for the release of that name, so a
// test can hold one prompt at more than one point);
// result: more of what the prompt is answered with. "$sessionId" in a step is the session's id; a prompt's error is the JSON-RPC error it is answered with after its steps. errors:
// {method: JSON-RPC error} answers that method with the error every time. delays: {method: ms} answers that method that much later.
// live: the errors and delays are read again from the scenario at every request, so a test can change them between two turns, and the
// prompts are counted over every process of the scenario, so one started again goes on with the next.
// signIn: {methodId, env, keepRefusing} plays a signed-out harness: session/new, load and resume answer ACP's auth_required (-32000)
// until an authenticate with methodId arrives, with the variable env set in the agent's own environment when one is named;
// keepRefusing accepts that authenticate and stays signed out. cancels: a prompt that waits for its release ends cancelled on
// session/cancel, as the harnesses do; without it the prompt goes on waiting, as one that does not hear the Stop. sessionUpdates: what the
// harness says of a session as it opens a new one.
import readline from "node:readline";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const config=JSON.parse(readFileSync(process.env.TREBELL_ACP_SCENARIO,"utf8"));
const record=entry=>{if(process.env.TREBELL_ACP_LOG)appendFileSync(process.env.TREBELL_ACP_LOG,JSON.stringify(entry)+"\n")};
const send=message=>process.stdout.write(JSON.stringify(message)+"\n");
let next=1,promptIndex=0,options=Array.isArray(config.sessionNew?.configOptions)?config.sessionNew.configOptions:null;
const cancelled=new Set(),pending=new Map(),SETUPS=new Set(["session/new","session/load","session/resume"]);let signedIn=!config.signIn;
function signIn(message){
  const {methodId,env,keepRefusing}=config.signIn,asked=message.params?.methodId;
  if(asked!==methodId)return {error:{code:-32602,message:"Invalid params",data:{message:`Unknown authentication method: ${asked}`}}};
  if(env&&!process.env[env])return {error:{code:-32000,message:`${env} is not set`}};
  if(!keepRefusing)signedIn=true;
  return {result:{}};
}
function request(method,params){const id="agent-"+(next++);send({jsonrpc:"2.0",id,method,params});return new Promise(resolve=>pending.set(id,resolve))}
const logged=()=>readFileSync(process.env.TREBELL_ACP_LOG,"utf8").split("\n").filter(line=>line.startsWith('{"method":"session/prompt"')).length-1;
async function runPrompt(message){
  const script=(config.prompts||[])[config.live?logged():promptIndex++]||{},sessionId=message.params.sessionId;
  for(const raw of script.steps||[]){
    const step=JSON.parse(JSON.stringify(raw).replaceAll("$sessionId",sessionId));
    if(step.update)send({jsonrpc:"2.0",method:"session/update",params:{sessionId,update:step.update}});
    if(step.notify)send({jsonrpc:"2.0",method:step.notify.method,params:step.notify.params});
    if(step.request)record({reply:step.request.method,message:await request(step.request.method,step.request.params)});
    if(step.wait)await new Promise(resolve=>setTimeout(resolve,step.wait));
    // The test releases this prompt with a marker in its own scenario folder, after it has inspected the open turn. A prompt that waits
    // more than once names each wait, and the marker with it.
    if(step.waitForRelease){
      const marker=process.env.TREBELL_ACP_SCENARIO+".released"+(step.waitForRelease===true?"":"-"+step.waitForRelease);
      while(!existsSync(marker)){
        if(process.stdin.readableEnded||process.stdin.destroyed)return;
        if(config.cancels&&cancelled.has(sessionId)){cancelled.delete(sessionId);return send({jsonrpc:"2.0",id:message.id,result:{stopReason:"cancelled"}})}
        await new Promise(resolve=>setTimeout(resolve,10));
      }
    }
  }
  // hang: the prompt is never answered, as a harness that goes silent leaves it.
  if(script.hang)return;
  send({jsonrpc:"2.0",id:message.id,...(script.error?{error:script.error}:{result:{stopReason:script.stopReason||"end_turn",...script.result}})});
}
readline.createInterface({input:process.stdin,crlfDelay:Infinity}).on("line",line=>{
  let message;try{message=JSON.parse(line)}catch{return}
  record({method:message.method??null,id:message.id??null,params:message.params??null});
  if(message.id!=null&&!message.method){const resolve=pending.get(message.id);pending.delete(message.id);resolve?.(message.error?{error:message.error}:message.result);return}
  if(message.method==="session/cancel")cancelled.add(message.params?.sessionId);
  if(message.id==null)return;
  if(config.live)try{const {errors,delays}=JSON.parse(readFileSync(process.env.TREBELL_ACP_SCENARIO,"utf8"));Object.assign(config,{errors,delays})}catch{}
  // delays: {method: ms} answers each request of that method that much later, as a harness that takes its time over it.
  const delay=Number(config.delays?.[message.method])||0;
  if(delay)setTimeout(()=>answer(message),delay);else answer(message);
});
function answer(message){
  const reply=result=>send({jsonrpc:"2.0",id:message.id,result});
  if(config.errors?.[message.method])return send({jsonrpc:"2.0",id:message.id,error:config.errors[message.method]});
  if(message.method==="authenticate"&&config.signIn)return send({jsonrpc:"2.0",id:message.id,...signIn(message)});
  if(!signedIn&&SETUPS.has(message.method))return send({jsonrpc:"2.0",id:message.id,error:{code:-32000,message:"Authentication required"}});
  if(message.method==="initialize")return reply(config.initialize||{protocolVersion:1,agentCapabilities:{}});
  if(message.method==="session/new"){
    const made={sessionId:"scripted-session",...(config.sessionNew||{}),...(options?{configOptions:options}:{})};
    const told=()=>{for(const update of config.sessionUpdates||[])send({jsonrpc:"2.0",method:"session/update",params:{sessionId:made.sessionId,update}})};
    told();reply(made);return told();
  }
  // A resumed session can report its model list too. As on load, the caller already has its session id.
  if(message.method==="session/resume"&&config.sessionResume?.models)return reply({models:config.sessionResume.models,...(options?{configOptions:options}:{})});
  if(message.method==="session/load"||message.method==="session/resume")return reply(options?{configOptions:options}:{});
  if(message.method==="session/set_config_option"){
    if(options)options=options.map(option=>option.id===message.params.configId?{...option,currentValue:message.params.value}:option);
    return reply({configOptions:options||[]});
  }
  if(message.method==="session/prompt")return void runPrompt(message);
  reply({});
}
