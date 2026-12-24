import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { configuredModelOptions, supportedModelOptions } from "../../../src/model-options.mjs";
import { t } from "../strings/strings";
import type { HarnessEntry, NativeModel } from "./catalog";
import type { ComposerProps } from "./Composer";
import { Picker } from "./Picker";
import type { TurnMode } from "./picks";
import { savedKey, type ComposerRuntime, type SavedPicks } from "./saved-picks";
import styles from "./Picker.module.css";

export function harnessOptionsOf(saved: SavedPicks, runtime: ComposerRuntime, provider: string | null, model: NativeModel): Record<string, string> {
  return configuredModelOptions({ modelOptionValues: saved.options }, runtime, provider, model.id, model.row);
}

const MODES = { default: "composer.mode.default", plan: "composer.mode.plan" } as const;
type Option = { id: string; label: string; choices: { value: string; label: string }[]; defaultValue: string | null };
interface Props {
  runtime: ComposerRuntime;
  /** The working mode shown; null for a harness without a Plan mode. */
  mode: TurnMode | null;
  onMode: (mode: TurnMode) => void;
  /** The harness's agents, and the one shown; "" is its default one. */
  agents: readonly HarnessEntry[];
  agent: string;
  onAgent: (agent: string) => void;
  provider: string | null;
  model: NativeModel | null;
  saved: SavedPicks;
  source: ComposerProps["saved"];
  open: string | null;
  show: (name: "mode" | "agent" | `option:${string}` | null) => void;
}

// What another harness than Trebell Native offers besides its models (COMPOSER-HARNESS-01). The working mode and the agent belong to the
// message, the other choices to a model. A reset means the harness's own default, not a write of what happened to be the default then.
export function HarnessOptions({ runtime, mode, onMode, agents, agent, onAgent, model, provider, saved, source, open, show }: Props) {
  const options: Option[] = model ? supportedModelOptions(model.row) : [];
  const picked = model ? harnessOptionsOf(saved, runtime, provider, model) : {};
  const caret = <CaretDownIcon className={styles.caret} aria-hidden="true" />;
  return <>
    {mode !== null && (
      <Picker hook="composer.mode" listName={t("composer.mode")} open={open === "mode"} onOpen={value => show(value ? "mode" : null)}
        options={(["default", "plan"] as const).map(value => ({ value, checked: mode === value, children: t(MODES[value]) }))}
        onPick={value => { onMode(value === "plan" ? "plan" : "default"); return false; }}>
        <span className={styles.name}>{t("composer.mode")}</span> <span className={styles.value}>{t(MODES[mode])}</span>
        {caret}
      </Picker>
    )}
    {agents.length > 0 && (
      <Picker hook="composer.agent" listName={t("composer.agent")} open={open === "agent"} onOpen={value => show(value ? "agent" : null)}
        options={[
          { value: "", checked: agent === "", children: t("composer.agent.default") },
          ...agents.map(item => ({ value: item.name, checked: agent === item.name, children: <span data-tb-data="" title={item.description ?? undefined}>{item.name}</span> })),
        ]}
        onPick={value => { onAgent(value); return false; }}>
        <span className={styles.name}>{t("composer.agent")}</span> <span className={styles.value}>{agent ? <span data-tb-data="">{agent}</span> : t("composer.agent.default")}</span>
        {caret}
      </Picker>
    )}
    {model && options.map(option => {
      const key = savedKey(provider, model.id, runtime);
      const name = `option:${option.id}` as const;
      const value = picked[option.id];
      const label = option.choices.find(choice => choice.value === (value ?? option.defaultValue))?.label;
      return <Picker key={name} hook="composer.modelOption" data={{ "data-tb-option": option.id }} listName={option.label}
        open={open === name} onOpen={yes => show(yes ? name : null)}
        options={[
          { value: "", checked: !value, children: t("composer.option.default") },
          ...option.choices.map(choice => ({ value: choice.value, checked: value === choice.value, children: <span data-tb-data="">{choice.label}</span> })),
        ]}
        onPick={choice => { source.saveOption?.(key, option.id, choice || null); return false; }}>
        <span className={styles.name} data-tb-data="">{option.label}</span> <span className={styles.value} data-tb-data="">{label || t("composer.option.default")}</span>
        {caret}
      </Picker>;
    })}
  </>;
}
