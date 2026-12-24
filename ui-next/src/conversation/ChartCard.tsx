import { useEffect, useRef, useState } from "react";
import { visualizationUrl } from "../../../ui/src/visualization-utils.js";
import { t } from "../strings/strings";
import { chartName, type ReplyChart } from "./charts";
import styles from "./ChartCard.module.css";

// One chart of a reply (CONV-TEXT-03), in a frame that may run the chart's own scripts and nothing else. The card asks for the file
// before it opens the frame, so a chart that is gone or cannot be read is said here, by its file's name, and never by an error page
// that shows a path. A file lost between the two is told by the server's own answer in the frame (/api/visualization,
// src/gui-server.mjs), which only that frame can send. Until the chart has loaded, the frame waits unseen at the size it will show at,
// since a chart lays itself out as it loads.

interface ChartCardProps {
  readonly chart: ReplyChart;
  readonly threadId: string;
  /** The thread's folder and environment, where the chart's path is. */
  readonly folder: string | null;
  readonly environmentId: string | null;
}

export function ChartCard({ chart, threadId, folder, environmentId }: ChartCardProps) {
  const src: string = visualizationUrl(chart, { projectPath: folder, environmentId, threadId });
  const [found, setFound] = useState(false);
  const [state, setState] = useState<"loading" | "shown" | "missing" | "failed">("loading");
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const asking = new AbortController();
    fetch(src, { method: "HEAD", signal: asking.signal }).then(
      answer => (answer.ok ? setFound(true) : setState(answer.status === 404 ? "missing" : "failed")),
      () => { if (!asking.signal.aborted) setState("failed"); },
    );
    return () => asking.abort();
  }, [src]);
  useEffect(() => {
    const told = (event: MessageEvent<{ readonly trebellVisualization?: unknown } | null>): void => {
      const said = event.source !== null && event.source === frame.current?.contentWindow ? event.data?.trebellVisualization : null;
      if (said === "missing" || said === "failed") setState(said);
    };
    window.addEventListener("message", told);
    return () => window.removeEventListener("message", told);
  }, []);
  const file = chartName(chart);
  const opens = state === "loading" || state === "shown";
  return (
    <figure className={styles.card} data-tb="reply.chart" data-tb-state={state}>
      <figcaption className={styles.name} data-tb-data="">{file}</figcaption>
      {!opens && <p className={styles.note} role="status">{t(state === "missing" ? "conv.chart.missing" : "conv.chart.failed", { file })}</p>}
      {opens && (
        <div className={chart.mode === "wide" ? `${styles.body} ${styles.wide}` : styles.body}>
          {state === "loading" && <p className={styles.wait} role="status">{t("conv.chart.loading", { file })}</p>}
          {found && (
            <iframe
              ref={frame} className={state === "loading" ? styles.unseen : styles.frame} title={file} src={src}
              sandbox="allow-scripts" referrerPolicy="no-referrer" onLoad={() => setState(held => (held === "loading" ? "shown" : held))}
            />
          )}
        </div>
      )}
    </figure>
  );
}
