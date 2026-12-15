// The thread store bounds every array it writes at 10,000 entries (AgentThreadStore's redaction bound), cutting what passes it from the
// end. Text segments are items of their turn (docs/ui-spec/15-wire.md WIRE-SEGMENT-01), so a turn that fits the bound without them could
// pass it with them and lose its last items, its reply among them, which every reader of the thread reads. The store drops a turn's
// segments first (src/text-segments.mjs itemsWithinBound), so a turn keeps every item of its own.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AgentThreadStore } from "../src/agent-thread-store.mjs";
import { isTextSegment, storedTextSegment } from "../src/text-segments.mjs";

const BOUND=10_000;

async function storeOn(t){
  const root=await mkdtemp(join(tmpdir(),"trebell-segment-bound-")),env={...process.env,TREBELL_HOME:join(root,"home")};
  const store=new AgentThreadStore(env);
  t.after(async()=>{store.close();await rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100})});
  return {store,env};
}
const call=index=>({type:"dynamicToolCall",id:"call-"+index,namespace:"trebell_workspace",tool:"read_file",arguments:{path:"src/a.js"},status:"completed",success:true});

test("a turn just under the store's 10,000-item bound without its segments keeps every item of its own, its reply last, once its segments pass the bound",async t=>{
  const {store,env}=await storeOn(t),thread=store.create({runtime:"native",cwd:"/work",providerSessionId:"native-bound"}),turnId="turn-bound";
  // The person's message, 9,997 tool calls and the reply make 9,999 items, one under the bound; a commentary segment before every
  // 1,000th call and the final segment before the reply make 11 more, 10,010 in all.
  const items=[];let number=0;
  for(let index=0;index<9_997;index++){
    if(index%1_000===0)items.push(storedTextSegment({turnId,number:++number,phase:"commentary",text:`Reading files ${index} to ${index+999}.`}));
    items.push(call(index));
  }
  items.push(storedTextSegment({turnId,number:++number,phase:"final",text:"Read every file.",reply:{itemId:`assistant-${turnId}`,offset:0}}));
  store.addTurn(thread.id,{id:turnId,inputText:"Read every file under src.",items});
  // The reply is stored last, as the relay stores it when the turn ends (keepTurnReply).
  store.addItem(thread.id,turnId,{type:"agentMessage",id:`assistant-${turnId}`,text:"Read every file.",phase:null,memoryCitation:null,delivery:null,questions:null});
  const own=[`user-${turnId}`,...Array.from({length:9_997},(_,index)=>"call-"+index),`assistant-${turnId}`];
  // The store's own copy, and the thread as a store opened afterwards reads it from sqlite.
  const reopened=new AgentThreadStore(env);let fromDisk;try{fromDisk=reopened.get(thread.id)}finally{reopened.close()}
  for(const read of [store.get(thread.id),fromDisk]){
    const stored=read.turns[0].items;
    assert.equal(stored.length,BOUND,"the turn fills the bound");
    assert.deepEqual(stored.filter(item=>!isTextSegment(item)).map(item=>item.id),own,"every item of the turn's own is kept, in order");
    assert.equal(stored.at(-1).id,`assistant-${turnId}`,"the reply is the turn's last item");
    // The one segment the bound leaves room for is the final one, which holds the reply.
    assert.deepEqual(stored.filter(isTextSegment).map(item=>item.id),[`segment-${turnId}-${number}`]);
  }
});

test("a turn within the bound keeps every segment, and one whose own items pass it is cut at the bound as before",async t=>{
  const {store}=await storeOn(t),thread=store.create({runtime:"native",cwd:"/work",providerSessionId:"native-bound"});
  const small=[storedTextSegment({turnId:"turn-small",number:1,phase:"commentary",text:"Reading."}),call(0),storedTextSegment({turnId:"turn-small",number:2,phase:"final",text:"Done.",reply:{itemId:"assistant-turn-small",offset:0}})];
  store.addTurn(thread.id,{id:"turn-small",inputText:"Read a.js.",items:small});
  assert.deepEqual(store.get(thread.id).turns[0].items.map(item=>item.id),["user-turn-small","segment-turn-small-1","call-0","segment-turn-small-2"]);
  const many=[storedTextSegment({turnId:"turn-many",number:1,phase:"commentary",text:"Reading."}),...Array.from({length:BOUND+5},(_,index)=>call(index))];
  store.addTurn(thread.id,{id:"turn-many",inputText:"Read everything.",items:many});
  const stored=store.get(thread.id).turns[1].items;
  assert.equal(stored.length,BOUND);assert.equal(stored.some(isTextSegment),false);
  assert.deepEqual([stored[0].id,stored.at(-1).id],["user-turn-many","call-"+(BOUND-2)],"the turn's own items are cut from the end, as before segments");
});
