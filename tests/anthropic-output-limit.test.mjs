import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { anthropicManager } from "./anthropic-fixture.mjs";

test("an Anthropic model is asked for at most its own output limit from Anthropic's model list",async()=>{
  const root=mkdtempSync(join(tmpdir(),"trebell-anthropic-output-limit-"));
  try{
    const models=[{type:"model",id:"claude-haiku-4-5-20251001",max_input_tokens:200000,max_tokens:64000},{type:"model",id:"claude-haiku-5-5",max_input_tokens:1000000,max_tokens:128000}];
    const {manager,bodies}=anthropicManager(root,{models});
    // Before the list is read nothing is known, and the request goes as asked.
    await manager.turn("anthropic",{model:"claude-haiku-4-5-20251001",messages:[{role:"user",content:"hi"}],tools:[],maxOutputTokens:65536});
    assert.equal(bodies.at(-1).max_tokens,65536);
    const catalog=await manager.models("anthropic");assert.deepEqual(catalog.models,["claude-haiku-4-5-20251001","claude-haiku-5-5"]);
    await manager.turn("anthropic",{model:"claude-haiku-4-5-20251001",messages:[{role:"user",content:"hi"}],tools:[],maxOutputTokens:65536});
    assert.equal(bodies.at(-1).max_tokens,64000,"the action cap of 65,536 is more than this model writes");
    await manager.turn("anthropic",{model:"claude-haiku-5-5",messages:[{role:"user",content:"hi"}],tools:[],maxOutputTokens:65536});
    assert.equal(bodies.at(-1).max_tokens,65536,"a model that takes more keeps the turn's cap");
    await manager.turn("anthropic",{model:"claude-haiku-4-5-20251001",messages:[{role:"user",content:"hi"}],tools:[],maxOutputTokens:2048});
    assert.equal(bodies.at(-1).max_tokens,2048);
    // A key check reads the same list (checkKey), so a key typed in Settings makes the limits known too.
    const fresh=anthropicManager(mkdtempSync(join(tmpdir(),"trebell-anthropic-output-limit-check-")),{models});
    await fresh.manager.checkKey("anthropic","an-typed-fixture-key");
    await fresh.manager.turn("anthropic",{model:"claude-haiku-4-5-20251001",messages:[{role:"user",content:"hi"}],tools:[],maxOutputTokens:65536});
    assert.equal(fresh.bodies.at(-1).max_tokens,64000);
  }finally{rmSync(root,{recursive:true,force:true})}
});
