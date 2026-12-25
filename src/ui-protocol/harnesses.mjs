import { z } from "zod";

// What the server tells of the harnesses of this computer (WIRE-HARNESS-01, HARNESS-STATE-01): a profile's status as each check of it ends
// and as anything known of it changes, or that the list itself changed. A status carries more than is named here (its version, its account,
// its newest release), as GET /api/agent-runtimes?as=known gives it.

const state=z.enum(["off","checking","not-installed","installing","signed-out","signing-in","no-key","key-refused","wrong-version","starting","no-models","not-answering","ready"]);
const why=z.enum(["unfinished","companion","no-provider","timed-out","ended","cannot-start","account-unread","models-unread","server-password","server-closed","server-away","no-ipv6","no-folder","too-old","too-new","fault"]);
const note=z.enum(["own-endpoint","own-provider","sign-in-unchecked","old-key"]);
// Who may update a program (HARNESS-UPDATE-01): npm, its own updater, Meta's launcher, Trebell Code's download, or the tool that keeps it.
const by=z.enum(["npm","own","launcher","download","winget","homebrew","pnpm","bun","yarn","volta","vite-plus","mise"]);
export const HARNESS_STATES=Object.freeze(state.options);
export const HARNESS_REASONS=Object.freeze(why.options);
export const HARNESS_NOTES=Object.freeze(note.options);

/** What is known of a newer release of the program a profile runs (HARNESS-UPDATE-01, HARNESS-VERSION-01). */
export const harnessUpdate=z.object({
  /** latest: the newest release this program can go to with the tool that keeps it. canUpdate: whether Trebell Code can put it in place. */
  current:z.string().nullable(),latest:z.string().nullable(),newer:z.boolean(),canUpdate:z.boolean(),
  /** by, and tool, its name; command: what Update runs, or what the person is to run; binary: where the program is. */
  by:by.nullable(),tool:z.string().nullable(),command:z.string().nullable(),binary:z.string().nullable(),
  /** A newer one that npm on this computer does not take yet, with the day it does, or null where npm is told a date. */
  held:z.object({version:z.string().min(1),fromMs:z.number().nullable()}).nullable(),
  /** Its tool has nothing newer yet; an OpenCode server of the person's own on this computer that still runs an older version. */
  toolBehind:z.literal(true).optional(),serverVersion:z.string().optional(),serverAddress:z.string().optional(),
  /** While harnesses keep themselves up to date (HARNESS-AUTO-01): when it comes, what it waits for, or why it did not go through. */
  auto:z.union([z.object({fromMs:z.number()}),z.object({waits:z.enum(["work","press"])}),z.object({failed:z.string(),code:z.string().nullable(),facts:z.record(z.string(),z.unknown()).optional(),atMs:z.number()})]).optional(),
  /** The version it runs came by itself, and when. */
  updatedAtMs:z.number().optional(),updatedBy:z.literal("self").optional(),
});
/** What a profile runs on, as its harness says it (HARNESS-SIGNIN-01, S3-27). label: the plan, the provider by its id for a key, or a cloud's or a provider's name. */
export const harnessAccount=z.object({
  by:z.enum(["sign-in","key","service","endpoint","provider"]),label:z.string().min(1).nullable(),
  /** The account's mail address, which a window keeps covered (SETTINGS-ADDRESS-01), and its team's or company's name. count: how many providers an OpenCode has. */
  address:z.string().min(1).nullable(),organization:z.string().min(1).nullable(),count:z.int().positive().optional(),
  /** It is the harness's own sign-in, which can be left for another account. The program is signed in with it in a terminal too; it is signed out before
      another account; the program has no command to sign out. */
  own:z.literal(true).optional(),everywhere:z.literal(true).optional(),oneAtATime:z.literal(true).optional(),signsOut:z.literal(false).optional(),
});
/** The model providers an OpenCode can be connected to, as `action:"ways"` of POST /api/agent-runtime-auth gives them (HARNESS-SIGNIN-01, S3-26). */
const wayField=z.object({
  key:z.string().min(1),label:z.string(),kind:z.enum(["text","choice"]),placeholder:z.string().nullable(),about:z.string().nullable().optional(),required:z.boolean(),
  options:z.array(z.object({value:z.string(),label:z.string(),about:z.string().nullable()})).optional(),
  /** What it holds at first; and the answers to other fields that it is asked for. */
  value:z.string().optional(),when:z.array(z.object({key:z.string(),op:z.enum(["eq","neq"]),value:z.union([z.string(),z.number(),z.boolean()])})),
});
export const signInWay=z.object({id:z.string().min(1),kind:z.enum(["page","key"]),label:z.string(),fields:z.array(wayField)});
/** variable: the variable of this computer that connects it, which nothing here takes away. */
export const signInProvider=z.object({id:z.string().min(1),name:z.string().min(1),connected:z.boolean(),variable:z.string().nullable(),ways:z.array(signInWay)});
export const signInWays=z.object({providers:z.array(signInProvider)});
export const harnessStatus=z.object({
  id:z.string().min(1),kind:z.string().min(1),state,why:why.nullable(),note:note.nullable(),
  /** The limit a check ran out of; what the program printed or its provider said; a sentence of the server's for a why the window does not know. */
  seconds:z.number().positive().optional(),said:z.string().nullable().optional(),detail:z.string().nullable().optional(),
  checking:z.boolean(),checkedAtMs:z.number().nullable(),available:z.boolean(),version:z.string().nullable().optional(),account:harnessAccount.nullable().optional(),
  /** While its state is installing: which slow action of its program is on its way. A sign-in is a state of its own. */
  work:z.enum(["install","update","remove"]).optional(),
  update:harnessUpdate.nullable().optional(),
  /** While its state is wrong-version: the release to install in place of this one, where one is known. */
  install:z.string().nullable().optional(),
  /** The copy of the program that Trebell Code downloaded itself. */
  copy:z.object({version:z.string().min(1),bytes:z.number()}).optional(),
});
export const harnessChanged=z.union([z.object({status:harnessStatus}),z.object({list:z.literal(true)})]);
