import { lazy, Suspense } from "react";
import { useRoute } from "../router/router";
import { Home } from "../screens/Home";
import { ThreadPlaceholder } from "../screens/ThreadPlaceholder";
import { Shell } from "../shell/Shell";
import { selectConnectionStatus, selectPanel, trebellStore, useTrebell } from "../store/store";

// The gallery is for development and tests: its code loads only when its address is opened, never with the app (PERF-BUDGET-01).
const Gallery = lazy(() => import("../gallery/Gallery"));

/** The app: the shell around the screen the route names, or the gallery, which draws its entries on the whole window. */
export function App() {
  const route = useRoute();
  const panel = useTrebell(selectPanel);
  const connection = useTrebell(selectConnectionStatus);
  if (route.name === "gallery") {
    return (
      <Suspense fallback={null}>
        <Gallery entry={route.entry} />
      </Suspense>
    );
  }
  const togglePanel = (): void => trebellStore.getState().setPanel(panel === "closed" ? "docked" : "closed");
  return (
    <Shell panel={panel} connection={connection} onTogglePanel={togglePanel}>
      {route.name === "thread" ? <ThreadPlaceholder /> : <Home />}
    </Shell>
  );
}
