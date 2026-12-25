import { z } from "zod";

// The items of a turn in the timeline shape (WIRE-SHAPE-02), in the shapes the relay already stores (src/agent-thread-store.mjs), one
// schema per kind. Each names the fields the new UI reads and lets every other stored field through: the relay keeps more on an item
// (raw input and output, locations, refusals) than any row shows. An item's id is unique within its turn (WIRE-SHAPE-01).

const itemId=z.string().min(1);
const nullableString=z.string().nullable();
// A resume or item read can carry the time of an open item's own item/started.
const startedAtMs=z.number().optional();

// A tool item's status: the spec's list, then the two the relay sets beyond it, pending (a harness's call that has not started yet,
// acpToolItem in src/agent-relay.mjs) and stopped (a call its turn's Stop or failure cut off, the relay's finishTurn). Each enum's values
// are written in its call, where zod keeps them as literal types for the new UI; the lists are read back from the schemas.
const specToolStatus=z.enum(["inProgress","completed","failed","declined","notRun","notAllowed","awaitingApproval"]);
const relayToolStatus=z.enum(["pending","stopped"]);
export const TOOL_STATUSES=Object.freeze(specToolStatus.options);
export const RELAY_TOOL_STATUSES=Object.freeze(relayToolStatus.options);
export const toolStatus=z.enum([...specToolStatus.options,...relayToolStatus.options]);

// The person's message: its text, and the paths of the pictures, recordings and mentioned files it went with (FILE_INPUTS in
// src/agent-relay.mjs). notSent is the server's own sentence on a message steered into a turn that was stopped before its harness took
// it in, as the relay stores and sends it (markNotTaken in src/agent-relay.mjs), so the window shows it as it comes. waits: the harness has a
// steered message but has not read it yet, where the harness says when it does.
const textPart=z.object({type:z.literal("text"),text:z.string()});
const pathPart=z.object({type:z.enum(["localImage","localAudio","mention"]),path:z.string().min(1),name:z.string().optional()});
export const userMessageItem=z.object({
  type:z.literal("userMessage"),id:itemId,
  content:z.array(z.discriminatedUnion("type",[textPart,pathPart])),
  clientId:nullableString.optional(),
  notSent:z.string().min(1).optional(),
  waits:z.literal(true).optional(),
});

// One stretch of the model's text (WIRE-SEGMENT-01 to WIRE-SEGMENT-03): phase is null while it is open, then commentary or final;
// reply names where its text starts in the turn's reply item; superseded marks text that was shown and then replaced, whose reply is
// then null, as it is no part of the reply.
export const segmentPhase=z.enum(["commentary","final"]);
export const supersededReason=z.enum(["restart","steer","rejected","replaced"]);
export const SEGMENT_PHASES=Object.freeze(segmentPhase.options);
export const SUPERSEDED_REASONS=Object.freeze(supersededReason.options);
export const textSegmentItem=z.object({
  type:z.literal("textSegment"),id:itemId,startedAtMs,
  phase:segmentPhase.nullable(),
  text:z.string(),
  reply:z.object({itemId,offset:z.int().nonnegative()}).nullable(),
  superseded:z.object({reason:supersededReason}).nullable(),
  // The stretch is a plan the harness proposes (CONV-PROPOSAL-01).
  plan:z.literal(true).optional(),
}).refine(item=>item.superseded===null||item.reply===null,{message:"A superseded segment's reply is null: its text is no part of the reply",path:["reply"]});

// The turn's reply as one text: a turn stored before segments, an imported one, and Codex's messages from M2.
export const agentMessageItem=z.object({type:z.literal("agentMessage"),id:itemId,text:z.string(),phase:nullableString.optional()});
// The model's reasoning: its summary and its content, each a list of parts (a reasoning delta names its part, contentIndex).
export const reasoningItem=z.object({type:z.literal("reasoning"),id:itemId,startedAtMs,summary:z.array(z.string()).optional(),content:z.array(z.string()).optional()});
export const planItem=z.object({type:z.literal("plan"),id:itemId,text:z.string()});
export const commandExecutionItem=z.object({
  type:z.literal("commandExecution"),id:itemId,startedAtMs,
  // A harness may give the command as its arguments, which the row joins (ui/src/activity-item.js).
  command:z.union([z.string(),z.array(z.string())]),
  // What its step says (src/step-command.mjs), each only where it says more than command does: the line that really ran, the part of it
  // that matters, and the agent's own words for what it is for.
  line:z.string().optional(),main:z.string().optional(),purpose:z.string().optional(),
  cwd:nullableString.optional(),
  status:toolStatus,
  aggregatedOutput:nullableString.optional(),
  exitCode:z.int().nullable().optional(),
  // The harness shortened the output (outputCut), and the file that holds all of it, where it names one.
  outputCut:z.boolean().optional(),logPath:z.string().optional(),
  durationMs:z.number().nonnegative().nullable().optional(),
});
// A file's change (src/step-changes.mjs): what happened to the file (add, update, delete or move), its diff, or a new or deleted file's
// whole text, and how many lines it added and removed, both or neither.
export const fileChangeEntry=z.object({
  path:z.string(),
  kind:z.union([z.string(),z.object({type:z.string()})]).optional(),
  diff:nullableString.optional(),
  movePath:nullableString.optional(),
  added:z.int().nonnegative().optional(),
  removed:z.int().nonnegative().optional(),
});
// answer: why a change that failed did not go through, in its harness's words.
export const fileChangeItem=z.object({type:z.literal("fileChange"),id:itemId,startedAtMs,changes:z.array(fileChangeEntry),status:toolStatus,answer:z.string().optional()});
// The pictures a call's answer holds (WIRE-PICTURE-01, src/tool-pictures.mjs): one the thread keeps (id), a file on its own disk (path), or
// one that comes whole (url).
export const stepPicture=z.union([z.object({id:z.string().min(1)}),z.object({path:z.string().min(1)}),z.object({url:z.string().startsWith("data:image/")})]);
const pictures=z.array(stepPicture).optional();
export const mcpToolCallItem=z.object({
  type:z.literal("mcpToolCall"),id:itemId,server:z.string(),tool:z.string(),
  // answer: what it answered, as text (src/step-meaning.mjs); an answer that is data comes as its result.
  arguments:z.unknown().optional(),answer:z.string().optional(),result:z.unknown().optional(),pictures,status:toolStatus,
  // What the server's tool said last of how far it is, while the call runs.
  progress:z.string().optional(),
});
const contentItem=z.object({type:z.string().min(1)});
export const dynamicToolCallItem=z.object({
  type:z.literal("dynamicToolCall"),id:itemId,startedAtMs,namespace:z.string(),tool:z.string(),
  // Native's run streams into this field without changing the tool's own answer.
  aggregatedOutput:z.string().optional(),
  // The part of Native's own command that matters.
  main:z.string().optional(),
  arguments:z.unknown().optional(),
  // What kind of thing a harness's call does where its title says it better than its tool's name would: read.
  kind:z.string().optional(),
  // What a harness's tool does, in a form the window puts in plain words, and what it answered, as text (src/step-meaning.mjs). what, url,
  // count, text, files and folder say of what: a page, a helper's task, the words a search looked for.
  does:z.object({
    act:z.string().min(1),what:z.string().optional(),url:z.string().optional(),count:z.int().positive().optional(),
    text:z.string().optional(),files:z.string().optional(),folder:z.string().optional(),
  }).optional(),
  answer:z.string().optional(),
  // The file a read showed (src/step-file.mjs): its own text, the number of its first line where it is known, and what its harness said of it.
  file:z.object({path:z.string(),text:z.string(),from:z.int().positive().optional(),note:z.string().optional()}).optional(),
  contentItems:z.array(contentItem).nullable().optional(),
  pictures,
  success:z.boolean().nullable().optional(),
  // The file one of Trebell's tools changed.
  changes:z.array(fileChangeEntry).optional(),
  status:toolStatus,
});
// The pages it found, where its harness gives them, else what it answered (webSearch in src/step-meaning.mjs).
export const webSearchItem=z.object({
  type:z.literal("webSearch"),id:itemId,startedAtMs,query:z.string(),status:toolStatus.optional(),
  results:z.array(z.object({title:z.string(),url:z.string(),snippet:z.string().optional()})).optional(),answer:z.string().optional(),
});
export const imageViewItem=z.object({type:z.literal("imageView"),id:itemId,path:z.string()});
export const imageGenerationItem=z.object({type:z.literal("imageGeneration"),id:itemId,path:z.string().optional()});
// The repository context the message went with (trebellContextItem in src/agent-relay.mjs).
export const contextItem=z.object({type:z.literal("context"),id:itemId,title:z.string(),files:z.int().nonnegative(),tokens:z.number().nonnegative(),status:toolStatus});
// Codex stores a compaction's item only once it is done, with no status. context: how many tokens the thread's context held before it and
// after it, beside the model's window, as far as they are known (src/thread-compactions.mjs).
export const contextRoom=z.object({before:z.number().positive(),after:z.number().positive().optional(),window:z.number().positive().optional()});
export const contextCompactionItem=z.object({type:z.literal("contextCompaction"),id:itemId,startedAtMs,status:toolStatus.optional(),context:contextRoom.optional(),reason:z.string().optional()});
// What a harness itself tells the person in the turn (timelineItem in src/timeline-items.mjs): a warning holds their message or turn up.
// One of the person's MCP servers a thread goes without (CONNECT-REACH-01): its name, its id in their list, and why. facts: what the sentence of that
// reason names, the variables that are not set, the address, the harness, or what the server said.
const withoutWhy=z.enum(["signed-out","not-set","asks-key","failed","elsewhere","not-taken"]);
export const WITHOUT_WHYS=Object.freeze(withoutWhy.options);
export const goneWithout=z.strictObject({
  server:z.string().min(1),id:z.string().min(1).nullable(),why:withoutWhy,
  facts:z.strictObject({names:z.array(z.string()).optional(),address:z.string().optional(),harness:z.string().optional(),said:z.string().optional()}),
});
// without: which of the person's MCP servers the turn went without, and why (CONNECT-REACH-01), from which the window writes its own words.
export const noticeItem=z.object({type:z.literal("notice"),id:itemId,title:z.string(),tone:z.enum(["info","warning"]),without:goneWithout.optional()});
// What an agent asked the person in the turn and what they answered (askedQuestions in src/asked-questions.mjs), each question with the
// choices picked and the others, the person's own words and the names of their files. A secret answer is only said to have been given.
// note: why the answer did not reach the agent.
export const questionItem=z.object({
  type:z.literal("question"),id:itemId,state:z.enum(["waiting","answered","unanswered"]),note:z.string().min(1).optional(),
  questions:z.array(z.object({
    header:z.string(),question:z.string(),answered:z.boolean(),
    picked:z.array(z.string()),others:z.array(z.string()),said:z.string(),files:z.array(z.string()),secret:z.literal(true).optional(),
  })),
});
export const sessionHandoffItem=z.object({type:z.literal("sessionHandoff"),id:itemId,harness:nullableString.optional(),title:z.string()});
// The kinds of M4 (work given to other agents, a review's start and end) keep their harnesses' own statuses until M4 settles them.
export const collabAgentToolCallItem=z.object({type:z.literal("collabAgentToolCall"),id:itemId,tool:z.string(),status:z.string().optional()});
export const subAgentActivityItem=z.object({type:z.literal("subAgentActivity"),id:itemId,kind:z.string(),status:z.string().optional()});
export const enteredReviewModeItem=z.object({type:z.literal("enteredReviewMode"),id:itemId});
export const exitedReviewModeItem=z.object({type:z.literal("exitedReviewMode"),id:itemId});

// Written out as a list, not read from an object's values, so the union's type keeps each kind apart.
export const knownTimelineItem=z.discriminatedUnion("type",[
  userMessageItem,textSegmentItem,agentMessageItem,reasoningItem,planItem,commandExecutionItem,fileChangeItem,mcpToolCallItem,
  dynamicToolCallItem,webSearchItem,imageViewItem,imageGenerationItem,contextItem,contextCompactionItem,sessionHandoffItem,
  collabAgentToolCallItem,subAgentActivityItem,enteredReviewModeItem,exitedReviewModeItem,noticeItem,questionItem,
]);
export const ITEM_KINDS=Object.freeze(knownTimelineItem.options.map(option=>option.shape.type.value));
// A kind the window does not know is an item too: it shows as one step line naming its kind and is never dropped in silence
// (WIRE-SHAPE-02). An item of a known kind must match that kind's schema; it never passes as an unknown one, and the refusal is final
// (abort), so a union of the two reports what the item's own kind found wrong.
export const KNOWN_KIND_MESSAGE="A known kind is checked by its own schema";
export const unknownTimelineItem=z.looseObject({type:z.string().min(1).refine(type=>!ITEM_KINDS.includes(type),{message:KNOWN_KIND_MESSAGE,abort:true}),id:itemId});
export const timelineItem=z.union([knownTimelineItem,unknownTimelineItem]);
