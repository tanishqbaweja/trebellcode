import { ClassicLink, EmptyState } from "../shell/EmptyState";
import { t } from "../strings/strings";
import styles from "./Screen.module.css";

/**
 * Home, where the new UI opens when its address names no thread (LAYOUT-HOME-01). It becomes the start screen with the composer; until
 * then it is an empty state that says where threads open in this version, with the way there.
 */
export function Home() {
  return (
    <section className={styles.screen} data-tb="home">
      <EmptyState mascot title={t("home.title")} body={t("classic.threadsThere")} action={<ClassicLink>{t("action.backToClassic")}</ClassicLink>} />
    </section>
  );
}
