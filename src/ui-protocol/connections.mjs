import { z } from "zod";
import { goneWithout } from "./items.mjs";

// The person's connections (docs/ui-spec/18-connections.md CONNECT-SERVERS-01, WIRE-CONNECT-01): what a read of the list gives, and what the windows
// are told as one of its servers or the list itself changes. A server goes whole each time, and no value of a secret, nor of a variable of this
// computer, has a place in it.

const name=z.string().min(1);
const variable=z.discriminatedUnion("from",[
  z.strictObject({name,from:z.literal("value"),value:z.string()}),
  /** set: whether this computer has it, as Trebell Code was started. */
  z.strictObject({name,from:z.literal("computer"),set:z.boolean()}),
  z.strictObject({name,from:z.literal("secret"),saved:z.boolean()}),
]);
const state=z.enum(["off","unread","starting","works","signed-out","signing-in","no-key","failed"]);
const why=z.enum(["not-set","asks-key","key-refused","no-program","ended","timed-out","away","refused","not-mcp"]);
export const CONNECTION_STATES=Object.freeze(state.options);
export const CONNECTION_WHYS=Object.freeze(why.options);

const shared={
  id:name,name,
  /** Its switch for every harness; single harnesses switched otherwise; and what counts for all others, those of tomorrow too. */
  on:z.boolean(),for:z.record(z.string(),z.boolean()),rest:z.boolean(),variables:z.array(variable),
  state,why:why.nullable(),
  /** What the sentence of its state names: names, program or count. */
  facts:z.object({names:z.array(z.string()).optional(),program:z.string().optional(),count:z.number().optional()}),
  /** Its own first words where it failed, with its secrets covered. */
  said:z.string().nullable(),tools:z.int().nonnegative().nullable(),checkedAtMs:z.number().nullable(),
  /** The harnesses that have the same server from their own settings. */
  own:z.array(z.string()),
};
export const connectionServer=z.discriminatedUnion("kind",[
  z.strictObject({...shared,kind:z.literal("program"),command:name,args:z.array(z.string()),folder:z.string().nullable()}),
  z.strictObject({...shared,kind:z.literal("web"),url:name,headers:z.array(z.strictObject({name,value:z.string()}))}),
]);
/** keysUnreadable: why no secret can be saved, which names the file, or null. */
export const connectionsResult=z.object({readAtMs:z.number(),servers:z.array(connectionServer),keysUnreadable:z.string().nullable()});
/** One server a thread goes without, and why. own: the harness's own server it is, or null for one of the person's list. told: whether a message before went without it already. */
export const threadWithout=goneWithout.extend({own:z.strictObject({harness:name,profile:name,name}).nullable(),told:z.boolean()});
/** threadId: the thread that goes without the servers of without now, the whole list each time. */
export const connectionChanged=z.object({server:connectionServer.optional(),list:z.literal(true).optional(),threadId:name.optional(),without:z.array(threadWithout).optional()})
  .refine(({server,list,threadId,without})=>[server,list,threadId].filter(Boolean).length===1&&Boolean(threadId)===Boolean(without),{message:"names one thing that changed"});
