import { z } from "zod";

// The slow actions the server runs, each a job (WIRE-JOB-01, SETTINGS-JOB-01): what the windows are told of one as it changes, and what a read of
// them all gives. A job goes whole each time.

const kind=z.enum(["harness.install","harness.update","harness.remove","harness.signIn","codex.action","codex.sandbox","codex.bringIn","mcp.signIn","host.signIn","worktrees.clean","chats.scan","chats.bringIn","storage.clean","storage.shrink","usage.outside"]);
const state=z.enum(["waiting","running","needs-you","done","failed","cancelled"]);
export const JOB_KINDS=Object.freeze(kind.options);
export const JOB_STATES=Object.freeze(state.options);
/** The states a job ends in. Nothing changes it after. */
export const JOB_ENDS=Object.freeze(["done","failed","cancelled"]);

export const job=z.object({
  id:z.string().min(1),kind,
  /** What it is about: a harness's profile with, for an action of Codex's, what it calls and on which item; a server or a host by its id; or null. */
  target:z.union([z.string().min(1),z.record(z.string(),z.unknown())]).nullable(),
  state,
  /** The step in the server's words, and how far it is, from 0 to 100, or null while that is not known. */
  step:z.string().nullable(),percent:z.number().min(0).max(100).nullable(),
  startedAtMs:z.number(),endedAtMs:z.number().nullable(),canCancel:z.boolean(),
  /** Which of how many it is, for one of several started with one press (HARNESS-UPDATE-01). */
  batch:z.object({id:z.string().min(1),number:z.int().positive(),all:z.int().positive()}).optional(),
  /** Trebell Code started it by itself (HARNESS-AUTO-01). Its failure stands in its row alone, with no notice. */
  self:z.literal(true).optional(),
  /** What it waits for the person to do: a page to open, whether it takes a code from it, and a code to type on it. Only in needs-you. opened: its
      program has opened the page itself, so no window does. address: what it takes is the address the browser ended on, not a code. */
  needs:z.object({open:z.string().nullable(),paste:z.boolean(),show:z.string().nullable(),opened:z.literal(true).optional(),address:z.literal(true).optional()}).nullable(),
  /** At the end: what came of it, as its action's chapter says, or why it failed. */
  result:z.record(z.string(),z.unknown()).nullable(),
  error:z.object({code:z.string().nullable(),message:z.string().min(1),facts:z.record(z.string(),z.unknown()).optional()}).nullable(),
}).refine(({state,endedAtMs})=>JOB_ENDS.includes(state)===(endedAtMs!==null),{path:["endedAtMs"]})
  .refine(({state,needs})=>(state==="needs-you")===(needs!==null),{path:["needs"]});
export const jobChangedParams=z.object({job});
export const jobsResult=z.object({jobs:z.array(job)});
