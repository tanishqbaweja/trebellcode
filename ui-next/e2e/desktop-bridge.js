// A stand-in for what the desktop app gives its window (desktop/preload.cjs), for the page's own tests. It holds its settings in the page and
// writes down every call in window.calls, every alert in window.notices, and every sound the page plays in window.played.
export const desktopApp=(page,given={})=>page.addInitScript(({platform="win32",update={},...given})=>{
  Object.assign(window,{calls:[],notices:[],played:[],unreadable:given.unreadable??false});
  const call=(...what)=>{window.calls.push(what)},listeners=()=>{const all=new Set();return {on:run=>{all.add(run);return ()=>all.delete(run)},tell:value=>{for(const run of all)run(value)}}};
  const pictures={enabled:false,shortcut:"CommandOrControl+Shift+S",includeText:false,playSound:true,sound:"soft-pop",flash:true,animations:true,...given.pictures},taken=new Set(["CommandOrControl+Alt+T"]);
  let keep=given.keep??false,pending=given.pending??0;
  const captured=listeners(),region=listeners(),updates=listeners();
  let state={supported:true,status:"idle",currentVersion:"2.1.6",availableVersion:null,percent:null,error:null,failed:null,checkedAtMs:null,...update};
  const publish=patch=>{state={...state,...patch};updates.tell({...state});return {...state}},snapshot=()=>({...pictures,registered:pictures.enabled,platform,pending});
  Object.assign(window,{changeRegion:next=>region.tell(next),update:publish,updateState:()=>({...state}),shotDone:null});
  // Each step of an update waits until the test lets it end.
  const step=(name,begins)=>()=>{call("update",name);publish(begins);return new Promise((resolve,reject)=>{window.endStep=patch=>{const next=publish(patch);if(patch.error)reject(new Error(patch.error));else resolve(next)}})};
  window.trebellDesktop={
    platform,browser:{},computer:{},notify:notice=>window.notices.push(notice),
    background:{
      get:async()=>{if(window.unreadable)throw new Error("desktop-prefs.json could not be read");return {enabled:keep,openAtLogin:keep,executableWillLaunchAtLogin:keep&&!given.startIsOff}},
      set:async on=>{call("keep",on);if(given.keepFails)throw new Error(given.keepFails);keep=on;return {enabled:on}},
    },
    snapshots:{
      get:async()=>{if(window.unreadable)throw new Error("desktop-prefs.json could not be read");return snapshot()},
      change:async fields=>{
        call("change",fields);if(taken.has(fields.shortcut))return {...snapshot(),refused:{code:"taken",reason:`Shortcut ${fields.shortcut} is already reserved by another application.`}};
        Object.assign(pictures,fields);return {...snapshot(),refused:null};
      },
      hold:async on=>call("hold",on),
      capture:()=>{call("capture");return new Promise((resolve,reject)=>{window.shotDone=reason=>{if(reason)reject(new Error(reason));else{pending++;resolve({});captured.tell({id:"one"})}}})},
      onCaptured:captured.on,
    },
    region:{get:async()=>given.region??{locale:"en-GB",hour12:false},onChanged:region.on},
    updates:{get:async()=>({...state}),check:step("check",{status:"checking",error:null,failed:null}),download:step("download",{status:"downloading",percent:0,error:null,failed:null}),install:step("install",{status:"installing"}),onState:updates.on},
  };
  // No sound leaves the test: each one that starts is written down, and ends at once unless the test holds it.
  window.Audio=class extends EventTarget{
    constructor(src){super();this.src=src}
    play(){
      window.played.push(this.src.split("/").at(-1));if(window.mute)return Promise.reject(new Error(window.mute));
      if(!window.holdSound)setTimeout(()=>this.dispatchEvent(new Event("ended")));else window.endSound=()=>this.dispatchEvent(new Event("ended"));
      return Promise.resolve();
    }
  };
},given);
