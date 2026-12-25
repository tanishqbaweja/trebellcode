import { useState, type ComponentType } from "react";
import { ErrorScreen } from "../app/ErrorScreen";
import { Home } from "../screens/Home";
import { ThreadScreen } from "../screens/ThreadScreen";
import { Shell } from "../shell/Shell";
import { t, type StringId } from "../strings/strings";
import { ComposerGalleryPage } from "./composer/ComposerPage";
import { ConversationGalleryPage } from "./conversation/ConversationPage";
import { RowsGalleryPage } from "./conversation/RowsPage";
import { PlayerGalleryPage } from "./player/PlayerPage";
import { SettingsGalleryPage } from "./settings/SettingsPage";
import { SidebarGalleryPage } from "./sidebar/SidebarPage";
import { ThreadsGalleryPage } from "./threads/ThreadsPage";
import { TimelineGalleryPage } from "./timeline/TimelinePage";
import { UsageGalleryPage } from "./usage/UsagePage";

// The gallery's entries: each draws a part of the new UI in one state, on the whole window, at /next/gallery/<id>. Tests open them by
// address, and the strings check draws every entry that does not throw, so a part added here is checked for its strings too.

export interface GalleryEntry {
  readonly id: string;
  readonly title: StringId;
  /** An entry that fails while drawing, on purpose: the strings check leaves it out. */
  readonly throws?: boolean;
  readonly Component: ComponentType;
}

const noop = (): void => {};

function ShellWithHome() {
  return (
    <Shell panel="closed" connection="ready" onTogglePanel={noop}>
      <Home />
    </Shell>
  );
}

function ShellWithPanel() {
  return (
    <Shell panel="docked" connection="ready" onTogglePanel={noop}>
      <Home />
    </Shell>
  );
}

// A thread's screen in the shell, as the app draws its route: the thread th-41's conversation from the app's store, with its composer.
function ShellWithThread() {
  return (
    <Shell panel="closed" connection="ready" onTogglePanel={noop} screen="conversation">
      <ThreadScreen threadId="th-41" />
    </Shell>
  );
}

function SampleErrorScreen() {
  const [error] = useState(() => new Error(t("gallery.sampleError")));
  const [at] = useState(() => new Date());
  return <ErrorScreen error={error} occurredAt={at} serverVersion={null} />;
}

/** Fails while drawing, so the app's error boundary shows the error screen (LAYOUT-ERROR-01). */
function Crash(): never {
  throw new Error(t("gallery.crashError"));
}

export const GALLERY_ENTRIES: readonly GalleryEntry[] = [
  { id: "shell", title: "gallery.entry.shell", Component: ShellWithHome },
  { id: "shell-panel", title: "gallery.entry.shellPanel", Component: ShellWithPanel },
  { id: "thread", title: "gallery.entry.thread", Component: ShellWithThread },
  { id: "error-screen", title: "gallery.entry.errorScreen", Component: SampleErrorScreen },
  { id: "crash", title: "gallery.entry.crash", throws: true, Component: Crash },
  { id: "timeline", title: "gallery.entry.timeline", Component: TimelineGalleryPage },
  { id: "player", title: "gallery.entry.player", Component: PlayerGalleryPage },
  { id: "conversation", title: "gallery.entry.conversation", Component: ConversationGalleryPage },
  { id: "conversation-rows", title: "gallery.entry.conversationRows", Component: RowsGalleryPage },
  { id: "threads", title: "gallery.entry.threads", Component: ThreadsGalleryPage },
  { id: "composer", title: "gallery.entry.composer", Component: ComposerGalleryPage },
  { id: "sidebar", title: "gallery.entry.sidebar", Component: SidebarGalleryPage },
  { id: "settings", title: "gallery.entry.settings", Component: SettingsGalleryPage },
  { id: "usage", title: "gallery.entry.usage", Component: UsageGalleryPage },
];
