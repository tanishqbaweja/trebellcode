import { useMemo, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import type { NativeModels } from "../composer/catalog";
import type { NativeSide } from "../composer/Composer";
import type { ComposerSession } from "../composer/session";
import { threadProvider } from "../composer/thread-picks";
import { providerWords } from "../format/names";
import { readKeys, setup } from "../socket/bootstrap";
import { useTrebell } from "../store/store";
import { readProviderModels, useOtherLists, useProviderModels } from "./provider-models";
import { useSendsTo } from "./shown-harness";

const NO_ROWS = [] as const;

/**
 * What a composer of Trebell Native goes by (PROVIDER-CHOOSE-01, PROVIDER-MODELS-01). It runs on the provider of the model picked in it, else on
 * the thread's own, else for a new draft on the one Settings names for new threads, else on the one used last, unless Settings has another one since,
 * else on the one picked in Settings.
 * wanted: false for a draft of another harness, for which no provider is asked. shown: false while a thread's harness is not known yet, so no
 * notice is about Trebell Native because of it. named: the provider Settings names for new threads.
 */
export function useNativeComposer(session: ComposerSession, draftKey: string, threadId: string | null, wanted = true, shown = wanted, named: string | null = null): { readonly models: NativeModels; readonly native: NativeSide } {
  const { provider: picked, needsKey, providers } = useStore(setup);
  const { picks } = session;
  const chosenNow = (): string | null => picks.get(draftKey).provider ?? null, lastNow = (): string | null => picks.nativeStart(picked);
  const chosen = useSyncExternalStore(listener => picks.subscribe(draftKey, listener), chosenNow, chosenNow);
  const last = useSyncExternalStore(listener => picks.subscribeLast(listener), lastNow, lastNow);
  const own = useTrebell(state => (threadId === null ? null : threadProvider(state, threadId)));
  const lacks = (id: string | null): boolean => (id === picked ? needsKey : providers?.find(row => row.id === id)?.hasKey === false);
  // A provider whose key is gone is no place for a new draft to start.
  const starts = named !== null && !lacks(named) ? named : lacks(last) ? picked : last;
  const provider = chosen ?? own ?? (threadId !== null ? picked : starts);
  const models = useProviderModels(provider, draftKey, wanted);
  const others = useOtherLists(providers ?? NO_ROWS, provider);
  const keyless = provider !== null && lacks(provider) ? providerWords(provider) : null;
  useSendsTo(shown ? "native" : null, false, provider, lacks(provider));
  const native = useMemo(() => ({ provider, picked, keyless, others, onOpen: () => void readKeys(), onRead: (id: string) => void readProviderModels(id) }), [provider, picked, keyless, others]);
  return { models, native };
}
