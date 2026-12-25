// Claude Code's own record of its conversations: one file of JSON lines each, in the folder of its project under a profile's settings folder,
// written as Claude Code 2.1.276 writes it. The scripted Claude Code (scripted-claude-sdk.mjs) keeps its turns there, a test adds what the
// person says in a terminal, and Claude Code's real SDK reads and names it. No Claude Code runs.
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import * as realSdk from "@anthropic-ai/claude-agent-sdk";
import { claudeResult } from "./scripted-claude-sdk.mjs";

const linesOf=entries=>entries.map(entry=>JSON.stringify(entry)+"\n").join("");
/** A command as Claude Code keeps it when it is typed. */
export const typedCommand=(name,given="")=>`<command-name>/${name}</command-name>\n<command-message>${name}</command-message>\n<command-args>${given}</command-args>`;

/**
 * options: what a harness world is made with (harness-world.mjs); keep(world) starts the record. answer({message,at}): what a turn waits for.
 * result({at}): more of what a turn's result says, its totals for one.
 */
export function claudeRecord({answer=async()=>{},result=()=>({})}={}){
  const env={},heads=new Map(),reads=[];let world=null,answers=0;
  const fileOf=id=>join(env.CLAUDE_CONFIG_DIR,"projects",world.cwd.replace(/[^a-zA-Z0-9]/g,"-"),id+".jsonl");
  /** Adds messages to a conversation, each [type, content, more], from the time at on and a millisecond apart. Gives their ids. */
  async function write(id,messages,{at=Date.now()}={}){
    const entries=messages.map(([type,content,more={}],index)=>{
      const uuid=more.uuid??randomUUID(),parentUuid=heads.get(id)??null;heads.set(id,uuid);
      return {parentUuid,isSidechain:false,userType:"external",cwd:world.cwd,sessionId:id,version:"2.1.276",type,message:{role:type,content:type==="assistant"&&typeof content==="string"?[{type:"text",text:content}]:content},timestamp:new Date(at+index).toISOString(),...more,uuid};
    });
    await mkdir(join(fileOf(id),".."),{recursive:true});await appendFile(fileOf(id),linesOf(entries));return entries.map(entry=>entry.uuid);
  }
  const turn=async({message,options,emit})=>{
    const at=++answers,uuid=randomUUID(),text=`Done ${at}.`;await answer({message,at});
    await write(options.sessionId??options.resume,[["user",message.message.content,{uuid:message.uuid}],["assistant",text,{uuid}]]);
    emit({type:"assistant",uuid,parent_tool_use_id:null,message:{id:`msg-${at}`,model:"claude-test",content:[{type:"text",text}]}});emit(claudeResult(message,result({at})));
  };
  return {
    options:{env,turn},
    async keep(made){
      world=made;env.CLAUDE_CONFIG_DIR=join(world.root,"claude home");await mkdir(env.CLAUDE_CONFIG_DIR);const {getSessionInfo,getSessionMessages,renameSession}=realSdk;
      Object.assign(world.stand.relay.claudeSdk,{getSessionInfo,getSessionMessages:(...given)=>{reads.push(given[0]);return getSessionMessages(...given)},renameSession});
    },
    /** reads: the conversations whose messages the SDK was asked for. */
    write,reads,
    /** A name given in a terminal, and every name the conversation was given, in order. */
    name:(id,customTitle)=>appendFile(fileOf(id),linesOf([{type:"custom-title",customTitle,sessionId:id}])),
    names:async id=>(await readFile(fileOf(id),"utf8")).split("\n").filter(line=>line.includes("custom-title")).map(line=>JSON.parse(line).customTitle),
  };
}
