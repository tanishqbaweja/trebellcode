// What the Anthropic lane's tests share: a provider manager on Anthropic whose fetch answers as Anthropic does and keeps each
// request body it was sent.
import { ProviderManager } from "../src/provider-manager.mjs";

export const reply=(body,text="ok",usage={input_tokens:3,output_tokens:2})=>Response.json({id:"msg-"+Math.random().toString(16).slice(2),type:"message",role:"assistant",model:body.model,content:[{type:"text",text}],stop_reason:"end_turn",usage});
export function anthropicManager(root,{models=null,onBody=()=>{},answer=reply}={}){
  const bodies=[];
  const manager=new ProviderManager({env:{TREBELL_HOME:root},fetchFn:async(url,init={})=>{
    if(String(url).endsWith("/v1/models"))return Response.json({data:models||[]});
    const body=JSON.parse(String(init.body||"{}"));bodies.push(body);onBody(body);return answer(body);
  }});
  manager.setKey("anthropic","an-fixture-key");
  return {manager,bodies};
}
export const lastText=body=>body.messages.at(-1).content.filter(block=>block.type==="text").map(block=>block.text).join("\n");
export const systemText=body=>Array.isArray(body.system)?body.system.map(block=>block.text).join(""):body.system;
