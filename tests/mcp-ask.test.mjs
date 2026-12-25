import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { basename, dirname } from "node:path";
import { filledIn } from "../src/connections.mjs";
import { askServer, firstWords } from "../src/mcp-ask.mjs";
import { mcpWeb, programDoing } from "./fixtures/mcp-stand-ins.mjs";

// What one MCP server is told to be once it was asked (docs/ui-spec/18-connections.md CONNECT-SERVERS-01, S3-42). The servers are stand-ins on this computer.
const LONG={timeout:60_000},of=server=>({id:"mcp-1",name:"files",variables:[],headers:[],args:[],folder:null,...server}),env=Object.fromEntries(Object.entries(process.env).filter(([name])=>name!=="CLAUDE_CONFIG_DIR"));
const ask=(server,options={})=>{const whole=of(server);return askServer(whole,filledIn(whole,{env:{}}),{env,folder:tmpdir(),...options})};
const web=async(t,options)=>{const stand=await mcpWeb(options);t.after(stand.close);return stand};

test("CONNECT-SERVERS-01: a program that works says how many tools it has, also one that prints a megabyte beside its answers",LONG,async()=>{
  const works={state:"works",why:null,facts:{},said:null,tools:2};for(const does of ["works","prints"])assert.deepEqual(await ask(programDoing(does)),works);
  // By its name too, whichever way this computer writes the name of PATH, and from the folder it starts in.
  const {args}=programDoing("works"),{PATH:_path,Path:_Path,...others}=env,node=basename(process.execPath);assert.deepEqual(await ask({kind:"program",command:node,args},{env:{...others,Path:dirname(process.execPath)}}),works);
  assert.equal((await ask({kind:"program",command:node,args},{env:{...others,Path:tmpdir()}})).why,"no-program");assert.deepEqual(await ask({kind:"program",command:"./"+node,args,folder:dirname(process.execPath)}),works);
});

test("CONNECT-SERVERS-01, CONNECT-SERVER-01 d: a program that does not work is told by why: it is not there, it ended, it never answered, or what answers is no MCP server",LONG,async()=>{
  assert.deepEqual(await ask({kind:"program",command:"no-such-program-here"}),{state:"failed",why:"no-program",facts:{program:"no-such-program-here"},said:null,tools:null});
  const ended=await ask(programDoing("ends","The folder is gone. token=abc123secret"));assert.deepEqual([ended.state,ended.why],["failed","ended"]);assert.match(ended.said,/^The folder is gone\./);
  const late=await ask(programDoing("silent"),{timeoutMs:1500});assert.deepEqual([late.why,late.facts,late.said],["timed-out",{count:2},"Still starting"]);
  assert.equal((await ask(programDoing("speaks","Welcome to files 2.0"),{timeoutMs:3000})).state,"failed");
});

test("CONNECT-SERVERS-01, CONNECT-SERVER-01: a web service works in the protocol's form of today and in the one before it, with all pages of its tools counted",LONG,async t=>{
  for(const older of [false,true]){const {url}=await web(t,{older});assert.deepEqual(await ask({kind:"web",url}),{state:"works",why:null,facts:{},said:null,tools:3},String(older))}
});

test("CONNECT-KEYS-01 c, CONNECT-SERVERS-01: a web service that wants a key, one that refuses the saved key and one that names a page to sign in are told apart, each with its own words",LONG,async t=>{
  const {url,asked}=await web(t,{bearer:"right"}),keyed=key=>({kind:"web",url,headers:[{name:"Authorization",value:"Bearer "+key}]}),told=async(...args)=>{const {state,why,status}=await ask(...args);return [state,why,status]};
  assert.deepEqual(await told({kind:"web",url}),["no-key","asks-key",401]);assert.deepEqual(await told(keyed("wrong"),{hasKey:true}),["no-key","key-refused",401]);assert.equal((await ask(keyed("right"),{hasKey:true})).state,"works");
  assert.equal((await ask({kind:"web",url})).said,"invalid key","the reason alone of an answer in JSON");assert.ok(asked.length>0);const signs=await web(t,{bearer:"right",signIn:true});assert.deepEqual(await told({kind:"web",url:signs.url}),["signed-out",null,401]);
});

test("CONNECT-SERVERS-01: an address that cannot be reached, one that refuses, one that is no MCP server and one that sends the request on elsewhere are told by why, and no other address gets what was sent",LONG,async t=>{
  const gone=await mcpWeb();await gone.close();const away=await ask({kind:"web",url:gone.url});assert.deepEqual([away.why,away.said],["away","ECONNREFUSED"]);
  const {url,on}=await web(t),told=async answers=>{on.answers=answers;const {why,said}=await ask({kind:"web",url});return [why,said]};
  assert.deepEqual(await told(()=>({status:503,text:"Down for repairs"})),["refused","Down for repairs"]);assert.equal((await told(()=>({status:404,text:"Nothing here"})))[0],"not-mcp");assert.equal((await told(()=>({status:200,text:"<html>Hello</html>",headers:{"content-type":"text/html"}})))[0],"not-mcp");
  const other=await web(t);assert.deepEqual(await told(({req})=>({status:307,headers:{location:other.url}})),["refused",`It sends requests on to ${new URL(other.url).origin}.`]);assert.equal(other.asked.length,0);
  // To another page of its own it may.
  on.answers=({req})=>req.url==="/mcp"?{status:308,headers:{location:"/mcp/"}}:null;assert.equal((await ask({kind:"web",url})).state,"works");
});

test("CONNECT-KEYS-01: what a server printed is its first words on one line, with the secrets in it covered",()=>{
  assert.equal(firstWords("\n\n  Could not open H:/notes  \nmore"),"Could not open H:/notes");assert.equal(firstWords("  \n "),null);assert.equal(firstWords("Refused key-9f3a2",text=>text.replace("key-9f3a2","[redacted]")),"Refused [redacted]");assert.equal(firstWords("a".repeat(900)).length,300);
});
