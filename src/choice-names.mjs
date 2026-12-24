// The choices of a question or a form as the person reads them. Two choices can carry one name and stand for two answers (two servers
// both called "Production"). Such a pair is told apart by the value each answers with, which is what the agent goes by.

const answerOf=({label,value})=>value||label;
// What the person reads of a choice: its name, with the line that explains it where it has one.
const readAs=({label,description})=>`${label}\n${description||""}`;
/**
 * A list's choices, each {label, value} with a description where it has one: a choice that reads as another one does, but answers with
 * something else, has its value after its name. The same list when each reads differently.
 */
export function distinctNames(options){
  const answers=new Map();for(const option of options){const read=readAs(option);answers.set(read,(answers.get(read)??new Set()).add(answerOf(option)))}
  if([...answers.values()].every(given=>given.size<2))return options;
  return options.map(option=>answers.get(readAs(option)).size>1&&answerOf(option)!==option.label?{...option,label:`${option.label} (${option.value})`}:option);
}
