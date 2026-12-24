import { useId } from "react";
import { t } from "../../strings/strings";
import { Field } from "../controls";
import type { Parts } from "../parts";
import { useScope, useShown } from "../scope";
import styles from "../SettingsBody.module.css";

/** How many letters the person's own words for the texts can have. */
const MOST = 12_000;

/** What the picked style does, and for the person's own words the box they stand in (CONNECT-GIT-01). They stay kept while another style is picked. */
function StyleWords() {
  const { place, values } = useScope();
  const shown = useShown();
  const label = useId();
  if (shown === null) return null;
  const style = shown["sourceControlTextStyle"], written = shown["sourceControlCustomInstructions"], words = typeof written === "string" ? written : "";
  if (style !== "custom") return <p className={styles.quiet}>{t(style === "conventional" ? "git.style.conventional.about" : "git.style.repository.about")}</p>;
  return (
    <>
      <span id={label}>{t("git.style.own.field")}</span>
      <Field hook="git.instructions" lines={5} most={MOST} saved={words} parse={text => ({ value: text.trim() })} labelledBy={label} off={false}
        onChange={next => { if (next !== words) values.save("git.style", { ...(place ? { sourceControlTextStyle: style } : {}), sourceControlCustomInstructions: next }, "git.style"); }} />
      {words === "" && <p className={styles.quiet}>{t("git.style.own.empty")}</p>}
    </>
  );
}

export const GIT_PARTS: Readonly<Record<string, Parts>> = { "git.style": { Below: StyleWords } };
