import { lazy, Suspense, useEffect } from "react";
import { startWindowKeys } from "../keys/window-keys";
import { Palette } from "../palette/Palette";
import { Uncovered } from "../private/Uncovered";
import { togglePanel } from "../shell/panel";
import { Feedback } from "../sidebar/Feedback";
import { useRoute } from "../router/router";
import type { Route } from "../router/routes";
import { Home } from "../screens/Home";
import { SettingsWindow } from "../settings/SettingsWindow";
import { Shell } from "../shell/Shell";
import { appSidebarSource, startSeenMarks } from "../sidebar/app-source";
import { appTimeline } from "../socket/connection";
import { selectConnectionStatus, selectPanel, useTrebell } from "../store/store";
import { UsageWindow } from "../usage/UsageWindow";
import { readAppSettings, watchSettings } from "./app-settings";
import { DraftArrival } from "./draft-arrival";
import { lazyPart } from "./lazy-part";
import { readProjects } from "./projects";
import { Startup } from "./Startup";
import { watchUpdate } from "./update";
import { loadCards, loadThreadScreen } from "./thread-screen";

// The gallery is for development and tests, which build the app in a mode of their own. The app people get holds none of it, and its
// address shows Home there (PERF-BUDGET-02).
const Gallery = import.meta.env.MODE === "production" ? null : lazy(() => import("../gallery/Gallery"));
// A thread's screen, its conversation and its composer, is code of its own outside the app's first load (PERF-BUDGET-01), which the app
// starts loading as it boots (main.tsx), so it is there by the time a thread opens.
const ThreadScreen = lazyPart(async () => ({ default: (await loadThreadScreen()).ThreadScreen }));
// What its harness asks can be answered while that screen still loads: the cards are a smaller part, on their way from the start too.
const ThreadRequests = lazyPart(async () => ({ default: (await loadCards()).ThreadRequests }));

/** The app: the shell around the screen the route names, or the gallery, which draws its entries on the whole window. */
export function App() {
  const route = useRoute();
  if (route.name === "gallery" && Gallery) {
    return (
      <Suspense fallback={null}>
        <Gallery entry={route.entry} />
      </Suspense>
    );
  }
  return <><Startup><AppShell route={route.name === "gallery" ? { name: "home" } : route} /></Startup><Uncovered /></>;
}

/**
 * The shell around the screen the route names. It alone reads the panel and the connection, so the gallery, which shows neither, is not
 * drawn again as they change: its pages count their commits (PERF-P2), and a socket that keeps trying to connect changes the
 * connection's state every few seconds.
 */
function AppShell({ route }: { readonly route: Exclude<Route, { readonly name: "gallery" }> }) {
  const panel = useTrebell(selectPanel);
  const connection = useTrebell(selectConnectionStatus);
  useEffect(() => {
    void readProjects();
    void readAppSettings();
    const source = appSidebarSource();
    const stopCommands = startWindowKeys(source);
    const stopSeen = startSeenMarks(source.store);
    const stopSettings = watchSettings();
    const stopUpdate = watchUpdate();
    return () => {
      stopUpdate();
      stopSettings();
      stopCommands();
      stopSeen();
    };
  }, []);
  // A screen that shows no thread (Home, reached by Back too) has the window show none, so nothing is read again for a thread left.
  const threadShown = route.name === "thread";
  useEffect(() => {
    if (!threadShown) appTimeline()?.showThread(null);
  }, [threadShown]);
  return (
    <Shell panel={panel} connection={connection} onTogglePanel={togglePanel} screen="conversation">
      <Suspense fallback={route.name === "thread" ? <Suspense fallback={null}><ThreadRequests threadId={route.threadId} /></Suspense> : null}>
        {route.name === "thread" ? <ThreadScreen threadId={route.threadId} /> : <Home />}
        {route.name === "thread" && <DraftArrival threadId={route.threadId} />}
      </Suspense>
      <Feedback />
      <Palette />
      <SettingsWindow />
      <UsageWindow />
    </Shell>
  );
}
