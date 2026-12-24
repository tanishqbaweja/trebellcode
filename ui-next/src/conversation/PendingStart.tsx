import { useMemo } from "react";
import { trebellStore, useTrebell } from "../store/store";
import { ConversationRowView, ConversationScopeContext, type ConversationScope } from "./ConversationRow";
import { sendRows } from "./rows";

const scope: ConversationScope = { store: trebellStore, threadId: "", breaks: null, onDraw: null, onParse: null, onForceStop: null };

/** A new thread's first message and what its harness does with it, drawn as the thread's conversation will draw them once it exists. */
export default function PendingStart({ sendId }: { readonly sendId: string }) {
  const send = useTrebell(state => state.sends.byClientId[sendId]);
  const rows = useMemo(() => (send ? sendRows("", send, trebellStore.getState(), {}).filter(row => row.kind === "message" || row.kind === "turnLine") : []), [send]);
  return <ConversationScopeContext value={scope}>{rows.map(row => <ConversationRowView key={row.key} row={row} />)}</ConversationScopeContext>;
}
