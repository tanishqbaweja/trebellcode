// The Antigravity that Trebell runs from its own folder: Google's command line program, or the server Google listed before it, which one
// installed earlier still is until it is updated (antigravity-runtime-installer.mjs). They start and keep their folder in different ways.
import { existsSync } from "node:fs";
import { basename, join } from "node:path";
import { trebellHome } from "./paths.mjs";

export const antigravityProgramName=platform=>platform==="win32"?"agy.exe":"agy";
export const antigravityServerName=platform=>platform==="win32"?"agy_acp_server.exe":"agy_acp_server.par";
/** Where the installed one is: Google's program where it is there, else the server's place, also when nothing is installed. */
export function installedAntigravity(env=process.env,platform=process.platform){
  const current=join(trebellHome(env),"agent-runtimes","antigravity","current"),program=join(current,antigravityProgramName(platform));
  return existsSync(program)?program:join(current,antigravityServerName(platform));
}
/** Whether a command runs the server Google listed before its program. */
export const isAntigravityServer=command=>/^agy_acp_server\b/i.test(basename(String(command).replaceAll("\\","/")));

// Google's program is an agent over stdio with `acp`; each session gets a process of its own, as the list Google keeps for editors starts it.
export const ANTIGRAVITY_PROGRAM_ARGS=Object.freeze(["acp","--process-per-session"]);
/** The folder it keeps its settings, sign-in and conversations in, which it takes as an argument: without it that is the person's own. */
export const antigravityProgramFolder=home=>["--gemini-dir",home];
/** How Antigravity at command starts a session, with its home in Trebell. */
export function antigravityArgs(command,{home,platform=process.platform}){
  if(!isAntigravityServer(command))return [...ANTIGRAVITY_PROGRAM_ARGS,...antigravityProgramFolder(home)];
  return platform==="linux"?["--uid="]:[];
}
