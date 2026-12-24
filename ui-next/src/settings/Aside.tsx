import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./SettingsBody.module.css";

const find = (): HTMLElement | null => document.getElementById("tb-settings-aside");
/** What a section says beside its name at the window's top, such as when it was read and Refresh. Without that window it stands over the section. */
export function Aside({ children }: { readonly children: ReactNode }) {
  const [slot, setSlot] = useState(find);
  // The window's top can come in the same drawing. What is looked for first is mostly there, and what stands in it is not made anew then.
  useLayoutEffect(() => setSlot(find), []);
  return slot ? createPortal(children, slot) : <div className={styles.aside}>{children}</div>;
}
