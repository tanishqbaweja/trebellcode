// The settings the new UI brought (docs/ui-spec/09-settings.md SETTINGS-SAVE-01), each an entry of its own: came, the value it starts with,
// and keep, which gives the value to store from the one posted and the one held, or refuses it by saying what the setting takes. The settings
// the classic UI has are read as they always were (src/trebell-state.mjs).
export class SettingRefused extends Error{
  constructor(setting,takes){super(`${setting} takes ${takes}.`);this.code="setting-refused";this.setting=setting}
}
/** A change that could not be written to the settings file. Every value is as it was saved. */
export class SettingNotSaved extends Error{
  constructor(cause){super(String(cause?.message||cause),{cause});this.code="setting-not-saved"}
}

// The name of a value of the new UI's own. Anything else is no name of ours, and could reach what every object has.
const NAME=/^[a-z][A-Za-z0-9]{0,63}$/;
export const NEW_SETTINGS=Object.freeze({
  // What the new UI's windows alone act on. A patch is merged one key deep: a key it names takes the place of the one held, null takes a key
  // away, and every other key stays, so two windows that change two values lose neither.
  nextUi:{
    came:Object.freeze({}),
    keep(posted,held){
      if(!posted||typeof posted!=="object"||Array.isArray(posted)||!Object.keys(posted).every(key=>NAME.test(key)))throw new SettingRefused("nextUi","an object of settings by their names");
      const next={...held};for(const [key,value] of Object.entries(posted))if(value===null)delete next[key];else next[key]=value;
      return next;
    },
  },
});

/** The patch with each of those settings as it is stored. Throws before anything of it is used. */
export function keptSettings(patch,held){
  const next={...patch};
  for(const [name,{keep,came}] of Object.entries(NEW_SETTINGS))if(Object.hasOwn(patch,name))next[name]=keep(patch[name],held[name]??came);
  return next;
}
