import { useEffect, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { ACCESS_NAMES, LEVEL_NAMES, nameOf, PROVIDER_NAMES, providerWords } from "../format/names";
import { useCommandKey } from "../keys/commands";
import { TipKey, TipLine, useTooltip } from "../sidebar/Tooltip";
import { t, type StringId } from "../strings/strings";
import type { NativeModel, NativeModels } from "./catalog";
import { ACCESS_LEVELS, type AccessLevel, type AccessLimits, type ModelChoice, type SpeedChoice, type ThinkingChoice } from "./choices";
import { Picker, type PickerOption } from "./Picker";
import styles from "./Picker.module.css";

// The composer's pickers (COMPOSER-MODEL-01, COMPOSER-EFFORT-01, COMPOSER-ACCESS-01), each a Picker (Picker.tsx) whose words come from
// the string module. The model picker names the harness and the model ("Trebell Native, GPT-5.6"), or asks for a model while none is
// chosen, or names the harness alone while its thread opens; until the list is read it is off, with the reason in its tooltip, as Send
// says it. Its list is Trebell Native's models, under the provider the composer runs on, newest first; each model's name is the
// provider's, shown as data. Under them each other provider with a key has a line, which reads and shows that provider's models
// (PROVIDER-MODELS-01). Thinking names its level, Default first (the provider's own level) except on a model measured at a level of
// its own, which shows that level marked as its default; Speed is Standard or Fast, Fast saying what it does and that it costs more; the
// access level is one of the five.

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

/** Another provider with a key: its models as far as the window has them, and why the last read of them failed. */
export interface OtherProvider {
  readonly id: string;
  readonly models: NativeModels;
}

export interface ModelPickerProps extends PickerState {
  readonly models: NativeModels;
  readonly others?: readonly OtherProvider[];
  /** The list opened: which providers have a key may have changed since. */
  readonly onLook?: () => void;
  /** Reads another provider's models, again where a read of them failed. */
  readonly onRead?: (provider: string) => void;
  /** The provider the composer runs on has no key: its name. */
  readonly keyless?: string | null;
  readonly choice: ModelChoice;
  /** The harness's name, which the picker names before the model. */
  readonly harness: string;
  /** The list was opened by a send that waits for a model: the keyboard starts on the newest model. */
  readonly asking: boolean;
  /** A model picked, of the provider in use or of the one named; it returns true when it put the keyboard somewhere itself. */
  readonly onPick: (model: string, provider?: string) => boolean;
  /** Shows where the harness gets a newer version, which some models need. */
  readonly onNeeds?: () => void;
  /** In Settings, where a list is read as it opens and not before (PROVIDER-MODELS-01). */
  readonly setting?: SettingModel;
}
/** What the picker of a model is like as a setting's control. */
export interface SettingModel {
  /** Its button's data-tb hook with its other data-tb attributes, its look, and what names it. */
  readonly hook: string;
  readonly data?: Readonly<Record<string, string>>;
  readonly look?: string | undefined;
  readonly labelledBy?: string;
  readonly describedBy?: string | undefined;
  /** What its button says. */
  readonly words: ReactNode;
  /** An entry before the models, for none of them picked. */
  readonly first?: string;
  /** What stands under a model's name, of the list it is in: what it costs. */
  readonly note?: (model: string, list: NativeModels) => string | null;
  readonly off?: boolean;
}

/** Why there is no model to pick, as Send's reasons say it; null once the list is read and offers models. */
export function modelsOff(models: NativeModels, harness: string, keyless: string | null = null): string | null {
  if (keyless !== null) return t("models.noKey", { provider: keyless });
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

const READING_MS = 200;
/** A provider's line: once it is open its models stand under it, or that they are read, or why they could not be. */
function ProviderLine({ name, models }: { readonly name: string; readonly models: NativeModels | null }) {
  const [slow, setSlow] = useState(false);
  const { state, reason } = models?.state ?? { state: "ready", reason: null };
  useEffect(() => {
    if (state !== "loading") return;
    const timer = setTimeout(() => setSlow(true), READING_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [state]);
  return (
    <>
      <span>{name}</span>
      {state === "loading" && slow && <span className={styles.note} role="status">{t("models.list.reading", { name })}</span>}
      {state === "failed" && <span className={styles.note} role="alert">{t("models.list.failed", { name })} {reason && <span data-tb-data="">{reason}</span>}</span>}
      {state === "empty" && <span className={styles.note}>{t("models.list.none")}</span>}
    </>
  );
}

export function ModelPicker({ models, others = [], onLook, onRead, keyless = null, choice, harness, asking, open, onOpen, onPick, onNeeds, setting }: ModelPickerProps) {
  const none = modelsOff(models, harness, keyless);
  // The models of another provider can be picked although the one in use has none.
  const off = setting ? (setting.off === true ? "" : null) : others.length > 0 && models.state.state !== "loading" ? null : none;
  // Which providers' lines are open: none each time the list opens.
  const [opened, setOpened] = useState<readonly string[]>([]);
  useEffect(() => {
    if (open) onLook?.();
    else setOpened([]);
  }, [open, onLook]);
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
  const noteOf = (model: string, of?: string): string | null => setting?.note?.(model, others.find(({ id }) => id === of)?.models ?? models) ?? null;
  const option = (model: NativeModel, of?: string): PickerOption => ({
    value: of === undefined ? model.id : `${model.id}\n${of}`,
    checked: of === undefined && model.id === choice.id,
    ...(of === undefined ? {} : { under: of }),
    hook: "composer.model.option",
    data: { "data-tb-model": model.id, ...(of === undefined ? {} : { "data-tb-provider": of }) },
    // A harness can say what a model is and what it costs. Its words show whole, on as many lines as they take.
    children: (
      <>
        <span data-tb-data="">{model.label}</span>
        {noteOf(model.id, of) !== null && <span className={styles.note} data-tb="composer.model.cost">{noteOf(model.id, of)}</span>}
        {typeof model.row["description"] === "string" && <span className={styles.note} data-tb="composer.model.about" data-tb-data="">{model.row["description"]}</span>}
      </>
    ),
  });
  // A model that the installed version of the harness does not know stands last. A press on it leads to where the harness is updated.
  const toCome = (models.toCome ?? []).map(({ id, name, from }): PickerOption => ({
    value: `needs\n${id}`, checked: false, off: true, hook: "composer.model.needs", data: { "data-tb-model": id },
    onPress: () => {
      onOpen(false);
      onNeeds?.();
    },
    children: <><span data-tb-data="">{name}</span><span className={styles.note}>{t("composer.model.needs", { harness, version: from })}</span></>,
  }));
  const before: readonly PickerOption[] = setting?.first === undefined ? [] : [{ value: "", checked: choice.id === null, hook: "composer.model.option", data: { "data-tb-model": "" }, children: setting.first }];
  // As a setting's control the list opens before it is read, and says so in the models' place.
  const unread: readonly PickerOption[] = !setting || none === null ? [] : [{ value: "\n", checked: false, off: true, children: <span className={styles.note} role="status">{models.state.state === "failed" && models.state.reason ? <>{none} <span data-tb-data="">{models.state.reason}</span></> : none}</span> }];
  const options = [...before, ...models.models.map(model => option(model)), ...unread, ...toCome];
  const lines = others.flatMap(({ id, models: theirs }): readonly PickerOption[] => {
    const shows = opened.includes(id), name = providerWords(id);
    const state = !shows ? "closed" : { loading: "reading", ready: "open", failed: "failed", empty: "failed" }[theirs.state.state];
    const line: PickerOption = {
      value: id, checked: false, hook: "composer.model.provider", data: { "data-tb-provider": id, "data-tb-state": state }, expanded: shows,
      onPress: () => {
        setOpened(shows ? opened.filter(each => each !== id) : [...opened, id]);
        if (!shows) onRead?.(id);
      },
      children: <ProviderLine name={name} models={shows ? theirs : null} />,
    };
    if (state === "failed") return [line, { value: `${id}\n`, under: id, checked: false, hook: "composer.model.retry", onPress: () => onRead?.(id), children: t("action.retry") }];
    return state === "open" ? [line, ...theirs.models.map(model => option(model, id))] : [line];
  });
  return (
    <Picker
      hook={setting?.hook ?? "composer.model"}
      data={{ "data-tb-model": choice.id ?? "", ...setting?.data }}
      {...(setting ? { look: setting.look, describedBy: setting.describedBy, ...(setting.labelledBy === undefined ? {} : { labelledBy: setting.labelledBy }) } : { shortcut: "modelPicker" })}
      listName={harness}
      group={provider === null ? null : { name: t(provider), heading: <>{t(provider)}{none !== null && !setting && <span className={styles.note}>{none}</span>}</> }}
      options={options}
      after={lines.length > 0 ? [{ options: lines }] : undefined}
      open={open}
      start={asking ? "first" : "checked"}
      onOpen={onOpen}
      onPick={value => { const [model = "", of] = value.split("\n"); return onPick(model, of); }}
      off={off}
      tip={setting ? null : tip}
    >
      {setting ? setting.words : <span className={styles.value}>{words}</span>}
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
  const option = (level: string, children: ReactNode, off = false): PickerOption => ({
    value: level,
    checked: choice.level === level,
    off,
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
        <>
          <span className={styles.line}>
            <span>{named(LEVEL_NAMES, level)}</span>
            {level === choice.measured && <span className={styles.tag}>{t("composer.option.default")}</span>}
          </span>
          {choice.over?.includes(level) && <span className={styles.note} data-tb="composer.thinking.why" data-tb-data="">{choice.why}</span>}
        </>,
        choice.over?.includes(level),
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
  /** What the shown model does at Auto, where that is not Auto. */
  readonly autoNote?: string | null;
  readonly access: AccessLevel;
  readonly onPick: (access: AccessLevel) => void;
}

/** The access level's name. */
const accessWords = (access: AccessLevel): string => t(nameOf(ACCESS_NAMES, access) ?? "access.supervised");

export function AccessPicker({ access, limits, autoNote, open, onOpen, onPick }: AccessPickerProps) {
  const options: PickerOption[] = ACCESS_LEVELS.map(level => ({
    value: level, checked: level === access, hook: "composer.access.option", data: { "data-tb-access": level }, off: limits?.[level] !== undefined,
    children: <><span>{accessWords(level)}</span>{limits?.[level] && <span className={styles.note} data-tb="composer.access.why" data-tb-data="">{limits[level]}</span>}{level === "auto" && !limits?.auto && autoNote && <span className={styles.note} data-tb="composer.access.autoNote">{autoNote}</span>}</>,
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
