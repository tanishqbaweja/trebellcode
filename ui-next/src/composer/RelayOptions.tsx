import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { configuredModelOptions, supportedModelOptions } from "../../../src/model-options.mjs";
import { t } from "../strings/strings";
import type { NativeModel } from "./catalog";
import type { ComposerProps } from "./Composer";
import { Picker } from "./Picker";
import { savedKey, type SavedPicks } from "./saved-picks";
import styles from "./Picker.module.css";

export function relayOptionsOf(saved: SavedPicks, provider: string | null, model: NativeModel): Record<string, string> {
  return configuredModelOptions({ modelOptionValues: saved.options }, "cursor", provider, model.id, model.row);
}

type Option = { id: string; label: string; choices: { value: string; label: string }[]; defaultValue: string | null };
interface Props {
  relay: NonNullable<ComposerProps["relay"]>;
  provider: string | null;
  model: NativeModel | null;
  saved: SavedPicks;
  source: ComposerProps["saved"];
  open: string | null;
  show: (name: "mode" | `option:${string}` | null) => void;
}

// Cursor's mode is a property of the turn. The other choices belong to a particular model. A reset means
// the harness's default, not an explicit write of the option that happened to be the default at the time.
export function RelayOptions({ relay, model, provider, saved, source, open, show }: Props) {
  const options: Option[] = model ? supportedModelOptions(model.row) : [];
  const picked = model ? relayOptionsOf(saved, provider, model) : {};
  return <>
    <Picker hook="composer.mode" listName={t("composer.mode")} open={open === "mode"} onOpen={value => show(value ? "mode" : null)}
      options={(["default", "plan"] as const).map(mode => ({ value: mode, checked: relay.plan === (mode === "plan"), children: t(`composer.mode.${mode}`) }))}
      onPick={value => { relay.setPlan(value === "plan"); return false; }}>
      <span className={styles.value}>{t(relay.plan ? "composer.mode.plan" : "composer.mode.default")}</span>
      <CaretDownIcon className={styles.caret} aria-hidden="true" />
    </Picker>
    {model && options.map(option => {
      const key = savedKey(provider, model.id, relay.runtime);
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
        <span className={styles.value} data-tb-data="">{option.label} {label || t("composer.option.default")}</span>
        <CaretDownIcon className={styles.caret} aria-hidden="true" />
      </Picker>;
    })}
  </>;
}
