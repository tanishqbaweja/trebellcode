// The relay waits five minutes for the person's answer to a harness's question or form (agent-relay.mjs serverRequest), then takes the
// request off the screen and rejects the wait with this time-out; an approval card waits until it is answered, its turn is stopped or
// its session closes. Only that rejection is a request left unanswered: the relay closing (Trebell quitting) rejects every wait it still
// holds too, before it closes the harness sessions one by one. Its words are plain, as a model may repeat them; the request's method
// goes with it apart (method). A call the window runs for Native (item/tool/call, a delegated task among them) may still be running when
// the wait runs out, so its words claim nothing of what it did.
export const USER_RESPONSE_TIMED_OUT="USER_RESPONSE_TIMED_OUT";

export function userResponseTimeout(method){
  const words=method==="item/tool/call"?"No result came within 5 minutes, so Trebell stopped waiting for it. It may still be running: check before trying it again.":"Not answered within 5 minutes, so nothing was done.";
  return Object.assign(new Error(words),{code:USER_RESPONSE_TIMED_OUT,method});
}

export function isUserResponseTimeout(error){
  return error?.code===USER_RESPONSE_TIMED_OUT;
}
