// What a Codex model offers beside its thinking level and speed, as the composer's model options take it (src/model-options.mjs): the
// security access of an account OpenAI approved for it. Codex lists for each model which of them the account may name. Without a pick
// Codex decides, as it does everywhere else.
const NAMES=Object.freeze({standard:"Standard",daybreakBlue:"Daybreak Blue",daybreakRed:"Daybreak Red"});
export const SECURITY_ACCESS="cyberAccessProgram";

export function codexModelOptions(row){
  const programs=Array.isArray(row?.availableAccessPrograms?.cyber)?row.availableAccessPrograms.cyber.map(String):[];
  // Standard alone is no choice.
  if(!programs.some(program=>program!=="standard"))return [];
  return [{id:SECURITY_ACCESS,label:"Security access",type:"select",choices:programs.map(value=>({value,label:Object.hasOwn(NAMES,value)?NAMES[value]:value})),defaultValue:null}];
}
