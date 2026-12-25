import { useCallback, useId, useMemo, useState, useSyncExternalStore } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useStore } from "zustand";
import { appComposerSession } from "../../app/app-composer";
import { outOf, readHarnessChoices, startOf, useChoicesRead, useHarnessChoices, type HarnessChoice } from "../../app/harness-choices";
import { readModelsOf, useHeldModels } from "../../app/harness-models";
import { useProjects, type Folder } from "../../app/projects";
import { readProviderModels, useListOf, useOtherLists } from "../../app/provider-models";
import { LOADING_MODELS } from "../../composer/catalog";
import { modelChoice } from "../../composer/choices";
import { Picker } from "../../composer/Picker";
import { ModelPicker } from "../../composer/Pickers";
import { namedStartOf, type NamedStart } from "../../composer/saved-picks";
import { providerWords } from "../../format/names";
import { pressOnce } from "../../press/press-once";
import { harnessWords } from "../../sidebar/rows";
import { defaultStart, readKeys, setup } from "../../socket/bootstrap";
import { t, type StringId } from "../../strings/strings";
import { Choice } from "../controls";
import { openProvider } from "../open";
import type { PickControl } from "../parts";
import { useScope, useShown } from "../scope";
import type { Option, SettingValue } from "../table";
import { startWords } from "./start-words";
import body from "../SettingsBody.module.css";
import styles from "./Models.module.css";

// What new threads start with (PROVIDER-START-01): what was used last, which the row says as it is now, or a harness and a model named here. No
// harness is started to draw the row: its models are read as its picker opens.

const NO_ROWS = [] as const;
/** The project the row is about, as the harnesses offered there go by it; null for this computer or a system. */
function useFolder(): Folder | null {
  const { place } = useScope(), projects = useProjects();
  return useMemo(() => (place?.kind === "project" && projects.state === "ready" ? (projects.projects.find(({ id }) => id === place.id) ?? null) : null), [place, projects]);
}
/** A profile by its name, where its harness has several; the harness alone says it else. */
const profileWords = (choices: readonly HarnessChoice[], { harness, profile }: Pick<NamedStart, "harness" | "profile">): string | null => {
  const profiles = choices.find(choice => choice.harness === harness)?.profiles ?? [];
  return profiles.length > 1 ? ((profile === null ? profiles[0] : profiles.find(({ id }) => id === profile))?.name ?? null) : null;
};

/** What a new thread would start with by itself now, as far as this window knows. asks: its model would have to be picked as it is sent. */
function useNow(): { readonly start: NamedStart; readonly words: string; readonly asks: boolean } {
  const folder = useFolder(), choices = useHarnessChoices(folder), read = useChoicesRead(folder), { picks } = appComposerSession();
  const active = useStore(setup, defaultStart), picked = useStore(setup, state => state.provider), rows = useStore(setup, state => state.providers) ?? NO_ROWS;
  // The model used last can change while the row stands there: another window sends too.
  const lastNow = (): string | null => picks.lastModel("native");
  useSyncExternalStore(listener => picks.subscribeLast(listener), lastNow, lastNow);
  const { harness, profile } = startOf(choices, undefined, null, picks.lastStart, active, read), native = harness === "native";
  const last = picks.nativeStart(picked), provider = !native ? null : last !== null && rows.find(({ id }) => id === last)?.hasKey === false ? picked : last;
  const listed = useListOf(provider ?? ""), held = useHeldModels(harness, profile), list = native ? listed.models : held;
  const used = picks.lastModel(harness, native && provider !== null && picked !== null ? { provider, picked } : null);
  const landed = list?.state.state === "ready" ? modelChoice({ catalog: list, picked: null, thread: null, last: used, named: null }) : null;
  const model = landed === null ? used : landed.id;
  return {
    start: { harness, profile, provider, model }, asks: landed !== null && landed.id === null,
    words: startWords({ harness, provider }, { profile: profileWords(choices, { harness, profile }), model: landed?.label ?? used }),
  };
}

const VALUES = [{ value: "last", name: "models.start.last" }, { value: "picked", name: "models.start.picked" }] as const satisfies readonly Option[];
/** What was used last, or a harness and a model. The second begins with what a new thread would start with now. */
function StartPick({ value, onChange, ...shared }: PickControl) {
  const now = useNow();
  return <Choice {...shared} control={{ kind: "choice", options: VALUES }} value={value === null ? "last" : "picked"} name={t("models.start")} onChange={next => onChange(next === "last" ? null : (now.start as unknown as SettingValue))} />;
}

/** The two pickers of a named start: the harness with its profile, and the model, whose first entry is the one used last there. */
function StartPickers({ use, value, choices, onChange }: { readonly use: "start" | "fallback"; readonly value: NamedStart; readonly choices: readonly HarnessChoice[]; readonly onChange: (value: NamedStart) => void }) {
  const { harness, profile, provider, model } = value, native = harness === "native", folder = useFolder(), id = useId();
  const [open, setOpen] = useState<"harness" | "model" | null>(null);
  const picked = useStore(setup, state => state.provider), rows = useStore(setup, state => state.providers) ?? NO_ROWS;
  const held = useHeldModels(harness, profile), own = useListOf(provider ?? picked ?? "").models, others = useOtherLists(rows, provider ?? picked);
  const entries = choices.flatMap(({ harness: each, profiles }) => (profiles.length > 1 ? profiles.map(({ id, name }) => ({ harness: each, profile: id as string | null, name: name as string | null })) : [{ harness: each, profile: null, name: null }]));
  const first = choices.find(choice => choice.harness === harness)?.profiles[0]?.id ?? null, inUse = provider ?? picked;
  // Only as the list opens are its models needed: reading them can start the harness.
  const look = useCallback(() => {
    if (!native) return readModelsOf(harness, profile);
    void readKeys();
    if (inUse !== null) void readProviderModels(inUse);
  }, [native, harness, profile, inUse]);
  const list = (native ? own : held) ?? LOADING_MODELS, label = model === null ? null : (list.models.find(({ id }) => id === model)?.label ?? model);
  return (
    <div className={styles.picks} role="group" aria-label={t("models.start")} data-tb="models.pick" data-tb-for={use} data-tb-harness={harness} data-tb-profile={profile ?? ""} data-tb-provider={provider ?? ""} data-tb-model={model ?? ""}>
      <span id={`${id}h`} className={styles.named}>{t("start.harness")}</span>
      <Picker hook="models.pickHarness" look={body.picker} labelledBy={`${id}h ${id}hv`} listName={t("start.harness")} open={open === "harness"} onOpen={next => { if (next) void readHarnessChoices(folder); setOpen(next ? "harness" : null); }}
        options={entries.map((entry, at) => ({ value: String(at), checked: entry.harness === harness && (entry.profile ?? first) === (profile ?? first), hook: "settings.option", data: { "data-tb-value": entry.harness, ...(entry.profile ? { "data-tb-profile": entry.profile } : {}) }, children: entry.name === null ? harnessWords(entry.harness) : t("start.harness.named", { harness: harnessWords(entry.harness), profile: entry.name }) }))}
        onPick={next => {
          const entry = entries[Number(next)];
          if (entry) onChange({ harness: entry.harness, profile: entry.profile, provider: entry.harness === "native" ? picked : null, model: null });
          return false;
        }}>
        <span id={`${id}hv`}>{startWords({ harness, provider: null }, { profile: profileWords(choices, value) })}</span>
        <CaretDownIcon aria-hidden="true" focusable="false" />
      </Picker>
      <span id={`${id}m`} className={styles.named}>{t("models.model")}</span>
      <ModelPicker models={list} others={native ? others : []} choice={{ id: model, label, source: "picked" }} harness={native ? t("models.model") : harnessWords(harness)} asking={false} open={open === "model"} onOpen={next => setOpen(next ? "model" : null)}
        onLook={look} onRead={id => void readProviderModels(id)}
        setting={{ hook: "models.pickModel", look: body.picker, labelledBy: `${id}m ${id}mv`, first: t("models.start.lastThere"), words: <span id={`${id}mv`}>{label === null ? t("models.start.lastThere") : <span data-tb-data="">{label}</span>}</span> }}
        onPick={(next, of) => {
          onChange({ ...value, provider: !native || next === "" ? provider : (of ?? provider ?? picked), model: next === "" ? null : next });
          return false;
        }} />
    </div>
  );
}

/** Under the row: what that is now, or the two pickers, and why what is named cannot be used while it cannot. */
function StartBelow() {
  const { values } = useScope(), shown = useShown(), now = useNow(), named = namedStartOf(shown?.["newThread"]);
  const folder = useFolder(), choices = useHarnessChoices(folder), read = useChoicesRead(folder), rows = useStore(setup, state => state.providers) ?? NO_ROWS;
  const held = useHeldModels(named?.harness ?? "native", named?.profile ?? null), own = useListOf(named?.provider ?? "").models;
  if (shown === null) return null;
  if (named === null) return <p className={body.quiet} data-tb="models.now">{t(now.asks ? "models.start.now.asks" : "models.start.now", { choice: now.words })}</p>;
  const { harness, provider, model } = named, words = harnessWords(harness), list = harness === "native" ? own : held;
  const out = outOf(choices, named, read), keyless = provider !== null && rows.find(({ id }) => id === provider)?.hasKey === false;
  const why: readonly [string, StringId] | null = out === "off" ? ["off", "models.unusable.off"] : out === "gone" ? ["gone", "models.unusable.gone"] : keyless ? ["no-key", "models.noKey"]
    : model !== null && list?.state.state === "ready" && !list.models.some(({ id }) => id === model) ? ["model-gone", "models.unusable.model"] : null;
  return (
    <>
      <StartPickers use="start" value={named} choices={choices} onChange={next => values.save("models.start", { newThread: next }, "models.start")} />
      {why && (
        <p className={styles.unusable} role="status" data-tb="models.unusable" data-tb-why={why[0]}>
          {t(why[1], { harness: harness === "native" && provider ? providerWords(provider) : words, model: model ?? "", provider: provider ? providerWords(provider) : "" })}{" "}
          {why[0] === "no-key" ? <button type="button" className={body.link} onClick={pressOnce(() => openProvider(provider))}>{t("action.open")}</button> : t("models.unusable.start")}
        </p>
      )}
    </>
  );
}

export const START_PARTS = { Pick: StartPick, Below: StartBelow };
