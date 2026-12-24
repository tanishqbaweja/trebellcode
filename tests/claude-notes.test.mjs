// What a Claude Code turn leaves for the person to know (src/claude-notes.mjs): that another model answered, and that Fast was not used.
import test from "node:test";
import assert from "node:assert/strict";
import { claudeModelName, claudeNormalSpeedNote, claudeOtherModelNote } from "../src/claude-notes.mjs";

test("CONV-NOTICE-01: a turn another model answered says which one did and which was picked, and one the picked model answered says nothing, however its id is written",()=>{
  assert.equal(claudeOtherModelNote({picked:"claude-opus-5-5",runs:"claude-opus-5-5",answered:"claude-sonnet-5-20260929"}),"Claude Sonnet 5 answered here, not Claude Opus 5.5. Claude Code changed the model by itself.");
  assert.equal(claudeOtherModelNote({picked:"opus",runs:"claude-opus-5-5",answered:"claude-sonnet-5"}),"Claude Sonnet 5 answered here, not Claude Opus 5.5. Claude Code changed the model by itself.","a name of Claude Code's own is what the session runs");
  // A company's settings can give the session another model than the one asked for.
  assert.match(claudeOtherModelNote({picked:"claude-opus-5-5",runs:"claude-sonnet-5",answered:"claude-sonnet-5"}),/^Claude Sonnet 5 answered here, not Claude Opus 5\.5\./);
  for(const [picked,answered] of [["claude-opus-5-5","claude-opus-5-5"],["claude-sonnet-5[1m]","claude-sonnet-5-20260929"],["claude-sonnet-5","us.anthropic.claude-sonnet-5-20260929-v1:0"],["anthropic/claude-sonnet-5","claude-sonnet-5@20260929"],["claude-opus-5-5","<synthetic>"],["claude-opus-5-5",null]])assert.equal(claudeOtherModelNote({picked,answered}),"",`${picked} ${answered}`);
  assert.equal(claudeOtherModelNote({picked:null,runs:null,answered:"claude-sonnet-5"}),"","nothing to compare it with");
  assert.deepEqual(["claude-opus-5-5","claude-3-5-haiku-20241022","my-gateway-model"].map(claudeModelName),["Claude Opus 5.5","Claude Haiku 3.5","my-gateway-model"]);
});

test("CONV-NOTICE-01: a turn that ran at normal speed though Fast was picked says so, with the reason Claude Code gives, and one that ran fast or asked no model says nothing",()=>{
  const result=(fields,usage={input_tokens:20,output_tokens:5,speed:"standard"})=>({type:"result",usage,...fields});
  assert.equal(claudeNormalSpeedNote(result({fast_mode_state:"off",fast_mode_disabled_reason:"extra_usage_disabled"})),"This ran at normal speed, not Fast: it needs extra usage, which is turned off for your account.");
  assert.equal(claudeNormalSpeedNote(result({fast_mode_state:"cooldown"})),"This ran at normal speed, not Fast: after a rate limit Claude Code leaves it off for a while.");
  for(const fields of [{fast_mode_state:"off"},{fast_mode_state:"off",fast_mode_disabled_reason:"unknown"},{fast_mode_state:"off",fast_mode_disabled_reason:"a_later_reason"}])assert.equal(claudeNormalSpeedNote(result(fields)),"This ran at normal speed, not Fast.","a reason nothing here knows is not made up");
  assert.equal(claudeNormalSpeedNote(result({fast_mode_state:"cooldown"},{input_tokens:20,speed:"fast"})),"","it ran fast and rests only now");assert.equal(claudeNormalSpeedNote(result({fast_mode_state:"on"},{input_tokens:20})),"");
  assert.equal(claudeNormalSpeedNote(result({fast_mode_state:"off"},{input_tokens:0,output_tokens:0,speed:"standard"})),"","a /compact or a command of Claude Code's own");assert.equal(claudeNormalSpeedNote({type:"result",usage:{input_tokens:20}}),"","an earlier Claude Code says nothing of it");
});
