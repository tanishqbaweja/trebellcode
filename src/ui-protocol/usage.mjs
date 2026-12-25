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

const spent=z.object({newInput:count,storing:count,stored:count,output:count,whole:count}),ofModel=z.object({harness:name,provider:name.nullable(),id:name.nullable(),name:name.nullable()});
/** GET /api/usage/summary (USAGE-USED-01, S3-74). An amount is null where nobody can know it. */
export const usageSummaryResult=z.object({
  time:z.enum(["24h","7d","30d","90d","1y","all"]),fromMs:z.number(),toMs:z.number(),by:z.enum(["hour","day"]),turns:count,chatsOutside:count,
  tokens:spent.extend({thinking:count}),cost:z.object({amount:dollars,about:z.boolean(),onPlans:z.number().nonnegative(),onPlansAbout:z.boolean()}),
  /** What stored input saved. It is under nought while storing it has cost more. */
  saved:z.object({amount:z.number().nullable(),unknown:z.array(ofModel)}),
  records:z.object({count,firstAtMs:z.number().nullable(),keepDays:count.nullable()}),
  noPrice:z.object({turns:count,models:z.array(ofModel)}),oneNumber:z.object({turns:count,harnesses:z.array(name)}),noThinking:z.array(name),
  places:z.array(z.object({id:name,name:name.nullable()})),
  /** The day the public prices were read. */
  pricesAsOf:z.string().regex(/^\d{4}-\d\d-\d\d$/),
  bars:z.array(z.object({startMs:z.number(),harnesses:z.record(z.string(),z.object({tokens:count,cost:dollars,about:z.boolean(),noPrice:count}))})),
  models:z.array(ofModel.extend({
    turns:count,noCost:count,onPlan:count,lastAtMs:z.number(),tokens:spent,
    /** tokens: those of the turns whose cost is known. */
    cost:z.object({amount:dollars,about:z.boolean(),tokens:count,kinds:z.object({newInput:z.number(),storing:z.number(),stored:z.number(),output:z.number()}).nullable()}),
    price:four.extend({by:z.enum(["harness","yours","public"]),maker:name.nullable()}).nullable(),countedIn:z.array(name.nullable()),
  })),
});
/** GET /api/usage/turns (USAGE-TURNS-01, S3-75): the newest 100, and how many there are. counts: whether a model counts as itself, as another (as) or not at all. */
export const usageTurnsResult=z.object({all:count,turns:z.array(z.object({
  id:name,kind:z.enum(["turn","compaction","text"]),threadId:name.nullable(),turnId:name.nullable(),title:z.string().nullable(),atMs:z.number(),place:name,harness:name,profile:name.nullable(),
  tokens:count,cost:z.object({amount:dollars,about:z.boolean()}),
  models:z.array(z.object({id:name.nullable(),name:name.nullable(),provider:name.nullable(),tokens:spent,cost:z.object({amount:dollars,about:z.boolean()}),counts:z.enum(["itself","as","not"]),as:name.nullable()})).min(1),
}))});
const countAs=z.array(z.object({harness:name,provider:name.nullable(),model:name,as:name.nullable()}));
/** POST /api/models-count-as (PROVIDER-SAME-01, S3-66). */
export const modelsCountAsResult=z.object({modelsCountAs:countAs});
/** GET /api/models-count-as: the same with the models it can be about. mine: whether one was used, or added by the person. */
export const countableModelsResult=z.object({modelsCountAs:countAs,models:z.array(ofModel.extend({id:name,name,mine:z.boolean()}))});
/** trebell/usage/changed (WIRE-USAGE-02), as far as it is built: records were kept or went, or what they come to is another now. */
export const usageChanged=z.object({records:z.literal(true)});
/** POST /api/short-texts: a program's models, how a try went, or why neither could be (PROVIDER-TEXTS-01). */
const textCode=z.enum(["no-key","refused","not-answering","no-model","no-models","empty","not-here","cannot-write"]);
export const shortTextsResult=z.union([
  z.object({models:z.array(name).min(1)}).strict(),
  z.object({ok:z.literal(true),durationMs:count,model:name}).strict(),
  z.object({ok:z.literal(false),code:textCode,reason:z.string().nullable(),error:z.string().min(1)}).strict(),
  z.object({error:z.string().min(1),code:textCode.optional(),reason:z.string().optional()}).strict(),
]);
