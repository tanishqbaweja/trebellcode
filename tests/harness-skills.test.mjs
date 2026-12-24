// The skills an agent finds for a project (COMPOSER-SLASH-01): Codex's as Codex lists them, Cursor's and Antigravity's from the folders
// their makers name.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { codexSkillIn, codexSkills, createHarnessSkills, folderSkills } from "../src/harness-skills.mjs";
import { codexWorld } from "./fixtures/codex-world.mjs";
import { onCleanup } from "./fixtures/scripted-acp.mjs";

async function places(t,files){
  const root=await mkdtemp(join(tmpdir(),"trebell-skills-"));t.after(()=>rm(root,{recursive:true,force:true}));
  for(const [path,head] of Object.entries(files)){await mkdir(join(root,path),{recursive:true});await writeFile(join(root,path,"SKILL.md"),head===null?"No head here.":`---\n${head}\n---\n\nDo it.\n`)}
  await mkdir(join(root,"repo",".git"),{recursive:true});await mkdir(join(root,"repo","app"),{recursive:true});
  return {root,folder:join(root,"repo","app"),home:join(root,"person")};
}
test("COMPOSER-SLASH-01: Cursor's skills come from the project up to its repository's folder and from the person's own, in folders of any depth, the nearest first",async t=>{
  const at=await places(t,{
    "repo/app/.cursor/skills/web/deploy":'name: deploy\ndescription: "Ship the app"',"repo/.agents/skills/review":"description: >\n  Read the change\n  and say what is wrong",
    "person/.cursor/skills/deploy":"name: deploy\ndescription: The person's own","person/.claude/skills/notes":null,".agents/skills/outside":"name: outside","repo/app/.cursor/skills/bad name":null,
  });
  const found=await folderSkills("cursor",at);assert.deepEqual(found.map(({name,description})=>[name,description]),[["deploy","Ship the app"],["review","Read the change and say what is wrong"],["notes",""]]);
  assert.equal(found[0].path,join(at.folder,".cursor","skills","web","deploy","SKILL.md"));
});
test("COMPOSER-SLASH-01: Antigravity's come one folder deep, its plugins' too, and one its maker keeps out of the menu does not",async t=>{
  const at=await places(t,{"repo/.agents/skills/review":"name: review","repo/.agents/skills/group/deep":"name: deep","repo/.cursor/skills/cursors":"name: cursors","person/.gemini/config/skills/plan":"name: plan\ndescription: Plan it",
    "person/.gemini/config/plugins/cloud/skills/logs":"name: logs","person/.agents/skills/quiet":"name: quiet\ndisable-slash-command: true"});
  assert.deepEqual((await folderSkills("antigravity",at)).map(({name})=>name),["review","plan","logs"]);assert.deepEqual(await folderSkills("grok",at),[]);assert.deepEqual(await folderSkills("cursor",{folder:null,home:join(at.root,"nobody")}),[]);
});
test("COMPOSER-SLASH-01: Codex's are those it lists and has turned on, read once in half a minute, and none while Codex cannot say",async()=>{
  const answer={data:[{cwd:"/work",skills:[{name:"triage",description:"Long",interface:{shortDescription:"Sort the failures"},path:"/s/triage/SKILL.md",enabled:true},{name:"off",path:"/s/off/SKILL.md",enabled:false}]},{cwd:"/other",skills:[{name:"Triage",path:"/x"}]}]};
  assert.deepEqual(codexSkills(answer),[{name:"triage",description:"Sort the failures",path:"/s/triage/SKILL.md"}]);
  const asked=[];let at=0;const skills=createHarnessSkills({codex:async folder=>{asked.push(folder);if(folder==="/down")throw new Error("Codex is being installed.");return answer},now:()=>at});
  await skills("codex","/work");await skills("codex","/work");assert.equal(asked.length,1);at=31_000;await skills("codex","/work");assert.equal(asked.length,2);assert.deepEqual(await skills("codex","/down"),[]);
});
test("COMPOSER-SLASH-01: a message to Codex names a skill at its start alone, by its whole name in any case",()=>{
  const skills=[{name:"triage",path:"/s/triage/SKILL.md"}];
  assert.deepEqual(codexSkillIn("/Triage the last run",skills),{name:"triage",path:"/s/triage/SKILL.md",rest:" the last run"});assert.equal(codexSkillIn("$triage",skills).rest,"");
  for(const text of ["/triages","triage it","please /triage it","/","/tri"])assert.equal(codexSkillIn(text,skills),null,text);
});

test("COMPOSER-SLASH-01, WIRE-CODEX-03: the composer hears of Codex's skills for a folder, and a message that starts with one goes with the skill beside its words, in the queue with its words alone",{timeout:90_000},async t=>{
  const triage={name:"triage",description:"Sort the failures",path:"/s/triage/SKILL.md",scope:"user",enabled:true};
  const w=await codexWorld(step=>onCleanup(t,step),{skills:[triage],steps:[{say:"Sorted."}]}),window=await w.open();
  assert.deepEqual(await w.api(`/api/harness-skills?harness=codex&folder=${encodeURIComponent(w.cwd)}`),{skills:[{name:"triage",description:"Sort the failures"}]});assert.deepEqual((await w.requests("skills/list"))[0].params.cwds,[w.cwd]);
  const done=await w.send(window,w.draft("one",w.project,{text:"/triage the last run"}));await w.ended(window,done.turnId);
  assert.deepEqual((await w.requests("turn/start"))[0].params.input,[{type:"text",text:"$triage the last run",textElements:[]},{type:"skill",name:"triage",path:"/s/triage/SKILL.md"}]);
  const plain=await w.send(window,w.draft("two",{threadId:done.threadId},{text:"/nothing of the kind"}));await w.ended(window,plain.turnId);
  assert.deepEqual((await w.requests("turn/start"))[1].params.input,[{type:"text",text:"/nothing of the kind",textElements:[]}]);
});
