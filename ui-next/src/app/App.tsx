import { lazy, Suspense, useEffect } from "react";
import { startCommands } from "../keys/commands";
import { useRoute } from "../router/router";
import type { Route } from "../router/routes";
import { Home } from "../screens/Home";
import { ThreadPlaceholder } from "../screens/ThreadPlaceholder";
import { Shell } from "../shell/Shell";
import { appSidebarSource, startSeenMarks } from "../sidebar/app-source";
import { toggleSidebar } from "../sidebar/layout";
import { selectConnectionStatus, selectPanel, trebellStore, useTrebell } from "../store/store";

// The gallery is for development and tests: its code loads only when its address is opened, never with the app (PERF-BUDGET-01).
const Gallery = lazy(() => import("../gallery/Gallery"));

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
  // The window's commands of the surfaces built so far: New thread (Ctrl+N) and the sidebar's Hide and show (Ctrl+B); and the seen marks
  // of the threads it shows (WIRE-FEED-04).
  useEffect(() => {
    const source = appSidebarSource();
    const stopCommands = startCommands({ newChat: () => source.newThread(), sidebarToggle: () => toggleSidebar(source.store, window.innerWidth) });
    const stopSeen = startSeenMarks(source.store);
    return () => {
      stopCommands();
      stopSeen();
    };
  }, []);
  return (
    <Shell panel={panel} connection={connection} onTogglePanel={togglePanel}>
      {route.name === "thread" ? <ThreadPlaceholder /> : <Home />}
    </Shell>
  );
}
