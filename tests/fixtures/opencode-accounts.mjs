// OpenCode's servers as they sign in to model providers, on the stand-ins of its two lines (fake-opencode1-server.mjs, fake-opencode2-server.mjs):
// which providers there are, their ways in, and what becomes of a page, a code and a key. The pages and codes are made up. What a person
// typed for a provider stays in kept, which no answer of the server holds.
import { startFakeOpenCode1 } from "./fake-opencode1-server.mjs";
import { startFakeOpenCode2 } from "./fake-opencode2-server.mjs";

export const PAGE="https://sign-in.example/oauth/authorize?state=page-secret-4",DEVICE="https://device.example/login";
const refusal=message=>({name:"BadRequest",data:{message}});

/** browser: the page is finished by calling finish(error). connected: the providers it has at first. */
export async function openCode1Accounts({connected=["opencode"],refuses=null}={}){
  const all=[["opencode","OpenCode Zen"],["anthropic","Anthropic"],["github-copilot","GitHub Copilot"],["openrouter","OpenRouter"],["acme","Acme Cloud"]].map(([id,name])=>({id,name,env:[],models:{one:{id:"one",name:"One",limit:{context:1000}}}}));
  const providers={connected:[...connected],default:{},all},kept=new Map();let browser=Promise.withResolvers();
  const ways={"github-copilot":[{type:"oauth",label:"Login with GitHub Copilot",prompts:[{type:"select",key:"deployment",message:"Select GitHub deployment type",options:[{label:"GitHub.com",value:"github.com",hint:"Public"},{label:"GitHub Enterprise",value:"enterprise"}]},{type:"text",key:"enterpriseUrl",message:"Enter your GitHub Enterprise URL",placeholder:"company.ghe.com",when:{key:"deployment",op:"eq",value:"enterprise"}}]}],
    anthropic:[{type:"oauth",label:"Claude Pro/Max"},{type:"api",label:"Manually enter API Key"}]};
  const take=(id,what)=>{kept.set(id,what);if(!providers.connected.includes(id))providers.connected.push(id)};
  const server=await startFakeOpenCode1({providers,routes:{
    "GET /provider/auth":({json})=>json(200,ways),
    "POST /provider/github-copilot/oauth/authorize":({body,json})=>{kept.set("asked",body);json(200,{url:DEVICE,method:"auto",instructions:"Enter code: WDJB-MJHT"})},
    "POST /provider/github-copilot/oauth/callback":async({json})=>{const error=await browser.promise;browser=Promise.withResolvers();if(error)return json(400,refusal(error));take("github-copilot","page");json(200,true)},
    "POST /provider/anthropic/oauth/authorize":({json})=>json(200,{url:PAGE,method:"code",instructions:"Paste the authorization code here: "}),
    "POST /provider/anthropic/oauth/callback":({body,json})=>{if(body.code!=="good-code")return json(400,refusal(`Invalid code ${body.code}`));take("anthropic",body.code);json(200,true)},
    ...Object.fromEntries(all.flatMap(({id})=>[[`PUT /auth/${id}`,({body,json})=>{if(refuses?.(id,body.key))return json(400,refusal(refuses(id,body.key)));take(id,body.key);json(200,true)}],
      [`DELETE /auth/${id}`,({json})=>{if(id!=="opencode"){kept.delete(id);providers.connected=providers.connected.filter(each=>each!==id)}json(200,true)}]])),
  }});
  return {...server,kept,providers,finish:error=>browser.resolve(error??null)};
}
export async function openCode2Accounts(){
  const list=[
    {id:"anthropic",name:"Anthropic",methods:[{type:"key",label:"API key"},{type:"env",names:["ANTHROPIC_API_KEY"]}],connections:[{type:"credential",id:"cred-1",label:"Work",method:"key"}]},
    {id:"google",name:"Google",methods:[{type:"env",names:["GEMINI_API_KEY"]},{type:"key"}],connections:[{type:"env",name:"GEMINI_API_KEY"}]},
    {id:"github",name:"GitHub",methods:[{id:"browser",type:"oauth",label:"Sign in with GitHub",form:[{key:"host",type:"string",title:"Host",required:true,placeholder:"github.com"},{key:"private",type:"boolean",title:"Private models"},{key:"build",type:"string",hidden:true,default:"stable"}]}],connections:[]},
    {id:"aws",name:"AWS",methods:[{id:"sso",type:"command",label:"AWS SSO",command:["aws","sso","login"]}],connections:[]},
    {id:"code",name:"Code Only",methods:[{id:"page",type:"oauth",label:"With a page"}],connections:[]},
  ];
  const of=id=>list.find(each=>each.id===id),kept=new Map(),removed=[];let status={status:"pending"};
  const time={created:0,expires:9e15},connect=id=>{of(id).connections=[{type:"credential",id:`cred-${id}`,label:id,method:"oauth"}]};
  const server=await startFakeOpenCode2({routes:{
    "GET /api/integration":({send})=>send(200,{location:{directory:"x"},data:list}),
    "POST /api/integration/anthropic/connect/key":({body,send})=>{kept.set("anthropic",body);of("anthropic").connections.push({type:"credential",id:"cred-2",label:"Mine",method:"key"});send(204)},
    "POST /api/integration/github/connect/oauth":({body,send})=>{kept.set("github",body);send(200,{location:{directory:"x"},data:{attemptID:"try-1",url:PAGE,instructions:"",mode:"auto",time}})},
    "GET /api/integration/github/connect/oauth/try-1":({send})=>{if(status.status==="complete")connect("github");send(200,{location:{directory:"x"},data:{...status,time}})},
    "DELETE /api/integration/github/connect/oauth/try-1":({send})=>{kept.set("cancelled",true);send(204)},
    "POST /api/integration/code/connect/oauth":({send})=>send(200,{location:{directory:"x"},data:{attemptID:"try-2",url:PAGE,instructions:"Paste the code",mode:"code",time}}),
    "GET /api/integration/code/connect/oauth/try-2":({send})=>send(200,{location:{directory:"x"},data:{status:of("code").connections.length?"complete":"pending",time}}),
    "POST /api/integration/code/connect/oauth/try-2/complete":({body,send})=>{if(body.code!=="good-code")return send(400,{_tag:"InvalidRequestError",message:"That code is not the one."});kept.set("code",body.code);connect("code");send(204)},
    ...Object.fromEntries(["cred-1","cred-2","cred-github","cred-code"].map(id=>[`DELETE /api/credential/${id}`,({send})=>{removed.push(id);for(const each of list)each.connections=each.connections.filter(connection=>connection.id!==id);send(204)}])),
  }});
  return {...server,list,kept,removed,ends:next=>{status=next}};
}
