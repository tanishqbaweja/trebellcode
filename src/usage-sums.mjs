import { turnCost } from "./turn-cost.mjs";

/** What a group of parts cost (usageGroups), its tokens at the prices of a moment, with what its key stands for. */
export const groupCost=({runtime,provider,model,split,speed,over_tokens:over},{named,cost_usd:said,new_input:newInput,storing,stored,output},at,prices)=>
  turnCost({runtime,provider,model,at,split:split===1,cost:named>0?{amount:said,currency:"USD"}:null,parts:[{speed,over,tokens:{newInput,storing,stored,output}}]},prices);
