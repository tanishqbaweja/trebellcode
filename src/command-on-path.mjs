import { existsSync } from "node:fs";
import { posix, win32 } from "node:path";

// Where a command runs from, as cross-spawn finds it: the path itself, or the first match on PATH (with PATHEXT on Windows).
export function commandOnPath(command,{env=process.env,platform=process.platform,exists=existsSync}={}){
  const value=String(command||"").trim();if(!value)return null;
  const windows=platform==="win32",paths=windows?win32:posix;
  const extensions=windows?String(env?.PATHEXT||".COM;.EXE;.BAT;.CMD").split(";").filter(Boolean):[];
  const named=base=>windows&&!extensions.some(extension=>base.toLowerCase().endsWith(extension.toLowerCase()))?extensions.map(extension=>base+extension):[base];
  if(/[\\/]/.test(value))return named(value).find(candidate=>exists(candidate))||null;
  for(const folder of String(env?.PATH||"").split(windows?";":":").filter(Boolean))for(const candidate of named(paths.join(folder,value)))if(exists(candidate))return candidate;
  return null;
}
