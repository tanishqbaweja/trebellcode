import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import reactCompiler from "babel-plugin-react-compiler";
import { defineConfig } from "vite";
import { bundledNotices } from "../scripts/bundled-notices.mjs";
import { drawnIconWeights } from "../scripts/drawn-icon-weights.mjs";
import { stringsWhereUsed } from "../scripts/strings-in-place.mjs";

// The new UI (ui-next) is built for /next/, where Trebell's GUI server serves it beside the classic UI (src/gui-server.mjs), so /next
// without a slash and every route under /next/ load the same page.
const BASE = "/next/";
// The GUI server the dev server's page talks to: the one started from the source for work on the interface (CONTRIBUTING.md).
const GUI_SERVER = "http://127.0.0.1:3210";
const root = fileURLToPath(new URL(".", import.meta.url));
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

// The build's id, which the error screen's report carries: Trebell's version, the commit it was built from when git can say, and the
// time of the build, so two builds of one commit are told apart too.
function buildId(): string {
  let commit = "";
  try {
    commit = execFileSync("git", ["rev-parse", "--short=10", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5_000, windowsHide: true }).trim();
  } catch {
    // A build from a source tree without git (an unpacked release) has no commit to name.
  }
  const time = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  return `${version}+${commit || "nogit"}.${time}`;
}

export default defineConfig({
  root,
  base: BASE,
  // The React compiler memoizes components and hooks at build time, so a stream that changes one row redraws that row alone without
  // hand-written memo calls. It stays while the production build takes under 30 seconds with it. Babel is handed the plugin itself,
  // not its name, which Babel would look up from the folder the build was started in.
  // The build writes the notices of the packages it bundles into dist (third-party-notices.json): the libraries only the new UI uses are
  // development dependencies, which the desktop package does not carry, so the Licenses page lists them from there.
  // Of each icon only the weights the UI draws are bundled, and each string goes where it is used.
  plugins: [react({ babel: { plugins: [[reactCompiler, {}]] } }), drawnIconWeights(), stringsWhereUsed(), bundledNotices()],
  define: {
    __TB_BUILD_ID__: JSON.stringify(buildId()),
    __TB_VERSION__: JSON.stringify(version),
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    host: "127.0.0.1",
    // The server's request guard takes this page as Trebell's own only at this port (its dev origins, src/local-request-guard.mjs),
    // so a taken port stops the dev server rather than move it to one the server would refuse.
    port: 5174,
    strictPort: true,
    // The page's /api requests and the server's sockets (agent, Codex, terminal) go to the server: Host is rewritten as for every
    // request, and Origin is kept, as the server's request guard tells the dev server's page from another site's by it.
    proxy: {
      "/api": { target: GUI_SERVER, changeOrigin: true, ws: true },
    },
  },
});
