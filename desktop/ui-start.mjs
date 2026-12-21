// The new UI has until the deadline to paint, not just to finish loading its HTML. The page itself reports the first frame.
// Stop listening before loading classic: the navigation can itself reject the first load or report a second failure.
export function watchFirstFrame(contents,recover,limit){
  const ms=Number(limit);
  const timeout=Number.isInteger(ms)&&ms>0&&ms<=2_147_483_647?ms:15_000;
  let timer=setTimeout(()=>fail(`no first frame in ${timeout} ms`),timeout);
  function stop(){
    if(timer===null)return;
    clearTimeout(timer);timer=null;
    contents.off("did-navigate",response);
    contents.off("did-fail-load",failed);
    contents.off("render-process-gone",gone);
    contents.off("destroyed",stop);
  }
  function fail(reason){
    if(timer===null)return;
    stop();
    if(!contents.isDestroyed())recover(reason);
  }
  // Electron can load an HTTP error page successfully. Only the main navigation counts, never a subframe's failed load.
  function response(_event,_url,status){if(status>=400)fail(`load failed (HTTP ${status})`)}
  function failed(_event,code,_message,_url,mainFrame){if(mainFrame)fail(`load failed (${code})`)}
  function gone(){fail("the page's process went away before it drew")}
  contents.on("did-navigate",response);
  contents.on("did-fail-load",failed);
  contents.on("render-process-gone",gone);
  contents.on("destroyed",stop);
  return {stop,loadFailed:()=>fail("load failed")};
}

// A script stuck before the first paint can keep a same-window navigation from committing. Give the normal navigation
// a second, then replace only the outgoing renderer. Any main frame commit ends the wait, even if its assets take longer.
export function watchClassicCommit(contents,retry,current=()=>true){
  if(contents.isCrashed())return;
  const frame=contents.mainFrame;
  let replacing=false;
  const timer=setTimeout(()=>{
    if(contents.isDestroyed()||contents.isCrashed()||contents.mainFrame!==frame||!current())return stop();
    replacing=true;
    contents.forcefullyCrashRenderer();
  },1_000);
  // Electron can still send a load to the blocked process until it reports the exit. Retry once, only for our own replacement.
  function gone(){
    stop();
    if(replacing&&!contents.isDestroyed()&&current())retry();
  }
  function stop(){
    clearTimeout(timer);
    contents.off("did-navigate",stop);
    contents.off("render-process-gone",gone);
    contents.off("destroyed",stop);
  }
  contents.on("did-navigate",stop);
  contents.on("render-process-gone",gone);
  contents.on("destroyed",stop);
  return {get replacing(){return replacing}};
}
