import { EventEmitter } from "node:events";
import spawn from "cross-spawn";
import { agentLogExcerpt, extendAgentLog } from "./agent-log.mjs";
import { createRunTemp } from "./acp-runtime-temp.mjs";
import { placedCommand } from "./command-on-path.mjs";
import { readNdjsonLines } from "./ndjson-lines.mjs";

const DEFAULT_TIMEOUT_MS=180_000;
// The kinds of dropped message a connection warns about, at most, and the length of the reason each warning gives.
const DROPPED_KINDS_LIMIT=64,DROPPED_REASON_MAX_CHARS=300;
// How long an agent whose output ended has to exit before the connection ends without its exit status. An agent that closes its
// output but keeps running can answer nothing more, and its waiting requests (a prompt has no timer) would wait for good.
const OUTPUT_END_GRACE_MS=1000;

function processError(command,error){
  const detail=error instanceof Error?error.message:String(error);
  return new Error(`Could not start ACP runtime '${command}': ${detail}`);
}
// processExit: how the process ended and its log excerpt, for what started it to say in plain words (acp-start-exit.mjs).
function processExitError(code,signal,stderr,environment){
  const base=`ACP runtime exited code=${code} signal=${signal}`;
  const detail=agentLogExcerpt(stderr,environment);
  return Object.assign(new Error(detail?base+"\n"+detail:base),{processExit:{code,signal,excerpt:detail}});
}
// The agent closed its output and kept running: nothing it sends can reach Trebell any more, so the connection ends as an exit does.
function outputEndedError(stderr,environment){
  const base="ACP runtime closed its output but kept running, so its answers can no longer reach Trebell";
  const detail=agentLogExcerpt(stderr,environment);
  return Object.assign(new Error(detail?base+"\n"+detail:base),{code:"ACP_OUTPUT_ENDED"});
}

// A JSON-RPC error keeps its code and data. Agents put the useful text in data.message (or in
// data itself) and a generic "Internal error" in message, so the detail wins.
export function acpRequestError(error){
  const data=error?.data;
  const message=(data&&typeof data==="object"&&typeof data.message==="string"&&data.message.trim())
    ||(typeof data==="string"&&data.trim())
    ||String(error?.message||"").trim()
    ||JSON.stringify(error);
  return Object.assign(new Error(message),{code:error?.code,...(data!==undefined?{data}:{})});
}

function directoriesParam(list){
  const directories=(Array.isArray(list)?list:[]).map(item=>String(item||"").trim()).filter(Boolean);
  return directories.length?{additionalDirectories:directories}:{};
}

export function defaultAcpClientCapabilities(){
  return {
    fs:{readTextFile:true,writeTextFile:true},
    terminal:true,
    auth:{terminal:true},
    plan:{},
    session:{compaction:{},notices:{},tokenUsage:{}},
    elicitation:{form:{},url:{}},
  };
}

/** Lightweight ACP v1 JSON-RPC/NDJSON client used by Cursor, Grok, Antigravity and OpenCode. */
export class AcpClient extends EventEmitter{
  // runTempRoot: start the process with TEMP/TMP (TMPDIR) pointing at its own folder under this
  // root and delete the folder once the process is gone (Antigravity's PyInstaller unpack).
  constructor({command,args=[],cwd=process.cwd(),env=process.env,onRequest=null,onStderr=null,timeoutMs=DEFAULT_TIMEOUT_MS,spawnProcess=null,runTempRoot=null}={}){
    super();
    this.command=command;
    this.args=[...args];
    this.cwd=cwd;
    this.env={...env};
    this.onRequest=onRequest;
    this.onStderr=onStderr;
    this.timeoutMs=timeoutMs;
    this.spawnProcess=spawnProcess;
    this.runTempRoot=runTempRoot;
    this.runTemp=null;
    this.runTempRemoval=null;
    this.nextId=1;
    this.pending=new Map();
    this.child=null;
    this.stdoutReader=null;
    this.started=false;
    this.closed=false;
    this.stderrTail="";
    this.terminationError=null;
    // Each kind of message dropped on this connection, by method and reason, so it is warned about once.
    this.droppedKinds=new Set();
  }

  async start(){
    if(this.started)return this;
    if(!this.command)throw new Error("ACP command is required");
    if(this.runTempRoot&&!this.runTemp){
      this.runTemp=await createRunTemp(this.runTempRoot);
      Object.assign(this.env,this.runTemp.env);
    }
    let child;
    try{
      child=this.spawnProcess
        ?this.spawnProcess({command:this.command,args:this.args,cwd:this.cwd,env:this.env,stdio:["pipe","pipe","pipe"]})
        :spawn(placedCommand(this.command,this.env),this.args,{cwd:this.cwd,env:this.env,windowsHide:true,stdio:["pipe","pipe","pipe"]});
    }catch(error){await this.#removeRunTemp();throw processError(this.command,error)}
    this.child=child;
    this.stdoutReader=readNdjsonLines(child.stdout,line=>{this.#handleLine(line).catch(error=>this.#dropped(null,error))},{onEnd:()=>this.#outputEnded(child)});
    child.stderr?.on("data",chunk=>{
      const text=String(chunk);
      this.stderrTail=extendAgentLog(this.stderrTail,text);
      this.emit("stderr",text);
      try{this.onStderr?.(text)}catch{}
    });
    child.on("error",error=>this.#terminate(processError(this.command,error)));
    child.on("close",(code,signal)=>{this.#terminate(processExitError(code,signal,this.stderrTail,this.env));void this.#removeRunTemp()});
    await new Promise((resolve,reject)=>{
      let settled=false;
      const done=()=>{if(settled)return;settled=true;cleanup();resolve()};
      const fail=error=>{if(settled)return;settled=true;cleanup();reject(processError(this.command,error))};
      const cleanup=()=>{child.off("spawn",done);child.off("error",fail)};
      child.once("spawn",done);
      child.once("error",fail);
    }).catch(async error=>{await this.#removeRunTemp();throw error});
    this.started=true;
    if(this.closed)throw this.terminationError||new Error("ACP runtime exited during startup");
    return this;
  }

  // timeoutMs Infinity arms no timer: a prompt runs until the agent answers, the user cancels
  // or the process exits.
  request(method,params={},timeoutMs=this.timeoutMs){
    if(!this.child||this.closed)return Promise.reject(this.terminationError||new Error("ACP runtime is not connected"));
    const id=this.nextId++;
    this.#write({jsonrpc:"2.0",id,method,params});
    return new Promise((resolve,reject)=>{
      const timer=timeoutMs===Infinity?null:setTimeout(()=>{
        if(!this.pending.delete(id))return;
        reject(new Error(`${method} timed out`));
      },Math.max(1000,Number(timeoutMs)||this.timeoutMs));
      this.pending.set(id,{resolve,reject,timer,method});
    });
  }

  notify(method,params={}){
    if(!this.child||this.closed)return;
    this.#write({jsonrpc:"2.0",method,params});
  }

  async initialize({name="trebell-code",title="Trebell Code",version="0.0.0",capabilities=null,meta=null,timeoutMs=30_000}={}){
    return this.request("initialize",{
      protocolVersion:1,
      clientInfo:{name,title,version},
      clientCapabilities:capabilities||defaultAcpClientCapabilities(),
      ...(meta?{_meta:meta}:{}),
    },timeoutMs);
  }

  // additionalDirectories (ACP) grants the agent folders beyond cwd; it goes on new, load and resume alike.
  createSession({cwd=this.cwd,mcpServers=[],additionalDirectories=[]}={}){return this.request("session/new",{cwd,mcpServers,...directoriesParam(additionalDirectories)})}
  loadSession({sessionId,cwd=this.cwd,mcpServers=[],additionalDirectories=[],timeoutMs=90_000}={}){return this.request("session/load",{sessionId,cwd,...directoriesParam(additionalDirectories),mcpServers},timeoutMs)}
  resumeSession({sessionId,cwd=this.cwd,mcpServers=[],additionalDirectories=[],timeoutMs=90_000}={}){return this.request("session/resume",{sessionId,cwd,...directoriesParam(additionalDirectories),mcpServers},timeoutMs)}
  listSessions(params={}){return this.request("session/list",params)}
  forkSession({sessionId,cwd=this.cwd,mcpServers=[]}={}){return this.request("session/fork",{sessionId,cwd,mcpServers})}
  closeSession(sessionId,{timeoutMs=5000}={}){return this.request("session/close",{sessionId},timeoutMs)}
  setModel(sessionId,modelId,meta=null){return this.request("session/set_model",{sessionId,modelId,...(meta?{_meta:meta}:{})})}
  setMode(sessionId,modeId){return this.request("session/set_mode",{sessionId,modeId})}
  setConfigOption(sessionId,configId,value){return this.request("session/set_config_option",{sessionId,configId,value})}
  prompt(sessionId,prompt,{messageId=null,meta=null}={}){return this.request("session/prompt",{sessionId,prompt,...(messageId?{messageId}:{}),...(meta?{_meta:meta}:{})},Infinity)}
  cancel(sessionId,meta=null){this.notify("session/cancel",{sessionId,...(meta?{_meta:meta}:{})})}
  // A sign-in can wait on the person (a browser login), so its wait is the caller's to set; two minutes unless set.
  authenticate(methodId,{timeoutMs=120_000}={}){return this.request("authenticate",{methodId},timeoutMs)}
  logout(){return this.request("logout",{})}

  async stop(){
    if(this.closed&&!this.child){await this.#removeRunTemp();return}
    this.closed=true;
    for(const [id,pending] of this.pending){clearTimeout(pending.timer);pending.reject(new Error("ACP runtime stopped"));this.pending.delete(id)}
    const child=this.child;
    if(child&&child.exitCode===null){
      if(process.platform==="win32"&&child.pid){
        // Kill the whole Windows process tree while the launcher PID is still
        // alive. Killing only the launcher first can orphan helper processes.
        await new Promise(resolve=>{
          let settled=false;const done=()=>{if(settled)return;settled=true;resolve()};
          try{const killer=spawn(placedCommand("taskkill"),["/PID",String(child.pid),"/T","/F"],{windowsHide:true,stdio:"ignore"});killer.once("exit",done);killer.once("error",done);setTimeout(done,3000).unref?.()}catch{done()}
        });
      }else{
        try{child.kill("SIGTERM")}catch{}
        await Promise.race([new Promise(resolve=>child.once("exit",resolve)),new Promise(resolve=>setTimeout(resolve,1200))]).catch(()=>{});
        if(child.exitCode===null)try{child.kill("SIGKILL")}catch{}
      }
    }
    try{this.stdoutReader?.close()}catch{}this.stdoutReader=null;
    try{child?.stdin?.destroy()}catch{}try{child?.stdout?.destroy()}catch{}try{child?.stderr?.destroy()}catch{}
    this.child=null;
    await this.#removeRunTemp();
  }

  // Removes the run folder once. The exit handler often starts the removal while the killed tree still holds its files;
  // stop() then waits for that same removal, so a stopped client has left nothing behind.
  #removeRunTemp(){
    if(this.runTemp){const runTemp=this.runTemp;this.runTemp=null;this.runTempRemoval=runTemp.remove()}
    return this.runTempRemoval||Promise.resolve();
  }

  #write(message){
    if(!this.child?.stdin?.writable)throw new Error("ACP runtime stdin is unavailable");
    this.child.stdin.write(JSON.stringify(message)+"\n");
  }

  async #handleLine(line){
    const raw=String(line||"").trim();
    if(!raw)return;
    let message;
    try{message=JSON.parse(raw)}catch{
      this.#warn({message:"ACP stdout contained non-JSON output",raw:raw.slice(0,4000)});
      return;
    }
    // A JSON-RPC message is an object: null (which threw here), a number, a string or an array is none.
    if(!message||typeof message!=="object"||Array.isArray(message)){
      this.#warn({message:"ACP stdout contained JSON that is not a JSON-RPC message",raw:raw.slice(0,4000)});
      return;
    }
    if(Object.prototype.hasOwnProperty.call(message,"id")&&!message.method){
      const pending=this.pending.get(message.id);
      if(!pending)return;
      this.pending.delete(message.id);clearTimeout(pending.timer);
      if(message.error)pending.reject(acpRequestError(message.error));
      else pending.resolve(message.result);
      return;
    }
    if(message.method&&Object.prototype.hasOwnProperty.call(message,"id")){
      try{
        if(!this.onRequest)throw Object.assign(new Error(`Unsupported ACP client request: ${message.method}`),{code:-32601});
        const result=await this.onRequest(message.method,message.params||{},message);
        this.#write({jsonrpc:"2.0",id:message.id,result:result??{}});
      }catch(error){
        try{this.#write({jsonrpc:"2.0",id:message.id,error:{code:Number(error?.code)||-32000,message:error instanceof Error?error.message:String(error)}})}catch{}
      }
      return;
    }
    if(message.method){
      this.#dispatch("notification",{method:message.method,params:message.params||{}},message.method);
      if(message.method==="session/update")this.#dispatch("sessionUpdate",message.params||{},message.method);
    }
  }

  // A listener that throws on a notification (an update in a newer or unexpected shape) drops that one notification, and the client
  // reads on. The throw was an unhandled rejection, which ends a Trebell server.
  #dispatch(event,payload,method){
    try{this.emit(event,payload)}catch(error){this.#dropped(method,error)}
  }

  // Each kind of drop is warned about once per connection, by method and reason, with the reason bounded and none of the message's
  // values: an agent repeats a shape it sends on every update. A message of no known method is one that failed before its dispatch.
  // dropped marks the warning as one about a message Trebell let go, which the relay keeps in the thread's trace.
  #dropped(method,error){
    const name=String(method??"").replace(/\s+/g," ").trim().slice(0,100)||null;
    const detail=agentLogExcerpt(String(error instanceof Error?error.message:error).replace(/\s+/g," "),this.env);
    const reason=detail.length>DROPPED_REASON_MAX_CHARS?detail.slice(0,DROPPED_REASON_MAX_CHARS-3)+"...":detail||"unknown error";
    const key=(name||"")+"\n"+reason;
    if(this.droppedKinds.has(key)||this.droppedKinds.size>=DROPPED_KINDS_LIMIT)return;
    this.droppedKinds.add(key);
    this.#warn({message:`Dropped an ACP ${name?name+" notification":"message"} that Trebell could not handle: ${reason}`,method:name,reason,dropped:true});
  }

  #warn(warning){try{this.emit("protocolWarning",warning)}catch{}}

  // The agent's output ended. An agent that exits closes it first, and its exit then ends the connection with its status; one still
  // running once OUTPUT_END_GRACE_MS has passed ends it here, so its waiting requests fail instead of waiting for good.
  #outputEnded(child){
    if(this.closed||this.child!==child)return;
    const timer=setTimeout(()=>{if(this.child===child&&child.exitCode==null&&child.signalCode==null)this.#terminate(outputEndedError(this.stderrTail,this.env))},OUTPUT_END_GRACE_MS);
    timer.unref?.();
  }

  #terminate(error){
    if(this.closed)return;
    this.terminationError=error;
    this.closed=true;
    for(const [id,pending] of this.pending){clearTimeout(pending.timer);pending.reject(error);this.pending.delete(id)}
    this.emit("terminated",error);
  }
}
