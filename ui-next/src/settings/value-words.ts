import { t } from "../strings/strings";
import type { SettingValue, ValueSetting } from "./table";
import type { Settings } from "./values";

/** A setting's value in words, where its control does not show it: in what the person changed, and beside a place that has its own. */
export function valueWords({ control }: ValueSetting, value: SettingValue, settings: Settings): string {
  switch (control.kind) {
    case "choice": {
      const option = control.options.find(each => each.value === value) ?? control.other?.(String(value));
      return option ? t(option.name, option.values) : String(value);
    }
    case "switch":
      return t(value === true ? "settings.value.on" : "settings.value.off");
    case "number":
      return value === null ? t(control.empty ?? "settings.value.none") : String(value);
    case "text":
      return typeof value === "string" && value !== "" ? (control.lines === undefined ? value : t("settings.value.custom")) : t("settings.value.none");
    case "switches":
      return t("settings.value.custom");
    case "slider": {
      const { id, values } = control.say(Number(value));
      return t(id, values);
    }
    case "part":
      return control.say?.(value, settings) ?? String(value);
  }
}
