import { useLayoutEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import styles from "./SettingsBody.module.css";

/** What a section says beside its name at the window's top, such as when it was read and Refresh. Without that window it stands over the section. */
export function Aside({ children }: { readonly children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setSlot(document.getElementById("tb-settings-aside")), []);
  return slot ? createPortal(children, slot) : <div className={styles.aside}>{children}</div>;
}
