import type { Refusal } from "../values";
import { askJobs, jobs, learnFrom } from "./jobs";

// What a person does with a job. The rest of it, which every window needs from its start, is in jobs.ts.

const wordsOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Starts a slow action through the route of its chapter, and gives its id. Why it could not start stands in its row, as a failure of it would, unless takes
 * says that it is seen to: a refusal that asks the person something first.
 */
export async function startJob(key: string, url: string, body: Readonly<Record<string, unknown>>, takes: (error: unknown) => boolean = () => false): Promise<string | null> {
  try {
    const answer = await askJobs(url, { job: true, ...body });
    learnFrom(answer);
    return (answer as { readonly job?: { readonly id?: string } | null } | null)?.job?.id ?? null;
  } catch (error) {
    if (!takes(error)) jobs.setState(({ refused }) => ({ refused: { ...refused, [key]: wordsOf(error) } }));
    return null;
  }
}
/** Starts several with one press, through a route that answers with all of them. Gives why they could not start, or null. */
export async function startJobs(url: string, body: Readonly<Record<string, unknown>>): Promise<string | null> {
  try {
    const { jobs: started } = (await askJobs(url, { job: true, ...body })) as { readonly jobs?: unknown };
    if (Array.isArray(started)) for (const job of started) learnFrom({ job });
    return null;
  } catch (error) {
    return wordsOf(error);
  }
}
/** Why a job does not take an answer, as its chapter's code or the server's words. */
export interface NotTaken {
  readonly code: string;
  readonly words: string;
}
/** Stops a job, or gives it the code it waits for. One that has ended meanwhile says so by itself; one that cannot take the answer goes on waiting, and that is given. */
export async function toJob(id: string, action: "cancel" | "answer", value?: string): Promise<NotTaken | null> {
  try {
    learnFrom(await askJobs("/api/jobs", { action, id, ...(value === undefined ? {} : { value }) }));
  } catch (error) {
    const code = (error as Partial<Refusal>).answer?.["code"];
    if (typeof code === "string" && !["no-job", "not-waiting", "cannot-cancel"].includes(code)) return { code, words: wordsOf(error) };
  }
  return null;
}
