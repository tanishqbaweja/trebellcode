// The faces, bundled from their font packages so nothing is fetched from the network (PRIN-LOOK-01): Inter for the interface,
// Gabarito for titles, JetBrains Mono for code.
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "@fontsource/gabarito/500.css";
import "@fontsource/gabarito/600.css";
import "@fontsource/gabarito/700.css";
import "./theme/tokens.css";
import "./styles/global.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { AppErrorBoundary } from "./app/AppErrorBoundary";
import { reportFirstFrame } from "./app/desktop-ui";
import { startWorkspace } from "./app/Startup";
import { loadCards, loadThreadScreen } from "./app/thread-screen";
import { startAppearance } from "./appearance/appearance";
import { loadMarkdown } from "./markdown/load";
import { startPrivate } from "./private/switch";
import { startRouter } from "./router/router";
import { t } from "./strings/strings";

document.title = t("app.name");
startAppearance();
startPrivate();
startRouter();
// The Markdown renderer starts loading as the app boots, so it is there before the first reply draws (PERF-P7); so does a thread's
// screen, so it is there before the first thread opens, and the cards of what a harness asks, which need no more than themselves.
loadMarkdown().catch((error: unknown) => console.error("The Markdown renderer could not be loaded", error));
loadCards().catch((error: unknown) => console.error("The cards of a harness's questions could not be loaded", error));
loadThreadScreen().catch((error: unknown) => console.error("A thread's screen could not be loaded", error));

const container = document.getElementById("root");
if (container) {
  reportFirstFrame(container);
  void startWorkspace();
  createRoot(container).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  );
}
