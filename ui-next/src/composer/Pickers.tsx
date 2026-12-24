import type { ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { ACCESS_NAMES, nameOf, PROVIDER_NAMES } from "../format/names";
import { useCommandKey } from "../keys/commands";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { t, type StringId } from "../strings/strings";
import type { NativeModels } from "./catalog";
import { ACCESS_LEVELS, type AccessLevel, type AccessLimits, type ModelChoice, type SpeedChoice, type ThinkingChoice } from "./choices";
import { Picker, type PickerOption } from "./Picker";
import styles from "./Picker.module.css";

// The composer's pickers (COMPOSER-MODEL-01, COMPOSER-EFFORT-01, COMPOSER-ACCESS-01), each a Picker (Picker.tsx) whose words come from
// the string module. The model picker names the harness and the model ("Trebell Native, GPT-5.6"), or asks for a model while none is
// chosen, or names the harness alone while its thread opens; until the list is read it is off, with the reason in its tooltip, as Send
// says it. Its list is Trebell Native's models, under the provider Trebell Native calls, newest first; each model's name is the
// provider's, shown as data. Thinking names its level, Default first (the provider's own level) except on a model measured at a level of
// its own, which shows that level marked as its default; Speed is Standard or Fast, Fast saying what it does and that it costs more; the
// access level is one of the five.

// The Thinking levels' names, by the ids the server gives them (composer.thinking.level.*): another harness's level has no name of its
// own, and reads as its id comes (M2).
const LEVEL_NAMES: Readonly<Record<string, StringId>> = Object.freeze({
  none: "composer.thinking.level.none",
  minimal: "composer.thinking.level.minimal",
  low: "composer.thinking.level.low",
  medium: "composer.thinking.level.medium",
  high: "composer.thinking.level.high",
  xhigh: "composer.thinking.level.xhigh",
  max: "composer.thinking.level.max",
});

const SPEED_NAMES: Readonly<Record<string, StringId>> = Object.freeze({ fast: "composer.speed.fast" });

/** A word Trebell has a name for, or the id itself as data. */
function named(names: Readonly<Record<string, StringId>>, id: string): ReactNode {
  const name = nameOf(names, id);
  return name === null ? <span data-tb-data="">{id}</span> : t(name);
}

const Caret = () => <CaretDownIcon className={styles.caret} aria-hidden="true" focusable="false" />;

/** What a picker does as its list opens or closes, and as a pick is made. */
interface PickerState {
  readonly open: boolean;
  readonly onOpen: (open: boolean) => void;
}

export interface ModelPickerProps extends PickerState {
  readonly models: NativeModels;
  readonly choice: ModelChoice;
  /** The harness's name, which the picker names before the model. */
  readonly harness: string;
  /** The list was opened by a send that waits for a model: the keyboard starts on the newest model. */
  readonly asking: boolean;
  /** A model picked; it returns true when it put the keyboard somewhere itself. */
  readonly onPick: (model: string) => boolean;
}

/** Why the model picker cannot open, as Send's reasons say it; null once the list is read and offers models. */
export function modelsOff(models: NativeModels, harness: string): string | null {
  switch (models.state.state) {
    case "ready":
      return null;
    case "loading":
      return t("composer.off.modelsLoading");
    case "failed":
      return t("composer.off.modelsFailed", { harness });
    case "empty":
      return t("composer.off.noModels", { harness });
  }
}

export function ModelPicker({ models, choice, harness, asking, open, onOpen, onPick }: ModelPickerProps) {
  const off = modelsOff(models, harness);
  // The harness and the model; a question while none is chosen; the harness alone while the list is not read, or the thread not yet,
  // and no model is known.
  const words = choice.id !== null && choice.label !== null ? t("composer.model.label", { harness, model: choice.label }) : off === null && choice.source !== "opening" ? t("composer.model.choose") : harness;
  const key = useCommandKey("modelPicker");
  const tip = useTooltip(() => (
    <>
      <TipLine>{words}</TipLine>
      {off !== null && <TipLine>{off}</TipLine>}
      {key && <TipKey>{key}</TipKey>}
    </>
  ));
  const provider = models.relay ? null : nameOf(PROVIDER_NAMES, models.provider);
  const options: PickerOption[] = models.models.map(model => ({
    value: model.id,
    checked: model.id === choice.id,
    hook: "composer.model.option",
    data: { "data-tb-model": model.id },
    // A harness can say what a model is and what it costs. Its words show whole, on as many lines as they take.
    children: (
      <>
        <span data-tb-data="">{model.label}</span>
        {typeof model.row["description"] === "string" && <span className={styles.note} data-tb="composer.model.about" data-tb-data="">{model.row["description"]}</span>}
      </>
    ),
  }));
  return (
    <Picker
      hook="composer.model"
      data={{ "data-tb-model": choice.id ?? "" }}
      shortcut="modelPicker"
      listName={harness}
      group={provider === null ? null : { name: t(provider), heading: t(provider) }}
      options={options}
      open={open}
      start={asking ? "first" : "checked"}
      onOpen={onOpen}
      onPick={onPick}
      off={off}
      tip={tip}
    >
      <span className={styles.value}>{words}</span>
      <Caret />
    </Picker>
  );
}

export interface ThinkingPickerProps extends PickerState {
  readonly choice: ThinkingChoice;
  /** A level picked; "" is Default. */
  readonly onPick: (level: string) => void;
}

export function ThinkingPicker({ choice, open, onOpen, onPick }: ThinkingPickerProps) {
  const option = (level: string, children: ReactNode): PickerOption => ({
    value: level,
    checked: choice.level === level,
    hook: "composer.thinking.option",
    data: { "data-tb-level": level },
    children,
  });
  const options: PickerOption[] = [
    ...(choice.offersDefault
      ? [
          option(
            "",
            <>
              <span>{t("composer.thinking.default")}</span>
              <span className={styles.note}>{t("composer.thinking.defaultNote")}</span>
            </>,
          ),
        ]
      : []),
    ...choice.levels.map(level =>
      option(
        level,
        <span className={styles.line}>
          <span>{named(LEVEL_NAMES, level)}</span>
          {level === choice.measured && <span className={styles.tag}>{t("composer.option.default")}</span>}
        </span>,
      ),
    ),
  ];
  return (
    <Picker
      hook="composer.thinking"
      data={{ "data-tb-level": choice.level }}
      listName={t("composer.thinking")}
      options={options}
      open={open}
      onOpen={onOpen}
      onPick={level => {
        onPick(level);
        return false;
      }}
    >
      <span className={styles.name}>{t("composer.thinking")}</span> <span className={styles.value}>{choice.level === "" ? t("composer.thinking.default") : named(LEVEL_NAMES, choice.level)}</span>
      <Caret />
    </Picker>
  );
}

export interface SpeedPickerProps extends PickerState {
  readonly choice: SpeedChoice;
  /** A speed picked; "" is Standard. */
  readonly onPick: (tier: string) => void;
}

export function SpeedPicker({ choice, open, onOpen, onPick }: SpeedPickerProps) {
  const speedName = (tier: string): ReactNode => (choice.names[tier] === undefined ? named(SPEED_NAMES, tier) : <span data-tb-data="">{choice.names[tier]}</span>);
  const options: PickerOption[] = [
    { value: "", checked: choice.tier === "", hook: "composer.speed.option", data: { "data-tb-speed": "standard" }, children: <span>{t("composer.speed.standard")}</span> },
    ...choice.tiers.map(tier => ({
      value: tier,
      hook: "composer.speed.option",
      checked: choice.tier === tier,
      data: { "data-tb-speed": tier },
      children: (
        <>
          <span>{speedName(tier)}</span>
          {tier === "fast" && <span className={styles.note}>{t("composer.speed.fastNote")}</span>}
        </>
      ),
    })),
  ];
  return (
    <Picker
      hook="composer.speed"
      data={{ "data-tb-speed": choice.tier === "" ? "standard" : choice.tier }}
      listName={t("composer.speed")}
      options={options}
      open={open}
      onOpen={onOpen}
      onPick={tier => {
        onPick(tier);
        return false;
      }}
    >
      <span className={styles.name}>{t("composer.speed")}</span> <span className={styles.value}>{choice.tier === "" ? t("composer.speed.standard") : speedName(choice.tier)}</span>
      <Caret />
    </Picker>
  );
}

export interface AccessPickerProps extends PickerState {
  /** The levels the harness will not run at, each with why. */
  readonly limits?: AccessLimits;
  readonly access: AccessLevel;
  readonly onPick: (access: AccessLevel) => void;
}

/** The access level's name. */
const accessWords = (access: AccessLevel): string => t(nameOf(ACCESS_NAMES, access) ?? "access.supervised");

export function AccessPicker({ access, limits, open, onOpen, onPick }: AccessPickerProps) {
  const options: PickerOption[] = ACCESS_LEVELS.map(level => ({
    value: level, checked: level === access, hook: "composer.access.option", data: { "data-tb-access": level }, off: limits?.[level] !== undefined,
    children: <><span>{accessWords(level)}</span>{limits?.[level] && <span className={styles.note} data-tb="composer.access.why" data-tb-data="">{limits[level]}</span>}</>,
  }));
  return (
    <Picker
      hook="composer.access"
      data={{ "data-tb-access": access }}
      listName={t("composer.access")}
      options={options}
      open={open}
      onOpen={onOpen}
      onPick={level => {
        const picked = ACCESS_LEVELS.find(item => item === level);
        if (picked !== undefined) onPick(picked);
        return false;
      }}
    >
      <span className={styles.hidden}>{t("composer.access")} </span>
      <span className={styles.value}>{accessWords(access)}</span>
      <Caret />
    </Picker>
  );
}
