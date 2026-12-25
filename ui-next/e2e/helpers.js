// What the new UI's e2e specs share. Elements are found by their data-tb hooks, never by classes or the words shown (docs/ui-spec
// README).

/** The element a data-tb hook names. */
export const hook=(page,name)=>page.locator(`[data-tb="${name}"]`);

/** A provider as GET /api/providers gives it, with a saved key and the names of who stands on it, for a page whose server is played. */
export const providerRow=(id,name,more={})=>({id,name,official:true,fixedModels:false,hasKey:true,keySource:"settings",keyVariable:null,variableBehind:null,keyCheck:null,test:null,usedBy:{native:id==="openai",profiles:[],shortTexts:false,threads:0},...more});

/** Whether two boxes share any area: touching edges do not count, and a box with no area overlaps nothing. */
export function overlap(a,b){
  const width=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
  const height=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
  return width>0.5&&height>0.5;
}

/** The pairs among named boxes that overlap, as "a/b". */
export function overlapping(boxes){
  const names=Object.keys(boxes),pairs=[];
  for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++)if(overlap(boxes[names[i]],boxes[names[j]]))pairs.push(`${names[i]}/${names[j]}`);
  return pairs;
}

/** Whether the page itself scrolls: it never does, each region scrolls inside itself (LAYOUT-SHELL-01). */
export const pageScrolls=page=>page.evaluate(()=>{
  const root=document.documentElement;
  return root.scrollWidth>root.clientWidth||root.scrollHeight>root.clientHeight;
});
