import { InstallFailure } from "./harness-install-failure.mjs";
import { installTool, npmInstallArgs, shownCommand, startedOpenCode } from "./harness-install-plan.mjs";
import { failsHere, harnessReleaseSupport, releaseLine } from "./harness-releases.mjs";

// What the new UI offers for the program a harness's profile runs, and what its Update starts (docs/ui-spec/17-harnesses.md HARNESS-UPDATE-01,
// HARNESS-VERSION-01; S3-23, S3-33): the tool that put the program there takes it to the newest release of its line that it can have now and that is not
// known to fail. The runtime manager reads what is out and starts what is planned here; no command holds a word of what a server answered but a version.

const VERSION=/^v?(\d+)\.(\d+)\.(\d+)$/,DAY_MS=86_400_000;
const parts=version=>VERSION.exec(String(version??"").trim())?.slice(1).map(Number)??null;
/** Two releases in order, each an X.Y.Z. */
export const inOrder=(a,b)=>{const [one,two]=[parts(a),parts(b)];return one[0]-two[0]||one[1]-two[1]||one[2]-two[2]};

/**
 * The tools other than npm that keep programs, by the name the wire has for each. to(package, version, own): what the tool is started with for one release,
 * own being its own version; newest(name, cask): the same for one that takes the newest release it knows of. quiet: what keeps WinGet from asking anything
 * and from showing a window, which the command a person reads leaves out. nothingNewer: how it ends with nothing to do. asks: whether it can ask for a password
 * or for Windows' permission, for which a person has to be there (HARNESS-AUTO-01).
 */
const TOOLS=Object.freeze({
  bun:{name:"bun",command:"bun",to:(name,version)=>["add","-g",`${name}@${version}`]},
  // pnpm runs a package's own install script only when it is told to, and one before 10.4 refuses an option it does not know.
  pnpm:{name:"pnpm",command:"pnpm",to:(name,version,own)=>["add","-g",...(parts(own)&&inOrder(own,"10.4.0")>=0?[`--allow-build=${name}`]:[]),`${name}@${version}`]},
  "vite-plus":{name:"Vite+",command:"vp",to:(name,version)=>["install","-g",`${name}@${version}`]},
  yarn:{name:"Yarn",command:"yarn",to:(name,version)=>["global","add",`${name}@${version}`]},
  volta:{name:"Volta",command:"volta",to:(name,version)=>["install",`${name}@${version}`]},
  homebrew:{name:"Homebrew",command:"brew",newest:(name,cask)=>["upgrade",...(cask?["--cask"]:[]),name],asks:cask=>cask===true},
  winget:{name:"WinGet",command:"winget",newest:name=>["upgrade","--id",name,"--exact"],quiet:["--silent","--accept-source-agreements","--accept-package-agreements","--disable-interactivity"],nothingNewer:0x8A15002B,asks:()=>true},
  mise:{name:"mise",command:"mise",newest:name=>["upgrade",name]},
});
/** What keeps a program, by its name: a tool, or the program's own updater under the program's name. null for what nothing explains. */
export const toolNamed=(by,program)=>({npm:"npm",launcher:"Meta's launcher",download:"Trebell Code"}[by]??TOOLS[by]?.name??(by==="own"?program:null));

/** What npm was told to wait for (`npm config get before min-release-age min-release-age-exclude`): {days} or {until}, or null where it takes this package's releases at once. */
export function npmWaiting(said,packageName){
  const told=Object.fromEntries(String(said??"").split(/\r?\n/).map(line=>[line.slice(0,line.indexOf("=")).trim(),line.slice(line.indexOf("=")+1).trim()]));
  const fits=pattern=>new RegExp("^"+pattern.replace(/[.+?^${}()|[\]\\]/g,"\\$&").replace(/\*+/g,stars=>stars.length>1?".*":"[^/]*")+"$").test(packageName);
  if(String(told["min-release-age-exclude"]??"").split(",").map(item=>item.trim()).filter(Boolean).some(fits))return null;
  const days=Number(told["min-release-age"]),until=Date.parse(told.before);
  return told["min-release-age"]&&days>0?{days}:Number.isFinite(until)?{until}:null;
}
/**
 * The newest release that an update may go to: {version, atMs, held}, held being a newer one that npm on this computer does not take yet. out: the releases
 * there are, each with the time it came out or null. latest: the one its channel names, which nothing goes past. line: the major an install stays in, or null.
 * works(version): whether it is not known to fail. waiting: npm's own (npmWaiting).
 */
export function releaseToOffer(out,{latest=null,line=null,works=()=>true,waiting=null,now=Date.now()}={}){
  const inLine=version=>line===null||parts(version)[0]===line,end=parts(latest)&&inLine(latest)?latest:null;
  const fits=Object.keys(out).filter(version=>parts(version)&&inLine(version)&&(!end||inOrder(version,end)<=0)&&works(version)).sort(inOrder);
  const until=waiting?.until??(waiting?.days?now-waiting.days*DAY_MS:Infinity),version=fits.filter(item=>!(out[item]>until)).at(-1)??null,newest=fits.at(-1)??null;
  return {version,atMs:version?out[version]:null,held:newest&&newest!==version?{version:newest,fromMs:waiting.days?out[newest]+waiting.days*DAY_MS:null}:null};
}

/**
 * The manager's own reads and answers, which this puts together:
 * - platform, env, now(), nameOf(kind), releases: the table of releases;
 * - packageOf(kind, version): the npm package of a harness's line. ownerOf(instance, version): who put its program there, with the paths. Both, and newest, get
 *   a release past what works as one of the last line that does (inLine);
 * - newest(instance, version, owner): how the newest release is read, {key, read, from}. kept(key, {read, fresh, waitMs}): what a read gave, kept two hours;
 * - run(command, args): a tool's own answer, with failure where it did not work. outOf(package): every release npm's registry has of a package, each with
 *   its time or null. present(command): whether a tool can be started here. held(kind, prefix, package): whether another package has the harness's command in
 *   an npm prefix, which npm does not replace.
 */
export function createHarnessUpdates({platform,env,now,nameOf,releases,packageOf,ownerOf,newest,kept,run,outOf,present,held}){
  const works=(kind,version)=>!failsHere(harnessReleaseSupport(kind,version,releases)?.status);
  // Tools that ended with nothing newer to give, by the program and the release that was out then: Update comes back with the next one.
  const behind=new Map(),place=owner=>JSON.stringify([owner.kept.by,owner.real]);
  const inLine=(kind,version)=>{const line=releaseLine(kind,version,releases);return line===null||parts(version)?.[0]===line?version:`${line}.0.0`};
  function ownerWithTool(instance,version){
    let owner=ownerOf(instance,inLine(instance.kind,version));const home=env.USERPROFILE||env.HOME,script=instance.kind==="opencode"&&owner.method==="manual"&&!owner.by&&owner.real?startedOpenCode(owner.real,{home,platform}):null;
    if(script)owner={...owner,method:"native",binary:script,real:script};
    return {...owner,kept:installTool(owner,{paths:owner})};
  }
  // A read that a job needs says why it failed; what is only shown stays as it was.
  async function read(key,run,limits){
    const {fresh}=limits;let failure=null;const value=await kept(key,{...limits,read:async()=>{try{return await run()}catch(error){failure=error;throw error}}});
    if(fresh&&failure)throw failure;
    return value;
  }
  const npmSays=async(args,options)=>{const answer=await run("npm",args,options);if(!answer.ok)throw answer.failure;return answer.stdout};
  // {version, atMs, held}: the newest release this program can go to with the tool that keeps it.
  async function offered(instance,current,owner,{dated,...limits}){
    const {kind}=instance,{by}=owner.kept,line=releaseLine(kind,current,releases),packageName=packageOf(kind,inLine(kind,current)),{fresh,waitMs}=limits,source=newest(instance,inLine(kind,current),owner);
    const latest=await read(source.key,source.read,limits),told=by==="npm"?await read("npm config",()=>npmSays(["config","get","before","min-release-age","min-release-age-exclude"]),limits):null,waiting=npmWaiting(told,packageName);
    // Until npm has said whether it waits, nothing is offered that it might not take.
    if(!latest||(by==="npm"&&told===null&&waitMs===0)){
      if(fresh)throw new InstallFailure("offline",`Trebell Code could not read the newest ${nameOf(kind)} release from ${source.from}. Nothing was installed.`);
      return {version:null,held:null};
    }
    const good=works(kind,latest)&&(line===null||parts(latest)[0]===line);
    if(good&&!waiting&&!dated)return {version:latest,held:null};
    // One that takes the newest there is takes no other: none is offered until the maker's newest is one that works.
    if(!takes(kind,owner))return {version:good?latest:null,held:null};
    const out=await read(`every ${packageName}${by==="npm"?" of npm":""}`,()=>by==="npm"?npmSays(["view",packageName,"versions","time","--json"],{keep:8*1024*1024}).then(everyRelease):outOf(packageName),limits);
    return out?releaseToOffer(out,{latest,line,works:version=>works(kind,version),waiting,now:now()}):{version:good&&!waiting?latest:null,held:null};
  }
  // Whether an update with the tool that keeps this program can go to another release than the newest.
  const takes=(kind,{kept:{by}})=>by==="npm"||Boolean(TOOLS[by]?.to)||(by==="own"&&kind==="opencode");
  // What is started for a release, or null where the person has to do it. byName: the release was asked for, and is not only the newest.
  async function stepFor(instance,current,owner,version,{byName,limits}){
    const {kind}=instance,{by,name,cask}=owner.kept,packageName=packageOf(kind,inLine(kind,version??current));
    if(by==="npm")return version&&!held(kind,owner.prefix,packageName)?{command:"npm",args:npmInstallArgs(packageName,version,owner.prefix),pinned:true}:null;
    if(by==="own"){
      // OpenCode's upgrade works out by itself who installed it, and can take npm's for its own: it is told who did (P-252).
      if(kind==="opencode")return version?{command:owner.binary,args:["upgrade",version,"--method","curl"],pinned:true}:null;
      if(byName)return kind==="claude"?{command:owner.binary,args:["install",version],pinned:true}:null;
      return {command:owner.binary,args:owner.args,env:owner.env,pinned:false};
    }
    const tool=TOOLS[by];if(!tool||(tool.to?!version:byName||!name))return null;
    const own=by==="pnpm"?parts(await kept("pnpm --version",{...limits,read:async()=>{const answer=await run("pnpm",["--version"]);return answer.ok?answer.stdout.trim():null}}))?.join("."):null;
    const args=tool.to?tool.to(packageName,version,own):tool.newest(name,cask);
    return {command:tool.command,args:[...args,...(tool.quiet??[])],shown:args,pinned:Boolean(tool.to),takesNewest:!tool.to,tool:tool.name,nothingNewer:tool.nothingNewer,here:present(tool.command)};
  }
  /**
   * What is known of a newer release of the harness a profile runs, for its status, with step: what a job starts. current: the version the program names.
   * version: a release asked for by its number. dated: with the time the release came out. The rest goes to kept(): fresh, for a job, reads again and says why a
   * read fails; without it an answer is waited for as long as waitMs, and what was read before is as good as kept() takes it for.
   */
  async function find(instance,current,{version=null,dated=false,...limits}={}){
    const {kind}=instance,owner=ownerWithTool(instance,current),{by}=owner.kept,support=harnessReleaseSupport(kind,current,releases),bad=failsHere(support?.status);
    const about={current,latest:null,newer:false,canUpdate:false,by,tool:toolNamed(by,nameOf(kind)),command:null,binary:owner.real,held:null};
    if(!parts(current))return {...about,step:null};
    const asked=version??support?.install??null,found=asked?{version:asked,held:null}:await offered(instance,current,owner,{...limits,dated}),latest=found.version;
    // For one that does not work here, what is offered is what puts it right, also when that is an older one.
    const newer=Boolean(latest)&&(bad||inOrder(current,latest)<0),back=Boolean(latest)&&inOrder(latest,current)<0;
    const step=await stepFor(instance,current,owner,latest,{byName:Boolean(asked)||back,limits}),late=newer&&behind.get(place(owner))===latest;
    return {...about,latest,newer,held:found.held,...(found.atMs?{outAtMs:found.atMs}:{}),canUpdate:Boolean(step)&&step.here!==false&&!late,...(late?{toolBehind:true}:{}),
      command:step?shownCommand(step.command,step.shown??step.args,platform)+homeNote(owner.env):null,step,asks:TOOLS[by]?.asks?.(owner.kept.cask)===true};
  }
  return {
    find,
    /** Says that the tool of this program had nothing newer to give while this release was out. */
    hadNothing(instance,current,latest){behind.set(place(ownerWithTool(instance,current)),latest)},
  };
}
// The home that an update runs with, as the command alone does not say it: a copy can live in another one than the profile names.
export const homeNote=env=>["CODEX_HOME","GROK_HOME"].filter(name=>env?.[name]).map(name=>` (with ${name} set to ${env[name]})`).join("");
/** The releases in what `npm view <package> versions time --json` prints, each with the time it came out or null. A version that was taken back has a time and is not among them. */
export function everyRelease(said){
  const {versions,time}=JSON.parse(said),out={};
  for(const version of [versions??[]].flat())if(parts(version)){const at=Date.parse(time?.[version]);out[version]=Number.isFinite(at)?at:null}
  return out;
}
