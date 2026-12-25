import { expect } from "@playwright/test";
import { TrebellStateStore } from "../../src/trebell-state.mjs";
import { providerWorld } from "../../tests/fixtures/provider-stand-in.mjs";
import { hook } from "./helpers.js";

// What the specs of Usage share: a page whose server has the records a test gives it, and the parts of the window.
export const DAY=86_400_000,HOUR=3_600_000;
export const part=(page,id)=>page.locator(`[data-tb="usage.part"][data-tb-part="${id}"]`),modal=page=>hook(page,"modal.usage");
export const figure=(page,id)=>page.locator(`[data-tb="usage.figure"][data-tb-figure="${id}"]`),says=(page,what)=>page.locator(`[data-tb="usage.figureLine"][data-tb-says="${what}"]`);
export const model=(page,key)=>page.locator(`[data-tb="usage.model"][data-tb-model="${key}"]`),turn=(page,id)=>page.locator(`[data-tb="usage.turn"][data-tb-turn-id="${id}"]`),bars=page=>hook(page,"usage.bar"),chartName=(page,harness)=>page.locator(`[data-tb="usage.chartName"][data-tb-harness="${harness}"]`);
/** Picks a value of one of the two pickers, or of cost and tokens. */
export async function pick(page,what,value){
  const option=page.locator(`[data-tb="settings.option"][data-tb-value="${value}"]`);
  if(what!=="unit")await hook(page,`usage.${what}`).click();
  await (what==="unit"?hook(page,"usage.unit").locator(`[data-tb-value="${value}"]`):option).click();
}
export const used=(inputTokens,outputTokens=0,cachedInputTokens=0,cacheWriteInputTokens=0,reasoningOutputTokens=0)=>({totalTokens:inputTokens+outputTokens,inputTokens,cachedInputTokens,cacheWriteInputTokens,outputTokens,reasoningOutputTokens});
export const usd=amount=>({amount,currency:"USD"});
/** A record of each harness by its name, with what a test says of it. */
export const RAN={
  native:{runtime:"native",provider:"openai",model:"gpt-6-luna",threadId:"n"},codex:{runtime:"codex",provider:"codex-default",model:"gpt-6-luna",threadId:"x"},claude:{runtime:"claude",provider:"claude-default",model:"claude-opus-5-5",threadId:"c",billed:"plan"},
  cursor:{runtime:"cursor",provider:"cursor-default",model:"composer-2",threadId:"u",split:false},glm:{runtime:"native",provider:"hcnsec",model:"glm-5.3",threadId:"n"},opencode:{runtime:"opencode",provider:"opencode-default",model:"opencode/grok-code",threadId:"o"},
};
/** records: what the server has of turns before the page opens. prices: what the person set for a model, [harness, provider, id, price]. prepare: more to do with the records. */
export async function usageApp(page,run,{records=[],prices=[],prepare=()=>{},...options}={}){
  const closes=[],reads=[];
  try{
    const w=await providerWorld(close=>closes.push(close),{secrets:{openai:"openai-good"},...options}),store=new TrebellStateStore({...process.env,TREBELL_HOME:w.home});
    try{records.forEach((record,at)=>store.recordUsage({turnId:`t${at}`,...record}));prepare(store)}finally{store.close()}
    for(const [harness,provider,id,price] of prices)expect((await w.ask("/api/own-models",{action:"set",of:{harness,provider,id},fields:{price}})).status).toBe(200);
    page.on("request",request=>{const {pathname}=new URL(request.url());if(pathname.startsWith("/api/"))reads.push(`${request.method()} ${pathname}`)});
    const start=async()=>{await page.goto(w.url+"/next/");await expect(hook(page,"composer.input")).toBeVisible();await expect(hook(page,"layout.shell")).toHaveAttribute("data-tb-connection","ready")};
    /** Opens Usage by the sidebar, and waits until all of it was read. */
    const open=async()=>{await hook(page,"sidebar.usage").click();await expect(modal(page)).toHaveAttribute("data-tb-state","open");for(const id of ["used","turns"])await expect(part(page,id)).toHaveAttribute("data-tb-state","read")};
    // window: another window of the new UI, by its socket alone.
    await run({...w,window:w.open,start,open,reads,of:path=>reads.filter(read=>read===path).length});
  }finally{for(const close of closes.reverse())await close()}
}
/** Many turns of every harness over so many days, always the same ones. */
export function manyTurns(days=40,now=Date.now()){
  let seed=7;const chance=()=>(seed=(seed*16807)%2147483647)/2147483647,all=[];
  const KIND=[["native",1.6],["codex",2.4],["claude",2.6],["cursor",.5],["glm",.35],["opencode",.4]];
  for(let day=0;day<days;day++)for(const [name,often] of KIND)for(let more=0;more<Math.floor(chance()*often*2*(([0,6].includes(new Date(now-day*DAY).getDay()))?.35:1)+.3);more++){
    const fresh=Math.round(4000+chance()*60_000),stored=Math.round(fresh*(3+chance()*9)),output=Math.round(900+chance()*9000),at=now-day*DAY-Math.round(chance()*11*HOUR);
    all.push({...RAN[name],threadId:`${RAN[name].threadId}${Math.floor(chance()*9)}`,at,usage:name==="cursor"?used(fresh):name==="claude"?used(Math.round(fresh/9),output,stored,fresh):used(fresh+stored,output,stored,0,name==="codex"?Math.round(output/2):0),...(name==="claude"?{cost:usd(.12+chance()*1.9)}:name==="opencode"?{cost:usd(chance()*.2)}:{}),...(name==="codex"?{billed:"plan"}:{})});
  }
  return all;
}
