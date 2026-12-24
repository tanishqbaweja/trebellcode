import { nameOf, PROVIDER_NAMES } from "../../format/names";
import { t } from "../../strings/strings";
import type { Setting } from "../table";
import type { Settings } from "../values";

// Models: whose models Trebell Native calls and the key that opens them (PROVIDER-CHOOSE-01, PROVIDER-KEY-01). What new threads start with,
// short texts, the person's own models and prices are still the classic UI's.

/** The provider picked for Trebell Native, as the settings hold it. */
export const pickedProvider = (settings: Settings): string => (typeof settings["modelProvider"] === "string" && settings["modelProvider"] ? settings["modelProvider"] : "openai");
/** A provider's name in a sentence. */
export function providerName(id: string): string {
  const name = nameOf(PROVIDER_NAMES, id);
  return name === null ? id : t(name);
}

export const MODELS: readonly Setting[] = [
  {
    id: "models.provider", name: "models.provider", about: "models.provider.about", place: "first", takes: "settings.takes.thread", theirs: true, came: "openai",
    control: { kind: "part" }, read: pickedProvider, change: value => ({ modelProvider: value }),
    words: "inference whose models OpenAI openai Anthropic anthropic Google Gemini gemini xAI xai Meta meta AgentRouter agentrouter JustWorker.icu justworker HCNSec.cn hcnsec VyceAi vyceai GPT Claude Grok Muse",
  },
  {
    id: "models.key", name: "harnesses.key", about: "models.key.about", namedBy: settings => ({ provider: providerName(pickedProvider(settings)) }), place: "first", control: { kind: "own", wide: true },
    words: "token secret credential OPENAI_API_KEY ANTHROPIC_API_KEY GEMINI_API_KEY GOOGLE_API_KEY XAI_API_KEY META_API_KEY AGENTROUTER_API_KEY JUSTWORKER_API_KEY JUST_WORKER_API_KEY HCNSEC_API_KEY HNSEC_API_KEY VYCEAI_API_KEY VYCE_API_KEY",
  },
];
