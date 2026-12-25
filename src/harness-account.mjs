import { HARNESS_API_KEY, HARNESS_KEY_VARIABLES, harnessAuthMethod } from "./harness-auth.mjs";
import { CLAUDE_OWN_ENDPOINT } from "./harness-status-words.mjs";

// What a harness's profile runs on, as the harness says it (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01, S3-27), in one form for every harness:
// by, and with it its name (label), the account's mail address and its organisation, or how many providers there are (count). by:
//   sign-in    the harness's own sign-in; label is the plan, or null where it names none
//   key        a provider's API key; label is the provider, by its id
//   service    a cloud's; label is the cloud's name
//   endpoint   an address of the person's own
//   provider   the model providers of an OpenCode; label is the name of the one there is
// own: it is the harness's own sign-in, by an account or by a key that it was given in its own way, and can be left for another.

const CLAUDE_PLANS={free:"Claude Free",pro:"Claude Pro",max:"Claude Max",team:"Claude Team",enterprise:"Claude Enterprise"};
const CLOUDS={bedrock:"Amazon Bedrock",vertex:"Google Vertex AI",foundry:"Microsoft Foundry",anthropicAws:"Claude Platform on AWS"};
const text=value=>typeof value==="string"&&value.trim()?value.trim():null;
const address=value=>{const given=text(value);return given?.includes("@")?given:null};
const account=(by,{label=null,...more}={})=>({by,label,address:null,organization:null,...more});
const OWN={own:true};
const words=id=>{const said=String(id).replaceAll("_"," ").trim();return said.charAt(0).toUpperCase()+said.slice(1)};

function claudeAccount(said){
  if(said.type===CLAUDE_OWN_ENDPOINT.type)return account("endpoint");
  if(text(said.apiProvider)&&said.apiProvider!=="firstParty")return account("service",{label:CLOUDS[said.apiProvider]??words(said.apiProvider)});
  // A key that /login keeps is a sign-in of its own; one of a script or a variable is not.
  const source=text(said.apiKeySource);if(said.authMethod==="api_key"||said.authMethod==="api_key_helper"||source&&source!=="none")return account("key",{label:"anthropic",...(/\/login/.test(source??"")?OWN:{})});
  const plan=text(said.subscriptionType),organization=text(said.orgName);
  // The organisation of a person alone is named after their address, which stays covered.
  return account("sign-in",{...OWN,label:plan&&(CLAUDE_PLANS[plan]??words(/^claude\b/i.test(plan)?plan:`Claude ${plan}`)),address:address(said.email),organization:["team","enterprise"].includes(plan)&&!organization?.includes("@")?organization:null});
}
const OF={
  codex(said,found){
    if(said.type==="apiKey")return account("key",{label:"openai",...OWN});
    if(said.type==="amazonBedrock")return account("service",{label:text(said.label)??CLOUDS.bedrock});
    return said.type?account("sign-in",{...OWN,label:text(said.label),address:address(found.address)}):null;
  },
  claude:claudeAccount,
  cursor:(said,found)=>account("sign-in",{...OWN,label:text(found.plan)&&`Cursor ${text(found.plan)}`,address:address(said.email)}),
  opencode(said,found){const count=Number(said.connectedProviders)||0;return count?account("provider",{label:count===1?text(found.provider):null,count}):null},
};
/** status: what a check of the profile found, with found (harness-state.mjs), which leaves the server only as this. null where nobody knows of an account. */
export function harnessAccount(instance,status){
  const {kind}=instance;
  if(!status||status.keyMissing||status.authenticated===false)return null;
  // One on a key runs on its own maker's alone. OpenCode takes those of several, and says how many it is connected to.
  if(harnessAuthMethod(instance)===HARNESS_API_KEY&&kind!=="opencode")return account("key",{label:Object.keys(HARNESS_KEY_VARIABLES[kind])[0]});
  if(status.account)return OF[kind]?OF[kind](status.account,status.found??{}):account("sign-in",OWN);
  return status.authenticated===true?account("sign-in",OWN):null;
}
