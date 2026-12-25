import { z } from "zod";
import { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "./harnesses.mjs";

// What GET /api/about/health and GET /api/about/facts answer (docs/ui-spec/09-settings.md SETTINGS-REPORT-01).
const line=z.object({atMs:z.number(),from:z.string().min(1),text:z.string().min(1)}).strict();
const state=z.enum(HARNESS_STATES);
export const aboutHealth=z.object({
  harnesses:z.array(z.object({
    harness:z.string().min(1),profile:z.string().min(1),name:z.string().min(1),version:z.string().nullable(),state,why:z.enum(HARNESS_REASONS).nullable(),note:z.enum(HARNESS_NOTES).nullable(),detail:z.string().nullable(),
    pid:z.int().positive().nullable(),checkedAtMs:z.number().nullable(),lines:z.array(line).max(100),record:z.string().nullable(),
  }).strict()),
  provider:z.object({id:z.string().min(1),key:z.string().nullable(),state:z.enum(["ready","no-key","key-refused"]),detail:z.string().nullable(),checkedAtMs:z.number().nullable()}).strict(),
  trebell:z.array(line).max(100),
}).strict();
export const aboutFacts=z.object({
  version:z.string().min(1),os:z.object({name:z.string().min(1),version:z.string(),arch:z.string().min(1)}).strict(),
  harnesses:z.array(z.object({harness:z.string().min(1),version:z.string().nullable(),state}).strict()),provider:z.string().min(1),errors:z.array(line).max(10),
}).strict();
