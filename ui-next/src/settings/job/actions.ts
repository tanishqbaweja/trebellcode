import { askJobs, jobs, learnFrom } from "./jobs";

// What a person does with a job. The rest of it, which every window needs from its start, is in jobs.ts.

/** Starts a slow action through the route of its chapter. Why it could not start stands in its row, as a failure of it would. */
export async function startJob(key: string, url: string, body: Readonly<Record<string, unknown>>): Promise<void> {
  try {
    learnFrom(await askJobs(url, { job: true, ...body }));
  } catch (error) {
    jobs.setState(({ refused }) => ({ refused: { ...refused, [key]: error instanceof Error ? error.message : String(error) } }));
  }
}
/** Starts several with one press, through a route that answers with all of them. Gives why they could not start, or null. */
export async function startJobs(url: string, body: Readonly<Record<string, unknown>>): Promise<string | null> {
  try {
    const { jobs: started } = (await askJobs(url, { job: true, ...body })) as { readonly jobs?: unknown };
    if (Array.isArray(started)) for (const job of started) learnFrom({ job });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}
/** Stops a job, or gives it the code it waits for. One that has ended meanwhile says so by itself. */
export async function toJob(id: string, action: "cancel" | "answer", value?: string): Promise<void> {
  learnFrom(await askJobs("/api/jobs", { action, id, ...(value === undefined ? {} : { value }) }).catch(() => null));
}
