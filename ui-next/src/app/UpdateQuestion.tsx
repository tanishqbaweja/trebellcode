import { useSettings } from "../settings/values";
import { openSettings } from "../settings/open";
import { pressOnce } from "../press/press-once";
import { Question } from "../shell/Question";
import { t } from "../strings/strings";
import { updateStep } from "./update";

/** Asks before a version that is ready goes in, as Trebell Code ends for it (SETTINGS-ABOUT-01). */
export function UpdateQuestion({ version, onEnd }: { readonly version: string; readonly onEnd: () => void }) {
  const goesOn = useSettings(settings => settings["continueThreadsAfterRestart"] === true);
  return (
    <Question hook="dialog.update" heading={t("settings.about.update.question", { version })} confirm={t("notice.update.action")} onCancel={onEnd} onConfirm={() => { updateStep("install"); onEnd(); }}>
      <p>{t("settings.about.update.question.runs")}</p>
      <p>
        {t(goesOn ? "settings.about.update.question.goesOn" : "settings.about.update.question.stops")}{" "}
        <button type="button" data-tb="dialog.way" onClick={pressOnce(() => { onEnd(); openSettings("general.continue"); })}>{t("settings.section.general")}</button>
      </p>
    </Question>
  );
}
