import { useState } from "react";
import { createStore } from "zustand/vanilla";
import { ConversationRowView, ConversationScopeContext, type ConversationScope } from "../../conversation/ConversationRow";
import { threadRowsSelector } from "../../conversation/rows";
import { ROW_SAMPLE } from "../../player/conversation-sequences";
import { FramePlayer } from "../../player/frame-player";
import { THREAD } from "../../player/sequences";
import { createTrebellStore, type TrebellState, type TrebellStore } from "../../store/store";
import { t } from "../../strings/strings";
import styles from "./ConversationPage.module.css";

// The gallery's page of the conversation's rows (U1-6, U1-7): one of every row the conversation draws, each turn opened, from a sequence
// whose frames apply as they come (src/player/conversation-sequences.ts ROW_SAMPLE), drawn one after another with no virtual list. So it
// draws the same on the server, where the strings check draws every gallery entry and so reads every row's words. A store's drawing on
// the server reads the store's first state (zustand's server snapshot), so the page plays the sample into a store of its own and draws
// from a second store whose first state is what the sample left.

function sampleStore(): TrebellStore {
  const played = createTrebellStore();
  const player = new FramePlayer({ store: played, sequence: ROW_SAMPLE, schedule: run => run(), cancel: () => {} });
  while (player.step()) {
    // Each frame applies as it comes. The send's answer comes after the drawing, so its working line reads Sending.
  }
  player.dispose();
  // Every turn's work open, as a person who opened each fold sees it, so the finished turns draw their rows and a group of steps.
  for (const row of threadRowsSelector(THREAD)(played.getState())) if (row.kind === "turnLine" && !row.open) played.getState().choose(THREAD, row.key, true);
  const state = played.getState();
  return createStore<TrebellState>()(() => state);
}

export function RowsGalleryPage() {
  const [scope] = useState<ConversationScope>(() => ({ store: sampleStore(), threadId: THREAD, breaks: null, onDraw: null, onParse: null, onForceStop: null }));
  const [rows] = useState(() => threadRowsSelector(THREAD)(scope.store.getState()));
  return (
    <main className={styles.page} data-tb="gallery.rows">
      <header className={styles.bar}>
        <h1 className={styles.title}>{t("gallery.entry.conversationRows")}</h1>
      </header>
      <ConversationScopeContext value={scope}>
        <div className={styles.rows} data-tb="conv">
          {rows.map(row => (
            <ConversationRowView key={row.key} row={row} />
          ))}
        </div>
      </ConversationScopeContext>
    </main>
  );
}
