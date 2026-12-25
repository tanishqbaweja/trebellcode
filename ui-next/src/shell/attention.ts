import { alertSettings, readAppSettings } from "../app/app-settings";
import type { ThreadFeedRecord } from "../protocol/wire";
import type { TrebellStore } from "../store/store";
import { forOthers } from "../private/switch";
import { t } from "../strings/strings";
import { desktopPart } from "./desktop";
import { soundFor } from "./sounds";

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
  const show = desktopPart<(notice: Notice) => void>("notify");
  if (!show || attending()) return;
  const kind = noticeKind(record);
  if (!kind || !words[kind]) return;
  // Share the shell's read. An event can arrive before the person's choice to turn alerts off.
  await readAppSettings();
  const calls = (): boolean => (alertSettings.alerts || alertSettings.sounds) && (kind !== "finished" || alertSettings.finished);
  if (!calls() || attending()) return;
  // The thread may have moved, been renamed or stopped waiting while the settings were on their way.
  const current = store.getState().feed.records[record.id];
  if (!current?.attention || current.attention.id !== record.attention?.id || noticeKind(current) !== kind) return;
  const [title, body] = words[kind];
  const thread = await forOthers(current.title?.trim() || t("sidebar.row.untitled"));
  const ended = kind === "finished" || kind === "failed" ? "done" : "waits";
  if (alertSettings.sounds) soundFor(ended, alertSettings.picked[ended]);
  if (!alertSettings.alerts) return;
  try {
    // The computer's own sound never adds to the window's.
    show({ id: current.attention.id, title: t(title), body: t(body, { thread }), silent: true });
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
