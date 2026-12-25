import { openCode2At, openCode2ServerInfo, openCodeAnswer, openCodeAt, openCodeLongRequestFetch } from "./opencode-agent-session.mjs";
import { signInAsks } from "./sign-in-output.mjs";

// The model providers an OpenCode can be connected to, and connecting one (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01, S3-26), through the
// calls of a server of its own. OpenCode keeps what it is given itself. Nothing it keeps is read here: neither a stored value nor its list of them.

/** How long its server may take to answer a question about its providers, once it has started. */
const ANSWER_MS=30_000;
/** How often an OpenCode 2 is asked whether the page was finished. */
const LOOK_MS=700;
const text=value=>typeof value==="string"&&value.trim()?value.trim():null;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// What a way asks for before it goes on, in one form for both lines of OpenCode: a text or one of several choices. when: the answers to other
// fields that it is asked for. A way that asks for anything else is not offered.
const choice=({label,value,hint=null,description=null})=>({value:String(value),label:String(label??value),about:text(hint)??text(description)});
const asPrompt=({type,key,message,placeholder,options,when})=>({key:String(key),label:String(message),kind:type==="select"?"choice":"text",placeholder:text(placeholder),required:true,...(type==="select"?{options:options.map(choice)}:{}),when:when?[when]:[]});
const KINDS={string:"text",boolean:"choice",number:"text",integer:"text"};
const asField=({type,key,title,description,placeholder,options,when,required,default:usual})=>({key:String(key),label:text(title)??String(key),about:text(description),kind:options?.length?"choice":KINDS[type],placeholder:text(placeholder),required:required===true,
  ...(options?.length?{options:options.map(choice)}:type==="boolean"?{options:[{value:"true",label:"Yes",about:null},{value:"false",label:"No",about:null}]}:{}),...(usual===undefined?{}:{value:String(usual)}),when:when??[]});
/** Whether a field is asked for, by what is answered so far. */
const asked=(field,answers)=>field.when.every(({key,op,value})=>(String(answers?.[key]??"")===String(value))===(op==="eq"));

/** The providers as a window gets them: those that are connected first, each part by name. */
const inOrder=providers=>providers.sort((a,b)=>Number(b.connected)-Number(a.connected)||a.name.localeCompare(b.name,"en"));

// OpenCode 1.x. A provider that names no way of its own takes an API key.
function line1({server,client},directory){
  const ask=async(what,request,options={})=>openCodeAnswer(await request({signal:AbortSignal.timeout(ANSWER_MS),...options}),what);
  const fieldsOf=method=>(method.prompts??[]).map(asPrompt);
  return {
    async list(){
      const [{all=[],connected=[]},ways]=await Promise.all([ask("provider list",options=>client.provider.list({directory},options)),ask("list of ways to sign in",options=>client.provider.auth({directory},options))]);
      return all.map(({id,name})=>({id,name:text(name)??id,connected:connected.includes(id),variable:null,
        ways:ways?.[id]?.length?ways[id].map((method,at)=>({id:String(at),kind:method.type==="api"?"key":"page",label:method.label,fields:fieldsOf(method)})):[{id:"key",kind:"key",label:"API key",fields:[]}]}));
    },
    key:({provider,key})=>ask("API key",options=>client.auth.set({providerID:provider,auth:{type:"api",key}},options)),
    async page({provider,way,fields}){
      const method=Number(way),{url,method:mode,instructions}=await ask("sign-in",options=>client.provider.oauth.authorize({providerID:provider,method,directory,inputs:fields},options)),stop=new AbortController();
      // It answers once the page was finished, or once it took the code from there.
      const finish=code=>ask("sign-in",options=>client.provider.oauth.callback({providerID:provider,method,directory,...(code===undefined?{}:{code})},options),{fetch:openCodeLongRequestFetch,signal:stop.signal});
      return {open:url,said:instructions,byCode:mode==="code",ended:mode==="code"?null:finish(),finish,stop:()=>stop.abort()};
    },
    remove:({id})=>ask("sign-out",options=>client.auth.remove({providerID:id},options)),
    close:()=>server.close?.(),
  };
}

// OpenCode 2.x. A connection is a credential it keeps, which can be taken away, or a variable of this computer, which cannot.
function line2({server,client},directory){
  const location={directory},options=()=>({signal:AbortSignal.timeout(ANSWER_MS)}),held=new Map();
  const wayOf=method=>method.type==="oauth"?{id:method.id,kind:"page",label:method.label}:method.type==="key"?{id:"key",kind:"key",label:text(method.label)??"API key"}:null;
  const typed=(fields,id,way)=>{
    const form=held.get(id)?.methods.find(method=>wayOf(method)?.id===way)?.form??[],answer={};
    for(const {key,type,default:usual} of form){const given=fields?.[key]??usual;if(given!==undefined&&given!=="")answer[key]=type==="boolean"?String(given)==="true":type==="number"||type==="integer"?Number(given):String(given)}
    return Object.keys(answer).length?{answer}:{};
  };
  return {
    async list(){
      await openCode2ServerInfo(client);
      const {data}=await client.integration.list({location},options());held.clear();for(const each of data)held.set(each.id,each);
      return data.map(({id,name,methods,connections})=>({id,name:text(name)??id,connected:connections.length>0,variable:connections.length>0&&connections.every(({type})=>type==="env")?connections[0].name:null,
        ways:methods.flatMap(method=>{const way=wayOf(method),form=(method.form??[]).filter(({hidden})=>!hidden);return way&&form.every(({type,options:several})=>KINDS[type]||several?.length&&type==="string")?[{...way,fields:form.map(asField)}]:[]})}))
        .filter(({connected,ways})=>connected||ways.length>0);
    },
    key:({provider,way,key,fields})=>client.integration.connect.key({integrationID:provider,key,location,...typed(fields,provider,way)},options()),
    async page({provider,way,fields}){
      const {data:{attemptID,url,instructions,mode}}=await client.integration.oauth.connect({integrationID:provider,methodID:way,location,...typed(fields,provider,way)},options()),its={integrationID:provider,attemptID,location};let stopped=false;
      const ended=(async()=>{
        while(!stopped){
          const {data:{status,message}}=await client.integration.oauth.status(its,options());
          if(status==="complete")return;
          if(status!=="pending")throw new Error(text(message)??"The page was open for too long.");
          await pause(LOOK_MS);
        }
      })();
      return {open:url,said:instructions,byCode:mode==="code",ended,finish:async code=>{await client.integration.oauth.complete({...its,code},options());await ended},stop(){stopped=true;void client.integration.oauth.cancel(its,options()).catch(()=>{})}};
    },
    async remove({id}){for(const connection of held.get(id)?.connections??[])if(connection.type==="credential")await client.credential.remove({credentialID:connection.id},options())},
    close:()=>server.close?.(),
  };
}

/** What a provider or a way that OpenCode does not list ends with. */
const unlisted=()=>new Error("OpenCode does not list that provider or way to sign in.");

/**
 * Starts a server of OpenCode, or takes the profile's own, for its providers. version: the OpenCode it is. Gives:
 * - list(): the providers, those that are connected first, each with its ways: a page to finish, or a key.
 * - key({provider, way, key, fields}): gives OpenCode a key. page({provider, way, fields}): begins at a page, and gives where it is, what OpenCode says
 *   beside it (show, a code to type there), whether it wants the code from there, ended for one that ends by itself, finish(code) and stop().
 * - remove(provider): takes away what OpenCode keeps of one. close(): ends the server.
 */
export async function openCodeProviders({version,command,cwd=process.cwd(),env,serverUrl=null,slower=1}){
  const later=/^2\./.test(String(version??"")),open=later?line2(await openCode2At({command,cwd,env,serverUrl,slower}),cwd):line1(await openCodeAt({command,cwd,env,serverUrl,slower}),cwd);
  let listed=[];
  const known=({provider,way,fields={}})=>{
    const found=listed.find(({id})=>id===provider)?.ways.find(({id})=>id===way);if(!found)throw unlisted();
    // Only what the way asks for goes on, and nothing of a field that the other answers rule out.
    return {provider,way,fields:Object.fromEntries(found.fields.filter(field=>asked(field,fields)&&fields[field.key]!==undefined).map(({key})=>[key,String(fields[key])])),kind:found.kind};
  };
  return {
    async list(){return listed=inOrder(await open.list())},
    named:id=>listed.find(each=>each.id===id)??null,
    async key({key,...of}){const way=known(of);if(way.kind!=="key")throw unlisted();await open.key({...way,key})},
    async page(of){
      const way=known(of);if(way.kind!=="page")throw unlisted();
      const page=await open.page(way);page.ended?.catch(()=>{});return {...page,show:page.byCode?null:signInAsks(page.said).show};
    },
    async remove(id){const found=listed.find(each=>each.id===id);if(!found)throw unlisted();await open.remove(found)},
    close:()=>open.close(),
  };
}
