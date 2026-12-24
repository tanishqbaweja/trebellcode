// The skills an agent finds for a project, by name, for the composer's menu (COMPOSER-SLASH-01). Codex lists its own when it is asked
// (skills/list). Cursor and Antigravity look into folders their makers name, which Trebell reads, since only their sessions could list them
// and a new thread has none yet. A harness whose list of commands holds its skills needs none of this.
import { readdir, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";

// Where each looks, before what it finds there under a name it has already: the project's folders, in it and in each folder above it up to the
// repository's own, then the person's. deep: a skill may sit in folders of any depth there. Cursor: docs.grok.com/build/agents-window/skills
// (its own page leads there); Antigravity: antigravity.google/docs/skills.
const PLACES=Object.freeze({
  cursor:{project:[".agents/skills",".cursor/skills",".claude/skills",".codex/skills"],person:[".agents/skills",".cursor/skills",".claude/skills",".codex/skills"],deep:true},
  antigravity:{project:[".agents/skills",".agent/skills"],person:[".gemini/config/skills",".agents/skills"],plugins:".gemini/config/plugins",deep:false},
});
export const FOLDER_SKILL_HARNESSES=Object.freeze(Object.keys(PLACES));
const DEEPEST=4,MOST=200,HEAD_BYTES=16*1024;
const NAME=/^[\p{L}\p{N}][\p{L}\p{N}._:-]{0,63}$/u;

const foldersIn=async path=>(await readdir(path,{withFileTypes:true}).catch(()=>[])).filter(entry=>entry.isDirectory()||entry.isSymbolicLink()).map(entry=>join(path,entry.name));
const isThere=path=>stat(path).then(()=>true,()=>false);

// The lines a SKILL.md opens with between two rows of dashes, as {field: value}: one line each, with or without quotes, or a folded block.
function headOf(text){
  const block=/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)?.[1],fields={};if(block===undefined)return fields;
  let folded=null;
  for(const line of block.split(/\r?\n/)){
    const pair=/^([A-Za-z][\w-]*):[ \t]*(.*)$/.exec(line);
    if(pair){folded=/^[>|][+-]?$/.test(pair[2].trim())?pair[1]:null;fields[pair[1]]=folded?"":pair[2].trim().replace(/^(["'])(.*)\1$/,"$2")}
    else if(folded&&line.trim())fields[folded]=`${fields[folded]} ${line.trim()}`.trim();
  }
  return fields;
}
async function skillAt(folder){
  const text=await readFile(join(folder,"SKILL.md"),"utf8").then(content=>content.slice(0,HEAD_BYTES),()=>null);if(text===null)return null;
  const head=headOf(text),name=head.name||basename(folder);
  // A skill that is not to be called by name is the agent's to use alone.
  if(!NAME.test(name)||head["disable-slash-command"]==="true"||head["user-invocable"]==="false")return {skill:null};
  return {skill:{name,description:(head.description||"").slice(0,400),path:join(folder,"SKILL.md")}};
}
async function skillsUnder(root,{deep},found,depth=0){
  for(const folder of await foldersIn(root)){
    if(found.size>=MOST)return;
    const read=await skillAt(folder);
    if(read?.skill&&!found.has(read.skill.name.toLowerCase()))found.set(read.skill.name.toLowerCase(),read.skill);
    if(!read&&deep&&depth<DEEPEST)await skillsUnder(folder,{deep},found,depth+1);
  }
}

/** The skills Cursor or Antigravity finds for a folder, the nearest first, each name once: {name, description, path}. */
export async function folderSkills(harness,{folder=null,home=homedir()}={}){
  const places=PLACES[harness],found=new Map();if(!places)return [];
  for(let at=folder?resolve(folder):null;at;at=await isThere(join(at,".git"))||dirname(at)===at?null:dirname(at))for(const place of places.project)await skillsUnder(join(at,place),places,found);
  for(const place of places.person)await skillsUnder(join(home,place),places,found);
  if(places.plugins)for(const plugin of await foldersIn(join(home,places.plugins)))await skillsUnder(join(plugin,"skills"),places,found);
  return [...found.values()];
}
/** The skills in Codex's answer to skills/list that are on, each name once. */
export function codexSkills(answer){
  const found=new Map();
  for(const skill of (Array.isArray(answer?.data)?answer.data:[]).flatMap(entry=>entry?.skills??[])){
    const name=String(skill?.name??"").trim(),path=String(skill?.path??"");
    if(name&&path&&skill.enabled!==false&&!found.has(name.toLowerCase()))found.set(name.toLowerCase(),{name,description:String(skill.interface?.shortDescription||skill.shortDescription||skill.description||"").slice(0,400),path});
  }
  return [...found.values()];
}

const KEPT_MS=30_000;
/**
 * The skills of a harness for a folder, read once in half a minute. codex(folder): Codex's answer to skills/list for it. It gives none for a
 * harness that lists its own, and none for one that cannot be read, since the message box works without them.
 */
export function createHarnessSkills({codex,home=homedir(),now=Date.now}={}){
  const kept=new Map();
  return async(harness,folder=null)=>{
    const key=`${harness}\n${folder??""}`,held=kept.get(key);if(held&&now()-held.at<KEPT_MS)return held.skills;
    const skills=(harness==="codex"?Promise.resolve().then(()=>codex(folder)).then(codexSkills):folderSkills(harness,{folder,home})).catch(()=>[]);
    kept.set(key,{at:now(),skills});if(kept.size>40)kept.delete(kept.keys().next().value);
    return skills;
  };
}

/** The skill of Codex's a message starts with, typed as `/name` in the composer or `$name`, which is how Codex reads it: {name, path, rest}, or null. */
export function codexSkillIn(text,skills){
  const typed=/^[/$]([^\s]+)/.exec(text),skill=typed&&skills.find(entry=>entry.name.toLowerCase()===typed[1].toLowerCase());
  return skill?{name:skill.name,path:skill.path,rest:text.slice(typed[0].length)}:null;
}
