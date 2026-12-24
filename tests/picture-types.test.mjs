// A picture goes as what it is, whatever the ending of its name says (docs/ui-spec/04-composer.md COMPOSER-ATTACH-01 f): to each harness
// that takes pictures, attached and linked, and to Trebell Native as it always went.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { contextualAgentPrompt } from "../src/agent-relay.mjs";
import { openCodeBodyParts } from "../src/opencode-agent-session.mjs";
import { openCode2PromptInput } from "../src/opencode2-agent-session.mjs";
import { pictureType } from "../src/picture-type.mjs";
import { harnessWorld } from "./fixtures/harness-world.mjs";

const JPEG=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0,0,16]),Buffer.from("JFIF\0"),Buffer.alloc(40)]),PNG=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(40)]);

test("COMPOSER-ATTACH-01 f: a picture's first bytes say what it is",()=>{
  const bitmap=Buffer.alloc(40);bitmap.write("BM");bitmap.writeUInt32LE(40,2);
  for(const [bytes,type] of [[PNG,"image/png"],[JPEG,"image/jpeg"],[Buffer.from("GIF89a          "),"image/gif"],[Buffer.from("RIFF\0\0\0\0WEBPVP8 "),"image/webp"],[bitmap,"image/bmp"],[Buffer.from("BMW is a car maker, and this is a text"),null],[Buffer.from("<svg>"),null],[Buffer.alloc(0),null]])assert.equal(pictureType(bytes),type,String(type));
});

// What each harness was sent of the picture: its type, and OpenCode's own form of it.
const SENT={
  claude:async({stand})=>stand.calls[0].inputs[0].message.content.find(part=>part.type==="image").source.media_type,
  cursor:async({stand})=>(await stand.fx.log()).find(entry=>entry.method==="session/prompt").params.prompt.find(part=>part.type==="image").mimeType,
  opencode:async({stand})=>stand.fake.prompts()[0].parts.find(part=>part.type==="file").mime,
  muse:async({stand})=>(await readFile(stand.muse.log,"utf8")).split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line).frame).find(frame=>frame?.method==="turn/start").params.input.find(part=>part.type==="image").mediaType,
};
SENT.grok=SENT.antigravity=SENT.cursor;
for(const [kind,sent] of Object.entries(SENT))test(`COMPOSER-ATTACH-01 f: ${kind} gets a JPEG saved as .png as a JPEG`,{timeout:60_000},async t=>{
  const w=await harnessWorld(t,kind,kind==="cursor"||kind==="grok"||kind==="antigravity"?{acp:{initialize:{protocolVersion:1,agentCapabilities:{loadSession:true,promptCapabilities:{image:true}}}}}:{}),window=await w.open(),path=join(w.cwd,"photo.png");await writeFile(path,JPEG);
  const {turnId}=await w.send(window,w.draft("m-1",w.project,{attachments:[{path,name:"photo.png",mime:"image/png",size:JPEG.length}]}));await w.ended(window,turnId);assert.equal(await sent(w),"image/jpeg");
});

test("COMPOSER-ATTACH-01 f: OpenCode 2 gets a wrongly named picture in its message, attached or linked, and any other by its file; Trebell Native gets each as before",async t=>{
  const folder=await mkdtemp(join(tmpdir(),"trebell-pictures-"));t.after(()=>rm(folder,{recursive:true,force:true}));
  const wrong=join(folder,"photo.png"),right=join(folder,"shot.png");await writeFile(wrong,JPEG);await writeFile(right,PNG);
  const input=[{type:"localImage",path:wrong},{type:"localImage",path:right},{type:"mention",path:wrong,name:"photo.png"},{type:"mention",path:right,name:"shot.png"}],given=await contextualAgentPrompt(input),native=await contextualAgentPrompt(input,{},{native:true});
  assert.deepEqual(given.map(part=>part.mimeType??null),["image/jpeg","image/png","image/jpeg",null]);assert.deepEqual(native.map(part=>part.mimeType??null),["image/png","image/png",null,null]);
  const {files}=await openCode2PromptInput(given),inline=`data:image/jpeg;base64,${JPEG.toString("base64")}`;assert.deepEqual(files.map(file=>[file.name,file.uri.startsWith("file:")?"file":file.uri]),[["photo.png",inline],["shot.png","file"],["photo.png",inline],["shot.png","file"]]);
  assert.deepEqual(openCodeBodyParts(given).map(part=>part.mime),["image/jpeg","image/png","image/jpeg","image/png"]);
});
