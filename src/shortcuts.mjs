// The shortcuts of one command (docs/ui-spec/09-settings.md SETTINGS-KEYS-01, S3-14). A window changes one command and nothing else, so a rule
// that another window saved meanwhile, or one of a command this version does not know, stays as it is, byte for byte.

export const MOST_KEYS=8;
const COMMAND=/^[A-Za-z][\w.-]{0,99}$/;
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
/** The older key of a command, which the classic UI wrote before it had rules. The palette's was called search. */
const olderName=command=>command==="commandPalette"?"search":command;
export class ShortcutRefused extends Error{constructor(takes){super(`A command's shortcuts take ${takes}.`);this.code="shortcut-refused"}}

/**
 * The settings that hold shortcuts, with those of one command changed. rules: its keys, each with its condition, null for the command's own; one
 * with an empty key leaves it with none, and null takes away what the person set, so the command is as it came.
 */
export function withShortcuts({keybindingRules,keyboardShortcuts}={},body){
  if(!isRecord(body)||typeof body.command!=="string"||!COMMAND.test(body.command)||Object.keys(body).some(name=>name!=="command"&&name!=="rules"))throw new ShortcutRefused("a command and its rules");
  const {command,rules}=body,saved=Array.isArray(keybindingRules)?keybindingRules:[],older=isRecord(keyboardShortcuts)?keyboardShortcuts:{};
  const fits=rule=>isRecord(rule)&&typeof rule.key==="string"&&rule.key.length<=100&&(rule.when===null||typeof rule.when==="string"&&rule.when.length<=1000)&&Object.keys(rule).every(name=>name==="key"||name==="when");
  if(rules!==null&&!(Array.isArray(rules)&&rules.length>=1&&rules.length<=MOST_KEYS&&rules.every(fits)))throw new ShortcutRefused(`one to ${MOST_KEYS} rules, each a key and its condition, or null`);
  const own=(rules??[]).map(({key,when})=>({command,key:key.trim(),...(when===null?{}:{when:when.trim()})})),mine=rule=>rule?.command===command,at=saved.findIndex(mine),others=saved.filter(rule=>!mine(rule));
  // They stand where the command's first rule stood, or after the others.
  const place=at<0?others.length:saved.slice(0,at).filter(rule=>!mine(rule)).length;
  const {[olderName(command)]:_,...rest}=older;
  return {keybindingRules:[...others.slice(0,place),...own,...others.slice(place)],keyboardShortcuts:rules===null?rest:older};
}
