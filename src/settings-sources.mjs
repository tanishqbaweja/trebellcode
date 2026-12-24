// Where the values of Trebell's settings come from (docs/ui-spec/09-settings.md SETTINGS-SOURCE-01, SETTINGS-CHANGED-01, S3-11): the value each
// came with, the systems and projects that have values of their own, which count there before the general one, and every system by its name,
// so that asking for them starts no look for WSL and SSH as /api/environments does. What the app keeps beside its settings but nobody sets,
// such as which project is open, is no setting.
import { NEW_SETTINGS } from "./new-settings.mjs";

const NO_SETTINGS=new Set(["activeEnvironmentId","activeProjectId","agentRuntime","agentRuntimeInstanceId","environmentDefaults","onboardingComplete","chatAccess"]);

export function settingsSources(state){
  const settings=state.settings(),all=state.environments().filter(system=>system.type!=="local"),systems=new Map(all.map(system=>[system.id,system.name]));
  const came={...state.settingsAsTheyCame(),...Object.fromEntries(Object.entries(NEW_SETTINGS).map(([name,{came}])=>[name,came]))};
  const withOwn=place=>Object.keys(place.overrides).length>0;
  return {
    defaults:Object.fromEntries(Object.entries(came).filter(([name])=>!NO_SETTINGS.has(name))),
    systems:all.filter(system=>system.enabled!==false).map(({id,name})=>({id,name})),
    environments:Object.entries(settings.environmentDefaults||{}).filter(([id])=>systems.has(id)).map(([id,overrides])=>({id,name:systems.get(id),overrides})).filter(withOwn),
    projects:state.projects().map(({id,name,path,environmentId})=>({id,name,environmentId:environmentId||null,overrides:state.projectSettings(path,environmentId).overrides})).filter(withOwn),
  };
}
