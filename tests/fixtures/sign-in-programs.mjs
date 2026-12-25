// The harness programs that sign in in a terminal, on a computer of a test's own: a launcher for each in a folder of its PATH, which starts
// sign-in-program.mjs, and what the same programs answer Trebell's checks, by the account that stand-in keeps. Nothing of a real one is started.
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PROGRAM=new URL("./sign-in-program.mjs",import.meta.url),windows=process.platform==="win32";
const NAMES=["claude","cursor-agent","grok","muse"],said=stdout=>({ok:true,code:0,error:null,stdout,stderr:""}),failed=(stderr,stdout="")=>({ok:false,code:1,error:null,stdout,stderr});
const HELP="Usage\n\nCommands:\n  login   Sign in\n  logout  Sign out\n  status  Show who is signed in\n";
/**
 * bin: a folder on PATH. root: the test's folder. accounts: who is signed in at first, by the program's name; inTerminal signs somebody in as a terminal
 * of the person's own does. at: where a program lies. answers go to harnessPrograms (by the program's name and first word) or, as functions of the
 * arguments, to harnessComputer (byName).
 */
export async function signInPrograms({bin,root,accounts={},scenario={}}){
  await mkdir(bin,{recursive:true});const set=next=>writeFile(join(root,"sign-in.json"),JSON.stringify(next));await set(scenario);
  for(const name of NAMES){
    if(windows){
      // As npm lays a script out: its launcher names the script in its own folder, which the Agent SDK then starts itself.
      await writeFile(join(bin,name+".mjs"),`process.argv.splice(2,0,${JSON.stringify(name)},${JSON.stringify(root)});await import(${JSON.stringify(PROGRAM.href)});\n`);
      await writeFile(join(bin,name+".cmd"),`@"${process.execPath}" "%~dp0\\${name}.mjs" %*\r\n`);
    }
    else{await rm(join(bin,name),{force:true});await writeFile(join(bin,name),`#!/bin/sh\nexec "${process.execPath}" "${fileURLToPath(PROGRAM)}" ${name} "${root}" "$@"\n`,{mode:0o755})}
  }
  const file=name=>join(root,`account-${name}.json`),account=async name=>existsSync(file(name))?JSON.parse(await readFile(file(name),"utf8")):null;
  for(const [name,who] of Object.entries(accounts))await writeFile(file(name),JSON.stringify(who));
  const world={help:HELP,keeps:new Set(),set,account,at:name=>join(bin,windows?name+".cmd":name),inTerminal:(name,who)=>writeFile(file(name),JSON.stringify(who)),browser:name=>writeFile(join(root,`browser-${name}`),""),
    started:async()=>(await readFile(join(root,"started.log"),"utf8").catch(()=>"")).split("\n").filter(Boolean).map(line=>JSON.parse(line))};
  const out=async name=>{if(world.keeps.has(name))return failed(`Error: could not reach https://${name}.example/logout?token=page-secret-9`);await rm(file(name),{force:true});return said("Successfully logged out.\n")};
  const VERSIONS={"cursor-agent":"2026.09.26-dd393fe",muse:"muse 1.4.14"},byName={
    async claude(args,{env={}}={}){
      if(args.includes("--help"))return said(world.help);
      if(args[1]==="logout")return out("claude");
      const who=await account("claude");if(args[0]!=="auth")return null;
      if(env.ANTHROPIC_API_KEY)return said(JSON.stringify({loggedIn:true,authMethod:"api_key",apiProvider:"firstParty",apiKeySource:"ANTHROPIC_API_KEY"}));
      return who?said(JSON.stringify({loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",email:who.email,orgName:who.organization??`${who.email}'s Organization`,subscriptionType:who.plan})):failed("",JSON.stringify({loggedIn:false,authMethod:"none",apiProvider:"firstParty"}));
    },
    async "cursor-agent"(args){
      if(args.includes("--help"))return said(world.help);
      if(args[0]==="logout")return out("cursor-agent");
      if(args[0]!=="about")return null;
      const who=await account("cursor-agent");return said(JSON.stringify({cliVersion:"2026.09.26-dd393fe",...(who?.plan?{subscriptionTier:"Pro"}:{}),userEmail:who?.email??null}));
    },
    async grok(args){
      if(args.includes("--help"))return said(world.help);
      if(args[0]==="logout")return out("grok");
      return args[0]==="models"?said(await account("grok")?"You are logged in to Grok Build.\n":"You are not logged in.\n"):null;
    },
    async muse(args){if(args.includes("--help"))return said(world.help);return args[0]==="logout"?out("muse"):null},
  };
  for(const [name,version] of Object.entries(VERSIONS)){const answer=byName[name];byName[name]=async(args,options)=>args[0]==="--version"?said(version+"\n"):answer(args,options)}
  return Object.assign(world,{byName,
    /** The same for harnessPrograms, with the version each says it is. */
    answers:Object.fromEntries([["claude","2.1.330 (Claude Code)"],["cursor-agent","2026.09.26-dd393fe"],["grok","grok 1.0.41"]].flatMap(([name,version])=>[[`${name} --version`,said(version+"\n")],...["auth","about","models","logout","--help"].map(word=>[`${name} ${word}`,(_ms,args,options)=>byName[name](args,options)])]))});
}
