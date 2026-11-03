// A BMP reaches Claude Code as a picture (the PNG of it), and a picture it cannot view goes with a note that says so; Stop interrupts
// at once, never after a process listing, and refuses every call asked for after it; a Claude Code session that starts on a thread
// with earlier messages reads their files and extracted text as a new message's (review of tour CL-A1-2, CL-A1-5, CL-A1-3).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { bmpToPng } from "../src/bmp-image.mjs";
import { ClaudeAgentSession, claudeUserContent } from "../src/claude-agent-session.mjs";
import { withPromptImagePath } from "../src/prompt-attachments.mjs";
import { fakeClaudeChildren, scriptedClaudeSdk } from "./fixtures/scripted-claude-sdk.mjs";

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,ms=5_000){const end=Date.now()+ms;while(Date.now()<end){const value=await check();if(value)return value;await wait(10)}return null}

// A BMP file: a 40-byte header, then the palette or the masks, then the rows (bottom-up unless the height is negative).
function bmp({width,height,bits,compression=0,palette=[],masks=[],rows}){
  const stride=Math.floor((bits*width+31)/32)*4,extra=palette.length*4+masks.length*4,offset=54+extra,size=offset+stride*Math.abs(height);
  const out=Buffer.alloc(size);out.write("BM",0,"latin1");out.writeUInt32LE(size,2);out.writeUInt32LE(offset,10);
  out.writeUInt32LE(40,14);out.writeInt32LE(width,18);out.writeInt32LE(height,22);out.writeUInt16LE(1,26);out.writeUInt16LE(bits,28);out.writeUInt32LE(compression,30);
  out.writeUInt32LE(palette.length,46);
  palette.forEach(([r,g,b],index)=>{out[54+index*4]=b;out[55+index*4]=g;out[56+index*4]=r});
  masks.forEach((mask,index)=>out.writeUInt32LE(mask,54+index*4));
  rows.forEach((row,index)=>row.copy(out,offset+index*stride));
  return out;
}
// The RGBA pixels of a PNG bmpToPng wrote, row by row from the top.
function pngPixels(png){
  assert.deepEqual([...png.subarray(0,8)],[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
  const width=png.readUInt32BE(16),height=png.readUInt32BE(20);let at=8,data=[];
  while(at<png.length){const length=png.readUInt32BE(at),type=png.toString("latin1",at+4,at+8);if(type==="IDAT")data.push(png.subarray(at+8,at+8+length));at+=12+length}
  const raw=inflateSync(Buffer.concat(data)),rows=[];
  for(let y=0;y<height;y++){const row=[];for(let x=0;x<width;x++)row.push([...raw.subarray(y*(width*4+1)+1+x*4,y*(width*4+1)+5+x*4)]);rows.push(row)}
  return rows;
}
const RED=[255,0,0,255],BLUE=[0,0,255,255],WHITE=[255,255,255,255],BLACK=[0,0,0,255];

test("a BMP of the kinds programs write becomes a PNG of the same picture, and one it cannot read gives none",()=>{
  // 24 bits, bottom-up: the file's first row is the picture's last. Red on the left, blue on the right, white below.
  const bgr=(...pixels)=>Buffer.from(pixels.flatMap(([r,g,b])=>[b,g,r]));
  assert.deepEqual(pngPixels(bmpToPng(bmp({width:2,height:2,bits:24,rows:[bgr(WHITE,WHITE),bgr(RED,BLUE)]}))),[[RED,BLUE],[WHITE,WHITE]]);
  // 32 bits with colour masks and alpha, top-down.
  const argb=(...pixels)=>{const out=Buffer.alloc(pixels.length*4);pixels.forEach(([r,g,b,a],index)=>out.writeUInt32LE(((a<<24)|(r<<16)|(g<<8)|b)>>>0,index*4));return out};
  const header=bmp({width:2,height:-1,bits:32,compression:3,masks:[0x00ff0000,0x0000ff00,0x000000ff],rows:[argb(RED,[0,0,255,128])]});
  assert.deepEqual(pngPixels(bmpToPng(header)),[[RED,[0,0,255,255]]],"a 40-byte header's three masks carry no alpha: opaque");
  // 8, 4 and 1 bits with a palette.
  assert.deepEqual(pngPixels(bmpToPng(bmp({width:3,height:1,bits:8,palette:[[255,0,0],[0,0,255]],rows:[Buffer.from([1,0,1])]}))),[[BLUE,RED,BLUE]]);
  assert.deepEqual(pngPixels(bmpToPng(bmp({width:3,height:1,bits:4,palette:[[0,0,0],[255,255,255]],rows:[Buffer.from([0x10,0x10])]}))),[[WHITE,BLACK,WHITE]]);
  assert.deepEqual(pngPixels(bmpToPng(bmp({width:3,height:1,bits:1,palette:[[0,0,0],[255,255,255]],rows:[Buffer.from([0b10100000])]}))),[[WHITE,BLACK,WHITE]]);
  // 16 bits, 5-5-5.
  assert.deepEqual(pngPixels(bmpToPng(bmp({width:1,height:1,bits:16,rows:[Buffer.from([0x00,0x7c])]}))),[[RED]]);
  // A run-length compressed BMP, a file cut short and no BMP at all give no PNG.
  assert.equal(bmpToPng(bmp({width:2,height:1,bits:8,compression:1,palette:[[0,0,0]],rows:[Buffer.from([0,0])]})),null);
  assert.equal(bmpToPng(bmp({width:2,height:2,bits:24,rows:[bgr(RED,BLUE),bgr(RED,BLUE)]}).subarray(0,60)),null);
  assert.equal(bmpToPng(Buffer.from("BM")),null);
  assert.equal(bmpToPng(Buffer.from("not a picture at all, nothing like one, no")),null);
});

test("a BMP goes to Claude Code as a PNG picture after its name, and a picture it cannot view goes with a note saying so",()=>{
  const square=join(tmpdir(),"attachments","1730000000001-1a2b3c4d-square.bmp");
  const picture=bmp({width:2,height:1,bits:24,rows:[Buffer.from([0,0,255,255,0,0])]});
  const content=claudeUserContent([withPromptImagePath({type:"image",mimeType:"image/bmp",data:picture.toString("base64")},square),{type:"text",text:"What does it show?"}]);
  assert.deepEqual(content.map(block=>block.type),["text","image","text"]);
  assert.equal(content[0].text,`[Image attachment "square.bmp" at ${square}]`);
  assert.equal(content[1].source.media_type,"image/png");
  assert.deepEqual(pngPixels(Buffer.from(content[1].source.data,"base64")),[[RED,BLUE]]);
  // A compressed BMP has no PNG: its line goes, and a note the reply can repeat to the person.
  const compressed=bmp({width:2,height:1,bits:8,compression:1,palette:[[0,0,0]],rows:[Buffer.from([0,0])]});
  assert.deepEqual(claudeUserContent([withPromptImagePath({type:"image",mimeType:"image/bmp",data:compressed.toString("base64")},square),{type:"text",text:"What does it show?"}]),[
    {type:"text",text:`[Image attachment "square.bmp" at ${square}]`},
    {type:"text",text:"[The picture \"square.bmp\" is of a kind Claude Code cannot view, so it was not shown to you.]"},
    {type:"text",text:"What does it show?"},
  ]);
});

// A Claude Code process (pid 4242) whose command runs a shell (5001) and its program (5002), as Windows lists them; once Claude Code
// has closed, the shell and the program still run. Each listing takes listMs, and the events say when one starts and ends.
const FILETIME_1970=116444736000000000n,created=ms=>BigInt(ms)*10000n+FILETIME_1970;
function commandHost({listMs=200,treeDelayMs=20,exits={}}={}){
  const events=[],ended=[],at=Date.now();let closed=false;
  const rows=()=>[...(closed?[]:[{pid:4242,ppid:1,created:created(at)}]),{pid:5001,ppid:4242,created:created(at+50)},{pid:5002,ppid:5001,created:created(at+60)}];
  const {spawnChild:fake,children}=fakeClaudeChildren(exits);
  const {sdk,calls}=scriptedClaudeSdk({spawn:true,control:{interrupt:()=>{events.push("interrupt")}},turn:async({message,emit,signal,options})=>{
    if(message.priority==="now")return;
    emit({type:"assistant",parent_tool_use_id:null,uuid:"a-1",message:{id:"m-1",content:[{type:"tool_use",id:"bash-1",name:"Bash",input:{command:"node slow.js"}}]}});
    await options.canUseTool("Bash",{command:"node slow.js"},{toolUseID:"bash-1",signal});
    return new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}));
  }});
  const options={platform:"win32",treeDelayMs,spawnChild:(...args)=>{const child=Object.assign(fake(...args),{pid:4242});child.once("exit",()=>{closed=true});return child},endProcess:pid=>ended.push(pid),
    listProcesses:async()=>{const listed=rows();events.push("list");await wait(listMs);events.push("listed");return listed}};
  return {events,ended,sdk,calls,options,children};
}
function session(sdk,extra={}){
  const updates=[],requests=[];
  const claude=new ClaudeAgentSession({cwd:process.cwd(),sdk,permissionMode:"full",onUpdate:({update})=>updates.push(update),onPermission:async request=>{requests.push(request);return "accept"},...extra});
  return Object.assign(claude,{updates,requests});
}

test("Stop interrupts at once, before any process listing ends, and still ends what the command started once Claude Code has closed",async()=>{
  // The command listed a moment after it was allowed: Stop interrupts, and the one listing after the close finds what is left.
  {
    const host=commandHost();
    const claude=session(host.sdk,host.options);await claude.start();
    const turn=claude.prompt([{type:"text",text:"Run it"}]);
    await until(()=>host.events.includes("listed"));
    host.events.push("stop");await claude.cancel();
    assert.equal((await turn).stopReason,"cancelled");
    assert.deepEqual(host.events,["list","listed","stop","interrupt","list","listed"]);
    assert.deepEqual(host.ended,[5001,5002],"the shell and its program end once Claude Code has closed");
    await claude.close();
  }
  // A Stop right after the command started, before its listing: the interrupt goes while the listing runs, never after it.
  {
    const host=commandHost({treeDelayMs:60_000});
    const claude=session(host.sdk,host.options);await claude.start();
    const turn=claude.prompt([{type:"text",text:"Run it"}]);
    await until(()=>claude.updates.some(update=>update.toolCallId==="bash-1"));await tick();
    host.events.push("stop");await claude.cancel();
    assert.equal((await turn).stopReason,"cancelled");
    assert.ok(host.events.indexOf("interrupt")<host.events.indexOf("listed"),`the interrupt waited for no listing: ${host.events.join(", ")}`);
    assert.deepEqual(host.ended,[5001,5002]);
    await claude.close();
  }
});

test("Stop ends what the command started once Claude Code took the interrupt, without waiting for it to exit, and leaves Claude Code itself to its close",async()=>{
  // A Claude Code that takes its time to exit once closed (live, about 5 s on Windows, while the program it started ran on).
  const host=commandHost({exits:{exitsOnStdinEnd:false,exitsOnKill:false}});
  const claude=session(host.sdk,host.options);await claude.start();
  const turn=claude.prompt([{type:"text",text:"Run it"}]);
  await until(()=>host.events.includes("listed"));
  const stopping=claude.cancel();
  assert.ok(await until(()=>host.ended.length>=2,2_000),`the shell and its program end while Claude Code still runs: ${host.ended.join(", ")}`);
  assert.deepEqual(host.ended,[5001,5002],"Claude Code's own process is left to its close");
  for(const child of host.children)child.exit();
  await stopping;
  assert.equal((await turn).stopReason,"cancelled");
  await claude.close();
});

test("a call Claude Code asks for once Stop was pressed is refused and ends the turn there, in every access level",async()=>{
  for(const permissionMode of ["supervised","edits","full"]){
    let release,asked=null;
    const {sdk,calls}=scriptedClaudeSdk({control:{interrupt:()=>new Promise(resolve=>{release=resolve})},turn:({signal})=>new Promise(resolve=>signal.addEventListener("abort",resolve,{once:true}))});
    const claude=session(sdk,{permissionMode});await claude.start();
    const turn=claude.prompt([{type:"text",text:"Edit it"}]);await until(()=>calls.length&&calls[0].inputs.length);
    // Stop is pressed; before its interrupt lands, Claude Code asks to run an edit and a command.
    const stopping=claude.cancel();await tick();
    for(const [tool,input] of [["Edit",{file_path:join(process.cwd(),"a.txt"),old_string:"a",new_string:"b"}],["Bash",{command:"rm -rf build"}]]){
      asked=await calls[0].options.canUseTool(tool,input,{toolUseID:`${tool}-late`,signal:new AbortController().signal});
      assert.equal(asked.behavior,"deny",`${permissionMode}: ${tool}`);
      assert.equal(asked.interrupt,true);
      assert.equal(asked.message,"The user pressed Stop in Trebell Code, so this tool call did not run.");
    }
    assert.equal(claude.requests.length,0,"no card was shown for a call asked for after Stop");
    release();await stopping;assert.equal((await turn).stopReason,"cancelled");
    await claude.close();
  }
});

test("a Claude Code session that starts on a thread with earlier messages reads their files and extracted text in Supervised without a card, by name",async()=>{
  const root=await mkdtemp(join(tmpdir(),"trebell-claude-reopen-")),home=join(root,"home"),project=join(root,"project");
  try{
    await mkdir(join(home,"attachments"),{recursive:true});await mkdir(project,{recursive:true});
    const report=join(home,"attachments","1730000000000-0a1b2c3d-harbor-report.docx"),text=`${report}.txt`,picture=join(home,"attachments","1730000000003-3c4d5e6f-dock.png");
    await writeFile(report,"PK");await writeFile(text,"ORCA-7731");await writeFile(picture,"png");
    const thread={turns:[{id:"t-1",items:[{type:"userMessage",id:"user-t-1",content:[{type:"text",text:"Read the report"},{type:"mention",name:"harbor-report.docx",path:report},{type:"localImage",path:picture}]}]}]};
    // Claude Code reads the text from line 400 and the picture, as a long document is read in parts.
    const {sdk,calls}=scriptedClaudeSdk({turn:({message,emit})=>{
      emit({type:"assistant",parent_tool_use_id:null,uuid:"a-2",message:{id:"m-2",content:[{type:"tool_use",id:"read-3",name:"Read",input:{file_path:text,offset:400}},{type:"tool_use",id:"read-4",name:"Read",input:{file_path:picture}}]}});
      emit({type:"result",subtype:"success",is_error:false,result:"OK",user_message_uuid:message.uuid,total_cost_usd:0,usage:{input_tokens:3,output_tokens:1}});
    }});
    const claude=session(sdk,{cwd:project,permissionMode:"supervised"});
    claude.addThread(thread,{home});await claude.start();await claude.prompt([{type:"text",text:"Read the rest of it"}]);
    for(const file of [text,report,picture]){
      const decision=await calls[0].options.canUseTool("Read",{file_path:file},{toolUseID:"read",signal:new AbortController().signal});
      assert.equal(decision.behavior,"allow",file);
    }
    assert.equal(claude.requests.length,0,"no card for what the thread was given");
    assert.equal((await calls[0].options.canUseTool("Read",{file_path:join(root,"elsewhere.txt")},{toolUseID:"read-2",signal:new AbortController().signal})).behavior,"deny","nothing else outside the project");
    // The rows name what they read.
    const title=id=>until(()=>claude.updates.find(update=>update.toolCallId===id&&update.title)?.title);
    assert.equal(await title("read-3"),"Read the text of harbor-report.docx from line 400");
    assert.equal(await title("read-4"),"Read dock.png");
    await claude.close();
  }finally{await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
});
