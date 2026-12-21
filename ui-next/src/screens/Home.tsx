import { lazy, Suspense } from "react";
import { useStore } from "zustand";
import { useDraftRequest } from "../app/new-draft";
import { pressOnce } from "../press/press-once";
import { useRoute } from "../router/router";
import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { harnessName } from "../sidebar/rows";
import { setup, switchToNative } from "../socket/bootstrap";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

// The start screen shares the thread's composer chunk. Neither it nor its pickers belong in the shell's first load.
const StartScreen = lazy(() => import("./StartScreen"));

export function HarnessActions() {
  const { switching, switchError } = useStore(setup);
  return <>
    <div className={styles.actions}>
      <button type="button" data-tb="harness.switchNative" disabled={switching} onClick={pressOnce(() => void switchToNative())}>
        {t("harness.switchNative")}
      </button>
      <ClassicLink>{t("action.backToClassic")}</ClassicLink>
    </div>
    {switchError !== null && <div className={styles.failure} role="alert">
      {switchError ? <span data-tb-data="">{switchError}</span> : t("notice.harnessNotReady", { harness: t("harness.native") })}
    </div>}
  </>;
}

export function Home() {
  const gallery = useRoute().name === "gallery";
  const harness = useStore(setup, state => state.harness);
  const request = useDraftRequest();
  // Wait for the actual harness before mounting a draft. The gallery never opens the live composer.
  if (gallery || harness !== "native") {
    const name = !gallery && harness ? harnessName(harness) : null;
    return (
      <section className={styles.screen} data-tb="home">
        {name ? (
          <div className={styles.screen} data-tb="harness.notNative">
            <EmptyState kind="not-native" mascot body={t("harness.notNative", { harness: "data" in name ? name.data : t(name.id) })} action={<HarnessActions />} />
          </div>
        ) : <EmptyState mascot title={t(gallery ? "start.heading.project" : "sidebar.harness.starting")} />}
      </section>
    );
  }
  return (
    <Suspense fallback={null}>
      <StartScreen key={request.number} request={request} />
    </Suspense>
  );
}
