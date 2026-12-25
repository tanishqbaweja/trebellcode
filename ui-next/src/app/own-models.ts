import { settingsValues, type Settings } from "../settings/values";

// The server joins the models of the person's own to every list it gives (PROVIDER-OWN-01). When one of them changes, in this window or another,
// the lists this window holds are joined anew: the server does it with what it read before, so no harness and no provider is asked for it.

/** What joins the lists of one module again. */
export const joins = new Set<() => void>();
/** What of them shows in a list: a price does not. */
function shownOf(settings: Settings): string {
  const own = settings["customModels"];
  return JSON.stringify(Array.isArray(own) ? own.map(({ inputPrice: _, outputPrice: __, cacheReadPrice: ___, cacheWritePrice: ____, ...rest }: Record<string, unknown>) => rest) : []);
}
let joined: string | null = null;
settingsValues.store.subscribe(({ shown }, before) => {
  if (shown === null || (joined !== null && shown["customModels"] === before.shown?.["customModels"])) return;
  const now = shownOf(shown), changed = joined !== null && joined !== now;
  joined = now;
  if (changed) for (const join of joins) join();
});
