// Restart continuation: a turn that Trebell's restart cut off goes on once Trebell is back, when Settings turns it on.

// What the harness is told when its cut-off turn goes on: the turn stopped part way, and a command or tool call it started may have
// finished or may still be running, so it checks before it repeats anything that changes files or other state. A bare "continue"
// read as an order to redo the last step. Codex gets the same words as the context of its own continuation turn.
export const RESTART_CONTINUATION_PROMPT="Trebell Code restarted while you were working on this, so your last turn stopped part way. A command or tool call you started then may have finished or may still be running: check its effects before you repeat anything that changes files or other state, then continue where you left off.";

// What the harness is told when the person carries a turn on that they stopped, or that failed (WIRE-CONTINUE-01).
export const CARRY_ON_PROMPT="Your last turn stopped part way, and now I ask you to go on from there. A command or tool call you had started may have finished, or may have been cut off: check its effects before you repeat anything that changes files or other state. Then finish what was left.";
/** What starts Codex's turn of that kind, which holds no message: its context carries the words above. */
export const CARRY_ON_TRIGGER="trebell-carry-on";
/** The same for one that a restart of Trebell cut off. */
export const RESTART_TRIGGER="trebell-restart-continuation";

// A turn whose continuation keeps ending in another restart (Trebell crashing as the turn goes on) is continued at most
// RESTART_LOOP_LIMIT times within RESTART_LOOP_WINDOW_MS; after that the restart leaves it to the person. The count is kept with the
// thread, so it holds across the restarts it counts.
export const RESTART_LOOP_LIMIT=3,RESTART_LOOP_WINDOW_MS=5*60_000;
export const RESTART_LOOP_MESSAGE=`Trebell restarted ${RESTART_LOOP_LIMIT} times within ${RESTART_LOOP_WINDOW_MS/60_000} minutes while it continued this turn, so it did not continue it again. Check what the turn left done, then send a message to go on.`;

// The starts (ms since the epoch) of the continuations kept, those within the window before nowMs only.
export function recentContinuations(starts,nowMs=Date.now()){
  return (Array.isArray(starts)?starts:[]).map(Number).filter(at=>Number.isFinite(at)&&at>0&&nowMs-at<RESTART_LOOP_WINDOW_MS);
}
// Whether another continuation would make a restart loop of the ones kept.
export function restartLoop(starts,nowMs=Date.now()){return recentContinuations(starts,nowMs).length>=RESTART_LOOP_LIMIT}
