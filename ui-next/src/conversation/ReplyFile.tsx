import { useEffect, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { Code } from "../code/Code";
import { fileLabel, wholePath, type FileReference } from "../markdown/file-links";
import { t } from "../strings/strings";
import { cutAround } from "./step-details";
import styles from "./ReplyFile.module.css";

// A file a reply names, opened under its words (CONV-FILE-01): its text with its line numbers, in its colours, scrolled to the line the
// reply points at. It loads with the first file a person opens.

export interface ReplyFileProps {
  readonly file: FileReference;
  readonly folder: string | null;
  readonly environmentId: string | null;
  readonly onClose: () => void;
}

type Read = { readonly state: "reading" } | { readonly state: "shown"; readonly text: string } | { readonly state: "failed"; readonly why: string };

export function ReplyFile({ file, folder, environmentId, onClose }: ReplyFileProps) {
  const { path, line } = file;
  const [read, setRead] = useState<Read>({ state: "reading" });
  const box = useRef<HTMLElement>(null);
  const src = `/api/workspace/file?${new URLSearchParams({ root: folder ?? "", path: wholePath(path, folder), ...(environmentId ? { environmentId } : {}) }).toString()}`;
  useEffect(() => {
    const asking = new AbortController();
    setRead({ state: "reading" });
    fetch(src, { signal: asking.signal }).then(async answer => {
      const said = (await answer.json().catch(() => null)) as { readonly content?: unknown; readonly error?: unknown } | null;
      if (answer.ok && typeof said?.content === "string") setRead({ state: "shown", text: said.content });
      else setRead({ state: "failed", why: typeof said?.error === "string" ? said.error : "" });
    }).catch(() => { if (!asking.signal.aborted) setRead({ state: "failed", why: "" }); });
    return () => asking.abort();
  }, [src]);
  useEffect(() => {
    if (read.state !== "shown" || line === null) return;
    const code = box.current?.querySelector("pre"), at = code?.querySelector<HTMLElement>(`[data-tb-line="${String(line)}"]`);
    if (code && at) code.scrollTop = at.offsetTop - code.offsetTop - code.clientHeight / 3;
  }, [read, line]);
  const shown = read.state === "shown" ? cutAround(read.text, line) : null;
  return (
    <section ref={box} className={styles.file} data-tb="reply.file" data-tb-state={read.state}>
      <header className={styles.head}>
        <span className={styles.path} data-tb-data="" title={path}>{fileLabel(file)}</span>
        <button type="button" className={styles.close} data-tb="reply.file.close" aria-label={t("conv.file.close")} onClick={onClose}>
          <XIcon aria-hidden="true" focusable="false" />
        </button>
      </header>
      {read.state === "reading" && <p className={styles.note} role="status">{t("conv.file.reading")}</p>}
      {read.state === "failed" && <p className={styles.note} role="status">{t("conv.file.failed")}{read.why && <span data-tb-data=""> {read.why}</span>}</p>}
      {shown && <Code text={shown.text} file={path} from={shown.from} className={styles.code} hook="reply.file.text" />}
      {shown && shown.left > 0 && <p className={styles.note} data-tb="reply.file.cut">{t("conv.file.cut", { count: shown.left })}</p>}
    </section>
  );
}
