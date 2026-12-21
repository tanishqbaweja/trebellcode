import { useEffect, useMemo, useState } from "react";
import { fileOptions, sameProject, searchProject, type ComposerProject, type ProjectFile, type mentionAt } from "./mentions";

type Word = NonNullable<ReturnType<typeof mentionAt>>;
interface Search {
  readonly project: ComposerProject;
  readonly before: string;
  readonly query: string;
}
interface Answer {
  readonly request: Search;
  readonly files: readonly ProjectFile[];
  readonly error: string | null;
}

/** A result belongs to a particular request, not a query string. Even an unabortable A after A, B, A cannot replace the final A. */
export function useFileSearch(project: ComposerProject | null, text: string, word: Word | null) {
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const before = word ? text.slice(0, word.start) : "";
  const query = word?.query;
  const request = useMemo(() => project && query ? { project, before, query } : null, [project?.path, project?.environmentId, before, query, attempt]);
  useEffect(() => {
    if (!request) {
      setAnswer(null);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    void searchProject(request.project, request.query, signal).then(
      files => { if (!signal.aborted) setAnswer({ request, files, error: null }); },
      (error: unknown) => { if (!signal.aborted) setAnswer({ request, files: [], error: error instanceof Error ? error.message : "" }); },
    );
    return () => controller.abort();
  }, [request]);
  const current = answer && answer.request === request;
  // Keep a highlight usable immediately after another letter, but only for a narrower query on this very word. Recheck every file.
  const narrower = answer && request && answer.request.before === before && sameProject(request.project, answer.request.project) &&
    request.query.length > answer.request.query.length && request.query.startsWith(answer.request.query);
  const files = word && answer && (current || narrower) ? fileOptions(answer.files, word) : [];
  return {
    files,
    loading: request !== null && !current,
    error: current ? answer.error : null,
    retry: () => setAttempt(value => value + 1),
  };
}
