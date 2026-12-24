import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { closeSettings, halfFilled, settingsWindow, showSection } from "./window";
import { sectionOf } from "./sections";

/** The question before Settings closes with a form half filled (SETTINGS-WINDOW-01). Keep editing goes back to that form, whichever section shows. */
export function Leave() {
  return (
    <Question hook="dialog.leave" heading={t("settings.leave")} confirm={t("settings.leave.leave")} cancel={t("settings.leave.keep")}
      onCancel={() => {
        if (settingsWindow.getState().open?.aside) return settingsWindow.setState({ leaving: null });
        const way = [...halfFilled.values()].at(-1)?.();
        if (way) showSection(sectionOf(way.setting), way);
        else settingsWindow.setState({ leaving: null });
      }}
      onConfirm={() => {
        const { open, leaving } = settingsWindow.getState();
        // A form that stands aside goes alone, back to where it was opened.
        if (open?.aside) {
          settingsWindow.setState({ leaving: null });
          return leaving?.();
        }
        halfFilled.clear();
        closeSettings(leaving ?? undefined);
      }}>
      <p>{t("settings.leave.about")}</p>
    </Question>
  );
}
