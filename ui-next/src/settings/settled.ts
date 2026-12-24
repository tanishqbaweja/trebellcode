import type { SettingsSource, SettingsValues } from "./values";

/** Once no change of a setting is on its way: whether the last one was saved. For what has to wait until the server goes by it. */
export const settled = ({ store }: SettingsSource, id: string): Promise<boolean> =>
  new Promise(resolve => {
    const look = ({ saving, failed }: SettingsValues): boolean => {
      if (saving[id] !== undefined) return false;
      resolve(failed[id] === undefined);
      return true;
    };
    if (look(store.getState())) return;
    const stop = store.subscribe(state => { if (look(state)) stop(); });
  });
