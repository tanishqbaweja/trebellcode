import test from "node:test";
import assert from "node:assert/strict";
import { elicitationResult, frameIssues } from "../src/ui-protocol/index.mjs";

// The method's reply has no source field. ACP omits content on a negative answer; the other agent adapters
// use null. Neither a negative action carrying values nor an acceptance without an explicit result is a form answer.
test("WIRE-REQUEST-01: a typed form answer and both protocols' negative replies match the wire checker",()=>{
  const check=result=>frameIssues({id:"agent-form",result},{from:"window",method:"mcpServer/elicitation/request"});
  for(const action of ["decline","cancel"]){
    for(const result of [{action,_meta:null},{action,content:null,_meta:null}]){
      assert.deepEqual(check(result),[]);
      assert.deepEqual(elicitationResult.parse(result),result);
    }
    assert.ok(check({action,content:{unexpected:true},_meta:null}).length);
  }
  assert.ok(check({action:"accept",_meta:null}).length);
  assert.deepEqual(check({action:"accept",content:null,_meta:{persist:"session"}}),[]);
  assert.deepEqual(check({action:"accept",content:{threshold:12,names:["docs"],draft:false},_meta:null}),[]);
});
