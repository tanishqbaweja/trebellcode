import { providerWords } from "../../format/names";
import type { Setting } from "../table";
import type { Settings } from "../values";

// Models: whose models Trebell Native calls, the key that opens them, and what models cost (PROVIDER-CHOOSE-01, PROVIDER-KEY-01,
// PROVIDER-PRICE-01). What new threads start with, short texts and the person's own models are still the classic UI's.

/** The provider picked for Trebell Native, as the settings hold it. */
export const pickedProvider = (settings: Settings): string => (typeof settings["modelProvider"] === "string" && settings["modelProvider"] ? settings["modelProvider"] : "openai");

export const MODELS: readonly Setting[] = [
  {
    id: "models.provider", name: "models.provider", about: "models.provider.about", place: "first", takes: "settings.takes.thread", theirs: true, came: "openai",
    control: { kind: "part" }, read: pickedProvider, change: value => ({ modelProvider: value }),
    words: "inference whose models OpenAI openai Anthropic anthropic Google Gemini gemini xAI xai Meta meta AgentRouter agentrouter JustWorker.icu justworker HCNSec.cn hcnsec VyceAi vyceai GPT Claude Grok Muse",
  },
  {
    id: "models.key", name: "harnesses.key", about: "models.key.about", namedBy: settings => ({ provider: providerWords(pickedProvider(settings)) }), place: "first", control: { kind: "own", wide: true },
    words: "token secret credential OPENAI_API_KEY ANTHROPIC_API_KEY GEMINI_API_KEY GOOGLE_API_KEY XAI_API_KEY META_API_KEY AGENTROUTER_API_KEY JUSTWORKER_API_KEY JUST_WORKER_API_KEY HCNSEC_API_KEY HNSEC_API_KEY VYCEAI_API_KEY VYCE_API_KEY",
  },
  { id: "models.prices", name: "models.prices", about: "models.prices.about", place: "first", control: { kind: "own", wide: true }, words: "cost price dollars tokens billing expensive" },
  {
    id: "models.countAs", name: "models.countAs", about: "models.countAs.about", place: "more", control: { kind: "own", wide: true },
    changed: settings => Array.isArray(settings["modelsCountAs"]) && settings["modelsCountAs"].length > 0, words: "preview alias same model merge leave out exclude total usage",
  },
];
