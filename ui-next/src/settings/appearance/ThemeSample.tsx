import type { CSSProperties } from "react";
import type { ColourTheme, Mode } from "../../appearance/colours";
import { ownTokens } from "../../appearance/follow";
import { tokensOf } from "../../appearance/look";
import styles from "./Appearance.module.css";

/** The tokens as a style of one element, over the look's own values, which its marks give it. */
const asStyle = (theme: ColourTheme | null, mode: Mode): CSSProperties =>
  theme === null || typeof document === "undefined" ? {} : (Object.fromEntries(Object.entries(tokensOf(theme, mode, ownTokens()[mode])).map(([name, value]) => [`--${name}`, value])) as CSSProperties);

/** A theme in small, as it shows in a mode: its background and its sidebar, its text, its lines and its accent. */
export function ThemeSample({ theme, mode }: { readonly theme: ColourTheme | null; readonly mode: Mode }) {
  return (
    <span className={styles.sample} data-tb="settings.themeSample" data-theme={mode} data-tb-own="" style={asStyle(theme, mode)} aria-hidden="true">
      <span className={styles.sampleSide} />
      <span className={styles.sampleText} />
      <span className={styles.sampleQuiet} />
      <span className={styles.sampleAccent} />
    </span>
  );
}
