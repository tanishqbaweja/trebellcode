import { lstat, open, readdir } from "node:fs/promises";
import { join, posix } from "node:path";
import { codeColours, parseThemeJson, solidColour } from "./theme-reading.mjs";

// The themes an environment publishes: theme files in a folder on that machine, which Settings offers beside the app's own themes
// and keeps following as the files change there. A folder is read on this machine through the file system, and on a WSL or SSH
// host through short argv commands.

// How much of a theme folder is read. A Trebell theme is well under 1 KiB, and a VS Code color theme with its token colors is often
// 20 to 90 KiB (Settings imports both kinds). The catalog goes to the app whole, and on a WSL or SSH host each file costs two
// commands, so the count stays low.
export const THEME_FOLDER_LIMITS=Object.freeze({files:24,bytesPerFile:96*1024,bytesInAll:512*1024});

// Settings' Mode choices (system, light, dark) and its built-in themes (dark, midnight, black): a file named like one of them would
// hide it.
const APP_THEME_NAMES=new Set(["system","light","dark","midnight","black"]);

// ASCII only: a character is checked as it is, never through a case change (which turns some other letters into ASCII ones).
const LETTERS_AND_DIGITS="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const ID_PUNCTUATION="._-";

const isThemeFile=fileName=>String(fileName??"").slice(-5).toLowerCase()===".json";
// The id of the theme a file holds, from its name "<id>.json" (".json" in any letter case), or null when the name cannot be one. The
// id is what Settings stores for a theme the person follows: a letter or digit, then letters, digits, dots, underscores or hyphens,
// 80 characters at most.
function themeIdFromFileName(fileName){
  const name=String(fileName??"");
  if(name.length<6||name.slice(-5).toLowerCase()!==".json")return null;
  const id=name.slice(0,-5);
  if(id.length>80||!LETTERS_AND_DIGITS.includes(id[0]))return null;
  for(const character of id)if(!LETTERS_AND_DIGITS.includes(character)&&!ID_PUNCTUATION.includes(character))return null;
  return APP_THEME_NAMES.has(id.toLowerCase())?null:id;
}

const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);

function parsedRecord(text){
  let value=null;
  try{value=parseThemeJson(text)}catch{}
  return isRecord(value)?value:null;
}

// The name Settings shows: the file's own name, else its label, else the id, trimmed to 80 characters; the id when that is empty.
function shownName(theme,id){
  const chosen=[theme.name,theme.label].find(Boolean)??id;
  return String(chosen).trim().slice(0,80)||id;
}

// A file's theme as the app gets it, or null when the text is not one: a JSON object naming its canvas color in "canvas", or in
// "colors" as "editor.background" (a VS Code theme) or "canvas". The file's own fields are kept for the app to read, but for the rules on
// code (tokenColors), which are long and come as the nine colours the app has for code. A colour that lets some of the background through is
// given as it reads over it.
export function publishedThemeFromText(id,text){
  const theme=parsedRecord(text);
  return theme&&backgroundOf(theme)?publishedTheme(id,theme):null;
}
const SEE_THROUGH=/^#(?:[0-9a-f]{4}|[0-9a-f]{8})$/i;
const paletteOf=theme=>isRecord(theme.colors)?theme.colors:{};
const backgroundOf=theme=>{const palette=paletteOf(theme);return [theme.canvas,palette["editor.background"],palette.canvas].map(colour=>solidColour(colour)).find(Boolean)??null};
function publishedTheme(id,theme){
  const {tokenColors:_rules,semanticTokenColors:_semantic,...fields}=theme,background=backgroundOf(theme),code=codeColours(theme,background);
  const solid=palette=>Object.fromEntries(Object.entries(palette).map(([key,colour])=>[key,SEE_THROUGH.test(colour)?solidColour(colour,background):colour]));
  return {...fields,...(isRecord(theme.colors)?{colors:solid(theme.colors)}:{}),...(Object.keys(code).length?{code}:{}),id,name:shownName(theme,id),published:true};
}

/**
 * Reads a theme folder (one of the two readers below): the files with theme names in name order, the first THEME_FOLDER_LIMITS.files of them,
 * leaving out any that is not a plain file or is larger than bytesPerFile, and stopping at the first that would take the total past bytesInAll.
 * unusable: each file ending in .json that gave no theme, with why, so that a person who put it there is told: name (it cannot be one, or is
 * that of one of the app's own), not-a-file, too-large, too-many, no-room, not-json, no-background or unreadable.
 */
export async function readThemeFiles(reader,limits=THEME_FOLDER_LIMITS){
  const files=[],themes=[],unusable=[],refuse=(file,why,bytes=null)=>unusable.push({file:file.name,why,...(bytes==null?{}:{bytes})});
  for(const entry of await reader.list()){
    if(!isThemeFile(entry.name))continue;
    const id=themeIdFromFileName(entry.name);
    if(id)files.push({...entry,id});else refuse(entry,"name");
  }
  const byName=(left,right)=>left.name===right.name?0:left.name<right.name?-1:1;files.sort(byName);
  let room=limits.bytesInAll,full=false;
  for(const [at,file] of files.entries()){
    if(at>=limits.files||full){refuse(file,at>=limits.files?"too-many":"no-room");continue}
    const bytes=await reader.size(file);
    if(bytes==null){refuse(file,"not-a-file");continue}
    if(bytes>limits.bytesPerFile){refuse(file,"too-large",bytes);continue}
    if(bytes>room){full=true;refuse(file,"no-room",bytes);continue}
    room-=bytes;
    const text=await reader.read(file,limits.bytesPerFile),theme=text==null?null:parsedRecord(text);
    if(text==null)refuse(file,"unreadable",bytes);
    else if(!theme)refuse(file,"not-json",bytes);
    else if(!backgroundOf(theme))refuse(file,"no-background",bytes);
    else themes.push(publishedTheme(file.id,theme));
  }
  return {themes,unusable:unusable.sort((left,right)=>byName({name:left.file},{name:right.file}))};
}
/** The themes of a folder alone. */
export const readThemeFolder=async(reader,limits)=>(await readThemeFiles(reader,limits)).themes;

// A folder on this machine. A missing or unreadable folder has no files. Sizes come from lstat, so a symbolic link, a folder or a
// device is not a plain file; a read takes at most one byte more than it may use, so a file that grew since lstat is seen as too big.
export function localThemeReader(folder){
  return {
    async list(){
      let names=[];
      try{names=await readdir(folder)}catch{}
      return names.map(name=>({name,location:join(folder,name)}));
    },
    async size(file){
      try{
        const entry=await lstat(file.location);
        return entry.isFile()?entry.size:null;
      }catch{return null}
    },
    async read(file,most){
      const handle=await open(file.location,"r").catch(()=>null);
      if(!handle)return null;
      try{
        const buffer=Buffer.alloc(most+1);
        let filled=0;
        for(;;){
          const {bytesRead}=await handle.read(buffer,filled,buffer.length-filled,filled);
          if(!bytesRead)break;
          filled+=bytesRead;
          if(filled===buffer.length)return null;
        }
        return buffer.toString("utf8",0,filled);
      }catch{return null}
      finally{await handle.close().catch(()=>{})}
    },
  };
}

// How long each command on a host may take: a host reached over SSH may take its whole 8 s connect timeout before it answers.
const HOST_LISTING_MS=15000,HOST_FILE_MS=10000;

// A folder on a WSL or SSH host, read through run (the environment's argv command runner): test -d (a missing folder has no
// files), one find that lists the plain files directly in it ending in .json in any letter case (find does not follow links), then
// wc -c and cat for each file read. A listing the host refuses is an error, with the host's own message when it gave one.
export function hostThemeReader(run,folder,environmentName){
  const ask=(command,args,timeoutMs,more={})=>run(Object.assign({command,args,timeoutMs},more));
  return {
    async list(){
      if((await ask("test",["-d",folder],HOST_FILE_MS)).exitCode!==0)return [];
      const listing=await ask("find",[folder,"-maxdepth","1","-type","f","-name","*.[jJ][sS][oO][nN]"],HOST_LISTING_MS);
      if(listing.exitCode!==0){
        const said=String(listing.stderr??"").trim();
        throw new Error(said||`Could not list the theme folder on ${environmentName}`);
      }
      const files=[];
      for(const line of String(listing.stdout??"").split(/\r?\n/)){
        const location=line.trim();
        if(location)files.push({name:posix.basename(location),location});
      }
      return files;
    },
    async size(file){
      const counted=await ask("wc",["-c",file.location],HOST_FILE_MS);
      const measured=counted.exitCode===0?/^\s*(\d+)(?:\s|$)/.exec(String(counted.stdout??"")):null;
      return measured?Number(measured[1]):null;
    },
    async read(file,most){
      const shown=await ask("cat",[file.location],HOST_FILE_MS,{maxOutput:most+1});
      const text=shown.exitCode===0?String(shown.stdout??""):null;
      return text!=null&&Buffer.byteLength(text,"utf8")<=most?text:null;
    },
  };
}
