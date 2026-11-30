import test from "node:test";
import assert from "node:assert/strict";
import { OpenCode2AgentSession } from "../src/opencode2-agent-session.mjs";
import { fakeOpenCode2Client } from "./fixtures/fake-opencode2-client.mjs";

// OpenCode 2 gives a subagent's session a copy of its parent's rules when it makes it, runs it again under the same session, and asks
// only by the asking session's own rules (OpenCode 2.2.6's Session.create, subagent tool and permission check). A subagent first run in
// Full access went on allowing everything once the thread was Supervised: only the thread's own session got the new level. Each level
// the thread changes to now goes into the sessions under the thread's session too. The fake client keeps the rules a session update
// writes (OpenCode 2 replaces a session's rules with them), so its list shows them.
const FULL_SUBAGENTS=Object.freeze(["ses_child","ses_grandchild"]);
function subagentSessions(extra={}){
  return {
    ses_child:{id:"ses_child",parentID:"ses_main",agent:"general"},
    // A subagent's own subagent.
    ses_grandchild:{id:"ses_grandchild",parentID:"ses_child",agent:"explore"},
    // Another thread's session, under no session of this one.
    ses_other:{id:"ses_other",agent:"build",permissions:[{action:"*",resource:"*",effect:"allow"}]},
    ...extra,
  };
}
// What OpenCode decides for an action on any resource: the last rule for it (or for every action) on every resource, else it asks.
const decide=(rules,action)=>(rules||[]).findLast(rule=>(rule.action==="*"||rule.action===action)&&rule.resource==="*")?.effect??"ask";
async function threadSession(sessions,{permissionMode,providerSessionId=null,refuse=new Set()}){
  const fake=fakeOpenCode2Client({sessions,overrides:{"session.update":({sessionID,permissions})=>{
    if(refuse.has(sessionID))throw Object.assign(new Error(`Session not found: ${sessionID}`),{name:"SessionNotFoundError"});
    if(sessions[sessionID]&&permissions)sessions[sessionID].permissions=permissions;
  }}});
  const session=new OpenCode2AgentSession({cwd:"/repo",serverUrl:"http://127.0.0.1:9",loadClient:fake.loadClient,onUpdate:()=>{},permissionMode});
  await session.start(providerSessionId?{providerSessionId}:{});
  return {fake,session};
}
const writtenTo=(fake,sessionID)=>fake.called("session.update").filter(input=>input.sessionID===sessionID).map(input=>input.permissions);

test("a level the thread changes to reaches the OpenCode 2 subagent sessions made under the level before, and their own subagents'",async()=>{
  const sessions=subagentSessions(),{fake,session}=await threadSession(sessions,{permissionMode:"full"});
  try{
    // OpenCode made the subagents' sessions while the thread was in Full access, each with a copy of its parent's rules.
    const full=fake.called("session.create")[0].permissions;
    for(const id of FULL_SUBAGENTS)sessions[id].permissions=full;
    assert.equal(decide(sessions.ses_child.permissions,"shell"),"allow","in Full access a subagent runs commands unasked");
    assert.equal(await session.setPermissionMode("supervised"),"supervised");
    const supervised=writtenTo(fake,"ses_main").at(-1);
    assert.equal(decide(supervised,"shell"),"ask");
    for(const id of FULL_SUBAGENTS)assert.deepEqual(sessions[id].permissions,supervised,`${id} asks as the thread's session does`);
    assert.equal(decide(sessions.ses_other.permissions,"shell"),"allow","a session under no session of the thread's keeps its rules");
    assert.deepEqual(fake.called("session.list").map(input=>input.parentID).sort(),["ses_child","ses_grandchild","ses_main"],"OpenCode lists the sessions under each one");
    // The same level again goes to the thread's session alone.
    const before=fake.called("session.update").length;
    await session.setPermissionMode("supervised");
    assert.deepEqual(fake.called("session.update").slice(before).map(input=>input.sessionID),["ses_main"]);
  }finally{await session.close()}
});

test("a subagent session OpenCode 2 cannot update lets the level change stand, and the next turn's level is written into it again",async()=>{
  const sessions=subagentSessions({ses_gone:{id:"ses_gone",parentID:"ses_main",agent:"general"}}),refuse=new Set(["ses_gone"]);
  const {fake,session}=await threadSession(sessions,{permissionMode:"full",refuse});
  try{
    const full=fake.called("session.create")[0].permissions;
    for(const id of [...FULL_SUBAGENTS,"ses_gone"])sessions[id].permissions=full;
    assert.equal(await session.setPermissionMode("supervised"),"supervised","the refused update fails no change");
    const supervised=writtenTo(fake,"ses_main").at(-1);
    for(const id of FULL_SUBAGENTS)assert.deepEqual(sessions[id].permissions,supervised);
    assert.equal(writtenTo(fake,"ses_gone").length,1);
    // Before the next turn the level is written again where it did not go, and only there.
    refuse.clear();const before=fake.called("session.update").length;
    await session.setPermissionMode("supervised");
    assert.deepEqual(fake.called("session.update").slice(before).map(input=>input.sessionID),["ses_main","ses_gone"]);
    assert.deepEqual(sessions.ses_gone.permissions,supervised);
  }finally{await session.close()}
});

test("a resumed OpenCode 2 session writes the thread's level into the subagent sessions under it that do not have it",async()=>{
  // The rules a Supervised session of the thread's has.
  const reference=await threadSession({},{permissionMode:"supervised"}),supervised=reference.fake.called("session.create")[0].permissions;
  await reference.session.close();
  assert.equal(decide(supervised,"shell"),"ask");
  // The thread went from Full access to Supervised while Trebell had no session open for it: the subagents' sessions OpenCode made
  // before kept allowing everything, and one made since has the Supervised rules.
  const sessions={ses_main:{id:"ses_main",agent:"build",permissions:supervised},...subagentSessions({ses_new:{id:"ses_new",parentID:"ses_main",agent:"general",permissions:supervised}})};
  for(const id of FULL_SUBAGENTS)sessions[id].permissions=[{action:"*",resource:"*",effect:"allow"}];
  const {fake,session}=await threadSession(sessions,{permissionMode:"supervised",providerSessionId:"ses_main"});
  try{
    for(const id of FULL_SUBAGENTS)assert.deepEqual(sessions[id].permissions,supervised,`${id} asks as the thread's session does`);
    assert.equal(writtenTo(fake,"ses_new").length,0,"no update for a session that has the rules");
  }finally{await session.close()}
});
