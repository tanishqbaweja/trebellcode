import type { SettingValue } from "./table";

/** Whether two values of a setting are the same. */
export const sameValue = (a: SettingValue, b: SettingValue): boolean =>
  typeof a === "object" && typeof b === "object" && a !== null && b !== null ? Object.keys({ ...a, ...b }).every(key => sameValue(a[key] ?? false, b[key] ?? false)) : a === b;
