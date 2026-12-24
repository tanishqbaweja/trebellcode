// Trebell's own tools that a person can keep from agents (docs/ui-spec/09-settings.md SETTINGS-ACCESS-01): each group by the namespace its
// calls carry, with the setting that switches it off, what a window without the desktop app answers one of its calls, and the sentence a
// new thread's developer text has for it (trebellDeveloperInstructions, src/native-configuration.mjs).
const GROUPS=Object.freeze({
  trebell_browser:{setting:"agentBrowser",refusal:"Agent browser is only available in the desktop app.",sentence:"Use trebell_browser for interactive pages."},
  trebell_computer:{setting:"agentComputer",refusal:"Computer use is only available in the Windows desktop app."},
});

/** The groups that settings keep from agents. */
export const toolsOff=settings=>Object.keys(GROUPS).filter(name=>settings?.[GROUPS[name].setting]===false);

/** A thread's developer text without the sentences on the groups that are off: that of a thread that was never given them. */
export function developerTextWithout(text,off){
  let kept=String(text||"");
  for(const sentence of off.map(name=>GROUPS[name]?.sentence))if(sentence)kept=kept.replace(sentence+" ","").replace(" "+sentence,"").replace(sentence,"");
  return kept;
}

/** The parameters of a new thread as a window without the groups that are off sends them, whichever window it comes from. */
export function threadStartWithout(params,off){
  if(!off.length)return params;
  return {
    ...params,
    ...(Array.isArray(params?.dynamicTools)?{dynamicTools:params.dynamicTools.filter(group=>!off.includes(group?.name))}:{}),
    ...(typeof params?.developerInstructions==="string"?{developerInstructions:developerTextWithout(params.developerInstructions,off)}:{}),
  };
}

/**
 * What of these tools each thread's running turn may use, for a harness that keeps the tools of a thread's start: the value the turn began
 * with holds until it ends. offIn: the groups that are off for a thread as things stand.
 */
export function createTurnTools(offIn){
  const held=new Map();
  return {
    began(threadId,turnId){held.set(String(threadId),{turnId:String(turnId),off:offIn(threadId)})},
    ended(threadId){held.delete(String(threadId))},
    /** The answer to a call of a group that is off, or null when a window is to answer it. */
    refusal({threadId,turnId,namespace}={}){
      if(!Object.hasOwn(GROUPS,String(namespace)))return null;
      const kept=held.get(String(threadId)),off=kept&&(turnId==null||kept.turnId===String(turnId))?kept.off:offIn(threadId);
      return off.includes(namespace)?{contentItems:[{type:"inputText",text:GROUPS[namespace].refusal}],success:false}:null;
    },
  };
}
