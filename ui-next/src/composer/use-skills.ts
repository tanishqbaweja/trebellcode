import { useEffect, useMemo, useState } from "react";
import type { HarnessEntry, NativeModels } from "./catalog";
import type { ComposerRuntime } from "./saved-picks";

// The skills an agent finds for the project, in the / menu beside the commands it lists (COMPOSER-SLASH-01). The server says which, once the
// person types a slash. The agents that list their skills themselves are not asked about.
const ASKED: ReadonlySet<ComposerRuntime> = new Set<ComposerRuntime>(["codex", "cursor", "antigravity"]);

export function useSkills(models: NativeModels, runtime: ComposerRuntime, project: { readonly path: string; readonly environmentId: string | null } | null, wanted: boolean): NativeModels {
  const key = ASKED.has(runtime) && (project?.environmentId ?? null) === null ? new URLSearchParams({ harness: runtime, ...(project?.path ? { folder: project.path } : {}) }).toString() : null;
  const [read, setRead] = useState<{ readonly key: string; readonly skills: readonly HarnessEntry[] } | null>(null);
  useEffect(() => {
    if (!wanted || key === null) return;
    const asking = new AbortController();
    // The message box works without them, so a server that cannot say leaves the menu as it is.
    fetch(`/api/harness-skills?${key}`, { signal: asking.signal })
      .then(answer => (answer.ok ? (answer.json() as Promise<{ readonly skills: readonly HarnessEntry[] }>) : null))
      .then(said => { if (said) setRead({ key, skills: said.skills }); }, () => {});
    return () => asking.abort();
  }, [key, wanted]);
  const skills = read !== null && read.key === key ? read.skills : null;
  return useMemo(() => {
    if (!skills?.length) return models;
    const listed = new Set((models.commands ?? []).map(entry => entry.name.toLowerCase()));
    return { ...models, commands: [...(models.commands ?? []), ...skills.filter(skill => !listed.has(skill.name.toLowerCase()))] };
  }, [models, skills]);
}
