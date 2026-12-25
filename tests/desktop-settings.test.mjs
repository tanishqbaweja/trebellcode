// What the desktop app tells Settings and the server of this computer (docs/ui-spec/09-settings.md, S3-19): its region and clock, its power,
// when to look for a new version, and the key of window pictures. Each runs here with a stand-in for Electron's part.
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { desktopPrefsNotSaved, loadDesktopPrefsFile } from "../desktop/desktop-prefs.mjs";
import { watchPower } from "../desktop/power-watch.mjs";
import { hour12Of, readRegion, watchRegion } from "../desktop/region.mjs";
import { DEFAULT_SNAPSHOT_CONFIG } from "../desktop/snapshot-config.mjs";
import { createSnapshotSettings } from "../desktop/snapshot-settings.mjs";
import { watchUpdates } from "../desktop/update-watch.mjs";

const HOUR=60*60_000;
// What `reg query` says of the formats, among many others.
const formats=(locale,time)=>["","HKEY_CURRENT_USER\\Control Panel\\International",`    Locale    REG_SZ    00004009`,...(locale?[`    LocaleName    REG_SZ    ${locale}`]:[]),`    sTimeFormat    REG_SZ    h:mm:ss tt`,...(time?[`    sShortTime    REG_SZ    ${time}`]:[]),""].join("\r\n");
const reading=(locale,time,given="en-US")=>readRegion({locale:given,platform:"win32",ask:async()=>formats(locale,time)});
function clock(){let timer=null;return {later:(run,ms)=>timer={run,ms},forget:held=>{if(held===timer)timer=null},go(){const held=timer;timer=null;return held?.run()},set:()=>timer?.ms??null}}

test("SETTINGS-TIME-01: the region is the one Windows has now, and its clock follows the person's own short time where that differs from the region's",async()=>{
  assert.deepEqual(["HH:mm","h:mm tt","H.mm 'h'","HH 'Uhr'","tt h:mm","","'h'"].map(hour12Of),[false,true,false,false,true,null,null]);
  assert.deepEqual(await reading("en-IN","HH:mm"),{locale:"en-IN",hour12:false});assert.deepEqual(await reading("en-IN","h:mm tt"),{locale:"en-IN",hour12:true});
  assert.deepEqual(await reading("de-DE",null),{locale:"de-DE",hour12:false},"the region's own clock where Windows names none");
  assert.deepEqual(await reading(null,"HH:mm","en-GB"),{locale:"en-GB",hour12:false});assert.deepEqual(await reading("not a region","h:mm tt","fr-FR"),{locale:"fr-FR",hour12:true});
  assert.deepEqual(await readRegion({locale:"en-US",platform:"darwin",ask:()=>assert.fail("only Windows is asked")}),{locale:"en-US",hour12:true});
  assert.deepEqual(await readRegion({locale:"de-DE",platform:"win32",ask:async()=>""}),{locale:"de-DE",hour12:false},"a registry that does not answer");
});

test("SETTINGS-TIME-01 b: a change of the region is told once, however often Windows says that something changed, and no change is not told",async()=>{
  let now={locale:"en-GB",hour12:false};const told=[],time=clock(),region=watchRegion({read:async()=>now,tell:next=>told.push(next),...time});
  assert.deepEqual(await region.get(),now);region.changed();region.changed();await time.go();assert.equal(time.set(),null);assert.deepEqual(told,[]);
  now={locale:"en-GB",hour12:true};region.changed();region.changed();await time.go();await null;assert.deepEqual(told,[now]);
});

test("SETTINGS-BACKGROUND-01: the server is told of battery, lock and waking as each changes, and Linux is asked once a minute",()=>{
  const told=[],monitor=Object.assign(new EventEmitter(),{isOnBatteryPower:()=>true}),now=watchPower({monitor,tell:says=>told.push(says),platform:"win32",repeat:()=>assert.fail("Windows tells of it")});
  assert.deepEqual(now(),{battery:true,locked:false},"a computer that starts on battery");
  for(const event of ["on-battery","on-ac","on-ac","lock-screen","unlock-screen","resume"])monitor.emit(event);
  assert.deepEqual(told,[{battery:false},{locked:true},{locked:false},{woke:true}]);assert.deepEqual(now(),{battery:false,locked:false});
  let ask;const linux={battery:false,idle:"active"},heard=[],other=Object.assign(new EventEmitter(),{isOnBatteryPower:()=>linux.battery,getSystemIdleState:()=>linux.idle});
  watchPower({monitor:other,tell:says=>heard.push(says),platform:"linux",repeat:(run,ms)=>{ask=run;assert.equal(ms,60_000)}});
  ask();linux.battery=true;linux.idle="locked";ask();ask();assert.deepEqual(heard,[{battery:true},{locked:true}]);
});

test("SETTINGS-ABOUT-01 e: a new version is looked for soon after the start and then at the pace, a computer that slept looks once if the time has passed, and one that rests does not",async()=>{
  let now=0,pace=4*HOUR,checkedAt=null,fails=false;const checks=[],timers={};
  const watch=watchUpdates({pace:()=>pace,check:async()=>{checks.push(now/HOUR);if(fails)throw new Error("offline");checkedAt=now},checkedAt:()=>checkedAt,now:()=>now,later:(run,ms)=>{timers.first=run;assert.equal(ms,4000)},repeat:run=>{timers.each=run}});
  const pass=async hours=>{now+=hours*HOUR;timers.each();await null;await null};
  timers.first();await null;await null;assert.deepEqual(checks,[0]);
  await pass(0.5);watch.look();await null;assert.deepEqual(checks,[0],"woken after half an hour");
  now+=6*HOUR;watch.look();watch.look();await null;await null;assert.deepEqual(checks,[0,6.5],"woken after six hours, one look");
  fails=true;await pass(4);await pass(0.1);assert.deepEqual(checks.slice(2),[10.5],"one that failed waits for the next time too");
  pace=null;await pass(100);assert.equal(checks.length,3);pace=24*HOUR;await pass(0);assert.equal(checks.length,4);
  checkedAt=now+HOUR;await pass(24);assert.equal(checks.length,4,"a look the person asked for counts");
});

function pictures({taken=[],failing=null,saved={}}={}){
  const keys={held:new Map(),register(key,run){if(key==="PrintScr")throw new TypeError("Error processing argument at index 0");if(taken.includes(key))return false;this.held.set(key,run);return true},unregister(key){this.held.delete(key)}};
  const time=clock(),state={failing},settings=createSnapshotSettings({config:DEFAULT_SNAPSHOT_CONFIG,keys,take:()=>{},save:config=>state.failing??(Object.assign(saved,config),null),...time});
  return {settings,held:()=>[...keys.held.keys()],saved,time,state};
}

test("SETTINGS-DESKTOP-01 c: a key another program holds, one that is no key and a file that cannot be written are each refused with why, and the settings and the key before stay",()=>{
  const p=pictures({taken:["CommandOrControl+Alt+T"]}),first={...DEFAULT_SNAPSHOT_CONFIG,enabled:true};
  assert.deepEqual(p.settings.change({enabled:true}),{...first,registered:true,refused:null});assert.deepEqual([p.held(),p.saved.enabled],[["CommandOrControl+Shift+S"],true]);
  for(const [shortcut,code,reason] of [["CommandOrControl+Alt+T","taken",/already reserved by another application/],["PrintScr","unreadable",/not a valid shortcut/]]){
    const {refused,...state}=p.settings.change({shortcut,flash:false});assert.equal(refused.code,code);assert.match(refused.reason,reason);assert.deepEqual([state,p.held(),p.saved.shortcut],[{...first,registered:true},["CommandOrControl+Shift+S"],first.shortcut]);
  }
  p.state.failing="EACCES: permission denied";assert.deepEqual(p.settings.change({shortcut:"CommandOrControl+Alt+S"}).refused,{code:"not-saved",reason:p.state.failing});assert.deepEqual([p.held(),p.settings.state().shortcut],[["CommandOrControl+Shift+S"],first.shortcut]);
  p.state.failing=null;assert.equal(p.settings.change({shortcut:"CommandOrControl+Alt+S"}).refused,null);assert.deepEqual([p.held(),p.saved.shortcut],[["CommandOrControl+Alt+S"],"CommandOrControl+Alt+S"]);
  assert.deepEqual([p.settings.change({enabled:false}).registered,p.held()],[false,[]]);
});

test("SETTINGS-DESKTOP-01 d, LEDGER-DESK-5: two changes one after the other both count",()=>{
  const p=pictures();p.settings.change({enabled:true});p.settings.change({playSound:true,sound:"camera-shutter"});p.settings.change({flash:false,animations:false});
  assert.deepEqual(p.saved,{...DEFAULT_SNAPSHOT_CONFIG,enabled:true,sound:"camera-shutter",flash:false,animations:false});
});

test("SETTINGS-DESKTOP-01: while a shortcut is recorded the key of pictures is let go, for half a minute at most",()=>{
  const p=pictures();p.settings.change({enabled:true});p.settings.record(true);assert.deepEqual([p.held(),p.time.set()],[[],30_000]);p.settings.record(false);assert.deepEqual([p.held(),p.time.set()],[["CommandOrControl+Shift+S"],null]);
  p.settings.record(true);p.time.go();assert.deepEqual(p.held(),["CommandOrControl+Shift+S"],"a window that went away while it recorded");
  p.settings.record(true);p.settings.change({shortcut:"CommandOrControl+Alt+S"});assert.deepEqual([p.held(),p.time.set()],[["CommandOrControl+Alt+S"],null]);
  const off=pictures();off.settings.record(true);off.settings.record(false);assert.deepEqual(off.held(),[],"pictures that are off take no key");
});

test("LEDGER-DESK-7: a desktop setting that cannot be saved says why, and the file is as it was",()=>{
  const folder=mkdtempSync(join(tmpdir(),"trebell-desktop-settings-")),file=join(folder,"desktop-prefs.json");
  try{
    assert.equal(desktopPrefsNotSaved(file,{backgroundEnabled:true}),null);assert.deepEqual(loadDesktopPrefsFile(file),{backgroundEnabled:true});
    writeFileSync(file,"{");assert.match(desktopPrefsNotSaved(file,{backgroundEnabled:false}),/could not be read \(it is not valid JSON\), so nothing is saved over it\.$/);
    assert.match(desktopPrefsNotSaved(join(folder,"missing","desktop-prefs.json"),{backgroundEnabled:true}),/ENOENT/);
  }finally{rmSync(folder,{recursive:true,force:true})}
});
