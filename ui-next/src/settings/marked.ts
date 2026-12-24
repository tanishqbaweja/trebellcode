import { createContext } from "react";

/** What a row of a way is marked by: its setting, and of the keys which provider's it is. */
export const markOf = (setting: string, provider?: string | null): string => (provider ? `${setting} ${provider}` : setting);
/** The row a way just led to (SETTINGS-WINDOW-01), for the rows that stand inside another. */
export const MarkedContext = createContext<string | null>(null);
