import type { ComposerSend } from "../composer/Composer";
import type { SubmitParams } from "../protocol/wire";
import { desktopTools } from "../requests/window-tools";

// The submit of a send from a thread's composer (WIRE-SUBMIT-01): one trebell/turn/submit to the thread, under the send's own client id,
// with what the composer's pickers show (COMPOSER-PICKS-01): Trebell Native, the model and the model provider its list offers, the
// Thinking level and the Speed kept for the model (null for Default and Standard), and the access level. The workspace is the thread's
// own folder. Only the tool groups available in this window are offered to a new thread.

/**
 * The submit of a send to a thread. Its model is null only for a follow-up sent while no model is chosen, which the server takes (a
 * follow-up goes to the running turn's model).
 */
export function threadSubmit(clientMessageId: string, send: ComposerSend & { readonly threadId: string }, cursor?: { plan: boolean }): SubmitParams {
  const params = composerSubmit(clientMessageId, send, { threadId: send.threadId });
  return cursor ? { ...params, harness: "cursor", provider: null, modelOptions: send.picks.modelOptions ?? {}, collaborationMode: cursor.plan ? "plan" : "default" } : params;
}

/** The start screen and an open thread send the same picks. Only their targets differ. */
export function composerSubmit(clientMessageId: string, send: ComposerSend, target: SubmitParams["target"]): SubmitParams {
  return {
    clientMessageId,
    target,
    draft: send.draft,
    harness: "native",
    model: send.picks.model,
    provider: send.picks.provider,
    thinking: send.picks.thinking,
    speed: send.picks.speed,
    modelOptions: {},
    permissionMode: send.picks.permissionMode,
    workspaceMode: "current",
    collaborationMode: null,
    providerAgent: null,
    goal: null,
    desktopTools: desktopTools(),
    followUp: send.followUp,
  };
}
