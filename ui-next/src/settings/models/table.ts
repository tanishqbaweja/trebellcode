import { namedStartOf } from "../../composer/saved-picks";
import { providerWords } from "../../format/names";
import { t } from "../../strings/strings";
import type { Setting, SettingValue } from "../table";
import type { Settings } from "../values";
import { startWords } from "./start-words";
import { writerOf } from "./text-writer";

// Models: whose models Trebell Native calls and the key that opens them, what new threads start with, who writes short texts, the models of the
// person's own, and what models cost (PROVIDER-CHOOSE-01, PROVIDER-KEY-01, PROVIDER-START-01, PROVIDER-TEXTS-01, PROVIDER-OWN-01, PROVIDER-PRICE-01).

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
  {
    id: "models.start", name: "models.start", place: "first", takes: "settings.takes.thread", project: ["newThread"], came: null,
    control: { kind: "part", say: value => { const named = namedStartOf(value); return named === null ? t("models.start.last") : startWords(named, { model: named.model }); } },
    read: settings => namedStartOf(settings["newThread"]) as SettingValue, change: value => ({ newThread: value }), words: "default model default harness new chat",
  },
  {
    id: "models.shortTexts", name: "models.texts", about: "models.texts.about", place: "first", project: ["shortTexts"], came: null,
    control: { kind: "part", say: value => {
      const writer = writerOf(value);
      if (writer === null) return t("models.texts.harness");
      return t("composer.model.label", { harness: "address" in writer ? t("models.texts.program") : providerWords(writer.provider), model: writer.model });
    } },
    read: settings => writerOf(settings["shortTexts"]) as unknown as SettingValue, change: value => ({ shortTexts: value }), words: "commit message pull request small model local own computer generate",
  },
  { id: "models.own", name: "models.own", about: "models.own.about", place: "first", control: { kind: "own", wide: true }, words: "add a model custom ID nickname rename effort" },
  { id: "models.prices", name: "models.prices", about: "models.prices.about", place: "first", control: { kind: "own", wide: true }, words: "cost price dollars tokens billing expensive" },
  {
    id: "models.countAs", name: "models.countAs", about: "models.countAs.about", place: "more", control: { kind: "own", wide: true },
    changed: settings => Array.isArray(settings["modelsCountAs"]) && settings["modelsCountAs"].length > 0, words: "preview alias same model merge leave out exclude total usage",
  },
];
