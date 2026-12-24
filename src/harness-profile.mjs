// The profile a harness runs in when a new thread starts or its models are listed: the one asked for, else the app's pick for that
// harness, else the harness's own, else its first. Only a profile that is turned on counts, and one that was asked for by name is never
// replaced by another, which may be signed in to a different account. Null when there is none.
export function harnessProfile({instances=[],settings={},harness,requested=null}){
  const usable=instances.filter(item=>item?.kind===harness&&item.enabled!==false);
  if(requested)return usable.find(item=>item.id===requested)||null;
  const picked=settings?.agentRuntime===harness?usable.find(item=>item.id===settings.agentRuntimeInstanceId):null;
  return picked||usable.find(item=>item.id===harness+"-default")||usable[0]||null;
}

// Where a new thread can run: each of these harnesses with its profiles that are turned on, the one it runs in by itself first. A harness
// with none turned on is left out. Trebell Native has no profiles and is always there. Read from the settings alone, it starts nothing.
// continues: the profiles that can go on with a thread of this one: Codex's and Claude Code's, where they share a home or config folder.
// off: the harnesses the person does not use there (HARNESS-USE-01), which are left out too.
export function harnessChoices({harnesses,instances=[],settings={},compatible=()=>[],off=[]}){
  return harnesses.flatMap(harness=>{
    if(harness==="native")return [{harness,profiles:[]}];
    if(off.includes(harness))return [];
    const own=harnessProfile({instances,settings,harness});if(!own)return [];
    const others=instances.filter(item=>item?.kind===harness&&item.enabled!==false&&item!==own);
    return [{harness,profiles:[own,...others].map(item=>{
      const continues=harness==="claude"||harness==="codex"?compatible(item).filter(id=>id!==item.id):[];
      return {id:String(item.id),name:String(item.displayName||item.id),...(continues.length?{continues}:{})};
    })}];
  });
}
