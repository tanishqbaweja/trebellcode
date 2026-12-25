import { z } from "zod";

// What turns used and what models cost, as the server answers it (10-usage.md USAGE-COUNT-01, 19-providers.md PROVIDER-PRICE-01).

const count=z.number().int().nonnegative(),name=z.string().min(1),dollars=z.number().nonnegative().nullable();
const tokens=z.object({inputTokens:count,cachedInputTokens:count,cacheWriteInputTokens:count,outputTokens:count});

/** A turn's record, or that of one model of it. */
export const usageRecord=z.object({
  id:name,runtime:name,provider:name.nullable(),model:name.nullable(),environmentId:name.nullable(),threadId:name.nullable(),turnId:name.nullable(),at:z.number(),
  usage:tokens.extend({totalTokens:count,reasoningOutputTokens:count}),
  /** What its harness said it cost. */
  cost:z.object({amount:z.number(),currency:name}).nullable(),
  /** Its requests apart by the price they count at (S3-65): their speed, and the largest length of PROMPT_LENGTHS their prompts were longer than, or 0. */
  parts:z.array(z.object({speed:name.nullable(),over:count,usage:tokens})).min(1).nullable(),
  billed:z.enum(["use","plan"]).nullable(),profile:name.nullable(),split:z.boolean(),kind:z.enum(["compaction","text"]).optional(),
});
/** GET /api/usage/keep: how many records are older than the time asked about. */
export const usageKeepResult=z.object({records:count});

const four=z.object({newInput:dollars,storing:dollars,stored:dollars,output:dollars});
const listed=four.extend({long:four.extend({over:count}).nullable()});
/** GET /api/model-prices. more: how many models that match ?find= were left out. */
export const modelPricesResult=z.object({
  asOf:z.string().regex(/^\d{4}-\d\d-\d\d$/),more:count,
  rows:z.array(z.object({
    harness:name,provider:name.nullable(),id:name,name,by:z.enum(["harness","yours","public"]).nullable(),price:four.nullable(),own:z.boolean(),
    public:listed.extend({maker:name,fast:listed.nullable()}).nullable(),oneNumber:z.boolean(),turns:count,
  })),
});
/** POST /api/own-models. */
export const ownModelsResult=z.object({customModels:z.array(z.object({
  id:name,name:z.string().nullable(),runtime:name,provider:name.nullable(),effort:name.nullable(),serviceTier:name.nullable(),
  inputPrice:dollars,outputPrice:dollars,cacheReadPrice:dollars,cacheWritePrice:dollars,added:z.boolean().optional(),
}))});
/** POST /api/short-texts: a program's models, how a try went, or why neither could be (PROVIDER-TEXTS-01). */
const textCode=z.enum(["no-key","refused","not-answering","no-model","no-models","empty","not-here","cannot-write"]);
export const shortTextsResult=z.union([
  z.object({models:z.array(name).min(1)}).strict(),
  z.object({ok:z.literal(true),durationMs:count,model:name}).strict(),
  z.object({ok:z.literal(false),code:textCode,reason:z.string().nullable(),error:z.string().min(1)}).strict(),
  z.object({error:z.string().min(1),code:textCode.optional(),reason:z.string().optional()}).strict(),
]);
