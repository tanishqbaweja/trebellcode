import { pressOnce } from "../press/press-once";
import { t } from "../strings/strings";
import type { Failure } from "./values";
import styles from "./SettingsBody.module.css";

/** A failed save, with the reason and a way to send it again. */
export function SaveFailed({ failure, onRetry }: { readonly failure: Pick<Failure, "reason" | "fails">; readonly onRetry: () => void }) {
  return (
    <p className={styles.failure} role="alert" data-tb="settings.error">
      {failure.fails ? t(failure.fails.id, failure.fails.values) : t("settings.saveFailed")} <span data-tb-data="">{failure.reason}</span>{" "}
      <button type="button" data-tb="settings.retry" onClick={pressOnce(onRetry)}>{t("action.retry")}</button>
    </p>
  );
}
