import { attachmentName } from "../../../src/attachment-line.mjs";
import type { TimelineAdapter } from "../adapter/timeline-adapter";
import type { SubmitDraft } from "../protocol/wire";
import { t } from "../strings/strings";
import type { Draft } from "./drafts";

interface Part {
  readonly type: string;
  readonly path?: string;
  readonly name?: string;
  readonly text?: string;
  readonly textElements?: readonly unknown[];
}

/** Native's stored input, not a second submit. Keep the original parts and tool scope when a steer has to be put back. */
export interface QueuedMessage {
  readonly id: string;
  readonly input: readonly Part[];
  readonly clientUserMessageId?: string;
  readonly clientMessageId?: string;
  readonly starting?: boolean;
  /** Why the server could not start it, in its words, until it is tried again or edited. */
  readonly notStarted?: string;
  readonly dynamicToolNamespaces?: readonly string[];
}

export async function readQueue(adapter: TimelineAdapter, threadId: string): Promise<QueuedMessage[]> {
  const entries: QueuedMessage[] = [];
  const cursors = new Set<string>();
  let cursor: string | null = null;
  do {
    const page = await adapter.queueRequest("thread/queue/list", { threadId, limit: 200, cursor }) as { data: QueuedMessage[]; nextCursor?: string | null };
    if (!Array.isArray(page?.data) || page.data.some(item => !item?.id || !Array.isArray(item.input))) throw new Error(t("queue.readFailed"));
    entries.push(...page.data);
    cursor = page.nextCursor ?? null;
    if (cursor !== null) {
      if (cursors.has(cursor)) throw new Error(t("queue.readFailed"));
      cursors.add(cursor);
    }
  } while (cursor !== null);
  return entries;
}

export function queuedDraft(message: QueuedMessage): SubmitDraft {
  return {
    text: message.input.filter(part => part.type === "text").map(part => part.text ?? "").join("\n"),
    attachments: message.input.flatMap(part => part.path ? [{ path: part.path, name: attachmentName(part.name || part.path), mime: "", size: 0 }] : []),
    contextChips: [],
  };
}

/**
 * Existing files keep their wire kind and other fields. Only files added by the edit need new parts. What another client queued and the
 * composer has no chip for (a picture by its address) stays as it was: an edit of the words never takes it away unseen.
 */
export function editedInput(message: QueuedMessage, draft: Draft): readonly Part[] {
  const files = draft.files.flatMap((file): Part[] => {
    if (!file.path || file.state !== "attached") return [];
    const old = message.input.find(part => part.path === file.path);
    if (old) return [old];
    const type = file.kind === "image" ? "localImage" : file.kind === "audio" ? "localAudio" : "mention";
    return [{ type, path: file.path, name: file.name }];
  });
  const unshown = message.input.filter(part => part.type !== "text" && !part.path);
  return [{ type: "text", text: draft.text, textElements: [] }, ...files, ...unshown];
}

/** Validation rejects a missing file with its exact path. A transport error is not evidence that a file was lost. */
export async function missingFiles(message: QueuedMessage, environmentId: string | null): Promise<Set<string>> {
  const paths = message.input.flatMap(part => part.path ? [part.path] : []);
  if (!paths.length) return new Set();
  const response = await fetch("/api/attachments/validate", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ paths, environmentId }),
  });
  const result = await response.json() as { missing?: string[]; error?: string; files?: unknown[] };
  const missing = new Set(paths.filter(path => Array.isArray(result.missing) && result.missing.includes(path)));
  if (!missing.size && (!response.ok || !Array.isArray(result.files) || result.files.length !== paths.length)) throw new Error(result.error || t("queue.failed"));
  return missing;
}
