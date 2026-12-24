import { z } from "zod";

// The server's requests to a window (WIRE-REQUEST-01), each a request with a string id that the window answers on the same socket:
// approvals, questions, forms and the agent's calls of Trebell's app tools, in the shapes both UIs get, and serverRequest/resolved,
// which tells the window holding a request that it no longer waits. Which answers the new UI gives is 05-requests'.

const id=z.string().min(1);

// What an approval's card draws beside the harness's own words (src/approval-card.mjs): the command as runs of text, characters a screen does
// not draw and how much lies between its start and its end; the files with the lines that change; the access asked for.
export const approvalParams=z.object({
  threadId:id,
  reason:z.string().optional(),
  command:z.union([z.string(),z.array(z.string())]).optional(),
  trebellCommand:z.array(z.union([z.string(),z.object({hidden:z.string().min(1),code:z.string().min(1)}),z.object({between:z.int().positive()})])).optional(),
  trebellFileChanges:z.array(z.object({
    path:z.string().min(1),kind:z.string().optional(),movePath:z.string().nullable().optional(),secret:z.boolean().optional(),
    added:z.int().nonnegative().optional(),removed:z.int().nonnegative().optional(),lines:z.array(z.string()).optional(),more:z.int().nonnegative().optional(),
  })).optional(),
  trebellFileChangesMore:z.int().positive().optional(),
  trebellAccess:z.array(z.string().min(1)).optional(),
  trebellRefusal:z.array(z.enum(["note","stop"])).min(1).optional(),
  // The person may leave it: nothing waits for the answer.
  trebellOptional:z.literal(true).optional(),
  toolCall:z.object({toolCallId:id,title:z.string().optional()}).optional(),
});
// The person's answer. A refusal can say why (note) and end the turn (stop), where the request offers it (trebellRefusal).
export const approvalResult=z.object({decision:z.string().min(1),note:z.string().min(1).max(4000).optional(),stop:z.literal(true).optional()});
// A question's card, with the turn's item that keeps it (itemId, askedQuestions in src/asked-questions.mjs) and the line that names the
// subagent it comes from. An option answers with its value where it has one, and preview is a sketch of what it would be.
export const userInputParams=z.object({
  threadId:id,turnId:id.nullable().optional(),itemId:id.optional(),
  trebellAsker:z.string().min(1).optional(),trebellOptional:z.literal(true).optional(),
  questions:z.array(z.object({
    id,header:z.string().optional(),question:z.string().min(1),required:z.boolean().optional(),allowMultiple:z.boolean().optional(),
    allowCustomAnswer:z.boolean().optional(),secret:z.boolean().optional(),minChoices:z.int().min(2).optional(),maxChoices:z.int().positive().optional(),
    options:z.array(z.object({label:z.string().min(1),description:z.string().optional(),value:z.string().min(1).optional(),preview:z.string().min(1).optional()})).optional(),
  })).min(1),
});
export const userInputResult=z.object({answers:z.record(z.string(),z.object({answers:z.array(z.string())}))});
export const elicitationParams=z.object({threadId:id,serverName:z.string().min(1),message:z.string(),requestedSchema:z.record(z.string(),z.unknown()),_meta:z.unknown().optional()});
// A decline or cancellation never carries form values. ACP omits content, while other senders use null.
export const elicitationResult=z.discriminatedUnion("action",[
  z.object({action:z.literal("accept"),content:z.record(z.string(),z.unknown()).nullable(),_meta:z.unknown().optional()}),
  z.object({action:z.enum(["decline","cancel"]),content:z.null().optional(),_meta:z.unknown().optional()}),
]);
// toolAccess on: the calling thread's access level comes with the call, from which the window decides whether the computer tools may
// use the mouse and keyboard.
export const toolCallParams=z.object({
  threadId:id,turnId:id,callId:id,namespace:z.string().min(1),tool:z.string().min(1),arguments:z.unknown(),
  trebellAccess:z.object({permissionMode:z.string().min(1)}).optional(),
});
// A tool's answer is a result, also when the tool failed.
export const toolCallResult=z.object({contentItems:z.array(z.object({type:z.string().min(1)})),success:z.boolean()});
export const serverRequestResolved=z.object({requestId:z.union([id,z.int()]),threadId:id.nullable().optional()});
