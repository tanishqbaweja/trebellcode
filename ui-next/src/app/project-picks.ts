import { useEffect, useMemo, useState } from "react";
import { savedPicksOf, type SavedPicks, type SavedPicksSource } from "../composer/saved-picks";
import type { DraftRequest } from "./new-draft";
import { readProjectSettings, type Project, type Settings } from "./projects";

// Only the new draft uses scoped defaults: what it starts with and its access level. A model or access level the person picked still comes first in the composer, and Thinking
// and Speed still read and write the page's single settings source. Undefined means we cannot send yet, not General chat.
export function projectPicks(global: SavedPicksSource, settings: Settings | undefined): SavedPicksSource {
  const defaults = savedPicksOf(settings);
  let previous: SavedPicks | undefined;
  let selected: SavedPicks;
  return {
    ...global,
    get() {
      const saved = global.get();
      if (previous !== saved) {
        previous = saved;
        selected = settings === undefined ? { ...saved, newThread: null, defaultAccess: null, state: "loading" } : {
          ...saved,
          newThread: "newThread" in settings ? defaults.newThread : saved.newThread,
          defaultAccess: "defaultPermissionMode" in settings ? defaults.defaultAccess ?? "supervised" : saved.defaultAccess,
        };
      }
      return selected;
    },
  };
}

interface ScopeRead {
  readonly selection: DraftRequest;
  readonly project: Project;
  readonly settings?: Settings;
  readonly error?: string;
}

/** An answer belongs to exactly one selection. On a switch even the first render cannot see the previous project's permissions. */
export function useProjectPicks(global: SavedPicksSource, selection: DraftRequest, project: Project | null | undefined, opening: boolean) {
  const [read, setRead] = useState<ScopeRead | null>(null);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!project || project.effectiveSettings !== undefined) return;
    let here = true;
    void readProjectSettings(project.id).then(
      settings => { if (here) setRead({ selection, project, settings }); },
      (error: unknown) => { if (here) setRead({ selection, project, error: error instanceof Error ? error.message : "" }); },
    );
    return () => { here = false; };
  }, [selection, project, attempt]);
  const scope = read?.selection === selection && read.project === project ? read : null;
  const settings = opening ? undefined : project?.effectiveSettings ?? scope?.settings;
  const saved = useMemo(() => project === null && !opening ? global : projectPicks(global, settings), [global, project, settings, opening]);
  return {
    saved,
    waiting: project != null && settings === undefined && !opening,
    error: scope?.error,
    retry: () => { setRead(null); retry(value => value + 1); },
  };
}
