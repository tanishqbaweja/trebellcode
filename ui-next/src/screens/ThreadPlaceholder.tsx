import { useRoute } from "../router/router";
import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { harnessName } from "../sidebar/rows";
import { useTrebell } from "../store/store";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

/**
 * A thread's address (/next/thread/<thread id>), whose conversation comes with the conversation's items; until then it says so. A thread
 * of another harness says which harness it runs on and that it opens in the classic UI, as it will in M1 (PRIN-NATIVE-01, LAYOUT-EMPTY-01).
 */
export function ThreadPlaceholder() {
  const route = useRoute();
  const threadId = route.name === "thread" ? route.threadId : null;
  const harness = useTrebell(state => (threadId === null ? null : (state.feed.records[threadId]?.harness ?? null)));
  if (harness !== null && harness !== "native") {
    const name = harnessName(harness);
    return (
      <section className={styles.screen} data-tb="harness.otherThread">
        <EmptyState kind="other-harness" body={t("harness.otherThread", { harness: "data" in name ? name.data : t(name.id) })} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
      </section>
    );
  }
  return (
    <section className={styles.screen} data-tb="thread.placeholder">
      <EmptyState title={t("thread.title")} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
    </section>
  );
}
