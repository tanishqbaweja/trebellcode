import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { AgentRuntimeManager } from "../src/agent-runtime-manager.mjs";
import { answerSignIn } from "../src/harness-sign-in.mjs";
import { harnessStatus } from "../src/ui-protocol/harnesses.mjs";
import { job as schema } from "../src/ui-protocol/jobs.mjs";
import { harnessComputer, npmBin, until } from "./fixtures/harness-computer.mjs";
import { DEVICE, openCode1Accounts } from "./fixtures/opencode-accounts.mjs";
import { signInPrograms } from "./fixtures/sign-in-programs.mjs";

// Signing in to the harnesses and out of them as a job of the server, against stand-ins of each program.
const slow={timeout:90_000};
async function world(t,{accounts,scenario,settings,...options}={}){
  const w=await harnessComputer(t,{here:{claude:"2.1.330",codex:"0.181.0",grok:"1.0.41"},...options,settings:{harnessesOff:["antigravity","muse","opencode"],...settings}});
  w.programs=await signInPrograms({bin:npmBin(w.prefix),root:w.root,accounts,scenario});Object.assign(w.answers,w.programs.byName);
  w.statuses=[];w.manager.watchHarnesses(({status})=>{if(status)w.statuses.push(status)});
  w.signIn=(kind,options)=>w.account.signIn(w.profile(kind),options);
  w.needs=job=>until(()=>{const now=w.job(job.id);if(now.endedAtMs)throw new Error(JSON.stringify(now));return now.needs},"what "+job.target.harness+" asks for");
  w.codex=next=>writeFile(join(w.root,"scenario.json"),JSON.stringify(next));
  w.codexAsked=async()=>(await readFile(join(w.root,"signins.log"),"utf8").catch(()=>"")).split("\n").filter(Boolean).map(line=>JSON.parse(line));
  t.after(()=>{for(const job of w.told)assert.equal(schema.safeParse(job).success,true,JSON.stringify(job));for(const status of w.statuses)assert.deepEqual(harnessStatus.safeParse(status).error?.issues??[],[],JSON.stringify(status))});
  return w;
}

test("HARNESS-SIGNIN-01 a, g and P-181: Claude Code is signed in inside the app: the profile reads Signing in while its page and a field for its code wait, and Ready with its plan once the code went through, with its sessions renewed",slow,async t=>{
  const w=await world(t);await w.manager.checkAgain("claude-default");assert.equal(w.status("claude").state,"signed-out");assert.equal(w.status("claude").account,null);
  const job=await w.signIn("claude");assert.deepEqual([job.kind,job.target,job.canCancel],["harness.signIn",{harness:"claude",profile:"claude-default"},true]);assert.equal(w.status("claude").state,"signing-in");
  await until(()=>w.job(job.id).needs?.paste,"the question for a code");w.jobs.answer(job.id,"good-code#page-secret-1");const end=await w.end(job);
  assert.deepEqual([end.state,end.result,end.error],["done",{},null]);const {state,account}=w.status("claude");
  assert.deepEqual([state,account],["ready",{by:"sign-in",label:"Claude Max",address:"new-claude@example.com",organization:null,own:true,everywhere:true}]);
  assert.deepEqual(w.used,[["close","claude-default"],["changed","claude-default"]]);
  const told=JSON.stringify([w.told.filter(({state})=>state!=="needs-you"),w.statuses]);assert.doesNotMatch(told,/page-secret|good-code/);
});

test("HARNESS-SIGNIN-01 a: a code the maker refuses leaves the harness signed out and says why, and a second press while one goes on gives the same job",slow,async t=>{
  const w=await world(t);await w.manager.checkAgain("claude-default");const job=await w.signIn("claude");await until(()=>w.job(job.id).needs?.paste,"the question for a code");
  assert.equal((await w.signIn("claude")).id,job.id);w.jobs.answer(job.id,"old-code");const {state,error}=await w.end(job);
  assert.deepEqual([state,error],["failed",{code:"refused",message:"Login failed: Invalid authorization code"}]);assert.equal(w.status("claude").state,"signed-out");
});

test("HARNESS-SIGNIN-01 c: Codex signs in through its own app-server in the profile's folder, its page is the window's to open, and the address a browser ended on elsewhere is taken only when it is the one Codex waits for",slow,async t=>{
  const w=await world(t);await w.codex({account:{account:null,requiresOpenaiAuth:true},signIn:{account:{type:"chatgpt",email:"sam@example.com",planType:"plus"}}});
  await w.manager.checkAgain("codex-default");assert.equal(w.status("codex").state,"signed-out");
  const job=await w.signIn("codex"),needs=await w.needs(job);assert.deepEqual([needs.paste,needs.address,needs.show,needs.opened],[true,true,null,undefined]);
  const page=new URL(needs.open),back=new URL(page.searchParams.get("redirect_uri"));back.search=new URLSearchParams({code:"one-time",state:page.searchParams.get("state")});
  const refused=error=>error.code==="wrong-address"&&error.status===400;
  for(const [name,value] of [["hostname","evil.example"],["port","1"],["pathname","/other"],["search","?code=one-time&state=another"]]){const other=new URL(back);other[name]=value;assert.throws(()=>w.jobs.answer(job.id,other.href),refused,name)}
  assert.throws(()=>w.jobs.answer(job.id,"not an address"),refused);assert.equal(w.job(job.id).state,"needs-you");
  w.jobs.answer(job.id,` ${back.href}\n`);assert.equal((await w.end(job)).state,"done");
  assert.deepEqual(w.status("codex").account,{by:"sign-in",label:"ChatGPT Plus",address:"sam@example.com",organization:null,own:true,everywhere:true});assert.equal(w.status("codex").state,"ready");
  assert.deepEqual((await w.codexAsked()).map(({method,type})=>[method,type]),[["start","chatgpt"]]);
});

test("HARNESS-SIGNIN-01: Use a code instead takes the place of Codex's page in the sign-in that waits, one without codes says so and goes on waiting, and a cancel takes the sign-in back",slow,async t=>{
  const w=await world(t);await w.codex({account:{account:null,requiresOpenaiAuth:true}});await w.manager.checkAgain("codex-default");
  const job=await w.signIn("codex"),page=await w.needs(job);assert.equal((await w.signIn("codex",{byCode:true})).id,job.id);
  assert.deepEqual(w.job(job.id).needs,{open:"https://auth.openai.example/codex/device",paste:false,show:"QZ4T-8KPWN"});assert.notEqual(page.open,w.job(job.id).needs.open);
  await writeFile(join(w.root,"release-code-typed"),"");assert.equal((await w.end(job)).state,"done");assert.equal(w.status("codex").account.address,"new@example.com");
  assert.deepEqual((await w.codexAsked()).map(({method,type})=>[method,type]),[["start","chatgpt"],["start","chatgptDeviceCode"],["cancel",undefined]]);
  await w.codex({signIn:{noCodes:true}});const again=await w.signIn("codex"),needs=await w.needs(again);
  await assert.rejects(w.signIn("codex",{byCode:true}),/device code login is not enabled/);assert.deepEqual(w.job(again.id).needs,needs);
  w.jobs.cancel(again.id);assert.equal((await w.end(again)).state,"cancelled");assert.equal((await w.codexAsked()).at(-1).method,"cancel");assert.equal(w.status("codex").account.address,"new@example.com","the account it had stays");
});

test("HARNESS-SIGNIN-01 f and LEDGER-HARN-29: a Codex profile whose folder is under a user this computer does not have says so and starts nothing",slow,async t=>{
  const w=await world(t,{instances:[{id:"codex-default",kind:"codex",displayName:"Codex",enabled:true,homePath:"~nobody-here/.codex",environment:{}}]});
  const {state,error}=await w.end(await w.signIn("codex"));assert.equal(state,"failed");assert.equal(error.code,"no-folder");assert.deepEqual(await w.codexAsked(),[]);
});

test("HARNESS-SIGNIN-01: one sign-in of a harness goes on at a time, another profile of it waits and says for what, and an update of its program waits too",slow,async t=>{
  const w=await world(t,{newest:{claude:"2.1.331"},instances:[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,environment:{}},{id:"claude-work",kind:"claude",displayName:"Work",enabled:true,homePath:"~/.claude-work",environment:{}}]});
  await w.checked("claude");const first=await w.signIn("claude");await w.needs(first);
  const work=await w.account.signIn(w.manager.instances().find(({id})=>id==="claude-work")),update=w.press("claude");
  assert.deepEqual([work.state,work.step,update.state,update.step],["waiting","Waiting for Claude Code","waiting","Waiting for Claude Code"]);assert.equal(w.status("claude").state,"signing-in");
  w.jobs.cancel(first.id);await w.needs(work);const started=await w.programs.started();assert.deepEqual(started.map(({folder})=>folder?.endsWith(".claude-work")??false),[false,true]);
  w.jobs.cancel(update.id);w.jobs.cancel(work.id);await w.end(work);
});

test("HARNESS-SIGNIN-01: a profile on an API key has no sign-in, a harness that is not there none either, and one in another environment is not this computer's",slow,async t=>{
  const w=await world(t,{instances:[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,auth:"api-key",environment:{}}]}),ask=body=>answerSignIn(w.account,w.manager,body);
  assert.deepEqual(await ask({instanceId:"claude-default"}),{status:400,value:{error:"Claude Code runs on an API key. Set it to its own sign-in first."}});
  for(const body of [{instanceId:"claude-gone"},{instanceId:"native-default"},{instanceId:"grok-default",environmentId:"wsl"},{instanceId:"grok-default",action:"other"},{instanceId:"grok-default",action:"ways"},{instanceId:"grok-default",provider:"xai"}])assert.equal((await ask(body)).status>=400,true,JSON.stringify(body));
  assert.deepEqual(await w.programs.started(),[]);
});

test("HARNESS-SIGNIN-01: Cursor and Grok Build sign in with their own command and name their account, and one that keeps the account it has is signed out for another",slow,async t=>{
  const w=await world(t,{accounts:{grok:{email:"old@example.com"}},scenario:{grok:{already:true},"cursor-agent":{account:{email:"sam@example.com",plan:"pro"}}},settings:{harnessesOff:["antigravity","muse","opencode"]}});
  await w.manager.checkAgain("cursor-default");await w.manager.checkAgain("grok-default");assert.equal(w.status("cursor").state,"signed-out");assert.deepEqual(w.status("grok").account,{by:"sign-in",label:null,address:null,organization:null,own:true,everywhere:true});
  const cursor=await w.signIn("cursor"),grok=await w.signIn("grok");assert.equal((await w.needs(cursor)).opened,true);assert.match((await w.needs(grok)).open,/auth\.x\.example/);
  await w.programs.browser("cursor-agent");await w.programs.browser("grok");for(const job of [cursor,grok])assert.equal((await w.end(job)).state,"done");
  assert.deepEqual(w.status("cursor").account,{by:"sign-in",label:"Cursor Pro",address:"sam@example.com",organization:null,own:true,everywhere:true});assert.equal((await w.programs.account("grok")).email,"new-grok@example.com");
  assert.deepEqual((await w.programs.started()).filter(({name})=>name==="grok").map(({args})=>args.join(" ")),["login","login"]);
});

test("HARNESS-SIGNIN-01: a sign-in that went through for a harness that cannot start with it says so, with what the harness said",slow,async t=>{
  const w=await world(t);await w.codex({account:{account:null,requiresOpenaiAuth:true}});await w.manager.checkAgain("codex-default");const job=await w.signIn("codex",{byCode:true});await w.needs(job);
  await w.codex({account:{fails:"token_expired: the session could not be opened"}});await writeFile(join(w.root,"release-code-typed"),"");
  const {state,error}=await w.end(job);assert.deepEqual([state,error.code],["failed","no-start"]);assert.match(error.message,/session could not be opened/);
});

test("HARNESS-SIGNIN-01 d, g: OpenCode is connected to one provider at a time, by a page or a key, its threads go on, and neither the job nor a status holds the key",slow,async t=>{
  const server=await openCode1Accounts({refuses:(_id,key)=>key==="bad-made-up-key"?`Rejected ${key}`:null});t.after(()=>server.close());
  const w=await world(t,{here:{opencode:"1.18.4"},settings:{harnessesOff:["antigravity","muse","cursor"]},instances:[{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:server.url,environment:{}}]});await w.manager.checkAgain("opencode-default");
  assert.deepEqual((await w.account.ways(w.profile("opencode"))).providers.map(({id})=>id),["opencode","acme","anthropic","github-copilot","openrouter"]);w.working=2;
  await assert.rejects(w.signIn("opencode"),/one of its providers/);const page=await w.signIn("opencode",{provider:"github-copilot",way:"0",fields:{deployment:"github.com"}}),key=await w.signIn("opencode",{provider:"openrouter",way:"key",key:"or-made-up-key"});
  assert.deepEqual([page.target,key.state],[{harness:"opencode",profile:"opencode-default",provider:"github-copilot"},"waiting"]);assert.deepEqual(await w.needs(page),{open:DEVICE,paste:false,show:"WDJB-MJHT"});server.finish();
  for(const job of [page,key]){const end=await w.end(job);assert.equal(end.state,"done",JSON.stringify(end));assert.equal(end.result.providers.find(({id})=>id===job.target.provider).connected,true)}
  const code=await w.signIn("opencode",{provider:"anthropic",way:"0"});assert.equal((await w.needs(code)).paste,true);w.jobs.answer(code.id,"good-code");assert.equal((await w.end(code)).state,"done");
  const refused=await w.end(await w.signIn("opencode",{provider:"acme",way:"key",key:"bad-made-up-key"}));assert.deepEqual([refused.state,refused.error],["failed",{code:"refused",message:"Rejected",facts:{name:"Acme Cloud"}}]);
  assert.equal(w.used.some(([what])=>what==="stop"),false);assert.doesNotMatch(JSON.stringify([w.told,w.statuses]),/made-up-key|good-code/);
});

test("HARNESS-SIGNIN-01 and P-188: signing out runs the harness's own command, ends what runs in the profiles of that sign-in, keeps nothing of the account, and says why where it does not go through",slow,async t=>{
  const w=await world(t,{accounts:{claude:{email:"ada@example.com",plan:"team",organization:"Lovelace Ltd"},grok:{email:"ada@example.com"}},instances:[{id:"claude-default",kind:"claude",displayName:"Claude Code",enabled:true,environment:{}},{id:"claude-work",kind:"claude",displayName:"Work",enabled:true,homePath:"~/.claude-work",environment:{}},{id:"claude-too",kind:"claude",displayName:"Too",enabled:true,environment:{}}]});
  for(const id of ["claude-default","claude-work","grok-default","codex-default"])await w.manager.checkAgain(id);
  assert.deepEqual(w.status("claude").account,{by:"sign-in",label:"Claude Team",address:"ada@example.com",organization:"Lovelace Ltd",own:true,everywhere:true});assert.equal(w.manager.knownStatus(w.manager.instances().find(({id})=>id==="claude-work")).account.everywhere,undefined,"a folder of its own is not the terminal's");
  await assert.rejects(w.account.signOut(w.profile("claude")),error=>error.code==="ask"&&error.status===409&&error.facts.count===0&&error.facts.everywhere===true);assert.deepEqual([w.used,w.ran.some(line=>/logout$/.test(line))],[[],false],"the terminal's sign-in goes only once the person agreed");
  const out=kind=>w.account.signOut(w.profile(kind),{agreed:true});assert.deepEqual(await out("claude"),{ok:true,stopped:0});assert.deepEqual([w.status("claude").state,w.status("claude").account],["signed-out",null]);assert.deepEqual(w.used[0],["stop","claude-default","claude-too"]);
  assert.deepEqual(await out("codex"),{ok:true,stopped:0});assert.deepEqual([w.status("codex").state,(await w.codexAsked()).map(({method})=>method)],["signed-out",["logout"]]);
  w.programs.keeps.add("grok");await assert.rejects(out("grok"),error=>{assert.match(error.message,/^Error: could not reach/);assert.doesNotMatch(error.message,/page-secret/);return true});assert.equal(w.status("grok").state,"ready");
  assert.deepEqual(w.ran.filter(line=>/logout/.test(line)),["claude auth logout","grok logout"]);
  // Nothing of the terminal's hangs on a folder of its own, so nothing is asked, and no other profile's sessions end.
  await writeFile(join(w.root,"account-claude.json"),JSON.stringify({email:"ada@work.example",plan:"max"}));await w.manager.checkAgain("claude-work");w.used.length=0;
  assert.deepEqual(await w.account.signOut(w.manager.instances().find(({id})=>id==="claude-work")),{ok:true,stopped:0});assert.deepEqual(w.used,[["stop","claude-work"],["changed","claude-work"]]);
});

test("HARNESS-SIGNIN-01 e: signing out and another account ask first while threads work, with how many, and stop them only once the person agreed",slow,async t=>{
  const w=await world(t,{accounts:{claude:{email:"ada@example.com",plan:"max"}}}),ask=body=>answerSignIn(w.account,w.manager,{instanceId:"claude-default",...body});await w.manager.checkAgain("claude-default");w.working=1;
  for(const body of [{action:"logout"},{action:"login",job:true}])assert.deepEqual(await ask(body),{status:409,value:{error:"1 thread is working in Claude Code.",code:"ask",count:1,everywhere:body.action==="logout"}});
  assert.deepEqual([w.used,w.told,(await w.programs.account("claude")).email],[[],[],"ada@example.com"]);
  const {status,value:{job}}=await ask({action:"login",job:true,agreed:true});assert.equal(status,202);await until(()=>w.job(job.id).needs?.paste,"the question for a code");assert.equal(w.working,1,"they go on until the other account is there");
  assert.deepEqual((await ask({action:"logout",agreed:true})).value.code,"busy");w.jobs.answer(job.id,"good-code#page-secret-1");assert.equal((await w.end(job)).state,"done");assert.equal(w.working,0);
  assert.equal(w.status("claude").account.address,"new-claude@example.com");w.working=3;assert.deepEqual(await ask({action:"logout",agreed:true}),{status:200,value:{ok:true,stopped:3}});
});

test("HARNESS-SIGNIN-01: a program whose own help names no way to sign out has none here, which is read once for each version, and one whose help says nothing of signing in keeps it",slow,async t=>{
  const w=await world(t,{accounts:{claude:{email:"ada@example.com",plan:"max"},grok:{email:"ada@example.com"}}});w.programs.help="Commands:\n  login  Sign in\n";
  await w.manager.checkAgain("claude-default");assert.equal(w.status("claude").account.signsOut,false);await w.manager.checkAgain("claude-default");assert.equal(w.ran.filter(line=>line==="claude auth --help").length,1);
  w.programs.help="Usage: grok [options]\n";await w.manager.checkAgain("grok-default");assert.equal(w.status("grok").account.signsOut,undefined);
});

test("HARNESS-SIGNIN-01 d: Disconnect takes away one provider of OpenCode's, and one that its settings connect stays with that reason",slow,async t=>{
  const server=await openCode1Accounts({connected:["opencode","openrouter"]});t.after(()=>server.close());
  const w=await world(t,{here:{opencode:"1.18.4"},settings:{harnessesOff:["antigravity","muse","cursor"]},instances:[{id:"opencode-default",kind:"opencode",displayName:"OpenCode",enabled:true,serverUrl:server.url,environment:{}}]});await w.manager.checkAgain("opencode-default");const ask=body=>answerSignIn(w.account,w.manager,{action:"logout",instanceId:"opencode-default",...body});w.working=2;
  const {status,value}=await ask({provider:"openrouter"});assert.deepEqual([w.working,w.used[0]],[2,["close","opencode-default"]],"its threads go on");assert.deepEqual([status,value.stopped,value.providers.find(({id})=>id==="openrouter").connected],[200,0,false]);
  assert.deepEqual(await ask({provider:"opencode"}),{status:400,value:{error:"OpenCode still has OpenCode Zen from its own settings."}});assert.equal((await ask({})).status,400);
});

test("HARNESS-SIGNIN-01, P-188: the command for a terminal has the profile's own folder and program in it, in the shell of each system, and there is none for a harness that has no such command",()=>{
  const on=(platform,home)=>new AgentRuntimeManager({state:{settings:()=>({})},env:{HOME:home,USERPROFILE:home,PATH:""},platform}),of=(kind,more={})=>({id:kind+"-x",kind,environment:{},...more});
  const unix=on("linux","/home/ada"),windows=on("win32","C:\\Users\\ada");
  assert.deepEqual(["codex","claude","cursor","grok","opencode","muse","antigravity"].map(kind=>unix.signInCommand(of(kind))),["codex login","claude auth login","cursor-agent login","grok login","opencode auth login","muse login",null]);
  const folder=resolve("/work/it's mine/.codex");assert.equal(unix.signInCommand(of("codex",{homePath:folder})),`CODEX_HOME='${folder.replaceAll("'","'\\''")}' codex login`);assert.equal(windows.signInCommand(of("claude",{homePath:folder})),`$env:CLAUDE_CONFIG_DIR='${folder.replaceAll("'","''")}'; claude auth login`);
  assert.equal(windows.signInCommand(of("grok",{binaryPath:"C:\\Tools\\grok next.exe"})),"& 'C:\\Tools\\grok next.exe' login");
  for(const more of [{auth:"api-key"},{homePath:"~nobody-here/.codex"}])assert.equal(unix.signInCommand(of("codex",more)),null,JSON.stringify(more));assert.equal(unix.signInCommand(of("opencode",{serverUrl:"http://127.0.0.1:4096"})),null);
});

test("HARNESS-LIST-01, HARNESS-SIGNIN-01: the programs, checks and sign-ins of Settings are this computer's also while the classic UI works in another environment",slow,async t=>{
  const w=await world(t),folder=join(w.root,"muse");await mkdir(folder,{recursive:true});const at=join(folder,process.platform==="win32"?"muse.cmd":"muse");await writeFile(at,"");w.env.MUSE_INSTALL_DIR=folder;
  w.manager.environments={get:id=>id==="wsl-1"?{id,type:"wsl",name:"Ubuntu"}:null};w.settings.activeEnvironmentId="wsl-1";const muse={id:"muse-default",kind:"muse",environment:{}};
  assert.deepEqual([w.manager.executable(muse),w.manager.programHere(muse)],["muse",at]);assert.equal(w.manager.authCommand(muse,{action:"login",environmentId:null}).command,at);
  await w.manager.checkAgain("claude-default");assert.equal(w.status("claude").state,"signed-out");const job=await w.signIn("claude");await w.needs(job);w.jobs.cancel(job.id);assert.equal((await w.end(job)).state,"cancelled");
});
