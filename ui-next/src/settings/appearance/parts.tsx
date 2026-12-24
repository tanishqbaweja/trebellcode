import { useStill } from "../../shell/motion";
import { t } from "../../strings/strings";
import type { Parts } from "../parts";
import { Folder } from "./Folder";
import { Fonts, Zoom } from "./Fonts";
import { DarkLine, DarkPick, LightLine, LightPick } from "./ThemePick";
import { YourThemes } from "./YourThemes";

/** While the computer asks for less motion panels open at once, whatever stands here (SETTINGS-MOTION-01). */
const Still = () => (useStill() ? <p data-tb="settings.still">{t("settings.look.panels.reduced")}</p> : null);

export const LOOK_PARTS: Readonly<Record<string, Parts>> = {
  "look.dark": { Pick: DarkPick, Line: DarkLine },
  "look.light": { Pick: LightPick, Line: LightLine },
  "look.own": { Own: YourThemes },
  "look.fonts": { Pick: Fonts, Below: Zoom },
  "look.panels": { Line: Still },
  "look.folder": { Own: Folder },
};
