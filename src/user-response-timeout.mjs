// The relay waits five minutes for the person's answer to a harness's question or form (agent-relay.mjs serverRequest), then takes the
// request off the screen and rejects the wait with this time-out; an approval card waits until it is answered, its turn is stopped or
// its session closes. Only that rejection is a request left unanswered: the relay closing (Trebell quitting) rejects every wait it still
// holds too, before it closes the harness sessions one by one. Its words are plain, as a model may repeat them; the request's method
// goes with it apart (method).
export const USER_RESPONSE_TIMED_OUT="USER_RESPONSE_TIMED_OUT";

export function userResponseTimeout(method){
  return Object.assign(new Error("Not answered within 5 minutes, so nothing was done."),{code:USER_RESPONSE_TIMED_OUT,method});
}

export function isUserResponseTimeout(error){
  return error?.code===USER_RESPONSE_TIMED_OUT;
}
