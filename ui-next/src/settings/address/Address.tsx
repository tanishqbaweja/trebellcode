import { useState } from "react";
import { pressOnce } from "../../press/press-once";
import { t } from "../../strings/strings";
import { nextUiOf, useSettings } from "../values";
import body from "../SettingsBody.module.css";
import styles from "./Address.module.css";

/**
 * Whose account it is (SETTINGS-ADDRESS-01). A mail address stays covered until somebody asks for it, and is covered again once the place it stands in
 * closes: nothing keeps that it was shown. While private details are covered, Show is not there. A name that is no address shows as it is.
 */
export function Address({ of }: { readonly of: string }) {
  const [asked, setAsked] = useState(false);
  const covers = useSettings(settings => nextUiOf(settings)["coverPrivate"] === true);
  if (!of.includes("@")) return <span data-tb-data="">{of}</span>;
  const shown = asked && !covers;
  return (
    <span className={styles.address} data-tb="settings.address" data-tb-state={shown ? "shown" : "covered"}>
      {shown ? <span data-tb-data="">{of}</span> : <span>{t("settings.address.covered")}</span>}
      {!covers && <button type="button" className={body.back} data-tb="settings.addressShow" onClick={pressOnce(() => setAsked(!asked))}>{t(shown ? "action.hide" : "action.show")}</button>}
    </span>
  );
}
