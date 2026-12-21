import assert from "node:assert/strict";
import test from "node:test";
import { nextKey, type StorageLike } from "../storage/next-storage";
import { DraftStore, EMPTY_DRAFT, NEW_DRAFT_KEY, threadDraftKey, type DraftFile } from "./drafts";

// The drafts (COMPOSER-DRAFT-01): each thread keeps its own draft, with its files and chips, and so does the start screen's new draft;
// they are kept in the browser under trebell-next:drafts, which holds the attached files' paths on the server and never a file's
// contents, and a draft is gone once it is sent or emptied.

/** A storage that records what is written, as the browser's local storage holds it. */
function memoryStorage(initial: Record<string, string> = {}): StorageLike & { readonly values: Map<string, string>; readonly writes: string[] } {
  const values = new Map(Object.entries(initial));
  const writes: string[] = [];
  return {
    values,
    writes,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => {
      writes.push(key);
      values.set(key, value);
    },
  };
}

/** A store whose writes wait for flush(), so a test says when the debounced write happens. */
const storeOn = (storage: StorageLike | null): DraftStore => new DraftStore(storage, { schedule: () => null, cancel: () => {} });

const KEY = nextKey("drafts");
const attached = (name: string, path: string): DraftFile => ({ id: `f-${name}`, state: "attached", name, kind: "file", path, mime: "text/plain", size: 120 });
const stored = (storage: { readonly values: Map<string, string> }): Record<string, unknown> => {
  const text = storage.values.get(KEY);
  return text === undefined ? {} : ((JSON.parse(text) as { drafts: Record<string, unknown> }).drafts ?? {});
};

test("COMPOSER-DRAFT-01 a: each thread keeps its own draft, and a store made after a reload reads each one back", () => {
  const storage = memoryStorage();
  const drafts = storeOn(storage);
  const a = threadDraftKey("th-a");
  const b = threadDraftKey("th-b");
  drafts.setText(a, "Fix A");
  drafts.setText(b, "Fix B");
  assert.equal(drafts.get(a).text, "Fix A");
  assert.equal(drafts.get(b).text, "Fix B");
  assert.equal(drafts.get(threadDraftKey("th-c")), EMPTY_DRAFT, "a thread with no draft has the empty one");
  drafts.flush();
  assert.deepEqual(storage.writes, [KEY], "one write, under the new UI's own key");
  const again = storeOn(storage);
  assert.equal(again.get(a).text, "Fix A");
  assert.equal(again.get(b).text, "Fix B");
});

test("COMPOSER-DRAFT-01: the stored drafts hold each attached file's path, name, kind, type and size, never its contents, and no file still uploading", () => {
  const storage = memoryStorage();
  const drafts = storeOn(storage);
  const key = NEW_DRAFT_KEY;
  const uploading: DraftFile = { id: "f-up", state: "uploading", name: "big.log", kind: "file", path: null, mime: "text/plain", size: 900 };
  drafts.update(key, draft => ({ ...draft, text: "See the log", files: [attached("log.txt", "/home/attachments/1-log.txt"), uploading] }));
  drafts.flush();
  assert.deepEqual(stored(storage), {
    [key]: { text: "See the log", files: [{ name: "log.txt", kind: "file", path: "/home/attachments/1-log.txt", mime: "text/plain", size: 120 }], chips: [] },
  });
  const again = storeOn(storage).get(key);
  assert.equal(again.files.length, 1);
  assert.deepEqual({ ...again.files[0], id: "" }, { ...attached("log.txt", "/home/attachments/1-log.txt"), id: "" });
  assert.equal(again.note, null, "a note is the page's alone");
});

test("COMPOSER-DRAFT-01: a draft emptied or sent is gone from the store and from the browser", () => {
  const storage = memoryStorage();
  const drafts = storeOn(storage);
  const a = threadDraftKey("th-a");
  drafts.setText(a, "Fix A");
  drafts.setText(threadDraftKey("th-b"), "Fix B");
  drafts.flush();
  drafts.setText(a, "");
  drafts.flush();
  assert.deepEqual(Object.keys(stored(storage)), [threadDraftKey("th-b")], "an emptied draft is gone");
  drafts.clear(threadDraftKey("th-b"));
  drafts.flush();
  assert.deepEqual(stored(storage), {}, "a sent draft is gone");
  assert.equal(drafts.get(a), EMPTY_DRAFT);
});

test("COMPOSER-DRAFT-01: a write keeps the drafts another window of the new UI stored meanwhile, and changes only the drafts this one changed", () => {
  const storage = memoryStorage();
  const mine = storeOn(storage);
  const theirs = storeOn(storage);
  mine.setText(threadDraftKey("th-a"), "Mine");
  mine.flush();
  theirs.setText(threadDraftKey("th-b"), "Theirs");
  theirs.flush();
  mine.setText(threadDraftKey("th-a"), "Mine, longer");
  mine.flush();
  assert.deepEqual(stored(storage), {
    [threadDraftKey("th-a")]: { text: "Mine, longer", files: [], chips: [] },
    [threadDraftKey("th-b")]: { text: "Theirs", files: [], chips: [] },
  });
});

test("COMPOSER-DRAFT-01: Home stores one location with text and attachments, never a project setting or an empty choice", () => {
  const storage = memoryStorage();
  const mine = storeOn(storage), theirs = storeOn(storage);
  const folder = { path: "H:/fixtures/parser", environmentId: "elsewhere" };
  const project = { ...folder, effectiveSettings: { defaultPermissionMode: "full" } };
  mine.setHomeTarget(project);
  mine.update(NEW_DRAFT_KEY, draft => ({ ...draft, text: "My work", files: [attached("a", "H:/fixtures/a")] }));
  mine.flush();
  theirs.setHomeTarget(null);
  theirs.flush();
  assert.deepEqual(storage.writes, [KEY]);
  assert.deepEqual(stored(storage)[NEW_DRAFT_KEY], { text: "My work", files: [{ name: "a", kind: "file", path: "H:/fixtures/a", mime: "text/plain", size: 120 }], chips: [], target: folder });
  const afterRestart = storeOn(storage);
  assert.deepEqual(afterRestart.homeTarget, folder);
  afterRestart.setHomeTarget(null);
  afterRestart.flush();
  assert.equal(storeOn(storage).homeTarget, null);
  afterRestart.clear(NEW_DRAFT_KEY);
  afterRestart.flush();
  assert.deepEqual(stored(storage), {});
});

test("COMPOSER-DRAFT-01: choosing a folder or clearing a stale copy leaves the newer Home intact for a restart", () => {
  const storage = memoryStorage(), windowStorage = memoryStorage();
  const folder = { path: "H:/fixtures/parser", environmentId: null };
  storage.values.set(KEY, JSON.stringify({ drafts: { new: { text: "Old", target: folder } } }));
  const first = storeOn(storage), stale = storeOn(storage);
  const other = new DraftStore(storage, undefined, windowStorage);
  first.setText(NEW_DRAFT_KEY, "Newer");
  first.flush();
  stale.clear(NEW_DRAFT_KEY);
  stale.flush();
  assert.equal(storeOn(storage).get(NEW_DRAFT_KEY).text, "Newer");
  other.setHomeTarget(null);
  other.flush();
  assert.equal(storeOn(storage).get(NEW_DRAFT_KEY).text, "Newer");
  const reloaded = new DraftStore(storage, undefined, windowStorage);
  assert.equal(reloaded.get(NEW_DRAFT_KEY).text, "Old");
  assert.equal(reloaded.homeTarget, null);
  reloaded.clear(NEW_DRAFT_KEY);
  reloaded.flush();
  assert.equal(new DraftStore(storage, undefined, windowStorage).get(NEW_DRAFT_KEY), EMPTY_DRAFT);
  assert.equal(storeOn(storage).get(NEW_DRAFT_KEY).text, "Newer");
  assert.deepEqual(storeOn(storage).homeTarget, folder);
});

test("COMPOSER-DRAFT-01: a later reader can change its own project without redirecting the writer's restart copy", () => {
  const storage = memoryStorage(), writer = memoryStorage(), reader = memoryStorage();
  const open = (session = memoryStorage()) => new DraftStore(storage, undefined, session);
  const remote = { path: "H:/fixtures/parser", environmentId: "other" };
  const local = { ...remote, environmentId: null };
  const first = open(writer);
  first.setHomeTarget(remote);
  first.update(NEW_DRAFT_KEY, draft => ({ ...draft, text: "Inspect", files: [attached("a", "H:/fixtures/a")] }));
  first.flush();
  const second = open(reader);
  second.setHomeTarget(local);
  second.flush();
  assert.deepEqual(open(reader).homeTarget, local);
  const restart = open();
  assert.deepEqual(restart.homeTarget, remote);
  assert.equal(restart.get(NEW_DRAFT_KEY).text, "Inspect");
  assert.equal(restart.get(NEW_DRAFT_KEY).files[0]?.path, "H:/fixtures/a");
  const reloaded = open(writer);
  reloaded.setHomeTarget(null);
  reloaded.flush();
  assert.equal(open().homeTarget, null, "the writer can deliberately move its own draft to General after reload");
  const edited = open(reader);
  edited.setText(NEW_DRAFT_KEY, "Inspect locally");
  edited.flush();
  assert.deepEqual(open().homeTarget, local);
  assert.equal(open().get(NEW_DRAFT_KEY).text, "Inspect locally");
});

test("COMPOSER-DRAFT-01: clearing a reloaded legacy attachment compares the file and chip contents, not JSON field order", () => {
  const session = memoryStorage(), folder = { path: "H:/fixtures/parser", environmentId: "other" };
  const file = { path: "H:/fixtures/a", name: "a", kind: "file", mime: "text/plain", size: 120, mention: "src/a" };
  const storage = memoryStorage({
    [KEY]: JSON.stringify({ drafts: { new: { text: "Inspect", files: [file], chips: [{ path: "src/a", type: "mention" }] } } }),
    [nextKey("composer")]: JSON.stringify({ draftFolder: folder }),
  });
  const open = () => new DraftStore(storage, undefined, session);
  assert.deepEqual(open().homeTarget, folder);
  const reloaded = open();
  assert.equal(reloaded.get(NEW_DRAFT_KEY).files[0]?.path, file.path);
  assert.deepEqual(reloaded.get(NEW_DRAFT_KEY).chips, [{ type: "mention", path: "src/a" }]);
  reloaded.clear(NEW_DRAFT_KEY);
  reloaded.flush();
  assert.equal(open().get(NEW_DRAFT_KEY), EMPTY_DRAFT);
  assert.equal(storeOn(storage).get(NEW_DRAFT_KEY), EMPTY_DRAFT);
});

test("COMPOSER-DRAFT-01: only old drafts fall back to the previous location key, not General or an unreadable destination", () => {
  const folder = { path: "H:/fixtures/parser", environmentId: "other" };
  const storage = memoryStorage({ [nextKey("composer")]: JSON.stringify({ draftFolder: folder }) });
  const read = (fields: object) => {
    storage.values.set(KEY, JSON.stringify({ drafts: { new: { text: "Keep me", ...fields } } }));
    return storeOn(storage).homeTarget;
  };
  assert.deepEqual(read({}), folder);
  assert.equal(read({ target: null }), null);
  assert.equal(read({ target: { path: folder.path } }), "choose");
  assert.deepEqual(read({ target: { openingThread: "thread-1" } }), { openingThread: "thread-1" });
  storage.values.delete(nextKey("composer"));
  assert.equal(read({}), "choose");
});

test("COMPOSER-DRAFT-01: stored drafts that cannot be read are left out, and the readable ones are kept", () => {
  const good = { text: "Kept", files: [{ name: "a.txt", kind: "file", path: "/a.txt", mime: "text/plain", size: 3 }], chips: [{ type: "mention", path: "src/a.js" }] };
  const storage = memoryStorage({
    [KEY]: JSON.stringify({
      drafts: {
        good,
        noText: { files: [] },
        badFile: { text: "File without a path", files: [{ name: "b.txt", kind: "file", mime: "", size: 1 }], chips: [] },
        badKind: { text: "Odd kind", files: [{ name: "c", kind: "spreadsheet", path: "/c", mime: "", size: 1 }], chips: [] },
      },
    }),
  });
  const drafts = storeOn(storage);
  assert.equal(drafts.get("good").text, "Kept");
  assert.equal(drafts.get("good").files[0]?.path, "/a.txt");
  assert.deepEqual(drafts.get("good").chips, [{ type: "mention", path: "src/a.js" }]);
  assert.equal(drafts.get("noText"), EMPTY_DRAFT);
  assert.equal(drafts.get("badFile").text, "File without a path", "the draft stays, without the file it cannot name");
  assert.deepEqual(drafts.get("badFile").files, []);
  assert.deepEqual(drafts.get("badKind").files, []);
  assert.equal(storeOn(memoryStorage({ [KEY]: "not json" })).get("good"), EMPTY_DRAFT);
  assert.equal(storeOn(null).get("good"), EMPTY_DRAFT, "no storage reads as empty");
});

test("COMPOSER-DRAFT-01: a change wakes only the listeners of its own draft, and a draft that did not change keeps its object", () => {
  const drafts = storeOn(memoryStorage());
  const woken: string[] = [];
  const a = threadDraftKey("th-a");
  const stopA = drafts.subscribe(a, () => woken.push("a"));
  drafts.subscribe(threadDraftKey("th-b"), () => woken.push("b"));
  drafts.setText(a, "Fix");
  const held = drafts.get(a);
  drafts.setText(a, "Fix");
  assert.equal(drafts.get(a), held, "the same text changes nothing");
  assert.deepEqual(woken, ["a"]);
  stopA();
  drafts.setText(a, "Fix it");
  assert.deepEqual(woken, ["a"], "a listener that stopped is not woken");
});

test("COMPOSER-DRAFT-01: a write that waits is made once, after the last change, and flush makes it at once", () => {
  const storage = memoryStorage();
  const scheduled: (() => void)[] = [];
  const drafts = new DraftStore(storage, { schedule: run => (scheduled.push(run), scheduled.length), cancel: handle => scheduled.splice(Number(handle) - 1, 1, () => {}) });
  drafts.setText("k", "a");
  drafts.setText("k", "ab");
  drafts.setText("k", "abc");
  assert.deepEqual(storage.writes, [], "nothing written while the person types");
  for (const run of scheduled) run();
  assert.deepEqual(storage.writes, [KEY], "one write for the three changes");
  assert.equal((stored(storage)["k"] as { text: string }).text, "abc");
});
