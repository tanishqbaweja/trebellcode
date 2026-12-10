import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// The GUI server the dev server's page talks to (npm run gui:server).
const GUI_SERVER="http://127.0.0.1:3210";
// The server's sockets. A page opens a socket on its own origin (the classic UI's terminal does, ui/src/api.js wsUrl), so the dev
// server carries them to the server as well: Host rewritten as for every /api request, and Origin kept, as the server's request guard
// tells the dev server's page from another site's by it. Only these addresses are carried as sockets, and a plain request to one of
// them goes to the server as any /api request does.
const socketProxy=()=>({ target: GUI_SERVER, changeOrigin: true, ws: true });

// The Markdown renderer for replies (react-markdown, remark-gfm and the unified packages under them) gets its own chunk, as React does.
const MARKDOWN_VENDOR=/\/node_modules\/(react-markdown|remark-[^/]+|micromark[^/]*|mdast-util-[^/]+|hast-util-[^/]+|unist-util-[^/]+|unified|vfile[^/]*|bail|ccount|character-entities[^/]*|character-reference-invalid|comma-separated-tokens|decode-named-character-reference|dequal|devlop|escape-string-regexp|estree-util-is-identifier-name|extend|html-url-attributes|inline-style-parser|is-alphabetical|is-alphanumerical|is-decimal|is-hexadecimal|is-plain-obj|longest-streak|markdown-table|parse-entities|property-information|space-separated-tokens|stringify-entities|style-to-js|style-to-object|trim-lines|trough|zwitch|@ungap\/structured-clone)\//;

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/react/") || id.includes("/node_modules/react-dom/") || id.includes("/node_modules/scheduler/")) return "react-vendor";
          if (MARKDOWN_VENDOR.test(id)) return "markdown-vendor";
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    // The GUI server answers this page only at this port (UI_DEV_ORIGINS, src/local-request-guard.mjs), so with the port taken the dev
    // server stops, saying "Port 5173 is already in use", instead of moving on: 5174 is the new UI's dev server's, and the server
    // refuses the pages of the ports after it.
    strictPort: true,
    proxy: {
      "/api/agent/ws": socketProxy(),
      "/api/codex/ws": socketProxy(),
      "/api/terminal/ws": socketProxy(),
      "/api": GUI_SERVER,
    },
  },
});
