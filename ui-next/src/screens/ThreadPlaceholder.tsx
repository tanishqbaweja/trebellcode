import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

/** A thread's address (/next/thread/<thread id>), whose conversation comes with the conversation's items; until then it says so. */
export function ThreadPlaceholder() {
  return (
    <section className={styles.screen} data-tb="thread.placeholder">
      <EmptyState title={t("thread.title")} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
    </section>
  );
}
