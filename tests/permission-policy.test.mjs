import test from "node:test";
import assert from "node:assert/strict";
import { normalizePermissionKind, normalizePermissionMode, permissionDisposition } from "../src/permission-policy.mjs";

test("permission policy normalizes Trebell modes and action kinds",()=>{
  assert.equal(normalizePermissionMode("FULL"),"full");
  assert.equal(normalizePermissionMode("unknown"),"supervised");
  assert.equal(normalizePermissionKind("workspace_write"),"edit");
  assert.equal(normalizePermissionKind("bash"),"execute");
  assert.equal(normalizePermissionKind("web_fetch"),"fetch");
  assert.equal(normalizePermissionKind("mystery"),"other");
});

test("permission policy preserves Trebell's high-level allow deny and ask contract",()=>{
  const file={workspace:"/repo",requestedPath:"src/a.js"};
  for(const kind of ["read","edit","execute","fetch","other"])assert.equal(permissionDisposition("full",kind),"allow");
  for(const kind of ["read","fetch"])assert.equal(permissionDisposition("auto",kind),"allow");
  assert.equal(permissionDisposition("auto","edit",file),"allow");
  assert.equal(permissionDisposition("auto","execute",{workspace:"/repo",rawInput:{command:"npm test"}}),"allow");
  // Auto asks about what does not say what it does.
  for(const kind of ["edit","execute","other"])assert.equal(permissionDisposition("auto",kind),"ask");
  assert.equal(permissionDisposition("edits","edit",file),"allow");
  assert.equal(permissionDisposition("edits","edit"),"ask");
  assert.equal(permissionDisposition("edits","execute"),"ask");
  assert.equal(permissionDisposition("supervised","edit"),"ask");
  assert.equal(permissionDisposition("read-only","read"),"allow");
  assert.equal(permissionDisposition("read-only","edit"),"deny");
  assert.equal(permissionDisposition("read-only","read",{readOnlyAllowsRead:false}),"deny");
});
