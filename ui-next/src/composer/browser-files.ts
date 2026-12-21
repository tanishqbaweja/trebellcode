import type { FileSource, StoredFile, Uploader } from "./attach";

// The browser's side of attaching (COMPOSER-ATTACH-01): the files a person picks, drops or pastes, each read as base64 only as its upload
// starts (the attacher uploads one at a time), and the server's attachment routes they go to (POST /api/attachments/blob, /text and
// /import, src/gui-server.mjs). A dropped folder comes as an entry the browser marks as a directory. In the desktop app the picker is the
// desktop's, which gives paths that the server takes in itself; in a browser tab it is the browser's own.

/** A file the browser gave, for the attacher: read gives its contents as base64, or fails with the browser's reason. */
export function fileSource(file: File): FileSource {
  return { name: file.name, size: file.size, type: file.type, folder: false, read: () => readBase64(file) };
}

const folderSource = (name: string): FileSource => ({ name, size: 0, type: "", folder: true, read: () => Promise.reject(new Error("")) });

/** The files a drop holds, a folder named as one. They are read from the drop as it happens: its items are gone once its event ends. */
export function droppedSources(data: DataTransfer): FileSource[] {
  const items = [...data.items].filter(item => item.kind === "file");
  if (items.length === 0) return [...data.files].map(fileSource);
  return items.flatMap(item => {
    const entry = item.webkitGetAsEntry();
    const file = item.getAsFile();
    if (entry?.isDirectory) return [folderSource(entry.name || file?.name || "")];
    return file ? [fileSource(file)] : [];
  });
}

/** Whether a drag holds files. */
export const holdsFiles = (data: DataTransfer | null): boolean => data !== null && [...data.types].includes("Files");

function readBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error(""));
    reader.readAsDataURL(file);
  });
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => value !== null && typeof value === "object" && !Array.isArray(value);

// The server's answer: the JSON it sent, or, for an answer that is not OK, an error with the server's reason.
async function post(path: string, body: unknown, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body), signal });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const reason = isRecord(data) ? (data["error"] ?? data["message"]) : null;
    throw new Error(typeof reason === "string" && reason ? reason : `${String(response.status)} ${response.statusText}`.trim());
  }
  return data;
}

function stored(value: unknown, mime = ""): StoredFile {
  if (!isRecord(value) || typeof value["path"] !== "string" || !value["path"]) throw new Error("");
  const size = value["size"];
  return {
    path: value["path"],
    name: typeof value["name"] === "string" ? value["name"] : "",
    size: typeof size === "number" && size >= 0 ? size : 0,
    mime: typeof value["mime"] === "string" ? value["mime"] : mime,
  };
}

/** The server's attachment routes, on the page's own origin. */
export const serverUploader: Uploader = {
  blob: async (file, signal) => stored(await post("/api/attachments/blob", file, signal)),
  text: async (file, signal) => stored(await post("/api/attachments/text", file, signal)),
  importPath: async (path, signal, environmentId) => {
    const answer = await post("/api/attachments/import", { paths: [path], ...(environmentId ? { environmentId } : {}) }, signal);
    return stored(isRecord(answer) && Array.isArray(answer["files"]) ? answer["files"][0] : null);
  },
};

interface DesktopBridge {
  readonly pickFiles?: () => Promise<readonly string[] | null | undefined>;
}

/** The desktop app's file picker, which gives the paths picked; null in a browser tab, which has no desktop bridge. */
export function desktopPicker(): (() => Promise<readonly string[]>) | null {
  const bridge = (globalThis as { readonly trebellDesktop?: DesktopBridge }).trebellDesktop;
  const pick = bridge?.pickFiles;
  if (typeof pick !== "function") return null;
  return async () => (await pick.call(bridge)) ?? [];
}
