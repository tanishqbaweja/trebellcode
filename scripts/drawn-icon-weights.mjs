// The icon library gives every icon in six weights, all in the one module an import of the icon brings in. The new UI draws two of them,
// so its build leaves the others out: they were two thirds of what an icon adds to the bundle (docs/ui-spec/16-performance.md,
// PERF-BUDGET-01). A weight that is asked for and not kept would draw nothing, so tests/ui-next-icons.test.mjs holds the sources to these.
export const DRAWN_WEIGHTS=Object.freeze(["regular","bold"]);
const DEFINITION=/[\\/]@phosphor-icons[\\/]react[\\/]dist[\\/]defs[\\/][^\\/]+\.js(?:\?.*)?$/;

/** A Vite plugin: each icon's definition, a Map of its weights, with the drawn ones only. */
export function drawnIconWeights(weights=DRAWN_WEIGHTS){
  return {
    name:"trebell-drawn-icon-weights",apply:"build",
    transform(code,id){
      if(!DEFINITION.test(id))return null;
      const entries=[];
      const find=node=>{
        if(!node||typeof node!=="object")return;
        if(Array.isArray(node)){node.forEach(find);return}
        if(node.type==="NewExpression"&&node.callee?.name==="Map"&&node.arguments[0]?.type==="ArrayExpression"){entries.push(...node.arguments[0].elements);return}
        for(const [key,value] of Object.entries(node))if(key!=="type"&&key!=="start"&&key!=="end")find(value);
      };
      find(this.parse(code).body);
      const named=entries.map(entry=>({entry,weight:entry?.elements?.[0]?.value}));
      // A library that writes its icons another way must stop the build, not ship icons that draw nothing.
      for(const weight of weights)if(!named.some(item=>item.weight===weight))this.error(`${id} has no ${weight} weight where this build looks for it`);
      let next=code;
      for(const {entry,weight} of named.toReversed())if(!weights.includes(weight)){
        // The comma after an entry goes with it.
        const after=/^\s*,/.exec(next.slice(entry.end))?.[0].length??0;next=next.slice(0,entry.start)+next.slice(entry.end+after);
      }
      return {code:next,map:null};
    },
  };
}
