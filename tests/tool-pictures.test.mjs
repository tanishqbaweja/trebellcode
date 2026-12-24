// The pictures a tool's answer holds (docs/ui-spec/15-wire.md WIRE-PICTURE-01): read from each harness's own shape, kept as files of the
// thread's, and named by its item.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPictureStore, pictureInline, picturesOf } from "../src/tool-pictures.mjs";
import { stepCall } from "../src/step-meaning.mjs";

const PNG="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",png={extension:"png",data:PNG};

test("WIRE-PICTURE-01 a: a picture is found in the shape each harness gives it, and nothing else is taken for one",()=>{
  const held=[
    {type:"image",data:PNG,mimeType:"image/png"},
    {type:"content",content:{type:"image",data:PNG,mimeType:"image/png"}},
    {type:"image",source:{type:"base64",media_type:"image/png",data:PNG}},
    {type:"inputImage",imageUrl:`data:image/png;base64,${PNG}`},
    {type:"input_image",image_url:`data:image/png;base64,${PNG}`},
    {type:"file",mime:"image/png",url:`data:image/png;base64,${PNG}`},
    {type:"file",mime:"image/png",uri:`data:image/png;base64,${PNG}`},
    {type:"resource",resource:{uri:"shot://1",mimeType:"image/png",blob:PNG}},
  ];
  for(const part of held)assert.deepEqual(picturesOf([part]),[png],JSON.stringify(part).slice(0,80));
  assert.deepEqual(picturesOf([{type:"file",mime:"image/jpeg",uri:"file:///H:/work/shot.jpg"}]).map(picture=>Object.keys(picture)),[["path"]]);
  for(const part of [null,"text",{type:"text",text:PNG},{type:"image",data:"<svg/>",mimeType:"image/svg+xml"},{type:"image",data:"not base64!",mimeType:"image/png"},{type:"image",url:"https://example.com/a.png"},{type:"file",mime:"application/pdf",url:"data:application/pdf;base64,AAAA"},{type:"file",uri:"file:///H:/work/notes.txt"}])assert.deepEqual(picturesOf([part]),[],JSON.stringify(part));
  assert.equal(picturesOf(Array(40).fill(held[0])).length,12,"a loop of screenshots stays a row of them");assert.deepEqual(picturesOf(undefined),[]);
  assert.deepEqual([pictureInline({extension:"png",data:"AA AA\n"}),pictureInline({path:"a.png"})],[{url:"data:image/png;base64,AAAA"},{path:"a.png"}]);
});

test("WIRE-PICTURE-01 b: the thread keeps each picture once as a file of its own, gives only that, and lets them go with the thread",t=>{
  const home=mkdtempSync(join(tmpdir(),"trebell-pictures-"));t.after(()=>rmSync(home,{recursive:true,force:true}));
  const store=createPictureStore(home),[first,same,path]=store.keep("../th-1",[png,png,{path:"H:/work/shot.png"}]);
  assert.match(first.id,/^[0-9a-f]{64}\.png$/);assert.deepEqual(same,first);assert.deepEqual(path,{path:"H:/work/shot.png"});
  const {file,type}=store.file("../th-1",first.id);assert.equal(type,"image/png");assert.deepEqual(readFileSync(file),Buffer.from(PNG,"base64"));assert.ok(file.startsWith(join(home,"pictures")),"a thread's id is never a path");
  for(const id of ["../../threads.sqlite",first.id+"/..","",first.id.replace("png","exe"),"f".repeat(64)+".png"])assert.equal(store.file("../th-1",id),null,id);
  assert.equal(store.file("th-2",first.id),null,"another thread's");
  store.copy("../th-1","fork");store.copy("no pictures","other");store.forget("../th-1");assert.equal(existsSync(file),false);assert.ok(store.file("fork",first.id),"a fork has them as its own");
  assert.deepEqual(createPictureStore(null).keep("th",[png,{path:"a.png"}]),[{path:"a.png"}],"a store with nowhere to write");
});

test("WIRE-PICTURE-01, WIRE-SHAPE-02: a step names its pictures apart from the text it answered with, those the thread keeps or, as Codex gives them, the pictures themselves, and never as data of its answer",()=>{
  const image={type:"image",data:PNG,mimeType:"image/png"},url=`data:image/png;base64,${PNG}`,call={type:"dynamicToolCall",id:"c",namespace:"agent",tool:"Take a screenshot",arguments:{},status:"completed"};
  assert.deepEqual(stepCall({...call,contentItems:[{type:"content",content:{type:"text",text:"Taken."}},{type:"content",content:image}],pictures:[{id:"kept.png"}]}),{...call,answer:"Taken.",pictures:[{id:"kept.png"}]});
  assert.deepEqual(stepCall({type:"mcpToolCall",id:"m",server:"browser",tool:"shoot",status:"completed",result:{content:[image],structuredContent:null}}),{type:"mcpToolCall",id:"m",server:"browser",tool:"shoot",status:"completed",pictures:[{url}]});
  const own=stepCall({type:"dynamicToolCall",id:"n",namespace:"trebell_browser",tool:"screenshot",arguments:{},status:"completed",success:true,contentItems:[{type:"inputImage",imageUrl:url},{type:"inputText",text:"{\"width\":1280}"}],pictures:[{id:"kept.png"}]});
  assert.deepEqual([own.pictures,own.contentItems],[[{id:"kept.png"}],[{type:"inputText",text:"{\"width\":1280}"}]]);
});
