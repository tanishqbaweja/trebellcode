import { approvalCard } from "./approval-card.mjs";
import { isCodexToolCallApproval } from "./codex-policy-adapter.mjs";
import { approvalThreadId } from "./codex-session-approvals.mjs";
import { guardianActionSummary } from "./guardian-review.mjs";

// Codex's requests of the person, as the new UI's own cards ask them (docs/ui-spec/15-wire.md WIRE-CODEX-02), and the person's answers in
// the shapes Codex takes. The server has answered what it can by itself before one comes here (src/gui-server.mjs
// resolveCodexServerRequest).

const text=value=>String(value??"").trim();
const list=value=>Array.isArray(value)?value:[];
const object=value=>value&&typeof value==="object"&&!Array.isArray(value)?value:{};

// ---- Approvals
const ALLOWED=new Set(["accept","acceptForSession"]);
const decided=answer=>ALLOWED.has(answer?.decision)?answer.decision:"decline";
// What a card shows of the call it is about: the step it belongs to, and what would run.
const callOf=(params,kind,title)=>({toolCallId:text(params.itemId||params.callId)||"codex",kind,...(title?{title}:{})});
const place=params=>({threadId:approvalThreadId(params),...(params.turnId?{turnId:text(params.turnId)}:{})});
// Codex takes no reason with a refusal, so what the person says goes into its turn after it (trebellRefusal, REQUEST-REFUSE-01).
const approval=(params,fields,answer)=>({method:"item/tool/requestApproval",params:{...place(params),trebellRefusal:["note","stop"],...fields},answer:result=>answer(decided(result),result)});
// Each of these cards goes through approvalCard, as every harness's does.
const asCard=request=>request?.method==="item/tool/requestApproval"?{...request,params:approvalCard(request.params)}:request;

function command(params){
  const line=Array.isArray(params.command)?params.command.map(String).join(" "):text(params.command);
  // Codex asks for a network host by itself, apart from the command that wants it.
  const network=params.networkApprovalContext?{networkApprovalContext:params.networkApprovalContext}:{},wider=accessWords(params.additionalPermissions),reason=text(params.reason);
  return {...(reason?{reason}:{}),...(line?{command:line}:{}),...(wider.length?{trebellAccess:wider}:{}),...(params.cwd?{cwd:text(params.cwd)}:{}),...network,...(params.trebellSessionScope?{trebellSessionScope:params.trebellSessionScope}:{}),toolCall:callOf(params,"execute",line)};
}
function changes(params){
  return {...(params.reason?{reason:text(params.reason)}:{}),...(params.grantRoot?{path:text(params.grantRoot)}:{}),trebellFileChanges:list(params.trebellFileChanges),
    ...(params.trebellFileChangesMore?{trebellFileChangesMore:params.trebellFileChangesMore}:{}),...(params.trebellSessionScope?{trebellSessionScope:params.trebellSessionScope}:{}),toolCall:callOf(params,"edit")};
}
// The places Codex names by what they are, in the person's words.
const PLACES={root:"every file on this computer",minimal:"the system files that programs need",project_roots:"the project folder",current_working_directory:"the project folder",tmpdir:"the folder for temporary files",slash_tmp:"the folder for temporary files"};
function placeWords(path){
  const named=object(path),special=named.type==="special"?object(named.value):named.kind?named:null,kind=text(special?.kind),below=text(special?.subpath);
  if(kind)return (PLACES[kind]??kind.replace(/_/g," "))+(below?`, in ${below}`:"");
  return text(typeof path==="string"?path:named.path??named.pattern);
}
/**
 * What more access a request of Codex's names, a line for each in plain words: the network, a place to read, one to change files in. A
 * right it does not know is named as Codex sent it, so that nobody grants what the card does not say.
 */
export function accessWords(permissions){
  const {network,fileSystem,...others}=object(permissions),{read,write,entries,globScanMaxDepth,...more}=object(fileSystem),lines=[];
  if(network&&object(network).enabled!==false)lines.push("Use the network");
  const add=(access,path)=>{const where=placeWords(path);if(where)lines.push(access==="read"?`Read ${where}`:access==="write"?`Read and change ${where}`:`${text(access)||"Use"}: ${where}`)};
  for(const path of list(read))add("read",path);
  for(const path of list(write))add("write",path);
  // An entry can also take access away, which asks for nothing.
  for(const entry of list(entries))if(!["deny","none"].includes(entry?.access))add(entry?.access,entry?.path);
  for(const [name,value] of Object.entries({...others,...more}))if(value!=null&&value!==false)lines.push(`${name}: ${typeof value==="string"?value:JSON.stringify(value)}`);
  return [...new Set(lines)];
}

// ---- An app's or MCP server's tool that wants the person's yes. The server says how long that yes may last.
function toolApproval(params){
  const meta=object(params._meta),persist=typeof meta.persist==="string"?[meta.persist]:list(meta.persist);
  const app=text(meta.connector_name)||text(meta.connector_id)||text(params.serverName)||"App",tool=text(meta.tool_title)||text(meta.tool_name)||"a tool";
  const shown=list(meta.tool_params_display).map(item=>[text(item?.display_name)||text(item?.name),item?.value]).filter(([name])=>name);
  const values=(shown.length?shown:Object.entries(object(meta.tool_params)).sort(([a],[b])=>a.localeCompare(b))).slice(0,40);
  const words=value=>typeof value==="string"?value:JSON.stringify(value)??"";
  return {
    method:"item/tool/requestApproval",
    params:{
      ...place(params),trebellTitle:`Let Codex use ${tool} in ${app}?`,...(text(params.message)||text(meta.tool_description)?{reason:text(params.message)||text(meta.tool_description)}:{}),
      ...(values.length?{command:values.map(([name,value])=>`${name}: ${words(value).slice(0,2000)}`).join("\n")}:{}),
      toolCall:callOf(params,"other",`${app}: ${tool}`),
      approvalOptions:[{decision:"decline",label:"Deny"},...(persist.includes("always")?[{decision:"always",label:"Always allow"}]:[]),...(persist.includes("session")?[{decision:"session",label:"Allow for this session"}]:[]),{decision:"accept",label:"Allow once"}],
    },
    answer:result=>result?.decision==="accept"?{action:"accept",content:null,_meta:null}:["session","always"].includes(result?.decision)?{action:"accept",content:null,_meta:{persist:result.decision}}
      :{action:result?.decision==="decline"?"decline":"cancel",content:null,_meta:null},
  };
}

// ---- The other prompts of an MCP server
const closed=(action="cancel")=>({action,content:null,_meta:null});
function prompt(params){
  const server=text(params.serverName)||"An MCP server";
  if(params.mode==="url")return {
    method:"item/tool/requestApproval",
    params:{...place(params),trebellTitle:`${server} asks you to open a page`,reason:text(params.message),trebellLink:text(params.url),toolCall:callOf(params,"fetch",text(params.url)),
      approvalOptions:[{decision:"decline",label:"Decline"},{decision:"accept",label:"I have done it"}]},
    answer:result=>result?.decision==="accept"?{action:"accept",content:null,_meta:null}:closed(result?.decision==="decline"?"decline":"cancel"),
  };
  // Codex checks with this device that it is the person who says yes. verify: asks Codex for the signed proof, once the person pressed it.
  if(params.mode==="openai/userVerification")return {
    method:"item/tool/requestApproval",
    params:{...place(params),trebellTitle:text(params.title)||`${server} asks you to confirm it is you`,reason:text(params.description),toolCall:callOf(params,"other",text(params.title)),
      approvalOptions:[{decision:"decline",label:"Cancel"},{decision:"accept",label:"Confirm on this device"}]},
    verify:{challenge:params.challenge,title:params.title,description:params.description},
    answer:(result,proof)=>{
      const credentialId=text(proof?.credentialId),signature=text(proof?.signature);
      return result?.decision==="accept"&&credentialId&&signature?{action:"accept",content:{credentialId,signature},_meta:null}:closed();
    },
  };
  return {
    method:"mcpServer/elicitation/request",
    params:{...place(params),serverName:server,mode:"form",message:String(params.message??""),requestedSchema:object(params.requestedSchema),_meta:null},
    answer:result=>result?.action==="accept"?{action:"accept",content:result.content??null,_meta:null}:closed(result?.action==="decline"?"decline":"cancel"),
  };
}

function questions(params){
  return {
    method:"item/tool/requestUserInput",
    // Codex goes on working beside a question that does not hold its turn, so the thread does not wait on the person (trebellOptional).
    params:{...place(params),...(params.isBlocking===false?{trebellOptional:true}:{}),questions:list(params.questions).map((question,index)=>({
      id:text(question?.id)||`q${index+1}`,header:text(question?.header),question:text(question?.question)||text(question?.header)||"Your answer",required:true,
      ...(list(question?.options).length&&question.isOther===false?{allowCustomAnswer:false}:{}),...(question?.isSecret?{secret:true}:{}),
      options:list(question?.options).map(option=>({label:text(option?.label),description:text(option?.description)})).filter(option=>option.label),
    }))},
    answer:result=>({answers:Object.fromEntries(Object.entries(object(result?.answers)).map(([id,value])=>[id,{answers:list(value?.answers).map(String)}]))}),
  };
}

// The older requests name their thread by conversationId and take answers of their own.
const LEGACY_ANSWER={accept:"approved",acceptForSession:"approved_for_session"};
const legacyAnswer=decision=>({decision:LEGACY_ANSWER[decision]??{denied:{rejection:"rejected by user"}}});

/**
 * One request of Codex's as the new UI is asked it: {method, params, answer(result)}, where answer gives what Codex gets. null for one the
 * server has no card for. verify: see prompt.
 */
export const codexWindowRequest=request=>asCard(windowRequest(request));
function windowRequest({method,params={}}){
  switch(method){
    case "item/commandExecution/requestApproval":return approval(params,command(params),decision=>({decision}));
    case "item/fileChange/requestApproval":return approval(params,changes(params),decision=>({decision}));
    case "execCommandApproval":return approval(params,command(params),legacyAnswer);
    case "applyPatchApproval":return approval(params,changes(params),legacyAnswer);
    case "item/permissions/requestApproval":{
      const access=accessWords(params.permissions);
      return approval(params,{trebellTitle:"Additional access requested",...(params.reason?{reason:text(params.reason)}:{}),trebellAccess:access.length?access:["Access that Codex does not name"],toolCall:callOf(params,"other",access.join(", "))},
        decision=>({permissions:decision==="decline"?{}:object(params.permissions),scope:decision==="acceptForSession"?"session":"turn"}));
    }
    case "item/tool/requestUserInput":return questions(params);
    case "mcpServer/elicitation/request":return isCodexToolCallApproval({method,params})?toolApproval(params):prompt(params);
    default:return null;
  }
}
/**
 * A step that Codex's own reviewer refused (item/autoApprovalReview/completed), as a card the person can allow it on after all. Codex does
 * not wait for this answer: its turn goes on without the step, and a yes lets it try again. The notice right above says that it was refused
 * and why, so the card only asks.
 */
export function codexDenial({threadId,turnId,targetItemId,action={}}){
  const step=guardianActionSummary(action),access=accessWords(action.permissions);
  return approvalCard({
    threadId,...(turnId?{turnId:text(turnId)}:{}),trebellTitle:"Let Codex do it anyway?",trebellOptional:true,command:step,...(access.length?{trebellAccess:access}:{}),...(action.cwd?{cwd:text(action.cwd)}:{}),
    toolCall:{toolCallId:text(targetItemId)||"codex",kind:"other",title:step},approvalOptions:[{decision:"decline",label:"Leave it refused"},{decision:"accept",label:"Allow anyway"}],
  });
}
/** The questions of a message Codex sent on its way (request_user_input_async), as a question card asks them: a title and its choices. */
export const codexMessageQuestions=item=>item?.type==="agentMessage"?list(item.questions).filter(question=>text(question?.title)).map((question,index)=>({
  id:`q${index+1}`,header:"",question:text(question.title),required:true,options:list(question.options).map(text).filter(Boolean).map(label=>({label,description:""})),
})):[];
/** What Codex gets for a request nobody will answer: the turn was stopped, or its card could not be shown. */
export function codexUnanswered({method,params={}}){
  const request=codexWindowRequest({method,params});
  return request?request.answer(method==="mcpServer/elicitation/request"?{action:"cancel"}:{decision:"decline",answers:{}}):null;
}
