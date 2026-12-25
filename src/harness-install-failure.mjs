import { redactSecretText } from "./secret-redactor.mjs";

// Why installing or updating a harness did not work (docs/ui-spec/17-harnesses.md HARNESS-INSTALL-01): a code the new UI has words for, with
// what those words name, beside the message the classic UI shows.

/** code: one of HARNESS-INSTALL-01's. facts: what its words name. said: what the program or its maker said, for the line under those words. */
export class InstallFailure extends Error{
  constructor(code,message,{facts=null,said=null,cause}={}){super(message,cause===undefined?undefined:{cause});this.code=code;this.facts=facts;this.said=said}
}

// What a tool that failed says of why, in the errors its own calls and Windows' name.
const CLUES=[
  ["not-for-here",/\bEBADPLATFORM\b|\bUnsupported platform\b/i],
  ["offline",/\b(?:ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ESOCKETTIMEDOUT|ERR_SOCKET_TIMEOUT|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH)\b|\bcurl: \((?:6|7|28|35|56)\)|remote name could not be resolved|unable to connect to the remote server/i],
  ["in-use",/\bEBUSY\b|\bEPERM: operation not permitted, (?:rename|unlink|copyfile)\b|being used by another process|\bText file busy\b/i],
];
// What WinGet ends with while the program it would replace runs (microsoft/winget-cli, returnCodes.md: INSTALL_PACKAGE_IN_USE).
const WINGET_IN_USE=0x8A150101;
const TERMINAL_CODES=/\x1B\[[0-?]*[ -/]*[@-~]/g;
// The registries anyone reads packages from: what stands behind their name is a package's own address.
const PUBLIC_REGISTRIES=new Set(["registry.npmjs.org","registry.yarnpkg.com"]);
/** An address without what could sign in with it: a name and password, what follows the question mark, and on a registry of somebody's own its path. */
function plainAddress(address){
  try{const url=new URL(address);return PUBLIC_REGISTRIES.has(url.host)?url.origin+url.pathname:url.origin}catch{return "an address"}
}
/** What a tool printed as Trebell shows it: no key, token or sign-in in it, the addresses it names cut to what is no secret. */
export function covered(text){
  return redactSecretText(String(text??"").replace(TERMINAL_CODES,"")
    .replace(/https?:\/\/[^\s"'<>`]+/gi,plainAddress)
    .replace(/((?:_authToken|_auth|_password|\btoken|\bpassword)\s*[=:]\s*)\S+/gi,"$1[redacted]")
    .replace(/\bnpm_[A-Za-z0-9]{20,}/g,"[redacted]"));
}
/** The lines of a tool that failed that say why: npm's own marks, its notices and the place of its log left out. */
export function whyItFailed(text){
  const lines=covered(text).split(/\r?\n/).map(line=>line.replace(/^npm (?:ERR!|error)\s?/i,"").trim())
    .filter(line=>line&&!/^npm (?:notice|warn)\b/i.test(line)&&!/^code \w+$/.test(line)&&!/^A complete log of this run\b|^[A-Z]:\\.*-debug-\d+\.log$|^\/\S*-debug-\d+\.log$/i.test(line));
  return lines.slice(0,3).join(" ").slice(0,500)||null;
}
/** A tool's run that ended with an error, as the failure it is. message: what the classic UI shows of it. */
export function toolFailure(tool,ran,message){
  const text=[ran.stderr,ran.stdout,ran.error].filter(Boolean).join("\n"),code=CLUES.find(([,clue])=>clue.test(text))?.[0]??(ran.code>>>0===WINGET_IN_USE?"in-use":"tool-failed");
  return new InstallFailure(code,message,{facts:{tool},said:whyItFailed(ran.stderr||ran.stdout||ran.error)});
}
