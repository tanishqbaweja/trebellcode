// What a call of a harness's tool does, for the plain words of its step, and what it answered as text (src/step-meaning.mjs,
// docs/ui-spec/03-conversation.md CONV-STEP-01 and CONV-STEP-02). The calls are as each harness's session files them in the relay.
import test from "node:test";
import assert from "node:assert/strict";
import { timelineItem as known } from "../src/ui-protocol/items.mjs";
import { museItemRow } from "../src/muse-rows.mjs";
import { openCodeToolTitle } from "../src/opencode-agent-session.mjs";
import { answerText, callMeaning, stepCall, toolNameWords, webHits } from "../src/step-meaning.mjs";

const call=(tool,input={},fields={})=>({type:"dynamicToolCall",id:"call-1",namespace:"agent",tool,arguments:input,status:"completed",contentItems:null,success:true,...fields});
const does=(tool,input,fields)=>stepCall(call(tool,input,fields)).does;

test("CONV-STEP-01: a Claude Code call says what it does: a page it opened, a skill, a helper, a question, its plan and list, work in the background",()=>{
  assert.deepEqual(does("WebFetch",{url:"https://docs.example.com/guide/",prompt:"How do offsets count?"}),{act:"page",what:"docs.example.com/guide",url:"https://docs.example.com/guide/"});
  assert.deepEqual(does("Skill",{skill:"pdf",args:"report.pdf"}),{act:"skill",what:"pdf"});
  for(const name of ["Agent","Task"])assert.deepEqual(does(name,{description:"Read the parser",prompt:"Read it whole.\nThen report.",subagent_type:"Explore"}),{act:"helper",what:"Read the parser"});
  assert.deepEqual(does("AskUserQuestion",{questions:[{question:"Which parser?"},{question:"Which tests?"}]}),{act:"question",count:2});
  assert.deepEqual(does("ExitPlanMode",{plan:"1. Fix the offsets"}),{act:"plan"});
  for(const name of ["TaskCreate","TaskUpdate","TaskList","TodoWrite"])assert.deepEqual(does(name,{subject:"Fix the offsets"}),{act:"todo"},name);
  assert.deepEqual(does("BashOutput",{bash_id:"b1"}),{act:"check"});assert.deepEqual(does("KillShell",{shell_id:"b1"}),{act:"stop"});
  assert.deepEqual(does("ToolSearch",{query:"select:WebSearch"}),{act:"tools"});
  assert.deepEqual(does("ScheduleWakeup",{delaySeconds:300,reason:"The build takes five minutes",prompt:"Look at the build"}),{act:"later",what:"The build takes five minutes"});
  assert.deepEqual(does("Monitor",{description:"The checks of the pull request",command:"gh pr checks"}),{act:"own",what:"The checks of the pull request"});
  assert.deepEqual(does("Grep",{pattern:"slugify",path:"H:\\work\\parser\\src",glob:"*.js"}),{act:"look",text:"slugify",files:"*.js",folder:"src"});
  assert.deepEqual(does("Glob",{pattern:"**/*.test.js"}),{act:"look",files:"**/*.test.js"});
  assert.equal(stepCall(call("Read src\\parser.js from line 40",{file_path:"H:\\work\\src\\parser.js"})).tool,"Read src/parser.js from line 40");assert.equal(stepCall(call("Read H:\\other\\a.js")).tool,"Read H:\\other\\a.js","a whole path stays as its system writes it");
  assert.deepEqual([stepCall(call("Read src/a.js")).kind,stepCall(call("Readme check")).kind],["read",undefined]);
  // A tool nothing here knows goes by its name in words, and a title a session wrote stays as it is.
  assert.deepEqual(does("NotebookRead",{}),{act:"own",what:"Notebook read"});assert.deepEqual(does("EnterPlanMode",{}),{act:"own",what:"Enter plan mode"});
  for(const title of ["Read src/parser.js from line 40","Tool","LSP","MCP tool answered: later"])assert.equal(does(title,{file_path:"src/parser.js"}),undefined,title);
});

test("CONV-STEP-01: the same for OpenCode, Cursor, Grok Build, Antigravity and Muse Code, whose tools have other names, and for Trebell Native's own",()=>{
  const openCode=(tool,input,title="")=>does(openCodeToolTitle(tool,{title,input,cwd:"H:/work"}),input);
  assert.deepEqual(openCode("webfetch",{url:"https://example.com/a",format:"markdown"}),{act:"page",what:"example.com/a",url:"https://example.com/a"});
  assert.deepEqual(openCode("grep",{pattern:"slugify",include:"*.js"}),{act:"look",text:"slugify",files:"*.js"});assert.deepEqual(openCode("glob",{pattern:"*.md",path:"docs"}),{act:"look",files:"*.md",folder:"docs"});
  assert.deepEqual(openCode("task",{description:"Read the parser",prompt:"Read it.",subagent_type:"general"},"Read the parser"),{act:"helper",what:"Read the parser"});
  assert.deepEqual(openCode("skill",{name:"pdf"},"Loaded skill: pdf"),{act:"skill",what:"pdf"});assert.deepEqual(openCode("question",{questions:[{question:"Which?"}]}),{act:"question",count:1});
  assert.equal(openCode("read",{filePath:"H:/work/src/a.js"}),undefined,"its title names the file already");
  assert.deepEqual(does("read_file",{target_file:"src/a.js"}),{act:"read",what:"src/a.js"});assert.deepEqual(does("run_terminal_command",{command:"ls"}),{act:"own",what:"Run terminal command"});
  assert.deepEqual(does("web_fetch",{prompt:"Summarise https://example.com/a?b=1 for me"}),{act:"page",what:"example.com/a?b=1",url:"https://example.com/a?b=1"});
  assert.deepEqual(does("Run view_file?",{AbsolutePath:"/work/src/a.js"}),{act:"read",what:"/work/src/a.js"});assert.deepEqual(does("Run notify_user?",{}),{act:"own",what:"Notify user"},"Antigravity's own");
  assert.deepEqual(does("list_dir",{}),{act:"look"});assert.equal(does("Search the repo",{pattern:"x"}),undefined,"a title the harness wrote");
  const muse=museItemRow({kind:"subagent",itemId:"s",status:"completed",role:"Reviewer",objective:"Review it",result:{text:"Fine."}});
  assert.deepEqual(does(muse.title,muse.rawInput,{rawOutput:muse.rawOutput}),{act:"helper",what:"Reviewer"});
  const native=(namespace,tool,input={})=>stepCall({type:"dynamicToolCall",id:"n",namespace,tool,arguments:input,status:"completed"}).does;
  assert.deepEqual(native("trebell_browser","open",{url:"http://localhost:5173/"}),{act:"page",what:"localhost:5173",url:"http://localhost:5173/"});
  assert.deepEqual(native("trebell_delegate","delegate",{task:"Read the parser.\nReport.",label:"Parser reader"}),{act:"helper",what:"Parser reader"});
  assert.deepEqual(native("trebell_process","status",{process_id:"p"}),{act:"check"});assert.deepEqual(native("trebell_source_control","commit_all",{message:"x"}),{act:"own",what:"Source control: commit all"});assert.deepEqual(native("trebell_browser","click",{ref:"e1"}),{act:"own",what:"Browser: click"});
  assert.equal(native("trebell_repo","search_code",{query:"x"}),undefined,"the window names it by its arguments");
  assert.equal(toolNameWords("browser_navigate"),"Browser navigate");assert.equal(toolNameWords("save_note: The note is locked."),"Save note: The note is locked.","Muse Code's, with why it failed");assert.equal(callMeaning("Agent",{}),null);
});

const HITS=[{title:"Unicode slugs",url:"https://example.com/slugs"},{title:"NFD, explained",url:"https://example.org/nfd"}];
test("CONV-STEP-02, WIRE-SHAPE-02: a web search comes with the pages it found, each once, in every form a harness gives them",()=>{
  const search=(tool,input,rawOutput)=>stepCall(call(tool,input,{rawOutput}));
  const claude=search("WebSearch",{query:"slugify unicode"},`Web search results for query: "slugify unicode"\n\nLinks: ${JSON.stringify([...HITS,HITS[0]])}\n\nBoth say to normalise first.\n\nREMINDER: You MUST include the sources above in your response to the user using markdown hyperlinks.`);
  assert.deepEqual(claude,{type:"webSearch",id:"call-1",status:"completed",query:"slugify unicode",results:HITS});assert.ok(known.safeParse(claude).success);
  const muse=museItemRow({kind:"toolCall",tool:"web_search",itemId:"w",status:"completed",args:JSON.stringify({query:"slugify unicode"}),visibleOutput:JSON.stringify({results:HITS.map(hit=>({...hit,snippet:"Use NFD."}))})});
  assert.deepEqual(search(muse.title,muse.rawInput,muse.rawOutput).results,HITS.map(hit=>({...hit,snippet:"Use NFD."})));
  assert.deepEqual(search("Web search: slugify unicode",{},"Title: Unicode slugs\nPublished: 2024-05-01\nURL: https://example.com/slugs\nText: Use NFD.\n\nTitle: NFD, explained\nURL: https://example.org/nfd\nText: …"),{type:"webSearch",id:"call-1",status:"completed",query:"slugify unicode",results:HITS});
  assert.deepEqual(search("google_web_search",{query:"slugs"},"See [Unicode slugs](https://example.com/slugs) and [NFD, explained](https://example.org/nfd).").results,HITS);
  assert.deepEqual(webHits({rawOutput:{action:{sources:[{type:"url",url:"https://example.com/slugs"}]}}}),[{title:"example.com/slugs",url:"https://example.com/slugs"}],"a page without a title goes by its address");
  // One that found none, failed or still runs says what came, and claims no page.
  assert.deepEqual(search("WebSearch",{query:"x"},'Web search results for query: "x"\n\nNo links found.'),{type:"webSearch",id:"call-1",status:"completed",query:"x",answer:'Web search results for query: "x"\n\nNo links found.'});
  assert.deepEqual(stepCall(call("WebSearch",{query:"x"},{status:"failed",rawOutput:"The search is not available."})),{type:"webSearch",id:"call-1",status:"failed",query:"x",answer:"The search is not available."});
  assert.deepEqual(stepCall(call("WebSearch",{query:"x"},{status:"inProgress"})),{type:"webSearch",id:"call-1",status:"inProgress",query:"x"});
});

test("CONV-STEP-02, WIRE-SHAPE-02: a connected service's call goes by the service and its tool, and every answer in text comes as that text",()=>{
  const github=stepCall(call("mcp__github__create_issue",{title:"Offsets"},{rawOutput:"Created #12"}));
  assert.deepEqual(github,{type:"mcpToolCall",id:"call-1",server:"github",tool:"create_issue",arguments:{title:"Offsets"},status:"completed",answer:"Created #12"});assert.ok(known.safeParse(github).success);
  assert.deepEqual(stepCall(call("mcp__trebell_repository__search_code",{query:"slugify"},{rawOutput:"src/a.js:1"})).namespace,"trebell_repo","Trebell's own tools go by what they do");
  const parts=[{type:"text",text:"First."},{type:"image",data:"aGk=",mimeType:"image/png"},{type:"audio",data:"aGk=",mimeType:"audio/wav"},{type:"text",text:"Second."}];
  assert.deepEqual(stepCall({type:"mcpToolCall",id:"m",server:"docs",tool:"read",arguments:{},status:"completed",result:{content:parts,structuredContent:null}}),{type:"mcpToolCall",id:"m",server:"docs",tool:"read",arguments:{},status:"completed",answer:"First.\nSecond.",contentItems:[parts[2]],pictures:[{url:"data:image/png;base64,aGk="}]},"what is no text stays, and a picture stands apart");
  assert.equal(answerText({contentItems:[{type:"content",content:{type:"text",text:"As ACP wraps it"}}]}),"As ACP wraps it");assert.equal(answerText({contentItems:[{type:"inputText",text:"As Codex names it"}]}),"As Codex names it");
  assert.equal(answerText({error:{message:"The server is gone."}}),"The server is gone.");assert.equal(answerText({rawOutput:{matches:3}}),"","data that is no text is no answer");
  const data=call("lookup",{},{rawOutput:{matches:3}});assert.equal(stepCall(data),data,"and stays as it came");
  const run={type:"dynamicToolCall",id:"n",namespace:"trebell_terminal",tool:"run",arguments:{command:"ls"},status:"completed",rawOutput:{stdout:"a"}};assert.equal(stepCall(run),run);
});
