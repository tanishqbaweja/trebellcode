import { isToolCallItem } from "./goal-state.mjs";
import { isNoticeItem, isStoredList } from "./timeline-items.mjs";

// The steps of a turn that the rule of Storage deletes (docs/ui-spec/09-settings.md SETTINGS-STORAGE-01): what its agent read, ran and changed, and
// what it thought. Messages, answers, plans, questions with their answers, notices and the context a message went with are none.

/** Whether an item is a step of its turn, as the fold line counts them (CONV-FOLD-01). A to-do list from before lists were plans is none, unless its call failed. */
export const isStep=item=>(isToolCallItem(item)||item?.type==="imageView")&&!item.asked&&!isNoticeItem(item)&&!(isStoredList(item)&&item.status!=="failed");
/** An ended turn without its steps, saying how many went and when (stepsRemoved), or the same turn when it has none. */
export function withoutSteps(turn,atMs){
  const items=Array.isArray(turn?.items)?turn.items:[],count=items.filter(isStep).length,kept=items.filter(item=>!isStep(item)&&item?.type!=="reasoning");
  if(kept.length===items.length||["inProgress","running","starting"].includes(turn.status))return turn;
  const before=turn.stepsRemoved?.count||0;return {...turn,items:kept,...(count||before?{stepsRemoved:{count:before+count,atMs}}:{})};
}
