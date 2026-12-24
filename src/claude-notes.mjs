// What a Claude Code turn itself does not say but the person should know: that another model than the one they picked answered, and that
// Fast, which they picked, was not used (docs/ui-spec/03-conversation.md CONV-NOTICE-01). Both are read from what Claude Code reports of
// the turn, and nothing is said of a turn that reports neither.

const text=value=>typeof value==="string"?value.trim():"";
/** A model's id without what does not tell it apart: a provider's prefix and version, the size of its window, the day it was released. */
export const plainModelId=id=>plain(id);
const plain=id=>text(id).toLowerCase().replace(/^(?:[a-z]+\.)?anthropic[./]/,"").replace(/\[[^\]]*\]$/,"").replace(/@.*$/,"").replace(/-v\d+(?::\d+)?$/,"").replace(/-\d{8}$/,"");
/** A Claude model's name as people know it, from its id: "claude-opus-5-5" is "Claude Opus 5.5". Any other id stays as it is. */
export function claudeModelName(id){
  const [,family,version]=/^claude-([a-z]+)-(\d+(?:-\d+)?)$/.exec(plain(id))??/^claude-(\d+(?:-\d+)?)-([a-z]+)$/.exec(plain(id))?.map((part,index,all)=>index===1?all[2]:index===2?all[1]:part)??[];
  return family?`Claude ${family[0].toUpperCase()}${family.slice(1)} ${version.replace("-",".")}`:text(id);
}
/**
 * That a model the person did not pick answered, or "" when theirs did. picked: the model they chose, an id or one of Claude Code's own names
 * for one ("opus"), which stands for whatever Claude Code runs it as; runs: the model Claude Code says the session runs; answered: the one
 * that wrote the reply. "opusplan" stands for two models, one to plan and one to work.
 */
export function claudeOtherModelNote({picked=null,runs=null,answered=null}={}){
  if(/plan(?:\[[^\]]*\])?$/i.test(text(picked)))return "";
  const wanted=/^(?:[a-z]+\.)?(?:anthropic[./])?claude-/i.test(text(picked))?picked:runs,own=plain(wanted),other=plain(answered);
  if(!own||!other||!other.startsWith("claude-")||own===other||own.startsWith(other+"-")||other.startsWith(own+"-"))return "";
  return `${claudeModelName(answered)} answered here, not ${claudeModelName(wanted)}. Claude Code changed the model by itself.`;
}

const listed=names=>names.length>1?`${names.slice(0,-1).join(", ")} and ${names.at(-1)}`:names[0];
/**
 * The MCP servers a turn goes on without, or "" for none. late: those that did not start in the seconds Claude Code gives one; failed: those it
 * could not connect to. Claude Code's own words for it stay out: they can repeat what is set for a server, a token among it.
 */
export function claudeMissingServersNote({late=[],failed=[],seconds}){
  const without=names=>`Went without ${listed(names)}: ${names.length>1?"they":"it"} did not start`;
  return [
    late.length?`${without(late)} within ${seconds} seconds. MCP_TIMEOUT in the profile's environment variables gives a slow server longer.`:"",
    failed.length?`${without(failed)}.`:"",
  ].filter(Boolean).join(" ");
}

// Why Claude Code did not use Fast, by its own word for it (a result's fast_mode_disabled_reason).
const NO_FAST=new Map(Object.entries({
  free:"your plan does not include it",preference:"it is turned off in Claude Code's settings",extra_usage_disabled:"it needs extra usage, which is turned off for your account",
  network_error:"Claude Code could not find out whether you may use it",pending:"Claude Code was still finding out whether you may use it",
  not_first_party:"it works only with Anthropic's own service",disabled_by_env:"an environment variable turns it off",model_not_allowed:"this model does not offer it",
}));
const TOKENS=["input_tokens","cache_creation_input_tokens","cache_read_input_tokens","output_tokens"];
/** That a turn the person wanted Fast ran at normal speed, and why where Claude Code says it, or "" for one that ran fast or asked no model. */
export function claudeNormalSpeedNote(result){
  const usage=result?.usage??{},state=result?.fast_mode_state,speed=usage.speed;
  if(state===undefined&&speed===undefined||(speed===undefined?state==="on":speed==="fast")||!TOKENS.some(key=>Number(usage[key])>0))return "";
  const why=state==="cooldown"?"after a rate limit Claude Code leaves it off for a while":NO_FAST.get(result.fast_mode_disabled_reason);
  return `This ran at normal speed, not Fast${why?`: ${why}`:""}.`;
}
