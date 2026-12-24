// A refusal that says why, or ends the turn (docs/ui-spec/05-requests.md REQUEST-REFUSE-01). The person's answer to an approval is
// {decision}, and a refusal can carry {note}, which its agent reads, and {stop:true}, which ends the turn. A harness that takes a reason
// with a refusal gets the note there. For any other the relay sends it after the refusal, as a message.
const MOST=4000;
const text=value=>typeof value==="string"?value.trim():"";
const REFUSED=/^(?:decline|cancel|reject)/i;

/** The person's answer as a window sends it: its decision, and for a refusal its note and whether the turn ends with it. */
export function refusalOf(result){
  const decision=text(result?.decision)||"decline",refused=REFUSED.test(decision);
  return {decision,note:refused?text(result?.note).slice(0,MOST):"",stop:refused&&result?.stop===true};
}
/** An answer as a session gets it (onPermission): a decision, or a refusal with the note for its agent as {decision, note}. */
export const answerOf=value=>value&&typeof value==="object"?{decision:text(value.decision)||"decline",note:text(value.note)}:{decision:value||"decline",note:""};
/** What an agent is told of a refused step, with the person's own words when they gave some. */
export const saidWhy=(sentence,note)=>note?`${sentence} The user said: ${note}`:sentence;
