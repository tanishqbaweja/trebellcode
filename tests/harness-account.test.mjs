import test from "node:test";
import assert from "node:assert/strict";
import { cursorPlan } from "../src/agent-runtime-manager.mjs";
import { harnessAccount } from "../src/harness-account.mjs";
import { CLAUDE_OWN_ENDPOINT } from "../src/harness-status-words.mjs";
import { harnessAccount as schema } from "../src/ui-protocol/harnesses.mjs";

// What each harness says of the account it runs on, in the one form the windows get (docs/ui-spec/17-harnesses.md HARNESS-SIGNIN-01, S3-27).
const of=(kind,account,{auth,found,...more}={})=>{const said=harnessAccount({kind,auth},{authenticated:true,account,found,...more});assert.deepEqual(schema.nullable().safeParse(said).error?.issues??[],[],JSON.stringify(said));return said};
const own=(label,more={})=>({by:"sign-in",label,address:null,organization:null,own:true,...more});

test("HARNESS-SIGNIN-01, P-188: a plan, a cloud, a key and an address of the person's own each read as what they are, with the account's address apart from its name",()=>{
  assert.deepEqual(of("codex",{type:"chatgpt",label:"ChatGPT Plus"},{found:{address:"sam@example.com"}}),own("ChatGPT Plus",{address:"sam@example.com"}));
  assert.deepEqual([of("codex",{type:"apiKey",label:"OpenAI API key"}),of("codex",{type:"amazonBedrock",label:"Amazon Bedrock"}),of("codex",{type:null,label:null})],[{by:"key",label:"openai",address:null,organization:null,own:true},{by:"service",label:"Amazon Bedrock",address:null,organization:null},null]);
  const claude=(more)=>of("claude",{loggedIn:true,authMethod:"claude.ai",apiProvider:"firstParty",email:"ada@example.com",...more});
  assert.deepEqual([claude({subscriptionType:"max",orgName:"ada@example.com's Organization"}),claude({subscriptionType:"team",orgName:"Lovelace Ltd"}),claude({subscriptionType:"max_2030"}).label],[own("Claude Max",{address:"ada@example.com"}),own("Claude Team",{address:"ada@example.com",organization:"Lovelace Ltd"}),"Claude max 2030"]);
  // One person's organisation is named after their address, which is told of nowhere else.
  assert.equal(claude({subscriptionType:"enterprise",orgName:"ada@example.com's Organization"}).organization,null);
  assert.deepEqual([claude({apiProvider:"bedrock"}),claude({authMethod:"api_key",apiKeySource:"/login managed key"}),claude({authMethod:"api_key_helper"}),of("claude",{...CLAUDE_OWN_ENDPOINT},{authenticated:null})].map(({by,label,own})=>[by,label,own]),[["service","Amazon Bedrock",undefined],["key","anthropic",true],["key","anthropic",undefined],["endpoint",null,undefined]]);
  assert.deepEqual([of("cursor",{email:"sam@example.com"},{found:{plan:"Pro"}}),of("cursor",{email:"sam@example.com"},{found:{plan:null}})],[own("Cursor Pro",{address:"sam@example.com"}),own(null,{address:"sam@example.com"})]);
  assert.deepEqual([of("grok",null),of("grok",null,{authenticated:null}),of("antigravity",{authMethod:"oauth-personal"},{authenticated:null}),of("claude",{loggedIn:false},{authenticated:false})],[own(null),null,own(null),null]);
});

test("HARNESS-SIGNIN-01, HARNESS-KEY-01: OpenCode says how many providers it is connected to and names the only one, and a profile on a key names its own maker's, or nothing while there is none",()=>{
  const some=(count,provider)=>of("opencode",{connectedProviders:count},{found:{provider}});
  assert.deepEqual([some(3,"OpenAI"),some(1,"OpenRouter"),some(0)],[{by:"provider",label:null,address:null,organization:null,count:3},{by:"provider",label:"OpenRouter",address:null,organization:null,count:1},null]);
  for(const [kind,provider] of [["codex","openai"],["claude","anthropic"],["grok","xai"],["antigravity","gemini"],["muse","meta"]])assert.deepEqual(of(kind,{label:"whatever"},{auth:"api-key"}),{by:"key",label:provider,address:null,organization:null},kind);
  assert.equal(of("claude",null,{auth:"api-key",keyMissing:true}),null);assert.equal(harnessAccount({kind:"codex"},null),null);
});

test("HARNESS-SIGNIN-01: Cursor's plan is read from both forms its program answers in, and from neither where it names none",()=>{
  const text="About Cursor CLI\n\nCLI Version         2026.09.26-dd393fe\nModel               Opus 5.6\nSubscription Tier   Pro\nOS                  darwin (arm64)\nUser Email          sam@example.com\n";
  assert.deepEqual([cursorPlan({stdout:text}),cursorPlan({stdout:'{"subscriptionTier":"Enterprise","userEmail":"sam@example.com"}'}),cursorPlan({stdout:'{"userEmail":null}'}),cursorPlan({stdout:"CLI Version 1"}),cursorPlan({stdout:"Subscription Tier\nOS   darwin"})],["Pro","Enterprise",null,null,null]);
});
