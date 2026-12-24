import assert from "node:assert/strict";
import test from "node:test";
import type { Job } from "../../protocol/wire";
import { startJob, toJob } from "./actions";
import { failedJobs } from "./failed";
import { jobKey, jobRuns, jobs, learnFrom, readJobs, showJob } from "./jobs";

// The slow actions as a window knows them (SETTINGS-JOB-01): which job a row shows, and which failure becomes a notice. The server is played.
const job = (id: string, more: Partial<Job> = {}): Job => ({ id, kind: "storage.clean", target: null, state: "running", step: "Cleaning up", percent: null, startedAtMs: 1_000, endedAtMs: null, canCancel: true, needs: null, result: null, error: null, ...more });
const failed = (id: string, message = "The disk is full."): Job => job(id, { state: "failed", endedAtMs: 2_000, error: { code: null, message } });
const KEY = jobKey("storage.clean");
const known = () => jobs.getState().known[KEY];
function fresh(t: { after(run: () => void): void }, answer: (url: string, body: unknown) => { status?: number; json: unknown } = () => ({ json: {} })) {
  jobs.setState({ known: {}, refused: {} });
  failedJobs.setState({}, true);
  const real = globalThis.fetch, asked: unknown[] = [];
  globalThis.fetch = (async (url: string, init?: { body?: string }) => {
    const body: unknown = init?.body === undefined ? null : JSON.parse(init.body);
    asked.push([url, body]);
    const { status = 200, json } = answer(url, body);
    return { ok: status < 300, status, json: async () => json };
  }) as unknown as typeof fetch;
  t.after(() => { globalThis.fetch = real; });
  return asked;
}

test("SETTINGS-JOB-01: a row shows the newest job of its kind, nothing follows an end, and what is no job changes nothing", t => {
  fresh(t);
  learnFrom({ job: job("job-1") });
  assert.equal(jobRuns(known()), true);
  learnFrom({ job: job("job-1", { state: "done", endedAtMs: 1_500, result: { files: 1 } }) });
  learnFrom({ job: job("job-1", { percent: 50 }) });
  assert.deepEqual([known()?.state, jobRuns(known())], ["done", false], "a frame that was late changes nothing");
  learnFrom({ job: job("job-2", { startedAtMs: 3_000 }) });
  learnFrom({ job: failed("job-1") });
  assert.equal(known()?.id, "job-2");
  for (const none of [null, {}, { job: null }, { job: { id: 3 } }]) learnFrom(none);
  assert.deepEqual(Object.keys(jobs.getState().known), [KEY]);
  // Jobs of one kind are told apart by what they are about, whatever the order of its parts.
  assert.equal(jobKey("harness.signIn", { harness: "claude", profile: "work" }), jobKey("harness.signIn", { profile: "work", harness: "claude" }));
  assert.notEqual(jobKey("harness.signIn", { harness: "claude", profile: "work" }), jobKey("harness.signIn", { harness: "claude", profile: "own" }));
});

test("SETTINGS-JOB-01 c: a failure is left to a notice only when this window saw the job run and no row shows it, until a row does or it is started again", t => {
  fresh(t);
  const unsaid = () => Object.keys(failedJobs.getState());
  learnFrom({ job: failed("job-0") });
  assert.deepEqual(unsaid(), [], "one that had failed before this window came is only said in its row");
  learnFrom({ job: job("job-1", { startedAtMs: 1_001 }) });
  learnFrom({ job: failed("job-1") });
  assert.deepEqual(failedJobs.getState(), { [KEY]: { name: { id: "settings.job.name.clean" }, reason: "The disk is full.", setting: "storage.now" } });
  const leave = showJob(KEY);
  assert.deepEqual(unsaid(), []);
  learnFrom({ job: job("job-2", { startedAtMs: 1_002 }) });
  learnFrom({ job: failed("job-2") });
  assert.deepEqual(unsaid(), [], "its row says it");
  leave();
  learnFrom({ job: job("job-3", { startedAtMs: 1_003 }) });
  learnFrom({ job: failed("job-3") });
  assert.deepEqual(unsaid(), [KEY]);
  learnFrom({ job: job("job-4", { startedAtMs: 1_004 }) });
  assert.deepEqual(unsaid(), []);
});

test("SETTINGS-JOB-01, WIRE-JOB-01: a job is started through its chapter's route, one that cannot start says why in its row, an answer and a cancel go to its id, and a window that comes back hears of an end it missed", async t => {
  let refuse = true;
  const asked = fresh(t, (url, body) => {
    if (url === "/api/storage-cleanup") return refuse ? { status: 400, json: { error: "Set a rule first." } } : { status: 202, json: { job: job("job-1") } };
    return body === null ? { json: { jobs: [failed("job-1"), { id: 3 }] } } : { json: { job: job("job-1", { step: "Stopping" }) } };
  });
  await startJob(KEY, "/api/storage-cleanup", { do: "clean" });
  assert.deepEqual([jobs.getState().refused[KEY], known()], ["Set a rule first.", undefined]);
  refuse = false;
  await startJob(KEY, "/api/storage-cleanup", { do: "clean" });
  assert.deepEqual([jobs.getState().refused, known()?.id], [{}, "job-1"]);
  await toJob("job-1", "cancel");
  assert.equal(known()?.step, "Stopping");
  await toJob("job-1", "answer", "ABCD");
  await readJobs();
  assert.deepEqual([known()?.state, Object.keys(failedJobs.getState())], ["failed", [KEY]]);
  assert.deepEqual(asked, [
    ["/api/storage-cleanup", { job: true, do: "clean" }], ["/api/storage-cleanup", { job: true, do: "clean" }],
    ["/api/jobs", { action: "cancel", id: "job-1" }], ["/api/jobs", { action: "answer", id: "job-1", value: "ABCD" }], ["/api/jobs", null],
  ]);
});
