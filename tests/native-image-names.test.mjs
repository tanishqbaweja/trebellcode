import test from "node:test";
import assert from "node:assert/strict";
import { NativeAgentSession } from "../src/native-agent-session.mjs";
import { NATIVE_PROMPT_PROVENANCE } from "../src/native-request-metrics.mjs";

const IMAGE_DATA="iVBORw0KGgo=";

test("each image attached to a Native message reaches the model after a line with its file name",async()=>{
  const requests=[];
  const session=new NativeAgentSession({provider:"anthropic",model:"claude-haiku-5-5",providerTurn:async request=>{requests.push({...request,messages:request.messages.slice()});return {id:"r1",provider:"anthropic",model:"claude-haiku-5-5",text:"Seen.",toolCalls:[],usage:{}}},executeTool:async()=>""});
  await session.start({model:"claude-haiku-5-5"});
  const image=(path,mimeType="image/png")=>Object.defineProperty({type:"image",mimeType,data:IMAGE_DATA},Symbol.for("trebell.prompt.image-path"),{value:path,enumerable:false});
  await session.prompt([{type:"text",text:"Which number is in each image?"},image("H:\\home\\attachments\\1793642184063-08e3c13c-number-png.png"),image("H:\\home\\attachments\\1793642185000-0a1b2c3d-photo.jpg","image/jpeg"),{type:"image",mimeType:"image/png",data:IMAGE_DATA}]);
  const content=requests[0].messages.at(-1).content;
  assert.deepEqual(content.map(part=>part.type==="text"?part.text:part.type),[
    "Which number is in each image?",
    '[Image attachment "number-png.png" at H:\\home\\attachments\\1793642184063-08e3c13c-number-png.png]',"image_url",
    '[Image attachment "photo.jpg" at H:\\home\\attachments\\1793642185000-0a1b2c3d-photo.jpg]',"image_url",
    "image_url",
  ]);
  // The person's own words are still only what they typed.
  assert.deepEqual(requests[0].messages.at(-1)[NATIVE_PROMPT_PROVENANCE].userParts,["Which number is in each image?"]);
});
