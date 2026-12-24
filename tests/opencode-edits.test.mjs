// What an OpenCode edit did to files (src/opencode-edits.mjs), from the metadata OpenCode 1.x and 2 give with a finished call and from the
// call's own input before that, and how its step reads it (docs/ui-spec/03-conversation.md CONV-STEP-01, WIRE-SHAPE-02).
import test from "node:test";
import assert from "node:assert/strict";
import { openCodeChanges } from "../src/opencode-edits.mjs";
import { stepChanges } from "../src/step-changes.mjs";

const shown=(tool,input,metadata,status="completed")=>stepChanges({type:"fileChange",id:"e",status,changes:openCodeChanges(tool,input,metadata)??[]});
const EDIT={filePath:"H:/work/src/slug.js",oldString:"text.toLowerCase()",newString:'text.normalize("NFD").toLowerCase()'};
const DIFF='Index: H:/work/src/slug.js\n===================================================================\n--- H:/work/src/slug.js\n+++ H:/work/src/slug.js\n@@ -3,3 +3,4 @@\n export function slugify(text) {\n-  return text.toLowerCase();\n+  const plain = text.normalize("NFD");\n+  return plain.toLowerCase();\n }\n';

test("CONV-STEP-01, WIRE-SHAPE-02: an OpenCode 1.x edit gives its file, OpenCode's own diff and its lines, and before it is done the lines it asks for",()=>{
  assert.deepEqual(shown("edit",EDIT,{diff:DIFF,filediff:{file:"H:/work/src/slug.js",before:"a\n",after:"b\n",patch:DIFF,additions:2,deletions:1},diagnostics:{}}),[{path:EDIT.filePath,kind:"update",diff:DIFF,added:2,removed:1}]);
  assert.deepEqual(shown("edit",EDIT,{diff:DIFF}),[{path:EDIT.filePath,kind:"update",diff:DIFF,added:2,removed:1}],"a diff alone is counted");
  assert.deepEqual(shown("edit",EDIT,undefined,"inProgress"),[{path:EDIT.filePath,kind:"update",diff:`-${EDIT.oldString}\n+${EDIT.newString}`,added:1,removed:1}]);
  assert.deepEqual(shown("edit",{filePath:"notes.md",oldString:"",newString:"One\nTwo\n"}),[{path:"notes.md",kind:"add",diff:"One\nTwo\n",added:2,removed:0}],"an edit of nothing makes the file");
  assert.deepEqual(shown("write",{filePath:"notes.md",content:"One\n"},{filepath:"notes.md",exists:false}),[{path:"notes.md",kind:"add",diff:"One\n",added:1,removed:0}]);
  assert.deepEqual(shown("write",{filePath:"notes.md",content:"One\n"},{filepath:"notes.md",exists:true}),[{path:"notes.md",kind:"update"}],"what a write replaced is not known, so no line is counted");
});

test("CONV-STEP-01, WIRE-SHAPE-02: an OpenCode patch names every file it touched with what happened to it and its lines, and one that failed still says which files it was for",()=>{
  const files=[{filePath:"H:/work/a.js",relativePath:"a.js",type:"update",patch:"@@ -1 +1,2 @@\n-one\n+one\n+two\n",additions:2,deletions:1},{filePath:"H:/work/old.js",relativePath:"old.js",type:"delete",patch:"@@ -1 +0,0 @@\n-gone\n",additions:0,deletions:1},{filePath:"H:/work/b.js",movePath:"H:/work/lib/b.js",type:"move",patch:"",additions:0,deletions:0}];
  const patchText="*** Begin Patch\n*** Update File: a.js\n@@\n-one\n+one\n+two\n*** Delete File: old.js\n*** Update File: b.js\n*** Move to: lib/b.js\n*** Add File: new.js\n+first\n*** End Patch";
  assert.deepEqual(shown("apply_patch",{patchText},{files,diff:"…"}).map(({path,kind,movePath,added,removed})=>[path,kind,movePath,added,removed]),[["H:/work/a.js","update",undefined,2,1],["H:/work/old.js","delete",undefined,0,1],["H:/work/b.js","move","H:/work/lib/b.js",0,0]]);
  const two=[{file:"src/a.js",patch:"@@ -1 +1 @@\n-one\n+two\n",additions:1,deletions:1,status:"modified"},{file:"src/c.js",patch:"@@ -0,0 +1 @@\n+new\n",additions:1,deletions:0,status:"added"}];
  assert.deepEqual(shown("patch",{patchText},{files:two}).map(({path,kind,added,removed})=>[path,kind,added,removed]),[["src/a.js","update",1,1],["src/c.js","add",1,0]],"OpenCode 2's");
  assert.deepEqual(shown("patch",{patchText},null,"failed").map(({path,kind,movePath})=>[path,kind,movePath]),[["a.js","update",undefined],["old.js","delete",undefined],["b.js","move","lib/b.js"],["new.js","add",undefined]]);
});

test("CONV-STEP-01: a call that is no edit, or an edit that names no file yet, gives none",()=>{
  for(const [tool,input] of [["bash",{command:"ls"}],["read",{filePath:"a.js"}],["edit",{}],["patch",{patchText:"*** Begin Patch"}],["edit",null]])assert.equal(openCodeChanges(tool,input),null,tool);
});
