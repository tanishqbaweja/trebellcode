// A video for Antigravity (WIRE-ACP-02): one in a format Google's models take goes to Google's own program as itself, within what the program
// takes in one message, and every other as the link to its file.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { antigravityPromptParts } from "../src/acp-agent-session.mjs";
import { sharedRuntimeCapabilities } from "../src/runtime-capabilities.mjs";

const TAKES={image:true,audio:true,embeddedContext:true},PROGRAM={program:true},MiB=1024*1024,FRAMES=Buffer.from([0,1,2,3,250,251]);
async function folder(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-agy-video-"));t.after(()=>rm(root,{recursive:true,force:true}));
  return async(name,size=null)=>{
    const path=join(root,name);
    if(size===null)await writeFile(path,FRAMES);else{const file=await open(path,"w");await file.truncate(size);await file.close()}
    return {type:"resource_link",uri:pathToFileURL(path).href,name};
  };
}
test("WIRE-ACP-02, COMPOSER-ATTACH-01: a short video goes to Google's Antigravity program as itself beside its link, and to the server before it, or in another format, as the link",async t=>{
  const link=await folder(t),clip=await link("clip.MP4"),film=await link("film.mov"),odd=await link("odd.mkv"),blob=FRAMES.toString("base64");
  assert.deepEqual(await antigravityPromptParts([{type:"text",text:"What moves?"},clip,film,odd],TAKES,PROGRAM),[
    {type:"text",text:"What moves?"},clip,{type:"resource",resource:{uri:clip.uri,mimeType:"video/mp4",blob}},film,{type:"resource",resource:{uri:film.uri,mimeType:"video/mov",blob}},odd,
  ]);
  assert.deepEqual(await antigravityPromptParts([clip],TAKES),[clip]);assert.deepEqual(await antigravityPromptParts([clip],{...TAKES,embeddedContext:false},PROGRAM),[clip]);
  assert.equal(sharedRuntimeCapabilities("antigravity").videoAttachments,true,"the composer takes it");
});
test("WIRE-ACP-02: a message holds 20 MiB of one video and 30 MiB of them all, and what is over goes as links",async t=>{
  const link=await folder(t),long=await link("long.mp4",20*MiB+1),first=await link("first.mp4",18*MiB),second=await link("second.mp4",13*MiB),third=await link("third.mp4",12*MiB);
  const sent=await antigravityPromptParts([long,first,second,third],TAKES,PROGRAM);
  assert.deepEqual(sent.map(part=>part.type==="resource_link"?part.name:Buffer.byteLength(part.resource.blob,"base64")/MiB),["long.mp4","first.mp4",18,"second.mp4","third.mp4",12]);
  const gone={type:"resource_link",uri:pathToFileURL(join(tmpdir(),"no-such-clip.mp4")).href,name:"gone.mp4"};await assert.rejects(antigravityPromptParts([gone],TAKES,PROGRAM),/no-such-clip\.mp4/);
});
