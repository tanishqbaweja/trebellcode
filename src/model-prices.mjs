// What the makers ask for their models, in dollars for a million tokens (docs/ui-spec/19-providers.md PROVIDER-PRICE-01, S3-64). The numbers are
// those of the makers' own public pages, read on the day PRICE_PAGES names, and each release compares them again. Nothing is asked over the
// network. A model whose maker names no price has no row here, and the UI says "No price" rather than guess.

/** Each maker's page, and the day it was read. */
export const PRICE_PAGES=Object.freeze({
  openai:Object.freeze({page:"https://developers.openai.com/api/docs/pricing",read:"2026-12-25"}),
  anthropic:Object.freeze({page:"https://platform.claude.com/docs/en/about-claude/pricing",read:"2026-12-25"}),
  gemini:Object.freeze({page:"https://aistudio.google.com/docs/pricing",read:"2026-12-25"}),
  xai:Object.freeze({page:"https://docs.grok.com/developers/models",read:"2026-12-25"}),
  meta:Object.freeze({page:"https://dev.meta.ai/docs/pricing-rate-limits",read:"2026-12-25"}),
});
/** The day the whole list was last compared with those pages. */
export const PRICES_AS_OF=Object.values(PRICE_PAGES).map(({read})=>read).sort()[0];

/**
 * The lengths of a prompt from which some maker asks another price, in tokens. A turn's record says of each of its requests the largest that its
 * prompt was longer than (src/turn-cost.mjs), so a maker's new length is added here before a price can name it.
 */
export const PROMPT_LENGTHS=Object.freeze([100_000,128_000,200_000,272_000]);

// A row: the model's ID, its name, its prices, and what else its maker names. Prices are new input, storing input, stored input and output, null
// where the maker names none of its own.
//   over, long          the length of a prompt from which a request counts whole at other prices, and those
//   fast, fastLong      the prices at the speed Trebell Code calls Fast, and those of a long prompt at it
//   from                the first day the row counts, in UTC. A model's first row without one counts for every day before the next too; a model
//                       whose first row has one has no known price before it
//   also                other IDs its maker gives the same model
//   page                where the price stands when it is not on the maker's price page
const LONG=272_000,shut=id=>({page:`https://developers.openai.com/api/docs/models/${id}`});
const ROWS={
  // Storing input is the price for the 30 minutes OpenAI keeps it by itself. Fast is what it called priority processing until July 2026.
  openai:[
    ["gpt-6.3-astra","GPT-6.3 Astra",[8,10,.4,40],{over:LONG,long:[16,20,.8,60],fast:[16,20,.8,80],fastLong:[32,40,1.6,120]}],
    ["gpt-6.2-astra","GPT-6.2 Astra",[8,10,.4,40],{over:LONG,long:[16,20,.8,60],fast:[16,20,.8,80],fastLong:[32,40,1.6,120]}],
    ["gpt-6.2-sol","GPT-6.2 Sol",[2,2.5,.1,10],{over:LONG,long:[4,5,.2,15],fast:[4,5,.2,20],fastLong:[8,10,.4,30]}],
    ["gpt-6.1-sol","GPT-6.1 Sol",[2,2.5,.1,10],{over:LONG,long:[4,5,.2,15],fast:[4,5,.2,20],fastLong:[8,10,.4,30]}],
    ["gpt-6.1-terra","GPT-6.1 Terra",[1,1.25,.05,5],{over:LONG,long:[2,2.5,.1,7.5],fast:[2,2.5,.1,10],fastLong:[4,5,.2,15]}],
    ["gpt-6-astra","GPT-6 Astra",[10,12.5,1,50],{over:LONG,long:[20,25,2,75],fast:[20,25,2,100],fastLong:[40,50,4,150]}],
    ["gpt-6-sol","GPT-6 Sol",[2,2.5,.2,10],{over:LONG,long:[4,5,.4,15],fast:[4,5,.4,20],fastLong:[8,10,.8,30]}],
    ["gpt-6-luna","GPT-6 Luna",[.1,.125,.01,.5],{over:LONG,long:[.2,.25,.02,.75],fast:[.2,.25,.02,1],fastLong:[.4,.5,.04,1.5]}],
    ["gpt-5.6-sol","GPT-5.6 Sol",[5,6.25,.5,30],{over:LONG,long:[10,12.5,1,45],fast:[10,12.5,1,60],fastLong:[20,25,2,90]}],
    ["gpt-5.6-terra","GPT-5.6 Terra",[2,2.5,.2,12],{over:LONG,long:[4,5,.4,18],fast:[4,5,.4,24],fastLong:[8,10,.8,36]}],
    ["gpt-5.6-luna","GPT-5.6 Luna",[.2,.25,.02,1.2],{over:LONG,long:[.4,.5,.04,1.8],fast:[.4,.5,.04,2.4],fastLong:[.8,1,.08,3.6]}],
    ["gpt-5.5","GPT-5.5",[5,null,.5,30],{over:LONG,long:[10,null,1,45],fast:[12.5,null,1.25,75]}],
    ["gpt-5.5-pro","GPT-5.5 Pro",[30,null,null,180],{over:LONG,long:[60,null,null,270]}],
    ["gpt-5.4","GPT-5.4",[2.5,null,.25,15],{over:LONG,long:[5,null,.5,22.5],fast:[5,null,.5,30]}],
    ["gpt-5.4-pro","GPT-5.4 Pro",[30,null,null,180],{over:LONG,long:[60,null,null,270]}],
    ["gpt-5.4-mini","GPT-5.4 mini",[.75,null,.075,4.5],{fast:[1.5,null,.15,9]}],
    ["gpt-5.4-nano","GPT-5.4 nano",[.2,null,.02,1.25]],
    ["gpt-5.3-codex","GPT-5.3-Codex",[1.75,null,.175,14],{fast:[3.5,null,.35,28]}],
    ["gpt-5.2","GPT-5.2",[1.75,null,.175,14],{fast:[3.5,null,.35,28]}],
    ["gpt-5.2-pro","GPT-5.2 Pro",[21,null,null,168]],
    ["gpt-5.1","GPT-5.1",[1.25,null,.125,10],{fast:[2.5,null,.25,20]}],
    ["gpt-4.1","GPT-4.1",[2,null,.5,8],{fast:[3.5,null,.875,14]}],
    ["gpt-4.1-mini","GPT-4.1 mini",[.4,null,.1,1.6],{fast:[.7,null,.175,2.8]}],
    ["gpt-4o","GPT-4o",[2.5,null,1.25,10],{fast:[4.25,null,2.125,17]}],
    ["gpt-4o-mini","GPT-4o mini",[.15,null,.075,.6],{fast:[.25,null,.125,1]}],
    ["chat-latest","Chat Latest",[5,null,.5,30]],
    // For organisations OpenAI lets in.
    ["gpt-6.2-cyber","GPT-6.2 Cyber",[40,50,2,200],{over:LONG,long:[80,100,4,300]}],
    ["gpt-6-cyber","GPT-6 Cyber",[20,25,2,100],{over:LONG,long:[40,50,4,150]}],
    ["gpt-5.6-cyber","GPT-5.6 Cyber",[12.5,15.625,1.25,75]],
    ["gpt-5.5-cyber-preview","GPT-5.5 Cyber Preview",[12.5,null,1.25,75]],
    ["gpt-6-rosalind","GPT-6 Rosalind",[10,12.5,1,50],{over:LONG,long:[20,25,2,75]}],
    ["gpt-rosalind-research","GPT-Rosalind Research",[5,null,.5,25]],
    ["gpt-rosalind-discovery","GPT-Rosalind Discovery",[5,null,.5,25]],
    ["gpt-6.3-astra-law","GPT-6.3 Astra Law",[8,10,.4,40],{over:LONG,long:[16,20,.8,60]}],
    ["gpt-6.2-astra-law","GPT-6.2 Astra Law",[8,10,.4,40],{over:LONG,long:[16,20,.8,60]}],
    ["gpt-6-astra-law","GPT-6 Astra Law",[10,null,1,50],{over:LONG,long:[20,null,2,75]}],
    ["gpt-6.3-astra-healthcare","GPT-6.3 Astra Healthcare",[8,10,.4,40],{over:LONG,long:[16,20,.8,60],fast:[16,null,.8,80],fastLong:[32,null,1.6,120]}],
    ["gpt-6.2-astra-healthcare","GPT-6.2 Astra Healthcare",[8,10,.4,40],{over:LONG,long:[16,20,.8,60],fast:[16,null,.8,80],fastLong:[32,null,1.6,120]}],
    ["gpt-6.2-sol-healthcare","GPT-6.2 Sol Healthcare",[2,2.5,.1,10],{over:LONG,long:[4,5,.2,15],fast:[4,null,.2,20],fastLong:[8,null,.4,30]}],
    ["gpt-6.1-sol-healthcare","GPT-6.1 Sol Healthcare",[2,null,.1,10],{over:LONG,long:[4,null,.2,15],fast:[4,null,.2,20],fastLong:[8,null,.4,30]}],
    ["gpt-6.1-terra-healthcare","GPT-6.1 Terra Healthcare",[1,1.25,.05,5],{over:LONG,long:[2,2.5,.1,7.5],fast:[2,null,.1,10],fastLong:[4,null,.2,15]}],
    ["gpt-6-astra-healthcare","GPT-6 Astra Healthcare",[10,null,1,50],{over:LONG,long:[20,null,2,75],fast:[20,null,2,100],fastLong:[40,null,4,150]}],
    ["gpt-6-luna-healthcare","GPT-6 Luna Healthcare",[.1,.125,.01,.5],{over:LONG,long:[.2,.25,.02,.75],fast:[.2,null,.02,1],fastLong:[.4,null,.04,1.5]}],
    // Shut down in October and December 2026. Their turns are in the records, and OpenAI still names what they cost on a page of each.
    ["gpt-5","GPT-5",[1.25,null,.125,10],shut("gpt-5")],
    ["gpt-5-mini","GPT-5 mini",[.25,null,.025,2],shut("gpt-5-mini")],
    ["gpt-5-nano","GPT-5 nano",[.05,null,.005,.4],shut("gpt-5-nano")],
    ["gpt-5-pro","GPT-5 pro",[15,null,null,120],shut("gpt-5-pro")],
    ["o3","o3",[2,null,.5,8],shut("o3")],
    ["o3-pro","o3-pro",[20,null,null,80],shut("o3-pro")],
    ["o4-mini","o4-mini",[1.1,null,.275,4.4],shut("o4-mini")],
    ["gpt-4.1-nano","GPT-4.1 nano",[.1,null,.025,.4],shut("gpt-4.1-nano")],
  ],
  // Storing input is the price for the five minutes Trebell Native asks for. The page names new input and output at Fast, and that storing and
  // stored input cost the same share of new input there as at the usual speed.
  anthropic:[
    ["claude-fable-5-2","Claude Fable 5.2",[8,10,.2,40],{fast:[16,20,.4,80]}],
    ["claude-mythos-5-2","Claude Mythos 5.2",[8,10,.2,40],{fast:[16,20,.4,80]}],
    ["claude-fable-5-1","Claude Fable 5.1",[10,12.5,.25,50]],
    ["claude-mythos-5-1","Claude Mythos 5.1",[10,12.5,.25,50]],
    ["claude-fable-5","Claude Fable 5",[10,12.5,1,50]],
    ["claude-mythos-5","Claude Mythos 5",[10,12.5,1,50]],
    ["claude-opus-5-6","Claude Opus 5.6",[4,5,.2,20],{fast:[8,10,.4,40]}],
    ["claude-opus-5-5","Claude Opus 5.5",[4,5,.2,20],{fast:[8,10,.4,40]}],
    ["claude-opus-5","Claude Opus 5",[5,6.25,.5,25],{fast:[10,12.5,1,50]}],
    ["claude-opus-4-8","Claude Opus 4.8",[5,6.25,.5,25]],
    ["claude-opus-4-7","Claude Opus 4.7",[5,6.25,.5,25]],
    ["claude-opus-4-6","Claude Opus 4.6",[5,6.25,.5,25]],
    ["claude-opus-4-5","Claude Opus 4.5",[5,6.25,.5,25]],
    ["claude-opus-4-1","Claude Opus 4.1",[15,18.75,1.5,75]],
    ["claude-opus-4","Claude Opus 4",[15,18.75,1.5,75],{also:["claude-opus-4-0"]}],
    ["claude-sonnet-5-6","Claude Sonnet 5.6",[2,2.5,.1,10]],
    ["claude-sonnet-5-5","Claude Sonnet 5.5",[2,2.5,.1,10]],
    ["claude-sonnet-5","Claude Sonnet 5",[2,2.5,.2,10]],
    ["claude-sonnet-4-6","Claude Sonnet 4.6",[3,3.75,.3,15]],
    ["claude-sonnet-4-5","Claude Sonnet 4.5",[3,3.75,.3,15]],
    ["claude-sonnet-4","Claude Sonnet 4",[3,3.75,.3,15],{also:["claude-sonnet-4-0"]}],
    ["claude-haiku-5-5","Claude Haiku 5.5",[.1,.125,.01,.5],{over:100_000,long:[.5,.625,.05,2.5]}],
    ["claude-haiku-4-5","Claude Haiku 4.5",[1,1.25,.1,5]],
  ],
  // Words, pictures and films: sound costs more with some of these, and no agent sends it. Google calls a faster turn Priority, which nothing in
  // Trebell Code asks for. From 12 January 2027 it asks for what it stores with the Gemini 4 models.
  gemini:[
    ["gemini-4-carbon","Gemini Carbon",[4,null,.2,20]],
    ["gemini-4-carbon","Gemini Carbon",[4,5,.2,20],{from:"2027-01-12"}],
    ["gemini-4-neon","Gemini Neon",[3,null,.15,15]],
    ["gemini-4-neon","Gemini Neon",[3,3.75,.15,15],{from:"2027-01-12"}],
    ["gemini-helium","Gemini Helium",[1.5,null,.075,7.5]],
    ["gemini-helium","Gemini Helium",[1.5,1.875,.075,7.5],{from:"2027-01-12"}],
    ["gemini-4-hydrogen","Gemini Hydrogen",[1.5,null,.075,7.5]],
    ["gemini-4-hydrogen","Gemini Hydrogen",[1.5,1.875,.075,7.5],{from:"2027-01-12"}],
    ["gemini-3.8-flash","Gemini 3.8 Flash",[.75,null,.075,3.75]],
    ["gemini-3.8-flash","Gemini 3.8 Flash",[1.5,null,.15,7.5],{from:"2027-01-01"}],
    ["gemini-3.6-flash","Gemini 3.6 Flash",[.75,null,.075,3.75]],
    ["gemini-3.6-flash","Gemini 3.6 Flash",[1.5,null,.15,7.5],{from:"2027-01-01"}],
    ["gemini-3.5-flash-lite","Gemini 3.5 Flash-Lite",[.3,null,.03,2.5]],
    ["gemini-3.1-flash-lite","Gemini 3.1 Flash-Lite",[.25,null,.025,1.5]],
    ["gemini-3.1-pro-preview","Gemini 3.1 Pro Preview",[2,null,.2,12],{over:200_000,long:[4,null,.4,18],also:["gemini-3.1-pro-preview-customtools"]}],
    ["gemini-3-flash-preview","Gemini 3 Flash Preview",[.5,null,.05,3]],
    ["gemini-2.5-flash-lite","Gemini 2.5 Flash-Lite",[.1,null,.01,.4]],
    // Names Google took back: from these days it answers them with a newer model, at that one's price. What they cost before is not on its pages.
    ["gemini-4-argon","Gemini 4 Argon",[4,null,.2,20],{from:"2026-12-15",page:"https://aistudio.google.com/docs/deprecations"}],
    ["gemini-4-argon","Gemini 4 Argon",[4,5,.2,20],{from:"2027-01-12",page:"https://aistudio.google.com/docs/deprecations"}],
    ["gemini-2.5-pro","Gemini 2.5 Pro",[.75,null,.075,3.75],{from:"2026-12-01",page:"https://aistudio.google.com/docs/deprecations"}],
    ["gemini-2.5-pro","Gemini 2.5 Pro",[1.5,null,.15,7.5],{from:"2027-01-01",page:"https://aistudio.google.com/docs/deprecations"}],
    ["gemini-2.5-flash","Gemini 2.5 Flash",[.3,null,.03,2.5],{from:"2026-12-01",page:"https://aistudio.google.com/docs/deprecations"}],
  ],
  // A prompt counts as long from 200,000 tokens on, that number included.
  xai:[
    ["grok-4.7","Grok 4.7",[2,null,.5,6],{over:200_000,long:[4,null,1,12],also:["grok-4.7-latest"]}],
    ["grok-4.6","Grok 4.6",[2,null,.5,6],{over:200_000,long:[4,null,1,12],also:["grok-4.6-latest"]}],
    ["grok-4.5","Grok 4.5",[2,null,.3,6],{over:200_000,long:[4,null,.6,12],also:["grok-4.5-latest","grok-build-latest"]}],
    ["grok-4.3","Grok 4.3",[1.25,null,.2,2.5],{over:200_000,long:[2.5,null,.4,5],also:["grok-4.3-latest"]}],
    ["grok-4.20-0309-reasoning","Grok 4.20",[1.25,null,.2,2.5],{over:200_000,long:[2.5,null,.4,5],also:["grok-4.20","grok-4.20-0309","grok-4.20-reasoning","grok-4.20-reasoning-latest"]}],
    ["grok-4.20-0309-non-reasoning","Grok 4.20 Non-reasoning",[1.25,null,.2,2.5],{over:200_000,long:[2.5,null,.4,5],also:["grok-4.20-non-reasoning","grok-4.20-non-reasoning-latest"]}],
    ["grok-4.20-multi-agent-0309","Grok 4.20 Multi-agent",[1.25,null,.2,2.5],{over:200_000,long:[2.5,null,.4,5],also:["grok-4.20-multi-agent","grok-4.20-multi-agent-latest"]}],
  ],
  meta:[
    ["muse-wonder-1.0","Muse Wonder 1.0",[4,null,.2,20]],
    ["muse-spark-1.3","Muse Spark 1.3",[1.25,null,.15,4.25]],
    ["muse-spark-1.2","Muse Spark 1.2",[1.25,null,.15,4.25]],
    ["muse-spark-1.1","Muse Spark 1.1",[1.25,null,.15,4.25]],
    ["muse-ember-1.1","Muse Ember 1.1",[.07,null,.002,.35]],
    ["muse-ember-1.0","Muse Ember 1.0",[.1,null,.004,.5],{over:200_000,long:[.3,null,.012,1.5]}],
  ],
};

const priced=([newInput,storing,stored,output])=>({newInput,storing,stored,output});
const longer=(over,prices)=>prices?Object.freeze({over,...priced(prices)}):null;
/**
 * Every price as {provider, model, name, from, newInput, storing, stored, output, long, fast, page}: long is null or {over} with the same four,
 * fast null or the same four with a long of its own. A model's rows stand in the order of their days.
 */
export const MODEL_PRICES=Object.freeze(Object.entries(ROWS).flatMap(([provider,rows])=>rows.map(([model,name,prices,{over=null,long=null,fast=null,fastLong=null,from=null,also=[],page=PRICE_PAGES[provider].page}={}])=>Object.freeze({
  provider,model,name,from,...priced(prices),long:longer(over,long),fast:fast?Object.freeze({...priced(fast),long:longer(over,fastLong)}):null,also:Object.freeze(also),page,
}))));

// Each maker's own name as others put it in front of a model's ID. Google's own list says models/.
const IN_FRONT=Object.freeze({openai:["openai"],anthropic:["anthropic"],gemini:["google","gemini","models"],xai:["xai","x-ai"],meta:["meta"]});
const makerInFront=name=>Object.keys(IN_FRONT).find(maker=>IN_FRONT[maker].includes(name))??null;
const byId=new Map();
for(const row of MODEL_PRICES)for(const id of [row.model,...row.also]){const rows=byId.get(id)??byId.set(id,new Map()).get(id);rows.set(row.provider,[...(rows.get(row.provider)??[]),row])}

/**
 * The maker whose model an ID names, with that model's rows: {provider, rows}, or null. Letter case, the maker's name in front (openai/), a date
 * at the end (-20251001, -2025-08-07) and [1m] aside, it has to be the ID of one maker. An ID that only looks like one names none.
 */
export function pricedModel(id,maker=null){
  const said=String(id??"").trim().toLowerCase().replace(/\[1m\]$/,""),cut=said.indexOf("/"),front=cut<0?null:makerInFront(said.slice(0,cut));
  if(cut>=0&&!front)return null;
  const own=said.slice(cut+1),of=front??maker;if(front&&maker&&front!==maker)return null;
  const found=byId.get(own)??byId.get(own.replace(/-(?:\d{8}|\d{4}-\d{2}-\d{2})$/,""));if(!found)return null;
  if(of)return found.has(of)?{provider:of,rows:found.get(of)}:null;
  return found.size===1?{provider:[...found.keys()][0],rows:[...found.values()][0]}:null;
}

/** The row of a model that counts at a moment: the one with the latest first day that has come by then, or null where none has. */
export function publicPrice(id,{maker=null,at=Date.now()}={}){
  const found=pricedModel(id,maker);if(!found)return null;
  const day=new Date(at).toISOString().slice(0,10);
  return found.rows.findLast(({from})=>from===null||from<=day)??null;
}
