// The shortcuts of one command (docs/ui-spec/09-settings.md SETTINGS-KEYS-01, S3-14): one command changes, and every other rule stays as it is.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGuiServer, offlineE2eFetch } from "../src/gui-server.mjs";
import { withShortcuts } from "../src/shortcuts.mjs";
import { TrebellStateStore } from "../src/trebell-state.mjs";

const LATER={command:"fromLater",key:"F7",when:"",note:{kept:true}},ACTION={command:"script.dev.run",key:"Ctrl+Alt+R",when:"projectOpen && !modalOpen"},NEW={command:"newChat",key:"F2",when:"!modalOpen"};

test("SETTINGS-KEYS-01 a: one command's keys change in their place and every other rule stays byte for byte, those of commands this version does not know among them",()=>{
  const settings={keybindingRules:[LATER,NEW,{command:"newChat",key:"F3",when:""},ACTION],keyboardShortcuts:{search:"Ctrl+J",newChat:"F9"}};
  const pinned=withShortcuts(settings,{command:"threadPin",rules:[{key:" Mod+Alt+P ",when:null},{key:"F9",when:"threadOpen"}]});
  assert.deepEqual(pinned,{keybindingRules:[...settings.keybindingRules,{command:"threadPin",key:"Mod+Alt+P"},{command:"threadPin",key:"F9",when:"threadOpen"}],keyboardShortcuts:settings.keyboardShortcuts});
  assert.equal(pinned.keybindingRules[0],LATER);
  assert.deepEqual(withShortcuts(settings,{command:"newChat",rules:[{key:"",when:null}]}).keybindingRules,[LATER,{command:"newChat",key:""},ACTION],"no key at all");
  // As it came: its rules go, and the older key with them, which for the palette has another name.
  assert.deepEqual(withShortcuts(settings,{command:"newChat",rules:null}),{keybindingRules:[LATER,ACTION],keyboardShortcuts:{search:"Ctrl+J"}});
  assert.deepEqual(withShortcuts(settings,{command:"commandPalette",rules:null}),{keybindingRules:settings.keybindingRules,keyboardShortcuts:{newChat:"F9"}});
  assert.deepEqual(withShortcuts({},{command:"threadPin",rules:[{key:"F4",when:null}]}),{keybindingRules:[{command:"threadPin",key:"F4"}],keyboardShortcuts:{}});
});

test("SETTINGS-KEYS-01: a body of another shape is refused by its code and nothing is written, and what is written is there after a restart",async t=>{
  const home=await mkdtemp(join(tmpdir(),"trebell-shortcuts-")),env={...process.env,TREBELL_HOME:home,TREBELL_HISTORY_DISABLE_CLAUDE:"1"};delete env.CLAUDE_CONFIG_DIR;
  const free=async()=>{const server=createServer();await new Promise((resolve,reject)=>server.listen(0,"127.0.0.1",resolve).once("error",reject));const {port}=server.address();await new Promise(resolve=>server.close(resolve));return port};
  const state=new TrebellStateStore(env);state.updateSettings({keybindingRules:[LATER,NEW]});state.close();
  const gui=await createGuiServer({port:await free(),appPort:await free(),mock:true,env,fetchFn:offlineE2eFetch()});t.after(async()=>{await gui.close();await rm(home,{recursive:true,force:true,maxRetries:20,retryDelay:100})});
  const post=async body=>{const response=await fetch(gui.url+"/api/shortcuts",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)});return [response.status,await response.json()]};
  for(const body of [{},[],{command:"threadPin"},{command:"__proto__",rules:null},{command:"threadPin",rules:[]},{command:"threadPin",rules:[{key:7,when:null}]},{command:"threadPin",rules:[{key:"F4"}]},{command:"threadPin",rules:[{key:"F4",when:null,extra:1}]},{command:"threadPin",rules:Array.from({length:9},()=>({key:"F4",when:null}))},{command:"threadPin",rules:null,all:true}]){
    const [status,answer]=await post(body);assert.deepEqual([status,answer.code],[400,"shortcut-refused"],JSON.stringify(body));
  }
  assert.deepEqual(await post({command:"threadPin",rules:[{key:"Ctrl+Alt+P",when:null}]}),[200,{keybindingRules:[LATER,NEW,{command:"threadPin",key:"Ctrl+Alt+P"}]}]);
  assert.deepEqual(JSON.parse(await readFile(join(home,"ui-state.json"),"utf8")).settings.keybindingRules,[LATER,NEW,{command:"threadPin",key:"Ctrl+Alt+P"}]);
});
