// The latest turn reads top-down: its user message, the activity card, then its reply. The rows that move below the card start
// after the last user message, past any row of an earlier turn: a turn that starts without a new message (a goal continuation)
// leaves the previous turn's reply above its card, and a card of no turn (a send that has no turn yet, or a notice of none, as a
// send its own file check refused) leaves every turn's rows above it. A message still waiting to be sent (waits: the automatic
// compaction before it runs) moves below the card of a turn that runs meanwhile, which comes before it (Codex's or Grok's
// compaction, a turn of its own). A message steered into the running turn (a user message of the turn after its first) reads
// below the card, after the rows that came before it: the card follows the turn's first message, as it did before the steer, so a
// step that ran before the steer never reads as if it came after it. -1 when no row moves.
export function latestTurnRowsStart(messages=[],cardTurnId=null){
  const list=messages||[];
  let start=list.length;
  while(start>0&&list[start-1]?.role!=="user")start--;
  const card=cardTurnId==null?"":String(cardTurnId);
  if(card&&list[start-1]?.waits)start--;
  const turn=list[start-1]?.role==="user"&&list[start-1].turnId;
  if(turn)for(let index=start-2;index>=0;index--)if(list[index]?.role==="user"&&String(list[index].turnId)===String(turn))start=index+1;
  while(start<list.length&&list[start]?.turnId&&String(list[start].turnId)!==card)start++;
  return start<list.length?start:-1;
}
