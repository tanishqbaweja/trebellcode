// npm run gui:server:dev: the GUI server for working on the interface with hot reload, run beside the UI dev server (npm run ui:dev).
// It is the server npm run gui:server starts, with the same arguments, told that the UI dev server is in use (TREBELL_UI_DEV_SERVER=1),
// so that it answers the dev server's page as its own (src/local-request-guard.mjs, uiDevServerOrigins). An npm script runs in cmd on
// Windows and in sh elsewhere, which set a variable for a command in different ways, so it is set here rather than in package.json.
import { mainGui } from "../src/gui-server.mjs";

process.env.TREBELL_UI_DEV_SERVER="1";
mainGui().catch(error=>{console.error(error);process.exitCode=1;});
