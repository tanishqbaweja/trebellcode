import { openPrice, prices, typePrice, typedOf, type PricedModel } from "../../settings/models/price-list";

// What the gallery's page of Settings draws of Prices without a server (PROVIDER-PRICE-01): a model for each way a price can stand, one of them
// opened with a price that cannot be. The numbers are made up.

const model = (harness: string, provider: string | null, id: string, name: string, more: Partial<PricedModel> = {}): PricedModel => ({ harness, provider, id, name, by: null, price: null, own: false, public: null, oneNumber: false, turns: 3, ...more });
const LUNA = { newInput: 0.25, storing: null, stored: 0.025, output: 2 };
const PUBLIC = { maker: "openai", ...LUNA, long: { over: 272_000, newInput: 0.5, storing: null, stored: 0.05, output: 3 }, fast: { newInput: 0.5, storing: null, stored: 0.05, output: 4, long: null } };
const opened = model("native", "openai", "gpt-6-luna", "GPT-6 Luna", { by: "public", price: LUNA, public: PUBLIC });
const ROWS: readonly PricedModel[] = [
  model("native", "hcnsec", "glm-5.3", "glm-5.3"),
  opened,
  model("native", "openai", "gpt-6-luna-20251001", "GPT-6 Luna", { by: "yours", own: true, price: { newInput: 0.2, storing: null, stored: null, output: null }, public: PUBLIC }),
  model("claude", null, "claude-opus-5-5", "Claude Opus 5.5", { by: "harness" }),
  model("cursor", null, "composer-2", "composer-2", { oneNumber: true }),
];

export function drawSamplePrices(): void {
  prices.store.setState({ answer: { asOf: "2025-12-24", more: 0, rows: [...ROWS] }, readAtMs: Date.now() });
  typePrice(opened, { ...typedOf(LUNA), output: "-1" });
  openPrice("native:openai:gpt-6-luna");
}
