import { z } from "zod";

// What the server tells of the harnesses of this computer (WIRE-HARNESS-01, HARNESS-STATE-01): a profile's status as each check of it ends
// and as anything known of it changes, or that the list itself changed. A status carries more than is named here (its version, its account,
// its newest release), as GET /api/agent-runtimes?as=known gives it.

const state=z.enum(["off","checking","not-installed","installing","signed-out","signing-in","no-key","key-refused","wrong-version","starting","no-models","not-answering","ready"]);
const why=z.enum(["unfinished","companion","no-provider","timed-out","ended","cannot-start","account-unread","models-unread","server-password","server-closed","server-away","no-ipv6","no-folder"]);
const note=z.enum(["own-endpoint","own-provider","sign-in-unchecked","old-key"]);
export const HARNESS_STATES=Object.freeze(state.options);
export const HARNESS_REASONS=Object.freeze(why.options);
export const HARNESS_NOTES=Object.freeze(note.options);

export const harnessStatus=z.object({
  id:z.string().min(1),kind:z.string().min(1),state,why:why.nullable(),note:note.nullable(),
  /** The limit a check ran out of; what the program printed or its provider said; a sentence of the server's for a why the window does not know. */
  seconds:z.number().positive().optional(),said:z.string().nullable().optional(),detail:z.string().nullable().optional(),
  checking:z.boolean(),checkedAtMs:z.number().nullable(),available:z.boolean(),version:z.string().nullable().optional(),
  /** While its state is installing: which slow action of its program is on its way. */
  work:z.enum(["install","update","remove"]).optional(),
  /** The copy of the program that Trebell Code downloaded itself. */
  copy:z.object({version:z.string().min(1),bytes:z.number()}).optional(),
});
export const harnessChanged=z.union([z.object({status:harnessStatus}),z.object({list:z.literal(true)})]);
