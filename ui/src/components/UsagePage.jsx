import React,{useEffect,useMemo,useRef,useState} from "react";
import { CalendarDays, CircleAlert, Cpu, History, RefreshCw, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { api } from "../api.js";
import { agentName, failureText } from "../display-labels.js";
import { codexRateLimitEntries,formatRateReset,microsToCurrency,rateLimitReachedLabel,rateLimitRemainingPercent } from "../usage-account.js";
import { estimateUsageCost, usageTokens } from "../usage-pricing.js";
import { askConfirm } from "../ask-dialog.js";
import { ignorePressRest } from "./ThreadSidebar.jsx";

function formatTokens(value){const n=Number(value||0);if(n>=1_000_000)return (n/1_000_000).toFixed(n>=10_000_000?1:2)+"M";if(n>=1_000)return (n/1_000).toFixed(n>=100_000?0:1)+"K";return n.toLocaleString()}
function runtimeLabel(value){return value?agentName(value):"Unknown"}
function money(value){return Number.isFinite(value)?`$${value.toFixed(value<1?4:2)}`:"—"}
// A cost (estimateUsageCost's) as the page writes it: ≈ before one estimated at the prices saved in Settings, and "—" for none.
function costLabel(cost){return cost?(cost.estimated?"≈":"")+money(cost.amount):"—"}
// Whether a usage record is its turn's own, under the turn's id (recordUsage's), not one the relay adds for another model the turn used
// under that id and the model's name.
const turnsOwn=record=>record.id===[record.runtime,record.threadId,record.turnId].join(":");
function duration(value){const seconds=Number(value);if(!Number.isFinite(seconds)||seconds<0)return "—";if(seconds<60)return Math.round(seconds)+"s";const mins=Math.round(seconds/60);return mins<60?mins+"m":Math.floor(mins/60)+"h "+(mins%60)+"m"}
function withoutKey(object,key){return Object.fromEntries(Object.entries(object||{}).filter(([name])=>name!==key))}
// Meter tone from the remaining share: the bar turns warning at 25% left and critical at 10% left.
function meterTone(remaining){const value=Number(remaining);if(remaining==null||!Number.isFinite(value))return "";return value<=10?" critical":value<=25?" low":""}
// What each live Codex read loads, so a failed one is listed by what could not be loaded rather than by its request key.
const CODEX_READS={account:"Could not load the Codex account",rateLimits:"Could not load Codex rate limits",usage:"Could not load Codex usage",messages:"Could not load workspace messages"};
const SUBSCRIPTION_RUNTIMES=["claude","opencode","cursor","grok","muse"];
// Claude Code counts a turn's reasoning inside its output tokens and reports no figure of its own for it, so its rows hold 0: the
// Output tile does not read that as no reasoning.
const REASONING_IN_OUTPUT=new Set(["claude"]);
// A row's model as the harness's model picker names it: Claude Code's own model names (default, haiku, sonnet, opus, with [1m] for
// its 1M-token window) as its picker shows them ("Haiku"), any other as it is.
function modelName(record){
  const model=record.model||"Unknown model";
  return record.runtime==="claude"&&/^[a-z]+(\[1m\])?$/.test(model)?model[0].toUpperCase()+model.slice(1).replace("[1m]"," (1M context)"):model;
}
// The Output tile's reasoning line, and why it reads so: rows of a harness that reports no reasoning figure are not counted as none.
function reasoningLine(total,{unsplit,split}){
  const names=unsplit.join(" and ");
  if(!unsplit.length)return {text:`${formatTokens(total)} reasoning`};
  return {text:split?`${formatTokens(total)} reasoning, not counting ${names}`:"Reasoning not reported separately",title:`${names} ${unsplit.length>1?"count":"counts"} reasoning inside output tokens, with no figure of its own.`};
}

export default function UsagePage({settings={},rpc=null,rpcStatus="disconnected",activeThread=null,agentRuntime="codex"}){
  // Each read starts out loading, as it runs when the page opens: nothing claims a period or an account is empty before it answers.
  // `shownQuery` is the period and environments the latest usage read answered: null until one loads, and again once a read
  // fails, so a failed refresh leaves no empty-period claim or zero total beside its alert (rows it kept still show).
  const [days,setDays]=useState(30);const [data,setData]=useState({records:[],total:{},models:{},runtimes:{},daily:{}});const [loading,setLoading]=useState(true);const [error,setError]=useState("");
  const [shownQuery,setShownQuery]=useState(null);const usageRequest=useRef(0);
  const [clearing,setClearing]=useState(false);
  const [codex,setCodex]=useState(()=>({account:null,rateLimits:null,usage:null,messages:null,errors:{},loading:agentRuntime==="codex"&&Boolean(rpc)&&rpcStatus==="connected",notice:"",failure:"",unknownReset:null,answered:false}));
  const [runtimeUsage,setRuntimeUsage]=useState(()=>({data:null,loading:SUBSCRIPTION_RUNTIMES.includes(agentRuntime),error:""}));
  const [environmentData,setEnvironmentData]=useState({profiles:[],activeEnvironmentId:null,activeEnvironment:null});
  const [environmentError,setEnvironmentError]=useState("");
  const [selectedEnvironments,setSelectedEnvironments]=useState([]);
  const environmentOptions=useMemo(()=>[
    // Turns run on this computer (and those recorded before environments had ids) under the name the app gives it everywhere else.
    {id:"local",name:"Local machine",type:"local"},
    ...(environmentData.profiles||[]).map(profile=>({id:profile.id,name:profile.name||profile.id,type:profile.type||"remote"})),
  ],[environmentData]);
  const environmentNames=useMemo(()=>Object.fromEntries(environmentOptions.map(item=>[item.id,item.name])),[environmentOptions]);
  const activeEnvironmentKey=environmentData.activeEnvironmentId||"local";
  const activeEnvironmentName=environmentNames[activeEnvironmentKey]||environmentData.activeEnvironment?.name||"Local machine";
  const environmentFilterLabel=selectedEnvironments.length===0?"All environments":selectedEnvironments.length===1?(environmentNames[selectedEnvironments[0]]||selectedEnvironments[0]):`${selectedEnvironments.length} environments`;
  function toggleEnvironment(id){
    setSelectedEnvironments(current=>current.includes(id)?current.filter(item=>item!==id):[...current,id]);
  }
  // `keep`: a read the person did not ask for (Codex connected again, another thread, a harness switched back) keeps what the last Use
  // reset credit came to, its notice or its failure, until Refresh, Clear local history or another Use reset credit. A reset whose
  // harness dropped on the way fails while the card is hidden for Codex connecting again, and still says so once it is back.
  // unknownReset: a reset sent that no answer came for (the harness dropped, or did not answer in time) may have been used all the
  // same. The card says it cannot tell until a read of the limits shows whether that credit is still there: then it says the credit
  // could not be used, or that it was.
  async function refreshCodex({keep=false}={}){
    // `answered` is false until a read on the current connection completes: the card mounts as Codex connects, a render before
    // this read starts, and must not claim the route returned no limits then.
    if(agentRuntime!=="codex"||!rpc||rpcStatus!=="connected"){setCodex(current=>({...current,account:null,rateLimits:null,usage:null,messages:null,errors:{},loading:false,answered:false}));return}
    setCodex(current=>({...current,loading:true,errors:{},...(keep?null:{notice:"",failure:""})}));
    const requests=[
      ["account",()=>rpc.request("account/read",{refreshToken:false})],
      ["rateLimits",()=>rpc.request("account/rateLimits/read",{excludeResetCreditDetails:false})],
      ["usage",()=>rpc.request("account/usage/read",activeThread?.id?{threadId:activeThread.id}:{})],
      ["messages",()=>rpc.request("account/workspaceMessages/read",{})],
    ];
    const results=await Promise.all(requests.map(async([key,run])=>{try{return [key,await run(),null]}catch(err){return [key,null,err?.message||String(err)]}}));
    setCodex(current=>{
      const next={...current,errors:{},loading:false,notice:keep?current.notice:"",answered:true};
      for(const [key,value,failure] of results){
        if(failure)next.errors[key]=failure;
        else next[key]=value;
      }
      const tried=current.unknownReset,credits=next.errors.rateLimits?null:next.rateLimits?.rateLimitResetCredits;
      if(tried&&credits){
        const unused=tried.creditId?(credits.credits||[]).some(item=>item.id===tried.creditId&&item.status==="available"):tried.available>0&&Number(credits.availableCount)>=tried.available;
        next.unknownReset=null;
        if(unused)next.failure=failureText("Could not spend the reset credit",tried.error);else{next.failure="";next.notice="The reset credit is spent."}
      }
      return next;
    });
  }
  const usageQuery=days+"|"+selectedEnvironments.join("|");
  async function refreshLocal(){
    // Only the latest read lands, so an earlier period's answer never replaces the one asked for last or ends its wait.
    const request=++usageRequest.current,query=usageQuery;
    setLoading(true);setError("");
    try{
      const params=new URLSearchParams({days:String(days),limit:"5000"});
      for(const id of selectedEnvironments)params.append("environmentId",id);
      const next=await api("/api/usage?"+params.toString());
      if(request===usageRequest.current){setData(next);setShownQuery(query)}
    }catch(err){if(request===usageRequest.current){setError(failureText("Could not load usage",err));setShownQuery(null)}}
    finally{if(request===usageRequest.current)setLoading(false)}
  }
  async function refreshRuntimeUsage(){
    if(!SUBSCRIPTION_RUNTIMES.includes(agentRuntime)){setRuntimeUsage({data:null,loading:false,error:""});return}
    setRuntimeUsage(current=>({...current,loading:true,error:""}));
    try{setRuntimeUsage({data:await api("/api/agent-runtime-usage"),loading:false,error:""})}
    catch(err){setRuntimeUsage(current=>({...current,loading:false,error:failureText("Could not load subscription limits",err)}))}
  }
  async function refreshEnvironments(){
    setEnvironmentError("");
    try{
      const next=await api("/api/environments");
      setEnvironmentData(next);return next;
    }catch(err){
      setEnvironmentError(failureText("Could not refresh environments",err));
      return null;
    }
  }
  async function refresh(){await Promise.all([refreshLocal(),refreshCodex(),refreshRuntimeUsage(),refreshEnvironments()])}
  // Refresh only says it is off while the page reads or clears local history (aria-disabled), so the keyboard stays on it to press it
  // again: disabled, it dropped the keyboard on the page. A press meanwhile reads nothing, nor does the rest of the press (the second
  // click of a double click, Enter held), as History's Retry reads once.
  const reading=loading||codex.loading||runtimeUsage.loading;
  function pressRefresh(event){ignorePressRest(!event.detail);if(!reading&&!clearing)refresh()}
  useEffect(()=>{refreshLocal()},[days,selectedEnvironments.join("|")]);
  useEffect(()=>{refreshCodex({keep:true})},[rpc,rpcStatus,activeThread?.id,agentRuntime]);
  useEffect(()=>{
    if(agentRuntime!=="codex"||rpcStatus!=="connected"||!rpc?.subscribeNotifications)return;
    let disposed=false,accountTimer=null,rateTimer=null,usageTimer=null;
    const refreshAccount=()=>{if(accountTimer)clearTimeout(accountTimer);accountTimer=setTimeout(async()=>{
      accountTimer=null;try{const account=await rpc.request("account/read",{refreshToken:false});if(!disposed)setCodex(current=>({...current,account,errors:withoutKey(current.errors,"account")}))}catch(error){if(!disposed)setCodex(current=>({...current,errors:{...current.errors,account:error?.message||String(error)}}))}
    },100)};
    const refreshRateLimits=()=>{if(rateTimer)clearTimeout(rateTimer);rateTimer=setTimeout(async()=>{
      rateTimer=null;try{const rateLimits=await rpc.request("account/rateLimits/read",{excludeResetCreditDetails:false});if(!disposed)setCodex(current=>({...current,rateLimits,errors:withoutKey(current.errors,"rateLimits")}))}catch(error){if(!disposed)setCodex(current=>({...current,errors:{...current.errors,rateLimits:error?.message||String(error)}}))}
    },100)};
    const refreshUsage=()=>{if(usageTimer)clearTimeout(usageTimer);usageTimer=setTimeout(async()=>{
      usageTimer=null;try{const usage=await rpc.request("account/usage/read",activeThread?.id?{threadId:activeThread.id}:{});if(!disposed)setCodex(current=>({...current,usage,errors:withoutKey(current.errors,"usage")}))}catch(error){if(!disposed)setCodex(current=>({...current,errors:{...current.errors,usage:error?.message||String(error)}}))}
    },250)};
    const unsubscribe=rpc.subscribeNotifications(message=>{
      if(message.method==="account/updated")refreshAccount();
      else if(message.method==="account/rateLimits/updated")refreshRateLimits();
      else if(message.method==="modelProvider/authRecoveryCompleted"){
        const params=message.params||{};
        if(!activeThread?.id||params.threadId===activeThread.id)refreshAccount();
      }else if(message.method==="thread/tokenUsage/updated"||message.method==="turn/completed"){
        const params=message.params||{};
        if(!activeThread?.id||!params.threadId||params.threadId===activeThread.id)refreshUsage();
      }
    });
    return()=>{disposed=true;if(accountTimer)clearTimeout(accountTimer);if(rateTimer)clearTimeout(rateTimer);if(usageTimer)clearTimeout(usageTimer);unsubscribe?.()};
  },[rpc,rpcStatus,activeThread?.id,agentRuntime]);
  useEffect(()=>{refreshRuntimeUsage()},[agentRuntime]);
  useEffect(()=>{refreshEnvironments()},[]);
  // The environment filter is a <details> popover: Escape or a click anywhere outside it closes it, including the toolbar's
  // own Refresh, period and Clear controls, so the menu never stays open over the result of one of them.
  const filterRef=useRef(null);
  useEffect(()=>{
    const onPointer=event=>{const node=filterRef.current;if(!node?.open)return;if(node.contains(event.target))return;node.open=false};
    const onKey=event=>{const node=filterRef.current;if(event.key!=="Escape"||!node?.open)return;node.open=false;node.querySelector("summary")?.focus()};
    document.addEventListener("pointerdown",onPointer);document.addEventListener("keydown",onKey);
    return()=>{document.removeEventListener("pointerdown",onPointer);document.removeEventListener("keydown",onKey)};
  },[]);
  // Models are counted by model and harness, so a model two harnesses ran is a row for each. Input counts every input token, the
  // cached ones with it, whatever each harness's records hold (usageTokens).
  const computed=useMemo(()=>{
    let cost=0,known=0,estimated=0,split=0;const modelMap={},input={input:0,cacheRead:0,cacheWrite:0},unsplit=new Set();
    for(const record of data.records||[]){const item=estimateUsageCost(record,settings),tokens=usageTokens(record.usage,record.runtime);for(const key in input)input[key]+=tokens[key];if(item){cost+=item.amount;item.estimated?estimated++:known++}if(REASONING_IN_OUTPUT.has(record.runtime)&&!Number(record.usage?.reasoningOutputTokens))unsplit.add(runtimeLabel(record.runtime));else split++;const name=modelName(record),key=name+"\n"+record.runtime;const bucket=modelMap[key]||(modelMap[key]={name,tokens:0,turns:0,cost:0,costEntries:0,runtime:record.runtime});bucket.tokens+=Number(record.usage?.totalTokens||0);bucket.turns++;if(item){bucket.cost+=item.amount;bucket.costEntries++}}
    return {cost,known,estimated,input,reasoning:{unsplit:[...unsplit],split},models:Object.entries(modelMap).sort((a,b)=>b[1].tokens-a[1].tokens)};
  },[data,settings]);
  // Daily bars count the viewer's own calendar days, the clock the Recent turns times use. The server's daily map is keyed
  // by UTC date, which put a turn made just after local midnight (east of UTC) on the day before.
  const daily=useMemo(()=>{
    const days={};
    for(const record of data.records||[]){
      const at=new Date(record.at);if(Number.isNaN(at.getTime()))continue;
      const key=at.getFullYear()+"-"+String(at.getMonth()+1).padStart(2,"0")+"-"+String(at.getDate()).padStart(2,"0");
      (days[key]||(days[key]={tokens:0})).tokens+=Number(record.usage?.totalTokens||0);
    }
    return Object.entries(days).sort((a,b)=>a[0].localeCompare(b[0]));
  },[data.records]);
  const maxDaily=Math.max(1,...daily.map(([,value])=>Number(value.tokens||0)));
  async function clear(){
    if(!await askConfirm("Clear Trebell's locally recorded usage history? Provider account usage is not affected.",{confirm:"Clear history"}))return;
    setClearing(true);setError("");
    try{
      await api("/api/usage",{method:"DELETE"});
      // The history is gone once the delete succeeds, so its rows leave the page now: a reload that then fails shows its alert beside
      // no rows (and, as no answer is current, no empty-period claim) rather than beside the turns just deleted.
      setData({records:[],total:{},models:{},runtimes:{},daily:{}});setShownQuery(null);
      await refresh();
    }catch(err){setError(failureText("Could not clear local usage history",err))}
    finally{setClearing(false)}
  }
  async function resetCodexLimit(creditId=null){
    if(!rpc||!await askConfirm("Use one earned Codex reset credit now? This can reset an eligible rate-limit window.",{confirm:"Use reset credit",tone:"primary"}))return;
    const tried={creditId:creditId||null,available:Number(codex.rateLimits?.rateLimitResetCredits?.availableCount)||0};
    setCodex(current=>({...current,loading:true,notice:"",failure:"",unknownReset:null}));
    try{
      const result=await rpc.request("account/rateLimitResetCredit/consume",{idempotencyKey:crypto.randomUUID(),creditId:creditId||null});
      const labels={reset:"Rate-limit window reset.",nothingToReset:"No current window is eligible for a reset.",noCredit:"No reset credit is available.",alreadyRedeemed:"That reset was already completed."};
      await refreshCodex();
      setCodex(current=>({...current,notice:labels[result?.outcome]||String(result?.outcome||"Reset request completed.")}));
    }catch(err){
      // Codex refused it (its answer is the reason), or no answer came: then the credit may have been used all the same.
      if(err?.trebellRpcResponse)setCodex(current=>({...current,loading:false,failure:failureText("Could not spend the reset credit",err)}));
      else setCodex(current=>({...current,loading:false,failure:failureText("Could not tell whether the reset credit was used",err),unknownReset:{...tried,error:err}}));
    }
  }
  const codexLimits=codexRateLimitEntries(codex.rateLimits);
  const codexSummary=codex.usage?.summary||null;
  const threadUsage=codex.usage?.threadUsage||null;
  const resetCredits=codex.rateLimits?.rateLimitResetCredits||null;
  // A Codex whose model provider takes no OpenAI sign-in (Codex's account/read says requiresOpenaiAuth false: an API-key or local
  // provider) spends none of a stored ChatGPT sign-in's limits, so the card shows none of that account's as this Codex's. The plan is
  // the one the usage read names, as OpenAI has it now; the sign-in's keeps the plan from before a change until it is renewed, and
  // "unknown" names none.
  const ownProvider=codex.account?.requiresOpenaiAuth===false,plan=[codex.rateLimits?.rateLimits?.planType,codex.account?.account?.planType].find(type=>type&&type!=="unknown");
  const showLiveCodex=agentRuntime==="codex"&&rpcStatus==="connected"&&(selectedEnvironments.length===0||selectedEnvironments.includes(activeEnvironmentKey));
  const showLiveRuntime=SUBSCRIPTION_RUNTIMES.includes(agentRuntime)&&(selectedEnvironments.length===0||selectedEnvironments.includes(activeEnvironmentKey));
  // The page speaks for recorded usage it has rows for, or for an answer to the period and environments now selected with nothing
  // newer loading. Otherwise (loading, or a failed read) the totals read "—" and no card says the period is empty.
  const records=data.records||[];
  // A turn can have a record for each model it used (a Claude Code turn whose subagent ran on another model has two): Recent turns shows
  // each turn once, newest first, with its records together by their thread and turn, and the turns are counted so; a record that names
  // no turn is a turn of its own. The turn's own record (the model it used most) leads its models, the others in record order after it.
  const turns=new Map();
  for(const record of records){const key=record.turnId?JSON.stringify([record.threadId,record.turnId]):JSON.stringify(["record",record.id]);if(turns.has(key))turns.get(key).push(record);else turns.set(key,[record])}
  // A turn's row: when it last recorded, its models with each one's tokens and cost for the hover, and what they used and cost
  // together, estimated if any part is, and no cost only when none of its records has one.
  const recordedTurns=turns.size,turnRows=[...turns].slice(0,100).map(([key,list])=>{
    list.sort((a,b)=>turnsOwn(b)-turnsOwn(a));
    const costs=list.map(record=>estimateUsageCost(record,settings)),priced=costs.filter(Boolean);
    return {key,records:list,costs,at:new Date(Math.max(...list.map(record=>new Date(record.at)))),tokens:list.reduce((sum,record)=>sum+Number(record.usage?.totalTokens||0),0),
      cost:priced.length?{amount:priced.reduce((sum,cost)=>sum+cost.amount,0),estimated:priced.some(cost=>cost.estimated)}:null};
  });
  // Clear local history clears every turn Trebell holds, not only the shown period's and environments' (storedTurns counts them
  // all), so it is offered while any is held.
  const held=records.length||data.storedTurns;
  const usageCurrent=!loading&&shownQuery===usageQuery,usageKnown=records.length>0||usageCurrent,usagePending=loading?"Loading…":"Unavailable";
  const reasoning=reasoningLine(data.total?.reasoningOutputTokens,computed.reasoning);
  return <div className="usage-page">
    <div className="capabilities-toolbar"><div><h2>Usage</h2><p>Per-turn token and cost history across Trebell harnesses and environments, plus live account limits when the active harness exposes them. A cost marked ≈ is estimated at the prices saved in Settings, with one rate for every prompt length.</p></div><div className="usage-toolbar"><details className="usage-environment-filter" ref={filterRef}><summary>{environmentFilterLabel}</summary><div><button onClick={()=>setSelectedEnvironments([])} className={selectedEnvironments.length===0?"active":""}>All environments</button>{environmentOptions.map(item=><label key={item.id}><input type="checkbox" checked={selectedEnvironments.includes(item.id)} onChange={()=>toggleEnvironment(item.id)}/><span>{item.name}</span><em>{item.type}</em></label>)}</div></details><select aria-label="Period" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option></select><button className="usage-refresh" onClick={pressRefresh} aria-disabled={reading||clearing||undefined}><RefreshCw size={13}/>{reading?"Refreshing…":"Refresh"}</button><button className="usage-clear" onClick={clear} disabled={!held||clearing}><Trash2 size={13}/> {clearing?"Clearing…":"Clear local history"}</button></div></div>
    {error&&<div className="inline-error" role="alert">{error}</div>}
    {environmentError&&<div className="inline-error" role="alert">{environmentError}</div>}
    {showLiveCodex&&<section className="capability-card codex-account-usage" data-testid="codex-account-usage">
      <div className="capability-card-head"><span><Sparkles size={15}/><strong>Codex account & limits</strong></span><em>{activeEnvironmentName} · {ownProvider?"own model provider":plan||"live"}</em></div>
      {ownProvider?<p>This Codex's model provider takes no OpenAI sign-in, so ChatGPT plan limits do not apply to it.</p>:<>
      {codex.account?.account?.email&&<p className="codex-account-line">{codex.account.account.email}</p>}
      {codex.rateLimits?.ordinaryUsageAllowed===false&&<div className="usage-warning"><CircleAlert size={14}/><span>Ordinary included usage is currently blocked by the account backend.</span></div>}
      {codexLimits.length>0?<div className="codex-limit-grid">{codexLimits.map(({id,label,snapshot})=><div className="codex-limit-card" key={id}>
        <div><strong>{label}</strong>{snapshot.rateLimitReachedType&&<span className="limit-reached">{rateLimitReachedLabel(snapshot.rateLimitReachedType)}</span>}</div>
        {snapshot.primary&&<div className={"limit-window"+meterTone(rateLimitRemainingPercent(snapshot.primary))}><span>Primary</span><i><b style={{width:`${Math.max(2,rateLimitRemainingPercent(snapshot.primary)??0)}%`}}/></i><strong>{rateLimitRemainingPercent(snapshot.primary)}% left</strong><small>{formatRateReset(snapshot.primary.resetsAt)}</small></div>}
        {snapshot.secondary&&<div className={"limit-window"+meterTone(rateLimitRemainingPercent(snapshot.secondary))}><span>Secondary</span><i><b style={{width:`${Math.max(2,rateLimitRemainingPercent(snapshot.secondary)??0)}%`}}/></i><strong>{rateLimitRemainingPercent(snapshot.secondary)}% left</strong><small>{formatRateReset(snapshot.secondary.resetsAt)}</small></div>}
        {snapshot.credits&&<div className="limit-meta"><span>Credits</span><strong>{snapshot.credits.unlimited?"Unlimited":snapshot.credits.balance??(snapshot.credits.hasCredits?"Available":"None")}</strong></div>}
        {snapshot.individualLimit&&<div className="limit-meta"><span>Spend control</span><strong>{snapshot.individualLimit.used} / {snapshot.individualLimit.limit}</strong><small>{snapshot.individualLimit.remainingPercent}% left · {formatRateReset(snapshot.individualLimit.resetsAt)}</small></div>}
      </div>)}</div>:codex.loading||!codex.answered?<p aria-busy="true">Loading live Codex account limits…</p>:!codex.errors.rateLimits&&<p>This inference route did not return Codex account limits.</p>}
      {resetCredits?.availableCount>0&&<div className="reset-credit-row"><div><strong>{resetCredits.availableCount} reset credit{resetCredits.availableCount===1?"":"s"} available</strong><span>Earned reset credits can restore an eligible Codex rate-limit window.</span></div><button onClick={()=>resetCodexLimit(resetCredits.credits?.find(item=>item.status==="available")?.id||null)} disabled={codex.loading}><RotateCcw size={12}/> Use reset credit</button></div>}
      {codex.failure&&<div className="inline-error" role="alert">{codex.failure}</div>}
      {codexSummary&&<div className="codex-usage-kv">
        <div><span>Lifetime tokens</span><strong>{codexSummary.lifetimeTokens==null?"—":formatTokens(codexSummary.lifetimeTokens)}</strong></div>
        <div><span>Peak day</span><strong>{codexSummary.peakDailyTokens==null?"—":formatTokens(codexSummary.peakDailyTokens)}</strong></div>
        <div><span>Current streak</span><strong>{codexSummary.currentStreakDays==null?"—":codexSummary.currentStreakDays+"d"}</strong></div>
        <div><span>Longest turn</span><strong>{duration(codexSummary.longestRunningTurnSec)}</strong></div>
      </div>}
      {threadUsage&&<div className="thread-account-usage"><strong>Current thread estimate</strong><span>{formatTokens(threadUsage.groups?.reduce((sum,item)=>sum+Number(item.totalTokens||0),0)||0)} tokens · {money(microsToCurrency(threadUsage.estimatedUsageUsdMicros))} · {(Number(threadUsage.estimatedUsageCreditsMicros||0)/1_000_000).toFixed(3)} credits</span></div>}
      {codex.messages?.featureEnabled&&codex.messages.messages?.length>0&&<div className="workspace-messages"><strong>Workspace messages</strong>{codex.messages.messages.map(message=><div key={message.messageId}><span>{String(message.messageType||"notice").replaceAll("_"," ")}</span><p>{message.messageBody}</p></div>)}</div>}
      {codex.notice&&<p className="provider-note">{codex.notice}</p>}
      {Object.values(codex.errors).length>0&&<details className="capability-details"><summary>Unavailable Codex account data</summary><pre>{Object.entries(codex.errors).map(([key,value])=>failureText(CODEX_READS[key]||"Could not load "+key,value)).join("\n")}</pre></details>}
      </>}
    </section>}
    {showLiveRuntime&&<section className="capability-card codex-account-usage" data-testid="runtime-account-usage">
      <div className="capability-card-head"><span><Sparkles size={15}/><strong>{runtimeLabel(agentRuntime)} subscription limits</strong></span><em>{activeEnvironmentName}{runtimeUsage.data?.account?.email?" · "+runtimeUsage.data.account.email:""}{/* Windows a harness reported with a turn (Muse Code's) say when that was, not live, and nothing before a report. */}{runtimeUsage.data?.observedAt?" · observed "+new Date(runtimeUsage.data.observedAt).toLocaleString():["notObserved","apiKey"].includes(runtimeUsage.data?.unavailable?.reason)?"":" · live"}</em></div>
      {/* Windows already read stay beside a failed refresh; a claim that there are none, or none exposed, does not. */}
      {runtimeUsage.data?.windows?.length>0?<div className="codex-limit-grid">{runtimeUsage.data.windows.map(window=>{
        const used=Math.max(0,Math.min(100,Number(window.usedPercent)||0));const remaining=Math.max(0,100-used);
        return <div className="codex-limit-card" key={window.id}><div><strong>{window.label}</strong><span>{window.kind}</span></div><div className={"limit-window"+meterTone(remaining)}><span>Usage</span><i><b style={{width:`${Math.max(2,used)}%`}}/></i><strong>{used.toFixed(used%1?1:0)}% used</strong><small>{remaining.toFixed(remaining%1?1:0)}% left{window.resetsAt?` · resets ${new Date(window.resetsAt).toLocaleString()}`:""}</small></div></div>;
      })}</div>:runtimeUsage.loading?<p aria-busy="true">Loading live subscription limits…</p>:runtimeUsage.data&&!runtimeUsage.error&&<p>{runtimeUsage.data.unavailable?.message||(!runtimeUsage.data.unavailable&&!runtimeUsage.data.error?"Nothing is metered for this account in the current period yet.":"This runtime/account does not expose subscription limits to Trebell.")}</p>}
      {runtimeUsage.error&&<div className="usage-warning"><CircleAlert size={14}/><span>{runtimeUsage.error}</span></div>}
    </section>}
    <div className="usage-summary">
      <div><span>Total tokens</span><strong className={usageKnown?undefined:"usage-stat-muted"}>{usageKnown?formatTokens(data.total?.totalTokens):"—"}</strong><small>{usageKnown?`${recordedTurns} recorded turn${recordedTurns===1?"":"s"}`:usagePending}</small></div>
      <div><span>Input</span><strong className={usageKnown?undefined:"usage-stat-muted"}>{usageKnown?formatTokens(computed.input.input):"—"}</strong><small>{usageKnown?`${formatTokens(computed.input.cacheRead)} cache read · ${formatTokens(computed.input.cacheWrite)} cache write`:usagePending}</small></div>
      <div><span>Output</span><strong className={usageKnown?undefined:"usage-stat-muted"}>{usageKnown?formatTokens(data.total?.outputTokens):"—"}</strong><small title={usageKnown?reasoning.title:undefined}>{usageKnown?reasoning.text:usagePending}</small></div>
      <div><span>Cost</span><strong className={usageKnown&&(computed.known||computed.estimated||!records.length)?undefined:"usage-stat-muted"} title={!usageKnown||computed.known||computed.estimated||!records.length?undefined:"No recorded turn reported or estimated a cost"}>{!usageKnown?"—":computed.known||computed.estimated?money(computed.cost):records.length?"—":"$0.00"}</strong><small>{usageKnown?`${computed.known} provider · ${computed.estimated} estimated`:usagePending}</small></div>
    </div>
    <div className="usage-grid">
      <section className="capability-card"><div className="capability-card-head"><span><CalendarDays size={15} aria-hidden="true"/><strong>Daily tokens</strong></span><em>{days}d</em></div><div className="usage-bars">{daily.length?daily.map(([day,value])=><div key={day}><span>{new Date(day+"T00:00:00").toLocaleDateString(undefined,{month:"short",day:"numeric"})}</span><i><b style={{width:`${Math.max(2,Number(value.tokens||0)/maxDaily*100)}%`}}/></i><strong>{formatTokens(value.tokens)}</strong></div>):usageCurrent?<p>No recorded usage in this period.</p>:loading&&<p aria-busy="true">Loading daily usage…</p>}</div></section>
      <section className="capability-card"><div className="capability-card-head"><span><Cpu size={15} aria-hidden="true"/><strong>Models</strong></span>{usageKnown&&<em>{computed.models.length}</em>}</div><div className="usage-models">{computed.models.length?computed.models.map(([key,value])=><div key={key}><span><strong>{value.name}</strong><small>{runtimeLabel(value.runtime)} · {value.turns} turn{value.turns===1?"":"s"}</small></span><b>{formatTokens(value.tokens)}</b><em>{value.costEntries?money(value.cost):"—"}</em></div>):usageCurrent?<p>No model usage in this period.</p>:loading&&<p aria-busy="true">Loading model usage…</p>}</div></section>
    </div>
    <section className="capability-card usage-recent"><div className="capability-card-head"><span><History size={15} aria-hidden="true"/><strong>Recent turns</strong></span>{usageKnown&&<em>{turnRows.length}</em>}</div><div className="usage-table"><div className="usage-table-head"><span>When</span><span>Environment</span><span>Harness</span><span>Model</span><span>Tokens</span><span>Cost</span></div>{turnRows.map(turn=>{const [first]=turn.records,environmentKey=first.environmentId||"local";return <div key={turn.key}><span title={turn.at.toLocaleString()}>{turn.at.toLocaleString(undefined,{dateStyle:"short",timeStyle:"short"})}</span><span title={environmentNames[environmentKey]||environmentKey}>{environmentNames[environmentKey]||environmentKey}</span><span>{runtimeLabel(first.runtime)}</span><span title={turn.records.map((record,index)=>`${record.model||"Unknown model"}: ${formatTokens(record.usage?.totalTokens)} tokens · ${costLabel(turn.costs[index])}`).join("\n")}>{turn.records.map(record=>record.model?modelName(record):"Unknown").join(", ")}</span><span>{formatTokens(turn.tokens)}</span><span>{costLabel(turn.cost)}</span></div>})}{!records.length&&(loading||usageCurrent)&&<p className="usage-table-empty" aria-busy={loading||undefined}>{loading?"Loading recorded turns…":"No turns recorded in this period."}</p>}</div></section>
  </div>;
}
