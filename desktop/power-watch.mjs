// Tells the server when this computer goes on or off battery, is locked or unlocked, and wakes (docs/ui-spec/09-settings.md
// SETTINGS-BACKGROUND-01), so that Trebell can rest then. Linux tells of none of it by itself, so there it is asked once a minute.
export function watchPower({monitor,tell,platform=process.platform,repeat=setInterval,everyMs=60_000}){
  const now={battery:Boolean(monitor.isOnBatteryPower?.()??monitor.onBatteryPower),locked:false};
  const say=(key,value)=>{if(now[key]===value)return;now[key]=value;tell({[key]:value})};
  for(const [event,key,value] of [["on-battery","battery",true],["on-ac","battery",false],["lock-screen","locked",true],["unlock-screen","locked",false]])monitor.on(event,()=>say(key,value));
  monitor.on("resume",()=>tell({woke:true}));
  if(platform==="linux")repeat(()=>{
    try{say("battery",Boolean(monitor.isOnBatteryPower()))}catch{}
    try{say("locked",monitor.getSystemIdleState(60)==="locked")}catch{}
  },everyMs)?.unref?.();
  /** How it stands, for a server that has just started. */
  return ()=>({...now});
}
