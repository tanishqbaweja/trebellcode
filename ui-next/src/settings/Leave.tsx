import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { closeSettings, halfFilled, settingsWindow, showSection } from "./window";
import { sectionOf } from "./sections";

/** The question before Settings closes with a form half filled (SETTINGS-WINDOW-01). Keep editing goes back to that form, whichever section shows. */
export function Leave() {
  return (
    <Question hook="dialog.leave" heading={t("settings.leave")} confirm={t("settings.leave.leave")} cancel={t("settings.leave.keep")}
      onCancel={() => {
        const way = [...halfFilled.values()].at(-1)?.();
        if (way) showSection(sectionOf(way.setting), way);
        else settingsWindow.setState({ leaving: null });
      }}
      onConfirm={() => {
        halfFilled.clear();
        closeSettings(settingsWindow.getState().leaving ?? undefined);
      }}>
      <p>{t("settings.leave.about")}</p>
    </Question>
  );
}
