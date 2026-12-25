import { z } from "zod";
import { contextRoom, fileChangeEntry, timelineItem } from "./items.mjs";
import { threadWithout } from "./connections.mjs";
import { sendOnItsWay, startup } from "./submit.mjs";

// Threads and turns in the timeline shape (WIRE-SHAPE-01), the turn's phases (WIRE-PHASE-01, WIRE-PHASE-02) and the reads that answer
// in that shape: thread/read, thread/resume with its liveTurn (WIRE-RESUME-01), thread/turns/list (WIRE-HISTORY-01) and
// thread/items/list. Times named ...At are seconds and ...Ms milliseconds, as the relay stores them.

const id=z.string().min(1);
const nullableString=z.string().nullable();
const cursor=z.string().min(1).nullable();

const threadStatusType=z.enum(["idle","active","systemError"]);
export const THREAD_STATUS_TYPES=Object.freeze(threadStatusType.options);
export const threadStatus=z.object({type:threadStatusType,activeFlags:z.array(z.string()).optional()});

// A turn stopped with Stop is cancelled. Its error is null, or the failure's {message}, with usageLimit when a usage limit of its harness's
// ended it (src/agent-relay.mjs), and what is known of that limit (WIRE-LIMIT-01, src/codex-limits.mjs).
export const turnStatus=z.enum(["inProgress","completed","failed","cancelled"]);
export const TURN_STATUSES=Object.freeze(turnStatus.options);
export const usageLimit=z.object({windowMins:z.number().positive().nullable(),resetsAtMs:z.number().nullable(),more:z.enum(["self","owner"]).nullable()});
export const turnError=z.object({message:z.string(),usageLimit:z.boolean().optional(),limit:usageLimit.optional()}).nullable();

// What the turn is doing, which each phase frame replaces and the turn's end ends.
const retryReason=z.enum(["rate-limit","network","server","provider"]);
export const RETRY_REASONS=Object.freeze(retryReason.options);
export const turnPhaseValue=z.discriminatedUnion("kind",[
  z.object({kind:z.literal("model-call"),model:z.string().min(1),provider:z.string().min(1),call:z.int().positive(),startedAtMs:z.number()}),
  z.object({kind:z.literal("retry-wait"),reason:retryReason,attempt:z.int().positive(),maxAttempts:z.int().positive(),retryAtMs:z.number(),startedAtMs:z.number()}),
  // startup: the step of its own start a harness is on that starts with the turn's message (Claude Code). servers: the MCP servers the harness
  // says are still starting. Both only while the turn has done nothing yet.
  z.object({kind:z.literal("working"),startedAtMs:z.number(),startup:startup.optional(),servers:z.array(z.string().min(1)).optional()}),
  z.object({kind:z.literal("stopping"),startedAtMs:z.number()}),
  z.object({kind:z.literal("stop-unanswered"),startedAtMs:z.number()}),
]);

// The plan or to-do list a harness keeps for a turn (WIRE-PLAN-01), its last revision whole, in the place where its first one came.
export const planStep=z.object({text:z.string().min(1),status:z.enum(["pending","inProgress","completed","cancelled","failed"]),priority:z.enum(["high","medium","low"]).optional(),format:z.string().optional()});
export const turnPlan=z.object({id:nullableString,steps:z.array(planStep),afterItemId:nullableString,startedAtMs:z.number(),updatedAtMs:z.number()});
export const turnPlanUpdated=z.object({threadId:id,turnId:id,plan:turnPlan});

// A request of the turn's that its harness sends again by itself (WIRE-RETRY-01): what the harness says of it, where it came among the
// turn's items, when it goes again where the harness says so, and how it ended. connection: it waits for the harness's connection, and sends nothing again.
export const turnRetry=z.object({id,message:z.string().min(1),state:z.enum(["running","recovered","stopped"]),afterItemId:nullableString,startedAtMs:z.number(),updatedAtMs:z.number(),retryAtMs:z.number().nullable(),connection:z.literal(true).optional()});
export const turnRetryUpdated=z.object({threadId:id,turnId:id,retry:turnRetry});

// What a turn did to files, all together (WIRE-CHANGES-01): an entry a file, with its own diff where the harness gave the turn's (left: how
// many of its last lines are left out), else the steps that made it (items), and the lines of all of them where every file's are known.
// more: how many files are not listed.
export const turnChanges=z.object({
  files:z.array(fileChangeEntry.extend({left:z.int().positive().optional(),items:z.array(id).optional()})).min(1),
  added:z.int().nonnegative().optional(),removed:z.int().nonnegative().optional(),more:z.int().positive().optional(),
});
export const turnChangesUpdated=z.object({threadId:id,turnId:id,changes:turnChanges});
// The thread's context was compacted (WIRE-COMPACT-01): between two turns, or in the turn it names, whose item says the rest. Trebell
// Native also says through which turn its brief goes.
export const threadCompacted=z.object({threadId:id,turnId:id.optional(),compaction:z.object({id,throughTurnId:nullableString.optional(),createdAt:z.number().optional(),context:contextRoom.optional()}).optional()});

// A turn as stored and as its frames carry it; a frame or a page may leave out what the turn does not have yet (a running turn has no
// end), so only its id, status and items are always there.
export const timelineTurn=z.object({
  id,status:turnStatus,
  startedAt:z.number().nullable().optional(),
  startedAtMs:z.number().nullable().optional(),
  completedAt:z.number().nullable().optional(),
  durationMs:z.number().nonnegative().nullable().optional(),
  error:turnError.optional(),
  model:nullableString.optional(),
  modelLabel:nullableString.optional(),
  // The Thinking level the message went with: "default" for the model's own, and nothing where the server does not know.
  effort:nullableString.optional(),
  permissionProfile:nullableString.optional(),
  plan:turnPlan.nullable().optional(),
  retries:z.array(turnRetry).optional(),
  // The turn failed for want of room, and its harness went on by itself in the turn after it (WIRE-LIMIT-01).
  wentOn:z.boolean().optional(),
  // The rule of Storage deleted its steps: how many, and when (SETTINGS-STORAGE-01).
  stepsRemoved:z.object({count:z.int().positive(),atMs:z.number()}).optional(),
  changes:turnChanges.nullable().optional(),
  items:z.array(timelineItem),
});
// The running turn a timeline resume answers with: every item so far in order, open items with their text so far, and its phase.
export const liveTurn=timelineTurn.extend({status:z.literal("inProgress"),phase:turnPhaseValue.nullable().optional()});

// The turn's usage so far (total) and its latest call's (last), which the context meter reads.
const tokenCounts=z.object({
  totalTokens:z.number().nonnegative(),inputTokens:z.number().nonnegative(),cachedInputTokens:z.number().nonnegative(),
  cacheWriteInputTokens:z.number().nonnegative(),outputTokens:z.number().nonnegative(),reasoningOutputTokens:z.number().nonnegative(),
});
export const tokenUsage=z.object({
  total:tokenCounts,last:tokenCounts,
  modelContextWindow:z.number().positive().nullable(),
  cost:z.object({amount:z.number(),currency:z.string().min(1)}).nullable(),
});

/**
 * What a thread's turns came to, in dollars (USAGE-COUNT-01): the running or last one, and all of them. about: worked out from prices. An amount is
 * null when nobody can know it, and noPrice is how many of the turns have none.
 */
const cost=z.object({amount:z.number().nonnegative().nullable(),about:z.boolean()});
export const threadCost=z.object({turn:cost,thread:cost.extend({noPrice:z.number().int().nonnegative()})});

// A thread as the relay stores it. Reads that answer without its turns, and answers the spec shortens, leave fields out, so only its
// id, harness (runtime) and status are always there.
export const timelineThread=z.object({
  id,runtime:z.string().min(1),
  providerSessionId:nullableString.optional(),
  cwd:nullableString.optional(),
  model:nullableString.optional(),
  agent:z.unknown().optional(),
  // How the thread's last message was worked on (settings.collaborationMode) and the harness profile it runs in.
  settings:z.unknown().optional(),
  runtimeInstanceId:nullableString.optional(),
  name:nullableString.optional(),
  preview:nullableString.optional(),
  providerMeta:z.unknown().optional(),
  createdAt:z.number().optional(),
  updatedAt:z.number().optional(),
  status:threadStatus,
  turns:z.array(timelineTurn).optional(),
  archived:z.boolean().optional(),
  section:z.object({id:z.string(),name:nullableString.optional()}).nullable().optional(),
  // Its newest reading, that of a turn still running included (WIRE-USAGE-01).
  tokenUsage:tokenUsage.nullable().optional(),
  // What its turns came to, for a window that takes phases (S3-79).
  cost:threadCost.optional(),
});

// What a Codex thread goes on with (WIRE-CODEX-03): the level and speed picked in it, null for the model's own, and what its record then
// holds, with the working mode beside them.
export const threadSettingsParams=z.object({threadId:id,effort:nullableString.optional(),serviceTier:nullableString.optional(),model:id.optional(),modelLabel:nullableString.optional()});
export const threadSettingsResult=z.object({thread:timelineThread,changed:z.boolean()});
export const threadSettingsUpdated=z.object({threadId:id,model:nullableString,settings:z.object({effort:nullableString.optional(),serviceTier:nullableString.optional(),collaborationMode:z.unknown().optional()})});
// /feedback on a Codex thread: Codex sends OpenAI the thread and its logs, with the person's words (WIRE-CODEX-03).
export const threadFeedbackParams=z.object({threadId:id,reason:nullableString.optional()});
export const threadFeedbackResult=z.object({ok:z.literal(true)});
// The person carries the thread's last turn on, which they stopped or which failed (WIRE-CONTINUE-01).
export const turnContinueParams=z.object({threadId:id,turnId:id});
export const turnContinueResult=z.object({turn:z.object({id,status:z.string()})});
export const threadReadParams=z.object({threadId:id,includeTurns:z.boolean().optional()});
export const threadReadResult=z.object({thread:timelineThread});
export const resumeParams=z.object({threadId:id,excludeTurns:z.boolean().optional()});
// A view always pages the thread. It takes no options that could start or configure a session.
export const threadViewParams=z.strictObject({threadId:id.regex(/\S/)});
export const resumeResult=z.object({
  thread:timelineThread,
  turnsBackwardsCursor:cursor.optional(),
  itemsBackwardsCursor:cursor.optional(),
  // Absent when no turn of the thread runs.
  liveTurn:liveTurn.optional(),
  // Absent when no message is on its way to the thread before its turn (WIRE-SUBMIT-06).
  sending:sendOnItsWay.optional(),
  // Which of the person's servers the thread goes without now, for a window with connections (WIRE-CONNECT-01).
  without:z.array(threadWithout).optional(),
});
export const turnsListParams=z.object({
  threadId:id,limit:z.int().positive().optional(),cursor:cursor.optional(),
  sortDirection:z.enum(["asc","desc"]).optional(),itemsView:z.enum(["full","summary","notLoaded"]).optional(),
});
export const turnsListResult=z.object({data:z.array(timelineTurn),nextCursor:cursor,backwardsCursor:cursor.optional()});
export const itemsListParams=z.object({threadId:id,turnId:id.optional(),limit:z.int().positive().optional(),cursor:cursor.optional()});
export const itemsListResult=z.object({data:z.array(z.object({turnId:id,item:timelineItem})),nextCursor:cursor,backwardsCursor:cursor.optional()});
