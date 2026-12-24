import { isToolCallItem } from "./goal-state.mjs";
import { isNoticeItem } from "./timeline-items.mjs";

// The steps of a turn that the rule of Storage deletes (docs/ui-spec/09-settings.md SETTINGS-STORAGE-01): what its agent read, ran and changed, and
// what it thought. Messages, answers, plans, questions with their answers, notices and the context a message went with are none.

/** Whether an item is a step of its turn, as the fold line counts them (CONV-FOLD-01). */
export const isStep=item=>isToolCallItem(item)&&!item.asked&&!isNoticeItem(item);
/** An ended turn without its steps, saying how many went and when (stepsRemoved), or the same turn when it has none. */
export function withoutSteps(turn,atMs){
  const items=Array.isArray(turn?.items)?turn.items:[],count=items.filter(isStep).length,kept=items.filter(item=>!isStep(item)&&item?.type!=="reasoning");
  if(kept.length===items.length||["inProgress","running","starting"].includes(turn.status))return turn;
  const before=turn.stepsRemoved?.count||0;return {...turn,items:kept,...(count||before?{stepsRemoved:{count:before+count,atMs}}:{})};
}
