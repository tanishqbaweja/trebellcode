import test from "node:test";
import assert from "node:assert/strict";
import { distinctNames } from "../src/choice-names.mjs";

test("REQUEST-QUESTION-01, REQUEST-FORM-01: only choices that read the same and answer differently show what they answer with",()=>{
  const names=options=>distinctNames(options).map(option=>option.label),plain=[{label:"Yes"},{label:"No",value:"n"}];
  assert.equal(distinctNames(plain),plain);
  assert.deepEqual(names([{label:"Production",value:"eu-1"},{label:"Production",value:"us-1"},{label:"Staging",value:"test"}]),["Production (eu-1)","Production (us-1)","Staging"]);
  // Their own lines tell them apart already, and two that give the same answer are one choice.
  assert.deepEqual(names([{label:"Production",value:"eu-1",description:"Europe"},{label:"Production",value:"us-1",description:"America"}]),["Production","Production"]);
  assert.deepEqual(names([{label:"Yes",value:"y"},{label:"Yes",value:"y"}]),["Yes","Yes"]);
  // One that answers with its own name keeps it.
  assert.deepEqual(names([{label:"main"},{label:"main",value:"refs/heads/main"}]),["main","main (refs/heads/main)"]);
});
