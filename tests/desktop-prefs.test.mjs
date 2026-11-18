import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadDesktopPrefsFile, saveDesktopPrefsChange } from "../desktop/desktop-prefs.mjs";

// desktop-prefs.json keeps the desktop shell's zoom, background mode, SnapShot shortcut and last dialog folder. A read that failed
// gave {}, and the next save (a zoom change, a picked folder) wrote that one setting over the file, so the others were lost. Now a
// change is laid over the file as it is, and a file that is there but cannot be read or understood is never written over.
test("a desktop setting saved keeps the others, and an unreadable desktop-prefs.json is never written over",()=>{
  const folder=mkdtempSync(join(tmpdir(),"trebell-desktop-prefs-")),file=join(folder,"desktop-prefs.json");
  try{
    assert.deepEqual(loadDesktopPrefsFile(file),{},"no file yet");
    assert.equal(saveDesktopPrefsChange(file,{zoomFactor:1.1}),true);
    assert.equal(saveDesktopPrefsChange(file,{backgroundEnabled:true}),true);
    assert.deepEqual(loadDesktopPrefsFile(file),{zoomFactor:1.1,backgroundEnabled:true});
    for(const broken of ['{"zoomFactor":1.1,"snapshotConfig":{"enabled":true',"[]","7"]){
      writeFileSync(file,broken,"utf8");
      assert.deepEqual(loadDesktopPrefsFile(file),{},broken);
      assert.equal(saveDesktopPrefsChange(file,{dialogFolder:"D:\\work"}),false,broken);
      assert.equal(readFileSync(file,"utf8"),broken,"the file is as it was: "+broken);
    }
    assert.deepEqual(readdirSync(folder),["desktop-prefs.json"],"no temporary file is left");
  }finally{rmSync(folder,{recursive:true,force:true})}
});

// The wiring itself runs only in Electron; these lines are what route the shell's settings through the module above.
test("the desktop shell reads and saves its settings through desktop-prefs.mjs",async()=>{
  const main=await readFile(new URL("../desktop/main.mjs",import.meta.url),"utf8");
  assert.match(main,/function loadDesktopPrefs\(\)\{return loadDesktopPrefsFile\(desktopPrefsPath\(\)\)\}/);
  assert.match(main,/function saveDesktopPrefs\(prefs\)\{saveDesktopPrefsChange\(desktopPrefsPath\(\),prefs\)\}/);
  assert.doesNotMatch(main,/writeFileSync\(desktopPrefsPath\(\)/);
});
