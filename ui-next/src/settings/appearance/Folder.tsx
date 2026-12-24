import { useState } from "react";
import { useStore } from "zustand";
import type { ColourTheme } from "../../appearance/colours";
import { formatSize } from "../../format/sizes";
import { writeClipboardText } from "../../markdown/clipboard";
import { pressOnce } from "../../press/press-once";
import { t, type StringId } from "../../strings/strings";
import type { OwnControl } from "../parts";
import { ReadFailed } from "../read";
import { askSettings } from "../values";
import { freeName, keepTheme, newThemeId, openedTheme, ownThemes } from "./own";
import { themesFolder, type ThemesFolder } from "./themes";
import { ThemeSample } from "./ThemeSample";
import body from "../SettingsBody.module.css";
import styles from "./Appearance.module.css";

// The themes folder (SETTINGS-THEMES-01): theme files in it show as choices. It names each file it could not use, with the reason.

interface OpenIn {
  readonly openIn?: { readonly open: (path: string, editor: string) => Promise<unknown> };
}
const WHY: Readonly<Record<string, StringId>> = {
  name: "settings.look.folder.badName", "not-a-file": "settings.look.folder.notFile", "too-large": "settings.look.file.tooLarge", "too-many": "settings.look.folder.tooMany", "no-room": "settings.look.folder.noRoom",
  "not-json": "settings.look.file.notTheme", "no-background": "settings.look.file.noBackground",
};

/** One theme of the folder, which becomes the person's own as a copy. */
function FolderTheme({ theme }: { readonly theme: ColourTheme }) {
  return (
    <li className={styles.folderTheme}>
      <ThemeSample theme={theme} mode={theme.appearance} />
      <span id={`tb-folder-${theme.id}`} data-tb-data="">{theme.name}</span>
      <button type="button" className={body.back} data-tb="settings.themeCopy" aria-describedby={`tb-folder-${theme.id}`} onClick={pressOnce(() => {
        const copy = { ...theme, id: newThemeId(), name: freeName(theme.name, ownThemes()) };
        keepTheme(copy);
        openedTheme.setState({ id: copy.id });
      })}>{t("settings.look.own.copy")}</button>
    </li>
  );
}

function Held({ directory, themes, unusable, limits }: ThemesFolder) {
  const [failed, setFailed] = useState<string | null>(null);
  const bridge = (globalThis as { readonly trebellDesktop?: OpenIn }).trebellDesktop?.openIn;
  const [copied, setCopied] = useState(false);
  const open = async (): Promise<void> => {
    setFailed(null);
    try {
      const made = (await askSettings((url, init) => fetch(url, init), "/api/environment/themes", { make: true })) as { readonly directory: string };
      await bridge!.open(made.directory, "file-manager");
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <>
      <p className={styles.path} data-tb="settings.themeFolder">
        <span data-tb-data="">{directory}</span>
        {bridge ? <button type="button" className={body.back} data-tb="settings.control" onClick={pressOnce(() => void open())}>{t("action.open")}</button>
          : <button type="button" className={body.back} data-tb="settings.control" onClick={pressOnce(() => void writeClipboardText(directory).then(setCopied))}>{t(copied ? "action.copied" : "action.copy")}</button>}
      </p>
      {failed !== null && <p className={body.failure} role="alert" data-tb="settings.error">{t("settings.look.folder.openFailed")} <span data-tb-data="">{failed}</span></p>}
      <p className={body.quiet}>{t("settings.look.folder.takes", { files: limits.files, size: formatSize(limits.bytesPerFile), all: formatSize(limits.bytesInAll) })}</p>
      {themes.length === 0 && unusable.length === 0 ? <p className={body.quiet} data-tb="settings.empty">{t("settings.look.folder.none")}</p> : (
        <ul className={body.plain}>
          {themes.map(theme => <FolderTheme key={theme.id} theme={theme} />)}
          {unusable.map(({ file, why }) => (
            <li key={file} className={styles.unusable} data-tb="settings.themeFolderFile" data-tb-why={why}><span data-tb-data="">{file}</span> {t(WHY[why] ?? "settings.look.file.unreadable", { size: formatSize(why === "no-room" ? limits.bytesInAll : limits.bytesPerFile), count: limits.files })}</li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Folder(_: OwnControl) {
  const { answer, reading, reason } = useStore(themesFolder.store);
  return (
    <div className={styles.folder}>
      {reason !== null && <ReadFailed words={t("settings.look.folder.failed")} reason={reason} reading={reading} onRetry={() => void themesFolder.read()} />}
      {answer && <Held {...answer} />}
      {answer && <button type="button" className={body.back} data-tb="settings.refresh" aria-disabled={reading || undefined} onClick={pressOnce(() => { if (!reading) void themesFolder.read(); })}>{t(reading ? "action.refresh.doing" : "action.refresh")}</button>}
    </div>
  );
}
