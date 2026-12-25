// A stand-in for a harness's program that signs in in a terminal, run in its place through a launcher (sign-in-programs.mjs): `claude auth login`,
// `cursor-agent login`, `grok login` and `muse login`, each with the lines its maker's prints, as near as they are known, and made-up addresses and
// codes. Its account is a file in the test's folder. What it does in place of the usual comes from sign-in.json there, by the program's name:
//   says: other lines; hangs: it prints nothing and never ends; ends: a code to end with at once; refuses: what it says when it does not sign in
//   already: it asks for nothing while it has an account; account: whom it signs in, with the model of theirs that Grok Build names (model).
// It waits for the browser until the file browser-<name> is there, and says in started.log how it was started. Started for its models, Claude Code
// answers the Agent SDK and Grok Build a client of the Agent Client Protocol, each with one.
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

const [name,root,...args]=process.argv.slice(2),file=join(root,`account-${name}.json`),scenario=JSON.parse(readFileSync(join(root,"sign-in.json"),"utf8"))[name]??{};
appendFileSync(join(root,"started.log"),JSON.stringify({name,args,pid:process.pid,folder:process.env.CLAUDE_CONFIG_DIR??null,entrypoint:process.env.CLAUDE_CODE_ENTRYPOINT??null,keys:Object.keys(process.env).filter(key=>/_API_KEY$|_TOKEN$/i.test(key)),terminal:Boolean(process.stdout.isTTY)})+"\n");
const PAGES={claude:"https://claude.example/oauth/authorize?code=true&client_id=9d1c250a&response_type=code&scope=user%3Aprofile+user%3Ainference&code_challenge=mJ3kq0C-1hR9q7sYd2wUeXoTzVbNaLpKfGiHsEcQrPu&code_challenge_method=S256&state=page-secret-1",
  "cursor-agent":"https://cursor.example/loginDeepControl?challenge=page-secret-2&uuid=5f1c&mode=login&redirectTarget=cli",grok:"https://auth.x.example/oauth2/authorize?response_type=code&client_id=b1a0&state=page-secret-3",muse:"https://auth.meta.example/device"};
const CODE="K7PQ-2MXD",say=line=>process.stdout.write(line+"\n"),pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const kept=()=>existsSync(file)?JSON.parse(readFileSync(file,"utf8")):null;
const done=words=>{writeFileSync(file,JSON.stringify(scenario.account??{email:`new-${name}@example.com`,plan:"max"}));say(words);process.exit(0)};
const refused=words=>{process.stderr.write(words+"\n");process.exit(1)};
const browser=async()=>{while(!existsSync(join(root,`browser-${name}`)))await pause(25)};

if(args.includes("logout")){rmSync(file,{force:true});say("Successfully logged out.");process.exit(0)}
const GROK=kept()?.model??"grok-fixture",HELLO={claude:{models:[{value:"default",displayName:"Claude Fixture",description:"The one it has"}],commands:[],agents:[],account:{email:kept()?.email,subscriptionType:"max"}},
  grok:{protocolVersion:1,agentCapabilities:{},_meta:{modelState:{currentModelId:GROK,availableModels:[{modelId:GROK,name:"Grok Fixture"}]}}}};
if(!args.includes("login")){
  if(!HELLO[name])process.exit(2);
  createInterface({input:process.stdin}).on("line",line=>{
    const {id,type,method,request_id,request}=JSON.parse(line);
    if(type==="control_request")say(JSON.stringify({type:"control_response",response:{subtype:"success",request_id,response:request.subtype==="initialize"?HELLO.claude:{}}}));
    else if(method==="initialize")say(JSON.stringify({jsonrpc:"2.0",id,result:HELLO.grok}));
  }).on("close",()=>process.exit(0));
  await new Promise(()=>{});
}
if(scenario.already&&kept()){say(`Already logged in as ${kept().email}`);process.exit(0)}
if(scenario.hangs)await new Promise(()=>setInterval(()=>{},1<<30));
if(scenario.ends!==undefined){say(scenario.says??"");process.exit(scenario.ends)}
if(name==="claude"){
  say("Opening browser to sign in…");say(`If the browser didn't open, visit: ${PAGES.claude}`);
  createInterface({input:process.stdin,output:process.stdout,prompt:"Paste code here if prompted > "}).on("line",line=>{
    if(line.trim()==="good-code#page-secret-1")done("Login successful.");
    refused(`Login failed: ${scenario.refuses??`Invalid authorization code ${line.trim()}`}`);
  }).prompt();
  await browser();done("Login successful.");
}
if(name==="muse")say(`Open ${PAGES.muse} and enter the code:\n\n    ${CODE}\n\nWaiting for approval...`);
else say(`Starting the sign-in...\nOpen this page to go on: ${PAGES[name]}`);
await browser();
if(scenario.refuses)refused(scenario.refuses);
done(`Logged in as new-${name}@example.com`);
