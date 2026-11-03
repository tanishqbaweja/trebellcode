import { createSharedToolGateway } from "./shared-tool-gateway.mjs";
import { platformToolDefinition } from "./platform-tool-catalog.mjs";
import { ADVANCED_REPOSITORY_TOOL_NAMES, advancedRepositoryToolDefinition, invokeRepositoryTool, parseRepositoryToolArguments, repositoryToolHandlers, repositoryToolInputJsonSchema } from "./repository-tool-catalog.mjs";
import { normalizeRepositoryWorkspacePath } from "./native-workspace-path.mjs";
import { formatRepositorySearchResult } from "./repository-search-format.mjs";

function baseContext(value,call){
  if(typeof value==="function")return value(call)||{};
  return value&&typeof value==="object"?value:{};
}

const NOT_RUN="Not run: nothing was done, so it is safe to try again.";
// A call to an MCP server whose connection is gone never reached it (the MCP client, Trebell's broker and its stdio transport each
// refuse before anything is sent), so it did not run: the error says so in words, and the gateway reports it not run (notRun).
const NOT_CONNECTED=/^(?:Not connected|Native MCP server is not connected\.|MCP stdio transport is not connected\.)$/;
function notConnectedMcpCall(error,call){
  if(!NOT_CONNECTED.test(String(error?.message||"")))return null;
  const raw=call.definition?.rawDefinition,server=String(raw?.serverName||raw?.target?.rawDefinition?.serverName||"").trim();
  return Object.assign(new Error(`Not run: the MCP server ${server?`"${server}" `:""}is not connected, so the call never reached it. Nothing was done, and it is safe to try again once the server is connected.`,{cause:error}),{notRun:true});
}

function repositoryArguments(root,value={}){
  const args=value&&typeof value==="object"&&!Array.isArray(value)?{...value}:{};
  if(typeof args.path==="string")args.path=normalizeRepositoryWorkspacePath(root,args.path);
  return args;
}

export function createNativeToolExecutor({
  contextEngine=null,root=null,io=null,knowledgeService=null,environmentId=null,
  repository=true,discoverRepositoryTools=null,directTool=null,outputStore=null,mcpBroker=null,executeShared=null,confirm=null,environment=process.env,onEvent=null,policyContext={},projectAvailable=null,
  attachedSource=null,
}={}){
  const repositoryHandlers=repository&&contextEngine&&root?repositoryToolHandlers({contextEngine,root,io,knowledgeService,environmentId}):null;
  // A repository call's capability and arguments, checked against its input schema, or null for another tool. The gateway runs it before
  // asking for approval (a call that cannot run is never put to the person) and again to execute.
  const repositoryCall=call=>{
    if(call.definition?.source==="repository"){
      if(!repositoryHandlers)throw new Error("Repository intelligence is unavailable without an active Context Engine workspace.");
      if(advancedRepositoryToolDefinition(call.name))throw new Error("Advanced Native repository capabilities must be called through trebell_repo/invoke after discovery.");
      return {definition:call.definition.rawDefinition,args:parseRepositoryToolArguments(call.definition.rawDefinition,repositoryArguments(root,call.arguments||{}))};
    }
    if(call.definition?.source==="repository-invoke"){
      if(!repositoryHandlers)throw new Error("Repository intelligence is unavailable without an active Context Engine workspace.");
      const requested=String(call.arguments?.name||"").trim(),definition=advancedRepositoryToolDefinition(requested);
      // A tool the session offers on its own (directTool names it) is pointed at, so the model calls it instead of giving up on it.
      const direct=definition?null:directTool?.(requested);if(direct)throw new Error(requested+" is not a repository capability: it is a tool of its own, "+direct.shown+", which is already available. Call "+direct.shown+" itself with these arguments, not through trebell_repo/invoke.");
      if(!definition)throw new Error("Unknown or non-advanced repository capability: "+(requested||"missing")+". Valid capabilities: "+ADVANCED_REPOSITORY_TOOL_NAMES.join(", ")+".");
      const requestedArguments=repositoryArguments(root,call.arguments?.arguments||{});
      // Return the full input schema with the validation error so a wrong direct invoke self-corrects in one
      // retry instead of needing a separate discover round trip.
      try{return {definition,args:parseRepositoryToolArguments(definition,requestedArguments)}}
      catch(error){throw new Error((error?.message||String(error))+"\nInput schema for "+definition.name+": "+JSON.stringify(repositoryToolInputJsonSchema(definition)),{cause:error})}
    }
    return null;
  };
  const gateway=createSharedToolGateway({
    confirm,environment,onEvent,
    validate:call=>{repositoryCall(call)},
    resolveDefinition:(namespace,name,call)=>mcpBroker?.invocationDefinition?.(namespace,name,call?.arguments||{})||mcpBroker?.toolDefinition?.(namespace,name)||platformToolDefinition(namespace,name),
    contextForCall:(call,override={})=>{
      const base=baseContext(policyContext,call);
      return {...base,workspace:override.workspace??base.workspace??root??null,projectAvailable:override.projectAvailable??base.projectAvailable??(projectAvailable==null?Boolean(root):Boolean(projectAvailable)),...override};
    },
    execute:async call=>{
      // attachedSource(name, arguments): what a read_source or a search_code of a file attached to the thread asks for, read where the
      // file is (the relay's list of the thread's attachments), else null. Without it (the benchmark runner) both read the project.
      if(typeof attachedSource==="function"&&call.namespace==="trebell_repo"&&(call.name==="read_source"||call.name==="search_code")){
        const read=await attachedSource(call.name,call.arguments||{});if(read)return formatRepositorySearchResult(call.name,read)??read;
      }
      const repositoryInvocation=repositoryCall(call);
      if(repositoryInvocation){
        const result=await invokeRepositoryTool(repositoryHandlers,repositoryInvocation.definition,repositoryInvocation.args);
        // Search results reach the model grouped by file, each path once, instead of as one JSON record per hit.
        return formatRepositorySearchResult(repositoryInvocation.definition.name,result)??result;
      }
      if(call.definition?.source==="repository-discovery"){
        if(typeof discoverRepositoryTools!=="function")throw new Error("Repository tool discovery is unavailable.");
        return await discoverRepositoryTools(call.arguments||{});
      }
      if(call.namespace==="trebell_output"){
        if(!outputStore)throw new Error("Trebell output store is unavailable.");
        return await outputStore.execute(call);
      }
      if(["mcp","mcp-discovery","mcp-invoke"].includes(call.definition?.source)){
        if(!mcpBroker)throw new Error("Native MCP broker is unavailable.");
        try{return await mcpBroker.call({namespace:call.namespace,name:call.name,arguments:call.arguments||{},signal:call.signal||null})}
        catch(error){throw notConnectedMcpCall(error,call)||error}
      }
      if(typeof executeShared!=="function")throw new Error(`No Native executor is connected for ${call.namespace}/${call.name}.`);
      return await executeShared(call);
    },
  });
  // A call that did not run (notRun) is told so in words alone, which say it is safe to try again: the model repeats a result's field
  // names to the person.
  const executor=async(call,context={})=>{
    const detailed=await gateway.invoke(call,context);
    if(!detailed.success&&detailed.notRun===true)return {success:false,error:detailed.error||NOT_RUN};
    return detailed.success?detailed.result:{success:false,error:detailed.error||"Tool execution failed.",decision:detailed.decision,confirmationRequired:Boolean(detailed.confirmationRequired),uncertain:Boolean(detailed.uncertain),retrySafe:Boolean(detailed.retrySafe)};
  };
  executor.invokeDetailed=(call,context={})=>gateway.invoke(call,context);
  executor.authorize=(call,context={})=>gateway.authorize(call,context);
  executor.gateway=gateway;
  return executor;
}
