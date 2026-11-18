import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";

// A settings or key file kept as one JSON object (ui-state.json, provider-secrets.json, the desktop shell's desktop-prefs.json). A
// read gives the object (found), nothing yet (missing: a first start), or why a file that is there could not be read or understood
// (unreadable): another program holding it, a hand edit that broke its JSON, or JSON that is not an object. Its owner never writes
// over an unreadable file, so a read that fails once cannot replace the person's settings or keys with defaults. A file with nothing
// in it but white space or zero bytes (what a power cut can leave of a file just written) holds nothing to keep, so it reads as
// missing, and the next save writes it whole.
export function readJsonObjectFile(path){
  let text;
  try{text=readFileSync(path,"utf8")}
  catch(error){return error?.code==="ENOENT"?{missing:true,value:{}}:{unreadable:String(error?.message||error),value:{}}}
  if(!/[^\s\0]/.test(text))return {missing:true,value:{}};
  let value;
  // A byte order mark, which some editors write at the start, is not part of the JSON. The parser's own words are not kept as the
  // reason: they quote the text around the fault, which in a key file is part of a key.
  try{value=JSON.parse(text.replace(/^\uFEFF/,""))}catch{return {unreadable:"it is not valid JSON",value:{}}}
  return value&&typeof value==="object"&&!Array.isArray(value)?{found:true,value}:{unreadable:"it holds no JSON object",value:{}};
}

// value written as JSON through a temporary file renamed into place, so a crash while writing leaves the earlier file whole. A write
// or rename that fails takes its temporary file away before the failure goes on.
export function writeJsonFile(path,value,{mode}={}){
  const temporary=path+".tmp";
  try{writeFileSync(temporary,JSON.stringify(value,null,2),{encoding:"utf8",...(mode===undefined?{}:{mode})});renameSync(temporary,path)}
  catch(error){try{rmSync(temporary,{force:true})}catch{}throw error}
}
