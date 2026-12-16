import assert from "node:assert/strict";
import test from "node:test";
import { Attacher, PASTE_NAME, type FileSource, type StoredFile, type Uploader } from "./attach";
import { DraftStore, type DraftFile, type NoteLine } from "./drafts";
import { MAX_FILES } from "./limits";

// Attaching files (COMPOSER-ATTACH-01) and the long paste (COMPOSER-PASTE-01): each file is checked at once, a folder and a file over its
// limit are refused by name and leave no chip, the files taken show as uploading until the server has them, a file the browser cannot
// read or the server cannot keep is named with why and leaves no chip, and a draft holds up to 100 files. A long paste attaches as a text
// file, and when that file cannot be made its text goes into the draft after all.

const MB = 1024 * 1024;
const KEY = "thread:th-a";
const drafts = (): DraftStore => new DraftStore(null, { schedule: () => null, cancel: () => {} });

/** A file as the browser gives it: read() gives its contents as base64, or fails with the browser's reason. */
const source = (name: string, size: number, type = "text/plain", { folder = false, unreadable = null }: { folder?: boolean; unreadable?: string | null } = {}): FileSource => ({
  name,
  size,
  type,
  folder,
  read: () => (unreadable === null ? Promise.resolve(Buffer.from(`contents of ${name}`).toString("base64")) : Promise.reject(new Error(unreadable))),
});

/** An uploader that answers each upload when the test says, records what it was sent, and fails the names it is told to. */
function uploader({ refuse = {} as Record<string, string> } = {}) {
  const sent: { route: "blob" | "text"; name: string; body: Record<string, unknown> }[] = [];
  const waiting: { readonly name: string; readonly answer: () => void; readonly signal: AbortSignal }[] = [];
  const answer = (route: "blob" | "text", name: string, body: Record<string, unknown>, signal: AbortSignal, size: number, mime: string): Promise<StoredFile> =>
    new Promise((resolve, reject) => {
      sent.push({ route, name, body });
      signal.addEventListener("abort", () => reject(signal.reason));
      waiting.push({
        name,
        signal,
        answer: () => (refuse[name] === undefined ? resolve({ path: `/home/attachments/1-${name}`, name, size, mime }) : reject(new Error(refuse[name]))),
      });
    });
  const upload: Uploader = {
    blob: (file, signal) => answer("blob", file.name, file, signal, 4096, file.mime),
    text: (file, signal) => answer("text", file.name, file, signal, Buffer.byteLength(file.text), "text/plain"),
  };
  // Answers every upload waiting now and those that start while they finish, until none waits.
  const answerAll = async (): Promise<void> => {
    for (let rounds = 0; rounds < 200; rounds += 1) {
      await new Promise(resolve => setTimeout(resolve, 0));
      const next = waiting.shift();
      if (next) next.answer();
      else if (rounds > 3) return;
    }
  };
  return { upload, sent, waiting, answerAll };
}

const lines = (store: DraftStore): readonly NoteLine[] => store.get(KEY).note?.lines ?? [];
const chips = (store: DraftStore): readonly DraftFile[] => store.get(KEY).files;

test("COMPOSER-ATTACH-01 a: a 12 MB PNG and a 1 MB text file dropped together: the PNG is refused by its name with the 10 MB limit, and the text file shows as uploading until it is in", async () => {
  const store = drafts();
  const server = uploader();
  const done = new Attacher(store, server.upload).attach(KEY, [source("shot.png", 12 * MB, "image/png"), source("notes.txt", 1 * MB)]);
  assert.deepEqual(lines(store), [{ id: "composer.attach.imageTooLarge", values: { name: "shot.png" } }], "refused at once, before any upload");
  assert.deepEqual(chips(store).map(file => [file.name, file.state, file.kind]), [["notes.txt", "uploading", "file"]]);
  await server.answerAll();
  await done;
  assert.deepEqual(chips(store).map(file => [file.name, file.state, file.path, file.size]), [["notes.txt", "attached", "/home/attachments/1-notes.txt", 4096]]);
  assert.deepEqual(server.sent.map(item => item.name), ["notes.txt"], "the refused file is never read or sent");
  assert.equal(server.sent[0]?.body["mime"], "text/plain");
  assert.equal(server.sent[0]?.body["dataBase64"], Buffer.from("contents of notes.txt").toString("base64"));
});

test("COMPOSER-ATTACH-01: a file over 50 MB is refused by its name with that limit, and an image of 10 MB exactly is taken", async () => {
  const store = drafts();
  const server = uploader();
  const done = new Attacher(store, server.upload).attach(KEY, [source("capture.mov", 51 * MB, "video/quicktime"), source("edge.png", 10 * MB, "image/png")]);
  assert.deepEqual(lines(store), [{ id: "composer.attach.fileTooLarge", values: { name: "capture.mov" } }]);
  await server.answerAll();
  await done;
  assert.deepEqual(chips(store).map(file => [file.name, file.kind]), [["edge.png", "image"]]);
});

test("COMPOSER-ATTACH-01 b: a dropped folder is named as a folder and leaves no chip, and the file dropped with it attaches", async () => {
  const store = drafts();
  const server = uploader();
  const done = new Attacher(store, server.upload).attach(KEY, [source("assets", 0, "", { folder: true }), source("notes.txt", 20)]);
  assert.deepEqual(lines(store), [{ id: "composer.attach.folder", values: { name: "assets" } }]);
  await server.answerAll();
  await done;
  assert.deepEqual(chips(store).map(file => file.name), ["notes.txt"]);
});

test("COMPOSER-ATTACH-01: a file the browser cannot read is named with the browser's reason and leaves no chip; the files taken with it stay", async () => {
  const store = drafts();
  const server = uploader();
  const reason = "The requested file could not be read, typically due to permission problems that have occurred after a reference to a file was acquired.";
  const done = new Attacher(store, server.upload).attach(KEY, [source("locked.txt", 20, "text/plain", { unreadable: reason }), source("notes.txt", 20)]);
  assert.equal(chips(store).length, 2, "both show as uploading at first");
  await server.answerAll();
  await done;
  assert.deepEqual(lines(store), [{ id: "composer.attach.unreadable", values: { name: "locked.txt" }, reason }]);
  assert.deepEqual(chips(store).map(file => [file.name, file.state]), [["notes.txt", "attached"]]);
  assert.deepEqual(server.sent.map(item => item.name), ["notes.txt"], "a file that cannot be read is not sent");
});

test("COMPOSER-ATTACH-01: a file the server cannot keep is named with the server's reason and leaves no chip behind", async () => {
  const store = drafts();
  const server = uploader({ refuse: { "notes.txt": "No space left on the disk" } });
  const done = new Attacher(store, server.upload).attach(KEY, [source("notes.txt", 20), source("plan.md", 20)]);
  await server.answerAll();
  await done;
  assert.deepEqual(lines(store), [{ id: "composer.attach.failed", values: { name: "notes.txt" }, reason: "No space left on the disk" }]);
  assert.deepEqual(chips(store).map(file => file.name), ["plan.md"]);
});

test("COMPOSER-ATTACH-01 d: with 98 files attached, 5 more add 2, and the note says 3 were left out", async () => {
  const store = drafts();
  const server = uploader();
  const held = Array.from({ length: 98 }, (_, index): DraftFile => ({ id: `held-${String(index)}`, state: "attached", name: `held-${String(index)}.txt`, kind: "file", path: `/held-${String(index)}.txt`, mime: "text/plain", size: 1 }));
  store.update(KEY, draft => ({ ...draft, files: held }));
  const done = new Attacher(store, server.upload).attach(KEY, ["a", "b", "c", "d", "e"].map(name => source(`${name}.txt`, 10)));
  assert.equal(chips(store).length, MAX_FILES);
  assert.deepEqual(lines(store), [{ id: "composer.attach.leftOut", values: { count: 3 } }]);
  await server.answerAll();
  await done;
  assert.deepEqual(chips(store).slice(98).map(file => file.name), ["a.txt", "b.txt"], "the first two given are taken");
});

test("COMPOSER-ATTACH-01: files refused for their size or as folders take no room: the room goes to the files that can be attached", async () => {
  const store = drafts();
  const server = uploader();
  store.update(KEY, draft => ({ ...draft, files: Array.from({ length: 99 }, (_, index): DraftFile => ({ id: `h${String(index)}`, state: "attached", name: "x", kind: "file", path: `/x${String(index)}`, mime: "", size: 1 })) }));
  const done = new Attacher(store, server.upload).attach(KEY, [source("huge.png", 11 * MB, "image/png"), source("fits.txt", 5)]);
  assert.deepEqual(lines(store), [{ id: "composer.attach.imageTooLarge", values: { name: "huge.png" } }]);
  await server.answerAll();
  await done;
  assert.equal(chips(store).at(-1)?.name, "fits.txt");
});

test("COMPOSER-ATTACH-01: each file shows the mark of its kind: image, recording, video, document or another file", async () => {
  const store = drafts();
  const server = uploader();
  const done = new Attacher(store, server.upload).attach(KEY, [
    source("shot.png", 10, "image/png"),
    source("memo.m4a", 10, "audio/mp4"),
    source("demo.mkv", 10, ""),
    source("report.docx", 10, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    source("spec.pdf", 10, "application/pdf"),
    source("data.csv", 10, "text/csv"),
  ]);
  assert.deepEqual(chips(store).map(file => file.kind), ["image", "audio", "video", "document", "document", "file"]);
  await server.answerAll();
  await done;
});

test("COMPOSER-ATTACH-01: removing a chip while its file uploads stops the upload and leaves nothing behind, and a new attach replaces the last attach's note", async () => {
  const store = drafts();
  const server = uploader();
  const attacher = new Attacher(store, server.upload);
  const first = attacher.attach(KEY, [source("big.png", 11 * MB, "image/png"), source("notes.txt", 20)]);
  await new Promise(resolve => setTimeout(resolve, 0));
  const id = chips(store)[0]?.id ?? "";
  assert.equal(server.waiting.length, 1, "the upload is on its way");
  attacher.remove(KEY, id);
  assert.deepEqual(chips(store), []);
  assert.equal(server.waiting[0]?.signal.aborted, true, "its upload is stopped");
  await server.answerAll();
  await first;
  assert.deepEqual(chips(store), [], "an upload stopped never brings its chip back");
  assert.equal(lines(store).length, 1, "and adds no note");
  const second = attacher.attach(KEY, [source("plan.md", 20)]);
  assert.equal(store.get(KEY).note, null, "an attach with nothing to say clears the last attach's note");
  await server.answerAll();
  await second;
});

/** A file as the browser gives it, whose reads are counted in reads: the attacher holds a file's contents from its read on. */
const counted = (reads: string[], file: FileSource): FileSource => ({
  ...file,
  read: () => {
    reads.push(file.name);
    return file.read();
  },
});
const settle = (ms = 20): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

test("COMPOSER-ATTACH-01: a drop of 40 files of 45 MB shows 40 chips as uploading at once and uploads one file at a time, each read only as its upload starts, in the order given", async () => {
  const store = drafts();
  const server = uploader();
  const reads: string[] = [];
  const files = Array.from({ length: 40 }, (_, index) => counted(reads, source(`capture-${String(index)}.mov`, 45 * MB, "video/quicktime")));
  const done = new Attacher(store, server.upload).attach(KEY, files);
  assert.deepEqual(new Set(chips(store).map(file => file.state)), new Set(["uploading"]));
  assert.equal(chips(store).length, 40);
  await settle();
  assert.deepEqual({ reads: reads.length, uploads: server.waiting.length }, { reads: 1, uploads: 1 }, "files read and uploads on their way at once");
  server.waiting.shift()?.answer();
  await settle();
  assert.deepEqual({ reads: reads.length, uploads: server.waiting.length }, { reads: 2, uploads: 1 }, "the next file is read once the first is in");
  assert.equal(chips(store)[0]?.state, "attached");
  await server.answerAll();
  await done;
  assert.deepEqual(reads, files.map(file => file.name));
  assert.deepEqual(server.sent.map(item => item.name), reads);
  assert.deepEqual(new Set(chips(store).map(file => file.state)), new Set(["attached"]));
});

test("COMPOSER-ATTACH-01: a chip removed while its file waits for the uploads before it goes at once, and its file is never read or sent", async () => {
  const store = drafts();
  const server = uploader();
  const reads: string[] = [];
  const attacher = new Attacher(store, server.upload);
  const done = attacher.attach(KEY, ["first.txt", "second.txt", "third.txt"].map(name => counted(reads, source(name, 20))));
  await settle();
  attacher.remove(KEY, chips(store)[1]?.id ?? "");
  assert.deepEqual(chips(store).map(file => file.name), ["first.txt", "third.txt"]);
  await server.answerAll();
  await done;
  assert.deepEqual(reads, ["first.txt", "third.txt"]);
  assert.deepEqual(server.sent.map(item => item.name), ["first.txt", "third.txt"]);
  assert.deepEqual(chips(store).map(file => [file.name, file.state]), [["first.txt", "attached"], ["third.txt", "attached"]]);
  assert.equal(store.get(KEY).note, null, "a chip the person removed is not named");
});

test("COMPOSER-ATTACH-01: files the desktop's picker gives by path are taken in one at a time, and a long paste waits for the uploads before it", async () => {
  const store = drafts();
  const server = uploader();
  const imports: { readonly path: string; readonly answer: () => void }[] = [];
  const importPath = (path: string): Promise<StoredFile> => new Promise(resolve => imports.push({ path, answer: () => resolve({ path, name: path, size: 1, mime: "" }) }));
  const attacher = new Attacher(store, { ...server.upload, importPath });
  const picked = attacher.attachPaths(KEY, ["C:\\work\\a.txt", "C:\\work\\b.txt"]);
  const pasted = attacher.paste(KEY, "x".repeat(40_000), { start: 0, end: 0, draft: "" });
  await settle();
  assert.deepEqual(imports.map(item => item.path), ["C:\\work\\a.txt"]);
  assert.deepEqual(server.sent, []);
  imports[0]?.answer();
  await settle();
  assert.deepEqual(imports.map(item => item.path), ["C:\\work\\a.txt", "C:\\work\\b.txt"]);
  assert.deepEqual(server.sent, [], "the paste waits for the second file");
  imports[1]?.answer();
  await picked;
  await server.answerAll();
  await pasted;
  assert.deepEqual(chips(store).map(file => [file.name, file.state]), [["a.txt", "attached"], ["b.txt", "attached"], [PASTE_NAME, "attached"]]);
});

test("COMPOSER-PASTE-01 a: a long paste attaches as a text file of its own, the pasted kind, while the draft keeps what it had", async () => {
  const store = drafts();
  const server = uploader();
  store.setText(KEY, "Before ");
  const text = "x".repeat(40_000);
  const done = new Attacher(store, server.upload).paste(KEY, text, { start: 7, end: 7, draft: "Before " });
  assert.deepEqual(chips(store).map(file => [file.kind, file.state, file.size]), [["pasted", "uploading", 40_000]]);
  await server.answerAll();
  await done;
  assert.equal(store.get(KEY).text, "Before ");
  assert.deepEqual(chips(store).map(file => [file.kind, file.state, file.name, file.mime]), [["pasted", "attached", PASTE_NAME, "text/plain"]]);
  assert.deepEqual(server.sent.map(item => [item.route, item.name, String(item.body["text"]).length]), [["text", PASTE_NAME, 40_000]]);
});

test("COMPOSER-PASTE-01 b: when the text file cannot be made, the paste goes into the draft where the caret was, and the note says why", async () => {
  const store = drafts();
  const server = uploader({ refuse: { [PASTE_NAME]: "The attachments folder is read only" } });
  store.setText(KEY, "Start end");
  const text = "y".repeat(40_000);
  const done = new Attacher(store, server.upload).paste(KEY, text, { start: 6, end: 6, draft: "Start end" });
  await server.answerAll();
  await done;
  assert.equal(store.get(KEY).text, `Start ${text}end`);
  assert.deepEqual(chips(store), []);
  assert.deepEqual(store.get(KEY).note, { kind: "paste", lines: [{ id: "composer.paste.failed", reason: "The attachments folder is read only" }] });
});

test("COMPOSER-PASTE-01: a paste whose file could not be made after the person typed on goes after what they typed, never in place of it", async () => {
  const store = drafts();
  const server = uploader({ refuse: { [PASTE_NAME]: "Refused" } });
  store.setText(KEY, "Start");
  const done = new Attacher(store, server.upload).paste(KEY, "z".repeat(33_000), { start: 0, end: 5, draft: "Start" });
  store.setText(KEY, "Start and more");
  await server.answerAll();
  await done;
  assert.equal(store.get(KEY).text, `Start and more\n${"z".repeat(33_000)}`);
});

test("COMPOSER-PASTE-01: with 100 files already on the draft, a long paste goes into the draft and the note says it could not be attached", async () => {
  const store = drafts();
  const server = uploader();
  store.update(KEY, draft => ({ ...draft, text: "Hi", files: Array.from({ length: MAX_FILES }, (_, index): DraftFile => ({ id: `h${String(index)}`, state: "attached", name: "x", kind: "file", path: `/x${String(index)}`, mime: "", size: 1 })) }));
  await new Attacher(store, server.upload).paste(KEY, "w".repeat(40_000), { start: 2, end: 2, draft: "Hi" });
  assert.equal(store.get(KEY).text, `Hi${"w".repeat(40_000)}`);
  assert.equal(chips(store).length, MAX_FILES);
  assert.equal(store.get(KEY).note?.kind, "paste");
  assert.deepEqual(server.sent, [], "nothing is sent for a file there is no room for");
});

test("COMPOSER-ATTACH-01: files the desktop's picker gives by path are taken in by the server, named by their file names, with room for 100, and a file it refuses is named with its reason", async () => {
  const store = drafts();
  const taken: string[] = [];
  const importPath = (path: string, signal: AbortSignal): Promise<StoredFile> =>
    new Promise((resolve, reject) => {
      taken.push(path);
      signal.addEventListener("abort", () => reject(signal.reason));
      setTimeout(() => (path.endsWith("huge.png") ? reject(new Error("Image is larger than 10 MB")) : resolve({ path, name: path, size: 2048, mime: "" })), 0);
    });
  const server = uploader();
  store.update(KEY, draft => ({ ...draft, files: Array.from({ length: 97 }, (_, index): DraftFile => ({ id: `h${String(index)}`, state: "attached", name: "x", kind: "file", path: `/x${String(index)}`, mime: "", size: 1 })) }));
  const done = new Attacher(store, { ...server.upload, importPath }).attachPaths(KEY, ["C:\\work\\shot.png", "/home/me/huge.png", "C:\\work\\notes.md", "C:\\work\\left-out.txt"]);
  assert.deepEqual(chips(store).slice(97).map(file => [file.name, file.state, file.kind, file.mime]), [
    ["shot.png", "uploading", "image", "image/png"],
    ["huge.png", "uploading", "image", "image/png"],
    ["notes.md", "uploading", "file", ""],
  ]);
  assert.deepEqual(lines(store), [{ id: "composer.attach.leftOut", values: { count: 1 } }]);
  await done;
  assert.deepEqual(taken, ["C:\\work\\shot.png", "/home/me/huge.png", "C:\\work\\notes.md"], "nothing is sent for a file there is no room for");
  assert.deepEqual(chips(store).slice(97).map(file => [file.name, file.state, file.path]), [
    ["shot.png", "attached", "C:\\work\\shot.png"],
    ["notes.md", "attached", "C:\\work\\notes.md"],
  ]);
  assert.deepEqual(lines(store), [
    { id: "composer.attach.leftOut", values: { count: 1 } },
    { id: "composer.attach.failed", values: { name: "huge.png" }, reason: "Image is larger than 10 MB" },
  ]);
  assert.deepEqual(server.sent, [], "a file of this computer is never read by the page");
});
