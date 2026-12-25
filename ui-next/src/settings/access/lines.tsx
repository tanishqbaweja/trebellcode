import { t } from "../../strings/strings";
import type { Parts } from "../parts";
import { Sites } from "./Sites";

/** Trebell's switch is for Trebell's own browser (SETTINGS-ACCESS-01): another one is switched where it comes from. */
const OtherBrowsers = () => <p data-tb="settings.others">{t("settings.access.browser.others")}</p>;

export const ACCESS_PARTS: Readonly<Record<string, Parts>> = { "access.browser": { Line: OtherBrowsers }, "access.pictures": { Own: Sites } };
