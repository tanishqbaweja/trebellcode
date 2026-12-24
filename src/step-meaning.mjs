import { readFile } from "./step-file.mjs";
import { pictureInline, pictureOf, picturesOf } from "./tool-pictures.mjs";

// What a call of a harness's tool does, so that its step can say it in plain words (docs/ui-spec/03-conversation.md CONV-STEP-01), and what
// it answered, as text (CONV-STEP-02). Each harness names its tools its own way (Claude Code's WebFetch, Muse Code's web_search, OpenCode's
// "Search workspace"), so a call is read by its tool's name and by what it was called with. Nothing is guessed: a call that says neither
// keeps the name its harness gave it.

const text=value=>typeof value==="string"?value.trim():"";
const record=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:null;
const parsed=value=>{if(typeof value!=="string")return value;try{return JSON.parse(value)}catch{return undefined}};
const LONGEST=160;
// The first line of a text, cut where a step's line would never reach.
const short=value=>{const line=text(value).split(/\r?\n/)[0].trim();return line.length>LONGEST?line.slice(0,LONGEST-1)+"…":line};
const firstOf=(args,names)=>{for(const name of names){const value=text(args[name]);if(value)return value}return ""};
const lastPart=path=>path.split(/[\\/]+/).filter(part=>part&&part!==".").pop()??"";

// A tool's name as one plain word: "web_search", "WebSearch" and "Web Search" are all "websearch".
const word=name=>text(name).toLowerCase().replace(/[\s_-]+/g,"");
const words=list=>new Set(list.split(" "));
const capital=value=>value.slice(0,1).toUpperCase()+value.slice(1);
// A name with what its harness adds to it after a colon (Muse Code's "web_search: slugs"): the name, then the rest.
const NAMED=/^([A-Za-z][\w-]*)(?:: ([\s\S]+))?$/;
const toolOf=title=>word(NAMED.exec(title)?.[1]??title);
// Antigravity asks for its own tool by name: "Run view_file?".
const nameOf=name=>text(name).replace(/^Run (\w+)\?$/,"$1");
/** A tool's own name in words: "ListMcpResources" is "List mcp resources", "browser_navigate" "Browser navigate". A title stays as it came. */
export function toolNameWords(title){
  const [,name,more]=NAMED.exec(title)??[];if(!name)return title;
  if(more)return `${toolNameWords(name)}: ${more}`;
  const spaced=name.replace(/([a-z0-9])([A-Z])/g,"$1 $2").replace(/[_-]+/g," ");
  if(!spaced.includes(" "))return name;
  const [first,...rest]=spaced.split(" ");
  return [capital(first),...rest.map(part=>/^[A-Z][a-z]/.test(part)?part.toLowerCase():part)].join(" ");
}

const isAddress=value=>/^https?:\/\/\S+$/i.test(value);
/** A web address as a line shows it: without its protocol and a slash at its end. */
export const shownAddress=url=>url.replace(/^https?:\/\/(?:www\.)?/i,"").replace(/\/$/,"");

const WEB_SEARCH=words("websearch googlewebsearch searchweb searchtheweb websearchexa"),WEB_SEARCH_TITLE=/^(?:exa )?web search\b:?\s*/i;
const WEB_PAGE=words("webfetch fetch fetchurl fetchwebpage openpage openurl browsepage browse readurl readurlcontent viewurl browseurl");
const HELPER=words("agent task subagent spawnagent spawnsubagent delegate delegatetoagent runsubagent");
const QUESTION=words("askuserquestion askuser askquestion question requestuserinput askfollowupquestion"),QUESTION_TITLE=/^(?:asked \d+ questions?|ask a question)$/i;
const TODO=words("todowrite todoread writetodos updatetodos taskcreate taskupdate tasklist taskget updateplan"),TODO_TITLE=/^\d+ todos$/i;
const CHECKED=words("bashoutput taskoutput agentoutput shelloutput terminaloutput readterminal commandstatus getcommandoutput");
const STOPPED=words("killshell killbash taskstop killterminal stopterminal");
const LATER=words("schedulewakeup croncreate schedulecron");
const FIND_TOOLS=words("toolsearch searchtools findtools");
// Claude Code's calls the agent describes in its own words, as it does a command.
const DESCRIBED=words("monitor repl workflow");
const READ=words("read readfile viewfile openfile"),FILE_NAMES=["path","file_path","filePath","target_file","AbsolutePath"];
const LOOK_TEXT=words("grep grepsearch searchfilecontent codebasesearch codesearch semanticsearch searchworkspace searchtext");
const LOOK_FILES=words("glob findfiles filesearch globsearch findbyname"),LOOK_FOLDER=words("ls list listdir listdirectory listfolder listfiles readfolder");

// What a look through the files was for: its text, the files it kept to and the folder, in the call's own words.
function looked(tool,args){
  const folder=lastPart(firstOf(args,["path","dir_path","directory","target_directory","DirectoryPath","SearchPath"])),kept=firstOf(args,["glob","include","include_pattern","file_pattern"]);
  const said={...(folder?{folder}:{})};
  if(LOOK_FOLDER.has(tool))return {act:"look",...said};
  const pattern=firstOf(args,["pattern","query","regex","search_term","Query"]);if(!pattern)return {act:"look",...said};
  return LOOK_FILES.has(tool)?{act:"look",files:pattern,...said}:{act:"look",text:pattern,...(kept?{files:kept}:{}),...said};
}

/**
 * What a call does, by its tool's name (or the title its harness gave it) and its arguments: act says what kind of thing, and what, url,
 * count, text, files and folder say of what. Null when nothing here knows it.
 */
export function callMeaning(name,given){
  const title=nameOf(name),tool=toolOf(title),args=record(parsed(given))??{};
  const act=(kind,what)=>what?{act:kind,what}:null;
  const subagent=/^subagent · (.+)$/i.exec(title);if(subagent)return act("helper",short(subagent[1]));
  // OpenCode titles a helper's step by its task; the others name the tool and give the task beside it.
  if(HELPER.has(tool)||text(args.prompt)&&(text(args.subagent_type)||text(args.agent)))return act("helper",short(firstOf(args,["description","label","task_name","objective","task","prompt"]))||(HELPER.has(tool)?"":short(title)));
  const loaded=/^loaded skill:\s*(.+)$/i.exec(title);
  if(tool==="skill"||loaded)return act("skill",short(firstOf(args,["skill","name","command"])||loaded?.[1]));
  if(QUESTION.has(tool)||QUESTION_TITLE.test(title))return {act:"question",count:Math.max(1,Array.isArray(args.questions)?args.questions.length:1)};
  if(tool==="exitplanmode")return {act:"plan"};
  if(TODO.has(tool)||TODO_TITLE.test(title))return {act:"todo"};
  if(CHECKED.has(tool))return {act:"check"};
  if(STOPPED.has(tool))return {act:"stop"};
  if(FIND_TOOLS.has(tool))return {act:"tools"};
  if(LATER.has(tool)&&args.stop!==true)return act("later",short(firstOf(args,["reason","prompt"])));
  if(DESCRIBED.has(tool))return act("own",short(firstOf(args,["description","name"])));
  if(READ.has(tool))return act("read",firstOf(args,FILE_NAMES));
  if(LOOK_TEXT.has(tool)||LOOK_FILES.has(tool)||LOOK_FOLDER.has(tool))return looked(tool,args);
  if(WEB_PAGE.has(tool)){
    // Antigravity's fetch names the page in its request rather than as an argument of its own.
    const url=firstOf(args,["url","Url","uri","address"])||/https?:\/\/[^\s"'<>)]+/i.exec(text(args.prompt))?.[0]||"";
    return isAddress(url)?{act:"page",what:shownAddress(url),url}:null;
  }
  return null;
}

/** The words a web search looked for, or null for a call that is none. */
export function webSearchWords(name,given){
  const title=nameOf(name),named=WEB_SEARCH.has(toolOf(title));if(!named&&!WEB_SEARCH_TITLE.test(title))return null;
  return firstOf(record(parsed(given))??{},["query","search_term","searchTerm","q"])||(named?text(NAMED.exec(title)?.[2]):title.replace(WEB_SEARCH_TITLE,"").trim());
}

// ---- What a call answered
const isTextPart=part=>typeof part==="string"||typeof record(part)?.text==="string"&&part.type!=="diff"||part?.type==="content"&&isTextPart(part.content);
// ACP wraps each part of an answer; MCP and Trebell's own tools give it as it is.
const partText=part=>typeof part==="string"?part:part.type==="content"&&part.content!==undefined?partText(part.content):part.text;
const partsText=parts=>Array.isArray(parts)?parts.filter(isTextPart).map(partText).filter(Boolean).join("\n"):"";
// What Claude Code adds to a search's answer for the model that asked.
const TO_THE_MODEL=/\n+REMINDER: You MUST include the sources above[\s\S]*$/;

/** What a call answered, as text: its own words, or the text parts of its answer. "" when it answered with none. */
export function answerText({rawOutput,result,contentItems,error}){
  if(typeof rawOutput==="string")return rawOutput.replace(TO_THE_MODEL,"").trimEnd();
  if(typeof result==="string")return result.trimEnd();
  return (partsText(record(result)?.content)||partsText(contentItems)||partsText(rawOutput)||partsText(record(rawOutput)?.content)||text(record(error)?.message)).trimEnd();
}
// A call with its answer as text and its pictures. The parts they were read from stay behind.
function answered(item){
  const {rawOutput,contentItems,result,...rest}=item,parts=[contentItems,record(result)?.content,rawOutput,record(rawOutput)?.content].flatMap(given=>Array.isArray(given)?given:[]),pictures=item.pictures??picturesOf(parts).map(pictureInline),answer=answerText(item);
  if(!answer&&!pictures.length)return item;
  const others=parts.filter(part=>!isTextPart(part)&&!pictureOf(part));
  return {...rest,...(answer?{answer}:{}),...(others.length?{contentItems:others}:{}),...(pictures.length?{pictures}:{})};
}
// One of Trebell's own tools keeps its answer as it gave it, but for the pictures, which the thread keeps apart.
function withoutPictures(item){
  const parts=Array.isArray(item.contentItems)?item.contentItems:[];if(!parts.some(pictureOf))return item;
  return {...item,contentItems:parts.filter(part=>!pictureOf(part)),pictures:item.pictures??picturesOf(parts).map(pictureInline)};
}

// A read is the file it read, whose text its answer holds: it comes once.
function withFile(item){
  const file=readFile(item,answerText(item));if(!file)return null;
  const {rawOutput:_raw,contentItems:_content,answer:_answer,...rest}=item;return {...rest,file};
}

// ---- What a web search found
const MOST_HITS=50,LONGEST_SNIPPET=600;
function hit(entry){
  const url=firstOf(entry,["url","link","uri","href"]);if(!isAddress(url))return null;
  const title=firstOf(entry,["title","name"]),snippet=firstOf(entry,["snippet","description","text","content"]);
  return {title:title||shownAddress(url),url,...(snippet?{snippet:snippet.length>LONGEST_SNIPPET?snippet.slice(0,LONGEST_SNIPPET-1)+"…":snippet}:{})};
}
function hitsIn(value,found=[],depth=0){
  if(found.length>=MOST_HITS||depth>5||value===null||typeof value!=="object")return found;
  const one=Array.isArray(value)?null:hit(value);
  if(one)found.push(one);else for(const inner of Object.values(value))hitsIn(inner,found,depth+1);
  return found;
}
// A search's answer as text: its pages as JSON, on a line of its own after "Links:" (Claude Code) or all of it, a block a page with its
// Title: and URL: (OpenCode), or Markdown links.
function hitsInText(answer){
  const links=[...answer.matchAll(/^Links: (\[.*\])\s*$/gm)].flatMap(([,json])=>hitsIn(parsed(json)));if(links.length)return links;
  const whole=hitsIn(parsed(answer));if(whole.length)return whole;
  const blocks=[...answer.matchAll(/^Title: (.+)\r?\n(?:(?!Title:|URL:).*\r?\n){0,4}?URL: (\S+)/gm)];
  return (blocks.length?blocks:[...answer.matchAll(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g)]).flatMap(([,title,url])=>hitsIn({title,url}));
}
/** The pages a web search found, each once: title, url and, where its harness gave some, its text (snippet). */
export function webHits(item){
  const found=typeof item.rawOutput==="string"?[]:hitsIn(item.rawOutput),seen=new Set();
  return (found.length?found:hitsInText(answerText(item))).filter(({url})=>!seen.has(url)&&seen.add(url)).slice(0,MOST_HITS);
}
/** A web search as the timeline has it, with the pages it found, or what it answered when it names none. */
export function webSearch(item,query,rawOutput=item.rawOutput){
  const {type:_type,namespace:_namespace,tool:_tool,arguments:_arguments,rawOutput:_raw,contentItems:_content,success:_success,action:_action,...rest}=item;
  const found=item.status==="completed"?webHits({...item,rawOutput}):[],answer=found.length?"":answerText(item);
  return {...rest,type:"webSearch",query,...(found.length?{results:found}:{}),...(answer?{answer}:{})};
}

// ---- A step
// Claude Code names a connected service's tool with its service: mcp__github__create_issue.
const CONNECTED=/^mcp__(.+?)__(.+)$/;
// Trebell's repository tools, which Claude Code and the others call through a server of Trebell's (repository-mcp-process.mjs).
const REPOSITORY="trebell_repository";
// Trebell Native's tools that do what a harness's do, by that one's name, and those the window names itself, from what they were called with.
const NATIVE_AS=new Map([["trebell_browser/open","openpage"],["trebell_delegate/delegate","delegate"],["trebell_process/status","taskoutput"],["trebell_process/stop","taskstop"]]);
const NAMED_BY_WINDOW=words("trebell_terminal/run trebell_process/start trebell_workspace/list trebell_workspace/read_file trebell_workspace/write_file trebell_workspace/replace_text trebell_repo/search_code trebell_repo/search_files trebell_repo/search_symbols trebell_repo/read_source");

/** A call as the timeline has it: what it does, what it answered, a web search with the pages it found, a connected service by its name. */
export function stepCall(item){
  // An edit that did not go through says why.
  if(item.type==="fileChange")return item.status==="failed"?answered(item):item;
  if(item.type==="mcpToolCall")return item.server===REPOSITORY?{...item,type:"dynamicToolCall",namespace:"trebell_repo"}:answered(item);
  if(item.type!=="dynamicToolCall")return item;
  const namespace=text(item.namespace),tool=text(item.tool);
  if(namespace===REPOSITORY)return stepCall({...item,namespace:"trebell_repo"});
  if(namespace.startsWith("trebell_")){
    item=withoutPictures(item);const name=`${namespace}/${tool}`;if(NAMED_BY_WINDOW.has(name))return withFile(item)??item;
    const does=NATIVE_AS.has(name)?callMeaning(NATIVE_AS.get(name),item.arguments):null;
    return {...item,does:does??{act:"own",what:`${capital(toolNameWords(namespace.slice("trebell_".length)))}: ${toolNameWords(tool).toLowerCase()}`}};
  }
  if(namespace&&namespace!=="agent")return answered(item);
  const query=webSearchWords(tool,item.arguments);if(query!==null)return webSearch(item,query);
  const connected=CONNECTED.exec(tool);
  if(connected){const {namespace:_namespace,success:_success,...call}=item;return stepCall({...call,type:"mcpToolCall",server:connected[1],tool:connected[2]})}
  // A session titles a read "Read <file>": it is a read to its mark and its group too, and its file inside the project is named with slashes
  // on every system, as an edit's is.
  if(/^Read(?: |$)/.test(tool))item={...item,kind:"read",tool:/^Read (?:[a-z]:\\|\\\\)/i.test(tool)?tool:tool.replaceAll("\\","/")};
  const plain=toolNameWords(nameOf(tool)),does=callMeaning(tool,item.arguments)??(plain!==tool?{act:"own",what:plain}:null);
  const call=does?{...item,does}:item;return withFile(call)??answered(call);
}
