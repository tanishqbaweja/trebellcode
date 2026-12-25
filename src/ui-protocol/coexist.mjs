import { z } from "zod";
import { harnessStatus } from "./harnesses.mjs";
import { editableModelOption, MODEL_OPTION_LIMIT, MODEL_OPTION_VALUE_LIMIT } from "../model-options.mjs";

// What the new UI shares with the classic UI beside the sockets (WIRE-COEXIST-01, WIRE-COEXIST-02, WIRE-COEXIST-04): the values it
// keeps in the browser's storage under its own keys, the settings patch it posts, and the part of /api/bootstrap it reads.

// The keys of the settings object the new UI may write: its own nextUi, by the keys that change (null takes one away, src/new-settings.mjs),
// and the shared keys, only in the shapes the classic reads (src/trebell-state.mjs). Every other key is left alone, so it is refused here.
const sharedSettings=z.object({
  nextUi:z.record(z.string(),z.unknown()).optional(),
  appearance:z.string().min(1).optional(),
  appearanceMode:z.enum(["system","light","dark"]).optional(),
  panelAnimationMs:z.int().nonnegative().optional(),
  customThemes:z.array(z.object({id:z.string().min(1),name:z.string().min(1),canvas:z.string().min(1)}).catchall(z.unknown())).optional(),
  followUpMode:z.enum(["queue","steer"]).optional(),
  autoCompactContext:z.boolean().optional(),
  autoCompactThresholdPercent:z.int().min(70).max(95).optional(),
  continueThreadsAfterRestart:z.boolean().optional(),
  notifications:z.boolean().optional(),
  notificationSound:z.boolean().optional(),
  agentBrowser:z.boolean().optional(),
  agentComputer:z.boolean().optional(),
  // A patch names only the fields it changes.
  backgroundChecks:z.object({pace:z.enum(["sparing","normal","full"]),rest:z.object({battery:z.boolean(),locked:z.boolean()}).partial().strict(),harnessVersions:z.boolean()}).partial().strict().optional(),
  backgroundMode:z.boolean().optional(),
  defaultPermissionMode:z.enum(["supervised","edits","auto","full","read-only"]).optional(),
}).strict();

// The composer saves one map at a time. Its changed-model header can also name a reset, so an empty map is valid.
// A map may include picks from other harnesses. The settings service validates each edited level against its runtime.
const modelKey=z.string().min(1).max(500);
const modelPicks=z.record(modelKey,z.string().min(1));
const optionId=z.string().refine(editableModelOption);
const optionPicks=z.record(optionId,z.string().trim().min(1).max(MODEL_OPTION_VALUE_LIMIT)).refine(values=>Object.keys(values).length<=MODEL_OPTION_LIMIT);
export const settingsPatch=z.union([
  sharedSettings,
  z.object({modelReasoningEfforts:modelPicks}).strict(),
  z.object({modelServiceTiers:modelPicks}).strict(),
  z.object({modelOptionValues:z.record(modelKey,optionPicks)}).strict(),
]);

// One command's shortcuts (SETTINGS-KEYS-01): when null is the command's own condition, one rule with an empty key leaves it with no key, and
// rules null brings back how it came.
export const shortcutPatch=z.object({command:z.string().min(1),rules:z.array(z.object({key:z.string(),when:z.string().nullable()}).strict()).min(1).max(8).nullable()}).strict();

export const bootstrapResult=z.object({
  agentRuntime:z.string().min(1),
  providerReady:z.boolean(),
  onboardingComplete:z.boolean().optional(),
  version:z.string().min(1),
  // What is known of the app's default harness; null for one that runs in another environment, and none from an older server.
  harnessStatus:harnessStatus.nullable().optional(),
});

const tokens=z.record(z.string().min(1),z.string());
const keptTheme=z.object({theme:z.string().min(1),tokens,name:z.string().optional(),gone:z.string().optional()});
// The new UI's own keys in the browser's storage, each starting with trebell-next: (WIRE-COEXIST-01), by the part after it.
export const nextStorageValues=Object.freeze({
  // The look as it was worked out last (SETTINGS-LOOK-01). The older form, {mode, theme}, is still read.
  appearance:z.object({mode:z.enum(["system","light","dark"]),theme:z.string().min(1).optional(),of:z.string().optional(),dark:keptTheme.optional(),light:keptTheme.optional(),type:tokens.optional(),density:z.enum(["comfortable","compact"]).optional(),width:z.enum(["reading","wide","full"]).optional()}),
  layout:z.object({sidebarWidth:z.number().positive(),rightPanelWidth:z.number().positive(),terminalHeight:z.number().positive()}),
  panel:z.object({state:z.enum(["closed","docked"])}),
  settings:z.object({section:z.string().min(1)}),
  update:z.object({dismissed:z.string().min(1)}),
  private:z.object({on:z.boolean()}),
});
