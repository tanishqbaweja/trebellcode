// A stand-in for the Codex program, run as a process of its own the way Trebell runs Codex: `app-server --listen ws://127.0.0.1:<port>`. It
// keeps its threads in files, which every process of one test shares, as Codex's do. A connection hears a thread once it started or
// resumed it there; the requests a turn makes go to every one that hears it, under one id, and the first answer counts.
//
// Its first argument names the test's folder (a harness's process gets none of the test's environment): scenario.json (see codexWorld in codex-world.mjs), threads/, requests.log (what each process was
// asked) and answers.log (what its requests were answered). A step {wait: name} goes on once the file release-<name> is there.
//
// It signs in as Codex does (scenario.signIn): the browser comes back to an address on this computer with the state its page was given, or a code is
// typed on the page, which the file release-code-typed says. The account is kept in its CODEX_HOME, apart from any real Codex's file, and signins.log
// says what was asked for, by which home. account: whom it signs in; refuses: why it cannot begin; noCodes: it has no codes to type.
import { createServer } from "node:http";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { WebSocketServer } from "ws";

const [root,...args]=process.argv.slice(2);
if(args[0]==="--version"){console.log("codex-cli "+(JSON.parse(readFileSync(join(root,"scenario.json"),"utf8")).version??"0.179.0"));process.exit(0)}
// A sign-in with a key, which comes on its input, and a sign-out: logins.log says that they were asked for, never the key.
if(args[0]==="login"||args[0]==="logout"){for await(const _ of process.stdin);appendFileSync(join(root,"logins.log"),args[0]+"\n");process.exit(0)}
// Without an address it answers one connection on its own input and output, as Trebell reads an account.
const listen=args[0]!=="app-server"?null:args.includes("--listen")?String(args[args.indexOf("--listen")+1]||""):"stdio";
if(!root||!/^(?:ws:\/\/|stdio$)/.test(listen||""))process.exit(1);
const scenario=JSON.parse(readFileSync(join(root,"scenario.json"),"utf8")),folder=join(root,"threads");mkdirSync(folder,{recursive:true});
if(scenario.broken){console.error("Error: "+scenario.broken);process.exit(1)}
const secondsNow=()=>Math.floor(Date.now()/1000),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const note=(file,entry)=>appendFileSync(join(root,file),JSON.stringify({pid:process.pid,...entry})+"\n");
let made=0;const newId=kind=>`${kind}-${process.pid}-${++made}`;

// ---- Threads on disk
const pathOf=id=>join(folder,String(id).replace(/[^\w-]/g,"_")+".json");
const stored=id=>existsSync(pathOf(id))?JSON.parse(readFileSync(pathOf(id),"utf8")):null;
function save(thread){const file=pathOf(thread.id);writeFileSync(file+"."+process.pid,JSON.stringify(thread));renameSync(file+"."+process.pid,file);return thread}
const refuse=(message,code=-32600)=>Object.assign(new Error(message),{code});
// Codex reads a thread from its archive, but goes on with none that is there.
const awake=id=>{const thread=need(id);if(thread.archived)throw refuse(`session ${id} is archived. Run \`codex unarchive ${id}\` to unarchive it first.`,-32600);return thread};
const need=id=>stored(id)||(()=>{throw refuse(`no rollout found for thread id ${id}`)})();
const loaded=new Map();
const shelf=name=>({read:()=>existsSync(join(root,name))?JSON.parse(readFileSync(join(root,name),"utf8")):[],add(entry){writeFileSync(join(root,name),JSON.stringify([...this.read(),entry]));return entry}});
const sections=shelf("sections.json"),codexProjects=shelf("projects.json");
const threadView=(thread,turns=[])=>({id:thread.id,name:thread.name??null,preview:thread.preview||"",cwd:thread.cwd,model:thread.model,modelProvider:"openai",createdAt:thread.createdAt,updatedAt:thread.updatedAt,ephemeral:false,source:"appServer",cliVersion:"0.179.0",sessionId:thread.id,projectId:null,section:thread.section??null,
  parentThreadId:thread.parentThreadId??null,section:thread.section??null,projectId:thread.projectId??null,historyMode:"paginated",status:loaded.has(thread.id)?loaded.get(thread.id).turn?{type:"active",activeFlags:[]}:{type:"idle"}:{type:"notLoaded"},turns});
const settingsView=thread=>({model:thread.model,modelProvider:"openai",reasoningEffort:thread.effort??null,serviceTier:thread.serviceTier??null,collaborationMode:{mode:thread.mode||"default",settings:{model:thread.model,reasoning_effort:thread.effort??null,developer_instructions:null}},approvalPolicy:scenario.otherPolicy??thread.policy??"on-request",approvalsReviewer:thread.reviewer??"user",cwd:thread.cwd,sandbox:{type:thread.sandbox??"workspaceWrite"}});
// What a thread's turns run with. scenario.noUntrusted: this Codex takes no "untrusted"; noReviewer: the account has no reviewer model;
// requirements: an organization's rules, which refuse what they leave out.
const SANDBOXES={"read-only":"readOnly","workspace-write":"workspaceWrite","danger-full-access":"dangerFullAccess"};
function told(thread,params){
  if(scenario.noUntrusted&&params.approvalPolicy==="untrusted")throw refuse("Invalid request: unknown variant `untrusted`, expected one of `on-request`, `never`, `granular`");
  const {allowedSandboxModes:modes,allowedApprovalPolicies:policies}=scenario.requirements??{},mode=Object.keys(SANDBOXES).find(name=>name===params.sandbox||SANDBOXES[name]===params.sandboxPolicy?.type);
  if(modes&&mode&&!modes.includes(mode))throw refuse(`invalid value for \`sandbox_mode\`: \`${mode}\` is not in the allowed set`);
  if(policies&&typeof params.approvalPolicy==="string"&&!policies.includes(params.approvalPolicy))throw refuse(`invalid value for \`approval_policy\`: \`${params.approvalPolicy}\` is not in the allowed set`);
  if(params.approvalPolicy)thread.policy=params.approvalPolicy;if(params.approvalsReviewer)thread.reviewer=scenario.noReviewer?"user":params.approvalsReviewer;
  const sandbox=params.sandboxPolicy?.type??SANDBOXES[params.sandbox];if(sandbox)thread.sandbox=sandbox;return thread;
}
// "untrusted" asks before each edit and each command Codex does not know only to read (trusted). "on-request" asks for what the sandbox
// refuses: the same in the read-only one, and in the workspace's a command that goes beyond it (beyond). Its own reviewer answers those
// where it has one, but not a step that always asks (ask).
const needsYes=(thread,given,edits=false)=>thread.policy==="untrusted"||thread.policy==="on-request"&&thread.sandbox==="readOnly"?edits||!given.trusted:thread.policy==="on-request"&&given.beyond===true;
const asksPerson=(thread,given,edits)=>given.ask??(needsYes(thread,given,edits)&&thread.reviewer!=="auto_review");

// ---- Connections
const connections=new Set();
// What happens to a thread as a whole, every connection of the process hears.
const announce=(method,params)=>{for(const connection of connections)connection.send({method,params})};
const tell=(threadId,method,params={})=>{for(const connection of connections)if(connection.follows.has(threadId))connection.send({method,params:{threadId,...params}})};
const asks=new Map();
function ask(threadId,method,params){
  const id=newId("ask"),{promise,resolve}=Promise.withResolvers();asks.set(id,{threadId,method,params:{threadId,...params},resolve});
  for(const connection of connections)if(connection.follows.has(threadId))connection.send({id,method,params:{threadId,...params}});
  return promise;
}
function settled(id,result){const asked=asks.get(id);if(!asked)return;asks.delete(id);note("answers.log",{id,method:asked.method,params:asked.params,result});tell(asked.threadId,"serverRequest/resolved",{requestId:id});asked.resolve(result)}

// ---- A turn
class Stopped extends Error{}
const textOf=input=>(input||[]).filter(part=>part.type==="text").map(part=>part.text).join("\n");
// A turn no message starts plays the next of goesOn, and its last one again and again after that.
let carried=0;
const scriptFor=text=>{if(!text&&scenario.goesOn)return scenario.goesOn[Math.min(carried++,scenario.goesOn.length-1)];const key=Object.keys(scenario.scripts||{}).find(words=>text.includes(words));return key?scenario.scripts[key]:scenario.steps||[{say:"Checked."}]};
function item(thread,turn,entry){
  const index=turn.items.findIndex(held=>held.id===entry.id);if(index<0)turn.items.push(entry);else turn.items[index]=entry;save(thread);
}
async function streamed(turn,text,send){for(const piece of text.match(/[\s\S]{1,12}/g)||[]){if(turn.stop)throw new Stopped();send(piece);await delay(scenario.pace??1)}}
async function step(thread,turn,given){
  const send=(method,params)=>tell(thread.id,method,{turnId:turn.id,...params}),started=entry=>send("item/started",{item:entry,startedAtMs:Date.now()}),completed=entry=>{item(thread,turn,entry);send("item/completed",{item:entry,completedAtMs:Date.now()})};
  if(turn.stop)throw new Stopped();
  if(given.wait){while(!existsSync(join(root,"release-"+given.wait))){if(turn.stop)throw new Stopped();await delay(5)}}
  else if("say" in given){
    const id=newId("msg"),phase=given.phase===undefined?"final_answer":given.phase,entry={type:"agentMessage",id,text:"",phase,memoryCitation:null,...(given.questions?{delivery:"async",questions:given.questions}:{})};started(entry);
    await streamed(turn,given.say,delta=>send("item/agentMessage/delta",{itemId:id,delta}));
    if(given.hold)await step(thread,turn,{wait:given.hold});completed({...entry,text:given.say});
  }else if(given.think){
    const id=newId("think");started({type:"reasoning",id,summary:[],content:[]});
    for(const [summaryIndex,part] of given.think.entries()){send("item/reasoning/summaryPartAdded",{itemId:id,summaryIndex});await streamed(turn,part,delta=>send("item/reasoning/summaryTextDelta",{itemId:id,summaryIndex,delta}))}
    completed({type:"reasoning",id,summary:given.think,content:[]});
  }else if(given.run){
    const id=newId("cmd"),entry={type:"commandExecution",id,command:given.run,cwd:thread.cwd,processId:null,source:"agent",commandActions:[],status:"inProgress",aggregatedOutput:null,exitCode:null,durationMs:null};started(entry);
    if(asksPerson(thread,given)){const answer=await ask(thread.id,"item/commandExecution/requestApproval",{turnId:turn.id,itemId:id,startedAtMs:Date.now(),command:given.run,cwd:given.cwd||thread.cwd,reason:given.reason??null});if(turn.stop)throw new Stopped();if(!String(answer?.decision).startsWith("accept"))return completed({...entry,status:"declined"})}
    await streamed(turn,given.output||"",delta=>send("item/commandExecution/outputDelta",{itemId:id,delta}));
    if(given.hold)await step(thread,turn,{wait:given.hold});
    completed({...entry,status:given.exit?"failed":"completed",aggregatedOutput:given.output||"",exitCode:given.exit||0,durationMs:12});
  }else if(given.edit){
    const id=newId("edit"),entry={type:"fileChange",id,status:"inProgress",changes:[{path:given.edit,kind:{type:"update",move_path:null},diff:"@@ -1 +1 @@\n-export const offset=1;\n+export const offset=0;"}]};started(entry);
    if(asksPerson(thread,given,true)){const answer=await ask(thread.id,"item/fileChange/requestApproval",{turnId:turn.id,itemId:id,startedAtMs:Date.now(),reason:given.reason??null});if(turn.stop)throw new Stopped();if(!String(answer?.decision).startsWith("accept"))return completed({...entry,status:"declined"})}
    completed({...entry,status:"completed"});
  }else if(given.agent){
    // A sub-agent works in a thread of its own, which every connection of its parent's hears. Its command asks there.
    const child=save({id:newId("thread"),name:null,preview:"",cwd:thread.cwd,model:thread.model,createdAt:secondsNow(),updatedAt:secondsNow(),turns:[],parentThreadId:thread.id});
    for(const connection of connections)if(connection.follows.has(thread.id)){connection.follows.add(child.id);connection.send({method:"thread/started",params:{thread:{...threadView(child),agentNickname:given.agent,agentRole:given.role??null}}})}
    const asked=ask(child.id,"item/commandExecution/requestApproval",{turnId:newId("turn"),itemId:newId("cmd"),startedAtMs:Date.now(),command:given.runs,cwd:thread.cwd,reason:null});if(!given.goesOn)await asked;
  }else if(given.refuse){
    const action={type:"command",source:"shell",command:given.refuse,cwd:thread.cwd},at=Date.now(),said={turnId:turn.id,reviewId:newId("review"),targetItemId:null,startedAtMs:at,action};
    send("item/autoApprovalReview/started",{...said,review:{status:"inProgress"}});send("item/autoApprovalReview/completed",{...said,completedAtMs:at+5,decisionSource:"agent",review:{status:"denied",riskLevel:"high",rationale:given.why||null}});
  }else if(given.propose){
    const id=newId("plan");started({type:"plan",id,text:""});await streamed(turn,given.propose,delta=>send("item/plan/delta",{itemId:id,delta}));completed({type:"plan",id,text:given.propose});
  }else if(given.mcp){
    const id=newId("mcp"),entry={type:"mcpToolCall",id,server:given.mcp,tool:given.tool,status:"inProgress",arguments:given.input||{},result:null,error:null,durationMs:null};started(entry);
    for(const message of given.progress||[])send("item/mcpToolCall/progress",{itemId:id,message});if(given.hold)await step(thread,turn,{wait:given.hold});
    completed({...entry,status:"completed",result:{content:[{type:"text",text:given.output||"ok"}],structuredContent:null},durationMs:20});
  }else if(given.plan)send("turn/plan/updated",{explanation:null,plan:given.plan.map(([words,status])=>({step:words,status}))});
  // A request that does not hold the turn (isBlocking false) waits for its answer beside it.
  else if(given.request&&given.params?.isBlocking===false)void ask(thread.id,given.request,{turnId:turn.id,itemId:newId("call"),...given.params});
  else if(given.request){const answer=await ask(thread.id,given.request,{turnId:turn.id,itemId:newId("call"),...given.params});if(turn.stop)throw new Stopped();if(given.then)await step(thread,turn,{say:given.then+JSON.stringify(answer),phase:given.phase})}
  else if(given.retry)send("error",{willRetry:true,error:{message:given.retry,codexErrorInfo:given.info??null,additionalDetails:null}});
  else if(given.tell)send(given.tell,given.params||{});
  else if(given.usage)send("thread/tokenUsage/updated",{tokenUsage:{total:counts(thread.tokens=(thread.tokens||0)+given.usage),last:counts(given.usage),modelContextWindow:given.window||200_000}});
  else if(given.fail){turn.error={message:given.fail,codexErrorInfo:given.info??null,additionalDetails:null};send("error",{willRetry:false,error:turn.error});throw new Error("failed")}
  else if(given.stopped)throw new Stopped();
  // What it said before it dies is on its way first.
  else if(given.die){await delay(50);console.error("thread 'main' panicked at the stand-in's request");process.exit(101)}
}
const counts=n=>({totalTokens:n,inputTokens:n,cachedInputTokens:0,cacheWriteInputTokens:0,outputTokens:0,reasoningOutputTokens:0});
const turnView=(turn,items=[])=>({id:turn.id,status:turn.status,items,itemsView:"full",error:turn.error||null,startedAt:turn.startedAt,completedAt:turn.completedAt||null,durationMs:turn.durationMs??null});
async function play(thread,turn,input,clientId,steps){
  const live=loaded.get(thread.id),person=(parts,id)=>{const entry={type:"userMessage",id:newId("user"),clientId:id??null,content:parts};item(thread,turn,entry);for(const [method,at] of [["item/started","startedAtMs"],["item/completed","completedAtMs"]])tell(thread.id,method,{turnId:turn.id,item:entry,[at]:Date.now()})};
  if(scenario.queued)await delay(scenario.queued);
  turn.startedAt=secondsNow();save(thread);tell(thread.id,"thread/status/changed",{status:{type:"active",activeFlags:[]}});tell(thread.id,"turn/started",{turn:turnView(turn)});
  // slowSteer: a message sent into the turn is told of only once the step that runs is over, as Codex reads it then.
  const late=[];if(input.length)person(input,clientId);live.steer=(...given)=>scenario.slowSteer?late.push(given):person(...given);
  const from=Date.now();
  try{for(const given of steps){await step(thread,turn,given);while(late.length)person(...late.shift())}turn.status="completed"}
  catch(error){turn.status=error instanceof Stopped?"interrupted":"failed";if(turn.status==="failed"&&!turn.error)turn.error={message:error.message,codexErrorInfo:null}}
  for(const [id,asked] of [...asks])if(asked.threadId===thread.id){asks.delete(id);tell(thread.id,"serverRequest/resolved",{requestId:id})}
  turn.completedAt=secondsNow();turn.durationMs=Date.now()-from;thread.updatedAt=secondsNow();live.turn=null;save(thread);
  tell(thread.id,"turn/completed",{turn:turnView(turn)});tell(thread.id,"thread/status/changed",{status:{type:"idle"}});
}
function begin(thread,input,clientId,steps){
  const turn={id:newId("turn"),status:"inProgress",items:[],startedAt:null};loaded.get(thread.id).turn=turn;thread.turns.push(turn);save(thread);
  void play(thread,turn,input,clientId,steps);return turn;
}

// ---- Requests
const page=(all,{cursor=null,limit=25,sortDirection="desc"},key)=>{
  const list=sortDirection==="desc"?[...all].reverse():[...all],from=cursor?list.findIndex(entry=>key(entry)===cursor)+1:0,data=list.slice(from,from+(limit||25));
  return {data,nextCursor:from+data.length<list.length?key(data.at(-1)):null};
};
// The MCP servers a thread starts with: each is ready once its name is released, or ready at once.
function startServers(thread){
  for(const [name,hold] of Object.entries(scenario.servers||{})){
    const said=status=>tell(thread.id,"mcpServer/startupStatus/updated",{name,status,error:null,failureReason:null});said("starting");
    void (async()=>{while(hold&&!existsSync(join(root,"release-"+hold)))await delay(5);said("ready")})();
  }
}
const hear=(connection,thread)=>{if(!loaded.has(thread.id))loaded.set(thread.id,{turn:null,thread});connection.follows.add(thread.id);return loaded.get(thread.id).thread};
// ---- Its account
const kept=join(process.env.CODEX_HOME||root,"stand-in-account.json"),logins=new Map();
const accountNow=()=>existsSync(kept)?JSON.parse(readFileSync(kept,"utf8")):scenario.account||{account:{type:"chatgpt",email:"person@example.com",planType:"pro"},requiresOpenaiAuth:true};
const keepAccount=account=>writeFileSync(kept,JSON.stringify({account,requiresOpenaiAuth:true}));
function endLogin(id,error=null){
  const login=logins.get(id);if(!login)return;logins.delete(id);login.server?.close();
  if(!error)keepAccount(scenario.signIn?.account??{type:"chatgpt",email:"new@example.com",planType:"plus"});
  announce("account/login/completed",{loginId:id,success:error===null,error});
}
async function beginLogin({type}){
  if(scenario.signIn?.refuses)throw refuse(scenario.signIn.refuses,-32603);
  const loginId=newId("login");
  if(type==="chatgptDeviceCode"){
    if(scenario.signIn?.noCodes)throw refuse("device code login is not enabled for this account",-32600);
    logins.set(loginId,{});void (async()=>{while(logins.has(loginId)&&!existsSync(join(root,"release-code-typed")))await delay(20);endLogin(loginId)})();
    return {type,loginId,verificationUrl:"https://auth.openai.example/codex/device",userCode:"QZ4T-8KPWN"};
  }
  const state=newId("state"),server=createServer((req,res)=>{
    const {pathname,searchParams}=new URL(req.url,"http://localhost");if(pathname!=="/auth/callback")return res.writeHead(404).end();
    if(searchParams.get("state")!==state)return res.writeHead(400).end("State mismatch");
    res.writeHead(302,{location:"/success"}).end();endLogin(loginId,searchParams.get("error")?`Sign-in could not be completed: ${searchParams.get("error")}`:null);
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));server.unref();logins.set(loginId,{server});
  const query=new URLSearchParams({response_type:"code",client_id:"app_stand_in",redirect_uri:`http://localhost:${server.address().port}/auth/callback`,state});
  return {type,loginId,authUrl:`https://auth.openai.example/oauth/authorize?${query}`};
}
const running=id=>{const live=loaded.get(id);if(!live)throw refuse(`thread not found: ${id}`);return live};
const METHODS={
  initialize:()=>({userAgent:"fake-codex/0.179.0",codexHome:process.env.CODEX_HOME||""}),
  // scenario.account: another answer than a ChatGPT account's, or {fails: why} for none.
  "account/read":()=>{if(scenario.account?.fails)throw refuse(scenario.account.fails,-32603);return accountNow()},
  "account/login/start":async params=>{note("signins.log",{method:"start",type:params.type,home:process.env.CODEX_HOME||null});return await beginLogin(params)},
  "account/login/cancel":({loginId})=>{note("signins.log",{method:"cancel"});const known=logins.has(loginId);endLogin(loginId,"Login was not completed");return {status:known?"canceled":"notFound"}},
  "account/logout":()=>{note("signins.log",{method:"logout",home:process.env.CODEX_HOME||null});if(scenario.signIn?.keeps)throw refuse(scenario.signIn.keeps,-32603);keepAccount(null);announce("account/updated",{authMode:null,planType:null});return {}},
  "account/rateLimits/read":()=>{if(!scenario.rateLimits)throw refuse("chatgpt authentication required to read rate limits",-32600);return scenario.rateLimits},
  "config/read":()=>{if(scenario.configFails)throw refuse(scenario.configFails,-32603);return {config:{service_tier:scenario.serviceTier??null,...scenario.config}}},"configRequirements/read":()=>({requirements:scenario.requirements??null}),
  "model/list":()=>({data:(scenario.models||[["gpt-6-astra",["low","medium","high"],"medium"],["gpt-5.6-sol",["low","medium"],"low"]]).map(([id,efforts,level],index)=>({id,model:id,displayName:id.toUpperCase(),description:"A test model",hidden:false,isDefault:index===0,supportedReasoningEfforts:efforts.map(reasoningEffort=>({reasoningEffort,description:""})),defaultReasoningEffort:level,serviceTiers:[{id:"priority",name:"Fast",description:"Quicker"}],inputModalities:["text","image"],...scenario.modelFacts?.[id]})),nextCursor:null}),
  "collaborationMode/list":()=>{if(scenario.modesFail)throw refuse(scenario.modesFail,-32603);return {data:[{mode:"default",name:"Default",model:null,reasoning_effort:null},{mode:"plan",name:"Plan",model:null,reasoning_effort:"medium"}]}},
  "skills/list":params=>({data:scenario.skills?(params.cwds??[root]).map(cwd=>({cwd,skills:scenario.skills,errors:[]})):[]}),"threadSection/list":()=>{if(scenario.sectionsFail)throw refuse(scenario.sectionsFail,-32603);return {data:sections.read(),nextCursor:null}},
  "threadSection/create":params=>({section:sections.add({id:newId("section"),name:params.name})}),
  "thread/section/move":params=>{const thread=need(params.threadId);thread.section=sections.read().find(section=>section.id===params.sectionId)||null;save(thread);announce("thread/section/changed",{threadId:thread.id,sectionId:params.sectionId});return {}},
  "project/list":()=>{if(scenario.projectsFail)throw refuse(scenario.projectsFail,-32603);return {data:codexProjects.read(),nextCursor:null}},
  "project/create":params=>({project:codexProjects.add({id:newId("project"),name:params.name,roots:params.roots,metadata:params.metadata,createdAt:secondsNow(),updatedAt:secondsNow()})}),
  "thread/metadata/update":params=>{const thread=need(params.threadId);thread.projectId=params.projectId;save(thread);return {thread:threadView(thread)}},
  "thread/archive":params=>{const thread=need(params.threadId);thread.archived=true;save(thread);loaded.delete(thread.id);announce("thread/archived",{threadId:thread.id});return {}},
  "thread/unarchive":params=>{const thread=need(params.threadId);thread.archived=false;save(thread);announce("thread/unarchived",{threadId:thread.id});return {thread:threadView(thread)}},
  "thread/delete":params=>{const thread=need(params.threadId);unlinkSync(pathOf(thread.id));loaded.delete(thread.id);announce("thread/deleted",{threadId:thread.id});return {}},
  "thread/fork":(params,connection)=>{const source=awake(params.threadId),thread=save({...source,id:newId("thread"),name:null,section:null,createdAt:secondsNow(),updatedAt:secondsNow()});hear(connection,thread);return {thread:threadView(thread),...settingsView(thread)}},
  "thread/goal/get":()=>({goal:null}),
  "userVerification/verify":()=>{if(scenario.noProof)throw refuse(scenario.noProof,-32603);return {proof:{credentialId:"device-key",signature:"signed"}}},
  "thread/list":params=>page(readdirSync(folder).filter(name=>name.endsWith(".json")).map(name=>stored(name.slice(0,-5))).filter(thread=>thread&&!thread.archived===!params.archived).sort((a,b)=>a.updatedAt-b.updatedAt).map(thread=>threadView(thread)),params,thread=>thread.id),
  "thread/start":(params,connection)=>{
    const thread=save({...told({},params),id:newId("thread"),name:null,preview:"",cwd:params.cwd,model:params.model||"gpt-6-astra",createdAt:secondsNow(),updatedAt:secondsNow(),turns:[],projectId:params.projectId??null,effort:null,serviceTier:params.serviceTier??null});hear(connection,thread);
    for(const other of connections)if(other.follows.has(thread.id))other.send({method:"thread/started",params:{thread:threadView(thread)}});
    if(scenario.mcpFailure)tell(thread.id,"mcpServer/startupStatus/updated",{name:scenario.mcpFailure,status:"failed",error:"spawn ENOENT",failureReason:null});startServers(thread);
    return {thread:threadView(thread),...settingsView(thread)};
  },
  "thread/resume":(params,connection)=>{
    if(scenario.resumeFails)throw refuse(scenario.resumeFails);
    const live=loaded.get(params.threadId),thread=told(hear(connection,live?.thread||awake(params.threadId)),params);
    return {thread:threadView(thread,params.excludeTurns?[]:thread.turns.map(turn=>turnView(turn,turn.items))),...settingsView(thread)};
  },
  "thread/read":params=>{const thread=need(params.threadId);return {thread:threadView(thread,params.includeTurns?thread.turns.map(turn=>turnView(turn,turn.items)):[])}},
  "thread/turns/list":params=>{if(scenario.noPages)throw refuse("Invalid request: unknown variant `thread/turns/list`, expected one of `initialize`");return page(need(params.threadId).turns.map(turn=>turnView(turn,turn.items)),params,turn=>turn.id)},
  "thread/items/read":params=>({data:(need(params.threadId).turns.find(turn=>turn.id===params.turnId)?.items||[]).filter(entry=>params.itemIds.includes(entry.id)).map(entry=>({turnId:params.turnId,item:entry}))}),
  "thread/name/set":params=>{const thread=need(params.threadId);thread.name=params.name;save(thread);tell(thread.id,"thread/name/updated",{threadName:params.name});return {}},
  "thread/unsubscribe":(params,connection)=>{connection.follows.delete(params.threadId);return {status:"unsubscribed"}},
  "turn/start":async params=>{
    const live=running(params.threadId),{thread}=live,text=textOf(params.input);
    // A message to a turn that runs goes into it.
    if(live.turn){live.steer?.(params.input,params.clientUserMessageId);return {turn:turnView(live.turn)}}
    if(scenario.refuses&&text.includes(scenario.refuses.words)){while(scenario.refuses.hold&&!existsSync(join(root,"release-"+scenario.refuses.hold)))await delay(5);throw refuse(scenario.refuses.message,-32603)}
    if(!thread.preview)thread.preview=text.slice(0,200);
    told(thread,params);
    const mode=params.collaborationMode;Object.assign(thread,{model:params.model||thread.model,effort:mode?.settings?.reasoning_effort??params.effort??thread.effort,mode:mode?.mode??thread.mode});if(params.serviceTier!==undefined&&params.serviceTier!==null)thread.serviceTier=params.serviceTier;
    const turn=begin(thread,params.input,params.clientUserMessageId,scriptFor(text));tell(thread.id,"thread/settings/updated",{threadSettings:{...settingsView(thread),effort:thread.effort??null}});
    // The answer says the turn as it began it, however late it comes.
    const answer={turn:{...turnView(turn),startedAt:scenario.queued?null:secondsNow()}};if(scenario.lateAnswer)while(live.turn)await delay(2);
    return answer;
  },
  "turn/settings/update":params=>{
    const live=running(params.threadId);if(scenario.keepsModel)throw refuse("step model switching is disabled");
    if(live.turn?.id!==params.turnId)return {status:"targetUnavailable"};Object.assign(live.turn,{model:params.model||live.turn.model});told(live.thread,params);return {status:"applied"};
  },
  "feedback/upload":params=>{if(scenario.feedbackFails)throw refuse(scenario.feedbackFails,-32603);return {threadId:params.threadId}},
  "thread/approveGuardianDeniedAction":()=>({}),
  "turn/steer":async params=>{const live=running(params.threadId);
    // The turn ends as the message comes: Codex has none to take it into.
    if(scenario.endsAtSteer){writeFileSync(join(root,"release-steer"),"");while(live.turn)await delay(2)}
    if(live.turn?.id!==params.expectedTurnId)throw refuse("no active turn to steer");live.steer(params.input,params.clientUserMessageId);return {turnId:live.turn.id}},
  "turn/interrupt":async params=>{
    const live=running(params.threadId);if(live.turn?.id!==params.turnId||live.turn.startedAt===null)throw refuse("no active turn to interrupt");
    if(scenario.ignoresStop)return new Promise(()=>{});
    live.turn.stop=true;for(const [id,asked] of [...asks])if(asked.threadId===params.threadId){asks.delete(id);tell(params.threadId,"serverRequest/resolved",{requestId:id});asked.resolve(null)}
    while(live.turn)await delay(3);return {};
  },
  "thread/compact/start":params=>{
    const live=running(params.threadId),{thread}=live,id=newId("compact");
    begin(thread,[],null,[{tell:"item/started",params:{item:{type:"contextCompaction",id},startedAtMs:Date.now()}},{wait:scenario.compactHold||null},{tell:"item/completed",params:{item:{type:"contextCompaction",id},completedAtMs:Date.now()}},{usage:1000}]);return {};
  },
};

// ---- The server
async function take(connection,raw){
  const message=JSON.parse(String(raw));
  if(message.id!=null&&!message.method)return settled(message.id,message.result??{error:message.error});
  if(message.method!=="initialized"&&listen!=="stdio")note("requests.log",{method:message.method,params:message.params??null,home:process.env.CODEX_HOME||null});
  // What Codex finds wrong in its settings it says to each connection that opens, about no thread.
  if(message.method==="initialized"&&scenario.configWarning)connection.send({method:"configWarning",params:scenario.configWarning});
  if(message.id==null)return;
  try{
    const run=METHODS[message.method];if(!run)throw refuse(`Invalid request: unknown variant \`${message.method}\``);
    connection.send({id:message.id,result:await run(message.params||{},connection)});
  }catch(error){connection.send({id:message.id,error:{code:error.code||-32603,message:error.message}})}
}
if(listen==="stdio"){
  const connection={follows:new Set(),send:value=>process.stdout.write(JSON.stringify(value)+"\n")};connections.add(connection);
  createInterface({input:process.stdin}).on("line",line=>void take(connection,line)).on("close",()=>process.exit(0));
}else{
  const http=createServer((req,res)=>res.writeHead(req.url==="/readyz"?200:404).end()),wss=new WebSocketServer({noServer:true});
  http.on("upgrade",(req,socket,head)=>wss.handleUpgrade(req,socket,head,ws=>{
    const connection={follows:new Set(),send:value=>{if(ws.readyState===1)ws.send(JSON.stringify(value))}};connections.add(connection);
    ws.on("close",()=>connections.delete(connection));ws.on("message",raw=>take(connection,raw));
  }));
  http.listen(Number(new URL(listen).port),"127.0.0.1");
  // A test's process that is ended from outside, as one is that ran out of time, tells nobody: it ends with whoever started it.
  const starter=process.ppid,there=()=>{try{process.kill(starter,0);return process.ppid===starter}catch(error){return error.code==="EPERM"}};
  setInterval(()=>{if(!there())process.exit(0)},500).unref();
}
