// Codex's turns in the timeline wire (docs/ui-spec/15-wire.md WIRE-CODEX-01): what its app-server says goes in, the frames every harness's
// turns come in come out, each checked against the wire contract.
import test from "node:test";
import assert from "node:assert/strict";
import { codexItems, codexThreadStatus, codexTurn, codexTurnNotes, createCodexTimeline } from "../src/codex-timeline.mjs";
import { CODEX_GOAL_LEAD_IN } from "../src/codex-goal-start.mjs";
import { LIVE_TOOL_OUTPUT_LIMIT } from "../src/native-command-output.mjs";
import { frameIssues, timelineTurn } from "../src/ui-protocol/index.mjs";

const T0=1_766_550_000_000;
function followed(options={}){
  let at=T0;const timeline=createCodexTimeline({threadId:"th",now:()=>at,env:{},...options}),sent=[];
  const keep=frames=>{for(const frame of frames){assert.deepEqual(frameIssues(frame,{from:"server"}),[],JSON.stringify(frame));sent.push(frame)}return frames};
  const say=(method,params={},ms=10)=>{at+=ms;return keep(timeline.take({method,params:{threadId:"th",turnId:"u1",...params}}))};
  return {timeline,sent,say,keep,at:()=>at,
    begin:(turn={})=>say("turn/started",{turnId:undefined,turn:{id:"u1",status:"inProgress",items:[],startedAt:Math.floor(T0/1000),...turn}}),
    end:(turn={})=>say("turn/completed",{turnId:undefined,turn:{id:"u1",status:"completed",items:[],durationMs:900,...turn}}),
    started:(item,more={})=>say("item/started",{item,startedAtMs:at,...more}),completed:(item,more={})=>say("item/completed",{item,completedAtMs:at,...more})};
}
const completed0=say=>say("item/completed",{item:{type:"userMessage",id:"m1",content:[{type:"text",text:"Go"}]},completedAtMs:T0});
const brief=frames=>frames.map(({method,params})=>[method.split("/").slice(1).join("/"),params.item?.id??params.itemId??params.turn?.id??params.phase?.kind??null,params.delta??params.item?.phase??params.item?.status??null]);
const notices=frames=>frames.filter(({params})=>params.item?.type==="notice").map(({params})=>[params.item.title,params.item.tone]);
// What a window that applies every frame holds of each item's text.
function shown(frames){
  const items=new Map();
  for(const {method,params} of frames){
    if(params.item)items.set(params.item.id,structuredClone(params.item));
    const item=items.get(params.itemId);if(!item||!method.endsWith("elta"))continue;
    const field=method.includes("reasoning")?"content":method.includes("commandExecution")?"aggregatedOutput":"text";
    if(field==="content"){while(item.content.length<=params.contentIndex)item.content.push("");assert.equal(params.offset,item.content[params.contentIndex].length,"the offset is where the part ends");item.content[params.contentIndex]+=params.delta}
    else{assert.equal(params.offset,item[field].length,"the offset is where the text ends");item[field]+=params.delta}
  }
  return items;
}

test("WIRE-CODEX-01: a turn streams in order: the person's message, a thought, text on its way, a command with its output, an edit and the answer, and its end holds every item",()=>{
  const {timeline,sent,say,begin,end,started,completed}=followed();
  timeline.expect({model:"gpt-6",permissionProfile:"edits"});
  assert.deepEqual(brief(begin()),[["started","u1",null],["turn/phase","working",null]]);
  const ask={type:"userMessage",id:"m1",clientId:"client-1",content:[{type:"text",text:"Fix the parser",text_elements:[]}]};started(ask);completed(ask);
  started({type:"reasoning",id:"r1",summary:[],content:[]});
  say("item/reasoning/summaryPartAdded",{itemId:"r1",summaryIndex:0});say("item/reasoning/summaryTextDelta",{itemId:"r1",summaryIndex:0,delta:"**Look"});say("item/reasoning/summaryTextDelta",{itemId:"r1",summaryIndex:0,delta:" first**"});
  say("item/reasoning/summaryPartAdded",{itemId:"r1",summaryIndex:1});say("item/reasoning/summaryTextDelta",{itemId:"r1",summaryIndex:1,delta:"Then fix"});
  completed({type:"reasoning",id:"r1",summary:["**Look first**","Then fix"],content:[]});
  started({type:"agentMessage",id:"a1",text:"",phase:"commentary"});say("item/agentMessage/delta",{itemId:"a1",delta:"I read "});say("item/agentMessage/delta",{itemId:"a1",delta:"it first."});completed({type:"agentMessage",id:"a1",text:"I read it first.",phase:"commentary"});
  const command={type:"commandExecution",id:"c1",command:"npm test",cwd:"H:/work",commandActions:[],status:"inProgress",aggregatedOutput:null,exitCode:null};
  started(command);say("item/commandExecution/outputDelta",{itemId:"c1",delta:"1 failed\n"});say("item/commandExecution/outputDelta",{itemId:"c1",delta:"14 passed\n"});
  completed({...command,status:"completed",aggregatedOutput:"1 failed\n14 passed\n",exitCode:0,durationMs:40});
  const edit={type:"fileChange",id:"f1",status:"inProgress",changes:[{path:"a.js",kind:{type:"update",move_path:"b.js"},diff:"@@ -1 +1 @@\n-a\n+b"}]};
  started(edit);say("item/fileChange/patchUpdated",{itemId:"f1",changes:[...edit.changes,{path:"c.js",kind:{type:"add"},diff:"new\n"}]});completed({...edit,status:"completed"});
  started({type:"agentMessage",id:"a2",text:"",phase:"final_answer"});say("item/agentMessage/delta",{itemId:"a2",delta:"Fixed."});completed({type:"agentMessage",id:"a2",text:"Fixed.",phase:"final_answer"});
  const [last]=end();assert.equal(last.method,"turn/completed");
  const turn=last.params.turn;assert.deepEqual([turn.status,turn.durationMs,turn.model,turn.permissionProfile,turn.error],["completed",900,"gpt-6","edits",null]);
  assert.deepEqual(turn.items.map(item=>[item.type,item.id,item.phase??item.status??null]),[["userMessage","m1",null],["reasoning","r1",null],["textSegment","a1","commentary"],["commandExecution","c1","completed"],["fileChange","f1","completed"],["textSegment","a2","final"]]);
  assert.deepEqual(turn.items[0],{type:"userMessage",id:"m1",clientId:"client-1",content:[{type:"text",text:"Fix the parser"}]});
  assert.equal(turn.items[4].changes[0].movePath,"b.js");
  // A window that took every frame holds the same.
  const held=shown(sent);for(const item of turn.items)assert.deepEqual(held.get(item.id),item);
  assert.deepEqual(sent.filter(frame=>frame.method==="item/tool/progress").map(frame=>frame.params.item.changes.length),[2]);
  assert.equal(timeline.running(),null);assert.deepEqual(timeline.lastTurn(),{id:"u1",status:"completed"});
});

test("WIRE-CODEX-01: a turn a message starts begins for the windows with that message in it, and what Codex said before it stands under it; without the message, the start goes ahead of whatever comes",()=>{
  const {timeline,say,begin}=followed(),message={type:"userMessage",id:"m1",clientId:"c-1",content:[{type:"text",text:"Go"}]};
  const failed=name=>say("mcpServer/startupStatus/updated",{turnId:undefined,name,status:"failed",trebellThreadNotice:`${name} did not start.`});
  timeline.expect({model:"gpt-6-astra",permissionProfile:"edits",message:true});assert.deepEqual(failed("linear"),[]);
  assert.deepEqual(begin(),[],"it waits for its message");assert.equal(timeline.running(),"u1");assert.deepEqual(failed("github"),[]);
  const [first,second,...said]=say("item/started",{item:message,startedAtMs:T0});
  assert.deepEqual([first.method,first.params.turn.items.map(item=>[item.id,item.clientId]),first.params.turn.permissionProfile,second.params.phase.kind],["turn/started",[["m1","c-1"]],"edits","working"]);
  assert.deepEqual(said.map(frame=>frame.params.item.title),["linear did not start.","github did not start."]);
  assert.deepEqual(brief(say("item/completed",{item:message,completedAtMs:T0})),[["completed","m1",null]]);
  assert.deepEqual(timeline.live().items.map(item=>item.id),["m1","mcp-start-linear","mcp-start-github"]);
  // An older Codex that tells of no message: the turn shows from the first thing it does, its end or a Stop.
  for(const [next,method] of [[({started})=>started({type:"reasoning",id:"r1",summary:[],content:[]}),"item/started"],[({end})=>end(),"turn/completed"],[({timeline,keep})=>keep(timeline.stop("stopping")),"trebell/turn/phase"]]){
    const other=followed();other.timeline.expect({message:true});assert.deepEqual(other.begin(),[]);
    const frames=next(other);assert.deepEqual([frames[0].method,frames.at(-1).method],["turn/started",method]);
  }
  // One that no message of a window started waits for nothing.
  const own=followed();assert.equal(own.begin()[0].method,"turn/started");
});

test("WIRE-CODEX-02, CONV-LIVE-02: a step whose card waits says so until it is answered, by its own id or as the open call of the app that asks, and none begins before its turn",()=>{
  const {timeline,keep,begin,started,completed,end}=followed(),waits=(step,on)=>keep(timeline.awaits(step,on)).map(frame=>[frame.method,frame.params.item.id,frame.params.item.awaitingApproval,frame.params.item.status]);begin();
  const [first]=started({type:"commandExecution",id:"c1",command:"npm publish",status:"inProgress"},{startedAtMs:T0-40});assert.equal(first.params.startedAtMs,timeline.live().startedAtMs);
  assert.deepEqual(waits({itemId:"c1"},true),[["item/tool/progress","c1",true,"inProgress"]]);assert.deepEqual(waits({itemId:"c1"},true),[],"once");assert.equal(timeline.live().items[0].awaitingApproval,true);
  assert.deepEqual(waits({itemId:"c1"},false),[["item/tool/progress","c1",false,"inProgress"]]);
  started({type:"mcpToolCall",id:"m1",server:"codex_apps",tool:"create_issue",status:"inProgress",arguments:{},result:null,error:null});
  assert.deepEqual(waits({itemId:"elsewhere",server:"codex_apps"},true),[["item/tool/progress","m1",true,"inProgress"]]);assert.deepEqual(waits({server:"linear"},true),[],"another app has no call open");
  completed({type:"commandExecution",id:"c1",command:"npm publish",status:"completed",aggregatedOutput:"",exitCode:0});assert.deepEqual(waits({itemId:"c1"},true),[],"it ended");
  assert.ok(end({status:"interrupted"}).at(-1).params.turn.items.every(item=>!item.awaitingApproval));assert.deepEqual(waits({itemId:"m1"},true),[],"so did its turn");
});

test("WIRE-CODEX-01: a message Codex gives no phase shows whole as it comes, and is what follows it says: a step on the way, or the answer",()=>{
  const {timeline,sent,say,begin,end,started,completed}=followed();begin();
  started({type:"agentMessage",id:"a1",text:""});say("item/agentMessage/delta",{itemId:"a1",delta:"Let me "});
  assert.deepEqual(brief(completed({type:"agentMessage",id:"a1",text:"Let me look."})),[["agentMessage/delta","a1","look."]],"its last words show, still open");
  assert.equal(timeline.live().items[0].phase,null);
  assert.deepEqual(brief(started({type:"webSearch",id:"w1",query:""})).map(([method,id])=>[method,id]),[["completed","a1"],["started","w1"]]);
  completed({type:"webSearch",id:"w1",query:"",action:{type:"search",queries:["css grid"]}});
  completed({type:"agentMessage",id:"a2",text:"Done."});
  assert.deepEqual(end().at(-1).params.turn.items.map(item=>[item.id,item.phase??item.status,item.query??item.text]),[["a1","commentary","Let me look."],["w1","completed","css grid"],["a2","final","Done."]]);
  const held=shown(sent);assert.deepEqual([held.get("a1").phase,held.get("a2").phase,held.get("a2").text],["commentary","final","Done."]);
});

test("CONV-STEP-01, WIRE-CODEX-01, WIRE-SHAPE-02: a page Codex opened in a web search goes by its address, and a connected service's answer comes as its text",()=>{
  const read=item=>codexItems([item])[0],url="https://docs.example.com/guide/";
  assert.deepEqual(read({type:"webSearch",id:"w",query:"",action:{type:"openPage",url}}).does,{act:"page",what:"docs.example.com/guide",url});
  assert.deepEqual(read({type:"webSearch",id:"w",query:"",action:{type:"find_in_page",url,pattern:"offset"}}).does,{act:"look",text:"offset",folder:"docs.example.com/guide",url});
  assert.deepEqual(read({type:"webSearch",id:"w",query:"",action:{type:"search",query:"slugs",sources:[{type:"url",url}]}}),{type:"webSearch",id:"w",query:"slugs",status:"completed",results:[{title:"docs.example.com/guide",url}]});
  const call={type:"mcpToolCall",id:"m",server:"github",tool:"create_issue",arguments:{title:"Offsets"},status:"completed"};
  assert.deepEqual(read({...call,result:{content:[{type:"text",text:"Created #12"}],structuredContent:null},error:null}),{...call,error:null,answer:"Created #12"});
  assert.deepEqual(read({...call,status:"failed",result:null,error:{message:"Not found"}}),{...call,status:"failed",error:{message:"Not found"},answer:"Not found"});
});

test("WIRE-CODEX-01: thoughts keep their parts apart, Codex's summaries and the model's own words, and the end puts none in another's place",()=>{
  const {sent,say,begin,started,completed}=followed();begin();started({type:"reasoning",id:"r1",summary:[],content:[]});
  say("item/reasoning/textDelta",{itemId:"r1",contentIndex:0,delta:"raw"});say("item/reasoning/summaryTextDelta",{itemId:"r1",summaryIndex:0,delta:"sum"});say("item/reasoning/textDelta",{itemId:"r1",contentIndex:0,delta:" words"});
  assert.deepEqual(shown(sent).get("r1").content,["raw words","sum"]);
  const [done]=completed({type:"reasoning",id:"r1",summary:["summed up"],content:["raw words","more"]});
  assert.deepEqual(done.params.item.content,["raw words","summed up","more"]);
  assert.deepEqual(codexItems([{type:"reasoning",id:"r1",summary:["summed up"],content:["raw words"]}])[0].content,["summed up","raw words"],"a stored thought reads its summary first");
});

test("WIRE-CODEX-01: joined in the middle of its turn, the timeline goes on from what a page gave, and one it never saw start begins where it was joined until its end gives it whole",()=>{
  const {timeline,sent,say,keep,completed}=followed();
  timeline.join({id:"u1",status:"inProgress",startedAt:Math.floor(T0/1000)-60,items:[{type:"userMessage",id:"m1",content:[{type:"text",text:"Go"}]},{type:"commandExecution",id:"c1",command:"npm test",commandActions:[],cwd:"H:/work",status:"inProgress",aggregatedOutput:"ok 1\n",exitCode:null}]},{model:"gpt-6"});
  const live=timeline.live();assert.deepEqual(timelineTurn.safeParse(live).error?.issues??[],[]);
  assert.deepEqual([live.id,live.phase.kind,live.startedAtMs,live.items.map(item=>item.id)],["u1","working",T0-60_000,["m1","c1"]]);
  sent.push(...live.items.map(item=>({method:"item/started",params:{item}})));
  say("item/commandExecution/outputDelta",{itemId:"c1",delta:"ok 2\n"});
  say("item/agentMessage/delta",{itemId:"a1",delta:"half a sentence"});
  assert.equal(shown(sent).get("a1").text,"… half a sentence");assert.equal(shown(sent).get("c1").aggregatedOutput,"ok 1\nok 2\n");
  completed({type:"agentMessage",id:"a1",text:"The first half and half a sentence",phase:null});
  assert.equal(shown(sent).get("a1").text,"The first half and half a sentence");
  // Its end gives the steps from before it was joined too.
  assert.equal(timeline.whole(),false);
  timeline.fill([{type:"userMessage",id:"m1",content:[{type:"text",text:"Go"}]},{type:"reasoning",id:"r0",summary:["Early"],content:[]},{type:"commandExecution",id:"c1",command:"npm test",commandActions:[],cwd:"H:/work",status:"completed",aggregatedOutput:"ok 1\nok 2\n",exitCode:0},{type:"agentMessage",id:"a1",text:"The first half and half a sentence"}]);
  const [end]=keep(timeline.take({method:"turn/completed",params:{threadId:"th",turn:{id:"u1",status:"completed",items:[]}}}));
  assert.deepEqual(end.params.turn.items.map(item=>[item.id,item.phase??item.status??null]),[["m1",null],["r0",null],["c1","completed"],["a1","final"]]);
});

test("WIRE-CODEX-01, LEDGER-CONV-104: a retry reads retrying with its count, then recovered once Codex goes on, or stopped once the turn ends; a failure says why at the turn's end, a usage limit with where to look",()=>{
  const {timeline,say,begin,end,started}=followed();begin();completed0(say);
  const retry=(message,details=null)=>say("error",{willRetry:true,error:{message,codexErrorInfo:null,additionalDetails:details}}).map(frame=>frame.params.retry);
  const [first]=retry("Reconnecting... 1/5");assert.deepEqual([first.message,first.state,first.afterItemId,first.retryAtMs],["Reconnecting... 1/5","running","m1",null]);
  const [second]=retry("Reconnecting... 2/5","The stream was cut off.");assert.deepEqual([second.id,second.message,second.startedAtMs,second.updatedAtMs>first.updatedAtMs],[first.id,"The stream was cut off. Codex tries again, 2 of 5.",first.startedAtMs,true]);
  assert.deepEqual(started({type:"agentMessage",id:"a1",text:"",phase:"final_answer"}).map(frame=>frame.params.retry?.state??frame.params.item.id),["recovered","a1"]);
  retry("Reconnecting... 1/5");assert.deepEqual(timeline.live().retries.map(entry=>[entry.state,entry.afterItemId]),[["recovered","m1"],["running","a1"]]);
  assert.deepEqual(say("error",{willRetry:false,error:{message:"usage limit",codexErrorInfo:"usageLimitExceeded"}}),[]);
  const {turn}=end({status:"failed",error:null}).at(-1).params;
  assert.deepEqual([turn.status,turn.error,turn.retries.map(entry=>entry.state)],["failed",{message:"Usage limit. See Usage for your Codex limits.",usageLimit:true},["recovered","stopped"]]);
});

test("WIRE-CODEX-01, LEDGER-CONV-96, LEDGER-CONV-103: a turn Codex starts by itself is one of its own: the one before keeps its failure and its steps, and what Codex said between the two stands in the new one",()=>{
  const {timeline,say,begin,end,completed}=followed();begin();completed0(say);completed({type:"commandExecution",id:"c1",command:"npm test",status:"failed",aggregatedOutput:"1 failed",exitCode:1});
  const failed=end({status:"failed",error:{message:"The model went away",codexErrorInfo:null}}).at(-1).params.turn;
  assert.deepEqual(say("warning",{message:"Codex goes on with the goal."}),[],"no turn runs to hold it");
  begin({id:"u2"});const live=timeline.live();
  assert.deepEqual([live.id,live.status,live.error,live.items.map(item=>[item.type,item.title])],["u2","inProgress",null,[["notice","Codex goes on with the goal."]]]);
  assert.deepEqual([failed.id,failed.status,failed.error.message,failed.items.map(item=>item.id)],["u1","failed","The model went away",["m1","c1"]]);
  // A late word on the turn that ended changes neither.
  assert.deepEqual(say("item/commandExecution/outputDelta",{turnId:"u1",itemId:"c1",delta:"more"}),[]);assert.equal(timeline.live().items.length,1);
});

test("WIRE-CODEX-01, LEDGER-CONV-102: each compaction Codex makes in a turn is a step of its own where it happened, for however long it takes, and holds nothing that came meanwhile",()=>{
  const {timeline,say,begin,end,started,completed}=followed();begin();completed0(say);
  started({type:"contextCompaction",id:"k1"});say("item/completed",{item:{type:"agentMessage",id:"a1",text:"Still here.",phase:"commentary"},completedAtMs:T0},60_000);
  assert.deepEqual(timeline.live().items.map(item=>[item.id,item.status??null]),[["m1",null],["k1","inProgress"],["a1",null]]);
  completed({type:"contextCompaction",id:"k1"});started({type:"contextCompaction",id:"k2"});completed({type:"contextCompaction",id:"k2"});
  const {turn}=end().at(-1).params;assert.deepEqual(turn.items.map(item=>[item.type,item.status??null]),[["userMessage",null],["contextCompaction","completed"],["textSegment",null],["contextCompaction","completed"]]);
});

test("WIRE-CODEX-01: a Stop ends the turn stopped, what still ran reads stopped, half an answer stays in view, and words on an ended turn change nothing",()=>{
  const {timeline,keep,say,begin,end,started,completed}=followed();begin();
  started({type:"commandExecution",id:"c1",command:"sleep 60",commandActions:[],cwd:"H:/work",status:"inProgress"});started({type:"sleep",id:"s1",durationMs:30_000});
  started({type:"agentMessage",id:"a1",text:"",phase:null});say("item/agentMessage/delta",{itemId:"a1",delta:"So far"});
  assert.deepEqual(brief(keep(timeline.stop("stopping"))),[["turn/phase","stopping",null]]);
  const {turn}=end({status:"interrupted"}).at(-1).params;
  assert.deepEqual([turn.status,turn.error,turn.items.map(item=>[item.id,item.phase??item.status])],["cancelled",null,[["c1","stopped"],["s1","stopped"],["a1","final"]]]);
  assert.deepEqual([say("item/agentMessage/delta",{itemId:"a1",delta:"late"}),completed({type:"agentMessage",id:"a1",text:"late"}),end(),timeline.stop("stopping"),timeline.cutOff("gone")],[[],[],[],[],[]]);
  begin({id:"u2"});const cut=keep(timeline.cutOff("Codex stopped.")).at(-1).params.turn;assert.deepEqual([cut.id,cut.status,cut.error],["u2","failed",{message:"Codex stopped."}]);
});

test("WIRE-CODEX-01, WIRE-PLAN-01: Codex's plan is its turn's, in the place where it came, and its Plan mode's text streams as its own item",()=>{
  const {timeline,say,begin,end,started,completed}=followed();begin();completed({type:"userMessage",id:"m1",content:[{type:"text",text:"Go"}]});
  assert.deepEqual(say("turn/plan/updated",{explanation:null,plan:[]}),[]);
  const [first]=say("turn/plan/updated",{plan:[{step:"Read",status:"completed"},{step:"Fix",status:"inProgress"},{step:"Test",status:"pending"}]});
  assert.deepEqual([first.method,first.params.plan.steps,first.params.plan.afterItemId],["trebell/turn/plan",[{text:"Read",status:"completed"},{text:"Fix",status:"inProgress"},{text:"Test",status:"pending"}],"m1"]);
  started({type:"plan",id:"p1",text:""});assert.deepEqual(brief(say("item/plan/delta",{itemId:"p1",delta:"1. Read"})),[["agentMessage/delta","p1","1. Read"]]);completed({type:"plan",id:"p1",text:"1. Read\n2. Fix"});
  assert.equal(timeline.live().plan.steps.length,3);const {turn}=end().at(-1).params;
  assert.equal(turn.plan.afterItemId,"m1");assert.deepEqual(turn.items.at(-1),{type:"plan",id:"p1",text:"1. Read\n2. Fix"});
});

test("WIRE-CODEX-01: what the person should know is a notice in the turn: a model Codex replaced, a safety check, a warning, and an MCP server that failed before the turn began; moderation data never shows",()=>{
  const {timeline,say,begin,end}=followed();
  assert.deepEqual(say("mcpServer/startupStatus/updated",{turnId:undefined,name:"docs",status:"failed",trebellThreadNotice:"The MCP server docs did not start."}),[]);
  assert.deepEqual(begin().at(-1).params.item,{type:"notice",id:"mcp-start-docs",title:"The MCP server docs did not start.",tone:"warning"});
  const [moved,told]=say("model/rerouted",{fromModel:"gpt-6",toModel:"gpt-5.6",reason:"highRiskCyberActivity"});
  assert.deepEqual([moved.method,moved.params.phase.kind,moved.params.model,moved.params.modelLabel],["trebell/turn/phase","working","gpt-5.6",null],"the running turn's line names it at once");
  assert.equal(told.params.item.title,"Codex moved this turn from gpt-6 to gpt-5.6 (high risk cyber activity).");
  const buffering=showBufferingUi=>say("model/safetyBuffering/updated",{model:"gpt-6",showBufferingUi,reasons:[],useCases:[],fasterModel:"gpt-5.6"})[0].params.item;
  assert.match(buffering(true).title,/for safety .* gpt-5\.6 would answer sooner/);assert.equal(buffering(false).id,buffering(true).id,"one row, whatever its state");
  assert.match(say("model/verification",{verifications:["trustedAccessForCyber"]})[0].params.item.title,/trusted access for cyber/);
  assert.deepEqual(say("turn/moderationMetadata",{metadata:{hidden:1}}),[]);say("warning",{turnId:undefined,message:"Low on disk."});
  assert.equal(timeline.live().model,"gpt-5.6");assert.equal(end().at(-1).params.turn.items.filter(item=>item.type==="notice").length,5);
});

test("WIRE-CODEX-01: a call that did not name its namespace, a tool's bare output, a wait, a hook's words, a picture and an unknown kind all read as items of the wire",()=>{
  const items=codexItems([{type:"dynamicToolCall",id:"d1",namespace:null,tool:"look",arguments:{},status:"completed",contentItems:null,success:true},{type:"functionCallOutput",id:"d2",namespace:null,name:"legacy",output:"plain"},{type:"functionCallOutput",id:"d3",name:"legacy",output:[{type:"input_text",text:"parts"}]},
    {type:"sleep",id:"s1",durationMs:30_000},{type:"hookPrompt",id:"h1",fragments:[{hookRunId:"x",text:"Mind the tests."}]},{type:"imageGeneration",id:"g1",result:"AAAA",status:"completed",savedPath:"H:/pictures/one.png",revisedPrompt:"a fox"},{type:"imageView",id:"v1",path:"H:/a.png"},{type:"brandNew",id:"n1",words:"later"}]);
  assert.deepEqual(items.map(item=>[item.type,item.namespace,item.tool]).slice(0,4),[["dynamicToolCall","","look"],["dynamicToolCall","","legacy"],["dynamicToolCall","","legacy"],["dynamicToolCall","","Wait 30 s"]]);
  assert.deepEqual([items[1].answer,items[2].answer],["plain","parts"]);
  assert.deepEqual([items[4],items[5].path,"result" in items[5],items[7]],[{type:"notice",id:"h1",title:"Mind the tests.",tone:"info"},"H:/pictures/one.png",false,{type:"brandNew",id:"n1",words:"later"}]);
  assert.deepEqual(timelineTurn.safeParse({id:"u",status:"completed",items}).error?.issues??[],[]);
});

test("WIRE-CODEX-01, LEDGER-CONV-64: a stored message shows as typed with its files, without the lines Codex keeps them by or a goal's instruction, and a stored turn gives its end",()=>{
  const message=(text,...more)=>codexItems([{type:"userMessage",id:"m",content:[{type:"text",text},...more]}])[0].content;
  const saved="H:\\home\\attachments\\1766550000000-0a1b2c3d-notes.txt",shot="H:\\home\\attachments\\shot.png";
  assert.deepEqual(message(`Look at these\n\n[File attachment "notes.txt" at ${saved}]\n[Image attachment "shot.png" at ${shot}]`,{type:"localImage",path:shot}),[{type:"text",text:"Look at these"},{type:"mention",path:saved,name:"notes.txt"},{type:"localImage",path:shot,name:"shot.png"}]);
  assert.deepEqual(message(`[Image attachment "shot.png" at ${shot}]`,{type:"localImage",path:shot}),[{type:"localImage",path:shot,name:"shot.png"}]);
  assert.deepEqual(message(CODEX_GOAL_LEAD_IN+"Ship the notes"),[{type:"text",text:"Ship the notes"}]);assert.deepEqual(message("",{type:"image",url:"data:image/png;base64,AAAA"}),[{type:"text",text:"\n[Image]"}]);
  const turn=codexTurn({id:"u9",status:"interrupted",startedAt:100,completedAt:160,durationMs:60_000,error:null,items:[{type:"agentMessage",id:"a",text:"Half"}]});
  assert.deepEqual(timelineTurn.safeParse(turn).error?.issues??[],[]);assert.deepEqual([turn.status,turn.startedAtMs,turn.durationMs,turn.items[0].phase],["cancelled",100_000,60_000,"final"]);
  assert.equal(codexTurn({id:"u9",status:"completed",items:[],itemsView:"notLoaded"}).itemsView,"notLoaded");
  assert.deepEqual([{type:"notLoaded"},{type:"active",activeFlags:["waitingOnApproval"]},{type:"systemError"}].map(codexThreadStatus),[{type:"idle"},{type:"active",activeFlags:["waitingOnApproval"]},{type:"systemError"}]);
});

test("WIRE-CODEX-01, WIRE-USAGE-01: usage counts the turn over all its requests and the context by its last one, and a running command's output is kept as for every harness",()=>{
  const {sent,say,begin,started}=followed();begin();const counts=n=>({totalTokens:n,inputTokens:n,cachedInputTokens:0,outputTokens:0,reasoningOutputTokens:0});
  say("thread/tokenUsage/updated",{tokenUsage:{total:counts(1000),last:counts(1000),modelContextWindow:200_000}});
  const [usage]=say("thread/tokenUsage/updated",{tokenUsage:{total:counts(2500),last:counts(1500),modelContextWindow:200_000}});
  assert.deepEqual([usage.params.turnId,usage.params.tokenUsage.total.inputTokens,usage.params.tokenUsage.last.inputTokens,usage.params.tokenUsage.modelContextWindow],["u1",2500,1500,200_000]);
  started({type:"commandExecution",id:"c1",command:"yes",commandActions:[],cwd:"H:/work",status:"inProgress"});
  for(let i=0;i<3;i++)say("item/commandExecution/outputDelta",{itemId:"c1",delta:"y".repeat(LIVE_TOOL_OUTPUT_LIMIT/2)});
  assert.equal(shown(sent).get("c1").aggregatedOutput.length,LIVE_TOOL_OUTPUT_LIMIT);
});

test("WIRE-PHASE-01, CONV-LIVE-02 j: a turn that has done nothing yet names the MCP servers that still start, one fewer as each is ready or fails, and none of it is said once it works",()=>{
  const timeline=createCodexTimeline({threadId:"t",now:()=>5000}),status=(name,said)=>timeline.take({method:"mcpServer/startupStatus/updated",params:{threadId:"t",name,status:said}});
  const phases=frames=>frames.filter(frame=>frame.method==="trebell/turn/phase").map(frame=>frame.params.phase.servers??[]);
  assert.deepEqual([status("linear","starting"),status("github","starting")],[[],[]],"nothing runs yet");
  assert.deepEqual(phases(timeline.take({method:"turn/started",params:{turn:{id:"u",startedAt:5}}})),[["linear","github"]]);
  assert.deepEqual([phases(status("linear","ready")),phases(status("linear","ready")),timeline.live().phase.servers],[[["github"]],[],["github"]]);
  assert.deepEqual([phases(status("github","failed")),"servers" in timeline.live().phase],[[[]],false]);
  status("slow","starting");timeline.take({method:"item/started",params:{turnId:"u",item:{type:"commandExecution",id:"c",command:"ls",status:"inProgress"}}});assert.deepEqual(status("slow","ready"),[]);
});

test("CONV-NOTICE-01 i, WIRE-CODEX-01: what Codex warns of in its settings shows once in a thread as clean text with its file and line, also when Codex starts anew, and one said before a turn stands in the next one",()=>{
  const config={summary:"Ignored the unknown key `modle`",details:"\u001b[33mDid you mean `model`?\u001b[0m",path:"H:/home/.codex/config.toml",range:{start:{line:4,column:1},end:{line:4,column:6}}},about={turnId:undefined,threadId:undefined};
  const words="Ignored the unknown key `modle`. Did you mean `model`? See H:/home/.codex/config.toml, line 4.";
  const first=followed({threadId:"warned"}),told=(world,method,params)=>notices(world.say(method,{...about,...params}));
  assert.deepEqual(told(first,"configWarning",config),[],"no turn to stand in yet");
  first.begin();completed0(first.say);assert.deepEqual(notices(first.sent),[[words,"warning"]]);
  assert.deepEqual(told(first,"configWarning",config),[]);
  assert.deepEqual(told(first,"deprecationNotice",{summary:"`tools.web_search` is deprecated",details:null}),[["`tools.web_search` is deprecated","warning"]]);
  assert.deepEqual(notices(first.say("warning",{message:"Long threads make the model less accurate."})),[["Long threads make the model less accurate.","warning"]]);first.end();
  const again=followed({threadId:"warned"});again.begin();completed0(again.say);
  assert.deepEqual([...told(again,"configWarning",config),...notices(again.say("warning",{message:"Long threads make the model less accurate."}))],[]);
  const other=followed({threadId:"other"});other.begin();completed0(other.say);assert.equal(told(other,"configWarning",config).length,1,"another thread has its own");
});

test("CONV-NOTICE-01 i, WIRE-CODEX-01: the lines a Codex hook prints show under the hook's name, once in a turn, and what it tells the model or why it stopped the turn is no line of its own",()=>{
  const {say,begin}=followed({threadId:"hooks"});begin();completed0(say);
  const run=(id,entries,more={})=>notices(say("hook/completed",{run:{id,eventName:"postToolUse",source:"project",status:"completed",entries,...more}}));
  assert.deepEqual(run("h1",[{kind:"warning",text:"\u001b[32mFormatted\u001b[39m 2 files \r\n\n  src/a.js"},{kind:"context",text:"The formatter ran."}]),[["The project's PostToolUse hook: Formatted 2 files\nsrc/a.js","info"]]);
  assert.deepEqual(run("h2",[{kind:"warning",text:"Formatted 2 files\nsrc/a.js"}]),[],"the same words again");
  assert.deepEqual(run("h3",[{kind:"feedback",text:"Not that file."}],{eventName:"preToolUse",source:"user",status:"blocked"}),[["Your PreToolUse hook: Not that file.","warning"]]);
  assert.deepEqual(run("h4",[{kind:"error",text:"exit code 2"}],{status:"failed"}),[["The project's PostToolUse hook failed: exit code 2","warning"]]);
  assert.deepEqual([...run("h5",[{kind:"stop",text:"Outside working hours."}],{status:"stopped"}),...run("h6",[]),...run("h7",[{kind:"context",text:"For the model."}])],[]);
});

test("CONV-LIVE-02 i, WIRE-SHAPE-02: what a Codex turn does with its helpers reads as steps: the task it gave one, the wait with how many it is for and what they came back with, a word to one, and its end",()=>{
  const {begin,say,started,completed,end}=followed({threadId:"helpers"});begin();completed0(say);
  const agents=(id,tool,more={})=>({type:"collabAgentToolCall",id,tool,status:"completed",senderThreadId:"th",receiverThreadIds:["h1"],prompt:null,model:null,reasoningEffort:null,agentsStates:{},...more});
  completed(agents("s1","spawnAgent",{prompt:"Read the parser.\nSay what it counts."}));
  const [wait]=started(agents("w1","wait",{status:"inProgress",receiverThreadIds:["h1","h2"]})).slice(-1);assert.deepEqual([wait.params.item.status,wait.params.item.does],["inProgress",{act:"helpers",count:2}]);
  completed(agents("w1","wait",{receiverThreadIds:["h1","h2"],agentsStates:{h1:{status:"completed",message:"It counts from one."},h2:{status:"running",message:null}}}));
  completed(agents("t1","sendInput",{prompt:"Now the lexer."}));completed(agents("c1","closeAgent"));
  const {turn}=end().at(-1).params;
  assert.deepEqual(turn.items.slice(1).map(item=>[item.type,item.does.act,item.does.what??item.does.count??null]),[["dynamicToolCall","helper","Read the parser."],["dynamicToolCall","helpers",2],["dynamicToolCall","tell","Now the lexer."],["dynamicToolCall","dismiss",null]]);
  assert.equal(turn.items[2].answer,"It counts from one.");
});

test("WIRE-COMPACT-01, WIRE-CHANGES-01, WIRE-SHAPE-01: a Codex turn says how full the context was around its compaction, its Thinking level and its own diff, and a stored turn says them again from a note of it",()=>{
  const {timeline,begin,say,started,completed,end}=followed({threadId:"notes"}),used=tokens=>({threadId:"notes",tokenUsage:{total:{totalTokens:tokens},last:{totalTokens:tokens,inputTokens:tokens},modelContextWindow:200_000}});
  timeline.expect({model:"gpt-6",effort:"high",permissionProfile:"edits"});begin();completed0(say);
  say("thread/tokenUsage/updated",used(170_000));started({type:"contextCompaction",id:"k1"});say("thread/tokenUsage/updated",used(171_000));completed({type:"contextCompaction",id:"k1"});
  // What is left, as Codex estimates it, names no kind of token.
  const told=say("thread/tokenUsage/updated",{threadId:"notes",tokenUsage:{total:{totalTokens:190_000},last:{totalTokens:14_000,inputTokens:0},modelContextWindow:200_000}});
  const context={before:170_000,after:14_000,window:200_000};assert.deepEqual(told.at(-1).params.item,{type:"contextCompaction",id:"k1",status:"completed",context});
  say("turn/diff/updated",{diff:"diff --git a/a.js b/a.js\n--- a/a.js\n+++ b/a.js\n@@ -1 +1 @@\n-a\n+b\n"});
  const {turn}=end().at(-1).params;assert.deepEqual([turn.effort,turn.items.at(-1).context,turn.changes.files.map(file=>file.path)],["high",context,["a.js"]]);
  const notes=codexTurnNotes(turn);assert.deepEqual(Object.keys(notes),["effort","changes","rooms"]);
  const again=codexTurn({id:"u1",status:"completed",items:[{type:"contextCompaction",id:"k1"}],startedAt:1,completedAt:2},{extra:notes});
  assert.deepEqual([again.effort,again.items[0].context,again.changes.files[0].path,"rooms" in again],["high",context,"a.js",false]);assert.deepEqual(codexTurnNotes({items:[]}),{});
});
