import { useMemo, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import type { NativeModels } from "../composer/catalog";
import type { NativeSide } from "../composer/Composer";
import type { ComposerSession } from "../composer/session";
import { threadProvider } from "../composer/thread-picks";
import { nameOf, PROVIDER_NAMES } from "../format/names";
import { setup } from "../socket/bootstrap";
import { useTrebell } from "../store/store";
import { t } from "../strings/strings";
import { readProviderModels, useOtherLists, useProviderModels } from "./provider-models";
import { useSendsTo } from "./shown-harness";

const NO_ROWS = [] as const;

/**
 * What a composer of Trebell Native goes by (PROVIDER-CHOOSE-01, PROVIDER-MODELS-01). It runs on the provider of the model picked in it, else on
 * the thread's own, else for a new draft on the one used last, unless Settings has another one since, else on the one picked in Settings.
 * wanted: false for a draft of another harness, for which no provider is asked.
 */
export function useNativeComposer(session: ComposerSession, draftKey: string, threadId: string | null, wanted = true): { readonly models: NativeModels; readonly native: NativeSide } {
  const { provider: picked, needsKey, providers } = useStore(setup);
  const { picks } = session;
  const chosenNow = (): string | null => picks.get(draftKey).provider ?? null, lastNow = (): string | null => picks.nativeStart(picked);
  const chosen = useSyncExternalStore(listener => picks.subscribe(draftKey, listener), chosenNow, chosenNow);
  const last = useSyncExternalStore(listener => picks.subscribeLast(listener), lastNow, lastNow);
  const own = useTrebell(state => (threadId === null ? null : threadProvider(state, threadId)));
  const lacks = (id: string | null): boolean => (id === picked ? needsKey : providers?.find(row => row.id === id)?.hasKey === false);
  // A provider whose key is gone is no place for a new draft to start.
  const provider = chosen ?? own ?? (threadId !== null || lacks(last) ? picked : last);
  const models = useProviderModels(provider, draftKey, wanted);
  const others = useOtherLists(providers ?? NO_ROWS, provider);
  const name = nameOf(PROVIDER_NAMES, provider), keyless = lacks(provider) ? (name === null ? provider : t(name)) : null;
  useSendsTo(wanted ? "native" : null, false, provider, lacks(provider));
  const native = useMemo(() => ({ provider, picked, keyless, others, onRead: (id: string) => void readProviderModels(id) }), [provider, picked, keyless, others]);
  return { models, native };
}
