import { notificationSettings, readAppSettings } from "../app/app-settings";
import type { ThreadFeedRecord } from "../protocol/wire";
import type { TrebellStore } from "../store/store";
import { t } from "../strings/strings";

interface Notice {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly silent: boolean;
}

const words = {
  approval: ["desktop.notify.approval.title", "desktop.notify.approval.body"],
  question: ["desktop.notify.question.title", "desktop.notify.question.body"],
  form: ["desktop.notify.form.title", "desktop.notify.form.body"],
  finished: ["desktop.notify.finished.title", "desktop.notify.finished.body"],
  failed: ["desktop.notify.failed.title", "desktop.notify.failed.body"],
} as const;

const attending = () => document.visibilityState === "visible" && document.hasFocus();

function noticeKind(record: ThreadFeedRecord) {
  const { attention, section } = record;
  if (!attention || record.archived || section.kind === "snoozed" || section.kind === "settled") return null;
  return attention.kind === "needs-you" ? record.pending : attention.kind;
}

async function notify(store: TrebellStore, record: ThreadFeedRecord): Promise<void> {
  const bridge = (globalThis as { trebellDesktop?: { notify?: (notice: Notice) => void } }).trebellDesktop;
  if (!bridge?.notify || attending()) return;
  const kind = noticeKind(record);
  if (!kind || !words[kind]) return;
  // Share the shell's read. An event can arrive before the person's choice to turn notifications off.
  await readAppSettings();
  if (!notificationSettings.enabled || attending()) return;
  // The thread may have moved, been renamed or stopped waiting while the settings were on their way.
  const current = store.getState().feed.records[record.id];
  if (!current?.attention || current.attention.id !== record.attention?.id || noticeKind(current) !== kind) return;
  const [title, body] = words[kind];
  const thread = current.title?.trim() || t("sidebar.row.untitled");
  try {
    bridge.notify({ id: current.attention.id, title: t(title), body: t(body, { thread }), silent: !notificationSettings.sound });
  } catch {
    // A desktop that has already closed cannot show this event. Do not play it on a reconnect.
  }
}

/** Only a changed frame can bring a new event. List ids and muted events are old forever. */
export function followAttention(store: TrebellStore): () => void {
  const seen = new Set<string>();
  return store.subscribe(({ feed, threads }, previous) => {
    if (feed === previous.feed) return;
    let count = 0;
    for (const id of threads.order) {
      const record = feed.records[id];
      if (!record) continue;
      if (record.pending && !record.archived) count += 1;
      if (!record.attention || record === previous.feed.records[id] || seen.has(record.attention.id)) continue;
      seen.add(record.attention.id);
      if (!feed.fromList) void notify(store, record);
    }
    const title = count ? t("app.titleNeedsYou", { count }) : t("app.name");
    if (document.title !== title) document.title = title;
  });
}
