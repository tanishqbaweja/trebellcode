import { lazy, type ComponentType } from "react";
import { pressOnce } from "../press/press-once";
import screen from "../screens/Screen.module.css";
import { EmptyAction, EmptyState } from "../shell/EmptyState";
import { t } from "../strings/strings";

// A part of the window whose code comes after the app's first load (PERF-BUDGET-02). When that code cannot be had, because Trebell was
// updated or stopped while the window stayed open, the part says so in its own place and the rest of the window goes on (LAYOUT-ERROR-03).
// Only the load is contained: a part that breaks while it draws is still the error screen's (LAYOUT-ERROR-01).

function PartFailed() {
  return (
    <section className={screen.screen} role="alert" data-tb="part.failed">
      <EmptyState body={t("part.failed")} action={<EmptyAction hook="part.reload" onClick={pressOnce(() => window.location.reload())}>{t("action.reload")}</EmptyAction>} />
    </section>
  );
}

/** React's lazy for such a part. A page keeps the answer of a load that failed, so Reload is the way to get the part back. */
export const lazyPart = <Props extends object>(load: () => Promise<{ readonly default: ComponentType<Props> }>) =>
  lazy<ComponentType<Props>>(() =>
    load().catch((error: unknown) => {
      console.error("A part of the new UI could not be loaded", error);
      return { default: PartFailed };
    }),
  );
