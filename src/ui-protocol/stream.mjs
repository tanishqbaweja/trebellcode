import { z } from "zod";
import { timelineItem } from "./items.mjs";
import { threadStatus, timelineTurn, turnPhaseValue, turnStatus } from "./timeline.mjs";

// The frames a turn streams to a timeline window and the read that catches an item up: item/started and item/completed, the deltas
// that carry their item's id and offset (WIRE-STREAM-01, WIRE-STREAM-02), item/tool/progress, trebell/item/read (WIRE-READ-01), the
// turn's start and end, its phases (WIRE-PHASE-01), Stop and Force stop (WIRE-PHASE-02) and usage (WIRE-USAGE-01). An offset counts
// UTF-16 code units, as a JavaScript string's length does: the length of the item's text before the delta.

const id=z.string().min(1);
const offset=z.int().nonnegative();
const turnFrame={threadId:id,turnId:id};

// A text segment starts with no text and no phase, and completes with its whole text and its phase set (WIRE-SEGMENT-01).
export const itemStarted=z.object({...turnFrame,item:timelineItem,startedAtMs:z.number()})
  .refine(({item})=>item.type!=="textSegment"||(item.text===""&&item.phase===null),{message:"A text segment starts with no text and no phase",path:["item"]});
export const itemCompleted=z.object({...turnFrame,item:timelineItem,completedAtMs:z.number()})
  .refine(({item})=>item.type!=="textSegment"||item.phase!==null,{message:"A text segment completes with its phase set",path:["item","phase"]});
// A harness can report that a steer was never taken, even after Force stop ended its turn.
export const itemNotSent=z.object({...turnFrame,itemId:id,notSent:z.string().min(1)});
export const agentMessageDelta=z.object({...turnFrame,itemId:id,offset,delta:z.string()});
// A reasoning offset counts within its content part.
export const reasoningTextDelta=z.object({...turnFrame,itemId:id,contentIndex:z.int().nonnegative(),offset,delta:z.string()});
export const commandOutputDelta=z.object({...turnFrame,itemId:id,offset,delta:z.string()});
// Replaces a tool item's fields; a command's whole output so far (aggregatedOutput) replaces the streamed one.
export const toolProgress=z.object({...turnFrame,item:timelineItem});

export const itemReadParams=z.object({...turnFrame,itemId:id});
export const itemReadResult=z.object({item:timelineItem,open:z.boolean(),turnStatus});

export const turnStarted=z.object({threadId:id,turn:timelineTurn});
// progressWake: a turn a background job's progress woke (src/agent-relay.mjs).
export const turnCompleted=z.object({threadId:id,turn:timelineTurn,progressWake:z.boolean().optional()});
export const threadStatusChanged=z.object({threadId:id,status:threadStatus});
// trebell/turn/phase: what the turn is doing now, replacing the phase before.
export const turnPhase=z.object({...turnFrame,phase:turnPhaseValue});

export const turnInterruptParams=z.object(turnFrame);
// unanswered: the turn had not ended 15 s after the Stop, so Force stop is offered.
export const turnInterruptResult=z.object({ok:z.boolean(),unanswered:z.boolean().optional()});
export const forceStopParams=z.object(turnFrame);
export const forceStopResult=z.object({ok:z.boolean(),ended:z.boolean().optional()});

// The turn's usage so far (total) and its latest call's (last), which the context meter reads.
const tokenCounts=z.object({
  totalTokens:z.number().nonnegative(),inputTokens:z.number().nonnegative(),cachedInputTokens:z.number().nonnegative(),
  cacheWriteInputTokens:z.number().nonnegative(),outputTokens:z.number().nonnegative(),reasoningOutputTokens:z.number().nonnegative(),
});
export const tokenUsageUpdated=z.object({
  threadId:id,turnId:id.nullable().optional(),
  tokenUsage:z.object({
    total:tokenCounts,last:tokenCounts,
    modelContextWindow:z.number().positive().nullable(),
    cost:z.object({amount:z.number(),currency:z.string().min(1)}).nullable(),
  }),
});
