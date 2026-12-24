// What a window that takes the timeline reads of what a classic window gets: every step in the timeline's own form (docs/ui-spec/15-wire.md
// WIRE-SHAPE-02, src/timeline-items.mjs), which says more of it than the stored item does, and everything else as it is. The form itself is
// pinned by tests/timeline-items.test.mjs and the tests of what it is made with; these say the two windows get the same steps otherwise.
import { timelineItem } from "../../src/timeline-items.mjs";

export function inTimelineForm(value){
  if(Array.isArray(value))return value.map(inTimelineForm);
  if(!value||typeof value!=="object")return value;
  if(typeof value.type==="string"&&typeof value.id==="string")return timelineItem(value);
  return Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,inTimelineForm(entry)]));
}
