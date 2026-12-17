import { lazy, Suspense, useEffect } from "react";
import { toggleModelPicker } from "../composer/model-picker-command";
import { startCommands } from "../keys/commands";
import { useRoute } from "../router/router";
import type { Route } from "../router/routes";
import { Home } from "../screens/Home";
import { Shell } from "../shell/Shell";
import { appSidebarSource, startSeenMarks } from "../sidebar/app-source";
import { toggleSidebar } from "../sidebar/layout";
import { appTimeline } from "../socket/connection";
import { selectConnectionStatus, selectPanel, trebellStore, useTrebell } from "../store/store";
import { loadThreadScreen } from "./thread-screen";

// The gallery is for development and tests: its code loads only when its address is opened, never with the app (PERF-BUDGET-01).
const Gallery = lazy(() => import("../gallery/Gallery"));
// A thread's screen, its conversation and its composer, is code of its own outside the app's first load (PERF-BUDGET-01), which the app
// starts loading as it boots (main.tsx), so it is there by the time a thread opens.
const ThreadScreen = lazy(() => loadThreadScreen().then(module => ({ default: module.ThreadScreen })));

/** The app: the shell around the screen the route names, or the gallery, which draws its entries on the whole window. */
export function App() {
  const route = useRoute();
  if (route.name === "gallery") {
    return (
      <Suspense fallback={null}>
        <Gallery entry={route.entry} />
      </Suspense>
    );
  }
  return <AppShell route={route} />;
}

/**
 * The shell around the screen the route names. It alone reads the panel and the connection, so the gallery, which shows neither, is not
 * drawn again as they change: its pages count their commits (PERF-P2), and a socket that keeps trying to connect changes the
 * connection's state every few seconds.
 */
function AppShell({ route }: { readonly route: Exclude<Route, { readonly name: "gallery" }> }) {
  const panel = useTrebell(selectPanel);
  const connection = useTrebell(selectConnectionStatus);
  const togglePanel = (): void => trebellStore.getState().setPanel(panel === "closed" ? "docked" : "closed");
  // The window's commands of the surfaces built so far: New thread (Ctrl+N), the sidebar's Hide and show (Ctrl+B) and the shown composer's
  // model picker (Mod+Shift+M); and the seen marks of the threads it shows (WIRE-FEED-04).
  useEffect(() => {
    const source = appSidebarSource();
    const stopCommands = startCommands({ newChat: () => source.newThread(), sidebarToggle: () => toggleSidebar(source.store, window.innerWidth), modelPicker: toggleModelPicker });
    const stopSeen = startSeenMarks(source.store);
    return () => {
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
    <Shell panel={panel} connection={connection} onTogglePanel={togglePanel} screen={route.name === "thread" ? "conversation" : "page"}>
      <Suspense fallback={null}>
        {route.name === "thread" ? <ThreadScreen threadId={route.threadId} /> : <Home />}
      </Suspense>
    </Shell>
  );
}
