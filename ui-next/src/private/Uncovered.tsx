import { useStore } from "zustand";
import { settingsValues } from "../settings/values";
import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { coverFailed, coverPrivate } from "./switch";

/** What to do when no bars can be drawn over private details. The page stays hidden until then, so that nothing shows by accident. */
export function Uncovered() {
  if (!useStore(coverFailed)) return null;
  const show = (): void => {
    coverPrivate(false);
    settingsValues.save("general.private", { nextUi: { coverPrivate: null } }, "settings.general.private");
  };
  return (
    <Question hook="dialog.uncovered" heading={t("private.failed")} cancel={t("action.reload")} onCancel={() => window.location.reload()} confirm={t("private.failed.show")} onConfirm={show}>
      <p>{t("private.failed.about")}</p>
    </Question>
  );
}
