import { readJsonObjectFile, writeJsonFile } from "../src/json-file.mjs";

// The desktop shell's own settings in desktop-prefs.json: the UI, zoom, background mode, the SnapShot shortcut and the folder a dialog
// last opened in. A change is laid over the file as it is when it is saved, through a temporary file renamed into place, so it keeps
// the rest. A file that is there but cannot be read or understood (another program holding it, a hand edit that broke it) is never
// written over: one read that fails would otherwise leave the file with the one setting being saved.
export function loadDesktopPrefsFile(path){return readJsonObjectFile(path).value}

// Only a developer launch selects the new UI. If the file cannot take a change the window stays on classic, including when
// --next-ui was given with a broken file. A start with no switch need not write anything at all.
export function desktopUiForLaunch(path,argv,env){
  const choice=argv.includes("--classic-ui")?"classic":argv.includes("--next-ui")||env.TREBELL_NEXT_UI==="1"?"next":null;
  if(!choice)return loadDesktopPrefsFile(path).ui==="next"?"next":"classic";
  return saveDesktopPrefsChange(path,{ui:choice})?choice:"classic";
}

// Whether the change was saved.
export const saveDesktopPrefsChange=(path,change)=>desktopPrefsNotSaved(path,change)===null;
/** Saves a change and answers null, or why it could not be saved, for a setting whose row says so (SETTINGS-DESKTOP-01). */
export function desktopPrefsNotSaved(path,change){
  const file=readJsonObjectFile(path);
  if(file.unreadable)return `${path} could not be read (${file.unreadable}), so nothing is saved over it.`;
  try{writeJsonFile(path,{...file.value,...change});return null}catch(error){return String(error?.message||error)}
}
