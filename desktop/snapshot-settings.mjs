import { normalizeSnapshotConfig } from "./snapshot-config.mjs";

/** How long the key is let go at most while another is being recorded. */
const HOLD_MS=30_000;

/**
 * The settings of window pictures and the key that takes one in any program (docs/ui-spec/09-settings.md SETTINGS-DESKTOP-01). keys: Electron's
 * globalShortcut. take: what a press does. save: writes the settings and answers null, or why it could not.
 */
export function createSnapshotSettings({config,keys,take,save,later=setTimeout,forget=clearTimeout}){
  let held={...config},registered=null,timer=null;
  const letGo=()=>{if(registered)keys.unregister(registered);registered=null};
  const state=()=>({...held,registered:registered!==null});
  // Electron answers false for a shortcut another program holds, and throws a TypeError for one it cannot read: no key after its modifiers, or
  // a key it does not know. Null once the key is this app's.
  function hold(shortcut){
    try{if(keys.register(shortcut,take)){registered=shortcut;return null}}
    catch(error){
      return error instanceof TypeError?{code:"unreadable",reason:`Shortcut ${shortcut} is not a valid shortcut. A shortcut is modifiers and one key, such as CommandOrControl+Shift+S.`}
        :{code:"unreadable",reason:`Shortcut ${shortcut} could not be registered: ${error?.message||error}`};
    }
    return {code:"taken",reason:`Shortcut ${shortcut} is already reserved by another application.`};
  }
  const again=()=>{forget(timer);timer=null;if(held.enabled&&!registered)hold(held.shortcut)};
  /** Takes the fields that change. Answers with the settings, and with what was refused: then all of them stay as they were, the key too. */
  function change(fields={},{persist=true}={}){
    forget(timer);timer=null;
    const before=held,next=normalizeSnapshotConfig(fields,held);letGo();
    let refused=next.enabled?hold(next.shortcut):null;
    if(!refused&&persist){const reason=save(next);if(reason)refused={code:"not-saved",reason}}
    if(refused){letGo();held=before;again()}else held=next;
    return {...state(),refused};
  }
  return {
    state,change,letGo,
    /** Lets the key go while a shortcut is recorded, so that pressing it is recorded and takes no picture, and takes it again. */
    record(on){if(!on)return again();letGo();forget(timer);timer=later(again,HOLD_MS);timer?.unref?.()},
  };
}
