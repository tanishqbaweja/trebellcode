// Reading a theme file is Settings' import work alone, so it lives apart from theme-utils.js: the app shell imports that
// module at startup, and anything in it lands in the initial bundle that the B11 budget holds. The reading itself is the server's
// and the new UI's too.
export { parseThemeJson } from "../../src/theme-reading.mjs";
