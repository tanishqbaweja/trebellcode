import { execFile } from "node:child_process";

// How this computer writes times (docs/ui-spec/09-settings.md SETTINGS-TIME-01): the region picked on it, and whether its clock has 12 hours.
// Windows keeps the short time as a pattern of its own, such as "HH:mm", which a person can change without changing the region.
const WINDOWS_FORMATS="HKCU\\Control Panel\\International";
/** Whether a pattern of Windows' has 12 hours, or null for one that names no hour. What stands in quotes is a word, such as Uhr. */
export function hour12Of(pattern){
  const hour=/[hH]/.exec(String(pattern||"").replace(/'[^']*'/g,""))?.[0];
  return hour?hour==="h":null;
}
const askWindows=()=>new Promise(resolve=>{
  execFile("reg.exe",["query",WINDOWS_FORMATS],{windowsHide:true,timeout:3000},(error,said)=>resolve(error?"":String(said)));
});
/** The region and its clock as they are now. locale: what Electron read as the app started, which does not follow a change on Windows. */
export async function readRegion({locale,platform=process.platform,ask=askWindows}){
  const said=platform==="win32"?await ask():"",value=name=>new RegExp(`^\\s*${name}\\s+REG_SZ\\s+(.*?)\\s*$`,"m").exec(said)?.[1];
  let region=value("LocaleName")||locale,own=true;
  try{own=new Intl.DateTimeFormat(region,{hour:"numeric"}).resolvedOptions().hour12===true}catch{region=locale}
  return {locale:region,hour12:hour12Of(value("sShortTime"))??own};
}
/** Reads the region again whenever something may have changed it, and tells of a change. read: gives the region as it is now. */
export function watchRegion({read,tell,restMs=300,later=setTimeout,forget=clearTimeout}){
  let held=null,timer=null;
  const look=async()=>{const now=await read(),was=held;held=now;if(was&&(was.locale!==now.locale||was.hour12!==now.hour12))tell(now);return now};
  return {
    /** What it is now, for a window that asks. */
    get:()=>look(),
    // Windows says several times over that its settings changed, and never which.
    changed(){forget(timer);timer=later(()=>void look().catch(()=>{}),restMs);timer?.unref?.()},
  };
}
