import { createContext, useContext, useId } from "react";
import { createStore, useStore } from "zustand";
import { providersRead } from "../../app/providers";
import { providerWords } from "../../format/names";
import { learnStatus, type HarnessStatus } from "../../harness/status";
import { setup } from "../../socket/bootstrap";
import { t } from "../../strings/strings";
import { Choice } from "../controls";
import { keyEntry } from "../key/entry";
import { ProviderKey } from "../key/ProviderKey";
import { MarkedContext, markOf } from "../marked";
import type { OwnControl, Parts } from "../parts";
import { ReadFailed } from "../read";
import { useReads } from "../reads";
import { SaveFailed } from "../SettingRow";
import type { Control, Words } from "../table";
import type { Way } from "../window";
import { readHarnesses, type HarnessProfile } from "./list";
import { ON_A_KEY, runsOnId } from "./table";
import { askAccount } from "./sign-in";
import body from "../SettingsBody.module.css";
import styles from "./Harnesses.module.css";

// What a harness runs on (HARNESS-KEY-01): its own sign-in, or an API key. The key is the one Trebell Native uses for that provider, set in the same
// field, and the server hands it to the harness in the variable its maker names. A harness set to a key never falls back to a sign-in.

type Method = "sign-in" | "api-key";
/** The profile whose row this stands in: a harness's one, or one of several. */
export const ProfileContext = createContext<{ readonly status: HarnessStatus; readonly profile: HarnessProfile } | null>(null);
const useProfile = () => useContext(ProfileContext)!;

const METHODS: Extract<Control, { readonly kind: "choice" }> = { kind: "choice", options: [{ value: "sign-in", name: "harnesses.runsOn.signIn" }, { value: "api-key", name: "harnesses.runsOn.key" }] };
/** Picks on their way, by profile, and why the last one was not taken, until the next. */
const picks = createStore<Readonly<Record<string, { readonly value: Method; readonly failed: string | null }>>>(() => ({}));
async function pick(status: HarnessStatus, value: Method): Promise<void> {
  picks.setState({ [status.id]: { value, failed: null } });
  try {
    learnStatus(((await askAccount(status, { action: "method", method: value, apply: "next-message" })) as { readonly status?: unknown }).status);
    await readHarnesses();
    picks.setState(({ [status.id]: _, ...others }) => others, true);
  } catch (error) {
    picks.setState({ [status.id]: { value, failed: error instanceof Error ? error.message : String(error) } });
  }
}
const useMethod = (): Method => {
  const { profile } = useProfile(), going = useStore(picks, each => each[profile.id]);
  return going && going.failed === null ? going.value : (profile.signIn?.method ?? "sign-in");
};

function Method({ labelledBy, describedBy, off }: OwnControl) {
  const { status } = useProfile(), value = useMethod();
  return <Choice control={METHODS} value={value} name={t("harnesses.runsOn")} labelledBy={labelledBy} describedBy={describedBy} off={off} onChange={next => { if (next !== value) void pick(status, next as Method); }} />;
}

/** The place of a key in this row, apart from its place in Models, where the same key stands. */
export const keyAt = (profile: string, provider: string): string => `${provider} ${profile}`;
export const wayToKey = (harness: string, provider: string) => (): Way => ({ setting: runsOnId(harness), focus: true, provider });
/** Opens the field of a saved key, as Replace does. */
export const replaceKeyOf = (harness: string, profile: string, provider: string): void => keyEntry(keyAt(profile, provider), wayToKey(harness, provider), () => ({ id: "harnesses.key", values: { provider: providerWords(provider) } })).replace();

/** The keys the harness runs on, one for each provider it takes, or why the last pick was not taken. */
function Keys() {
  const { status, profile } = useProfile(), method = useMethod(), failed = useStore(picks, each => each[profile.id]?.failed ?? null);
  const providers = profile.signIn?.keys.map(({ provider }) => provider) ?? [];
  return (
    <>
      {failed !== null && <SaveFailed failure={{ reason: failed }} onRetry={() => void pick(status, picks.getState()[profile.id]!.value)} />}
      {method === "api-key" && <KeyFields harness={status.kind} profile={profile.id} providers={providers} />}
    </>
  );
}
function KeyFields({ harness, profile, providers }: { readonly harness: string; readonly profile: string; readonly providers: readonly string[] }) {
  const { failed, reading } = useReads(providersRead), rows = useStore(setup, state => state.providers);
  if (rows === null) return failed === null ? null : <ReadFailed words={t("models.readFailed")} reason={failed} reading={reading} onRetry={() => void providersRead.read()} />;
  return (
    <>
      {providers.length > 1 && <p className={body.quiet}>{t("harnesses.key.anyOne")}</p>}
      {providers.map(id => { const row = rows.find(each => each.id === id); return row && <KeyField key={id} harness={harness} profile={profile} row={row} />; })}
      <p className={body.quiet}>{t("harnesses.key.shared")}</p>
    </>
  );
}
function KeyField({ harness, profile, row }: { readonly harness: string; readonly profile: string; readonly row: Parameters<typeof ProviderKey>[0]["row"] }) {
  const words = useId(), marked = useContext(MarkedContext) === markOf("harness.runsOn", row.id);
  return (
    <div className={styles.key} data-tb-setting="harness.runsOn" data-tb-harness={harness} data-tb-provider={row.id} data-tb-marked={marked || undefined}>
      <p><span id={words}>{t("harnesses.key", { provider: providerWords(row.id) })}</span> <small>{t("harnesses.key.byUse")}</small></p>
      <ProviderKey row={row} at={keyAt(profile, row.id)} way={wayToKey(harness, row.id)} labelledBy={words} off={false} />
    </div>
  );
}

/** An OpenCode server of the person's own has its own sign-in, which no key from here reaches. */
const useOff = (): Words | null => (useProfile().profile.serverUrl ? { id: "harnesses.runsOn.server" } : null);
const RUNS_ON: Parts = { Own: Method, Below: Keys, useOff };
export const HARNESSES_PARTS: Readonly<Record<string, Parts>> = Object.fromEntries(ON_A_KEY.map(harness => [runsOnId(harness), RUNS_ON]));
