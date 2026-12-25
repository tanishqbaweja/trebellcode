import { signInAntigravityProfile, signOutAntigravityProfile } from "./antigravity-auth.mjs";
import { signInToCodex, signOutOfCodex } from "./codex-sign-in.mjs";
import { HARNESS_API_KEY } from "./harness-auth.mjs";
import { saidLine } from "./harness-state.mjs";
import { JobFailure } from "./jobs.mjs";
import { openCodeProviders } from "./opencode-providers.mjs";
import { signInSaid } from "./sign-in-output.mjs";
import { notFinished, SIGN_IN_MS, signInWithProgram } from "./sign-in-program.mjs";

// Signing in to the harnesses of this computer and out of them inside the app (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01; S3-26). Each harness
// signs in by its maker's own way: Codex through its app-server, OpenCode through its server, Antigravity over its protocol, and the others with
// their own command in a terminal that nobody sees. Here is which of these a harness takes and what goes on around it. What a harness keeps of its
// sign-in is never read, and its page, a code and a key go to nobody but the window that signs in and the harness.

/** What stopped Antigravity's sign-in (antigravity-auth.mjs), as the codes a window has words for. */
const TROUBLES={"no-subscription":"no-plan","no-answer":"not-finished","no-session":"no-start","no-ipv6":"no-ipv6"};
/** A press the server does not take now: ask, what the person has to agree to first (count, everywhere), or busy. */
export class SignInRefused extends Error{constructor(code,message,facts={}){super(message);Object.assign(this,{code,facts,status:409})}}

/**
 * jobs: the server's slow actions. runtimes: its AgentRuntimeManager. use: what runs in profiles of a harness here (harness-jobs.mjs), and stop(profiles),
 * which ends it all, turns too. version: Trebell Code's. serverEnv: the server's own environment. times: how long a sign-in, the first word of a
 * program and Antigravity may take, for a test.
 */
export function createHarnessSignIn({jobs,runtimes,use,version="0.0.0",serverEnv=process.env,times={},fetchImpl=fetch}){
  const allMs=times.allMs??SIGN_IN_MS,otherWays=new Map();
  const nameOf=({kind})=>runtimes.nameOf(kind),commandOf=(instance,action)=>runtimes.authCommand(instance,{action,environmentId:null});
  const openCode=async instance=>openCodeProviders(await runtimes.openCodeServer(instance));
  const signedIn=instance=>runtimes.knownStatus(instance).account?.own===true;

  // The person has allMs where a harness itself sets no limit. A wait that is cut off ends with that.
  async function withinTime(act,work){
    let timer;const over=new Promise((_resolve,reject)=>{timer=setTimeout(()=>{reject(notFinished(allMs));act.done()},allMs)});over.catch(()=>{});
    try{return await Promise.race([work({...act,ask:needs=>Promise.race([act.ask(needs),over])}),over])}finally{clearTimeout(timer)}
  }
  const WAYS={
    async codex(act,instance,{byCode}){
      act.step("Opening the page");const server=await runtimes.codexServer(instance);
      try{await withinTime(act,limited=>signInToCodex(limited,{...server,byCode,fetchImpl,otherWay:change=>otherWays.set(instance.id,change)}))}
      finally{otherWays.delete(instance.id)}
    },
    // It opens Google's page itself and does not say which, so there is none to open again. One account at a time: the one it has goes first.
    async antigravity(act,instance){
      let opened;const page=new Promise(resolve=>{opened=resolve});
      const signing=signInAntigravityProfile(runtimes,instance,{version,signal:act.signal,signOutFirst:signedIn(instance),onPage:()=>opened(true),...(times.antigravityMs?{timeoutMs:times.antigravityMs}:{})}).finally(()=>{opened(false);act.done()});signing.catch(()=>{});
      if(await page){act.step("Waiting for the browser");await act.ask({opened:true})}
      await signing;
    },
    async opencode(act,instance,{provider,way,key,fields,about}){
      const server=await openCode(instance);
      try{
        act.signal.throwIfAborted();await server.list();about.name=server.named(provider)?.name;
        if(key!==null){act.step("Connecting");await server.key({provider,way,key,fields})}
        else await withinTime(act,async limited=>{
          act.step("Opening the page");const page=await server.page({provider,way,fields});
          try{
            act.step("Waiting for the browser");
            const typed=limited.ask({open:page.open,show:page.show,paste:page.byCode}).then(async code=>{if(!page.byCode||code===null)return page.ended;act.step("Checking the account");await page.finish(code)});
            await Promise.race([typed,...(page.ended?[page.ended]:[])]);act.done();
          }finally{page.stop()}
        });
        const providers=await server.list(),connected=server.named(provider);
        if(!connected?.connected)throw new JobFailure(`OpenCode still lists ${connected?.name??provider} as not connected.`,{code:"refused"});
        return {providers};
      }finally{server.close()}
    },
    async program(act,instance){
      const {command,args}=commandOf(instance,"login"),env=runtimes.childEnv(instance,{key:false});
      const run=()=>signInWithProgram(act,{command,args,env,serverEnv,allMs,pageMs:times.pageMs});
      let ended=await run();
      // One that keeps the account it has, and asks for nothing, is signed out for another.
      if(ended.ok&&!ended.asked&&signedIn(instance)){await leave.program(instance);ended=await run()}
      if(!ended.ok)throw new JobFailure(ended.said??"",{code:"refused"});
      return ended;
    },
  };
  /** How each of them signs out. */
  const leave={
    codex:async instance=>signOutOfCodex(await runtimes.codexServer(instance)),
    antigravity:instance=>signOutAntigravityProfile(runtimes,instance,{version}),
    async program(instance){
      const {ok,stdout,stderr,error}=await runtimes.runCli(instance,commandOf(instance,"logout").args,{timeoutMs:30_000,environmentId:null});
      if(!ok)throw new Error(signInSaid(`${stdout}\n${stderr}`)??error??"It did not say why.");
    },
  };
  const wayOf=({kind},all)=>all[kind]??all.program;
  /** Why a sign-in did not go through, for the window. hidden: what of it must not be told. about: what its words name. */
  function failed(error,hidden,about){
    const facts={...about,...(error?.trouble==="no-answer"?{minutes:5}:{}),...error?.facts},named=Object.values(facts).some(value=>value!==undefined)?{facts}:{};
    if(error instanceof JobFailure)return new JobFailure(error.message,{code:error.code,...named});
    if(error?.trouble)return new JobFailure(error.said??"",{code:TROUBLES[error.trouble]??"refused",...named});
    return new JobFailure(signInSaid(error?.message??error,hidden)??"",{code:error?.codexSpawnFailed||error?.code==="ENOENT"?"cannot-start":"refused",...named});
  }
  // Whether the harness has an account now and starts with it is its own to say, once it was asked again.
  function judge(instance,said){
    const {state,said:printed=null}=runtimes.stateOf(instance);
    if(state==="signed-out")throw new JobFailure(said??"",{code:"refused"});
    if(state==="not-answering"||state==="wrong-version")throw new JobFailure(printed??"",{code:"no-start"});
  }
  // What a press would take away that the person may not have in mind: threads that work, and the sign-in of the terminal.
  const askFirst=(instance,profiles,everywhere=false)=>{
    const count=use.working(profiles);
    if(count||everywhere)throw new SignInRefused("ask",count?`${count} thread${count===1?" is":"s are"} working in ${nameOf(instance)}.`:`This signs ${nameOf(instance)} out in the terminal too.`,{count,everywhere});
  };
  const onItsOwn=instance=>{if(runtimes.authMethod(instance)===HARNESS_API_KEY)throw new Error(`${instance.displayName||nameOf(instance)} runs on an API key. Set it to its own sign-in first.`)};

  /**
   * Starts the sign-in of a profile, or gives the one that runs. byCode: with a code to type, also in place of a page that is waited for. agreed: the
   * person knows that it stops the threads that work on the account before.
   */
  async function signIn(instance,{provider=null,way=null,key=null,fields={},byCode=false,agreed=false}={}){
    const {kind,id}=instance,profiles=runtimes.onSameSignIn(instance),ofProvider=kind==="opencode";let ended;
    onItsOwn(instance);if(ofProvider!==(provider!==null))throw new Error(ofProvider?"OpenCode is signed in to one of its providers at a time.":`${nameOf(instance)} has no providers of its own.`);
    if(byCode)await otherWays.get(id)?.();
    if(!ofProvider&&!agreed&&runtimes.workOf(instance)!=="signIn")askFirst(instance,profiles);
    return jobs.start({kind:"harness.signIn",target:{harness:kind,profile:id,...(ofProvider?{provider}:{})},step:`Starting ${nameOf(instance)}`,canCancel:true,together:[`harness:${kind}`],waiting:({target})=>`Waiting for ${runtimes.nameOf(target.harness)}`,
      begun:()=>{ended=runtimes.beginWork([instance],"signIn")},over:()=>ended(),run:async act=>{
        const folder=runtimes.folderTrouble(instance),about={};if(folder)throw new JobFailure(folder,{code:"no-folder"});
        try{
          const came=await wayOf(instance,WAYS)(act,instance,{provider,way,key,fields,byCode,about});
          act.stoppable(false);act.step("Checking the account");
          // The account before is no longer that of a thread: one that works on it now, where the person agreed, is stopped, and another goes to the new one next.
          await (agreed?use.stop:use.close)(profiles);await use.changed(profiles);await runtimes.askAfresh(profiles,id);
          if(!ofProvider)judge(instance,came?.said);
          return ofProvider?came:{};
        }catch(error){
          // It may have left the account it had before it failed. Nobody waits for that to be known.
          void runtimes.askAfresh([instance],id).catch(()=>{});throw act.signal.aborted?error:failed(error,[key],about);
        }
      }});
  }
  /** Signs a profile out, and ends what runs in it once the person agreed, or takes away what its OpenCode keeps of one provider, which ends no turn. */
  async function signOut(instance,{provider=null,agreed=false}={}){
    const {kind,id}=instance,profiles=runtimes.onSameSignIn(instance),ofProvider=kind==="opencode";let providers=null;
    onItsOwn(instance);if(ofProvider!==(provider!==null))throw new Error(ofProvider?"OpenCode is signed out of one of its providers at a time.":`${nameOf(instance)} has no providers of its own.`);
    if(runtimes.workOf(instance))throw new SignInRefused("busy",`Something else goes on with ${nameOf(instance)}. Try again once it has ended.`);
    if(!ofProvider&&!agreed)askFirst(instance,profiles,runtimes.knownStatus(instance).account?.everywhere===true);
    const stopped=ofProvider?0:await use.stop(profiles);
    try{
      if(ofProvider){
        const server=await openCode(instance);
        try{
          await server.list();await server.remove(provider);providers=await server.list();
          const left=server.named(provider);if(left?.connected)throw new Error(`OpenCode still has ${left.name} from its own settings.`);
        }finally{server.close()}
        await use.close(profiles);
      }else await wayOf(instance,leave)(instance);
    }finally{await use.changed(profiles);await runtimes.askAfresh(profiles,id)}
    if(!ofProvider&&signedIn(instance))throw new Error(`${nameOf(instance)} still has an account.`);
    return {ok:true,stopped,...(ofProvider?{providers}:{})};
  }
  /** The providers an OpenCode can be connected to, each with its ways. */
  async function ways(instance){const server=await openCode(instance);try{return {providers:await server.list()}}finally{server.close()}}
  return {signIn,signOut,ways};
}

const wordOr=(value,without=null)=>typeof value==="string"&&value.trim()?value.trim():without;
/** What POST /api/agent-runtime-auth answers the new UI: the job of a sign-in, the providers of an OpenCode, or how many threads a sign-out stopped. */
export async function answerSignIn({signIn,signOut,ways},runtimes,{action="login",instanceId,environmentId=null,provider,way,key,fields,code,agreed}){
  const options={provider:wordOr(provider),agreed:agreed===true};
  try{
    const instance=runtimes.instances().find(({id,kind})=>id===instanceId&&kind!=="native");if(!instance)throw new Error("There is no such harness here.");
    if(environmentId!==null)throw new Error("Trebell Code signs in inside the app on this computer alone.");
    if(action==="login")return {status:202,value:{job:await signIn(instance,{...options,way:wordOr(way),key:wordOr(key),byCode:code===true,fields:fields&&typeof fields==="object"?fields:{}})}};
    if(action==="logout")return {status:200,value:await signOut(instance,options)};
    if(action==="ways"&&instance.kind==="opencode")return {status:200,value:await ways(instance)};
    throw new Error("A harness is signed in or out.");
  }catch(error){
    const refused=error instanceof SignInRefused;
    return {status:refused?error.status:action==="ways"?503:400,value:{error:saidLine(error?.message??error)??"It did not say why.",...(refused?{code:error.code,...error.facts}:{})}};
  }
}
