import { z } from "zod";

// The person's send as one request (WIRE-SUBMIT-01 to WIRE-SUBMIT-05): trebell/turn/submit answers at once with the submission's id,
// and each step after it, the turn's start or a refusal, comes as an event to the window that submitted.

const id=z.string().min(1);

const permissionMode=z.enum(["supervised","edits","auto","full","read-only"]);
const followUp=z.enum(["queue","steer"]);
export const PERMISSION_MODES=Object.freeze(permissionMode.options);
export const FOLLOW_UPS=Object.freeze(followUp.options);
// The draft as the composer holds it: the files already sent to the server's attachment routes, and the mentions picked.
export const submitDraft=z.object({
  text:z.string(),
  attachments:z.array(z.object({path:z.string().min(1),name:z.string(),mime:z.string(),size:z.int().nonnegative()})),
  contextChips:z.array(z.object({type:z.literal("mention"),path:z.string().min(1)})),
});
// Where the message goes: a thread that exists, a new thread in a project, or a new General chat.
export const submitTarget=z.union([
  z.object({threadId:id}),
  z.object({project:z.object({path:z.string().min(1),environmentId:z.string().nullable()})}),
  z.object({general:z.literal(true)}),
]);
export const submitParams=z.object({
  clientMessageId:id,
  target:submitTarget,
  draft:submitDraft,
  harness:z.string().min(1),
  model:z.string().nullable(),
  provider:z.string().nullable(),
  thinking:z.string().nullable(),
  speed:z.string().nullable(),
  modelOptions:z.record(z.string(),z.unknown()),
  permissionMode,
  workspaceMode:z.enum(["current","worktree"]),
  collaborationMode:z.string().nullable(),
  providerAgent:z.string().nullable(),
  goal:z.unknown().nullable(),
  desktopTools:z.object({browser:z.boolean(),computer:z.boolean()}),
  followUp:followUp.nullable(),
  startupProgress:z.boolean().optional(),
  // The harness profile a new thread starts in; an existing thread keeps its own.
  profile:id.nullable().optional(),
});
export const submitResult=z.object({submissionId:id});

// The steps of a send in their order, then the one step of a follow-up to a running turn.
const submissionStep=z.enum(["clone","files","compaction","thread","worktree","checkpoint","context","goal","turn","queue","steer"]);
const stepState=z.enum(["running","done","skipped","failed"]);
export const SUBMISSION_STEPS=Object.freeze(submissionStep.options);
export const STEP_STATES=Object.freeze(stepState.options);
export const startup=z.enum(["check","launch","initialize","authenticate","load","resume","create","servers","model"]);
const stepDetail=z.object({
  files:z.int().nonnegative().optional(),notice:z.string().min(1).optional(),queuedSubmissionId:id.optional(),startup:startup.optional(),
});
// A new thread's harness starts with the thread, an existing one's with its turn.
const validStage=({step,state,detail})=>!detail?.startup||((step==="turn"||step==="thread")&&state==="running");
export const submissionPhase=z.object({
  submissionId:id,
  step:submissionStep,
  state:stepState,
  atMs:z.number(),
  // Every event after the thread exists names it; the turn step's done names the turn.
  threadId:id.nullable().optional(),
  turnId:id.optional(),
  detail:stepDetail.optional(),
}).refine(phase=>!phase.detail?.startup||(validStage(phase)&&(phase.step==="thread"||phase.threadId!=null)&&phase.turnId===undefined),{path:["detail","startup"]});

export const cancelParams=z.object({submissionId:id});
// cancelled false: the turn already exists, and the window stops it with turn/interrupt; interrupted: the turn was stopped as it began.
export const cancelResult=z.object({cancelled:z.boolean(),interrupted:z.boolean().optional(),turnId:id.optional()});

const failureReason=z.enum(["cancelled","refused","error"]);
export const FAILURE_REASONS=Object.freeze(failureReason.options);
// The codes that name a refusal; a step that fails or a cancel may name another.
export const REFUSAL_CODES=Object.freeze([
  "harness-switching","harness-not-supported","model-not-offered","turn-running","cannot-steer","steer-refused","not-connected",
  "clone-failed","files-missing","files-unreadable","not-yet","profile-unavailable","agent-not-offered",
]);
const submissionError=z.object({code:z.string().min(1),message:z.string().min(1),files:z.array(z.string().min(1)).optional()});
export const submissionFailed=z.object({
  submissionId:id,
  threadId:id.nullable(),
  reason:failureReason,
  error:submissionError,
  // null for a window that only followed the submission (WIRE-SUBMIT-06): the draft went back to the window that sent it.
  draft:submitDraft.nullable(),
}).refine(failed=>failed.reason!=="refused"||REFUSAL_CODES.includes(failed.error.code),{message:"A refusal names one of the refusal codes",path:["error","code"]});

export const submissionReadParams=z.object({submissionId:id,clientMessageId:id.optional()});
export const submissionReadResult=z.object({
  submissionId:id,
  state:z.enum(["running","done","failed"]),
  step:submissionStep.optional(),
  threadId:id.nullable().optional(),
  turnId:id.optional(),
  steps:z.array(z.object({step:submissionStep,state:stepState,detail:stepDetail.optional()}).refine(validStage,{path:["detail","startup"]})).optional(),
  reason:failureReason.optional(),
  error:submissionError.optional(),
  draft:submitDraft.optional(),
});

// A message on its way to a thread as another window reads that thread (WIRE-SUBMIT-06).
export const sendOnItsWay=z.object({
  submissionId:id,clientMessageId:id,harness:z.string().min(1),model:z.string().nullable(),permissionMode:z.string().min(1),draft:submitDraft,
  steps:z.array(z.object({step:submissionStep,state:stepState,detail:stepDetail.optional()})),
});

// A thread's follow-up queue changed; the window reads it again with thread/queue/list.
export const queueChanged=z.object({threadId:id});
