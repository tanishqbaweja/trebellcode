import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileUriPath } from "./file-uri.mjs";

// The pictures a tool's answer holds (docs/ui-spec/03-conversation.md CONV-PICTURE-01): a screenshot it took, a file the agent looked at, one
// it made. Each harness gives them in a shape of its own, most of them as text that is far longer than all the turn's words. Trebell keeps
// each as a file beside its thread's record, and the item names it, so the thread and its frames stay small and the picture stays what the
// agent saw. One that is a file on the thread's own disk already is named by its path.

const TYPES={png:"image/png",jpg:"image/jpeg",gif:"image/gif",webp:"image/webp"},EXTENSIONS=new Map([...Object.entries(TYPES).map(([extension,type])=>[type,extension]),["image/jpg","jpg"]]);
const MOST=12,LARGEST=24*1024*1024;
const text=value=>typeof value==="string"?value:"",record=value=>value&&typeof value==="object"&&!Array.isArray(value)?value:null,list=value=>Array.isArray(value)?value:[];
const isFile=path=>/\.(?:png|jpe?g|gif|webp)$/i.test(path);

function given(type,data){
  const extension=EXTENSIONS.get(text(type).toLowerCase());return extension&&/^[A-Za-z0-9+/_=\s-]+$/.test(text(data))?{extension,data}:null;
}
function atAddress(address,type=""){
  const inline=/^data:([\w/+.-]+);base64,([\s\S]+)$/i.exec(text(address));if(inline)return given(inline[1],inline[2]);
  if(!/^file:/i.test(text(address)))return null;
  const path=fileUriPath(address);return path&&(isFile(path)||EXTENSIONS.has(text(type).toLowerCase()))?{path}:null;
}
/** The picture one part of an answer is, or null: what MCP and ACP, Anthropic, OpenAI and OpenCode call one. */
export function pictureOf(part){
  if(!record(part))return null;
  if(part.type==="content")return pictureOf(part.content);
  const source=record(part.source),resource=record(part.resource);
  if(source)return given(source.media_type,source.data);
  if(resource)return given(resource.mimeType,resource.blob)??atAddress(resource.uri,resource.mimeType);
  return given(part.mimeType??part.mime,part.data)??atAddress(part.imageUrl??part.image_url?.url??part.image_url??part.dataUrl??part.url??part.uri,part.mimeType??part.mime);
}
/** The pictures among the parts of an answer, in order. */
export const picturesOf=parts=>list(parts).map(pictureOf).filter(Boolean).slice(0,MOST);
/** A picture within the item itself, for a thread whose own harness keeps it there (Codex): what a window needs to draw it. */
export const pictureInline=({path,extension,data})=>path?{path}:{url:`data:${TYPES[extension]};base64,${data.replace(/\s+/g,"")}`};

const NAME=/^[0-9a-f]{64}\.(?:png|jpg|gif|webp)$/;
/** Where the pictures of the threads under home are kept, one folder a thread. */
export function createPictureStore(home){
  if(!home)return {keep:(_threadId,pictures)=>pictures.filter(({path})=>path).map(({path})=>({path})),file:()=>null,copy(){},forget(){}};
  const folder=threadId=>join(home,"pictures",createHash("sha256").update(String(threadId)).digest("hex").slice(0,32));
  return {
    /** Keeps the pictures of an answer and gives what the item says of each: {id}, or {path} for one on the thread's own disk. */
    keep(threadId,pictures){
      return pictures.flatMap(({path,extension,data})=>{
        if(path)return [{path}];
        const bytes=Buffer.from(data,"base64");if(!bytes.length||bytes.length>LARGEST)return [];
        const id=`${createHash("sha256").update(bytes).digest("hex")}.${extension}`,file=join(folder(threadId),id);
        try{if(!existsSync(file)){mkdirSync(folder(threadId),{recursive:true});writeFileSync(file,bytes)}}catch{return []}
        return [{id}];
      });
    },
    /** The file of a kept picture and its type, or null for a name that is none. */
    file(threadId,id){
      const name=basename(text(id));if(!NAME.test(name))return null;
      const file=join(folder(threadId),name);return existsSync(file)?{file,type:TYPES[name.split(".").pop()]}:null;
    },
    /** A thread made from another one's turns has their pictures as its own. */
    copy(fromId,toId){try{if(existsSync(folder(fromId)))cpSync(folder(fromId),folder(toId),{recursive:true})}catch{}},
    /** The thread is gone, and its pictures with it. */
    forget(threadId){try{rmSync(folder(threadId),{recursive:true,force:true})}catch{}},
  };
}
