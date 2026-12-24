import { Suspense } from "react";
import { lazyPart } from "../app/lazy-part";
import { useDraftRequest } from "../app/new-draft";
import { useRoute } from "../router/router";
import { EmptyState } from "../shell/EmptyState";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

// The start screen shares the thread's composer chunk. Neither it nor its pickers belong in the shell's first load.
const StartScreen = lazyPart(() => import("./StartScreen"));

/** A new draft, whichever harness the app has active: the draft names its own. The gallery never opens the live composer. */
export function Home() {
  const gallery = useRoute().name === "gallery";
  const request = useDraftRequest();
  if (gallery) return <section className={styles.screen} data-tb="home"><EmptyState mascot title={t("start.heading.project")} /></section>;
  return (
    <Suspense fallback={null}>
      <StartScreen key={request.number} request={request} />
    </Suspense>
  );
}
