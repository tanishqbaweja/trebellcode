// Looks for a new version of Trebell Code by itself (docs/ui-spec/09-settings.md SETTINGS-ABOUT-01): soon after the start, then as often as the
// person's pace says, and when the computer wakes after that time. A look that fails says nothing: the row in Settings shows it, and the next
// one comes in its time.
export function watchUpdates({pace,check,checkedAt,now=Date.now,later=setTimeout,repeat=setInterval,firstMs=4000,everyMs=60_000}){
  let last=null;
  const look=()=>{
    const age=pace();if(age===null)return;
    const seen=Math.max(last??-Infinity,checkedAt()??-Infinity);
    if(now()-seen<age)return;
    last=now();void Promise.resolve().then(check).catch(()=>{});
  };
  later(look,firstMs)?.unref?.();repeat(look,everyMs)?.unref?.();
  return {look};
}
