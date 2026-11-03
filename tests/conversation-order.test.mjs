import test from "node:test";
import assert from "node:assert/strict";
import { latestTurnRowsStart } from "../ui/src/conversation-order.js";

const user=(id,turnId)=>({id,role:"user",turnId}),reply=(id,turnId)=>({id,role:"assistant",turnId}),thought=(id,turnId)=>({id,role:"reasoning",turnId});

test("a turn started by a new message moves its reply below the activity card",()=>{
  const messages=[user("u1","t1"),reply("a1","t1"),user("u2","t2"),thought("r2","t2"),reply("a2","t2")];
  assert.equal(latestTurnRowsStart(messages,"t2"),3);
  // The message sent a moment ago has no turn yet, and neither has the card: the rows after it still move.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),user("u2",null),reply("a2",null)],null),3);
  // Nothing after the last user message yet: nothing moves.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),user("u2",null)],"t2"),-1);
});

test("a turn started without a new message keeps the previous reply above its card",()=>{
  const goal=[user("u1","t1"),reply("a1","t1")];
  assert.equal(latestTurnRowsStart(goal,"t2"),-1);
  assert.equal(latestTurnRowsStart([...goal,thought("r2","t2"),reply("a2","t2")],"t2"),2);
  // Once the previous turn's own card is shown, its reply moves as before.
  assert.equal(latestTurnRowsStart(goal,"t1"),1);
});

test("a card of no turn leaves every turn's rows above it",()=>{
  // A notice of no turn (a send its own file check refused) on a thread whose turns had ended when it was opened: the last reply
  // reads above the card, as does a whole turn after the last message.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1")],null),-1);
  assert.equal(latestTurnRowsStart([user("u1","t1"),thought("r1","t1"),reply("a1","t1")],null),-1);
  // A reply that names no turn after it still moves below the card.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),reply("a2",null)],null),2);
});

test("a message still waiting to be sent reads below the card of a turn that runs before it, and the send's own card below the message",()=>{
  const waiting={id:"u2",role:"user",waits:true};
  // Codex's compaction runs as a turn of its own before the message goes: the message moves below that turn's card.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),waiting],"compaction"),2);
  // While the send's own card shows (no turn yet: Muse Code's compaction runs in none), the card reads below the message.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),waiting],null),-1);
  // Once it is sent it is the latest turn's message again.
  assert.equal(latestTurnRowsStart([user("u1","t1"),reply("a1","t1"),user("u2",null)],"compaction"),-1);
});

// A message steered into the running turn (Send now, or Enter in steer mode) is a user message of the turn after its first. The card
// stays below the turn's first message, so the steps that ran before the steer (a command started by the first message) read above
// the steer, which reads after the rows that came before it, where it was sent: the card moved below the steer, so those steps read
// as if they came after it (the tour's "Run node slow.js…", Reasoning, the follow-up, and only then the card with node slow.js).
test("a steer in the running turn reads below the card, after the rows before it, and the card stays below the turn's first message",()=>{
  const steered=[user("u1","t1"),reply("a1","t1"),user("s1","t1"),reply("a2","t1")];
  assert.equal(latestTurnRowsStart(steered,"t1"),1);
  // A second steer: the card still follows the first message.
  assert.equal(latestTurnRowsStart([...steered,user("s2","t1"),thought("r3","t1")],"t1"),1);
  // A steer right after the first message, before any row: it reads below the card.
  assert.equal(latestTurnRowsStart([user("u1","t1"),user("s1","t1")],"t1"),1);
  // An earlier turn's messages are not this turn's: the turn after them starts at its own first message.
  assert.equal(latestTurnRowsStart([user("u0","t0"),reply("a0","t0"),user("u1","t1"),thought("r1","t1"),user("s1","t1")],"t1"),3);
  assert.equal(latestTurnRowsStart([],"t1"),-1);
});
