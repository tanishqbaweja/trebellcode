import { z } from "zod";
import { timelineThread } from "./timeline.mjs";

// The thread feed (WIRE-FEED-01 to WIRE-FEED-04): one compact record per stored thread of every harness, listed with
// trebell/threads/list and pushed whole with trebell/threads/changed whenever it changes, and the seen mark. The server works out every
// field; the window shows them as they come (PRIN-THIN-01). seq is the feed's position: a record with a higher seq is newer.

const id=z.string().min(1);

const sectionKind=z.enum(["pinned","general","active","snoozed","settled","named"]);
const runState=z.enum(["idle","starting","working","stopping"]);
const pendingKind=z.enum(["approval","question","form"]);
const unseenKind=z.enum(["finished","failed"]);
const attentionKind=z.enum(["needs-you","finished","failed"]);
export const SECTION_KINDS=Object.freeze(sectionKind.options);
export const RUN_STATES=Object.freeze(runState.options);
export const PENDING_KINDS=Object.freeze(pendingKind.options);
export const UNSEEN_KINDS=Object.freeze(unseenKind.options);
export const ATTENTION_KINDS=Object.freeze(attentionKind.options);

export const threadRecord=z.object({
  id,
  harness:z.string().min(1),
  runtimeInstanceId:z.string().nullable(),
  title:z.string().nullable(),
  project:z.object({path:z.string().min(1),environmentId:z.string().nullable()}).nullable(),
  section:z.object({kind:sectionKind,name:z.string().nullable()}),
  snoozedUntil:z.number().nullable(),
  archived:z.boolean(),
  parentThreadId:id.nullable(),
  run:runState,
  // A working Native thread can be interrupted safely before its history reaches the window.
  activeTurnId:id.optional(),
  pending:pendingKind.nullable(),
  lastError:z.object({message:z.string(),atMs:z.number()}).nullable(),
  unseen:unseenKind.nullable(),
  attention:z.object({id,kind:attentionKind,atMs:z.number()}).nullable(),
  activityAtMs:z.number(),
  pullRequests:z.array(z.object({number:z.int().positive(),url:z.string().min(1),state:z.string().min(1)})),
  seq:z.int().nonnegative(),
});

export const threadsListParams=z.object({limit:z.int().min(1).max(500).optional(),archived:z.boolean().optional(),cursor:z.string().min(1).nullable().optional()});
export const threadsListResult=z.object({threads:z.array(threadRecord),nextCursor:z.string().min(1).nullable(),seq:z.int().nonnegative()});
export const threadsChanged=z.object({seq:z.int().nonnegative(),threads:z.array(threadRecord),removed:z.array(id)});
export const threadSeenParams=z.object({threadId:id});
export const threadSeenResult=z.object({ok:z.literal(true)});

// A rename: every window gets thread/name/updated as today; the answer carries the stored thread.
export const threadNameSetParams=z.object({threadId:id,name:z.string()});
export const threadNameSetResult=z.object({thread:timelineThread});
export const threadNameUpdated=z.object({threadId:id,name:z.string().nullable()});
