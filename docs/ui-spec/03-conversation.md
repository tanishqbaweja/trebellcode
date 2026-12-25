# 03 Conversation

How a thread's conversation shows the model's work as it happens: the rows a turn is made of, the live turn while it runs, how text streams and how a window catches up, how a turn ends and folds, the step visibility and width settings, scrolling, history, and errors, waits, limits and stops. Approvals, questions and forms have their own chapter, 05-requests; this one says only what the conversation shows of them (CONV-REQ-01).

In M1 the conversation runs Trebell Native threads; an item names where it extends to the other harnesses in M2. In M4 it gains what a person does with what was said: going back to a message, a new thread from a reply, a question on the side, quoting, pictures at full size, what a text names opened in its place, and the conversation as a file. Every fact a row shows comes from the server, in the shapes of 15-wire: the conversation works out its own layout and nothing else (PRIN-THIN-01). Its words are in `strings.md` under `conv.*`.

What holds for every item of M4 here:

- **By keyboard** a button, a link and a card are a stop where they stand, and what shows while the pointer is on a row shows while the keyboard is in it too. What opens over the thread has the keyboard, Escape closes it, and the keyboard is back where it was.
- **In a lane under 480 px** the buttons of a line or a card stand under its words, or in its menu where the item says so. A form is as wide as the lane, its fields one under the other. No word and no button goes away.
- **A screen reader** hears a mark, a count and a state in words. A line that comes by itself is read out once, politely, and one that answers a press at once.

Lines in this chapter's data and sources lines are as of `land-218` at `5262daff`; those of the items of M4, and of what M4 adds to an item, are as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): CONV-HISTORY-01, CONV-FOLD-01 and CONV-CHANGES-01: the pages of a thread come folded, and the steps of an earlier turn as it is opened. CONV-LIVE-02: a harness without a word, and a network that changed. CONV-ERROR-01: the words for a turn that Trebell Code's end cut off and for a harness that broke, and a reply that was whole when its connection went. CONV-MSG-01: messages the command and a program from outside wrote. CONV-VIS-01: a hidden step shows while find stands in it. CONV-CODE-01: a command goes into the terminal by TERMINAL-PUT-01. Reason: 16-performance (PERF-P8), 23-recovery (RECOVERY-RESTART-01, RECOVERY-HARNESS-01, RECOVERY-NETWORK-01), 12-desktop (DESKTOP-COMMAND-01, DESKTOP-OUTSIDE-01), 08-palette-and-find (FIND-BAR-01), 07-terminal.
- 2026-12-25 (M4-spec, the second half): New: CONV-TEXT-05 (tables, diagrams, formulas, notes, folded parts), CONV-CODE-01 (code in a reply), CONV-LINKS-01 (what a press on a link does), CONV-MEDIA-01 (pictures, video and sound in a reply), CONV-EMBED-01 and CONV-APP-01 (pages of any agent, small apps of MCP servers), CONV-OUTPUT-01 (all of a long output, the hits of a search), CONV-END-01 (the lines at the thread's end), CONV-EDIT-01 (Edit from here), CONV-FORK-01 (a new thread from here), CONV-SIDE-01 (a question on the side), CONV-QUOTE-01 (quoting), CONV-FRESH-01 (a fresh start), CONV-LONG-01 (long threads), CONV-VIEWER-01 (the picture viewer), CONV-EXPORT-01 (the conversation as a file) and CONV-MAP-01 (the marks at the edge). CONV-MSG-01: a message shows its pictures, its code and what went along, can be copied, and says who wrote it when the person did not. CONV-LIVE-01: a WSL system or a linked computer is asked first. CONV-ROWS-01, CONV-TEXT-01, CONV-TEXT-02, CONV-TEXT-04, CONV-STEP-02, CONV-ERROR-01, CONV-LIMIT-01, CONV-COMPACT-01, CONV-FOLD-02, CONV-PROPOSAL-01 and CONV-REPLY-01 gain their part of M4. CONV-CHANGES-01, CONV-STEP-01, CONV-STEP-02, CONV-LIVE-02, CONV-NOTICE-01 and CONV-STOP-01 say what a turn's checks, helpers, turns that begin by themselves and another harness add (22-work). The head says how every item of M4 goes by keyboard, in a narrow lane and read out; the chapter's settings, sizes, server work and carried rows stand at its end. Reason: the spec of the rest of the conversation.
- 2026-12-25 (M4-spec): CONV-CHANGES-01, CONV-STEP-02, CONV-NOTICE-01 and CONV-ERROR-01 lead into the right panel: a turn's or a step's changes to Diff, a file to Files, a step in a web page to that page, the repository context and an error to Log. CONV-STEP-01: a step of Trebell's browser says what it did in the page, in every harness. CONV-LIVE-02: a step that waits for the person to hand a page back. CONV-NOTICE-01: what a watched pull request started a turn for, a thread that works in another folder, a worktree made again. Reason: 06-right-panel (PANEL-WAYS-01), 20-git (GIT-AGENT-01, WORKTREE-SETUP-01, WORKTREE-MOVE-01, WORKTREE-AGAIN-01), 21-browser (BROWSER-AGENT-01).
- 2026-12-25 (S3-1): CONV-REPLY-01's time follows SETTINGS-TIME-01: the region's order and clock with the UI's words.
- 2026-12-25 (S3-1): CONV-WIDTH-01: pages and charts can stand wider than the text, by the setting of their own. The widths themselves are built.
- 2026-12-25 (S2-claude): CONV-STEP-03: an OpenCode subagent or command in the background reads running until it is done (check e). CONV-RETRY-01: a turn whose connection to OpenCode is away says so (check f).
- 2026-12-25 (S2-claude): New: CONV-HISTORY-03, messages sent to a Claude Code conversation in a terminal are in its thread.
- 2026-12-24 (S2-claude): CONV-NOTICE-01: a Claude Code turn no longer waits for a server that hangs, and names the ones it went without (check k).
- 2026-12-24 (S2-claude): CONV-MSG-01: a message sent into a turn of Claude Code or Trebell Native waits in the turn until the model has it, as one into a Codex turn does (check h).
- 2026-12-24 (M3-spec): CONV-LIMIT-01: the line names the limit and when it resets from fields, stops saying so once that time has passed, and leads to Usage. CONV-NOTICE-01: a turn says which servers it went without, and why. CONV-VIS-01 and CONV-WIDTH-01: their settings are in Settings. CONV-SCROLL-04: a thread can open at the person's last message. CONV-FOLD-01 and CONV-HISTORY-01: what a turn says whose steps were deleted, and a chat that was brought in shortened. CONV-STREAM-01: with private details covered, the last word waits until it is whole. Reason: 09-settings, USAGE-LEFT-01 (S3-2) and CONNECT-REACH-01.
- 2026-12-24 (S2-flow): CONV-PROPOSAL-01, new: a plan a harness proposes stands in a card of its own, to copy, save, add to the project, answer point by point and carry out.
- 2026-12-24 (S2-acp2): CONV-NOTICE-01: an MCP server that did not start, or needs a sign-in, is named once in every harness that says so (check j). CONV-LIVE-02: the live line says what a harness does as it starts with the first message (check k).
- 2026-12-24 (S2-acp2): CONV-COMPACT-01: Cursor and Antigravity threads compact too (check i).
- 2026-12-24 (S2-flow): CONV-MSG-01: a message sent into a turn waits in view until its harness reads it, where the harness says so (check g). CONV-LIVE-02: the MCP servers a Codex turn still waits for are named (check j).
- 2026-12-24 (S2-flow): CONV-LIMIT-01: a Codex limit is named, with the time it resets and what would help (check c). CONV-RETRY-01: a Codex turn whose model has no room waits and goes on by itself (check e).
- 2026-12-24 (S2-steps): CONV-FILE-01, new: a link to a file opens the file under the reply. It changes CONV-TEXT-01, where such a link was plain text. CONV-MARK-01, new: the marks Codex writes into a reply become links to files, next steps and templates.
- 2026-12-24 (S2-steps): CONV-PICTURE-01, new: the pictures a step's tool answered with, a picture it looked at and one it made show in the step, small, and large once pressed.
- 2026-12-24 (S2-steps): CONV-CHOICE-01, new: a line says where the thread went on with another model or Thinking level. CONV-LIVE-02: the live line says when the agent only waits for its helpers, and for how many (check i).
- 2026-12-24 (S2-steps): CONV-COMPACT-01: the divider counts the time and says how full the context was before and is after, and a compaction a harness makes by itself has one too, in every harness that tells of it (checks f to h).
- 2026-12-24 (S2-steps): CONV-NOTICE-01: a turn says when another model answered than the one picked and when it did not run fast, an agent's note about itself is no part of its reply, and Codex's warnings and the lines its hooks print show in their thread (checks g to i).
- 2026-12-24 (S2-steps): CONV-CHANGES-01, new: a turn that changed files ends with one row that says how many files and lines and opens to each file, in every harness. It takes the place of the row CONV-STEP-02 had for a workspace diff.
- 2026-12-24 (S2-steps): CONV-TEXT-04, new: a picture from the web in the model's text waits for the person's press. CONV-STEP-01, CONV-STEP-02, CONV-GROUP-01: a change says whether it created, edited, deleted or moved its file and how many lines it added and removed, in every harness, and a path reads from the thread's folder. A command is named by what the agent says it is for, else by the part of its line that matters, and its whole line shows in the colours of its shell. A harness's own tool says what it does in plain words, a web search opens to the pages it found, an answer shows as text and other data is laid out to read. CONV-LIVE-03, CONV-STEP-02: a Claude Code or OpenCode command prints while it runs, as every other harness's does; one that failed says its exit code; and a shortened output says so, with the path of all of it. An output keeps the colours its program gave it and shows a progress bar as one line. A read opens as the file it read, with its line numbers and colours. What is long scrolls inside itself.
- 2026-12-24 (S2-codex): CONV-LIVE-02: what the line says while the person is asked something (check h). CONV-ERROR-01: Codex's own error words read as sentences.
- 2026-12-24 (S2-codex): CONV-ROWS-01: which message opens a turn, and that no two rows have one key.
- 2026-12-24 (S2-codex): CONV-SCROLL-03: rows above a message just sent can be scrolled back to in a short conversation too (check d). CONV-ERROR-01: a turn something other than the person stopped says what stopped it (check e).
- 2026-12-24 (S2-codex): CONV-TEXT-01: a plan that a harness proposes in Plan mode is the turn's answer. CONV-LIVE-03: a connected tool's own words on how far it is show under its running step.
- 2026-12-24 (S2-rows): What each harness does in its own way. CONV-RETRY-01: a request a harness sends again by itself has its line in the turn, and the live tool line counts down to it. CONV-NOTICE-01: what a harness itself tells the person. CONV-LIMIT-01: a usage limit's line is in the harness's own words, which may name the reset. CONV-STEP-02: an opened read names the whole path. CONV-STEP-03: a step of work that runs on past its turn. CONV-TEXT-03, new: a chart in a reply. CONV-NOTICE-01: what a harness says between two turns. CONV-MSG-01 and CONV-COMPACT-01: a message on its way, and the compaction it waits for, show in every window that opens the thread; a document shows under the name it was attached with; and a queued message sent now comes back as a steer does. CONV-STOP-01 and CONV-COMPACT-01: Stop ends a compaction in a harness that can end one.
- 2026-12-24 (S2-plans): CONV-PLAN-01: the plan or to-do list a harness keeps shows in the turn where it came, and in one line over the composer while the turn runs.
- 2026-12-24 (S2-sends): CONV-LIVE-01: every harness's start names its real steps, also while a new thread is made.
- 2026-12-24 (M1-LEDGER): CONV-SYNC-03: turns that end and begin while the thread opens show once, as they are (check f).
- 2026-12-24 (M1-LEDGER): CONV-SCROLL-01: a view that follows the end shows it in the same frame also when a row comes above the last one (check g). CONV-ROWS-01: an item with no id has no row. CONV-STOP-01: a Stop the server refuses says why (check h).
- 2026-12-22 (U2-4): CONV-MSG-01 keeps a reported delivery failure visible after Stop, Force stop and reload. Only the sender can get its draft back.
- 2026-12-22 (U2-consent): CONV-REQ-01 keeps a permission-only question with the forms and names the scope of an Allow.
- 2026-12-22 (S2-1): CONV-LIVE-01 follows the actual start of a submitted Cursor session on the same working line before a turn exists.
- 2026-12-22 (M2 integration): CONV-LIVE-01 keeps the access level without a model name. CONV-LIVE-02 shows a relay's current tools even if the harness reports no model phase.
- 2026-12-22 (U2-2): CONV-REQ-01 and CONV-FOLD-02 keep a form with the step that asked. Its line says what the person did, never what they entered.

- 2026-12-21 (M1 integration): CONV-HISTORY-01, CONV-REPLACED-01 and CONV-REPLY-01 cover long disconnects, keeping a reading position through a fold, and leaving an answer open overnight.

- 2026-12-21 (R1-6): CONV-REASON-01, CONV-STEP-01 and CONV-SYNC-03 now cover live Native reasoning and the original start time of an open tool on a fresh page. A reconnect must neither invent a clock nor reset one already shown.

- 2026-12-17 (R1-5): CONV-REPLACED-01's data line says, as WIRE-SEGMENT-02's rule now does, that a window whose hello switched `segments` on never gets `item/agentMessage/reset`, not every timeline window: a window that takes the timeline without `segments` gets the classic text frames. CONV-HISTORY-02 marks `emit`'s lines as of `86814b1f` in its data line and gives them in its sources. Reason: R1-5's review, findings 1 and 5.
- 2026-12-16 (R1-5): CONV-HISTORY-02: the relay sends every thread's frames to every window; with the cache full of other threads, a frame of a thread the cache does not hold is dropped and that thread is read whole when it opens, and a thread only touched by frames is dropped before any thread the window opened (checks e and f). The lines it gains, `emit`'s and the store's cache's, are as of `land-218` at `86814b1f`, each marked so; the lines it had stay as of `5262daff`, as the chapter's are. Reason: U1-9's question 3.
- 2026-12-16 (R1-5): CONV-SCROLL-01: where "a fold never stops following" meets "opening or closing a fold keeps the pressed row in its place", following wins at the thread's end: the end stays in view, and the pressed row is held in its place while the person reads earlier rows (check f). Reason: U1-9's question 4.
- 2026-12-14 (R1-4): CONV-NOTICE-01's notice hook takes the kinds `checkpoint`, `context`, `form` and `sessionHandoff`: the handoff line carries `data-tb="turn.notice"` with `data-tb-kind="sessionHandoff"`, beside its item's hook. Reason: U1-6, which draws the handoff as a notice.
- First written for `spec-M1-2` (R1-3).

A running turn and a finished one, in the lane:

```
+------------------------------------------------+   +------------------------------------------------+
|                    Fix the offsets in the      |   |                    Fix the offsets in the      |
|                    parser's errors (message)   |   |                    parser's errors (message)   |
| (o) Working 1:12   Trebell Native, GPT-5.6, .. |   | > Finished in 3m 4s, 9 steps   Trebell Native..|
| |  I'll read the parser first.    (commentary) |   |   The offsets now count from the start of the  |
| |  [ok] Read src/parser.mjs             (step) |   |   line. (final reply)                          |
| |  Now the tests.                 (commentary) |   |   Copy  14:02                                  |
| |  [ok] npm test                        (step) |   +------------------------------------------------+
| (o) Calling GPT-5.6  0:03 (the live tool line) |
+------------------------------------------------+
```

The rail (`|`) runs down the running turn's work with one tick per step; the live tool line says what the turn does now, here the model call it waits on; the working line becomes the fold line in the same place when the turn ends.

## Rows

### CONV-ROWS-01 A thread as rows, in the order things happened

- **Milestone:** M1 (Trebell Native's item kinds), M2 (every harness's).
- **What the person sees:** one column of rows, oldest at the top. Each turn reads, top to bottom: the person's message; the turn's line (the working line while the turn runs, the fold line once it ends: CONV-LIVE-01, CONV-FOLD-01); the turn's items in the order they started (the model's text, its reasoning, its tool steps, notices, and any message the person steered in); and, while the turn runs, the live tool line at its end (CONV-LIVE-02). A compaction divider sits between turns (CONV-COMPACT-01). From M4 the line of a fresh start does too (CONV-FRESH-01), a fork begins with the line that says where it came from (CONV-FORK-01), and under the last row stand the lines for the thread as a whole (CONV-END-01). Text is never set apart from the steps: what the model wrote before a tool call reads just above that call's step.
- **States:** a stored turn / the running turn / a send with no turn yet (the person's message and the working line only).
- **Data:** a turn's items in the timeline shape, in the order they started (WIRE-SHAPE-01, WIRE-SHAPE-02); the live frames that build them (`item/started`, the deltas, `item/tool/progress`, `item/completed`; WIRE-STREAM-01, WIRE-STREAM-02); reads and frames give the same items in the same order (WIRE-SHAPE-01's rules); today the classic draws a turn's steps in one card with the reply under it (`ui/src/App.jsx:550-576`); an item's id is unique only inside its turn (`ui/src/activity-item.js:22`).
- **Rules:**
  - Rows keep the order of the turn's items on the server; the UI never sorts them by kind or time.
  - One item is one row. An item listed twice in a turn is one row, where it first stood; one with no id has none; the same id in two turns is two rows. A step group (CONV-GROUP-01) is the one row that stands for several items, and only inside an opened fold.
  - Every row keeps one key from its first frame to its last: an item's key is its thread, turn and id; a message sent from this window keeps its client id's key from the press on (CONV-MSG-01). The turn's line (the working line, then the fold line) takes its key from the turn's message: the message's client id when it has one (from the press of Send, before the turn exists, and read back from the message's `clientId` after a reload), else the turn's id (a turn a classic window sent, or one imported). The live tool line's key is its turn's, as it shows only once the turn runs. The virtual list keeps measured heights by key (`docs/ui-spec/notes/virtual-list.md`), so a row whose key changed is a new row.
  - An item belongs to the turn that names it: a step that ends after the next turn started still shows in its own turn.
  - The message that opens a turn is its first message, whatever the harness or Trebell said in the turn before it: a notice, the context, a compaction. A message after the turn's own work was sent into it, also in a turn its harness began by itself. No two rows ever have one key.
  - An item of a kind the UI does not know shows as one step line naming its kind (WIRE-SHAPE-02).
  - A row that breaks while drawing shows in its place as one line saying so, with Reload for that row; the rows around it draw as before, and no error screen shows (LAYOUT-ERROR-01's contained break).
- **Checks:**
  - a. Given a scripted Native turn whose calls give text and a file read, then text and a command, then a final reply, when it runs, then the turn reads in this order: the message, the working line, commentary, the read step, commentary, the command step, the final reply, the live tool line; and each row appears as its item starts.
  - b. Given the same turn read back after it ends (the page reloaded), then its rows are the same items in the same order, the live tool line gone and the working line now the fold line.
  - c. Given two turns whose tool items both have the id `call_1`, then each turn shows its own step with its own label.
  - d. Given a stored turn holding an item of kind `futureKind`, then it draws as a step line naming `futureKind`, and the rows after it draw.
  - e. Given a test build whose command step throws while drawing, when that thread opens, then that row reads that it could not be shown, with Reload, the rows around it show, and no error screen shows.
  - f. Given frames in which a stopped turn's command ends after the next turn's `turn/started`, then that command's step shows in the stopped turn and the next turn shows none of it.
  - g. Given a message sent from this window with the client id `c-20`, then the working line's `data-tb-row-id` is the same before and after its `turn/started`, as the fold line once the turn ends, and after a reload; given a turn a classic window sent (its message has no client id), then its line's `data-tb-row-id` is built from the turn's id.
- **Test hooks:** `data-tb="conv"` on the list; `data-tb-row-id` on every row (its key); `data-tb="turn.item"` with `data-tb-item-id`, `data-tb-turn-id` and `data-tb-kind` (the item's kind) on every item's row; `data-tb="row.failed"` with `data-tb="row.reload"` inside it.
- **Sources:** `ui/src/App.jsx:550-576`, `:598-611`; `ui/src/activity-item.js:7-23`; PRIN-LIVE-01; WIRE-SHAPE-01; LEDGER-CONV-19, LEDGER-CONV-34, LEDGER-CONV-154, LEDGER-CONV-199, LEDGER-CONV-235.

### CONV-MSG-01 The person's message

- **Milestone:** M1 (the bubble, its files and a message steered into the turn), M2 (the note on a steered message that a harness reports it never took in), M4 (pictures, what went along, its look, its actions, who wrote it).
- **What the person sees:** the message in a bubble on the right of the lane, about three quarters of the lane wide at most, its text as written (line breaks kept, in its own direction). Under the text, each file it went with by its name: a picture, a recording, a file attached or mentioned, a long pasted text kept as a file. The bubble shows the moment the person sends, before the server answers, and stays in place when the server's copy of the message takes over. A message the person steered into a running turn shows inside that turn, where it went in, marked "Sent during the turn". From M2 one that its harness has and has not read yet says so, "Waits until Claude Code reads it". A message steered just before a Trebell Native turn ends (by a Stop or by itself) can miss that turn's model, and it still reads "Sent during the turn", since the next turn has it. From M2, a harness that reports the steered messages it never took in before a Stop (Claude Code) has each say so under its text, in the server's words, and its text and files go back to the composer.

  From M4 the message shows what it holds:
  - Pictures and videos that went along stand over its words in a row, 96 px high. A press opens one large (CONV-VIEWER-01); a video shows a frame and plays.
  - Every other file and chip stands under the words as it stood in the message box, and a press opens it (COMPOSER-CHIP-01). A quote, a remark, lines of a file and an output are a small card there: the chip's name, the first two lines of what went along, and the person's own words to it.
  - In the words, what stands between fences is a code block (CONV-TEXT-02, CONV-CODE-01), what stands between backticks is in the code face, a line that begins with `- `, `* ` or a number and a point goes on under its first word where it breaks, and what CONV-LINKS-01 names can be pressed. A skill, a command, a file and a thread that were named stand out.
  - Under it stand Copy and Edit from here (CONV-EDIT-01), with the pointer or the keyboard on the row, and at the thread's last message always.
  - A message the person did not write says who did, in a line over it, and is folded to that line and its first words: "From the agent of “Fix the parser”". One that the timetable or Trebell Code itself sent into a turn that ran already reads "From the timetable: Nightly checks" and "From Trebell Code"; where such a message began the turn, the line of AGENTS-BEGAN-01 stands in its place. A press opens it whole.
- **States:** sending (shown at the press, the server's copy not yet come) / sent / waiting in the turn until its harness reads it / steered into the turn / not sent (the server's note, M2) / taken back (the send failed before its turn existed, so the bubble leaves and the draft goes back, WIRE-SUBMIT-04).
- **Data:** the `userMessage` item: its text, its file parts (`localImage`, `localAudio`, `mention`, each a path and an optional name; `FILE_INPUTS`, `src/agent-relay.mjs:96-101`) and its `clientId`, which the submit stores from the window's `clientMessageId` (WIRE-SUBMIT-01; null today, `src/agent-thread-store.mjs:302`); a file's name from its path (`attachmentName`, `src/attachment-line.mjs:22`, as the classic shows it, `ui/src/App.jsx:603`); a steered message, `steer-<id>` with an id of the relay's own, added to the running turn with `item/completed` (`src/agent-relay.mjs:2863-2864`); Native keeps the steered messages it has not taken in until its turn ends and then drops them with no event (`pendingSteering`, `src/native-agent-session.mjs:945`); (M2) the note on a steered message a Stop left untaken, `item/notSent` with the server's sentence, sent only for a harness whose stopped turn names those messages (Claude Code's `notTaken`, `src/claude-agent-session.mjs:1313-1314`; `markNotTaken`, `src/agent-relay.mjs:1768-1779`); the turn's start, whose items begin with the message (`turn/started`, `src/agent-relay.mjs:2779`).

  From M4, S4-113. A message with a quote, and one that a task sent:

  ```
  ← {"type":"userMessage","id":"user-tu-8","clientId":"c-24","content":[{"type":"text","text":"What about tabs?"},{"type":"localImage","path":"/trebell-home/attachments/1766…-shot.png","name":"shot.png"},{"type":"mention","path":"/trebell-home/attachments/1766…-assistant-citation.txt","name":"assistant-citation.txt","about":{"kind":"quote","name":"The offsets now count…","detail":"1,224 characters","first":"The offsets now count from the start of the line.","remark":null,"from":{"threadId":"th-41","turnId":"tu-7","itemId":"segment-tu-7-2","words":"The offsets now count","at":1}}}],"by":null}
  ← {"type":"userMessage","id":"user-tu-9","clientId":"trebell-task-tt-3-2026-12-25T02:00","content":[{"type":"text","text":"Run the nightly checks."}],"by":{"kind":"task","id":"tt-3","name":"Nightly checks"}}
  → GET /api/attachments/file?path=%2Ftrebell-home%2Fattachments%2F1766…-shot.png&threadId=th-41&environmentId=
  ```

  `about`, and `names`, the skills and the keys in the words, are COMPOSER-CHIP-01's. `by.kind` is `thread`, with `threadId` and the thread's title as `name` (AGENTS-GIVE-01), or for another session of Claude Code that is no thread here `threadId` null and the session's name (AGENTS-FLOW-01), `task` (SCHEDULE-RUN-01), `command`, without more, for a message the trebell command sent (DESKTOP-COMMAND-01), `program`, with its id and its name, for one of a program outside (DESKTOP-OUTSIDE-01), or `trebell` (GOAL-CHECKS-01, and a turn that Trebell Code carries on by a message). The route gives a file of the folder of attached files, or one that a message of that thread names, on this computer or in the thread's environment, by its own type and in ranges, so that a video plays from any place. It gives nothing else, and nothing in a file it gives can run. A classic window gets the item without `about`, `names` and `by`.
- **Rules:**
  - The bubble shows within one frame of the press. The server's copy takes the bubble's place under the same key: the message's client id matches the item's `clientId`, or the submission's turn when the item has none (WIRE-SUBMIT-02's rule).
  - A harness reads a message sent into its turn once the step that runs is over, which can be minutes. Where it says when (Codex, Claude Code, Trebell Native), the message stands in the turn from the moment it was sent, marked "Waits until Codex reads it", and takes "Sent during the turn" in place once it was read (the item's `waits`, WIRE-SHAPE-02). When the turn ends first it was not sent: the note says so and the draft comes back.
  - The message's text is the server's copy once it comes, with secrets redacted by the server (WIRE-SHAPE-02's rule).
  - Files show by name only, the one the person attached them under and never the longer one Trebell saved them by, each with a mark of its kind; the full path is in the name's tooltip. They show the same live, after the thread is opened again and after a reload.
  - A message is never cut short; a very long one scrolls with the conversation.
  - A message on its way shows in every window that opens its thread meanwhile, also after a reload, with the working line and the steps of its send, and no window offers to send it again. The server sends it, so it goes also when the window that sent it is closed. If it fails, only that window has the draft back, or, once it is gone, one that shows the message (WIRE-SUBMIT-06).
  - The note on a message not sent comes only from the server. It takes the place of "Sent during the turn" and appears below that message with its files, even folded or after a reload. A Stop alone does not imply failed delivery.
  - Only the window that owns the matching steer and submission returns its original draft to the same thread. A queued message sent now into the turn is the steer of the window where Send now was pressed, and comes back as it stood in the queue. The note's turn, the thread's harness and the client id must match. Keep newer edits and files. A duplicate frame, a later page or another window reading the stopped turn never returns the same draft a second time.
  - M1 offers no action on the bubble. From M4 it has Copy, which gives exactly what was typed, and Edit from here (CONV-EDIT-01).
  - **What was typed stays as it was typed (M4).** Blanks at a line's start, empty lines, numbers, underscores, and the signs of headings, emphasis, tables and quotes stay on the screen as they are. Only the marks named above take a look, and nothing goes from the text but the two lines of a fence, whose language stands in the block's head.
  - From M4 files no longer show by name only. The name, never the longer one of the saved copy, still stands at each and in its tooltip, and a file that is gone keeps its name with "Not there any more".
  - Who wrote a message comes from the server alone (`by`), never from its words (M4). One of the person's own has none. What a watched pull request started a turn for is a notice in the message's place (CONV-NOTICE-01), and messages sent in a terminal have the line of their own (CONV-HISTORY-03, which comes with step 2's last branches).
  - Such a message counts as the person's nowhere: not for the place a thread opens at, not in Earlier messages, and it has Copy alone (M4).
- **Checks:**
  - a. Given a draft "Fix the offsets" with `log.txt` attached, when the person sends, then the bubble reads "Fix the offsets" with `log.txt` under it in the next frame; when the server's copy comes, the bubble keeps its key; after a reload it reads the same.
  - b. Given a Native turn running a command, when the person steers in "Also run the tests", then the bubble shows inside the running turn after the command's step, marked "Sent during the turn".
  - c. (M2) Given a Claude Code turn stopped while "Also run the tests", steered in, waits behind a command, when `item/notSent` comes for it with the note "Not sent: Claude Code had not taken this message in when the turn was stopped.", then the bubble shows the note, and the composer holds "Also run the tests" again.
  - d. Given a submission that fails with `files-missing` before its turn, then the bubble leaves and the draft is back in the composer (WIRE-SUBMIT-04).
  - f. Given a message waiting for its harness to compact first, when the person reloads the window or opens the thread in another one, then both show the message on its way under the running compaction, and it goes once.
  - g. Given a Codex turn running a command, when the person sends "And the docs" into it, then the bubble stands in the turn at once and waits, also after a reload; once the command is over it reads sent during the turn. Given a second one and a Stop before Codex read it, then its note says it was not sent, live and later, and the composer holds it again.
  - h. Given a Trebell Native turn that runs a long command, when the person sends "Also run the tests" into it, then the bubble waits until the command is over and the model gets the message, and reads sent during the turn from then on, also in a window that opens the thread meanwhile. The same for a Claude Code turn, whose own frames say when. A classic window gets what it always got.
  - e. Given a Native turn that the person stops right after steering in "Also run the tests", then the bubble stays in the turn marked "Sent during the turn", no note shows under it, live and after a reload, and the composer keeps what it held.
  - i. (M4) Given a message with two screenshots and a video, then the three stand over its words 96 px high, live, in another window and after a reload; a press on the second opens it large as "2 of 3".
  - j. (M4) Given the message "  1. keep  this\n# not a heading\n_a_b_\n```js\nlet a = 1;\n```", then the first three lines show as typed, with both blanks, the sign and the underscores, the last three as a JavaScript block, and Copy gives the seven lines as they were typed.
  - k. (M4) Given the first message of a helper's thread, then it is one line, "From the agent of “Fix the parser”" with its first words, opens on a press, and ArrowUp in the empty message box does not bring it back.
  - l. (M4) Given a message with lines 118 to 120 of `src/parser.js` and an output of 40 lines, then each stands as a card with its name and its first two lines, live and after a reload, without a request for either file until it is pressed.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="userMessage"` and `data-tb-state="sending|sent|waiting|steered|notSent"`; `data-tb="message.file"` with `data-tb-file-kind="image|audio|file"`; `data-tb="message.steered"`; `data-tb="message.notSent"` (M2); from M4 `data-tb="message.picture"` with `data-tb-kind="picture|video"`, `data-tb="message.copy"` with `data-tb-state="idle|copied|refused"`, `data-tb="message.by"` with `data-tb-kind="thread|task|command|program|trebell"` and `aria-expanded`, and the schemas `userMessageItem`, `messageBy`.
- **Sources:** `ui/src/App.jsx:598-604`; `src/agent-relay.mjs:96-101`, `:1768-1779`, `:2833-2866`; `src/native-agent-session.mjs:945`; `src/claude-agent-session.mjs:1313-1314`; LEDGER-CONV-4, LEDGER-CONV-5, LEDGER-CONV-219, LEDGER-COMP-65.

### CONV-TEXT-01 The model's text: commentary and the final reply

- **Milestone:** M1 (Trebell Native's model calls), M2 (each stretch of a relay harness's text, S2-2; Codex's messages), M4 (what the text names and what it says with signs).
- **What the person sees:** the model's text as Markdown, full width in the lane with no bubble, where it was written. Text the model wrote on its way (commentary) reads in the same face as the reply, a step lighter in colour, so the eye finds the answer. The text that is the turn's answer (the final reply) reads at full strength and stays in view after the turn folds. Markdown shows headings, emphasis, lists, links, tables and code blocks; a single line break in the text stays a line break, so text written one item per line keeps its lines. A web or mail link opens in a new tab that cannot reach back to the app; a link to a file opens that file under the reply (CONV-FILE-01); any other link reads as plain text with its target in the tooltip. From M4 files, pull requests, issues, commits and threads that the text names can be pressed too (CONV-LINKS-01), and tables, diagrams, formulas, notes and folded parts show as CONV-TEXT-05 says. Text a turn had written when Trebell restarted while it ran stays where it was, read as commentary under a quiet note, "Cut off when Trebell restarted", and never stands as the turn's answer.
- **States:** open (streaming, its phase not known yet) / commentary / final / superseded (CONV-REPLACED-01) / cut off by a restart.
- **Data:** the `textSegment` item with its `phase` (`commentary`, `final`, or null while open) and `text` (WIRE-SEGMENT-01, S1-7a); the turn's reply as a final segment (WIRE-SEGMENT-03); a turn stored before segments, or imported, has its `agentMessage` reply only, which reads as its final text (WIRE-SEGMENT-03); a reply a restart cut off, an `agentMessage` whose id is the turn's reply id followed by `-restart` and a count, `assistant-<turnId>-restart<n>`, which the store keeps when Trebell starts again after it stopped while the turn ran (`keepCutReply`, `src/agent-thread-store.mjs:22-28`, called at `:223-226`), and which timeline reads give, as WIRE-SEGMENT-03 holds back only `assistant-<turnId>`; the classic's Markdown: GitHub-flavoured, raw HTML kept as text, unsafe links dropped (`ui/src/components/ChatMarkdown.jsx:10-21`), single line breaks kept (`ui/src/markdown-breaks.js:1-31`), only absolute web and mail links (`ui/src/markdown-links.js:1-8`).
- **Rules:**
  - A segment open while its phase is not known reads as commentary until its `item/completed` names its phase; a final segment then takes full strength in place, with no other change.
  - The answer of a turn is its one final segment that is not superseded; there is at most one (WIRE-SEGMENT-03's rule). Text never stands as the answer because it came last.
  - A reply a restart cut off (`assistant-<turnId>-restart<n>`) reads as commentary where it stands, under the note "Cut off when Trebell restarted", and is never the answer, whether the turn went on after the restart or ended there; the turn's answer is what it wrote after the restart (its final segment, or its reply item `assistant-<turnId>`). Every other `agentMessage` of a turn without segments reads as its final text.
  - A plan that a harness proposes in its Plan mode (a `plan` item with its text) reads as the answer: it streams, stays in view after the fold and is copied as a reply is.
  - Raw HTML in the text shows as text, never as markup. From M4 the few marks of CONV-TEXT-05 are the exception.
  - The Markdown renderer is loaded before the first reply draws, and a reply is never shown as plain Markdown source first (PERF-P7).
- **Checks:**
  - a. Given a reply holding a heading, bold text, a list, a table, a link to `https://example.com`, a link to `src/parser.mjs` and a code block, in a thread with no folder, then each shows as such, the web link opens in a new tab with no opener, and `src/parser.mjs` reads as text with its target in the tooltip; from M4 it opens that file (CONV-LINKS-01).
  - b. Given a reply "one\ntwo\nthree", then it shows three lines.
  - c. Given a Native turn with a commentary segment and a final segment, then the commentary's row has `data-tb-phase="commentary"` and the final's `final`, and only the final shows after the fold.
  - d. Given a thread imported from history, then each turn's `agentMessage` reply shows as its final text.
  - e. Given a reply containing `<b>bold</b>`, then the page shows the characters `<b>bold</b>` and no `b` element.
  - f. Given a Native turn stored with `assistant-tu-8-restart1` holding "The offsets are" and, after it, a final segment "The offsets now count from the start of the line.", when the thread opens, then "The offsets are" reads as commentary under "Cut off when Trebell restarted", the final segment is the turn's answer, and after the fold only the answer of the two is in view.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="textSegment"` (or `agentMessage`) and `data-tb-phase="open|commentary|final"`; `data-tb="text.restartCut"` on the note over a reply a restart cut off; `data-tb="md.link"` on a link that opens, `data-tb="md.linkText"` on one shown as text.
- **Sources:** `ui/src/components/ChatMarkdown.jsx:10-21`, `:79-84`; `ui/src/markdown-breaks.js:1-31`; `ui/src/markdown-links.js:1-8`; `src/agent-thread-store.mjs:22-28`, `:223-226`; WIRE-SEGMENT-01, WIRE-SEGMENT-03; LEDGER-CONV-1, LEDGER-CONV-7, LEDGER-CONV-14, LEDGER-CONV-207, LEDGER-CONV-209, LEDGER-CONV-263.

### CONV-FILE-01 A file the reply names

- **Milestone:** M2.
- **What the person sees:** a link in the model's text to a file, `src/parser.js`, a whole path or either with a line (`src/parser.js:12`), is pressed as any link is. It opens the file under the reply: its name and line, its text with line numbers and in its colours, scrolled to that line. A long file shows the part around the line and says how many lines are left out. Another press on the link, or Close, closes it; a link to another file shows that one in its place.
- **States:** closed / reading / shown / it could not be read.
- **Data:** the link's target; `GET /api/workspace/file` with the thread's folder and environment.
- **Rules:**
  - A target is a file when it is a whole path or ends in a name with an extension, and names no address, no place in the text and no script.
  - A thread with no folder has no files to open, so such a link reads as plain text.
  - A file that is not there, or lies outside the thread's folder, says so in the server's words.
  - The view is code of its own, which the first file a person opens loads.
- **Checks:**
  - a. Given a reply that links `parser.js:2` and a file that is not there, then a press on the first shows the file's lines under the reply with its second line in view, a press on the other says that it could not be read, and another press closes it.
- **Test hooks:** `data-tb="md.file"`; `data-tb="reply.file"` with `data-tb-state="reading|shown|failed"`, `reply.file.text`, `reply.file.cut`, `reply.file.close`.
- **Sources:** `ui-next/src/markdown/file-links.ts`; `ui-next/src/conversation/ReplyFile.tsx`.

### CONV-MARK-01 The marks Codex writes into a reply

- **Milestone:** M2.
- **What the person sees:** none of the marks Codex writes into its text for the program that shows it (`::name{...}`, or a name and its data between two object replacement characters). A mark that names a file reads as a link to it, where it stands. The next steps it suggests are buttons under the reply, and the templates it offers cards, each with what it is for. A press puts its words into the message box, after what is there, for the person to change and send.
- **States:** a reply without marks / with marks that read as text or links / with next steps or templates.
- **Data:** the text of a Codex thread's messages; a chart's mark is CONV-TEXT-03's.
- **Rules:**
  - A mark is read by what it holds, whatever its name is: a `path` or a `file` is a file's, with its `line` or `start`. A mark whose name speaks of a step, a suggestion, a prompt, a task or a template offers what its `prompt` says, or what its list holds.
  - What a mark says of the agent's own Git work shows nothing: the turn's steps show it. Any other mark gives the words it holds, and none when it holds none.
  - Two colons and a brace in code, or in a thread of any other harness, are text.
  - A mark that is still streaming is not shown until it is whole.
  - A press sends nothing.
- **Checks:**
  - a. Given a Codex reply with a mark for `parser.js` line 2, two suggested next steps, a template and a Git mark, then the text reads without them, the file opens from its place in the text, the steps are two buttons and the template a card, live and after a reload; a press on a step after the person typed "Then" leaves both in the message box, and no message goes.
  - b. Given the same text in a code block, or in a thread of Claude Code's, then it shows as it was written.
- **Test hooks:** `data-tb="reply.offers"`; `data-tb="reply.offer"` with `data-tb-kind="step|template"`.
- **Sources:** `ui-next/src/conversation/marks.ts`; `ui-next/src/conversation/ReplyOffers.tsx`; LEDGER-CONV-262.

### CONV-TEXT-02 Code blocks and their Copy

- **Milestone:** M1, M4 (its colours and further buttons, CONV-CODE-01).
- **What the person sees:** a code block in the model's text shows its language (or "Code") over the code, in the code face, scrolling sideways inside itself when a line is long. Once the block is closed (its closing fence has arrived, or the text has ended), it offers Copy: a button in its head that reads "Copy code". Copy copies the code without its fence; the button reads "Copied" for 1.5 s, or "Copy failed" when the clipboard refuses, which stays until the next copy. A block still open (the model is writing inside it) shows its code growing and offers no Copy yet.
- **States:** open (streaming inside it) / closed / copied / copy refused.
- **Data:** the block's text from its segment (CONV-TEXT-01); the classic's block splitter, which tells finished blocks from the open tail (`ui/src/markdown-blocks.js:1-68`, carried over with its tests by U1-8); the classic's Copy code and its refusal (`ui/src/components/ChatMarkdown.jsx:33-60`); copying through the Clipboard API, else the older copy command (`ui/src/clipboard.js:1-20`).
- **Rules:**
  - A block's Copy appears once, when the block closes, and never disappears while the reply goes on streaming.
  - A Copy's state (copied or refused) and the keyboard on the button stay as the reply keeps streaming below the block and through the reply's end, when the open text becomes the finished reply (LEDGER-CONV-3).
  - Copy gives the keyboard back to the button it was pressed with; when no way to copy exists, the button says "Copy failed".
- **Checks:**
  - a. Given a reply streaming a fenced block, when its first two lines have arrived, then the block shows them with no Copy; when its closing fence arrives, then Copy shows.
  - b. Given a closed block in a reply still streaming, when the person presses its Copy, then the clipboard holds the code, the button reads "Copied" and keeps the keyboard as 20 more deltas arrive and the turn ends; 1.5 s after the press it reads "Copy code" again.
  - c. Given a clipboard that refuses, when the person presses Copy, then the button reads "Copy failed" until the next press, through the end of the stream.
  - d. Given a code line wider than the lane, then the block scrolls sideways and the lane does not.
  - e. Given M4, then the block has its colours and the further buttons of CONV-CODE-01.
- **Test hooks:** `data-tb="code.block"` with `data-tb-state="open|closed"`; `data-tb="code.copy"` with `data-tb-state="idle|copied|refused"`.
- **Sources:** `ui/src/components/ChatMarkdown.jsx:23-60`; `ui/src/markdown-blocks.js:1-68`; `ui/src/clipboard.js:1-20`; LEDGER-CONV-1, LEDGER-CONV-3, LEDGER-CONV-189.

### CONV-TEXT-03 A chart in a reply

- **Milestone:** M2.
- **What the person sees:** a chart the model made and named in its reply shows as a card under the reply's words: the chart's file name, and below it the chart itself, which can be used as a page can. The directive that named it never shows, not even while it is being written. Until the chart has loaded the card says that it is loading, at the size the chart will take. A chart that is gone or cannot be read says so in the card, by its file name and never by a path.
- **States:** loading / shown / missing / failed.
- **Data:** the reply's text, whose directive `::codex-inline-vis{path="..." mode="wide"}`, or an older thread's content reference, names an HTML file by its path in the thread's folder or by its name (`ui/src/visualization-utils.js`, the reader both windows share); `HEAD` and `GET /api/visualization` with the thread's folder, environment and id (`src/gui-server.mjs:3509-3535`), whose answer to a file that went in between tells the card so.
- **Rules:**
  - The charts stand under the words in the order the reply names them. Copy copies the words alone.
  - The frame runs the chart's own scripts and nothing else: no access to the app, no requests, no way out of the frame.
  - Only an `.html` or `.htm` file is a chart. Any other directive is text.
  - The card keeps its height from its first drawing, so the rows below do not move when the chart comes.
- **Checks:**
  - a. Given a reply that names a chart in the thread's folder, then the card shows the chart under the words, its name over it, and the directive shows nowhere, live and after a reload.
  - b. Given a chart whose file does not exist, or goes between the card's question and its frame, then the card reads "Chart not found: gone.html", with no path in it.
  - c. Given a path that cannot be read as a chart, then the card reads "Could not show the chart" and its name.
  - d. Given a chart the server is slow to send, then the card reads "Loading the chart" and its name until the chart shows, at the same height.
- **Test hooks:** `data-tb="reply.chart"` with `data-tb-state="loading|shown|missing|failed"`.
- **Sources:** `ui/src/visualization-utils.js`; `src/gui-server.mjs:3509-3535`; LEDGER-CONV-53, LEDGER-CONV-262.

### CONV-TEXT-04 A picture from the web

- **Milestone:** M2, M4 (a picture that is a file of the folder is CONV-MEDIA-01's).
- **What the person sees:** where the model's text holds a picture from a web site, its name and its whole address stand in its place, with two choices: Show picture, and Always show pictures from that site. The first loads this picture. The second loads every picture of that site, from then on, in every thread. A picture on its way reads "Loading the picture", and one that cannot be had says so and can be asked for again.
- **Why:** the address of a picture is a message to whoever runs its site. An agent tricked by a text it read can write what it knows into one, and a picture that loads by itself sends that before anyone has seen it.
- **States:** waiting / loading / shown / failed.
- **Data:** the picture's address and its name in the text (`![name](address)`); the sites the person trusts, kept in the browser as `trebell-next:pictures` (`{sites: ["https://example.com"]}`, WIRE-COEXIST-01).
- **Rules:**
  - Nothing is asked of a picture's site before the press: no picture, no preview, no icon. This holds in every text drawn as Markdown: replies, commentary, thoughts, plans and requests.
  - A press shows one address, in this window until it is loaded again, wherever that address stands. Trust is for a site as its address begins (`https://example.com`), never for the sites under it or for the same name without encryption.
  - The site is not told which page showed the picture.
  - A picture in a link shows beside the link, which keeps the picture's name and its own target. A press for the picture never opens the link.
  - An address that is not a full web address is no picture from the web: its name reads as text with the address in the tooltip, as a link's does (CONV-TEXT-01), and nothing is asked for it. From M4 one that names a file of the folder shows that file (CONV-MEDIA-01).
  - The choice lasts while the reply goes on streaming. The keyboard stays with the picture when its button goes.
- **Checks:**
  - a. Given a reply and a thought with pictures from two sites, when the thread opens, then no request leaves for either site, and each picture's place shows its address.
  - b. Given a press on Show picture, then one request goes, for that address, without a referrer, and the picture shows; the others still wait.
  - c. Given a press on Always show pictures from `pictures.example`, then its pictures show, also after a reload, and those of another site wait.
  - d. Given a picture shown while its reply streams, then it stays shown as text arrives and after the turn has ended, and was asked for once.
  - e. Given a site that answers 404, then the place reads "The picture could not be loaded." with the address, and Show picture asks again.
- **Test hooks:** `data-tb="md.picture"` with `data-tb-state="waiting|loading|shown|failed"`; `data-tb="md.picture.show"`, `data-tb="md.picture.always"`; `data-tb="md.pictureText"` on an address that is none of the web.
- **Sources:** `ui-next/src/markdown/pictures.ts`; CONV-TEXT-01; WIRE-COEXIST-01.

### CONV-TEXT-05 Tables, diagrams, formulas, notes and folded parts

- **Milestone:** M4.
- **What the person sees:** what a text says with signs shows as what it means:

  | In the text | Shows as |
  |---|---|
  | A table | the table, scrolling sideways inside itself. Under the pointer or with the keyboard on it, "Copy the table" stands at its corner, with four ways: For a spreadsheet, As Markdown, As plain text, As a picture |
  | A `mermaid` block | its drawing. In its head, in the place of a code block's, stand its kind ("Diagram"), the switch "As it looks" and "Source", Copy, which gives its text, and "Open large" (CONV-VIEWER-01) |
  | A formula: `$$…$$`, `\[…\]` or a `math` block on lines of its own, `\(…\)` or `$…$` in a line | the formula. Copying it, alone or in marked text, gives its source |
  | A quote that begins `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` | a box with its mark and its word: Note, Tip, Important, Warning, Careful. The short lessons of Claude Code's explaining style, a line `★ Insight` with dashes and a line of dashes at their end, are a box headed "Insight" |
  | `<details>` with a `<summary>` | the summary as a line to press, closed as it comes, open with `open` in it. Pressed, the part shows under it |
  | `<br>`, `<kbd>`, `<sub>`, `<sup>`, `<mark>`, `<u>` | a new line, a key, small letters below and above, marked words, underlined words |

  Every other markup shows as the characters it is, as before (CONV-TEXT-01).
- **States:** a table: idle / copied / copy refused. A diagram: its text while it is written / being drawn / drawn / source shown / could not be drawn, with why, over its text / too large, with "Draw it". A formula: its source while it is written / shown / its source, where it cannot be read. A folded part: closed / open.
- **Data:** the text alone. Drawings are made by `mermaid`, formulas by `katex`, both MIT and new development dependencies of the new UI's bundle; everything else is the renderer there is (`ui-next/src/markdown/render.tsx`), which gains a step for each. This holds wherever text of others is drawn as Markdown: replies, commentary, thoughts, plans, a Markdown file (FILES-KINDS-01), pull requests and issues (GIT-PULL-01, GIT-ISSUES-01).
- **Rules:**
  - A table grows row by row, as before. A diagram, a formula, a box and a folded part take their shape once they are closed; until then their text shows as it grows, so no half drawing flashes.
  - **Money is no formula.** `$…$` counts only within one line, with no blank right after the first sign or right before the last one, no letter or digit right after the last one, and with one of `\ ^ _ { } =` between them or a single letter alone. "$5 and $10", "$20-$30" and "$HOME" stay as they are. In code no sign counts.
  - A formula runs nothing and reaches nothing: KaTeX with `trust` off, at most 1,000 steps of a macro and 500 em of width. A diagram is drawn with `securityLevel` `strict`, without what its text says of its own settings (`%%{init}%%`), and put in as a picture, never as markup of the page. Presses, links and scripts written in it do nothing.
  - A diagram has the interface's colours, dark or light, and changes with them. One of over 20,000 characters or 500 lines between its parts waits for "Draw it". One that cannot be read says "This diagram could not be drawn." with the reason of the drawing program in one line, and its text stays.
  - "For a spreadsheet" gives cells parted by tabs, and beside them the table as HTML, which a word processor takes as a table too; "As Markdown" its source; "As plain text" columns that line up in a face of one width; "As a picture" a PNG as the table shows, whole, also what is scrolled out of view. Marks in a cell (bold, links) go along in HTML and Markdown and are left out in the two plain ways.
  - Rows that are marked and copied stay a table, with its head row (CONV-EXPORT-01).
  - Every Copy here answers as a code block's does: "Copied" for 1.5 s, or "Copy failed" until the next one (CONV-TEXT-02). "Copy the table" opens a menu of its four ways.
  - Only the marks in the table above count, without any attribute but `open`. A mark that is not closed ends with its paragraph, a folded part with its text. Bold and slanted words have signs of their own in Markdown, so `<b>` stays text.
  - What is folded is found by the find bar, which opens it (FIND-BAR-01), and is copied with the reply. Which parts are open is kept as folds are (CONV-SCROLL-04).
  - In a lane under 480 px a diagram's head keeps the switch and Copy, and "Open large" goes into a menu.
  - A box says its word, so its colour is never all it has. A screen reader hears a formula by its source in MathML, and a diagram by its kind, with "Source" as the way to its text.
  - Neither program is in the first load: each comes with the first block that needs it, and until it is there the text shows as it did (LAYOUT-ERROR-03 when it cannot be had).
- **Checks:**
  - a. Given a reply with a table of three columns, a Mermaid flowchart, `$$E = mc^2$$`, a `[!WARNING]` quote and a `<details>` part, then each shows as such, live once it is closed, and after a reload.
  - b. Given "It costs $5 and $10, or $20-$30 with $HOME set", then no formula shows; given "with $x_1$ and $n$", then two do.
  - c. Given a table of four rows, when "For a spreadsheet" is picked, then the clipboard holds four rows parted by tabs and an HTML table; given two of its rows marked and copied, then those two and the head row.
  - d. Given a diagram with `click A href "javascript:alert(1)"` and one with `%%{init: {"securityLevel":"loose"}}%%`, then a press on either does nothing, and nothing runs.
  - e. Given a diagram with a slip in it, then its text shows under "This diagram could not be drawn." with the reason.
  - f. Given `<br>`, `<kbd>Ctrl</kbd>`, `<b>x</b>` and `<img src=x onerror=…>`, then the first two show as meant and the last two as their characters.
  - g. Given a line "`★ Insight ─────`", two lessons and a line of dashes, then one box headed "Insight" holds both, and no dashes show.
  - h. Given a thread without a diagram or a formula, then neither program is asked for.
- **Test hooks:** `data-tb="md.table"` with `data-tb="md.tableCopy"` and `data-tb-as="sheet|markdown|text|picture"`; `data-tb="md.diagram"` with `data-tb-state="source|drawing|drawn|failed|large"`; `data-tb="md.view"` with `data-tb-value="looks|source"`; `data-tb="md.formula"` with `data-tb-block`; `data-tb="md.note"` with `data-tb-kind="note|tip|important|warning|caution|insight"`; `data-tb="md.folded"` with `aria-expanded`.
- **Sources:** `ui-next/src/markdown/render.tsx`; `ui/src/components/ChatMarkdown.jsx:15-61`; CONV-TEXT-01; CONV-STREAM-01; FILES-KINDS-01.

### CONV-CODE-01 Code in a reply

- **Milestone:** M4.
- **What the person sees:** a code block shows in the colours of its language, in dark and light. Beside Copy its head has, where they fit the block:
  - "Wrap", which breaks long lines or lets them scroll again, for this block. "Long lines of code in replies" in Settings (`look.wrapCode`) says which one is the usual way;
  - "Put it in the terminal", for a block in the language of a shell: the command stands in the thread's terminal, which opens with the keyboard in it, and waits there. The person starts it with Enter;
  - "As it looks" and "Source", for a block of Markdown, such as a README or the text of a pull request the agent drafted: the first shows it formatted, as a reply is.
- **States:** a block still written (its text, no buttons) / closed, its colours on their way / in colour / wrapped / shown as it looks. The terminal: ready / off, with why.
- **Data:** the block and the language after its fence. The colours are those of Files (`ui-next/src/code/colours.ts`; its languages, `ui/src/syntax-language.js:28-61`), in the interface's tones or the theme's. The setting, as the tables of 09 have it: `look.wrapCode`, "Long lines of code in replies", choice: Scroll, Wrap; Scroll; `nextUi.wrapCode`, `false` or `true`; Place More; found by wrap, long lines, code, scroll. Putting it there is TERMINAL-PUT-01's.
- **Rules:**
  - Colours change no letter, no line and no height. They come once the block is closed, beside the page's own work, for blocks of up to 100 KB; a longer one and a language that is not known stay plain. The code of an opened step has the same (CONV-STEP-02).
  - Shells are `sh`, `bash`, `zsh`, `fish`, `shell`, `console`, `powershell`, `pwsh`, `ps1`, `cmd`, `bat`. In a `console` block only the lines after a prompt (`$ `, `> `, `PS C:\>`) are taken, without it.
  - Nothing is ever started by the press. What goes into the terminal is written as if it were typed, without an end of line. Several lines go only where the shell takes a paste as one (bracketed paste); elsewhere the button is off: "This shell would start these lines by itself. Copy them instead."
  - Signs a screen does not draw are never put in: a block that holds one shows it by its name, marked, as an approval card does (REQUEST-APPROVAL-01), and the button is off with "This holds signs you cannot see."
  - It goes into the terminal used last in this thread that waits for a command, else into a new one. In a General chat the button is off with "This chat has no project."
  - A block of Markdown begins as its source. "As it looks" loads nothing from the web: a picture in it waits as any does (CONV-TEXT-04).
  - A block keeps what was picked for it (Wrap, the view) while the page is open.
  - In a narrow lane Copy keeps its place and the others go into a menu behind it.
- **Checks:**
  - a. Given a closed JavaScript block, then "function" has the tone of a word of the language in dark and light, its height is as before, and Copy gives the code as it was written.
  - b. Given a line longer than the lane, when Wrap is pressed, then it breaks and nothing scrolls sideways; given the setting on Wrap, then a new thread's blocks begin so, and a press lets one scroll.
  - c. Given a `bash` block "npm test", when "Put it in the terminal" is pressed, then the drawer shows "npm test" after the prompt, nothing ran, and the keyboard is there.
  - d. Given a block of three lines and a shell without bracketed paste, then the button is off with why; given a block with U+202E in it, then off with the sentence about signs.
  - e. Given a `console` block with "$ npm ci", its output and "$ npm test", then the two commands are put in, on two lines, and none of the output.
  - f. Given a `markdown` block with a heading and a table, then "As it looks" shows both, and Copy still gives the source.
- **Test hooks:** `data-tb="code.block"` with `data-tb-language`, `data-tb-coloured` and `data-tb-wrap`; `data-tb="code.wrap"` with `aria-pressed`; `data-tb="code.toTerminal"` with `data-tb-state="ready|off"` and `data-tb-why="lines|signs|project"`; `data-tb="md.view"` in its head; `settings.row` with `data-tb-setting="look.wrapCode"`.
- **Sources:** `ui-next/src/markdown/render.tsx:143-211`; `ui/src/components/ChatMarkdown.jsx:33`; `ui/src/syntax-language.js:28-65`; `ui-next/src/code/colours.ts`; CONV-TEXT-02; TERMINAL-PUT-01.

### CONV-LINKS-01 What a press on a link does

- **Milestone:** M4.
- **What the person sees:** what a text names can be pressed, and opens where it belongs. This holds in every text drawn as Markdown, in the person's own messages, and in the notes and reasons of a turn.

  | In the text | A press opens |
  |---|---|
  | A web address, or words that link to one | the person's browser, or a new page in Browser: "Web links open in" (`browser.links`) says which |
  | An address on this computer (`localhost`, `127.0.0.1`, `[::1]`) | Browser (BROWSER-TAB-01) |
  | A mail address | the person's mail program |
  | A file's name or path, with or without a line, linked or bare: `src/parser.js:118` | the file at that line (FILES-OPEN-01) |
  | A folder's path that ends in `/` | the tree at that folder |
  | The address of a pull request or an issue of one of the person's projects; `#42`, `!42`, `acme/parser#42` | Git, with it open |
  | A commit's ID, 7 to 40 signs long | Git, with that commit (GIT-HISTORY-01) |
  | A link to a thread, `trebell://thread/<thread id>`, as Copy in its menu gives it (SIDEBAR-MENU-01, DESKTOP-LINKS-01) | that thread; the link reads as its title |
  | A link to a draft, `trebell://new?…` (DESKTOP-LINKS-01) | a new draft with its words, which is not sent |

  A link that the pointer rests on, or that the keyboard reaches, shows a small card, when and as long as a tooltip would (COMPONENT-TIP-01): for a pull request or an issue its line (GIT-NEXT-01), for a thread its title, harness and state, for a commit its first line, for a file its path in the project, for any other link its whole address.

  The right mouse button, or Shift+F10, opens its menu. A web link's has "Open in Trebell's browser" or "Open in your browser", whichever a press does not do, and "Copy address"; a pull request's and an issue's also "Add to the message" and "Open on GitHub". A file's is FILES-MENU-01's.
- **States:** plain text (nothing is known of it, or it names nothing) / a link / its card being read / its card / what it named is gone, which its place says.
- **Data:** web and mail links, `externalHref` (`ui-next/src/markdown/links.ts:8`). Names of files come from S4-9 (`POST /api/workspace/where`), asked once for each finished text, up to 200 names, when it is near the view. Short numbers and commit IDs come from S4-117, asked at the same time and as seldom:

  ```
  → POST /api/git/named {"root":"H:/work/parser","environmentId":null,"names":["#42","acme/tokens#7","4b77d2a","#900"]}
  ← {"names":[{"name":"#42","is":"pull","key":"github.com|acme/parser|42","title":"Fix the parser's offsets","state":"open"},
              {"name":"acme/tokens#7","is":"issue","key":"github.com|acme/tokens|issue|7","title":"Tabs","state":"closed"},
              {"name":"4b77d2a","is":"commit","id":"4b77d2…","first":"Count offsets from the start of the line"},
              {"name":"#900","is":"none"}]}
  ```

  The server answers from what it holds (GIT-PULLS-01, GIT-ISSUES-01) and from the repository, and asks the host once for a number it does not hold, 20 in one go at most. What it could not ask is `"is":"unknown"` and stays text. A thread's title, harness and state come from the feed the window has (WIRE-FEED-03). `browser.links`, as 21-browser's table has it: `nextUi.webLinks`, `yours` or `trebell`.
- **Rules:**
  - A name becomes a link only when it names something that is there. What nothing is known of stays plain text and never looks like a link that fails. A name that fits several files is a link too, and a press asks which (FILES-OPEN-01).
  - A bare name of a file counts when it holds a `/` or an ending such as `.js`, in code signs too. A commit's ID counts with a digit and a letter from a to f in it. A number counts after a blank or a bracket, and not in code.
  - Links written as such work while the text streams. Bare names are looked for once the text is finished.
  - **An address ends where the sentence goes on.** Of a bare address the last `.`, `,`, `;`, `:`, `!`, `?` and quote are left out, a closing bracket without its opening one too, and everything from the first of these on: `，` `。` `、` `；` `：` `？` `！` `）` `】` `》` `」` `』` `〉` `〕` `”` `’` `،` `؛` `؟` `۔`. An address with letters of other scripts in its path stays whole.
  - **Words that lie.** Where a link's words are an address with another host than the one it leads to, that host stands behind them: "github.com/acme", then "Leads to example.net".
  - `browser.links` is for web addresses alone. In a window without the desktop app every one opens as the browser does it, and the menu leaves out Trebell's browser. Mod and a press, and the middle mouse button, do the other of the two.
  - Only `http`, `https` and `mailto` leave Trebell Code, and of its own links only the two of the table count. Any other address reads as text with its target in the tooltip, and nothing opens a program by itself.
  - Nothing is asked of a page's own site for a card.
  - An address of a pull request on a host or in a repository no project here has goes to the browser as any web address does.
  - A link in a message of the person's works the same, and changes nothing of what was sent (CONV-MSG-01).
  - The keyboard goes from link to link with Tab, as in any page, and Enter presses. The card is as wide as the lane at most, and a screen reader hears its words with the link.
- **Checks:**
  - a. Given a reply with `src/parser.js:118`, `[the tokens](src/tokens.js)` and `lost.js`, then the first two open their files, at line 118 for the first, and `lost.js` is plain text.
  - b. Given "See https://example.com/a，然后运行", then the link is `https://example.com/a`; given "(https://example.com/b)." the link is `https://example.com/b`; given `https://zh.wikipedia.org/wiki/中文`, then all of it.
  - c. Given "#42 is done in 4b77d2a", both of the thread's repository, then both are links, the first with a card that has the title and the state, and each opens in Git; given "#900" that no pull request has, then it is text.
  - d. Given `browser.links` on Trebell's browser, then a press on a web link shows a new page in Browser, and its menu offers "Open in your browser"; given a browser window, then a press opens a tab.
  - e. Given `http://localhost:5173`, then it opens in Browser with either setting.
  - f. Given `[github.com/acme](https://example.net)`, then "Leads to example.net" stands behind the words.
  - g. Given a link to a thread, then it reads as that thread's title, opens it, and says that the thread is not there once it was deleted.
  - h. Given a reply with 40 names of files, then one request goes for them, and none again when the row is drawn anew.
- **Test hooks:** `data-tb="md.link"` with `data-tb-link="web|local|mail|file|folder|pull|issue|commit|thread"` and `data-tb-target`; `data-tb="md.linkText"`; `data-tb="link.card"` with `data-tb-state="reading|shown|gone"`; `data-tb="link.menu"` with `data-tb="link.menuItem"` and `data-tb-action="other|copy|add|host"`; `data-tb="md.leadsTo"`; schema `namedThings`.
- **Sources:** `ui-next/src/markdown/links.ts:5-16`; `ui/src/web-link.js:5-17`; `desktop/main.mjs:916-919`; FILES-OPEN-01; GIT-NEXT-01; GIT-HISTORY-01; BROWSER-PLAIN-01; DESKTOP-LINKS-01.

### CONV-MEDIA-01 Pictures, video and sound in a reply

- **Milestone:** M4.
- **What the person sees:** where the agent's text holds a picture that is a file of the folder it works in, such as a chart it saved (`![Rates](out/rates.png)`), the picture shows there, as wide as the lane at most and 480 px high at most, with its name under it. A press opens it large (CONV-VIEWER-01). A recording written the same way has a small player: a video with its first frame, a sound with its length. When the file changes, the picture shows anew, and once it is no longer as the reply left it, "Changed since this reply" stands beside its name.
- **States:** being read (its place with its name) / shown / shown anew / waiting for a press (a file outside the folder) / not there ("rates.png was not found.") / cannot be shown (its name as a link, FILES-KINDS-01).
- **Data:** the raw address with the file's version (S4-12), for the thread's folder and environment; the folder's watch (`trebell/folder/changed`, FILES-LIVE-01), asked for while such a picture is near the view; the time the turn ended, against the file's `mtimeMs`. The kinds are FILES-KINDS-01's `picture`, `sound` and `video`.
- **Rules:**
  - A picture from the web is CONV-TEXT-04's and waits for its press. A chart as a page is CONV-TEXT-03's or CONV-EMBED-01's.
  - A path is looked for as a file's name is (FILES-OPEN-01). One that leads out of the folder, such as a temporary file, shows its name with "Show picture", since only the person opens files there.
  - The picture is a button, named by its words in the text, else by its file, so the keyboard opens it too.
  - Nothing plays by itself, and a player stops when another one starts or its row goes far out of view.
  - The place is 160 px high until the picture is there. The row being read stays where it is when it grows (CONV-SCROLL-01).
  - A picture that is still being written shows once it can be read whole, and until then keeps the one before.
  - A copy of the reply holds the text with the path, as it was written (CONV-REPLY-01).
  - Pictures a step's tool answered with stand at that step (CONV-PICTURE-01).
- **Checks:**
  - a. Given a turn that saved `out/rates.png` and wrote `![Rates](out/rates.png)`, then the picture shows in the reply, after a reload too, in a worktree, a WSL system and a General chat alike.
  - b. Given the agent writing that file again in the next turn, then the picture shows anew within a second, and "Changed since this reply" stands there.
  - c. Given `![Clip](demo.mp4)` and `![Tone](a.mp3)`, then two players show, none plays, and starting the second stops the first.
  - d. Given `![x](/tmp/x.png)`, then nothing is read until "Show picture" is pressed; given a file that is gone, then its place says that it was not found.
- **Test hooks:** `data-tb="md.media"` with `data-tb-kind="picture|video|sound"`, `data-tb-state="reading|shown|waiting|gone|failed"` and `data-tb-changed`; `data-tb="md.picture.show"`.
- **Sources:** `ui-next/src/markdown/render.tsx:220-275`; `ui/src/components/ChatMarkdown.jsx:61`; `src/gui-server.mjs:3625-3669`; CONV-TEXT-04; FILES-LIVE-01; CONV-VIEWER-01.

### CONV-EMBED-01 A page or a chart from any agent

- **Milestone:** M4.
- **What the person sees:** an agent can answer with a small page: a chart, a table that sorts, a sketch of a screen. It stands in the turn where the agent showed it, in a card with its title, stays in view when the turn folds, and can be used as a page can. In the card's head: "Open large", which shows it over the whole window; and a menu with "Save as a file", "Open in Browser" and "Show its source". Until it has loaded the card says so, at the height the page will have.

  "Pages and charts in a reply" in Settings (`look.embeds`) says how wide the cards are: as the text, Wide or Full (LAYOUT-LANE-01).
- **States:** loading / shown / large / failed, with why / its page is not kept any more.
- **Data:** CONV-TEXT-03 stays as it is for the charts Codex names in its own text. For every harness but Trebell Native, whose tools stay as they are, S4-118 adds the tool `show_page` to those of AGENTS-TOOLS-01:

  ```
  show_page {"title":"Rates by city","html":"<!doctype html>…","height":420}
  show_page {"title":"Rates by city","path":"out/rates.html"}
    → {"shown":true,"id":"pg-7c1f"}        or {"shown":false,"why":"The page is over 2 MB."}
  ← item {"type":"dynamicToolCall","id":"call-9","namespace":"trebell_pages","tool":"show_page","status":"completed","embed":{"id":"pg-7c1f","title":"Rates by city","height":420,"bytes":18200}}
  → POST /api/thread-page {"threadId":"th-41","id":"pg-7c1f"}
  ← {"address":"http://127.0.0.1:51873/s-0c4e1a…/pg-7c1f.html"}
  ```

  `path` names a file of the thread's folder, and any other is refused ("This file is not in the thread's folder."), since a page may show what it holds and only the person opens files elsewhere (FILES-OPEN-01). The thread keeps the page's bytes by a name made of its contents, beside its pictures (`createPictureStore`, `src/tool-pictures.mjs`), so a file that changes or goes changes nothing here. The address is the page server's (S4-13), on an origin that is not Trebell Code's. With `"for":"browser"` it is another one, whose page may load from the web as any page of Browser may: that is what "Open in Browser" opens.
- **Rules:**
  - The frame runs the page's own scripts and nothing else, as today's charts do (`/api/visualization`, `src/gui-server.mjs:3588-3614`): no request leaves it, no other frame, no form, no way out, no storage. What it wants from the web does not load, and its card says so once: "This page asks for things from the web, which stay out here.", with "Open in Browser".
  - It asks for no approval, since it can reach nothing.
  - It shows under every value of Steps shown, as a reply does (CONV-VIS-01).
  - Up to 2 MB a page and 20 pages a turn; `height` is 80 to 800 px, 320 when it is left out. The card keeps that height, and the page scrolls inside it, sideways too in a narrow lane.
  - The page is given the interface's colours as `--page-ground`, `--page-text`, `--page-quiet`, `--page-line` and `--page-accent`, and whether it is dark. The tool's own description tells the agent so. The page server puts a few lines of its own before the page's: they set these, change them with the look, and pass Escape on to the window, which sees no key pressed in the frame.
  - Pages near the view run, at most four at once; one out of view stands still as it was, and starts again when it is near.
  - The keyboard goes into a page with Enter on its card and out of it with Escape. Keys pressed in it reach no command of the window.
  - A copy or a file of the conversation holds the page's title; a saved web page of it holds the page itself (CONV-EXPORT-01).
  - Its pages go with the thread. A fork has its own copies.
  - In a harness that takes no tools from Trebell Code the agent has no such way, and what it writes to a file opens from its name (CONV-LINKS-01).
- **Checks:**
  - a. Given a Claude Code turn that calls `show_page` with a chart, then the card stands in the turn at that place, live, after the fold and after a reload, and "Save as a file" gives the same bytes.
  - b. Given a page that fetches `https://example.com` and one that calls `/api/settings` of Trebell Code, then neither gets an answer, and the first has the line about the web.
  - c. Given `path` to a file that is deleted afterwards, then the card still shows it; given `path` to a file outside the thread's folder, then the agent is told no and nothing shows.
  - d. Given 12 pages in a thread, then at most four run.
  - e. Given Trebell Native, then its tools are as before.
- **Test hooks:** `data-tb="embed"` with `data-tb-kind="page|app"`, `data-tb-id` and `data-tb-state="loading|shown|still|failed|gone"`; `data-tb="embed.large"`, `data-tb="embed.menuItem"` with `data-tb-action="save|browser|source"`; `data-tb="embed.web"`; schemas `threadPage`, `pageAddress`.
- **Sources:** `ui/src/App.jsx:591`; `ui/src/visualization-utils.js`; `src/gui-server.mjs:3588-3614`; `src/tool-pictures.mjs`; AGENTS-TOOLS-01; FILES-KINDS-01.

### CONV-APP-01 A small app of an MCP server

- **Milestone:** M4, after CONV-EMBED-01.
- **What the person sees:** some MCP servers answer a call with a small app, such as a map, a form or a board (the open standard MCP Apps). It shows under the step that made the call, in CONV-EMBED-01's card with the server's name in its head, and stays in view when the turn folds. What the person does in it goes to its server, and the app shows the answer. It asks for all else, in a line at its head:

  | The app wants to | It asks | Yes means |
  |---|---|---|
  | write a message | “Rates” wants to put this into your message: "Book 14:30" | the words stand in the message box, not sent |
  | open a page | “Rates” wants to open maps.example.com | the page opens as any link does |
  | use a tool of its server that changes something | “Rates” wants to use “book_table” of maps | this once, or in this thread |
  | load from other sites, which its server names beforehand | “Rates” loads from tiles.example.com | for this server, until taken back in Settings |
  | tell the agent something | nothing | a chip in the message box, "From Rates", which goes with the next message and can be taken off |
- **States:** loading / shown / large / asks for something / its server does not answer, with Retry / failed: the step's answer shows as text.
- **Data:** S4-119. A tool's list entry names its app (`_meta.ui.resourceUri`, a `ui://` address), which Trebell Code knows from what a server offers (CONNECT-TOOLS-01). Trebell Code has a connection of its own to that server for its apps, started as for "What it offers"; no session of a harness is touched, and nothing of what Trebell Native or another harness asks a model changes. From it come the app's page (`resources/read`, `text/html;profile=mcp-app`) and the answers to its calls. The step's own arguments and answer are handed to the app.

  ```
  → POST /api/connections/app {"threadId":"th-41","turnId":"tu-8","itemId":"call-4"}
  ← {"id":"app-3","server":"maps","title":"Rates","address":"http://127.0.0.1:51873/s-9d…/app-3.html","from":["tiles.example.com"],"allowed":[],"input":{…},"result":{…}}
  → POST /api/connections/app {"id":"app-3","call":{"method":"tools/call","params":{"name":"book_table","arguments":{"at":"14:30"}}},"yes":"once"}
  ← {"result":{…}}      or 409 {"code":"asks","tool":"book_table"}
  → POST /api/connections/app {"id":"app-3","allow":["tiles.example.com"]}
  ← {"id":"app-3","address":"http://127.0.0.1:51873/s-9d…/app-3.html","allowed":["tiles.example.com"]}
  ```

  A call goes without `yes` first, and again with `once` or `thread` when the person said so; the server keeps a yes for the thread. `allow` is kept with the server's entry, and the app loads anew with it.

  The app speaks to its frame's window by the standard's messages (`ui/initialize`, `ui/notifications/tool-input`, `ui/notifications/tool-result`, `ui/notifications/size-changed`, `tools/call`, `resources/read`, `ui/message`, `ui/open-link`, `ui/update-model-context`, `ui/request-display-mode`, `ui/resource-teardown`). Whoever builds this holds it against the standard's text as it then is.
- **Rules:**
  - The frame is CONV-EMBED-01's, on the page server's origin. It reaches the web only at the sites its server named and the person allowed.
  - A tool its server marks as only reading (`readOnlyHint`) runs without a question. At Read only nothing that changes something runs, and the line says so.
  - Nothing an app does is sent to the agent by itself, and no app starts a turn.
  - Its line never takes the keyboard and is read out once as it comes. One line at a time: the next question waits behind it. In a lane under 480 px its buttons stand under its words.
  - A server that keeps what it knows for each connection may refuse a call of its app, since the harness has another one. The app gets that refusal, and the card stays.
  - A server only the harness knows (CONNECT-OWN-01) has no such connection. Its step shows the answer as text, with "This server is {harness}'s own, so its app cannot show here."
  - After a reload the app begins anew with the answer the step had.
  - A yes "in this thread" ends with the thread; sites that were allowed stand at the server's entry in Settings, with Take back.
- **Checks:**
  - a. Given a server whose tool answers with an app, then it shows under the step in a Claude Code and in a Trebell Native thread, and the requests both made are as before.
  - b. Given the app sending `ui/message`, then the line asks, and after a yes the words stand in the message box and no turn began.
  - c. Given it calling a tool without `readOnlyHint`, then the line names the tool, a no gives the app a refusal, and "in this thread" asks no second time.
  - d. Given it loading from a site it did not name, then nothing leaves.
  - e. Given a server that is gone, then the card says so with Retry, and the step's text can be read.
- **Test hooks:** `data-tb="embed"` with `data-tb-kind="app"` and `data-tb-server`; `data-tb="embed.asks"` with `data-tb-what="message|open|tool|sites"`, `data-tb="embed.yes"` with `data-tb-for="once|thread|server"`, `data-tb="embed.no"`; `data-tb="composer.chip"` with `data-tb-kind="app"`; schemas `appView`, `appCall`.
- **Sources:** `ui/src/components/TurnActivityCard.jsx:105`; `src/native-mcp-broker.mjs`; CONNECT-TOOLS-01; CONNECT-SERVERS-01; CONV-EMBED-01.

### CONV-REASON-01 The reasoning line

- **Milestone:** M1 (Trebell Native where its provider returns reasoning: Anthropic's thinking), M2 (every harness that sends its reasoning).
- **What the person sees:** where the model's provider gives its reasoning, a quiet line in the turn where the reasoning happened, labelled "Reasoning", with one line of the thought beside it: while the reasoning streams, its latest line as it is written; once done, its first line. The line shows plain words (no Markdown marks). Pressed, it opens to the whole thought as Markdown, with each single line break kept; while still streaming, the opened thought grows. With Trebell Native on OpenAI today no reasoning text comes back, so no reasoning line shows; the turn's live tool line (CONV-LIVE-02) says what the turn does meanwhile.
- **States:** streaming (its latest line) / done (its first line) / open / no text (no row at all).
- **Data:** the `reasoning` item, its `summary` and `content` parts joined (WIRE-SHAPE-02; the classic's join, `ui/src/reasoning-text.js:1-6`); its deltas, `item/reasoning/textDelta` with `contentIndex` and `offset` (WIRE-STREAM-02, S1-7b for Native's Anthropic thinking); Native forwards the reasoning text its provider supplies to windows that take `segments` (`src/native-agent-session.mjs`, `agent_reasoning_delta`; `handleNativeReasoning` in `src/agent-relay.mjs`); the one plain line, latest while streaming and first once done (`reasoningPreview`, `ui/src/reasoning-text.js:8-15`); the opened thought's Markdown keeps single line breaks and raw HTML lines (`ui/src/components/ReasoningRow.jsx:22-24`).
- **Rules:**
  - A reasoning item with no words has no row; one whose words arrive later shows from its first word.
  - The one line leaves out the marks a heading, list item or quote opens with, code ticks and emphasis marks, and keeps a link's or image's words (the classic's rule, carried over with its tests).
  - A thought opened by the person stays open while it streams and after its turn ends.
  - Reasoning is never part of the reply and never counts as a step.
- **Checks:**
  - a. Given a scripted Anthropic call that thinks "First, the offsets.\nThen the **tests**." and then writes text, then the reasoning line shows before the text, reading "First, the offsets." while the first line streams and "Then the tests." while the second does, and "First, the offsets." once the thought is done.
  - b. Given the same, when the person opens it, then it shows both lines as Markdown, "tests" in bold.
  - c. Given a Native turn on OpenAI, then no reasoning row shows.
  - d. Given a reasoning item whose text is empty, then no row shows.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="reasoning"` and `data-tb-state="streaming|done"`; `data-tb="reasoning.toggle"` with `aria-expanded`; `data-tb="reasoning.line"`; `data-tb="reasoning.text"`.
- **Sources:** `ui/src/reasoning-text.js:1-15`; `ui/src/components/ReasoningRow.jsx:1-29`; `src/provider-manager.mjs:465`; WIRE-STREAM-02; LEDGER-CONV-20, LEDGER-CONV-207, LEDGER-CONV-208, LEDGER-CONV-212, LEDGER-CONV-213, LEDGER-CONV-214, LEDGER-CONV-216.

### CONV-STEP-01 A tool step, on one line

- **Milestone:** M1 (Trebell Native's tools), M2 (every harness's), M4 (the steps of Trebell's browser in every harness, a helper's state, a step about another thread).
- **What the person sees:** each tool call is one line in the turn, from the moment it starts: a mark of its kind (a command, a file change, a read, a search, an MCP tool, one of Trebell's tools), what it does in plain words, and its status (CONV-STEP-03). Its words name what it did: "Read src/parser.mjs", "Looked for slugify in src", "npm test", "Edited src/parser.mjs". A change says what became of its file ("Created notes.md", "Deleted old.txt", "Moved a.txt to docs/a.txt") and, beside its words, how many lines it added and removed ("+12 −3"). A change that has not gone through names what it attempts ("Write w3.txt", "Edit src/parser.mjs") and takes the past tense ("Wrote w3.txt") only once done. While a step runs, its clock counts beside it from the step's start; a step that was already running when the window opened its thread (or when the page loaded) has no start the window was given, so it reads running with no clock until it ends. Once done, its duration shows in its tooltip when the server reported one. A running command shows the last 6 lines of its output under its line as the output grows (CONV-LIVE-03).
- **States:** the step's status (CONV-STEP-03); its clock running / no clock (its start not known); closed / opened (CONV-STEP-02).
- **Data:** the tool items: in M1, Native's tools as `dynamicToolCall` by `namespace` and `tool` (every Native call carries its namespace, `src/native-agent-session.mjs:720`, `:732`, which the relay makes a `dynamicToolCall`, `src/agent-relay.mjs:324`); from M2 also `commandExecution`, `fileChange`, `mcpToolCall`, `webSearch`, `imageView`, `imageGeneration` (WIRE-SHAPE-02); their start and end (`item/started` with `startedAtMs`, `item/completed` with `completedAtMs`, `src/agent-relay.mjs:2125-2145`), a better name or status in place (`item/tool/progress`), a command's `durationMs`; a resume or `trebell/item/read` can also give the original start of an open item (`liveTurnFor` and `readItem` in `src/agent-relay.mjs`); the classic's naming of a call from its tool and arguments, Native's own first (`dynamicToolLabel`, `ui/src/tool-activity.js:1-139`), and of every kind (`activityRow`, `ui/src/activity-item.js:23-56`), carried over with their tests.
- **Rules:**
  - A step's words come from the classic's naming rules: the file a read names, a search's text, then its file pattern, then its folder by its last part ("Looked through the files" when it names none), a command's line, and an MCP tool, whichever harness calls it, by "{server} / {tool}". Missing arguments never invent a name.
  - A harness's own tool, and Trebell Native's, says what it does and never shows its internal name: a web search by its words, a page by its address, a helper by its task, a skill by its name, a question, a proposed plan, the to-do list, work in the background, work planned for later. The server reads this from the tool's name and what it was called with (WIRE-SHAPE-02). A tool nothing here knows goes by its name in words ("Notebook read", "Browser: click"), and a title a harness wrote for the call stays as it came. From M4 a step of Trebell's browser goes by what it did in the page, in every harness: "Press “Save”" while it runs or when it did not go through, "Pressed “Save”" once done (BROWSER-AGENT-01, whose table has them all).
  - From M4 a step that started a helper has beside its words what the helper does now (AGENTS-LIST-01), and one about another thread, "Wrote to “Write the docs”", leads to that thread (AGENTS-TOOLS-01).
  - An edit or a write that failed, was declined or did not run keeps its attempted name ("Write w3.txt"); only one that went through names a change ("Wrote w3.txt").
  - A command is named by the agent's own words for it where its harness gives some (Claude Code's and Grok Build's description, OpenCode's title). Else by the part of its line that matters: without the shell that was called to run it, a change of folder, variables and settings before it, or the whole path of its program, a script of several lines by its first one. A command that does nothing but that, as a lone `cd`, keeps its line. The whole line shows once the step is opened.
  - A change names its file and what became of it: created, edited, deleted, or moved and where to. One of several files counts them, by the one word that is true of them all ("Created 3 files"), else as edited. A write that replaced a file, or whose harness does not say whether there was one, reads "Wrote".
  - Only a change that went through shows lines added and removed, all its files together. The server counts them; where it does not know (a file a write replaced whole, a text its harness cut) none are shown, never a guess.
  - A file inside the thread's folder is named from there, whatever its harness sent. Any other goes by its whole path.
  - A step takes a better name or status from `item/tool/progress` in place, on the same row.
  - One line per step: words that do not fit end with an ellipsis and show whole in the tooltip.
  - A step's clock counts from its own `startedAtMs`, through the hello's clock offset. Take the first start from `item/started`, or fill it in from an open item on a resume or `trebell/item/read`. A revision, output replacement or reconnect cannot reset it. A step with no known start shows no clock, never one counted from the page, thread or turn opening (PRIN-LIVE-01).
- **Checks:**
  - a. Given Native's calls `read_source` with `src/parser.mjs`, `search_code` with `slugify` in `src`, `run` of `npm test` and `write_file` of `w3.txt`, then their steps read "Read src/parser.mjs", "Looked for slugify in src", "npm test" and, once done, "Wrote w3.txt".
  - b. Given a write waiting on its approval, then its step reads "Write w3.txt" with the status "waiting for approval"; once allowed and done, "Wrote w3.txt" and done.
  - c. Given a running command, then its line shows a clock counting from the item's `startedAtMs`, and its latest output lines under it.
  - d. Given a search whose arguments name no text, file pattern or folder, then it reads "Looked through the files".
  - e. Given a Native command started before the page loaded, when the thread opens while it runs, the clock counts from the start supplied on the open item. With no start the row still reads running, without `data-tb="step.clock"`. In both cases the end gives its final status.
  - f. Given Claude Code editing `src/parser.js`, then its step reads "Edit src/parser.js" while it runs and "Edited src/parser.js" with "+2 −1" once done; a file it wrote anew reads "Created notes.md"; and the same holds for an edit of Codex's, Cursor's and Trebell Native's.
  - j. Given an OpenCode patch of `src/a.js` and a new `notes.md`, then its step reads "Edit 2 files" while it runs and "Edited 2 files" with the lines of both once done, and opens to each file's change; one that failed keeps "Edit 2 files" and opens to why.
  - g. Given a change of three files, all new, then its step reads "Created 3 files" and the sum of their lines; given one that failed, then it names what it attempted and shows no lines.
  - i. Given Claude Code calling WebSearch for "slugify unicode", WebFetch for `https://docs.example.com/guide`, the skill `pdf` and a helper to "Read the parser", then its steps read "Web search: slugify unicode", "Web page: docs.example.com/guide", "Skill: pdf" and "Helper: Read the parser", live and after a reload; and a tool of the service `github` reads "github / create_issue".
  - h. Given Codex running `"C:\Program Files\PowerShell\7\pwsh.exe" -Command "cd parser; npm test"`, then its step reads "npm test"; given Claude Code running `npm test` with the words "Run the parser's tests", then it reads those words; and opened, each shows the whole line it ran.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind` (the item's kind), `data-tb-state` (its status, CONV-STEP-03); `data-tb="step.label"`; `data-tb="step.lines"`; `data-tb="step.clock"` with `data-tb-clock` (absent when the start is not known); `data-tb="step.tail"` (a running command's last lines).
- **Sources:** `ui/src/tool-activity.js:1-139`; `ui/src/activity-item.js:23-56`; `src/agent-relay.mjs:324`, `:2125-2145`; `src/native-agent-session.mjs:720`, `:732`; LEDGER-CONV-23, LEDGER-CONV-25, LEDGER-CONV-42, LEDGER-CONV-151, LEDGER-CONV-174, LEDGER-CONV-227, LEDGER-CONV-228, LEDGER-CONV-229, LEDGER-CONV-230, LEDGER-CONV-231, LEDGER-CONV-232, LEDGER-CONV-233.

### CONV-STEP-02 A step opened

- **Milestone:** M1 (Native's tools), M2 (every harness's, and a turn's workspace diff), M4 (its ways into the right panel).
- **What the person sees:** pressing a step's line opens it below the line, and pressing again closes it. An opened step shows what the step did, once each:
  - a command: the command line it really ran, whole and in the colours of its shell, its exit code, its folder and its duration (each only when the server reported it, the duration in the unit that fits, PRIN-VOICE-02), then its output in the code face, in the colours its program gave its words, its last part when it is long, with a count of what is left out above it; while it runs, the output grows; and when its harness kept only a part of the output, that it did, with the path of the file that holds all of it, to copy;
  - a file change: every file with what happened to it (added, changed, deleted, moved), its own lines added and removed when there are several, and its diff, a long diff cut with a count of the lines left out; a new file reads as all added lines; a change that failed or was declined claims no change;
  - one of Trebell's tools: the text it answered with, as text (a repository search's hits grouped by file);
  - a read, Trebell Native's or a harness's: the whole path of the file or folder it read, then the file's own lines, each with its number from where the read began, in the colours of its language, or the folder's entries as text. A harness's own markup, and what it says there to the model, do not show; what it says of the read itself shows under it;
  - a web search: the pages it found, each its title, which opens it in the browser, its address and, where the harness gives some, a piece of its text; one that found none, what it answered;
  - a page it opened: its whole address, which opens in the browser, and what the tool made of it;
  - an MCP tool or any other: what it was given, but for what its line says already, and what it answered. An answer in text shows as that text. Anything else is data, laid out to read: a line for each value, by its name, what stands inside another one step in, without braces or quotes, at most 200 lines with a count of the rest;
  - a change that failed: why, in its harness's words, whichever way the harness gave them;
  - a step that did not run: why, in the server's words.

  From M4 an opened step ends with its buttons (CONV-OUTPUT-01). One that touched a file has "Open the file", which opens it in Files at the first line the step read or changed (FILES-OPEN-01); of several files each has it on its own line. One that changed files has "See the change", which shows this step's change alone in Diff (DIFF-SCOPE-01). An opened step of Trebell's browser has "Show the page", which shows that page in Browser while it is open there (BROWSER-AGENT-01). One that started a helper has the task and the reply, and Open, which shows the helper's conversation in Work (AGENTS-OPEN-01): from M4 the steps a helper took stand there, and in no turn of its thread's.
- **States:** closed / opened / opened while running.
- **Data:** the item's own fields (WIRE-SHAPE-02); a command's output so far, by its deltas and `item/tool/progress` (WIRE-STREAM-02, S1-12 for Native's commands); a body the store bounded comes as stored, and a body the window does not hold whole is read with `trebell/item/read` (WIRE-READ-01); the classic's opened step (`ui/src/components/TurnActivityCard.jsx:105-128`), its command facts and diffs (`ui/src/activity-details.js:13-119`), its cut of long text (`ui/src/activity-item.js:104-148`); a file change's diff, which the server makes for every harness (`src/step-changes.mjs`, WIRE-SHAPE-02), a Native exact edit's from the diff Trebell returned; a Trebell tool's text answer (`ui/src/activity-item.js:51-54`).
- **Rules:**
  - An opened step shows each fact once: no command line under its output again, no item JSON when a readable form exists.
  - Output and diffs show in the code face and never as Markdown.
  - The colours of code load with the first step that is opened, never with a thread. Until then, for a language they do not know and when they cannot be had, the code shows as it is. They are the interface's own tones: strength for a language's words, one warm tint for what is quoted, quiet for comments and marks. Green stays with live work.
  - The output of a command keeps its end when cut, where a failure shows; other text keeps its start.
  - What is taller than 24 lines of code scrolls inside itself. An output stands at its end, and stays there as more comes unless the person has scrolled up in it.
  - A program's own colours are its own, green among them: each is the nearest of six that read on the code's ground in dark and light (`--term-red` and its like). A line that a program draws again and again is one line, as it last stood, and what else it tells a terminal (a title, a cursor it hides) leaves nothing in the text. The last lines under a running command are read the same way, without colours.
  - A line's number stands beside it and is no part of what is selected or copied.
  - Opening or closing a step keeps the row the person is reading in its place (CONV-SCROLL-01).
  - A step opened by the person stays open while it updates and after its turn ends; it folds with its turn and is open again when the person opens that fold.
  - What a turn did to files, all together, is its own row (CONV-CHANGES-01).
- **Checks:**
  - a. Given a completed `npm test` that exited 1 in `H:/work/parser` after 4,200 ms, when the person opens it, then it shows "npm test", the exit code 1, the folder, "4s" and the output, once each.
  - b. Given a Native `replace_text` edit that went through, when the person opens it, then it shows `src/parser.mjs` as changed with the diff Trebell returned.
  - c. Given a Native `search_code` call that answered with its hits grouped by file, when opened, then it shows that text, not JSON.
  - d. Given a diff of 2,000 lines, when opened, then it shows its first lines and says how many lines are left out.
  - f. Given a web search of Claude Code's or Muse Code's that found two pages, when opened, then both show with title and address, and a press on a title opens that page in the browser.
  - h. Given an Antigravity edit that failed and says why only in the text of its call, when opened, then it shows those words; and a command whose output comes that way shows it, while it runs too.
  - i. Given a Claude Code command that failed with exit code 1, when opened, then it shows "Exit code 1" and its output without those words; and given one whose output Claude Code or OpenCode shortened, then it says "Output shortened" and gives the path of the whole output, which Copy copies.
  - j. Given a command that prints a progress bar and then `✓` in green and `1 failed` in red, then the bar is one line, both words have their colours, and no sign of either is left in the text; and given an output of 120 lines, when opened, then it stands at its last line in a box of at most 420 px that scrolls.
  - k. Given Claude Code reading `src/parser.js` from line 12, when opened, then it shows the file's own lines, numbered from 12, in JavaScript's colours.
  - g. Given a call of a connected service with `{title: "Offsets", labels: ["bug", "parser"]}` that answered "Created #12", when opened, then it shows "title Offsets", "labels bug, parser" and that answer, with no brace; and given one that answered with JSON, then its values are laid out the same way.
  - e. Given a command printing a line every 500 ms, when the person opens it while it runs, then the output grows, and it keeps growing once the person closes and opens it again.
- **Test hooks:** `data-tb="step.toggle"` with `aria-expanded`; `data-tb="step.body"`; `data-tb="step.command"`, `data-tb="step.path"`, `data-tb="step.facts"`, `data-tb="step.output"`, `data-tb="step.change"` with `data-tb-change-kind`, `data-tb="step.diff"`, `data-tb="step.given"`, `data-tb-hue` on a coloured word of an output, `data-tb-line` on a numbered line, `data-tb="step.note"`, `data-tb="step.log"`, `data-tb="step.copyPath"`, `data-tb="step.hits"` with a `data-tb="step.hit"` each, `data-tb="step.page"`, `data-tb="step.link"`, `data-tb="step.cut"`, and from M4 `data-tb="step.openFile"` with `data-tb-path`, `data-tb="step.seeChange"`, `data-tb="step.showPage"` and those of CONV-OUTPUT-01.
- **Sources:** `ui/src/components/TurnActivityCard.jsx:105-128`; `ui/src/activity-item.js:51-54`, `:104-148`; `ui/src/activity-details.js:13-134`; LEDGER-CONV-21, LEDGER-CONV-22, LEDGER-CONV-24, LEDGER-CONV-45, LEDGER-CONV-137, LEDGER-CONV-138, LEDGER-CONV-139, LEDGER-CONV-142, LEDGER-CONV-157.

### CONV-PICTURE-01 The pictures of a step

- **Milestone:** M2.
- **What the person sees:** a screenshot a tool took, a picture the agent looked at and one it made show under the step's line, in a row and small, all at one height. A press on one shows it large in its place, and another press small again. A picture that takes a while to make reads as a step that runs, "Make an image" with its clock, until it is there.
- **States:** small / large / it cannot be loaded.
- **Data:** a step's `pictures` (WIRE-PICTURE-01); the `path` of an `imageView` and of an `imageGeneration` that completed (WIRE-SHAPE-02).
- **Rules:**
  - They show with the step, before it is opened, and fold with it. Each loads once it is near the view.
  - Their height is kept from the start, so nothing below moves as they load. Which are large is the person's choice, kept as the choice to open a step is.
  - The text a tool answered with beside them stays in the opened step, and no picture shows there as data.
  - They come from the thread's own server, never from the web. A picture on the web in the model's words is CONV-TEXT-04's.
- **Checks:**
  - a. Given a Claude Code tool that answered with two screenshots, a wide one and a tall one, then both show small under the step, 96 px high, and stay after a reload; given a Codex turn that looked at a file of the project, then its step shows that file.
  - b. Given a press on a small picture, then it shows large in its place and the other stays small; given one that is not there any more, then its place says that it could not be loaded.
  - c. Given a picture Codex makes for a while, then its step runs with a clock and shows no picture until Codex has saved it.
- **Test hooks:** `data-tb="step.pictures"`; `data-tb="step.picture"` with `data-tb-state="small|large|failed"`.
- **Sources:** `ui-next/src/conversation/StepPictures.tsx`; `src/tool-pictures.mjs`; WIRE-PICTURE-01.

### CONV-CHANGES-01 What a turn did to files

- **Milestone:** M2, M4 ("Open in Diff", and the turn's checks beside it).
- **What the person sees:** a turn that changed files ends with one row under its answer: "3 files changed" and, beside it, the lines added and removed ("+12 −3"). Pressing it shows the files, a line each: the file, what became of it when it was not only edited (added, deleted, moved and where to) and its own lines. Pressing a file shows its change under it, in place. A turn's only file shows its change as soon as the row is opened. From M4 the opened row ends with "Open in Diff", which shows all of that turn's changes in the right panel, uncut (DIFF-SCOPE-01), and in a file's line the name opens the file (FILES-OPEN-01), while the rest of the line goes on showing its change in place. In a General chat "Open in Diff" is not there. Beside the counts, on the same line, stands from M4 how the turn's checks went, with its button (GOAL-CHECKS-01).
- **States:** no row (a turn that runs, or that changed no file) / closed / opened, each file closed or opened.
- **Data:** the turn's `changes` (WIRE-CHANGES-01). A file the turn's edits changed takes its diff from the steps that made it, which the window has already, and which it reads for a folded turn as the row is opened (from M4; S4-4, PERF-P8).
- **Rules:**
  - The row shows once the turn ended, however it ended, and stays: folded or not, after a reload, and once more turns came under it.
  - A harness that gives the turn's own diff is taken at its word, since a command can have changed files too: Codex, and OpenCode 1.x, whose word can come after the turn's end and then changes the row. For every other harness and for Trebell Native the turn's edits that went through say it: a file changed twice counts once with the lines of both, and one made and deleted in the same turn does not count.
  - Lines show only where those of every file are known, never a guess. A file that only moved has none, and one whose change is not known says so when opened.
  - A file's change is cut as a step's diff is (CONV-STEP-02), with a count of the lines left out, and scrolls inside itself.
  - However often a harness sends its diff, the turn has one row.
  - From M4 the row and the checks are two stops for Tab, and in a lane under 480 px the checks stand under the counts. A turn whose checks have a line keeps it, also when it changed no file any more, since a later one took that back.
- **Checks:**
  - a. Given a Claude Code turn that edited `src/parser.js` twice, made `notes.md` and failed to edit a third file, when it ends, then under its answer stands "2 files changed" with "+5 −2", and no such row stood there while it ran; it is the same after a reload, and once the thread's next turn ended.
  - b. Given that row, when the person opens it and then `src/parser.js`, then both of its edits show there, in the order they were made, and nothing of the edit that failed.
  - c. Given a Codex turn whose diff Codex sent 64 times, the last with a `package-lock.json` a command wrote, then one row counts both files, and the long one opens to its first 400 lines with the count of the rest; and given what OpenCode sums a turn up to after its end, then the row says that, also after a reload.
- **Test hooks:** `data-tb="turn.changes"` with `data-tb-turn-id`; `data-tb="changes.toggle"` with `aria-expanded`; `data-tb="changes.line"`; `data-tb="changes.files"`; `data-tb="changes.file"` with `data-tb-change-kind`; `data-tb="changes.fileToggle"`; `data-tb="changes.path"`; `data-tb="changes.more"`; `data-tb="changes.openInDiff"` from M4.
- **Sources:** `ui/src/activity-details.js:99-119`; `ui/src/App.jsx:3572`; LEDGER-CONV-22, LEDGER-CONV-45, LEDGER-CONV-97, LEDGER-CONV-139.

### CONV-STEP-03 What a step's status says

- **Milestone:** M1 (Native's statuses), M2 (every harness's, `pending` among them).
- **What the person sees:** a step's status in a word and a mark, never by colour alone:

  | Status | It reads |
  |---|---|
  | `inProgress` | its clock, counting |
  | `completed` | a check mark; its duration in the tooltip |
  | `failed` | "failed", in the failed colour |
  | `declined` | "declined", with why when opened |
  | `notAllowed` | "not allowed", with why when opened |
  | `notRun` | "not run", with why when opened |
  | `awaitingApproval` | "waiting for approval" |
  | `stopped` | "stopped" (a call its turn's Stop or failure cut off) |
  | `pending` (a relay harness's call not yet started) | "waiting to start" |

  A command that exited with a code other than 0 reads failed, whichever harness ran it; a Native command that exited 0 reads done. A step that was declined, not allowed or not run did not fail: it is not counted as failed and does not read in the failed colour.
- **States:** as the table.
- **Data:** the item's `status` (WIRE-SHAPE-02; the relay's `pending` and `stopped`, `src/ui-protocol/items.mjs:10-17`); a command's `exitCode`; a call that did not run says why in its `refusal` (`agentToolRefusal`, `src/agent-relay.mjs:366-377`); a Native command a Stop cut off, and one whose card the Stop answered (`stoppedUpdate`, `src/agent-relay.mjs:2134-2145`); the classic's status words (`ui/src/components/TurnActivityCard.jsx:79-85`) and its rule that a step of an ended turn no longer runs (`settledRow`, `ui/src/activity-item.js:65-76`).
- **Rules:**
  - The status shown is the server's; the UI never makes a step failed, done or stopped from a clock.
  - When its turn ends, a step the server still lists as running reads done, and one still `pending` reads not run, as the server stores them.
  - Work a harness goes on with past its turn (a command in the background, a watcher, a workflow and its agents) keeps its step running on the turn that started it, whatever turns come after, also after a reload. Its progress and its output go on changing that step, and only its own end settles it. A step whose harness is gone, as after a restart of Trebell, settles with its turn.
  - A step reads the same live and read back after a reload or a reopen.
  - A failed step stays in view after its turn folds, on its own line in its place (CONV-FOLD-02), and under the Hide finished steps setting (CONV-VIS-01).
- **Checks:**
  - a. Given a command that exited 1, then it reads failed; given a Native command that exited 0, done.
  - b. Given a Native write whose approval the person declined, then it reads declined, not failed, the fold line's count of failed steps does not count it, and it folds with the turn's other steps.
  - c. Given a turn stopped while a command runs, then the command reads stopped, live and after a reload.
  - d. Given a turn that ends while a step still reads running, then the step reads done.
  - e. Given an OpenCode subagent that works on in the background, then its step reads running after its turn, through the next one and a reload, and done once it is.
- **Test hooks:** `data-tb-state="running|done|failed|declined|notAllowed|notRun|awaitingApproval|stopped|pending"` on the step's row; `data-tb="step.status"`; `data-tb="step.why"`.
- **Sources:** `ui/src/components/TurnActivityCard.jsx:66-85`; `ui/src/activity-item.js:65-76`; `ui/src/activity-details.js:41-44`; `src/agent-relay.mjs:366-377`, `:2134-2145`; LEDGER-CONV-6, LEDGER-CONV-25, LEDGER-CONV-40, LEDGER-CONV-140, LEDGER-CONV-152, LEDGER-CONV-153, LEDGER-CONV-155, LEDGER-CONV-158, LEDGER-CONV-175, LEDGER-CONV-180, LEDGER-CONV-234.

### CONV-OUTPUT-01 All of a long output, and the hits of a search

- **Milestone:** M4.
- **What the person sees:** where an opened step shows only a part, of an output, a change or an answer, the line that counts what is left out ("812 earlier lines not shown") has "All of it" beside it. A press brings in the rest, and the box can then be made taller: a grip at its foot pulls it from 24 lines up to the height of the view. An opened step ends with its buttons, each only where it fits the step, in this order: Open the file, See the change, Show the page, Copy, Add to the message. Copy takes the whole output, also while only a part shows. Add to the message makes a chip of the marked lines, else of the last 200 (COMPOSER-CHIP-01).

  A step that searched through the project opens to its hits, file by file: each file with its count, under it the lines with their numbers and the words that were looked for marked. A press on a line opens the file there (FILES-OPEN-01), and a file's hits fold.
- **States:** whole / a part, with its count / the rest being read / all of it / the rest cannot be read, with why / the rest is not kept any more. A search: its hits / none ("Nothing found.") / as text, where its answer cannot be read as hits.
- **Data:** the window shows 400 lines of a text (`TEXT_LINE_LIMIT`, `DIFF_LINE_LIMIT`, `ui-next/src/conversation/step-details.ts:42-43`), and the store keeps 256 KB of an output, its first 8 KB and its end (`persistedItem`, `src/agent-thread-store.mjs:140-154`; `src/diagnostic-bounds.mjs:6-15`). S4-115 keeps what does not fit: as a step ends, an output of over 256 KB is written whole to a file beside the threads' database, of one over 50 MB its last 50 MB (the first line then says "The rest was not kept."), with its secrets taken out (`redactSecretText`). It goes with the thread, or when Storage's rule deletes the thread's steps (SETTINGS-STORAGE-01). For an output its harness shortened, whose file is named (`logPath`), that file is read instead. An output without `whole` is in the window already, all of it, and only drawn in part: All of it needs no request then.

  ```
  ← item {"type":"commandExecution","id":"call_b7","aggregatedOutput":"…","whole":{"lines":81204,"bytes":6400000,"from":"kept"}}
  → GET /api/threads/output?threadId=th-41&turnId=tu-8&itemId=call_b7&from=1&count=400
  ← {"from":1,"lines":["> parser@1.0.0 test","…"],"total":81204,"counting":false}
  → GET /api/threads/output?…&find=refused&after=1&limit=200          (answers as S4-11's find)
  ← item {"type":"dynamicToolCall","id":"call-3","does":{"act":"look","text":"offset"},"hits":{"files":[{"path":"src/parser.js","count":3,"lines":[{"line":118,"text":"function offsets(line) {","marks":[[9,15]]}]}],"count":670,"more":170}}
  ```

  `whole.from` is `kept` or `harness`. The hits are read by the server from what the harness answered, for Trebell's own search (`src/repository-search-format.mjs`), for the `path:line:text` of ripgrep and Git, and for an answer that gives them as data; the words that are marked are those of the call. They are for a window with `segments`; the stored item stays as it is.
- **Rules:**
  - The rest comes in pieces of 400 lines as the box is scrolled, and lines near the view are drawn (PERF-P11), so 80,000 lines scroll as 400 do. The find bar finds in what is not loaded (FIND-BAR-01).
  - A step that still runs grows as before. All of it then shows what has come so far and goes on at its end.
  - What was pulled taller, and that all of it was asked for, is kept while the page is open, for this step alone. The row stays where it is on the screen: it grows downwards. With the keyboard on the grip ArrowDown and ArrowUp pull it by three lines.
  - In a lane under 480 px Copy and the first of the other buttons stand there, and the rest go into a menu.
  - An output from before step 4 has what the store kept, and its line says "The rest was not kept."
  - A harness's own file is read, never changed, and only at the path its step named. When it is gone the line says so and the part stays.
  - A search's paths are named from the thread's folder. Hits past 500 are counted: "170 more hits". A line of over 400 letters shows the part around its first hit.
  - Hits are what the search found then. A file that has changed since opens at the line as it is now, and FILES-OPEN-01 says when it is shorter.
  - The chip `output` is a text: "Output of a step", the command or the step's words, its folder and how it ended, an empty line, then the lines. At most 2,000 lines go; with more marked, "Add to the message" says "This is too much for a message. Mark fewer lines." An output is untrusted where today's rules say so (`sharedToolResponseContent`, `src/shared-tool-catalog.mjs:113-117`), and its chip then begins with that sentence.
- **Checks:**
  - a. Given a command that printed 81,204 lines, then its box shows the last 400 with "80,804 earlier lines not shown"; All of it shows line 1 after Home within 500 ms, and Copy gives every line, also after a restart.
  - b. Given the box pulled to twice its height, another thread opened and this one again, then it is as tall as it was.
  - c. Given Claude Code's shortened output with its file, then All of it reads that file; given the file deleted, then the line says that the rest is not there any more.
  - d. Given an output with `ghp_…` in its middle, then neither the file nor the answer of the route holds the key.
  - e. Given a search for "offset" of Trebell Native's, Claude Code's Grep and Codex's `rg -n offset`, then each opens to files with counts and "offset" marked, and a press on line 118 opens `src/parser.js` there.
  - f. Given an answer that is no list of hits, then it shows as text, as before.
  - g. Given lines 10 to 40 of an output marked and Mod+Shift+A, then one chip of the kind `output` stands in the message box, and a press on it opens the step at those lines.
- **Test hooks:** `data-tb="step.cut"` with `data-tb-count`; `data-tb="step.all"` with `data-tb-state="idle|reading|failed|gone"`; `data-tb="step.grip"`; `data-tb="step.copy"` with `data-tb-state="idle|copied|refused"`; `data-tb="step.openFile"`; `data-tb="step.add"`; `data-tb="step.found"` with `data-tb="step.foundFile"` (`data-tb-path`, `data-tb-count`, `aria-expanded`) and `data-tb="step.foundLine"` (`data-tb-line`); schemas `stepOutput`, `stepHits`.
- **Sources:** `ui-next/src/conversation/step-details.ts:42-43`, `:119-122`; `ui/src/activity-item.js:104-148`; `src/agent-thread-store.mjs:140-154`; `src/claude-command-output.mjs`; `ui/src/components/TurnActivityCard.jsx:121`; CONV-STEP-02; FILES-SEARCH-01; LEDGER-CONV-139.

### CONV-PLAN-01 The turn's plan

- **Milestone:** M2 (Claude Code, Cursor, Grok Build, OpenCode, Muse Code; Codex with its own item).
- **What the person sees:** when a harness writes a plan or a to-do list for its work, the turn shows it where it came: "Plan", how far it is ("2 of 5 done") and its steps, each with a mark for done, being worked on, still to do, stopped or failed. The steps tick off in place as the harness works. While the turn runs, one line over the composer says the same with the step being worked on, so it stays in view however long the turn grows; pressed, it shows every step. When the turn ends the line over the composer goes, and the plan folds with the turn's work: opened again, it is one line that opens to its steps.
- **States:** none / shown with its steps / closed to its line / emptied (nothing shows) / folded with its turn.
- **Data:** the turn's `plan` and `trebell/turn/plan` (WIRE-PLAN-01).
- **Rules:**
  - The plan is one row for the whole turn: revisions change its steps, never its place, its key or the rows around it (PRIN-CALM-01).
  - Changing the plan is no step: it adds none to the turn's count, and never reads as files edited.
  - A step the harness gave up counts neither as done nor as left.
  - The person's own press holds: a plan they closed stays closed as it changes.
  - The steps are the harness's words, shown as they are. Every state has a word as well as a mark for a screen reader.
- **Checks:**
  - a. Given a turn that writes text, gives a plan of four steps with the first done, then runs a command, then the plan stands between the two and reads "1 of 4 done"; after a revision it reads "2 of 4 done" in the same row.
  - b. Given forty more steps, when the plan has scrolled out of view, then the line over the composer still names the step being worked on.
  - c. Given an emptied plan, then its row and the line go. Given one step stopped of four, then the count is out of three.
  - d. Given the turn ends, then the line over the composer goes and the plan folds with the turn; after a reload the opened turn shows the same plan.
  - e. Given Claude Code changing its to-do list, then no step of the turn says a file was edited.
- **Test hooks:** `data-tb="turn.plan"` with `data-tb="plan.toggle"`; `data-tb="plan.step"` with `data-tb-state="pending|inProgress|completed|cancelled|failed"`; `data-tb="plan.strip"`.
- **Sources:** `ui/src/App.jsx:3437`; WIRE-PLAN-01; LEDGER-CONV-48, LEDGER-CONV-55, LEDGER-CONV-56, LEDGER-CONV-80, LEDGER-CONV-83, LEDGER-CONV-160.

### CONV-GROUP-01 Steps grouped in an opened fold

- **Milestone:** M1.
- **What the person sees:** inside an opened fold of a finished turn (CONV-FOLD-01), two or more steps that followed each other with no text between them show as one group line: how many steps, and what kinds, as counts ("4 steps: 1 command, 1 search, 2 reads"), then the lines its edits added and removed, all together, and "{count} failed" when any failed. Pressing the group line opens its steps, one line each, and pressing again closes them. While a turn runs, its steps are never grouped: each shows on its own line as it happens; a stopped turn that stays open (CONV-FOLD-01) keeps them so until it folds.
- **States:** closed / open.
- **Data:** the turn's items and their kinds and statuses (WIRE-SHAPE-02); the classic's kinds of a call (`classifyToolCall`, `ui/src/tool-activity.js:97-106`: command, edit, write, search, read, other); the classic's card head counts steps and failures (`ui/src/turn-activity.js:117-120`).
- **Rules:**
  - A group holds only steps; any text, reasoning, notice, request or message ends it.
  - The kinds are counted in this order, each named once: commands, edits, writes, searches, reads, other steps; a kind with none is left out. The counts follow one another with a comma and a space between two of them, and no joining word before the last; `strings.md` holds the whole line for each number of kinds, so nothing of it is joined in code (PRIN-VOICE-03).
  - A failed step of a closed group still shows, on its own line under the group line.
  - A single step between two texts is never a group: it shows its own line.
- **Checks:**
  - a. Given a finished turn with two reads, a search and a command in a row, then its opened fold shows one group line reading "4 steps: 1 command, 1 search, 2 reads".
  - b. Given the same with the command failed, then the group line also reads "1 failed", and the failed command shows under it while it is closed.
  - c. Given a running turn with the same four steps, then they show as four lines and no group line.
  - d. Given three edits in a row that added 4, 5 and 1 lines and removed 1, 0 and 2, then their group line reads "+10 −3".
- **Test hooks:** `data-tb="turn.group"` with `data-tb-count`, `data-tb-failed` and `aria-expanded`.
- **Sources:** `ui/src/tool-activity.js:97-106`; `ui/src/turn-activity.js:117-120`; LEDGER-CONV-238.

### CONV-NOTICE-01 Notices in the turn

- **Milestone:** M1 (the context packet, the send's notices, a session handoff), M2 (the notices of the other harnesses), M3 (a server the turn went without), M4 (a pull request an agent watches, a thread's worktree, a turn that began by itself, another harness).
- **What the person sees:** a notice is one quiet line in the turn, with a mark of its kind:
  - the repository context the message went with: "Trebell context, 14 files", with its size in tokens;
  - a step of the send that failed but let the turn go on, in the server's words ("Could not save a checkpoint, so this turn's file changes cannot be put back."), marked as a warning;
  - the thread moving to a new session or harness, in the server's words;
  - what a harness itself tells the person (M2): a hook's reason for dropping their message, a switch to another model, a usage limit the turn waits for, a skill it had to skip, what it warns of in its settings, a line one of the person's hooks printed. It shows whole, in the harness's words, marked as a warning when it holds the message or the turn up. What it says between two turns, as when its host ended by itself, stands under the last reply, in no turn, with what the next message does, until the next turn starts;
  - that another model answered than the one the person picked, which one and why as far as the harness says, and that a turn they wanted fast ran at normal speed (M2);
  - that one of the MCP servers the harness started did not come up, or needs a sign-in, with its name and the harness's reason (M2). A Claude Code turn begins without a server that takes longer than 15 seconds to start, and says that of it;
  - a server the turn went without, with the reason: "Went without docs: it needs you to sign in." (M3, `conv.without.*`, CONNECT-REACH-01);
  - from M4: what an agent that keeps an eye on a pull request was started for, "#42: 2 checks failed", in the place of the person's message (GIT-AGENT-01); that a thread works in another folder from here on (WORKTREE-MOVE-01, PROJECT-MOVE-01, a `sessionHandoff`); and that its worktree was made again, with where a folder went that stood in its place (WORKTREE-AGAIN-01); what began a turn that no message of the person's did, in the message's place (AGENTS-BEGAN-01), and the last look of Claude Code at its goal (GOAL-HARNESS-01); that another harness goes on here, a press on which shows what it was given (AGENTS-HAND-01, PANEL-GIVEN-01).

  Every notice stays in view after the turn folds, in its place (CONV-FOLD-02). A notice does not open, and but for a harness's own words it is one line; from M4 the words that went with a turn that began by itself open under its line (AGENTS-BEGAN-01). From M4 a press on the repository context's line shows in the right panel what the agent was given with that message (PANEL-GIVEN-01).
- **States:** information / warning.
- **Data:** the `context` item with `files` and `tokens`, stored with its turn as the turn starts and only when the context added something (`trebellContextItem`, `src/agent-relay.mjs:436-442`, added at `:2783-2786`); the submission's `checkpoint` and `context` steps that failed, with `detail.notice` (WIRE-SUBMIT-02, S1-10b); the `sessionHandoff` item and its `title`, and the `notice` item with its `title` and `tone`, and from M3 `without`, from which the UI writes its own words (WIRE-SHAPE-02, S3-41); between turns, an `error` notification whose `turnId` is null (`turnless`, `src/agent-relay.mjs`).
- **Rules:**
  - The context line's words are the UI's, from the item's `files` and `tokens` (PRIN-VOICE-02); the item's own `title` is not shown. The item holds those two counts only (`files` is how many entries the packet held, `tokens` an estimate), so the line names no file.
  - A send's notice belongs to the turn the submission started and shows first among its items, under the working line. It is not stored: it shows in the window that sent, not after a reload or in another window.
  - A turn without context has no context line.
  - A harness's own words are no step of the turn and no answer: they count in neither, also where the harness repeats them as its result.
  - What a harness says between turns changes nothing of the turn before it, and is not kept: it is about the harness that ran then.
  - A harness's note about itself is never part of its reply. One that comes before the turn has begun stands first in it, and one in the middle of the reply after those words.
  - What holds for the whole thread shows once in it, not in each turn: a warning about the harness's settings, another model that goes on answering, a speed the account does not have. It shows again when it changes, or once it had stopped and begins anew.
  - Nothing is made up: a reason shows only when the harness gives one, and a turn whose harness does not say which model or speed it ran with has no such line.
  - The same server and reason are said once in a thread, until the server has worked there again.
  - The card of a new worktree stands under the message that made it (WORKTREE-SETUP-01, M4), and the line it leaves stays there after the fold, as a notice does.
- **Checks:**
  - a. Given a send in a project whose context step reports 14 files and 3,200 tokens, then the turn shows "Trebell context, 14 files" with "3.2k tokens" first among its items, live and after a reload.
  - b. Given a checkpoint step that fails with its notice, then the turn shows the notice as a warning, and it is still in view after the turn folds.
  - c. Given a General chat's turn, then no context line shows.
  - d. Given a finished turn with its context line, a handoff line and steps, then after the fold the context line and the handoff line are still in view, the steps are not, and pressing the context line opens nothing in the conversation; from M4 it shows in the right panel what the agent was given with that message (PANEL-GIVEN-01).
  - e. Given a Claude Code hook that drops the person's message with a reason, then the turn shows that reason once, as a warning, live, folded and after a reload, and has no step and no answer.
  - f. Given a Muse Code host that exits between turns, then a warning under the last reply says so and that the next message starts it again, the turn before it stays finished, and the warning goes as that message's turn starts.
  - g. Given a Claude Code thread on Claude Opus 5.5 with Fast, whose turn Claude Sonnet 5 answers at normal speed, then the turn says both, with Claude Code's reason for the speed, live and after a reload. The next turn, which goes the same way, says neither again.
  - h. Given a harness that speaks the Agent Client Protocol and sends a note as its session starts and one in the middle of its reply, then the first stands first in the turn, the second after the words it came in, and the reply holds neither.
  - i. Given a Codex thread whose Codex warns of a key in its settings with each start, and a hook that prints a line in color, then each shows once in the thread, as clean text, with the file and line of the setting.
  - j. Given Claude Code, or OpenCode 1.x or 2, with one MCP server that did not start and one that needs a sign-in, then the thread's first turn names both, with the reason, and its second turn neither.
  - k. Given a Claude Code thread with the servers docs, which hangs, and jira, then the live tool line reads "Starting the MCP servers docs, jira" after a second, the turn begins after 15 seconds at most with jira's tools, and says once that docs did not start, that it took longer than 15 seconds, and what gives a slow server longer.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="context"`, `sessionHandoff` or `notice`; `data-tb="turn.notice"` with `data-tb-kind="checkpoint|context|form|harness|sessionHandoff|server|pull|worktree"`, from M4 also those of AGENTS-BEGAN-01 and `goalLook`, and `data-tb-tone="info|warning"`, and on a server's `data-tb-server` and `data-tb-why`.
- **Sources:** `src/agent-relay.mjs:436-442`, `:2783-2786`; `ui/src/turn-support.js:452-500`; WIRE-SUBMIT-02; LEDGER-CONV-57, LEDGER-CONV-61, LEDGER-CONV-76, LEDGER-CONV-90, LEDGER-CONV-91, LEDGER-CONV-183, LEDGER-CONV-218, LEDGER-CONV-258; `src/claude-notes.mjs`; `src/codex-notes.mjs`; `#note` in `src/acp-agent-session.mjs`; `#toldSpeed` in `src/native-agent-session.mjs`.

### CONV-ERROR-01 How a turn ends without an answer

- **Milestone:** M1, M4 ("What happened", the words after a restart and for a harness that broke).
- **What the person sees:** a turn that failed ends with an error line after its last row, saying what happened in plain words, as the server words it (a provider's refusal with its reason, never a raw JSON body), and it stays in view after the fold. A turn that finished with no reply ends with "The turn finished without a reply." A turn the person stopped needs no line of its own: its fold line says it stopped (CONV-FOLD-01). One that something else stopped, such as one of the person's hooks in Codex, ends with a warning line that says what and why. These lines show live, after a reload and when the thread is opened again. From M4 the error line of a failed turn ends with "What happened", which opens Log at that turn, at the event nearest to the error (PANEL-LOG-01). A turn that Trebell Code's end cut off says what became of it in RECOVERY-RESTART-01's words, and one whose harness died, hung, did not start or was refused in RECOVERY-HARNESS-01's, each with its way on beside it.
- **States:** failed (its error) / finished without a reply / stopped by the person (the fold line only) / stopped by something else (what stopped it).
- **Data:** the turn's end, `turn/completed` with `status` `failed` and `error.message`, and the `error` notification before it (`src/agent-relay.mjs:1975-1978`, `:1937`); a provider's refusal in plain words (`plainProviderFailure`, `src/provider-failure-words.mjs:46`); a turn stopped at a provider's limit or refusal says so (`earlyStopFailure`, `src/agent-relay.mjs:870-875`); a turn run again after a restart ends with its last run's error (`restartTurn`, `src/agent-thread-store.mjs:311-317`); a reply kept as the turn ends (WIRE-SEGMENT-03).
- **Rules:**
  - The error line shows the turn's own `error.message`. A turn that failed with no message reads "The turn failed without saying why."
  - A stopped turn whose end carries an `error.message` shows it as the line of what stopped it.
  - From M4 a turn's end that has `error.restart` or `error.harness` is written from these by the window; its `message` shows only where neither is there (WIRE-SHAPE-01).
  - From M4 a turn whose reply was whole as the connection broke (`brokenAfter`) counts as finished, with the quiet line "The connection broke after this was written." under the reply (RECOVERY-HARNESS-01).
  - The error shows once per turn, even when the `error` notification and the turn's end both carry it.
  - A turn imported from history, or whose items the window does not all hold, never reads as finished without a reply.
  - A turn that ends with no items of its own besides the message (a send that failed at once) still ends with its line.
- **Checks:**
  - a. Given a Native turn its provider refuses with a 400 and a JSON body, then the error line says so in plain words with the provider's reason and holds no `{`.
  - b. Given a turn that failed before any item, then its fold line and error line show, live and after a reload.
  - c. Given a turn that completed with no final segment and no reply, then it ends with "The turn finished without a reply."
  - d. Given a turn the server ran again after a restart that failed twice with different errors, then the line shows the last error.
  - e. Given a Codex turn a hook of the project's stopped, then its fold line reads stopped and the line under it names the hook and its reason, live and after a reload.
  - f. Given (M4) a failed turn, when "What happened" is pressed, then Log shows its events at the one nearest to the error (PANEL-LOG-01); a turn that is not in the log any more has no such button.
- **Test hooks:** `data-tb="turn.error"`, from M4 with `data-tb-what` where RECOVERY-HARNESS-01 names it; `data-tb="turn.end"` with `data-tb-state="noReply|stopped"`, from M4 also `restart` with `data-tb-why`; from M4 `data-tb="turn.whatHappened"`, `data-tb="turn.goFresh"`.
- **Sources:** `src/agent-relay.mjs:870-875`, `:1937`, `:1975-1978`; `src/provider-failure-words.mjs:46`; `ui/src/turn-outcome.js:37-47`, `:191-245`; LEDGER-CONV-13, LEDGER-CONV-36, LEDGER-CONV-37, LEDGER-CONV-38, LEDGER-CONV-246, LEDGER-CONV-247, LEDGER-CONV-249, LEDGER-CONV-253, LEDGER-CONV-264.

### CONV-RETRY-01 Waits and retries

- **Milestone:** M1 (Trebell Native's waits, as phases), M2 (the retry rows of the other harnesses).
- **What the person sees:** while Trebell Native waits to send a model call again, the live tool line (CONV-LIVE-02) says who it waits on and why, with a countdown to the next try: "OpenAI is limiting requests. Trying again in 0:04.", "Waiting for the network. Trying again in 0:04.", "OpenAI answered with a server error. Trying again in 0:04.", "OpenAI is busy. Trying again in 0:04.", and the try it is on ("Try 2 of 4"). When the call is sent again, the line goes back to the call. Nothing of a wait is a failed step. From M2, a harness that sends its own request again shows a line in the turn, where it came: "Retrying." with what the harness says of it. The live tool line says "Waiting to send the request again" meanwhile and, where the harness says when it goes, counts down to it. Once the turn goes on the line reads "Recovered after a retry", and in a turn that ended first "Stopped while retrying"; pressed, it opens to what the harness had said.
- **States:** waiting (with its reason and countdown) / the call sent again / (M2) a retry line running, recovered or stopped.
- **Data:** the phase `retry-wait {reason, attempt, maxAttempts, retryAtMs, startedAtMs}` with `reason` one of `rate-limit`, `network`, `server`, `provider` (WIRE-PHASE-01, S1-7b), from Native's loop (`native.model.retrying`, `src/native-agent-loop.mjs:2258`); with `phases` on, the waits come as phases in place of the `error` frames with `willRetry` that classic windows get (`src/agent-relay.mjs:1580-1584`, `:1738`); the provider's name (`MODEL_PROVIDERS`, `src/provider-manager.mjs:17-125`); (M2) the turn's `retries` and `trebell/turn/retry` (WIRE-RETRY-01).
- **Rules:**
  - The countdown counts to `retryAtMs` through the hello's clock offset (PRIN-THIN-01), and never below 0:00.
  - The wait's words come from the phase's fields, in the UI's strings; the provider is named by Trebell's name for it, or as "Your model provider" when Trebell has none.
  - A wait is not a step: it adds no tick to the rail and no count to the fold line.
  - A harness that says again that it waits for the same request changes the line it has. A request that fails after the turn went on has a line of its own.
  - A harness's retry line folds with its turn's work.
  - A Codex model with no room, or one that got too many requests in a short time, is waited for by Trebell: the turn stays open with a retry line, in Codex's words and with the try it is on, and a clock, and then goes on by itself with no message (WIRE-LIMIT-01). It gives up after four tries in a row, and the turn fails as Codex said. Stop ends the wait. A message sent into the turn goes at once, and so does the turn when the person picks another model.
- **Checks:**
  - a. Given a scripted provider that refuses with a rate limit asking for 4 s, then the live tool line reads "OpenAI is limiting requests. Trying again in 0:04.", counting down, and then names the call sent again.
  - b. Given a scripted network failure, then the live tool line reads "Waiting for the network. Trying again in" and its countdown, and the turn goes on once the call gets through.
  - c. Given the same waits, then no step reads failed and the rail has no tick for them.
  - d. Given (M2) an OpenCode 2 turn whose request OpenCode sends again in 30 s, then the turn shows the retry with what OpenCode says and the live tool line a clock counting down, also in a window that opens the thread meanwhile; once OpenCode answers the line reads recovered, live and after a reload.
  - e. Given a Codex turn whose model has no room, then the turn shows the wait with its clock and Stop, goes on by itself, and has no error line, live and after a reload.
  - f. Given an OpenCode 2 turn whose connection has been away for more than ten seconds, then its retry line says that Trebell keeps trying, with no clock, the live tool line reads "Waiting for the connection to OpenCode", and the retry reads recovered once the connection is back.
- **Test hooks:** `data-tb="turn.live"` with `data-tb-state="retry"` and `data-tb-reason="rate-limit|network|server|provider"`; `data-tb-clock` on the countdown; (M2) `data-tb="turn.retry"` with `data-tb-state="running|recovered|stopped"`, `data-tb="retry.toggle"` and `data-tb="retry.message"`.
- **Sources:** `src/native-agent-loop.mjs:2258`; `src/agent-relay.mjs:878-904`, `:1580-1584`, `:1729-1741`, `:2203-2206`; `ui/src/activity-item.js:78-102`; WIRE-PHASE-01; WIRE-RETRY-01; LEDGER-CONV-11, LEDGER-CONV-12, LEDGER-CONV-41, LEDGER-CONV-79, LEDGER-CONV-86, LEDGER-CONV-161, LEDGER-CONV-181, LEDGER-CONV-258.

### CONV-LIMIT-01 A usage limit and its reset time

- **Milestone:** M2 (the harnesses that report a usage limit: Claude Code, OpenCode, Muse Code, Grok Build, Codex), M3 (the reset time as a field, S3-2), M4 (going on, or putting the thread away, when it resets).
- **What the person sees:** a turn a harness's usage limit ended ends with a limit line instead of an error line: that the harness reached its usage limit, and its own words; from M3 which limit is used up ("5-hour limit of Claude Code is used up."), or that the harness reached its usage limit when it does not say which; when it resets, when that is known ("Resets at 14:30", "Resets on Mon, 09:00"); and "Usage", which opens Usage at that account's card (USAGE-WINDOW-01). Trebell Native has no usage limit of its own: a provider out of credit fails the turn (CONV-ERROR-01), and a rate limit is a wait (CONV-RETRY-01).

  From M4 a limit line whose reset is known offers two things, while its turn is the thread's last: "Go on at 17:20", which carries the turn on by itself at that time, and "Put it away until 17:20", which snoozes the thread until then (SIDEBAR-SNOOZE-01). Once one is picked the line says so, "Goes on by itself at 17:20" or "Put away until 17:20", with "Go on now" where the turn can go on already and "Leave it to me", which takes the pick back. "When a usage limit ends a turn" in Settings (`general.afterLimit`) makes one of the two the usual one; the line then says it at once.
- **States:** the reset time known / not known / past. From M4, with the time known: nothing picked / goes on by itself / put away / going on / did not go on, with why.
- **Data:** a turn a usage limit ended carries `usageLimit` on its error and on its `error` notification (`src/agent-relay.mjs:1975-1978`; Codex's, `src/gui-server.mjs:4024-4026`); which limit it was and when it resets are `error.limit` (S3-2, USAGE-LEFT-01), null when the harness does not say; today the time is in the harness's own message alone (Muse Code's, `src/muse-agent-session.mjs:1083-1094`). From M4, S4-111: `trebell/thread/afterLimit {"threadId","turnId","do"}`, `do` being `goOn`, `putAway` or null, answers `{"waits":{"for":"limit","do":"goOn","untilMs":1766571600000,"tries":0}}`; the thread's record has the same `waits` (WIRE-FEED-03) and its reads `waits.why` after a try that failed. Without a pick the setting `afterLimit` counts, `ask`, `goOn` or `putAway`; as the tables of 09 have it: `general.afterLimit`, "When a usage limit ends a turn", choice: Ask, Go on when it resets, Put the thread away until then; Ask; `afterLimit`; Place More; found by limit, reset, resume, wait, quota. The time is `error.limit.resetsAtMs`; the queue and Continue are as in WIRE-CONTINUE-01.
- **Rules:**
  - The name and the time come from `error.limit` alone. Without it, as in a turn from before, the line shows the harness's message as it comes, and no name and no time of its own.
  - (M3) Once the reset time has passed, by the window's minute, the line reads "5-hour limit of Claude Code was used up." with no time.
  - An empty balance never resets, so a turn it ended has an error line in the harness's words. Too many requests in a short time are no used-up limit either (CONV-RETRY-01).
  - What Codex says of its limits stands under its words in a smaller line: which one is used up ("The weekly limit is used up."), when it resets ("It resets at 14:30.", with the day when that is not today), and what would help: credits on the person's account, or the owner of their workspace. Of two that are used up it is the one that resets last. Nothing shows where Codex cannot say.
  - The time shows in the person's locale (PRIN-VOICE-02).
  - (M4) Going on is COMPOSER-CONTINUE-01's Continue, done by the server at the reset and up to a minute after it, so that several threads do not ask in one moment. What waits in the queue goes after it, as after any turn. No message is added; in Codex, where going on is a turn of its own (WIRE-CONTINUE-01), "Goes on now that the limit has reset" stands in the message's place (AGENTS-BEGAN-01).
  - (M4) A harness that still refuses is asked again after 1, 5 and 15 minutes; the line counts to the next try. Then it says "It did not go on by itself." with the harness's words, and leaves it to the person, with an alert (DESKTOP-NOTIFY-01).
  - (M4) The pick is kept with the thread and survives a restart. Trebell Code closed at that time, it goes on when it runs again, if that is within a day; later than that the line says "The time passed while Trebell Code was closed.", with "Go on now".
  - (M4) A message sent, Stop, Continue, going back, a fresh start, another profile or harness, settling, archiving and deleting the thread each drop it. A thread put away wakes at the time, with its mark, and starts nothing.
  - (M4) Only a limit's own end is waited for. One without a known time offers neither, and says "It does not say when it resets."
  - (M4) A run of a task on the timetable goes on by itself at the reset whatever the setting says, as nobody is there to ask (SCHEDULE-RUN-01). Its line says so, and "Leave it to me" takes that back as any pick.
  - (M4) The thread's row says that it waits, and until when (`waits` in its record, SIDEBAR-ROW-01).
- **Checks:**
  - a. Given (M2) a Claude Code turn that ends with `usageLimit` and the message "Claude usage limit reached. Resets at 2:30pm.", then the turn ends with the limit line holding that message, and no error line.
  - b. Given a Native turn its provider fails for lack of credit, then it ends with an error line, not a limit line.
  - c. Given a Codex turn its weekly limit ended, on an account without credits, then the limit line names the weekly limit, the day and time it resets and that credits would help, live and after a reload.
  - d. Given (M3) a Claude Code turn whose error has `limit` `five_hour` with a reset at 17:20, then the line reads "5-hour limit of Claude Code is used up." and "Resets at 17:20", and Usage opens at Claude Code's card; given 17:20 past, then "5-hour limit of Claude Code was used up." with no time.
  - e. Given (M4) a Claude Code turn ended by its 5-hour limit with a reset at 17:20, when "Go on at 17:20" is pressed and the clock of the test reaches it, then the turn goes on once, with no new message, also after Trebell Code started again in between.
  - f. Given (M4) that pick and a refusal at 17:20, then the line counts to the next try, and the second one goes on; given four refusals, then the line says that it did not go on, and one alert came.
  - g. Given (M4) "Put it away", then the thread stands under Snoozed until 17:20, comes back then with its mark, and no turn started.
  - h. Given (M4) the setting on "Go on when it resets", then the line of a new limit reads "Goes on by itself at 17:20", and "Leave it to me" drops it; given a message sent at 16:00 to another model, then nothing goes on at 17:20.
  - i. Given (M4) a limit without a time, then neither button is there.
- **Test hooks:** `data-tb="turn.limit"` with `data-tb-state="reset-known|reset-unknown"`, `reset-past` from M3, and `data-tb-limit`; `data-tb="limit.usage"`; from M4 `data-tb="limit.goOn"`, `data-tb="limit.putAway"`, `data-tb="limit.now"`, `data-tb="limit.drop"`, `data-tb="limit.waits"` with `data-tb-do="goOn|putAway"` and `data-tb-tries`, `settings.row` with `data-tb-setting="general.afterLimit"`; schemas `afterLimitParams`, `threadWaits`.
- **Sources:** `src/agent-relay.mjs:1975-1978`; `src/gui-server.mjs:4024-4026`; `src/muse-agent-session.mjs:1083-1094`; LEDGER-CONV-61, LEDGER-CONV-79, LEDGER-CONV-88.

### CONV-COMPACT-01 The compaction divider

- **Milestone:** M1, M2 (a harness's own, and how full the context was and is), M4 (a summary prepared ahead, and one of a thread that went quiet, CONV-LONG-01).
- **What the person sees:** when the thread's context is compacted (the person's Compact, the compaction a send runs first, or one a harness makes by itself as the context fills up), a divider across the lane says so where it happened: "Compacting the thread's context" with a clock while it runs, then "Compacted the thread's context: 82% full before, 11% after", or "Could not compact the thread's context" with the reason in the server's words. One compaction is one divider, which changes in place. A thread opened again shows the divider of its latest compaction between the turns, and those in them.
- **States:** running / done / failed / stopped (a compaction a Stop or an error ended never reads compacted).
- **Data:** Compact sends `thread/compact/start`, which answers once Native has compacted and sends `thread/compacted {threadId, compaction:{id, throughTurnId, createdAt}}` (`src/agent-relay.mjs:2868-2884`), or fails with a plain reason (`:2872-2878`); the compaction a send runs first is the submission's `compaction` step (WIRE-SUBMIT-02, S1-10b); the thread keeps its latest Native compaction in `providerMeta.nativeCompaction`, with the turn it summarised through (`throughTurnId`) and the recent turns it kept as they were (`retainedTurnIds`) (`src/agent-relay.mjs:2879-2880`), which the timeline thread carries (WIRE-SHAPE-01); a harness's own compaction item, `contextCompaction` (WIRE-SHAPE-02; M2); the classic's one row per compaction (`ui/src/App.jsx:1528-1546`, `:3636-3652`).
- **Rules:**
  - A compaction's divider sits where it happened: after the last turn the thread had when it ran. Read back, that is the last of the turns it kept (`retainedTurnIds`), else the turn it summarised through. For the compaction a send runs first, it is just before that send's message.
  - A failed compaction reads failed with its reason, never compacted; a later end of the same compaction changes the same divider.
  - A compaction is not a turn: it has no fold line and no outcome. One its harness runs in a turn has its divider there, where it happened, which stays as the turn folds and is no step.
  - A turn that holds nothing but a compaction (Codex compacts so, and Grok Build in a turn its own `/compact` opens) has not finished without a reply. Once done, one with no message is its divider alone. One that was stopped or failed keeps its line and says so.
  - A compaction runs until the server says how it ended, however long its harness takes. The window sets it no time limit, and a message that fails meanwhile does not end it.
  - Where the harness can end one between turns (Muse Code), the composer's button is Stop while the person's own Compact runs and the draft is empty (CONV-STOP-01). Stop of a message whose harness compacts first ends that compaction in the harness too, and gives the message back.
  - Of the compactions between turns the server keeps only the latest, so a reopened thread shows only that one's divider, and those that are items of a turn. Going back to a turn before it takes it away.
  - Both shares are read as the context meter reads them (COMPOSER-CONTEXT-01), in tokens where the model's window is not known. The second is the harness's own count, or else what its next request reads, so until then the divider gives the first alone. A harness that says neither leaves both out, and so does one that failed or stopped.
  - The clock counts from the compaction's start on the server. One the window did not see start has none.
  - What a harness writes to shorten the conversation is no part of its reply.
  - From M4 a summary that a harness prepared while it worked (`general.compactAhead`, CONV-LONG-01) has its divider where it was swapped in, without a clock, since nothing waited for it. One that a quiet thread is given by itself stands after its last turn, with "It was quiet for a while." behind its words.
  - A harness without a compaction of its own (Cursor, the Antigravity server before Google's program) goes on in a fresh session that is handed what the thread says (WIRE-ACP-01). The divider stands where the person asked for it, and the next turn says that the conversation goes on in a new session. Only the person's Compact does this: a send never does it by itself, whatever "Compact long threads" says.
- **Checks:**
  - a. Given the person's Compact on a Native thread, then one divider reads "Compacting the thread's context", then "Compacted the thread's context" once `thread/compacted` comes, in place.
  - b. Given a send whose `compaction` step runs, then the divider shows before the person's message and reads compacted before the turn starts.
  - c. Given a compaction the provider refuses, then the divider reads that it could not compact, with the reason in plain words.
  - e. Given a Muse Code thread, when the person presses Stop while its Compact runs, also while its host is still starting, then the divider reads that the compaction stopped, and the next message goes on with the conversation.
  - d. Given a thread of five turns compacted through its third and keeping its fourth and fifth, when it is opened again, then its divider shows after the fifth turn.
  - f. Given a Claude Code turn whose context fills up, then the divider counts the time in that turn while Claude Code compacts and then says how full the context was before and is after, live, folded and after a reload.
  - g. Given an OpenCode turn, 1.x or 2, that OpenCode compacts by itself, then its divider shows where that happened, the reply holds nothing of the summary, and the next step's reading completes the divider.
  - h. Given the person's Compact on a thread 80% full, then the divider reads "80% full before", also after a reload, and names what is left once the next message's request has been read.
  - i. Given the person's Compact on a Cursor thread, then one divider reads compacted at once, the thread keeps its turns, and the next message goes to a new session with what the thread holds; given Google's Antigravity program, then it compacts with its own command in the session it has; given a message sent there behind a nearly full context, and no such command, then the message goes as it is.
- **Test hooks:** `data-tb="conv.compaction"` with `data-tb-state="running|done|failed|stopped"`.
- **Sources:** `src/agent-relay.mjs:2868-2884`; `ui/src/App.jsx:1528-1546`, `:3636-3652`; WIRE-SUBMIT-02, WIRE-COMPACT-01; LEDGER-CONV-33, LEDGER-CONV-43, LEDGER-CONV-68, LEDGER-CONV-69, LEDGER-CONV-73, LEDGER-CONV-74, LEDGER-CONV-156, LEDGER-CONV-182, LEDGER-CONV-185, LEDGER-CONV-239, LEDGER-COMP-77, LEDGER-THREAD-38.

### CONV-CHOICE-01 Where the model or the Thinking level changed

- **Milestone:** M2.
- **What the person sees:** when a message goes to another model or Thinking level than the turn before it ran with, a thin line across the lane right before that message says what holds from there: "From here on: Claude Opus 5.5, Thinking High". It names only what changed, so the person can tell later which answer came from what.
- **States:** none / the model / the level / both.
- **Data:** a turn's `model`, `modelLabel` and `effort` (WIRE-SHAPE-01); of a message on its way, what it was sent with.
- **Rules:**
  - The line shows from the press of Send and stays at its place while the turn starts, runs and ends.
  - It compares with the last turn before it that names a model, whichever harness ran it. A turn that names none, as one the harness began by itself, changes nothing. A level the server does not know on one side is no change.
  - A model that moved in the middle of a turn has a notice there (CONV-NOTICE-01, WIRE-CODEX-03), and no line before that turn's message.
  - The first turn the window holds has no line: what came before it is not known.
- **Checks:**
  - a. Given a thread whose second message goes to another model at Thinking High and whose third goes back to the model's own level, then a line before the second names both and one before the third reads "From here on: Thinking Default", from the press of Send, once the turns ended and after a reload; the first has none.
- **Test hooks:** `data-tb="conv.choice"`.
- **Sources:** `ChoiceRow` in `ui-next/src/conversation/rows.ts`; `addTurn` in `src/agent-thread-store.mjs`; COMPOSER-MODEL-01, COMPOSER-EFFORT-01.

### CONV-REPLACED-01 A replaced attempt

- **Milestone:** M1 (Trebell Native), M2 (a relay harness's call restarted by a steer).
- **What the person sees:** text the person saw that is then replaced folds in its place under one line, "Replaced attempt", with why: the request was sent again, the person steered the turn, Trebell Native went on working, or the turn ended with another answer. Pressing the line shows the replaced text, greyed. A failed or replaced attempt never stands as the turn's answer, while what the model wrote before a tool call stays in view, in its place, as commentary.
- **States:** shown (before the mark comes) / replaced (folded) / opened.
- **Data:** a segment's `superseded {reason}`, `restart`, `steer`, `rejected` or `replaced`, in its `item/completed` or a second `item/completed` of the same id (WIRE-SEGMENT-02, S1-7a); a window whose hello switched `segments` on, as the new UI's does, never gets `item/agentMessage/reset` (WIRE-SEGMENT-02's rule); today the classic's draft leaves the screen (`src/agent-relay.mjs:2066-2069`).
- **Rules:**
  - The fold replaces the segment's row in place, at the same key; rows after it do not move up or down by more than the row's own change of height.
  - The replacing text follows as its own segment (WIRE-SEGMENT-03), so the answer reads below the replaced attempt.
  - A replaced attempt is never copied with the reply, never the answer and never counted as a step.
  - If replacement removes the control holding the keyboard, focus its fold button. Otherwise leave the keyboard alone. An expanded attempt counts at its open height when restoring a reading position.
- **Checks:**
  - a. Given a scripted call that streams "The offsets are counted from" and is then sent again, then its row becomes "Replaced attempt" with the restart's reason, and the call sent again streams into a new row below it.
  - b. Given a final segment replaced by the loop's own reply, then the segment folds as a replaced attempt and the loop's reply shows below it as the answer, live and after a reload.
  - c. Given a Native turn whose commentary "I'll read the parser first." came before a tool call, then that text stays in view after the call, not folded.
  - d. Given the person steering a streaming Native turn, then the cut text folds with the steer's reason and the steered call streams from its first character.
  - e. Given the view partway down an expanded attempt, when the person opens another thread and returns, then the same part of the attempt is in view.
- **Test hooks:** `data-tb="turn.replaced"` with `data-tb-reason="restart|steer|rejected|replaced"` and `aria-expanded`.
- **Sources:** `src/agent-relay.mjs:2066-2069`; `src/native-agent-session.mjs:583-606`, `:926-928`; WIRE-SEGMENT-02, WIRE-SEGMENT-03; LEDGER-CONV-15, LEDGER-CONV-17.

## The live turn

### CONV-LIVE-01 The working line

- **Milestone:** M1 (Trebell Native's send steps and phases), M2 (each harness's start-up steps, S2-1), M4 (a WSL system or a linked computer that is asked first).
- **What the person sees:** right under the person's message, from the press of Send, one line with the working mark and what the turn is doing. Before the turn exists it names the send's step as the server reports it: "Sending" until the first step, then "Waiting for the repository to finish cloning", "Checking the attached files", "Compacting the thread first", "Creating the thread", "Saving a checkpoint", "Reading the repository", "Starting the turn". Once the turn exists it reads "Working" and the turn's clock, "Working 0:42", counted from the server's start time. While a request waits on the person it reads "Waiting for you", the clock running and the mark at rest. After a Stop it reads "Stopping", with a clock counted from the Stop (CONV-STOP-01). On the line's right, muted, the turn's harness, model and access level: "Trebell Native, GPT-5.6, Supervised". Pressing the line folds the turn's work under it, also while the turn runs and before it starts, and pressing it again opens it (CONV-FOLD-01). When the turn ends, the line becomes its fold line in the same place.
- **States:** sending / preparing (a step of the send) / working / waiting on the person / stopping / stop unanswered / ended (the fold line); open / folded by the person.
- **Data:** the send's steps, `trebell/submission/phase` (WIRE-SUBMIT-02; S1-10a, S1-10b); the turn's start, `turn/started` with `startedAtMs` (`src/agent-relay.mjs:2779`), shown through the hello's clock offset (WIRE-HELLO-01); a request of the turn waiting on the person (WIRE-REQUEST-01) and the thread record's `pending` (WIRE-FEED-03); the `stopping` and `stop-unanswered` phases (WIRE-PHASE-02); the turn's `model`, `modelLabel` and `permissionProfile`, stored as it starts (`src/agent-relay.mjs:2771`; WIRE-SHAPE-01); the access levels' names (`permissionModeLabel`, `ui/src/turn-outcome.js:7-11`); the harnesses' names (`ui/src/App.jsx:388`); today the classic draws nothing under the message until a row or text comes (`ui/src/App.jsx:569-571`).
- **Rules:**
  - The line shows in the first frame after the press, and keeps one key from the press until it is the fold line (PRIN-CALM-01).
  - Every step it names is one the server sent; a step not sent (a General chat has no checkpoint) is never named.
  - A message to another harness than Trebell Native asks for its startup progress, and the line names the operation that runs while it waits: checking and launching the harness, connecting, signing in only if asked, loading, resuming or starting a conversation and setting the model. For a new thread these come with the thread's step, for an open one with its turn's. Reuse the send's one line and keep it untimed. A reused session has no invented launch. Unrecognised details leave the ordinary step label alone.
  - From M4 the line of a message to a thread in a WSL system or on a linked computer begins with "Checking dev" while the server asks that place whether it is there (`detail.startup` `check` with `environment`, WIRE-SUBMIT-02, PROJECT-ENV-01).
  - The clock counts from the turn's `startedAtMs` and never from the press: before the turn exists there is no clock. It reads in the running form (PRIN-VOICE-02).
  - The working mark pulses while the turn works, stepped and paused off screen (PRIN-MOTION-01); it rests while the person is waited on.
  - The model reads as the turn's `modelLabel`, else the last part of its `model`; the access level by its name ("Supervised", "Auto-accept edits", "Auto", "Full access", "Read only"); a fact the turn does not carry is left out, never guessed. A turn with a known access level but no model name still shows the harness and access level.
  - A follow-up queued behind the running turn has no working line until its own turn starts; a message steered into the running turn joins that turn (CONV-MSG-01).
  - A new send's line is its own: it never takes an earlier turn's line, fold or state.
  - A press on the line folds or opens the turn's work whatever the turn's state; a choice made while the send waits for its turn holds once the turn starts, and the turn's end keeps it (CONV-FOLD-01).
- **Checks:**
  - a. Given a scripted Native turn whose first token comes after 2 s, when the person sends, then the line shows within 100 ms, and reads "Working 0:01" before any text.
  - b. Given a send in a project whose checkpoint step takes 2 s, then the line reads "Saving a checkpoint" while it runs and "Reading the repository" while the context step runs, each from its event.
  - c. Given a turn whose server start time is 3 s before the page's clock reading when `turn/started` arrives, then the line reads "Working 0:03" at once.
  - d. Given a turn sent with GPT-5.6 at Supervised, then the line's right side reads "Trebell Native, GPT-5.6, Supervised"; the next turn, sent after a model switch, names its own model.
  - e. Given an approval waiting on the person, then the line reads "Waiting for you", its mark does not move, and its clock keeps counting.
  - f. Given one turn from the press to its end, then the element `data-tb="turn.working"` keeps one `data-tb-key`.
  - g. Given a send whose checkpoint step takes 2 s, when the person presses the working line during that step, then once the turn starts its steps and commentary come folded under the line, the line keeps its words and its clock, the live tool line still shows, and when the turn ends it stays folded.
- **Test hooks:** `data-tb="turn.working"` with `data-tb-key`, `data-tb-state="sending|preparing|working|waiting|stopping|unanswered|ended"`, `data-tb-step` (the send's step while preparing) and `aria-expanded`; `data-tb-clock` on its clock; `data-tb-loop` on the mark while it pulses; `data-tb="turn.meta"`.
- **Sources:** `ui/src/App.jsx:388`, `:569-571`; `ui/src/turn-outcome.js:7-11`, `:150`; `src/agent-relay.mjs:2771-2779`; PRIN-LIVE-01; PRIN-CALM-01; WIRE-SUBMIT-02; WIRE-PHASE-01; LEDGER-CONV-31, LEDGER-CONV-39, LEDGER-CONV-245, LEDGER-CONV-254, LEDGER-CONV-264.

### CONV-LIVE-02 The live tool line

- **Milestone:** M1 (Trebell Native's phases and steps), M2 (each harness's start-up steps as phases, S2-1, and its tools), M4 (a page the person has taken over, helpers that go on after the turn, a harness without a word, a network that changed).
- **What the person sees:** at the end of a running turn, below its newest row, one line that says what the turn is doing right now. It shows from the turn's first phase to the turn's end, always in that place and one line high until a Stop goes unanswered; only its words change:
  - while Trebell Native waits on its model: "Calling GPT-5.6" with that call's clock, then "GPT-5.6 is answering" once the call's text or reasoning starts to come (the text itself grows in its own row above);
  - while Native waits to send a call again: the wait, with its countdown (CONV-RETRY-01);
  - while the turn runs its tools: the step that started last among those still open (running or waiting for approval), in the words of that step's row and with its status mark (CONV-STEP-01, CONV-STEP-03), and, when other steps are open beside it, how many: "Read src/parser.mjs and 2 more". Between two steps of the phase, with none open, it names the step that ended last, with its done, failed or stopped mark;
  - while the turn has done nothing yet and its harness says that MCP servers are still starting: "Starting the MCP servers linear, github", one fewer as each is ready;
  - while the only steps open are helpers the agent gave work to, and it writes nothing itself: "Waiting for 2 helpers", with how many are still at work (M2);
  - while the person is asked something and no step is open: "Waiting for you", as the working line says;
  - while a step waits because the person has taken over the page the agent works in: "Waits for you to hand the page back", and a press shows that page (BROWSER-AGENT-01, M4);
  - while a harness other than Trebell Native has not said a word since the message, from one minute on: "No word from Codex yet", with the time since the message (RECOVERY-HARNESS-01, M4);
  - while a harness connects again after a change of network: "The network changed. Codex is connecting again.", and while there is no network at all: "Waiting for the network" (RECOVERY-NETWORK-01, M4);
  - after a Stop, what it named when the Stop came, until the turn ends; once the Stop goes unanswered, the unanswered note with Force stop (CONV-STOP-01).

  The line goes when the turn ends. Each step keeps its own row above it, with its clock and its output; the line is where the eye finds what runs now.

  From M4 it stays, or comes back, while helpers that the harness started go on after the turn's end: "Waiting for 2 helpers", under the last row, with no Stop for a turn. A press leads to Work, at Helpers, and it goes with the last of them (AGENTS-LIST-01).
- **States:** a call waiting / a call answering / a wait / steps open (one, or several) / between steps / waiting for the person / stop unanswered.
- **Data:** the phases `model-call {model, provider, call, startedAtMs}`, `retry-wait`, `working {startedAtMs}`, `stopping` and `stop-unanswered` (WIRE-PHASE-01, WIRE-PHASE-02; S1-7b), from Native's loop (`native.model.requested`, `src/native-agent-loop.mjs:2209`); the turn's items as they start and end (`item/started`, `item/completed`, `src/agent-relay.mjs:2125-2145`; WIRE-SEGMENT-01 for a call's text), with each step's words and status (CONV-STEP-01, CONV-STEP-03); Native runs the read calls that are safe side by side together, 8 at once by default (`parallelLimit`, `src/native-agent-loop.mjs:1524-1525`; `platformToolParallelSafe`, `src/platform-tool-catalog.mjs:60-66`); the `liveTurn` of a thread opened while its turn runs, with its phase and its open items (WIRE-RESUME-01); today a Native call shows only once it has waited 30 s, as a row (`src/agent-relay.mjs:1729-1741`).
- **Rules:**
  - The line is one row for the whole turn: its key is its turn's, from the turn's first phase to its end, and it stays the turn's last row; its words change, its place does not, and it never collapses to nothing while the turn runs (PRIN-CALM-01).
  - For a relay turn with no reported model phase the first tool item gives the line its place. Keep the latest open step and the number of other open steps visible, even when later words arrive, the person folds the work, or the page reloads. Use item order when an original time is missing. A completed step gives way to later text or thought. Do not invent a model call or clock.
  - It is one line high: words that do not fit end with an ellipsis and show whole in its tooltip, as a step's line does (CONV-STEP-01). Only the unanswered note, which comes once and stays until the turn ends, may take more lines.
  - Its words come from the last phase the server sent and the turn's items: during `model-call`, the call, until an item of the turn that started after that phase (a text segment or a reasoning item) is open, then the call answering; during `working`, the steps as above; during `stopping`, what it named before; during `stop-unanswered`, the note. A `working` phase that comes before its first step's `item/started` keeps the words it had until that step starts.
  - The call's clock counts from the phase's `startedAtMs` and goes on while the call answers. During `working` the line has no clock of its own: each running step's row has its own (CONV-STEP-01).
  - The model it names reads as the turn names it when the call is to the turn's model, else as the phase names it.
  - Its mark is the working line's: it pulses while the turn works and rests while a request waits on the person (CONV-LIVE-01).
  - A thread opened while its turn runs shows the line at once, from the `liveTurn`'s phase and open items.
  - A helper that waits for its own approval is not at work, so the line names its step. Where the harness waits by a call of its own (Codex), the call says for how many.
- **Checks:**
  - a. Given a scripted Native call that answers after 3 s with text, then the line reads "Calling GPT-5.6" with a clock counting from the phase's start, and "GPT-5.6 is answering" once the call's text starts to grow in its own row, the clock still counting.
  - b. Given a turn's calls, tools and text from its start to its end, then the element `data-tb="turn.live"` keeps one `data-tb-key`, is the turn's last row and is one line high in every frame from the first phase until the turn ends (no Stop was pressed).
  - c. Given a call that answers with Native's `run` of `npm test`, then during `working` the line reads "npm test" with the running mark and no clock; once the command ends, it reads "npm test" with the done mark until the next phase.
  - d. Given a call that answers with three `read_source` calls that run side by side, the last to start reading `src/parser.mjs`, then the line reads "Read src/parser.mjs and 2 more"; as each of the other two ends, the count goes down.
  - e. Given a write waiting on its approval, then the line names "Write w3.txt" with the status "waiting for approval", and its mark does not move.
  - f. Given a thread opened while a command runs, then the line names that command at once, from the resume.
  - g. Given the turn's end, then the line is gone; given (M4) two helpers of its harness still at work, then it reads "Waiting for 2 helpers" until the last one is done, also after a reload.
  - h. Given a question that waits with no step open, then the line reads "Waiting for you" and its mark does not move; given a card the person may leave (a step Codex's own reviewer refused), then the turn's lines go on saying what the turn does.
  - i. Given a turn with two helpers and a command open, then the line names the step that started last and "2 more"; once the command ends it reads "Waiting for 2 helpers", then "Waiting for 1 helper" as one comes back, and the model's own words again once it writes.
  - j. Given a Codex thread whose two MCP servers are still starting as its first turn runs, then the line names both, then the one that is left, and goes on to the turn's first step once that comes, whether or not the server is ready.
  - k. Given a Claude Code thread's first message, then the live line says that Claude Code starts, then that it starts a new session, and goes on with the reply's first words.
- **Test hooks:** `data-tb="turn.live"` with `data-tb-key`, `data-tb-state="call|answering|retry|starting|servers|step|waiting|unanswered"`, from M4 also `silent` and `network`, `data-tb-step-id` (the item it names, while it names a step) and `data-tb-more` (how many other steps are open); `data-tb-clock` on its clock; `data-tb-loop` on its mark while it pulses.
- **Sources:** `src/native-agent-loop.mjs:1524-1525`, `:2209`; `src/platform-tool-catalog.mjs:60-66`; `src/agent-relay.mjs:1729-1741`, `:2125-2145`; WIRE-PHASE-01; WIRE-PHASE-02; WIRE-RESUME-01; PRIN-CALM-01; LEDGER-CONV-12.

### CONV-LIVE-03 Text and tools as they happen

- **Milestone:** M1 (Trebell Native), M2 (every harness).
- **What the person sees:** the turn's rows come as the work happens, each at the end of the turn above the live tool line: the model's text as it is written, a step from the moment it starts with its clock, a running command's last 6 lines of output under its line as they print, then the step's end. A thin rail runs down the left of the running turn's work with one tick per step: the accent colour while its step runs, ink once done, the failed colour when it failed. Nothing waits for the turn's end. When the turn ends, the rail goes, its count now the fold line's.
- **States:** each row's own; the rail running / gone at the end.
- **Data:** items as they start, grow and end (`item/started`, `item/tool/progress`, `item/completed`, `src/agent-relay.mjs:2125-2145`; WIRE-SHAPE-01); text and output deltas with offsets (WIRE-STREAM-01, WIRE-STREAM-02; S1-8); Native's model calls as segments cut at its tool calls (S1-7a, S1-9); Native's command output while the command runs (S1-12).
- **Rules:**
  - A row appears in the first frame after its item's first frame arrives, and text shows as it arrives, gathered at most one frame (PRIN-LIVE-01).
  - A running command shows its last 6 lines under its line; once it ends they go and its status shows; the whole output is in the opened step (CONV-STEP-02). A connected tool that says how far it is (`progress`) shows its latest words there.
  - The rail has one tick per step of the turn, in order; text, reasoning, notices and waits have none.
  - A row added at the end never moves the rows above it (CONV-STREAM-01).
- **Checks:**
  - a. Given a scripted Native turn that writes text, runs a command printing a line every 500 ms for 2 s, then writes more text, when the person sends, then the first text, the command with its output growing line by line, and the second text show in that order, each before the turn ends.
  - b. Given the same, then the rail has one tick, in the accent colour while the command runs and ink once it is done.
  - c. Given a step that fails, then its tick takes the failed colour and its row reads failed.
- **Test hooks:** `data-tb="turn.rail"` with `data-tb-steps`; `data-tb="rail.tick"` with `data-tb-state="running|done|failed"`; `data-tb="step.tail"`.
- **Sources:** `src/agent-relay.mjs:2125-2145`; PRIN-LIVE-01; PRIN-LOOK-01 (the rail); LEDGER-CONV-5, LEDGER-CONV-14, LEDGER-CONV-44, LEDGER-CONV-199.

### CONV-STOP-01 Stop, Stopping and Force stop

- **Milestone:** M1, M4 (Escape, and the turn's helpers).
- **What the person sees:** from the press of Send until the turn ends, the composer's button is Stop while the draft is empty. Once the person types a draft while the turn runs or the send is on its way, the button is the composer's for that draft (a follow-up, queued or steered in, as 04-composer says), and it is Stop again as soon as the draft is empty; the Stop command (13-keyboard-and-focus) stops the turn whatever the draft holds. Pressed before the turn exists, Stop cancels the send: nothing more is done and the draft comes back to the composer. Pressed while the turn runs, it asks the turn to stop: the button reads "Stopping" and cannot be pressed again, and the working line reads "Stopping" with a clock from the Stop. When the turn ends, the button is Send again. When the turn has not stopped 15 s after the server took the Stop, the live tool line says so, "Trebell Native has not stopped this turn 15 seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again.", with Force stop, which ends the turn stopped. A Stop pressed while the connection to Trebell's server is down says beside the button that it could not stop the turn because the connection is down, and Stop stays ready.
- **States:** stop (the turn running, or the send on its way, and the draft empty) / a draft waiting (the button is 04-composer's) / stopping / stop unanswered (Force stop offered) / force stopping / ended (Send again).
- **Data:** a Stop before the turn exists, `trebell/submission/cancel` (WIRE-SUBMIT-03); a follow-up sent while the turn runs, the submit's `followUp` (`queue` or `steer`, WIRE-SUBMIT-01); the Stop command, `threadStop`, which has no key of its own by default (`ui/src/keybindings.js:7`); a Stop of the running turn, `turn/interrupt`, with its phases `stopping` and `stop-unanswered` and an answer that may say `unanswered` (WIRE-PHASE-02; `src/agent-relay.mjs:2801-2825`, the 15 s `stopConfirmMs` at `:910`); Force stop, `turn/forceStop` (`src/agent-relay.mjs:2826-2831`); the turn's end with `cancelled` (WIRE-PHASE-02); the thread record's `run` `stopping` (WIRE-FEED-03); the socket's state (WIRE-SOCKET-01); today's classic Stop, Stopping and Force stop (`ui/src/App.jsx:1444-1454`, `:5528`) and its unanswered note (`stopUnansweredMessage`, `src/agent-relay.mjs:878-881`).
- **Rules:**
  - The button is Stop only while the draft is empty; with a draft its states and words are 04-composer's. Typing never sends a Stop, and a Stop on its way reads Stopping on the working line whatever the draft holds.
  - One press sends one Stop: a second press, a double click or the Stop key pressed again sends nothing more.
  - A Stop the server refuses says so beside the button, with its reason, and the button is Stop again: the turn runs on, and what is queued behind it still goes once it completes. The note goes with the next press or the turn's end.
  - Stopping is the server's state: the `stopping` phase or the record's `run` `stopping`. A thread left and opened again while its Stop is on its way still reads Stopping, and a press then sends nothing.
  - Force stop shows only once the Stop is unanswered (the `stop-unanswered` phase, or the Stop's answer saying `unanswered`), and one press sends one Force stop.
  - Text a Stop cut off never stands as the turn's answer: it stays where it was, as commentary, and the turn ends stopped without a reply.
  - From M4 Escape in the empty message box is a Stop too (COMPOSER-KEYS-01). Stop ends the turn and the helpers it started, its harness's own and helper threads alike; commands and web servers that run on stay (AGENTS-LIST-01, AGENTS-BACKGROUND-01).
  - Stop acts on the shown thread's turn only. With no turn and no send on its way, it is the Stop of the person's own Compact where the harness can end one (CONV-COMPACT-01).
- **Checks:**
  - a. Given a running Native turn and an empty draft, when the person double clicks Stop, then one `turn/interrupt` is sent, the button reads "Stopping", and the working line reads "Stopping" with a clock from 0:00.
  - b. Given a harness stand-in that ignores the Stop, then 15 s after `stopping` the live tool line shows the unanswered note with Force stop; Force stop sends one `turn/forceStop`, and the turn ends stopped.
  - c. Given a submission whose checkpoint step takes 2 s, when the person presses Stop during it, then one `trebell/submission/cancel` is sent, no turn starts, and the draft is back in the composer.
  - d. Given a Stop on its way, when the person opens another thread and comes back, then the button reads "Stopping", and pressing it sends nothing.
  - e. Given the socket down while a turn runs, when the person presses Stop (by a click, and by Enter on the button), then the note beside it says the connection is down, nothing is sent, and Stop stays ready.
  - f. Given a Native turn stopped while its text streams, then that text stays in view as commentary, and the turn reads stopped with no reply.
  - g. Given a running Native turn, when the person types "Also run the tests", then the button is no longer `data-tb="turn.stop"` and no Stop is sent; when the person clears the draft, the button is Stop again; with the draft typed, the Stop command (bound to a key by the person's own rule, as it has none by default) sends one `turn/interrupt`.
  - h. Given a server that answers `turn/interrupt` with an error, when the person presses Stop, then the note says the turn could not be stopped, with the server's reason, Stop is ready again and the turn runs on.
- **Test hooks:** `data-tb="turn.stop"` with `data-tb-state="stop|stopping"` (present only while the draft is empty); `data-tb="turn.forceStop"`; `data-tb="turn.stopNote"`; `data-tb="turn.working"` with `data-tb-state="stopping|unanswered"`.
- **Sources:** `ui/src/App.jsx:1444-1454`, `:5528`; `ui/src/keybindings.js:7`; `src/agent-relay.mjs:878-881`, `:2801-2831`; WIRE-PHASE-02; WIRE-SUBMIT-01; WIRE-SUBMIT-03; LEDGER-CONV-16, LEDGER-CONV-32, LEDGER-CONV-35, LEDGER-CONV-47.

## Streaming

### CONV-STREAM-01 Text grows in place, block by block

- **Milestone:** M1.
- **What the person sees:** streaming text grows at the end of its row, and the rows above it stay where they are. As the model finishes a block (a paragraph, a list, a table, a code block), the block is drawn once and stays as drawn; only the open block at the end changes as text arrives, and each new block fades in once. A reply already shown never animates again: not after a thread switch, a scroll that draws it again, the turn's end or a reload. The finished reply looks exactly as its last streamed frame did.
- **States:** streaming (finished blocks and an open tail) / finished.
- **Data:** text deltas with offsets (WIRE-STREAM-01, S1-8) applied by the offset rule (WIRE-RESYNC-01); the store writes streamed text at most once a frame per item (U1-5; the classic's `ui/src/text-frame-buffer.js:1-30`); the classic's block splitter and streaming renderer (`ui/src/markdown-blocks.js:1-68`, `ui/src/components/ChatMarkdown.jsx:86-106`), carried over with their tests (U1-8).
- **Rules:**
  - A delta redraws only its own row, at most once a frame (PERF-P1), and finished blocks are parsed once and kept (PERF-P2).
  - A block counts as finished only once a blank line and the next block's whole first line have arrived. Text that ties blocks together (a link or footnote definition) draws the whole text again, as the classic does.
  - At every delta the text shows exactly as the whole text so far would.
  - A new block fades in once, over 200 ms; under reduced motion it does not (PRIN-MOTION-01).
  - The turn's end draws nothing again: no row jumps or flashes as the open text becomes the finished reply.
  - While "Cover private details" is on, the last word of a growing text is not drawn until it is whole, so nothing shows before its bar (SETTINGS-PRIVATE-01, M3).
- **Checks:**
  - a. Given a 40-turn thread at its end and a reply streaming 24 characters 32 times a second for 4 s, then no row above the streaming row changes its distance from the top of the conversation's content.
  - b. Given a reply of three paragraphs streamed, then each paragraph, once finished, keeps its element until the turn ends, and the fade ran once for each.
  - c. Given a finished reply, when the person opens another thread and comes back, then no animation runs on its blocks.
  - d. Given the turn's end, then the reply's HTML equals the last streamed HTML.
- **Test hooks:** `data-tb="md.block"` with `data-tb-state="open|finished"`; `window.__tbPerf.rowRenders` and `window.__tbPerf.markdownParses` (16-performance).
- **Sources:** `ui/src/text-frame-buffer.js:1-30`; `ui/src/markdown-blocks.js:1-68`; `ui/src/components/ChatMarkdown.jsx:86-106`; PRIN-CALM-01; PERF-P1; PERF-P2; LEDGER-CONV-2, LEDGER-CONV-14, LEDGER-CONV-206.

## Catching up

### CONV-SYNC-01 A missing piece: the item read again

- **Milestone:** M1.
- **What the person sees:** nothing out of place. Streamed text and output never show a piece twice, out of order or with a gap. When a piece is missing (a delta lands past what the window holds), the row keeps what it shows, the window reads that item again, and the row goes on from the server's copy; a delta the window already has changes nothing.
- **States:** in step / reading again (later pieces held) / out of date (a thread not shown).
- **Data:** the offset rule (WIRE-RESYNC-01); `trebell/item/read` (WIRE-READ-01, S1-8); the adapter holds an item's later deltas while it reads it and marks each thread in step, reading or out of date (U1-5); the classic's rule for Native's drafts (`ui/src/assistant-stream-sync.js:7-17`).
- **Rules:**
  - While its item is read again, a row keeps showing what it held, with no mark of its own.
  - The read's text replaces the row's in one frame; the held pieces then apply by the offset rule.
  - The same holds for a reasoning part and a command's output.
- **Checks:**
  - a. Given an item holding 10 characters, when a delta at 14 arrives and then one at 23, then one `trebell/item/read` is sent, the row shows its 10 characters until the answer, and then the server's text with the held pieces, each character once.
  - b. Given an item holding 10 characters, when a delta at 4 with 6 characters arrives, then the row does not change and nothing is read.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-sync="current|reading"`; the frame player of the gallery (U1-5).
- **Sources:** `ui/src/assistant-stream-sync.js:7-17`; WIRE-RESYNC-01; WIRE-READ-01; LEDGER-CONV-184.

### CONV-SYNC-02 After a reconnect

- **Milestone:** M1.
- **What the person sees:** when the connection to Trebell's server drops, the conversation stays as it was, the notices lane says so (LAYOUT-NOTICES-01) and the composer keeps its draft. Once the connection is back, the window reads the shown thread again before it shows anything new: the running turn's text and steps carry on from where they are, each character once, and a turn that ended meanwhile shows its end.
- **States:** connected / dropped / reconnecting / reading again / caught up.
- **Data:** the reads after a reconnect and the frames held until they answer (WIRE-RESYNC-02); the timeline resume with `liveTurn` (WIRE-RESUME-01); at a drop the adapter marks every thread it holds out of date and reads the shown one first (U1-5).
- **Rules:**
  - Rows shown before the drop keep their keys and places through the drop and the reads; a row the read brings back unchanged does not draw again.
  - A step that ended while the window was away shows its end; the working line's clock goes on from the server's start time, not from the reconnect.
- **Checks:**
  - a. Given a scripted Native turn streaming, when the server closes the window's socket and the window reconnects, then the reply's text on screen equals the server's, each character once.
  - b. Given a turn that ended while the socket was down, when the window reconnects, then the turn shows its fold line, and the composer shows Send.
  - c. Given the drop and the reconnect, then the rows shown before them keep their `data-tb-row-id`s and were not drawn again.
- **Test hooks:** `data-tb="notice"` with `data-tb-kind="connection"` (LAYOUT-NOTICES-01); `data-tb-row-id`; `window.__tbPerf.rowRenders`.
- **Sources:** WIRE-RESYNC-02; WIRE-RESUME-01; LEDGER-CONV-44.

### CONV-SYNC-03 Opening a thread whose turn runs

- **Milestone:** M1.
- **What the person sees:** a thread opened while its turn runs (from the sidebar, after a reload, or a turn another window started) shows that turn as it is: every item so far in order, the open text so far, the working line with the turn's clock and the live tool line with its phase, then every later character once, through the turn's end. Nothing stale shows: text replaced meanwhile shows folded as a replaced attempt, and the final reply shows once. Going to another thread and back while the turn runs leaves it as it was, still growing.
- **States:** opening / showing the running turn / caught up.
- **Data:** `thread/resume` with `liveTurn` (WIRE-RESUME-01, S1-8; the relay's resume, `src/agent-relay.mjs:2373-2393`, which today adds only the merged reply so far, `trebellLiveReply`, `:2388`); its pages (WIRE-HISTORY-01); the adapter marks a thread out of date and does not read it again by itself, so the conversation asks for the read when it shows that thread (U1-5).
- **Rules:**
  - A thread shows its running turn the way it showed live (PRIN-LIVE-01).
  - An open step can recover its original start and its output independently. The next output goes on from the displayed text, not from when the thread reopened.
  - Whenever the shown thread's copy turns out of date (a held piece that still does not fit after its read), the thread is read again at once, so no gap or notice of it stays.
  - What happens to the thread's turns while it opens shows once, as it is: a turn that ended meanwhile reads ended, with its measured time, and one that began runs, with every item it has. A turn that goes on under its id after a restart keeps the steps it had (LEDGER-THREAD-29).
  - A thread kept in the cache shows its cached rows at once and catches up from the read in place (CONV-HISTORY-02).
- **Checks:**
  - a. Given a scripted Native turn half done, when a window opens its thread, then it shows every item so far in order, and then every later character once.
  - b. Given a turn running a command, when the person opens another thread while the command runs and comes back, then the same items show in the same order, with the text and output so far.
  - c. Given the shown thread marked out of date while its turn runs, then the window reads the thread again within one frame, and its rows match the server's.
  - d. Given a segment replaced while its thread was not shown, when the thread shows, then that segment shows folded as a replaced attempt.
  - e. Given a Native command still printing, when a fresh window opens it, the line shows its last six lines and original clock. Opening the step shows every retained line once; Stop keeps the partial output. See `ui-next/e2e/live-command.spec.js`.
  - f. Given a thread whose turn ends, whose next turn starts, whose queued message starts a turn, or whose cut turn starts again, each between the window's request and its answer, then each shows once as it is, and with no turn running the next message starts one.
- **Test hooks:** `data-tb="lane.opening"` (LAYOUT-LOADING-01); `data-tb="turn.item"`.
- **Sources:** `src/agent-relay.mjs:2373-2393`; WIRE-RESUME-01; PRIN-LIVE-01; LEDGER-CONV-17, LEDGER-CONV-19, LEDGER-CONV-30, LEDGER-CONV-44.

## The end of a turn

### CONV-FOLD-01 The fold line

- **Milestone:** M1, M4 (the steps of an earlier turn come as it is opened).
- **What the person sees:** when a turn ends, its working line becomes its fold line in the same place under the person's message, and the turn's work folds under it, leaving in view what CONV-FOLD-02 keeps. The line says how the turn ended, how long it took and how many steps it made: "Finished in 3m 4s, 9 steps", "Stopped in 52s, 4 steps", "Failed in 1m 2s, 3 steps", with no count for a turn of no steps ("Finished in 4s"); when steps failed, a mark beside it says how many ("1 failed"). Its right side keeps the turn's harness, model and access level. Pressing the line opens the turn's work in place, in order, runs of steps grouped (CONV-GROUP-01); pressing it again folds it. The person can fold or open a turn this way at any time, also while it runs and before it starts, through its working line (CONV-LIVE-01), and the turn keeps the person's choice. A stopped turn does not fold at its end: it stays open as it was while it is the thread's newest turn, live, after a reload and when the thread is opened again, and it folds once the person sends the thread's next message, or once a newer turn starts that another window sent. Every other stored turn opens folded under its own line, the same after a reload.
- **States:** folded / opened / stopped and still open (the thread's newest turn) / folded or opened by the person.
- **Data:** the turn's end, `turn/completed` with `status` (`completed`, `failed`, `cancelled`), `durationMs` and `completedAt` (WIRE-PHASE-02; stored by `finishTurn`, `src/agent-thread-store.mjs:341-348`, its duration from the turn's start, `:13-17`); a stored turn's status and `durationMs` in its page (WIRE-HISTORY-01); which turn is the thread's newest, from the order of its pages and the live frames (WIRE-HISTORY-01, WIRE-RESUME-01), and a send on its way (WIRE-SUBMIT-01); the turn's steps (CONV-STEP-01); the person's choices, kept by the window for each thread while the page is open (CONV-SCROLL-04), as the classic keeps a card the person opened or closed under its thread and turn (`ui/src/components/TurnActivityCard.jsx:11-17`, `:26-31`); the classic's durations and outcomes (`formatTurnDuration` and `turnOutcomePill`, `ui/src/turn-outcome.js:127-147`) and its card's step count (`ui/src/turn-activity.js:117-120`).
- **Rules:**
  - A turn folds by itself once, when it ends, and only if it completed or failed (PRIN-CALM-01): a stopped turn stays open while it is the thread's newest, as above. No turn opens by itself, and while a sent message waits for its turn every earlier turn is folded unless the person opened it.
  - A press on a turn's line folds or opens its work whatever the turn's state, and the turn keeps that choice: its end, a newer send and a read of its rows again never undo it. A choice made while the send waits for its turn holds once the turn starts. Choices last while the page is open; after a reload every turn starts from the rules above.
  - While a turn the person folded runs, its new rows come folded, and what stays in view is CONV-FOLD-02's, with the live tool line.
  - The duration is the server's `durationMs` in the finished form (PRIN-VOICE-02). A turn with no measured duration (`durationMs` missing or 0, as an imported turn has) reads without a time: "Finished, 9 steps".
  - The step count counts the turn's tool steps of every status; text, reasoning, notices and waits are not steps. Failed steps are those that read failed (CONV-STEP-03): declined, not allowed and not run are not.
  - A later end of the same turn (the server ran it again after a restart) changes the line to that end; the same end come again changes nothing.
  - A turn whose steps the rule of Storage deleted (`stepsRemoved`, WIRE-SHAPE-01) keeps its line with the count it had. Opened, it holds what is left and one line: "Its 9 steps were deleted on 24 Dec to save space." (SETTINGS-STORAGE-01, M3).
  - What stays in view under a folded line is CONV-FOLD-02's.
  - From M4 the steps of a turn that ended before the thread was opened are read as its line is pressed (S4-4, PERF-P8). They stand there within 100 ms of the answer; from 200 ms on the line says "Reading its steps" in the place of its count, and steps that cannot be read say "Could not read its steps." with the reason and Retry under the line. The count, the failures and the time are the line's own from the start. A turn that was opened once stays loaded while the thread is kept.
- **Checks:**
  - a. Given a Native turn that completed in 184,310 ms with 9 steps, then its line reads "Finished in 3m 4s, 9 steps" and its steps are hidden; pressing the line shows them in order, and pressing it again hides them.
  - b. Given a turn stopped after 52 s with 4 steps, the thread's newest, then its line reads "Stopped in 52s, 4 steps" and its rows stay in view, also after a reload; when the person sends the thread's next message, it folds before that message's turn starts.
  - c. Given an imported turn with `durationMs` 0 and 2 steps, then its line reads "Finished, 2 steps".
  - d. Given a thread of 3 completed turns, when it opens, then each turn shows folded under its own line, and a reload shows the same.
  - e. Given a turn of 184,310 ms with 9 steps of which one failed and one was declined, then its line reads "Finished in 3m 4s, 9 steps" with the mark "1 failed" beside it.
  - f. Given a turn's end, then its fold line is the element that was its working line (the same `data-tb-key`).
  - g. Given a running turn whose working line the person presses, then the steps that come next come folded, and when the turn completes it stays folded; given a running turn the person folds and then opens again, when it completes, then it stays open.
  - h. Given a finished turn the person opened, when the person sends the thread's next message and that turn ends, then the earlier turn is still open.
  - i. (M4) Given an earlier turn of nine steps in a thread that was just opened, then its line reads "Finished in 3m 4s, 9 steps" before anything of them is loaded; pressed, one request goes and nine steps stand there in their order; given that request refused, then the line stays open with the reason and Retry.
- **Test hooks:** `data-tb="turn.working"` with `data-tb-state="ended"`, `data-tb-outcome="finished|stopped|failed"`, `data-tb-steps`, `data-tb-failed` and `aria-expanded`, from M4 `data-tb-loaded="folded|loading|full"`; `data-tb="turn.stepsRemoved"`.
- **Sources:** `src/agent-thread-store.mjs:13-17`, `:341-348`; `ui/src/turn-outcome.js:127-147`; `ui/src/turn-activity.js:117-131`; `ui/src/components/TurnActivityCard.jsx:11-31`; LEDGER-CONV-19, LEDGER-CONV-26, LEDGER-CONV-28, LEDGER-CONV-29, LEDGER-CONV-31, LEDGER-CONV-141, LEDGER-CONV-238, LEDGER-CONV-240, LEDGER-CONV-243, LEDGER-CONV-244, LEDGER-CONV-250, LEDGER-CONV-254.

### CONV-FOLD-02 What stays in view after the fold

- **Milestone:** M1, M4 (a page the agent showed, a small app).
- **What the person sees:** under a folded turn's line these stay in view, each in its place in the turn: every message the person sent in the turn (the first above the line, any steered in below it); its notices: the context line, warnings and a handoff (CONV-NOTICE-01); its requests: an answered request's line, and the warning for a form that cannot be shown (CONV-REQ-01); its failed steps, each on its own line (CONV-STEP-03); the final reply; a plan the harness proposed (CONV-PROPOSAL-01); from M4 a page the agent showed and a small app (CONV-EMBED-01, CONV-APP-01); the turn's error or end line (CONV-ERROR-01); and what the turn did to files (CONV-CHANGES-01). Everything else folds: commentary (a reply a restart cut off with it), reasoning, the steps that did not fail, and replaced attempts. A turn with no reply shows its error or end line where the reply would be. A running turn the person folded also keeps its live tool line and any request still waiting in view.
- **States:** as CONV-FOLD-01.
- **Data:** the items' kinds, phases and statuses (WIRE-SHAPE-02, WIRE-SEGMENT-01; CONV-STEP-03); the turn's answer, its one final segment that is not superseded, or its `agentMessage` reply for a turn without segments (WIRE-SEGMENT-03); an answered request's line (CONV-REQ-01).
- **Rules:**
  - What stays in view is decided by each row's kind and status alone, so it is the same live, after a reload and in every window.
  - Folding moves nothing that stays in view relative to the rest of it, and the view keeps the row being read in place (CONV-SCROLL-01).
  - Opening a fold draws the hidden rows in their places between the rows that stayed.
- **Checks:**
  - a. Given a finished turn with its context line, commentary, 3 steps that went through, a reasoning item and a final reply, then after the fold only the message, the fold line, the context line and the final reply show.
  - b. Given a failed turn with 2 steps that went through and no reply, then after the fold the message, the fold line and the error line show.
  - c. Given a turn with a message steered in, then after the fold that message shows under the fold line, before the final reply.
  - d. Given a turn whose checkpoint step failed, then its warning shows after the fold.
  - e. Given a finished turn of 4 steps whose third, a command, failed, then after the fold the failed command shows on its own line between the rows that stayed around it, and the 3 other steps do not.
  - f. Given a turn in which the person allowed a write's approval, then after the fold the request's answered line shows, and the write's step does not.
- **Test hooks:** the rows' own (`data-tb="turn.item"`, `data-tb="turn.error"`, `data-tb="turn.notice"`, `data-tb="turn.request"`); a test counts the rows drawn.
- **Sources:** WIRE-SEGMENT-03; CONV-STEP-03; CONV-NOTICE-01; CONV-REQ-01; LEDGER-CONV-26, LEDGER-CONV-40, LEDGER-CONV-246, LEDGER-CONV-247.

### CONV-PROPOSAL-01 A plan the agent proposes

- **Milestone:** M2 (Codex, Claude Code, Cursor, Grok Build), M4 (Quote and Fork).
- **What the person sees:** when a harness proposes a plan and leaves it to the person, the plan stands in a card of its own in the turn, named "Proposed plan", apart from the words before and after it. It grows as it is written. Under a finished one: Copy; Save as a file; Add to the project, which writes it into the project's `plans` folder and says where; Answer a point, a list of the plan's headings and entries, each of which goes into the message box as a quote to write under; and, once the turn has ended, its time. A long plan is whole while it is in the thread's newest turn. Behind a later turn it folds to its beginning, with Show all of it. While a thread ends with such a plan, the empty message box's button reads "Carry it out": a press sends "Carry out the plan." as the person's message, out of the harness's Plan mode.
- **States:** growing / whole / folded to its beginning; not added / being added / added, with its path / not added, with why.
- **Data:** Codex's `plan` item; a `textSegment` with `plan` (WIRE-SEGMENT-01) in the other harnesses; the thread's folder and environment; `PUT /api/workspace/file` with no version, which never writes over a file; the submit (WIRE-SUBMIT-01).
- **Rules:**
  - A plan the harness keeps for its own work is CONV-PLAN-01's. Trebell's own words in place of a plan the harness never wrote are no plan.
  - The card stays in view when its turn folds, and a turn that ended with a plan is not one without a reply.
  - The file is named after the plan's first heading. The same plan added again is the file that is there; another plan of that name, or one the person has changed since, gets a number.
  - Answer a point adds after what the message box holds, gives it the keyboard and sends nothing. From M4 Quote and Fork stand in the card's row too, and words marked in a plan can be quoted (CONV-QUOTE-01, CONV-FORK-01).
  - Carry it out shows only behind the thread's last turn, when that turn ended by itself and did nothing after the plan, with a model to send with. Anything typed or attached makes the button Send again, and Enter in the empty box does nothing.
  - The person's own press on a long plan holds while the page is open.
- **Checks:**
  - a. Given a plan proposed after some words and followed by others, then the card holds the plan alone, the words before it fold with the turn's work, and it is the same after a reload, in each of the four harnesses.
  - b. Given a finished plan, then Copy gives its Markdown, Save as a file gives a `.md` file of it, and Add to the project writes it once and never over a file the person has changed.
  - c. Given "Two things." in the message box, when the person answers a point, then the box holds both, with the keyboard after the quote.
  - d. Given a plan written in Plan mode, when the person presses Carry it out, then the harness gets "Carry out the plan." outside Plan mode, and the button does not come back once the work is done.
  - e. Given a plan of forty steps, then it is whole until a later turn, folds behind it, and opens on a press.
- **Test hooks:** `data-tb="plan.proposal"` with `data-tb-state="whole|folded"`; `plan.more`; `plan.save`; `plan.add` with `data-tb-state="idle|adding|added|failed"`; `plan.answer`; `plan.point`; `plan.note`; `data-tb="turn.carryOut"`; `reply.actions`, `reply.copy` and `reply.time` as in CONV-REPLY-01.
- **Sources:** P-014; `src/claude-agent-session.mjs` (`ExitPlanMode`); `src/acp-agent-session.mjs` (`cursor/create_plan`, `x.ai/exit_plan_mode`); `tests/harness-proposals.test.mjs`, `ui-next/src/conversation/proposed-plan.test.ts`, `ui-next/e2e/proposed-plans.spec.js`.

### CONV-REPLY-01 The final reply's actions

- **Milestone:** M1 (Copy and the time), M4 (Fork and Quote).
- **What the person sees:** under the final reply of a turn that has ended, a quiet row of actions: Copy, which copies the reply's text as Markdown ("Copied" for 1.5 s, or "Copy failed" when the clipboard refuses), and the time the turn ended as a time of day, with the date when it was not today, whose tooltip holds the full date and time. From M4 the row reads Copy, Fork (a new thread from here, CONV-FORK-01), Quote (CONV-QUOTE-01), then the time, and in a fork also "Bring it back". It shows with the pointer or the keyboard on the reply, and at the thread's last reply always.
- **States:** idle / copied / copy refused.
- **Data:** the reply's text (CONV-TEXT-01; WIRE-SEGMENT-03); the turn's `completedAt` (`src/agent-thread-store.mjs:341-348`); copying through the Clipboard API, else the older copy command (`ui/src/clipboard.js:1-20`).
- **Rules:**
  - Copy copies the reply alone: no commentary, replaced attempts, steps or meta.
  - From M4 there is one Quote: with words marked in this reply it takes those, with none the reply as a whole.
  - The row shows only for a final reply, once its turn has ended.
  - Copy gives the keyboard back to its button.
- **Checks:**
  - a. Given a finished turn whose final reply is "The offsets now count from the start of the line.", when the person presses Copy, then the clipboard holds that text and the button reads "Copied" for 1.5 s.
  - b. Given a turn that ended today, then its time reads as a time of day the way the person's region writes it (SETTINGS-TIME-01), and its tooltip as the full date and time.
  - c. Given a running turn, then no reply actions show.
  - d. Given an answer left in view through local midnight, then its time gains the date without waiting for new text. Its full tooltip is unchanged.
  - e. Given (M4) words marked in a reply, when Quote in its row is pressed, then those words are quoted; with nothing marked, the whole of it.
- **Test hooks:** `data-tb="reply.actions"`; `data-tb="reply.copy"` with `data-tb-state="idle|copied|refused"`; `data-tb="reply.time"` with `datetime`; from M4 `data-tb="reply.fork"`, `data-tb="reply.quote"`, `data-tb="reply.bringBack"`.
- **Sources:** `ui/src/clipboard.js:1-20`; `src/agent-thread-store.mjs:341-348`; LEDGER-CONV-189.

### CONV-END-01 The lines at the thread's end

- **Milestone:** M4.
- **What the person sees:** under the last row of a thread stand the things that hold for the thread as a whole, a line each, in this order:

  | Line | There while | Its words and buttons |
  |---|---|---|
  | In the background | something goes on after its turn | AGENTS-BACKGROUND-01 |
  | The goal | the thread has one | GOAL-FOLLOW-01 |
  | Its pull requests | all of them are merged or closed | the line of GIT-NEXT-01, one for each, three at most and "2 more", which opens Git |
  | Put away | the thread is settled, snoozed or archived, or woke before its time and nothing was sent since | SIDEBAR-AWAY-01, SIDEBAR-SNOOZE-01 |

  A line is its mark, its words and at most two buttons. They scroll with the conversation, and nothing of them is pinned: over the message box stand the running turn's plan and the queue alone (CONV-PLAN-01, COMPOSER-QUEUE-01).
- **States:** none / one or more. Each line's are its item's.
- **Data:** the thread's record and the pushes the items name. The window works nothing out itself (PRIN-THIN-01).
- **Rules:**
  - The lines are no rows of a turn: they count in no fold line and are not new content for the button to the end (CONV-SCROLL-02), and no copy or file of the conversation has them.
  - Every value of Steps shown leaves them there (CONV-VIS-01).
  - While a turn runs they stand under its live tool line, and one that comes or goes keeps the end in view for a view that follows it (CONV-SCROLL-01). Under the pointer or the keyboard a line stays until they have left.
  - A line takes one line: its words are cut, whole in the tooltip, before its buttons are. At 480 px the second button goes into a menu.
  - A screen reader finds them as a list named "About this thread", and a line that comes is read out once.
- **Checks:**
  - a. Given a thread with a web server that runs on, a goal at work and two merged pull requests, then four lines stand under its last reply in that order, and none after a reload is missing.
  - b. Given the person at the end of the thread and a program that ends, then its line goes and the last reply stays wholly in view.
  - c. Given Replies only, then the lines are there.
  - d. Given a thread with nothing of it, then nothing stands there.
- **Test hooks:** `data-tb="conv.end"`; `data-tb="conv.endLine"` with `data-tb-line="background|goal|pulls|away"`.
- **Sources:** none in the classic, which has these in Runtime, Goal and Source control; AGENTS-BACKGROUND-01; GOAL-FOLLOW-01; GIT-NEXT-01; SIDEBAR-AWAY-01.

## Going on from a message or a reply

### CONV-EDIT-01 Edit from here

- **Milestone:** M4.
- **What the person sees:** under each of their messages that began a turn stands "Edit from here". It goes back to before that message, so that they can put it another way. CHECKPOINT-BACK-01 asks its one question first, does the act and says what came of it. This item says where it begins and what comes back.

  Once it is done, the message's words and all that went along stand in the message box, with the keyboard behind the last word: files, long pastes, quotes, remarks and every other chip as they were (COMPOSER-CHIP-01). A draft that was there stays, under the message and after an empty line, with its own files behind the message's. Messages that were sent into that turn come back too, each as a paragraph of its own after the first one.

  A turn that Claude Code did not begin, because it cannot leave its Plan mode while something it started still runs, says so, and has "Edit from here" beside its words: that ends what runs there, and the message can be sent again.
- **States:** offered / off, with why / asked (CHECKPOINT-BACK-01) / going back / back in the message box / refused, with the draft as it was.
- **Data:** the message as the thread keeps it, with its parts and their `about` (S4-113), put before the draft as a message that failed is (`withDraftBack`, `ui-next/src/composer/sent-drafts.ts`); the act, `trebell/thread/back` (S4-46, WIRE-BACK-01). The classic puts the words back with their files and keeps the draft under them (`editFromHere`, `ui/src/turn-support.js:785-833`). The refusal in Plan mode, `CLAUDE_PLAN_STUCK` (`src/claude-agent-session.mjs:51`), comes from S4-113 on with the code `plan-stuck` on the turn's error, so the window needs none of its words.
- **Rules:**
  - The words and chips stand in the draft before the request leaves, and go from it again when it is refused, so a reload or a lost connection in the middle loses neither (CHECKPOINT-BACK-01).
  - It is off while a turn of the thread runs, "Wait for the turn to end, or stop it.", and where the harness cannot go back, with CHECKPOINT-BACK-01's sentence, whose way out, Fork, stands beside it.
  - It stands neither at a message sent into a turn nor at one that somebody else wrote (CONV-MSG-01): their words never come into the message box as the person's own.
  - The model, Thinking and access level stay as the message box shows them.
  - Of more than 100 files, those that do not fit are put aside as a draft of their own (COMPOSER-ASIDE-01), and the note line says "{count} files did not fit and are put aside."
  - A file that is not there any more comes back as a chip that says so and can be taken off (COMPOSER-ATTACH-01). A key that went as a tag comes back as its tag (COMPOSER-SECRET-01). Where a part of the words was covered as a key when they were stored, the note line says "A part of this message was covered as a key. Put it in again if it is needed."
  - The message that is edited and sent is a new one. What was sent stays in Earlier messages for as long as the thread shows (COMPOSER-HISTORY-01).
- **Checks:**
  - a. Given a message with `log.txt`, a quote and a remark, and "Three things." typed in the message box, when the person goes back to it, then the box holds the message, an empty line and "Three things.", the three chips stand over it, and the keyboard is behind the message's last word (LEDGER-CONV-120, LEDGER-CONV-4).
  - b. Given a turn that runs, then Edit from here is off with the sentence, and pressing it asks nothing.
  - c. Given a turn into which "Also the docs" was sent, when the person goes back to before it, then both messages are in the message box, the second as a paragraph of its own.
  - d. Given Claude Code refusing a message because it is stuck in Plan mode while a watcher runs, then the refusal stands in the thread with "Edit from here"; pressed and confirmed, the watcher has ended, the words are in the message box, and sending them starts a turn (LEDGER-CONV-59).
  - e. Given a draft with 60 files and a message with 50, then the message's 50 and 50 of the draft's stand there, and the other 10 are put aside, said in the note line.
  - f. Given the request refused, then the message box is as it was before the press.
- **Test hooks:** `data-tb="message.edit"` with `data-tb-state="ready|off"` and `data-tb-why`; `data-tb="turn.error"` with `data-tb-code="plan-stuck"` on the refusal; the rest are CHECKPOINT-BACK-01's.
- **Sources:** `ui/src/turn-support.js:785-833`; `ui/src/edit-from-here.js`; `ui/src/App.jsx:603`; `ui-next/src/composer/sent-drafts.ts`; `src/claude-agent-session.mjs:46-51`; CHECKPOINT-BACK-01; COMPOSER-SENT-01; LEDGER-CONV-4, LEDGER-CONV-59, LEDGER-CONV-120.

### CONV-FORK-01 A new thread from here

- **Milestone:** M4.
- **What the person sees:** "Fork" under a reply starts a second thread that knows everything up to that reply, to try another way while the first one stays as it is. It opens at once with the keyboard in its message box. `/fork` does the same from the thread's last finished reply, and so does Fork thread in the menu (SIDEBAR-FORK-01).

  A fork begins with one line over its first message: "Fork of “Fix the parser”, from its reply of 14:02", a press on which opens that thread at that reply. While it works in the same folder the line goes on: "It works in the same folder. The files are as they are now.", with "Give it a worktree" (WORKTREE-MOVE-01), off with why in a folder without Git. A thread that a helper works in begins the same way, whether an agent or the person started it: "Started by “Fix the parser”". In Overview, Related names the thread it came from and its own forks.

  **Bringing back what it found.** Under a fork's replies stands, after Quote, "Bring it back": one press puts that reply into the message box of the thread it came from, as a chip that says which fork found it. The toast says "It is in the message of “Fix the parser”.", with "Open the thread". The agent there knows it with the person's next message.
- **States:** offered / forking / the fork open / refused, with why under the button. The first line: the thread is there / it is archived / it is gone ("Fork of a thread that was deleted").
- **Data:** S4-110. Today a thread is forked whole, and not while a turn runs (`thread/fork`, `src/agent-relay.mjs:3836-3872`; `fork`, `src/codex-threads.mjs:684-695`). One request, for every harness:

  ```
  → {"id":81,"method":"trebell/thread/fork","params":{"threadId":"th-41","turnId":"tu-7","kind":"fork","clientId":"fk-3"}}
  ← {"id":81,"result":{"threadId":"th-58","turns":3,"by":"harness"}}
  ← {"id":81,"error":{"code":-32000,"message":"Claude Code made no copy of this conversation: …","data":{"reason":"refused"}}}
  ```

  `turnId` null is the last turn that has ended. `by` is `harness`, a copy of the harness's own, or `handed`, a new session that is handed the turns with its first message (`threadHistoryHandoff`, `src/thread-history-handoff.mjs`). `data.reason` is `no-turn`, `refused` or `not-connected`. The same `clientId` sent again, as after a dropped connection, is answered with the thread it made.

  | Harness | From its last reply | From an earlier one |
  |---|---|---|
  | Trebell Native | a copy of its record | the same, cut after that turn, with its summary where that covers no later turn |
  | Codex | Codex's `thread/fork` | the same, and the copy goes back to that turn, as CHECKPOINT-BACK-01 has it |
  | Claude Code | the next message goes on in a copy of its session | the copy ends with that reply (`resumeSessionAt`) |
  | OpenCode | its own copy | its own copy up to the message after that reply |
  | Cursor, Grok Build, Antigravity | their own copy where the session says it can, else handed over | handed over |
  | Muse Code, one the person added | handed over | handed over |

  So every harness can fork from any reply: `fork` in PANEL-HARNESS-01's table is `fresh` where it was "no" or "itself" and the session cannot. The thread's record gains `from`, `{"kind":"fork","threadId":"th-41","turnId":"tu-7"}` (WIRE-FEED-03), and the thread as a window reads it (WIRE-SHAPE-01) also `from.title` and `forks`, `[{"threadId":"th-58","title":"…","turnId":"tu-7"}]`, the 50 newest. A window that shows the thread hears of a change to them by `trebell/thread/facts` (WIRE-THREAD-01).

  What comes back is a chip of the kind `quote` (CONV-QUOTE-01) with the whole reply in it, since the agent there has never seen it:

  ```
  Assistant response citation
  Thread: Fix the parser (fork)
  Message: assistant-tu-12
  From a fork of this conversation, made after its reply of 2026-12-24 14:02.

  Tabs count as one column. Counting from the start of the line needs no table.
  ```
- **Rules:**
  - The fork takes the thread's own model, access level, profile and folder as they are, whatever a message box shows (PRIN-THIN-01), and is named like it, with "(fork)". A fork of a General chat is one too; its first line ends after the reply's time, since there is no folder to speak of.
  - A fork is made while a turn runs too, from any turn that has ended. The running turn is no part of it. A copy that would need the harness's session while that is at work is handed over instead.
  - The conversation goes back, the files do not: they are as they are now in either thread. Where a checkpoint of that turn is kept, the first line's menu has "Put its files as they were then", offered once the fork works in a worktree of its own; it does what Taking back does, with its Undo (DIFF-BACK-01, CHECKPOINT-KEEP-01).
  - Its messages, chips, pictures and kept outputs are its own copies: a source that is deleted takes nothing from it. The queue, the goal, tasks and the linked pull requests and issues of the thread are not copied.
  - "Bring it back" writes into the draft of the other thread in this browser, after what is there (COMPOSER-DRAFT-01), and sends nothing. The same reply brought back twice stands once. It is not there when the other thread is deleted, or in another environment whose files are out of reach. For a helper's reply AGENTS-GIVE-01 has the same way.
  - A fork from a reply under the line of a fresh start has that line too, and knows only what stands under it (CONV-FRESH-01). In a thread that went on with another harness the fork runs in the present one; from a reply of the harness before it, it is handed over (AGENTS-HAND-01).
  - A press makes one fork, however it is pressed. While it is made the button reads "Forking", with a clock from 10 s on.
  - In a lane under 480 px the buttons of the first line stand under its words.
  - What a harness says when it refuses stands under the button, and the thread is as it was.
- **Checks:**
  - a. Given a thread of five turns, when Fork is pressed at the third reply, then a thread with three turns opens, its first line names the first one and 14:02, and the first thread has its five turns, in each of the eight harnesses.
  - b. Given that fork's next message in a harness that hands over, then the agent knows the three turns and nothing of the fourth and fifth, and one line says that a new session began.
  - c. Given a turn that runs, when `/fork` is sent, then the fork ends with the turn before it, and the running one goes on untouched.
  - d. Given a fork at Supervised of a thread at Full access whose level was changed since, then it has the thread's own level (SIDEBAR-FORK-01 a).
  - e. Given "Bring it back" in the fork, then the first thread's message box holds what it held and one chip, the toast leads there, and the text that goes has the whole reply under the lines above.
  - f. Given the first thread deleted, then the fork's line reads "Fork of a thread that was deleted", nothing is pressable in it, and all its turns are there.
  - g. Given a fork refused by its harness, then its words stand under the button, no thread is in the list and pressing again tries again (LEDGER-CONV-127).
- **Test hooks:** `data-tb="reply.fork"` with `data-tb-state="idle|forking|failed"`; `data-tb="conv.from"` with `data-tb-kind="fork|helper"`, `data-tb-thread-id` and `data-tb-state="there|archived|gone"`; `data-tb="conv.fromFiles"`, `data-tb="conv.fromWorktree"`; `data-tb="reply.bringBack"` with `data-tb-thread-id`; `data-tb="toast.broughtBack"`; schemas `forkParams`, `forkResult`.
- **Sources:** `ui/src/thread-actions.js:110-121`; `src/agent-relay.mjs:790-804`, `:3836-3872`; `src/codex-threads.mjs:683-695`; `src/thread-history-handoff.mjs`; SIDEBAR-FORK-01; PANEL-OVERVIEW-01; LEDGER-CONV-127.

### CONV-SIDE-01 A question on the side

- **Milestone:** M4.
- **What the person sees:** `/side` with a question, or "Ask on the side" (`sideQuestion`), asks something about the thread without disturbing it. The question and its answer stand in a small conversation beside the thread, in Work (AGENTS-OPEN-01), with a message box of its own for what comes next. Its first line says what it knows: "Knows this thread up to 14:02. It reads, and changes nothing." The thread's agent goes on and never hears of it.

  It stays with the thread: closed, it stands in Work under the helpers by its first words, from where a press opens it again (AGENTS-TAB-01). Under its replies stand Copy and "Add to the message", which takes the reply into the thread's message as a quote (CONV-QUOTE-01). "Make it a thread" in its menu turns it into a thread of its own, a fork like any other, where its agent may do more.
- **States:** being asked / answering / answered / stopped / failed, with Retry / made a thread / the thread it belongs to is gone.
- **Data:** a fork of the kind `side` (S4-110): `trebell/thread/fork` with `"kind":"side"`, from the last turn that has ended, then a submit to it (WIRE-SUBMIT-01) with `permissionMode` `read-only`. Its record has `from` `{"kind":"side","threadId":"th-41","turnId":"tu-7"}`. It is no row of the list of threads. A window that shows Work on the thread it belongs to gets them in `sides` (AGENTS-TAB-01). For Trebell Native it is an ordinary thread at Read only, and nothing else in what it sends differs.
- **Rules:**
  - It can be asked while a turn runs, and then knows the thread up to the turn before. The line says so by its time.
  - Read only is its level, and its footer offers none: only its model and Thinking, which begin as the thread's.
  - It costs what a message costs. Nothing is asked by itself, and it stands in Usage under the thread it belongs to (USAGE-USED-01).
  - None goes by itself. Work has the ten newest of a thread; the search and the page All threads find the ones before them (SIDEBAR-ALL-01).
  - One that is answered or fails out of sight gives Work's tab no mark and sends no alert: its row in Work says so.
  - They go with their thread when it is deleted, and are archived with it. An approval cannot come up in one, since it may only read; a question of its agent's shows in it (REQUEST-PLACE-01).
  - `/side` alone opens an empty one with the keyboard in its message box. Without a finished turn in the thread it is off: "Open a thread first." on the start screen, "The thread has no reply yet." in a thread without one.
  - In a narrow window it opens in the overlay as the panel does (LAYOUT-NARROW-01), and Escape leads back to the message box.
- **Checks:**
  - a. Given a turn that runs, when "/side What is a segment here?" is sent, then Work shows the question and its answer, the running turn has no new message, and the thread's next turn knows nothing of it.
  - b. Given that answer, when "Add to the message" is pressed, then one quote stands in the thread's message box, and a press on it opens the side question at that reply.
  - c. Given it asked to change a file, then nothing is changed, and it says that it may only read.
  - d. Given "Make it a thread", then a row stands in the list, its first line reads as a fork's, and it can be given another access level.
  - e. Given a reload, then the side question is there with its words, also those not sent.
  - f. Given a side question closed with its cross, then nothing of it ended, and a press on its row in Work opens it again.
- **Test hooks:** `data-tb="side"` with `data-tb-thread-id` and `data-tb-state="asking|answered|failed"`; `data-tb="work.side"` (AGENTS-TAB-01); `data-tb="side.knows"`; `data-tb="side.toThread"`; `data-tb="reply.add"`; `data-tb="panel.openItem"` with `data-tb-kind="conversation"`.
- **Sources:** none in the classic; `src/agent-relay.mjs:3836-3872`; AGENTS-OPEN-01; CONV-FORK-01; REQUEST-LEVEL-01.

### CONV-QUOTE-01 Quoting words of a reply, or the whole of it

- **Milestone:** M4.
- **What the person sees:** with words marked in something the agent wrote, a button "Quote" stands beside them. A press, or `addToMessage` (Mod+Shift+A), takes them into the message as a chip: “The offsets now count…”, 1,224 characters. With nothing marked, "Quote" under a reply takes the reply as a whole: "The reply of 14:02, 2,310 characters". A press on the chip leads to the words, marked for 3 seconds, and "Write a remark" on it opens a line for what the person has to say about just this. In the message that was sent the quote stands as a small card: its first two lines, and the remark under them.
- **States:** no words marked / the button beside them / being quoted ("Quoting") / quoted / too long, off / could not be quoted, with why, and the words still marked. A chip: without a remark / its line open / with one / the reply is not there any more.
- **Data:** the classic's Cite: 6,000 characters at most (`CITE_SELECTION_LIMIT`), whose text goes along as a file (`citeAssistant`, `ui/src/components/ReplyCiteButton.jsx:8`, `:111-119`). The chip's kind is `quote`, its `from` `{"threadId","turnId","itemId","words","at"}`: the words' first 200 characters and which time they come up in that text, none for the whole of it. The remark is in its `about.remark`. S4-113 makes the file:

  ```
  → POST /api/attachments/quote {"threadId":"th-41","turnId":"tu-7","itemId":"segment-tu-7-2","words":"The offsets now count…","remark":null,"into":"th-41"}
  ← {"path":"/trebell-home/attachments/1766…-assistant-citation.txt","name":"assistant-citation.txt","size":1290,"mime":"text/plain","holds":"words"}
  ```

  `words` null is the whole reply. `into` is the thread whose message it goes into, null on the start screen, and decides what its agent knows. `holds` is `words`, `whole` or `name`:

  | Quoted | The file `assistant-citation.txt` |
  |---|---|
  | words, without a remark | the classic's, byte for byte: "Assistant response excerpt", "Thread: …", "Message: …", an empty line, the words |
  | words, with a remark | the same, an empty line and "The person's remark: …" |
  | the whole of a reply the agent still knows | "Assistant response citation", the two lines, "Written: 2026-12-24 14:02", "Begins: …" with its first 200 characters, an empty line, and "This is your own reply in this conversation, so its text is not repeated here." |
  | the whole of one it does not know: written before the conversation was compacted or began afresh, by another harness, in another thread | the classic's citation, byte for byte, with the whole text |

- **Rules:**
  - The button stands over the lane's right edge at the height of the line where the marking began, and keeps still while the other end of it moves. When that line is out of view it stands at the edge of the view nearer to it. Tab goes from the words to it and on behind them, and Escape takes the marking away (`focusBesideSelection`, `ui/src/selection-focus.js`).
  - It is there for one text of the agent's: a reply, what it wrote on its way, a plan, a helper's reply. Words marked across several texts can be copied and not quoted.
  - A press three times on a paragraph marks it whole, the last one too, and Quote takes that paragraph and nothing behind it (LEDGER-CONV-108).
  - Over 6,000 characters the button is off and reads "Too long to quote", with "Quote takes up to 6,000 characters. Under the reply it takes the whole of it." (LEDGER-CONV-111).
  - One that fails keeps the words marked and says why at the button, and the next press tries again (LEDGER-CONV-128).
  - The chip gives the first words and how long they are, never a thread's name or ID (LEDGER-COMP-139).
  - The classic puts a sentence into the draft, "Use the cited assistant text as context." Here the message box stays the person's: a message with quotes and no words of theirs goes with that sentence as its words, once, however many quotes there are, and any other goes as it was written. So it never stands in the way, and nothing of it is left when the last quote is taken off, also after Edit from here and in a queued message (LEDGER-CONV-110).
  - What a file holds is decided again as the message goes: when the conversation was compacted or began afresh since the quote was made, the server writes the file with the whole text before it sends.
  - A remark is up to 2,000 characters. Changed, its file is made anew; taken off, the file is the first form again. Its line grows as it is written in, Enter closes it, and Escape too, with the words kept.
  - The way back loads the page of the conversation the words stand on. Where they cannot be found any more, the reply shows without a mark; where the reply went with going back, the chip says "This reply is not in the thread any more." The chip itself holds the words.
  - A quote made while a follow-up waits in the queue stays in the message box when that follow-up starts (LEDGER-CONV-122).
- **Checks:**
  - a. Given words marked in a reply, then Quote stands beside them and does not move while the marking is pulled three lines further; pressed, one chip has their first words and length, and the marking is gone.
  - b. Given three presses on the last paragraph of a reply, then Quote takes that paragraph alone.
  - c. Given 6,001 characters marked, then the button is off with the sentence; given a server scripted to fail the file, then the reason stands at the button and the words are still marked.
  - d. Given two quotes and "What about tabs?" typed, then the agent gets those words and two files; given two quotes and nothing typed, then the message's words are the sentence, once.
  - e. Given Quote under a reply that the agent still knows, then the file names it and does not hold its text; given the thread compacted since, then it does.
  - f. Given a remark "Also for tabs?" on a quote, then the sent message has a card with the words and the remark, also after a reload, and a press on it shows the words marked in their reply, 40 turns up.
  - g. Given Mod+Shift+A given to another key, then that key quotes, and the button's tooltip shows it.
  - h. Given a follow-up in the queue and words quoted meanwhile, when the follow-up starts, then the quote is still a chip in the message box (LEDGER-CONV-122).
- **Test hooks:** `data-tb="conv.quote"` with `data-tb-state="ready|too-long|quoting|failed"`; `data-tb="reply.quote"`; `data-tb="composer.chip"` with `data-tb-kind="quote"`; `data-tb="chip.remark"`, `data-tb="chip.remarkInput"`; `data-tb="message.file"` with `data-tb-kind="quote"`; `data-tb="conv.quoted"` on words that are marked by the way back; schema `quoteFile`.
- **Sources:** `ui/src/components/ReplyCiteButton.jsx:1-119`; `ui/src/selection-focus.js`; `ui/src/App.jsx:796-803`, `:4829-4837`; COMPOSER-CHIP-01; LEDGER-CONV-108, LEDGER-CONV-110, LEDGER-CONV-111, LEDGER-CONV-122, LEDGER-CONV-128, LEDGER-COMP-139.

### CONV-FRESH-01 A fresh start in the same thread

- **Milestone:** M4.
- **What the person sees:** `/clear` lets the agent forget what was said, when the work goes on and the talk before it is in the way. The messages above stay. Under them a line across the lane reads "The agent starts afresh from here.", after it in quiet text "A new thread is /new.", with "Take it back"; the context meter is empty. Once the next message was sent the line stays as "The agent knows nothing of what stands above."
- **States:** none / asked for, with Take it back / in force / refused, with why in the note line.
- **Data:** S4-112. The classic's `/clear` opens a new thread, as its `/new` does (`ui/src/turn-support.js:336-337`).

  ```
  → {"id":83,"method":"trebell/thread/fresh","params":{"threadId":"th-41","on":true}}       on:false takes it back
  ← {"id":83,"result":{"fresh":{"afterTurnId":"tu-7","atMs":1766550000000,"used":false}}}
  ```

  The thread as a window reads it has `fresh`, a list with one entry for each time, `used` once a message went. With that message the harness begins a session of its own that is handed nothing of the turns before it. Trebell Native's next request is that of a new thread in this folder. Every other harness starts a new session, Codex a new thread of its own, without the hand-over that a lost session gets (`beginHistoryHandoff`, `src/agent-relay.mjs:1954-1992`). The thread keeps its ID and gains a stretch of the same harness, `"fresh":true` in it (AGENTS-HAND-01), so a read gives the turns of both in one row, in Codex too.
- **Rules:**
  - Nothing is lost: the turns, their steps and their changes can be read, searched, quoted and forked from as before. A fork from a reply above the line knows what stood above it.
  - It asks nothing first, since it can be taken back until a message has gone. After that, a fork from the last reply above the line brings the agent back that knew it all.
  - While a turn runs it is refused: "Wait for the turn to end, or stop it." Messages in the queue stay, and the first of them goes to the agent that starts afresh.
  - What the harness runs in the background ends with its session. When there is something, the line says so before the message goes: "2 programs in the background end with your next message."
  - **What is handed over later begins at the line.** When the harness loses its session, another harness goes on with the thread (AGENTS-HAND-01) or a fork is handed over, nothing from above the line goes along, `read_thread` gives none of it (AGENTS-TOOLS-01), and no session from above it is taken up again.
  - Files, the folder, the goal and its notes, the servers, the access level and the model stay as they are. A goal its harness keeps itself is set again in the new session with that message (GOAL-HARNESS-01); where that fails it reads as lost, with its words (GOAL-RUN-01). What a harness keeps for a project (its notes, `CLAUDE.md`, `AGENTS.md`) is read by its new session as by any.
  - Going back to a message above the line takes the line away too (CHECKPOINT-BACK-01): the next message is then handed the turns that stay.
  - A task on the timetable that works in one thread, begun afresh, begins so by itself (SCHEDULE-RUN-01). The line then stands as used at once.
  - A second `/clear` with no message between the two does nothing. In a thread without a reply there is nothing to forget: the note line says "The thread has no reply yet.", and on the start screen "Open a thread first."
- **Checks:**
  - a. Given a thread of three turns, when `/clear` is sent, then the line stands under the third, the meter is empty and no request went to a model; "Take it back" takes the line away and brings the meter's reading back.
  - b. Given the next message sent, then the harness gets it with nothing of the three turns, in each of the eight harnesses, and the three turns still show, also after a restart.
  - c. Given Trebell Native, then the request of that message equals the first request of a new thread in the same folder with the same words, model and level.
  - d. Given a turn that runs, then the note line has the sentence and nothing changed.
  - e. Given a fork from the reply above the line, then its next message knows the three turns.
  - f. Given a Claude Code thread begun afresh after its third turn and carried on with Codex after its fifth, then Codex is handed the fourth and the fifth alone.
- **Test hooks:** `data-tb="conv.fresh"` with `data-tb-state="asked|used"`; `data-tb="conv.freshBack"`; schemas `freshParams`, `freshResult`.
- **Sources:** `ui/src/turn-support.js:336-337`; `src/agent-relay.mjs:1926-1992`; AGENTS-HAND-01; COMPOSER-SLASH-01; LEDGER-COMP-178.

### CONV-LONG-01 Long threads: what a quiet one costs, and a summary without a pause

- **Milestone:** M4.
- **What the person sees:** a model reads the whole conversation with every message. While a thread is in use most of that costs little, since the provider still holds it; once it was quiet for a while, the next message pays for all of it again. When that has happened to a long thread, a small switch stands beside Send: "Sum it up first", and under the pointer: "142k tokens are read anew with your next message, about $0.71." On, the conversation is compacted before the message goes; off, as it comes, the message goes with all of it.

  In Settings, "A long thread that was quiet for a while" (`general.quietLong`) offers **Say what the next message costs**, as it comes; **Compact first**, which sums such a thread up by itself, shortly before the provider lets go of it, while that is still cheap; and **Say nothing**.

  "Prepare the summary while the work goes on" (`general.compactAhead`), off as it comes: the harness writes the summary beside the running turn and swaps it in between two steps, so the agent does not stop for it. Its sentence: "The agent does not stop to shorten a long conversation. Every summary uses tokens."

  The context meter has a bar beside its share, and on it a mark at the point where the conversation is compacted by itself. Its tooltip says by whom: "Claude Code compacts at 92%", "Trebell Code compacts at 85%, before a message".
- **States:** the thread is short or in use (no switch) / long and quiet: the switch, off or on / its cost not known (the tokens alone) / compacting by itself (the divider, CONV-COMPACT-01) / no mark, where nobody compacts or the harness does not say.
- **Data:** S4-120. The thread's usage (`thread/tokenUsage/updated`, WIRE-USAGE-01, and the resume) gains `quiet` and `compactsAt`:

  ```
  "quiet":{"tokens":142000,"sinceMs":1766546400000,"dearAtMs":1766550000000,"cost":{"amount":0.71,"about":true}},
  "compactsAt":{"tokens":184000,"by":"harness"}
  ```

  `tokens` is what the last request read and wrote, `dearAtMs` when the provider is expected to let go of it: the last answer and as long as the provider holds it.

  | Who runs it | Held for |
  |---|---|
  | Claude Code | an hour where its last answer was kept for one (`usage.cache_creation.ephemeral_1h_input_tokens` over 0, as on a subscription), else 5 minutes, as on a key |
  | Trebell Native on Anthropic | 5 minutes (`cache_control` `ephemeral`, `src/provider-manager.mjs:1081`) |
  | every other | an hour |

  `cost` is worked out from the price of what is read anew (PROVIDER-PRICE-01), null on a plan, where the tooltip says "142k tokens are read anew with your next message. They count towards your plan.", and null without a price, where it gives the tokens alone. `compactsAt` is Claude Code's own threshold (`autoCompactThreshold`, `isAutoCompactEnabled` of `getContextUsage`, asked where the window's size is asked today, `#contextWindow`, `src/claude-agent-session.mjs:1751-1762`), that of another harness that says one, and else Trebell Code's own share where it compacts before a send (`autoCompactThresholdPercent`, `src/turn-submit.mjs:289-294`), `by` being `harness` or `trebell`.

  The settings, as the tables of 09 have them: `general.quietLong`, choice, `longQuietThreads`, `say`, `compact` or `nothing`, More, found by cache, cost, idle, expensive, resume; `general.compactAhead`, switch, Off, `compactAhead`, More, found by summary, background, pause, compact. What `compactAhead` sets in each harness, in its next session:

  | Harness | Set |
  |---|---|
  | Claude Code | `precomputeCompactionEnabled` in the session's settings, which counts while Claude Code compacts by itself |
  | OpenCode, from 2.3.1 | its own switch, as its server is started |
  | Codex | its own switch, where the installed version lists one (`experimentalFeature/list`, HARNESS-CODEX-01) |
  | Trebell Native and the others | nothing: "Not in {names}" stands under the setting |

- **Rules:**
  - Long is 50,000 tokens and more. The switch comes when the provider has let go, by the server's clock, and goes with the next message. It is never there while a turn runs, while the draft goes into a queue, or after a fresh start, when nothing old is read (CONV-FRESH-01).
  - Sum it up first is for one message. It asks the submit to compact before it sends (`compactFirst`, WIRE-SUBMIT-02's step `compaction`); a compaction that fails says so and the message goes (CONV-COMPACT-01).
  - It is not offered where the harness cannot compact (`compaction`, PANEL-HARNESS-01).
  - Compact first works while Trebell Code runs: two minutes before `dearAtMs`, on a thread that is long, quiet and not archived, once for each time it goes quiet, never on a key's budget that is used up. It costs a request, which is why it is off until picked. A thread it missed gets the switch, already on.
  - What Trebell Native sends to compact, and when it compacts before a send, stays as it is.
  - A number is "about" unless the harness named it (COMPOSER-CONTEXT-01). It never says how long the provider will hold something as a promise.
  - The mark stands at its share of the window and moves when another model is picked. Without a known window there is no bar.
- **Checks:**
  - a. Given a Claude Code thread on a subscription whose last answer is 61 minutes old and read 142k tokens, then the switch stands there with the tokens of the plan; given 59 minutes, then not; given a key and 6 minutes, then with "about $0.71".
  - b. Given the switch on, when the message is sent, then the divider runs first and the message goes once, after it; the next message has no switch.
  - c. Given Compact first and a Claude Code thread on a key with 142k tokens, then it is compacted between the third and the fifth minute after its last answer, with no turn started, and only once.
  - d. Given Say nothing, then no switch ever stands there.
  - e. Given `compactAhead` on, then a new Claude Code session has `precomputeCompactionEnabled` true in its settings, and a Trebell Native request is byte for byte as before.
  - f. Given Claude Code answering `autoCompactThreshold` 184,000 of 200,000, then the mark stands at 92% and the tooltip says so; given `isAutoCompactEnabled` false, then there is no mark.
  - g. Given a thread of 30k tokens quiet for a day, then no switch.
- **Test hooks:** `data-tb="composer.sumUp"` with `aria-checked`, `data-tb-tokens` and `data-tb-cost`; `data-tb="composer.context"` with `data-tb-mark` (whole percent) and `data-tb-mark-by="harness|trebell"`; `settings.row` with `data-tb-setting="general.quietLong|general.compactAhead"`; schemas `tokenUsage`, `submitParams`.
- **Sources:** `src/turn-submit.mjs:286-309`; `ui/src/turn-support.js:502-520`; `src/claude-agent-session.mjs:1118-1160`, `:1751-1762`; `src/opencode2-agent-session.mjs:526`; `src/opencode-agent-session.mjs:1096-1103`; WIRE-USAGE-01; COMPOSER-CONTEXT-01; CONV-COMPACT-01.

## Pictures, and the conversation as a file

### CONV-VIEWER-01 The picture viewer

- **Milestone:** M4.
- **What the person sees:** a press on a picture, wherever one shows (a message, sent or not, a step, a reply, Files, Browser's pictures, a pull request), opens it large over the window. At the foot stand its name, its size ("1600 by 980, 640 KB"), where it is from ("From a step of Claude Code's, 14:02") and its place among the others ("3 of 14"). The arrows go through them. A recording plays there, and a diagram opens there too.

  | Button | Key | Does |
  |---|---|---|
  | Previous, Next | ArrowLeft, ArrowRight; Home, End | the others: of the thread, in Files of the folder, on Browser's Start of its list |
  | Smaller, Larger | -, +; Mod and the wheel, two fingers | zooms by a fifth, towards the pointer |
  | Fit, Real size | 0, 1; a double press goes from one to the other | the whole picture; one point of the picture on one point of the screen |
  | Copy | Mod+C | the picture itself, as a PNG |
  | Save | Mod+S | a copy of the file (FILES-MENU-01) |
  | Add to the message | Mod+Shift+A | a chip in the message box, for the thread that shows (COMPOSER-CHIP-01) |
  | Draw on it | D | COMPOSER-DRAW-01, whose result goes into the message |
  | Show in the thread | Enter | closes the viewer at the row the picture stands in |
  | Close | Escape | closes it; the keyboard goes back to the picture that was pressed |

  A picture larger than the view is moved by pulling it, or with Shift and the arrows.
- **States:** loading, over the small one / fit / zoomed / not there any more ("This picture is not there any more.") / cannot be shown, with Save / waiting for a press, for one from the web (CONV-TEXT-04). A recording: still / playing / ended.
- **Data:** where each comes from: a message's file by S4-113 (`GET /api/attachments/file`), a tool's picture by `GET /api/thread-picture` (WIRE-PICTURE-01), a file of the project by its raw address (S4-12), a picture of a page by `GET /api/captures/file` (S4-57). The others of a thread, also those on pages of it that are not loaded, come from S4-114:

  ```
  → GET /api/threads/pictures?threadId=th-41
  ← {"pictures":[{"turnId":"tu-2","itemId":"user-tu-2","of":"message","kind":"picture","name":"shot.png","atMs":1766540000000,"address":"/api/attachments/file?…"},
                 {"turnId":"tu-7","itemId":"call-4","of":"step","kind":"picture","name":"screenshot","atMs":1766550000000,"address":"/api/thread-picture?…"},
                 {"turnId":"tu-7","itemId":"segment-tu-7-2","of":"reply","kind":"picture","name":"Rates","atMs":1766550100000,"address":"/api/workspace/raw?…"}],"count":14}
  ```

  Their order is the thread's.
- **Rules:**
  - It opens on the picture that was pressed within 100 ms, from what the window has, and loads the one before and the one after beside it.
  - Zoom goes from 5% to 1,600%. Over 200% the points of the picture show as they are, unsmoothed. What is see-through stands on a ground that shows it.
  - Nothing in it changes the picture's file. "Draw on it" makes a new one.
  - Copy takes the first frame of a moving picture, and is off for a recording: "Save the recording instead." "Draw on it" is not there for a recording.
  - A diagram is no file: Copy, Add to the message and Draw on it take it as a PNG at twice its size, on the ground it shows on, and Save gives its SVG.
  - `+` counts with and without Shift. The keys of the table are the viewer's alone while it is open.
  - A moving picture moves; with reduced motion it stands still with Play.
  - A picture from the web is asked for only once the person has let it load, also when the arrows come to it.
  - "Add to the message" is off on a page of the main column without a thread, and "Show in the thread" where the picture is in none.
  - It is a layer (KEYS-LAYER-01): the window behind it keeps its place, and a turn goes on. A new picture of the thread joins at the end of the count without moving the one in view.
  - Its buttons name their keys in their tooltips. The screen reader hears the name, the size and the place. A picture's own words (its alt text) are read where the text gave some.
  - In a window under 700 px it takes the whole window, and the buttons but Close, Copy and Add to the message go into a menu.
- **Checks:**
  - a. Given a thread with a screenshot in its first message, two pictures of a step in its fortieth turn and a chart in the last reply, when the chart is pressed, then it reads "4 of 4", and ArrowLeft three times shows the first message's, though that page was never loaded.
  - b. Given a picture of 4,000 by 3,000 points, when Real size is pressed, then one of its points is one of the screen's, pulling moves it, and Fit shows it whole.
  - c. Given Copy and a paste into the message box, then the picture stands there as a file.
  - d. Given "Show in the thread", then the viewer is closed and the picture's row is in view, with the fold it was in open.
  - e. Given Escape, then the keyboard is on the picture that was pressed and the conversation has not moved.
  - f. Given a picture whose file was deleted, then its place says so, and the arrows go on.
- **Test hooks:** `data-tb="viewer"` with `data-tb-kind="picture|recording|diagram"`, `data-tb-state="loading|shown|failed|gone|waiting"`, `data-tb-index`, `data-tb-count` and `data-tb-zoom` (whole percent); `data-tb="viewer.button"` with `data-tb-action="previous|next|smaller|larger|fit|real|copy|save|add|draw|show|close"`; schema `threadPictures`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:345-346`; `src/gui-server.mjs:3615-3624`; FILES-KINDS-01; BROWSER-PICTURES-01; CONV-PICTURE-01; KEYS-LAYER-01.

### CONV-EXPORT-01 Copying the conversation, and saving it as a file

- **Milestone:** M4.
- **What the person sees:** **What is marked** arrives in another program as it looks: headings, lists with their numbers, tables, code and links, in the order it stands, without the buttons, clocks and marks around it. It can run over many turns, also over those scrolled past.

  **Copy the conversation,** in the palette and in the thread's menu, puts all of it on the clipboard as text: each message under "You:" and each reply under the name of the harness, an empty line between them. The toast says "Copied 14 messages and replies."

  **Save as a file,** `/save` or the thread's menu, opens a small form:

  | Field | Offers |
  |---|---|
  | As | A web page, which opens in any browser and holds everything in one file; or Markdown |
  | With | Messages and replies; or And the steps, each folded to its line |
  | Pictures and files (a web page alone) | on: pictures show in it, other files are named |
  | Cover private details | a tick for this file, which begins as the switch of that name stands (SETTINGS-PRIVATE-01) |

  Under it stands "Anyone who has the file can read what is in it." "Save it" asks where, and the toast then says "Saved Fix the parser.html", with "Show in folder".
- **States:** the form / being written, with its share, clock and Cancel / saved / could not be saved, with why, the form as it was. A copy: being gathered ("Copying the conversation", from 200 ms on) / done / could not be read or was refused by the clipboard ("Could not copy the conversation.", with why).
- **Data:** the classic's copy, `You:` and `Trebell Code:` before each text (`shareThread`, `ui/src/turn-support.js:761-765`; `ui/src/palette-actions.js:37`). S4-116 reads the thread's turns page by page, in every harness, so nothing needs to be loaded in the window:

  ```
  → POST /api/threads/save {"job":true,"threadId":"th-41","as":"page","steps":false,"pictures":true,"cover":true}
  ← 202 {"job":{"id":"job-91","kind":"thread.save","target":{"thread":"th-41"},"state":"running","step":"Writing turn 40 of 214","percent":18,…}}
  … job.result {"file":{"id":"ex-5b","name":"Fix the parser.html","bytes":842000,"turns":214}}
  → GET /api/threads/save?file=ex-5b                         the file, to be saved
  → GET /api/threads/text?threadId=th-41                     the whole conversation as text, for the clipboard
  ← {"text":"You:\nFix the offsets…","count":14}
  ```

  The desktop app saves it with S4-17's `files.save`, a browser window by itself. The server keeps the file for an hour.
- **Rules:**
  - A marking gives the clipboard HTML and plain text. In the plain one a list keeps its numbers and signs, a table's cells are parted by tabs, code keeps its lines, and a formula and a diagram are their source.
  - The rows between two ends of a marking that are not drawn are taken from what the window holds. A press in one turn, the wheel far down and Shift with a press in a later one marks all between (LEDGER-CONV-112). Mod+A in the conversation marks what is loaded.
  - What folds hide is not in a marking, but for a fold line's own words. The person's own messages are in it as they were typed (CONV-MSG-01).
  - The copy and the file hold what the thread shows: the person's messages with the names of what went along, the replies, the plans, and how a turn ended without one. A message somebody else wrote names its sender (CONV-MSG-01), and a turn that no message began has its line (AGENTS-BEGAN-01). Replaced attempts, reasoning, notices, the working line and the lines at the thread's end are left out. With the steps, each has its line, and a web page its details, folded.
  - A web page has no script and asks the web for nothing. Its pictures are inside it, each up to 20 MB and 200 MB together; one that does not fit is named. It is light or dark by the reader's computer, and prints with its folds open. A page an agent showed is in it in a closed frame (CONV-EMBED-01).
  - In Markdown a picture is its name. Each message has a heading: "## You, 24 Dec 2026, 14:02".
  - Keys and passwords are taken out as in everything that is kept (`redactSecretText`). With the tick, five full blocks (█████) stand in the file for what SETTINGS-PRIVATE-01 finds, addresses of mail and network and sums of money, and the person's own folder in a path reads `~`. The switch in Settings alone covers the screen and changes no copy.
  - The file's name is the thread's title without what a file system does not take, 80 letters at most. A running turn is in it as far as it has come, marked "This turn was still running."
  - A thread of another environment is saved the same. Nothing is sent anywhere.
  - The classic's marks "You" and "Trebell Code" become "You" and the harness's name, since a thread is one harness's.
- **Checks:**
  - a. Given a reply with a numbered list, a table, a code block and a link, marked whole and pasted into a word processor, then all four arrive as such and no button's word does; pasted into a plain field, then the list has its numbers.
  - b. Given a press in the third turn, a scroll of 200 turns and Shift with a press in the last, then the copy holds every message and reply between, in order.
  - c. Given a thread of 214 turns of which 20 are loaded, when "Copy the conversation" runs, then the clipboard has all 214, and the toast counts them; given a clipboard that refuses, then it says so (LEDGER-PAL-26).
  - d. Given Save as a web page with the steps, then the file opens in a browser without a connection, has its pictures, and each step opens to its details.
  - e. Given a thread with a covered key, `ada@example.com` and `C:/Users/ada/parser/src/a.js`, and the tick on, then the file holds neither the key nor the address, and the path reads `~/parser/src/a.js`; given the tick off, then address and path are as they were, and the key is still out.
  - f. Given Cancel in the middle, then no file is left; given a full disk, then the form says why and holds its picks.
- **Test hooks:** `data-tb="dialog.saveThread"` with `data-tb="save.as"` and `data-tb-value="page|markdown"`, `data-tb="save.steps"`, `data-tb="save.pictures"`, `data-tb="save.cover"`; `data-tb="job"` with `data-tb-job="thread.save"`; `data-tb="toast.copied"`, `data-tb="toast.saved"`; schemas `saveThreadParams`, `savedThread`.
- **Sources:** `ui/src/turn-support.js:761-765`; `ui/src/palette-actions.js:37`; `ui/e2e/long-conversation.spec.js`; `ui-next/src/markdown/clipboard.ts`; `src/secret-redactor.mjs:584`; SETTINGS-JOB-01; SETTINGS-PRIVATE-01; LEDGER-CONV-112, LEDGER-PAL-26.

## Settings

### CONV-VIS-01 How much of the work shows

- **Milestone:** M1 (All steps, the only value until the setting can be chosen), M3 (the setting in Settings, with Hide finished steps and Replies only).
- **What the person sees:** one setting, for every thread, of how much of the work the conversation shows:
  - **All steps** (the default): everything this chapter describes.
  - **Hide finished steps**: a step shows while it runs and goes once done; a failed step stays; text, reasoning, notices and requests show.
  - **Replies only**: the person's messages, final replies, error and end lines, warnings and requests; while a turn runs, its working line and live tool line too.

  While the find bar stands at a place in something the setting or a fold hides (FIND-BAR-01, M4), that much shows; when find goes on or closes, it hides again.
- **States:** all / hideFinished / repliesOnly; find open.
- **Data:** the setting `stepVisibility` in the new UI's own settings, `nextUi` (WIRE-COEXIST-02), which is `general.steps` in Settings (SETTINGS-GENERAL-01); find in thread (08-palette-and-find).
- **Rules:**
  - The setting only hides rows: it changes nothing the server sends or keeps, and no step count.
  - A change of the setting keeps the row being read in its place.
  - Fold lines, the rail and counts read the same under every value.
- **Checks:**
  - a. Given Hide finished steps and a turn that runs two reads and a command that fails, then each read shows while it runs and goes once done, and the failed command stays.
  - b. Given Replies only and a finished turn with commentary, steps and a final reply, then only the person's message and the final reply show.
  - c. Given Replies only, when the find bar opens on a word inside a hidden step, then that step shows; when the bar closes, it hides again.
- **Test hooks:** `data-tb-visibility="all|hideFinished|repliesOnly"` on `data-tb="layout.lane"`.
- **Sources:** WIRE-COEXIST-02.

### CONV-WIDTH-01 The conversation at each width

- **Milestone:** M1 (the reading width), M3 (Wide and Full, LAYOUT-LANE-01's setting).
- **What the person sees:** the conversation fills the lane LAYOUT-LANE-01 gives it. Text wraps at the lane's width; a code block, a table or an opened step's output scrolls sideways inside itself, never the lane; the person's bubble keeps to about three quarters of the lane. A change of width keeps what is being read in its place, and so does a change of the text's size or of the spacing.
- **States:** reading / wide / full.
- **Data:** LAYOUT-LANE-01; the setting `conversationWidth` in `nextUi` (WIRE-COEXIST-02), which is `look.width` in Settings and the same one LAYOUT-LANE-01 follows: Reading is 44 rem, Wide 60 rem, Full the main column less its margins (SETTINGS-TYPE-01).
- **Rules:**
  - Nothing in a row is wider than the lane, but the pages and charts of a reply when the person has them wider (`look.embeds`, SETTINGS-TYPE-01): they stand out of the text on both sides, never past the main column's margins.
  - The widths come from the tokens (PRIN-LOOK-01).
  - The first row that begins in the upper half of the view keeps its distance from the view's top. Where none does, a long row fills it: of that one the same share stays above the view, so the line at the view's top is about the one that was.
- **Checks:**
  - a. Given a reply with a 12-column table at the reading width, then the table scrolls sideways inside its block, and the document's scroll width equals its client width.
  - b. Given the person reading mid-thread, when the window narrows from 1600 to 1000 px, then the row being read keeps its distance from the view's top within 2 px.
- **Test hooks:** `data-tb="layout.lane"` with `data-tb-width`.
- **Sources:** LAYOUT-LANE-01; LEDGER-CONV-10.

## Scrolling

### CONV-SCROLL-01 Following the end

- **Milestone:** M1.
- **What the person sees:** a thread opens at its end, and while the view is at the end it stays there as rows grow and are added: it follows. The person stops following only by a move of their own toward earlier rows: the wheel or touchpad turned up, a key that scrolls up with the keyboard in the conversation (Up, Page Up, Home, Shift+Space), the scrollbar pulled, or a selection dragged above the view. Rows growing, a notice arriving, the composer growing, the window resizing or a fold never stop it. Once the view is back at the end, following starts again. While not following, the row being read stays in place whatever changes above or below it.
- **States:** following / reading earlier rows.
- **Data:** the virtual list's following of the end and holding of the row in view (`docs/ui-spec/notes/virtual-list.md`, U1-4); the view is at the end when it is within 48 px of it, the classic's measure (`THREAD_SCROLL_END_THRESHOLD`, `ui/src/thread-scroll.js:1-11`).
- **Rules:**
  - Following is the person's: only their own moves stop it, and reaching the end starts it again.
  - A view that follows shows the end in the same frame as the rows change, also when a row comes above the last one: a step over the live tool line, a fold opened at the end.
  - When the view shrinks (the composer grows, a notice arrives, the window narrows), a view that followed stays at the end, and any other keeps the row being read in its place (LAYOUT-COMPOSER-01).
  - Opening or closing a fold, a step or a group keeps the row pressed in its place. Where this meets a fold never stopping the following, at the thread's end, following wins: a fold pressed while the view follows the end keeps it following, with the end in view; the pressed row is held in its place while the person reads earlier rows.
- **Checks:**
  - a. Given a thread at its end and a reply streaming for 30 s, then the last row is in view above the composer in every frame but at most 30 single frames, each off by at most 3 lines, and is at the end once the stream stops (the virtual list's note).
  - b. Given the same, when the person turns the wheel up by 200 px, then following stops and the view stays where the person left it as the reply grows.
  - c. Given following stopped, when the person scrolls back to the end, then following starts again.
  - d. Given a view following the end, when the draft grows from 1 line to 6, then the last row stays wholly in view.
  - e. Given a view reading mid-thread, when a notice arrives, then the row being read stays where it was on screen.
  - f. Given a view following the end, when the person folds or opens the newest turn's work, then the view still follows and the end is in view; given the person reading earlier rows, when they open or close a fold there, then its line stays where it was on screen.
  - g. Given a view following the end of a running turn, when a step starts, then the live tool line is wholly in view in the same frame.
- **Test hooks:** `data-tb="conv.scroller"` with `data-tb-follow="true|false|anchored"`.
- **Sources:** `ui/src/thread-scroll.js:1-11`; `docs/ui-spec/notes/virtual-list.md`; LAYOUT-COMPOSER-01; LEDGER-CONV-10.

### CONV-SCROLL-02 The new-content button

- **Milestone:** M1.
- **What the person sees:** while the view does not follow the end, a round button at the lane's bottom right, above the composer, with a down arrow; once new rows have come below the view since following stopped, it also says how many: "3 new". Pressing it goes to the end and follows again. It goes as soon as the view is at the end.
- **States:** hidden / shown / shown with a count.
- **Data:** the turn's items as they start (CONV-ROWS-01); following (CONV-SCROLL-01).
- **Rules:**
  - The count is the number of items that started below the view since following stopped (messages, text, steps, notices, errors, requests); an item that grows does not count again.
  - The button sits over the lane's bottom right corner and never covers the composer.
  - It is reached by Tab and pressed by Enter; its name says where it goes and how many are new.
- **Checks:**
  - a. Given a running turn and following stopped, when three steps start below the view, then the button reads "3 new"; pressing it shows the end, following starts again, and the button goes.
  - b. Given a finished thread scrolled up, then the button shows with no count.
- **Test hooks:** `data-tb="conv.toEnd"` with `data-tb-count`.
- **Sources:** CONV-SCROLL-01.

### CONV-SCROLL-03 A new message near the top

- **Milestone:** M1.
- **What the person sees:** when the person sends while the view follows the end, the view moves so their message sits near the top of the lane, 16 px below it, with room below, and the answer comes into that room under it. The message stays there while the turn's rows fit under it; once they reach the view's bottom, the view follows the end. A thread's first send from the start screen does the same.
- **States:** anchored / following.
- **Data:** the send (WIRE-SUBMIT-01); the room the lane leaves at its end (LAYOUT-COMPOSER-01).
- **Rules:**
  - The room below the message is only as tall as it takes for the message to sit at the top; it shrinks as rows fill it and is gone once they pass the view's bottom.
  - A send while the person reads earlier rows does not move the view; the new-content button counts the message.
  - Any move of the person's own ends the anchoring, as it stops following. Rows that went above the message can always be scrolled back to, also in a conversation shorter than the view, which the room below holds down.
- **Checks:**
  - a. Given a thread at its end, when the person sends, then within a frame the message's top sits 16 px below the lane's top, and the working line shows under it.
  - b. Given the turn's rows growing past the view's bottom, then the view follows the end from then on.
  - c. Given the person reading mid-thread, when they send, then the view does not move, and the new-content button counts 1 new.
  - d. Given a thread shorter than the view whose message was just sent, when the person turns the wheel up or presses Page Up in the conversation, then the earlier messages show and stay in view while the answer comes.
- **Test hooks:** `data-tb="conv.scroller"` with `data-tb-follow="anchored"`.
- **Sources:** LAYOUT-START-01; LEDGER-CONV-225.

### CONV-SCROLL-04 Each thread's place and folds

- **Milestone:** M1, M3 (at the person's last message).
- **What the person sees:** each thread comes back where the person left it: at its new end when it was at its end, else at the row they were reading, with each fold, step and group the person opened or closed as they left it. This holds for the 100 threads read last, while the page stays open; after a reload a thread opens at its end, its turns open or folded as CONV-FOLD-01 says for stored turns.
- **States:** remembered / not remembered (it opens at its end).
- **Data:** the classic keeps where each of the last 100 threads was read, in memory (`rememberThreadScrollPosition`, `ui/src/thread-scroll.js:36-44`); the view is the window's own and goes with the page (PRIN-THIN-01).
- **Rules:**
  - The place kept is the row being read and its distance from the view's top, so rows added meanwhile do not move it.
  - The place and the open folds are back before the thread's first frame.
  - With "A thread opens" at "At your last message" (`general.openAt`, SETTINGS-GENERAL-01, M3) a thread opens every time with the person's last message 16 px under the lane's top, also one left elsewhere, and one with no message of the person's at its end. Its folds are as they were left.
- **Checks:**
  - a. Given thread A read at its tenth turn with one fold opened, when the person opens thread B and then A again, then A shows its tenth turn at the same place in its first frame, with that fold open.
  - b. Given thread A left at its end and a turn that ended in A while B showed, when A opens, then A shows its new end.
  - c. Given 101 threads read in turn, when the first one opens again, then it opens at its end.
  - d. Given that value and a thread whose last answer is three views long, when it opens, then the person's last message is 16 px under the lane's top in the first frame, and rows that come later do not move it.
- **Test hooks:** `data-tb-row-id`; `aria-expanded` on fold lines, steps and groups.
- **Sources:** `ui/src/thread-scroll.js:1-44`; PRIN-THIN-01; LEDGER-CONV-223.

### CONV-MAP-01 The marks at the edge

- **Milestone:** M4.
- **What the person sees:** at the right edge of the conversation a column of small marks stands for the person's messages, one for each, the oldest at the top. The one being read is strong. A mark under the pointer grows, and beside it the message's first two lines show with its time; a press goes there. In a long thread this is the way back to what was asked, without scrolling.
- **States:** no marks (fewer than three messages) / all of them / the nearest of many, with the first and the last / going there, while its page loads.
- **Data:** S4-114, every message of the thread, also on pages that are not loaded:

  ```
  → GET /api/threads/messages?threadId=th-41&before=&limit=500
  ← {"messages":[{"turnId":"tu-1","itemId":"user-tu-1","atMs":1766540000000,"text":"Fix the offsets in the parser's errors","chars":38,"files":1,"by":null}],"count":61,"next":null}
  ```

  `text` is the first 200 characters, or with `whole=1` all of it (COMPOSER-HISTORY-01). Read once the thread's first page shows; a message that is sent or goes comes with the thread's own frames.
- **Rules:**
  - The marks take no room from the lane: they stand in the margin beside it, and where the margin is under 24 px, or the main column under 700 px wide, they are not there. The commands `messagePrevious` and `messageNext` (KEYS-TABLE-02) do the same everywhere.
  - Up to 40 marks show. Of more, the 38 nearest to where the person reads, the first and the last do; the column never scrolls.
  - A press puts the message 16 px under the lane's top (CONV-SCROLL-03), with its turn open or folded as it was. A page that has to load first is loaded alone, with the gap above it filled as the person scrolls (FIND-BAR-01's way to a match).
  - A message somebody else wrote (CONV-MSG-01) and a turn no message began (AGENTS-BEGAN-01) have no mark.
  - The column is one stop for Tab, after the conversation: ArrowUp and ArrowDown go from mark to mark, Enter goes there. A screen reader hears "Message 3 of 61, 14:02: Fix the offsets".
  - They cost nothing while a reply streams: the strong mark changes with the scroll, at most once a frame, and nothing else is drawn.
- **Checks:**
  - a. Given a thread of 61 messages of which 20 turns are loaded, then 40 marks show, and a press on the first shows the thread's first message at the lane's top.
  - b. Given the pointer on a mark, then the message's first two lines and its time stand beside it, and nothing scrolled.
  - c. Given the person scrolling, then the strong mark is that of the message whose turn is at the lane's top.
  - d. Given two messages, or a main column of 640 px, then no mark shows, and `messagePrevious` still goes to the message before.
- **Test hooks:** `data-tb="conv.map"` with `data-tb-count`; `data-tb="conv.mapMark"` with `data-tb-turn-id` and `aria-current`; `data-tb="conv.mapCard"`; schema `threadMessages`.
- **Sources:** none in the classic; `ui-next/src/conversation/Conversation.tsx:63`; CONV-SCROLL-04; CONV-HISTORY-01; KEYS-TABLE-02.

## History

### CONV-HISTORY-01 Earlier turns, in pages of whole turns

- **Milestone:** M1 (whole turns), M4 (lighter pages, S4-4).
- **What the person sees:** a long thread opens on its newest turns. As the person scrolls toward its start, earlier turns load above, 20 at a time and whole, and the row being read stays where it is. Above the loaded turns, while earlier ones exist, a line offers "Load earlier messages", which loads them too, and reads "Loading earlier messages" while a page comes. A page that fails says so on that line, with the reason and Retry, and the conversation stays as it was. At the thread's start the line goes.
- **States:** more to load / loading / a page failed / all loaded.
- **Data:** `thread/turns/list`, newest first, 20 turns a page, whole (`itemsView:"full"`), its `nextCursor` (WIRE-HISTORY-01; `src/agent-relay.mjs:2394-2398`); the resume's cursors (WIRE-RESUME-01); the classic loads a page on a press (`ui/src/App.jsx:706`) and keeps the first message in view in place as it lands (`ui/src/thread-scroll.js:50-102`; LEDGER-CONV-224).
- **Rules:**
  - A page loads by itself when the view comes within one view's height of the loaded turns' top, and once for each press of the line; one page loads at a time.
  - Pages hold whole turns, so no turn ever shows partly loaded, and a turn in two pages shows once, in its place.
  - From M4 a page holds 50 turns folded, the first one 20: each with what stays in view after the fold and the counts of its line. Its steps come as the turn is opened (S4-4, PERF-P8). For the person nothing is different but the time it takes.
  - A page landing above keeps the row being read in place in every frame, while a turn runs below too and in the virtual list.
  - A failed page keeps the conversation as it was; Retry asks for the same page once, and the keyboard stays on the line.
  - A cursor the server no longer knows makes the window read the thread again from its resume (WIRE-HISTORY-01).
  - A repeated cursor or pages that add no new turns cannot cause an endless read. Recover from an expired cursor once per automatic walk, then offer a manual Retry. After a drop, read back through missed turns to the last known one. Preserve the cursor for still older pages.
  - A chat that was brought in shortened (`broughtIn.earlier`, WIRE-SHAPE-01) has, over its first message, once every turn is loaded: "The 214 earlier messages of this chat are with Claude Code." (SETTINGS-CHATS-01, M3).
  - A message of it that was too long to be brought in whole (`cut`, WIRE-SHAPE-01) ends with "The rest of this message is with Claude Code." (M3)
- **Checks:**
  - a. Given a thread of 45 turns, when it opens and the person scrolls to its start, then three pages load, each turn once, in order, and the line goes.
  - b. Given the person reading the top turn of the loaded turns, when the next page lands above, then that turn stays at the same place on screen in every frame.
  - c. Given a page that fails, then the line says so with the reason and Retry, in view, and Retry loads it.
  - d. Given the keyboard on "Load earlier messages", when the person presses Enter and the page lands, then the keyboard is still on the line, now above the page.
  - e. Given more than one page of missed turns and a failed continuation, Retry must place all recovered turns in server order, including a completion delivered while a newer live turn was being read.
- **Test hooks:** `data-tb="history.more"` with `data-tb-state="idle|loading|failed"`; `data-tb="history.loadEarlier"`; `data-tb="history.retry"`; `data-tb="conv.broughtIn"` with `data-tb-count`, `data-tb="message.cut"`.
- **Sources:** `ui/src/App.jsx:706`; `ui/src/thread-scroll.js:50-102`; `src/agent-relay.mjs:2394-2398`; WIRE-HISTORY-01; LEDGER-CONV-8, LEDGER-CONV-9, LEDGER-CONV-27, LEDGER-CONV-46, LEDGER-CONV-215, LEDGER-CONV-224, LEDGER-CONV-236, LEDGER-CONV-237, LEDGER-CONV-248.

### CONV-HISTORY-02 The cache of recent timelines

- **Milestone:** M1.
- **What the person sees:** the 10 threads opened last show at once when opened again, in their first frame after the click, at their place (CONV-SCROLL-04), and then catch up with the server without moving what is in view. A thread the person is about to open shows at once too: when the pointer rests on a thread's row in the sidebar (02-sidebar) for 150 ms, the window reads that thread's newest turns ahead, so a click then draws its whole newest page in the click's first frame.
- **States:** cached / read ahead / not cached (LAYOUT-LOADING-01's opening).
- **Data:** the store keeps the timelines of the 10 threads opened last (U1-5; PERF-P4), as of `86814b1f` those the window opened and those only touched by frames (`cacheAfterOpen` and `cacheAfterTouch`, `ui-next/src/store/timeline.ts:116-150`); the relay sends every thread's frames to every window (as of `86814b1f`, `emit`, `src/agent-relay.mjs:1812-1838`); the read as the thread opens (WIRE-RESUME-01); a read ahead is the open's first page alone, `thread/turns/list` newest first (WIRE-HISTORY-01), which starts nothing on the server, where `thread/resume` starts a Trebell Native thread's session (`ensureSession`, `src/agent-relay.mjs:2380`).
- **Rules:**
  - The cache holds at most 10 threads, and opening an eleventh drops the one opened longest ago; what it keeps is bounded by those threads, not by how often they open (PERF-P4). A thread read ahead goes into the same cache and counts among the 10.
  - The relay sends every thread's frames to every window. A frame of a thread the cache does not hold takes a free place while the cache has room, the thread then held as one only touched by frames; with the cache full of other threads, the frame is dropped, and that thread is read whole when it opens. A thread only touched by frames is dropped before any thread the window opened, and the thread the window shows is never dropped.
  - A cached thread still reads its resume as it opens, and what the read brings shows in place (CONV-SYNC-03).
  - A read ahead sends one request, the thread's first page: never `thread/resume` and never `trebell/thread/seen`, so hovering opens no session and marks nothing seen. It is sent once for a thread the cache does not hold in step, after the pointer has rested 150 ms on its row; a pointer that passes over rows sends nothing. In M1 only Trebell Native's threads are read ahead (a thread of another harness opens in the classic UI, PRIN-NATIVE-01).
  - A read ahead comes before the click, so PERF-P5 does not count it, and the open that follows sends no more requests than an open without it.
- **Checks:**
  - a. Given a thread opened before and kept in the cache, when it is opened again, then its rows show in the first frame after the click.
  - b. Given 11 threads opened in turn, when the first opens again, then it opens as LAYOUT-LOADING-01 says for a thread not cached.
  - c. Given a short Native thread not in the cache, when the pointer rests on its row for 150 ms, then one `thread/turns/list` for it is sent and no `thread/resume` or `trebell/thread/seen`; when the person then clicks it, its newest turns show in the first frame after the click, and the open sends at most what PERF-P5 allows.
  - d. Given the pointer moved across ten rows without resting 150 ms on any, then no request is sent.
  - e. Given the cache full with 10 threads the window opened, when frames of an eleventh thread come, then none of them is kept, and when that thread opens it is read whole, as a thread not cached.
  - f. Given a thread only touched by frames among the cached ones, when the window opens one more thread than the cache holds, then that touched thread is the one dropped, and every thread the window opened stays.
- **Test hooks:** `data-tb="lane.opening"` (LAYOUT-LOADING-01); PERF-P4's readings; the e2e suite's record of the socket's outgoing frames (PERF-P5); the store's unit tests of the cache.
- **Sources:** `src/agent-relay.mjs:2373-2398`; as of `86814b1f`, `src/agent-relay.mjs:1812-1838` and `ui-next/src/store/timeline.ts:116-150`; LAYOUT-LOADING-01; PRIN-NATIVE-01; PERF-P4; PERF-P5.

### CONV-HISTORY-03 Messages sent in a terminal

- **Milestone:** M2.
- **What the person sees:** a Claude Code thread they went on with in a terminal has those messages too, as they open it or come back to the window: each in its place, with Claude Code's reply and the time it was sent. One line under the first of them says that they were sent in Claude Code, outside Trebell Code, and how many there are. Their steps are not shown, only what was said.
- **States:** nothing was added / added.
- **Data:** turns of their own (WIRE-CLAUDE-02).
- **Rules:**
  - They are the person's own doing: the thread is not marked unseen while they look at it, and nothing announces them.
  - They read as every other turn: they can be copied, searched, and gone on from.
- **Checks:**
  - a. Given a shown thread and two messages sent in a terminal, when the window gets the focus, then both show under the last turn, the first with its line, and the message being written stays.
- **Test hooks:** `ui-next/e2e/harness-submit.spec.js`.
- **Sources:** WIRE-CLAUDE-02.

## Requests

### CONV-REQ-01 Approvals, questions and forms in the conversation

- **Milestone:** M1 (approvals and questions, with 05-requests' cards), M2 (forms).
- **What the person sees:** a request shows in its turn, after the step that waits on it, as a card that never folds and that no visibility setting hides. An approval's step reads "waiting for approval". For any request the working line reads "Waiting for you" with its mark at rest (CONV-LIVE-01). Once answered, the card becomes one line in its place, even after the turn folds (CONV-FOLD-02). A typed form's line says "Answered", "Declined" or "Cancelled", never what the person entered. A permission question in its place says "Allowed once" or "Allowed for this session" after an Allow. A form the window cannot show gets a warning instead. The cards, answers, warnings and keys are 05-requests'.
- **States:** waiting / answered / settled / moved / refused.
- **Data:** the server's requests and their end (WIRE-REQUEST-01; `serverRequest/resolved`, WW-NOTE-4); the thread record's `pending` (WIRE-FEED-03); the form card and refusal (REQUEST-FORM-01).
- **Rules:**
  - A waiting request is never folded, never hidden and never counted as a step.
  - An answered request's line and a refused form's warning are never folded either, and every value of the visibility setting shows them (CONV-VIS-01).
  - Requests after the same step stay in arrival order. Answering a form never answers or displaces a neighbouring approval. The new UI refuses at once every request it cannot answer (WIRE-REQUEST-01, WW-REQ-10).
- **Checks:**
  - a. Given a Native write waiting on its approval, then its card shows after the write's step, the step reads "waiting for approval", and the working line reads "Waiting for you".
  - b. Given that approval answered, then the card becomes one line, the turn goes on, and after the turn ends and folds that line is still in view, in its place, while the write's step is folded.
  - c. Given a form and approval after the same step, when the person submits the form, then its line stays before the still waiting approval and both lines keep their order after folding.
- **Test hooks:** `data-tb="turn.request"` with `data-tb-kind="approval|question|form"` and `data-tb-state="waiting|answered|settled|moved|refused"`.
- **Sources:** WIRE-REQUEST-01; WW-REQ-1, WW-REQ-8, WW-REQ-10, WW-NOTE-4; LEDGER-CONV-42, LEDGER-CONV-174.

## The ledger's conversation rows of M1

Every row of `ledger.md` in the conversation area with milestone M1, and the item or chapter that carries it. A row a later milestone's item finishes says which part waits. A row whose behaviour the new UI changes is marked restated, with the rule that carries it now; no row is mapped to an item that does otherwise. Rows marked (server) or (moves to the server) in the ledger are carried where the server's work is specified; the conversation shows what the server reports of them and nothing more.

| Ledger row | Carried by |
|---|---|
| LEDGER-CONV-1 | CONV-TEXT-01, CONV-TEXT-02 |
| LEDGER-CONV-2 | CONV-STREAM-01 |
| LEDGER-CONV-3 | CONV-TEXT-02 |
| LEDGER-CONV-4 | CONV-MSG-01 (the files named under the message); that Edit from here brings them back is CONV-EDIT-01's (M4) |
| LEDGER-CONV-5 | CONV-MSG-01, CONV-LIVE-03 |
| LEDGER-CONV-6 | CONV-STEP-03 |
| LEDGER-CONV-7 | CONV-TEXT-01 |
| LEDGER-CONV-8 | CONV-HISTORY-01 |
| LEDGER-CONV-9 | CONV-HISTORY-01 (a page that fails); the history gap a find hit opens is 08-palette-and-find's |
| LEDGER-CONV-10 | CONV-SCROLL-01, CONV-WIDTH-01 |
| LEDGER-CONV-11 | CONV-RETRY-01 |
| LEDGER-CONV-12 | CONV-RETRY-01, CONV-LIVE-02 |
| LEDGER-CONV-13 | CONV-ERROR-01 |
| LEDGER-CONV-14 | CONV-TEXT-01, CONV-STREAM-01, CONV-LIVE-03 |
| LEDGER-CONV-15 | CONV-REPLACED-01, restated: a failed or replaced attempt never stands as the turn's answer, while what the model wrote before a tool call stays in view, in order |
| LEDGER-CONV-16 | CONV-STOP-01, restated the same way: text a Stop cut off never stands as the answer; it stays in view as commentary, and the turn ends stopped without a reply |
| LEDGER-CONV-17 | CONV-SYNC-03, CONV-REPLACED-01 |
| LEDGER-CONV-18 | None: dropped in the ledger as stale; LEDGER-CONV-14 carries today's rule |
| LEDGER-CONV-19 | CONV-SYNC-03, CONV-ROWS-01, CONV-FOLD-01 (a stopped turn that is the thread's newest opens as it showed live, after a reload too) |
| LEDGER-CONV-20 | CONV-REASON-01 |
| LEDGER-CONV-21 | CONV-STEP-02 |
| LEDGER-CONV-22 | CONV-CHANGES-01 (the Diff tab is M4's) |
| LEDGER-CONV-23 | CONV-STEP-01 |
| LEDGER-CONV-24 | CONV-STEP-02 |
| LEDGER-CONV-25 | CONV-STEP-01, CONV-STEP-03 |
| LEDGER-CONV-26 | CONV-FOLD-01, CONV-FOLD-02, restated: each turn's work folds under its own line, which opens and folds in place; a completed or failed turn folds when it ends rather than when the next turn starts, and a stopped one stays open until the thread's next message is sent, after a reload too; stored turns open folded, their failed steps counted and in view and every reply shown as done, so the newest finished turn no longer opens by itself |
| LEDGER-CONV-27 | CONV-HISTORY-01 (pages hold whole turns, so no turn is cut) |
| LEDGER-CONV-28 | CONV-FOLD-01, CONV-HISTORY-01 |
| LEDGER-CONV-29 | CONV-FOLD-01, CONV-ROWS-01 |
| LEDGER-CONV-30 | CONV-SYNC-03 |
| LEDGER-CONV-31 | CONV-LIVE-01, CONV-FOLD-01 (the working line is the new send's own and never takes an earlier turn's fold; the person folds a running turn's work on its working line, also before the turn starts, and that choice holds once it starts and after it ends) |
| LEDGER-CONV-32 | CONV-STOP-01 |
| LEDGER-CONV-33 | CONV-COMPACT-01 |
| LEDGER-CONV-34 | CONV-ROWS-01 |
| LEDGER-CONV-35 | CONV-STOP-01 |
| LEDGER-CONV-36 | CONV-ERROR-01 |
| LEDGER-CONV-37 | CONV-ERROR-01 |
| LEDGER-CONV-38 | CONV-ERROR-01 |
| LEDGER-CONV-39 | CONV-LIVE-01 |
| LEDGER-CONV-40 | CONV-STEP-03, CONV-NOTICE-01 |
| LEDGER-CONV-41 | CONV-RETRY-01 |
| LEDGER-CONV-42 | CONV-STEP-01, CONV-REQ-01 |
| LEDGER-CONV-43 | CONV-COMPACT-01 |
| LEDGER-CONV-44 | CONV-SYNC-03, CONV-LIVE-03 |
| LEDGER-CONV-45 | CONV-CHANGES-01 |
| LEDGER-CONV-46 | CONV-HISTORY-01 |
| LEDGER-CONV-47 | CONV-STOP-01 |
| LEDGER-CONV-137 | CONV-STEP-02 |
| LEDGER-CONV-138 | CONV-STEP-02 |
| LEDGER-CONV-139 | CONV-STEP-02, CONV-CHANGES-01 |
| LEDGER-CONV-140 | CONV-STEP-03 |
| LEDGER-CONV-141 | CONV-FOLD-01 (the turn's step count); the Runtime tab's count is 06-right-panel's (M4) |
| LEDGER-CONV-142 | CONV-STEP-02 |
| LEDGER-CONV-151 | CONV-STEP-01 |
| LEDGER-CONV-152 | CONV-STEP-03 |
| LEDGER-CONV-153 | CONV-STEP-03 |
| LEDGER-CONV-154 | CONV-ROWS-01 |
| LEDGER-CONV-155 | CONV-STEP-03 |
| LEDGER-CONV-156 | CONV-COMPACT-01 |
| LEDGER-CONV-157 | CONV-STEP-02 |
| LEDGER-CONV-158 | CONV-STEP-03 |
| LEDGER-CONV-161 | CONV-RETRY-01 (Native's waits as phases; the other harnesses' retry lines in M2) |
| LEDGER-CONV-173 | 15-wire (WIRE-USAGE-01: the server keeps the turn's usage); the composer's context meter is 04-composer's |
| LEDGER-CONV-174 | CONV-STEP-01 |
| LEDGER-CONV-175 | CONV-STEP-03 |
| LEDGER-CONV-176 | The server (Native's loop words calls that never ran for the model); CONV-STEP-03 shows those calls as not run |
| LEDGER-CONV-180 | CONV-STEP-03 |
| LEDGER-CONV-181 | CONV-RETRY-01 |
| LEDGER-CONV-182 | CONV-COMPACT-01 |
| LEDGER-CONV-183 | CONV-NOTICE-01 |
| LEDGER-CONV-184 | CONV-SYNC-01 (WIRE-RESYNC-01) |
| LEDGER-CONV-185 | 15-wire (WIRE-SUBMIT-02's `compaction` step, S1-10b); its divider is CONV-COMPACT-01 |
| LEDGER-CONV-189 | CONV-TEXT-02, CONV-REPLY-01 |
| LEDGER-CONV-195 | 15-wire (WIRE-SUBMIT-02's `context` step, S1-10b) |
| LEDGER-CONV-196 | 15-wire (WIRE-SUBMIT-02's `context` step, S1-10b) |
| LEDGER-CONV-197 | 15-wire (WIRE-SUBMIT-02's `context` step, S1-10b) |
| LEDGER-CONV-198 | 15-wire (WIRE-SUBMIT-02's `context` step, S1-10b) |
| LEDGER-CONV-199 | CONV-ROWS-01, CONV-LIVE-03; a queued follow-up's place is 04-composer's |
| LEDGER-CONV-200 | 15-wire (WIRE-SUBMIT-01: the server builds the turn with the shared modules) |
| LEDGER-CONV-201 | 15-wire (WIRE-SUBMIT-01: the same parameters as the classic; `tests/native-one-config-parity.test.mjs`) |
| LEDGER-CONV-202 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-CONV-203 | 15-wire (WIRE-SUBMIT-01) |
| LEDGER-CONV-204 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-CONV-205 | 15-wire (WIRE-SUBMIT-01; WW-NEW-4) |
| LEDGER-CONV-206 | CONV-STREAM-01 |
| LEDGER-CONV-207 | CONV-TEXT-01, CONV-REASON-01 |
| LEDGER-CONV-208 | CONV-REASON-01 |
| LEDGER-CONV-209 | CONV-TEXT-01 |
| LEDGER-CONV-210 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-CONV-212 | CONV-REASON-01 |
| LEDGER-CONV-213 | CONV-REASON-01 |
| LEDGER-CONV-214 | CONV-REASON-01 |
| LEDGER-CONV-215 | CONV-HISTORY-01 |
| LEDGER-CONV-216 | CONV-REASON-01 |
| LEDGER-CONV-217 | 08-palette-and-find (a find hit older than the turns loaded) |
| LEDGER-CONV-219 | CONV-MSG-01 |
| LEDGER-CONV-223 | CONV-SCROLL-04 |
| LEDGER-CONV-224 | CONV-HISTORY-01 |
| LEDGER-CONV-225 | CONV-SCROLL-03 |
| LEDGER-CONV-227 | CONV-STEP-01 |
| LEDGER-CONV-228 | CONV-STEP-01 |
| LEDGER-CONV-229 | CONV-STEP-01 |
| LEDGER-CONV-230 | CONV-STEP-01 |
| LEDGER-CONV-231 | CONV-STEP-01 |
| LEDGER-CONV-232 | CONV-STEP-01 |
| LEDGER-CONV-233 | CONV-STEP-01 |
| LEDGER-CONV-234 | CONV-STEP-03 |
| LEDGER-CONV-235 | CONV-ROWS-01 |
| LEDGER-CONV-236 | CONV-HISTORY-01, CONV-STEP-03 |
| LEDGER-CONV-237 | CONV-HISTORY-01 |
| LEDGER-CONV-238 | CONV-FOLD-01, CONV-GROUP-01 |
| LEDGER-CONV-239 | CONV-COMPACT-01 |
| LEDGER-CONV-240 | CONV-FOLD-01, restated: no finished turn opens by itself; a stopped turn stays open while it is the thread's newest, and none is open while a sent message waits for its turn unless the person opened it |
| LEDGER-CONV-243 | CONV-FOLD-01 |
| LEDGER-CONV-244 | CONV-FOLD-01 |
| LEDGER-CONV-245 | CONV-LIVE-01, CONV-FOLD-01 |
| LEDGER-CONV-246 | CONV-ERROR-01, CONV-FOLD-02 |
| LEDGER-CONV-247 | CONV-ERROR-01, CONV-FOLD-02 |
| LEDGER-CONV-248 | CONV-HISTORY-01 |
| LEDGER-CONV-249 | CONV-ERROR-01 |
| LEDGER-CONV-250 | CONV-FOLD-01 |
| LEDGER-CONV-251 | The server (Native's Anthropic lane); the turn's end shows as CONV-ERROR-01 |
| LEDGER-CONV-252 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-CONV-253 | CONV-ERROR-01 |
| LEDGER-CONV-254 | CONV-FOLD-01, CONV-LIVE-01; the context reading is 04-composer's |
| LEDGER-CONV-258 | CONV-RETRY-01, CONV-NOTICE-01 |
| LEDGER-CONV-263 | CONV-TEXT-01 |
| LEDGER-CONV-264 | CONV-ERROR-01, CONV-LIVE-01 |

## The settings of M4 in this chapter

Each stands in the section of 09-settings its id begins with, in the form of SETTINGS-ROW-01. The item says what it does.

| Setting | Name | Control | As it comes | Kept in | Place | Found by | Item |
|---|---|---|---|---|---|---|---|
| `general.afterLimit` | When a usage limit ends a turn | choice: Ask, Go on when it resets, Put the thread away until then | Ask | `afterLimit`: `ask`, `goOn`, `putAway` | More | limit, reset, resume, wait, quota | CONV-LIMIT-01 |
| `general.quietLong` | A long thread that was quiet for a while | choice: Say what the next message costs, Compact first, Say nothing | Say what the next message costs | `longQuietThreads`: `say`, `compact`, `nothing` | More | cache, cost, idle, expensive, resume | CONV-LONG-01 |
| `general.compactAhead` | Prepare the summary while the work goes on | switch | Off | `compactAhead` | More | summary, background, pause, compact | CONV-LONG-01 |
| `look.wrapCode` | Long lines of code in replies | choice: Scroll, Wrap | Scroll | `nextUi.wrapCode` | More | wrap, long lines, code, scroll | CONV-CODE-01 |

`browser.links` ("Web links open in") stands in the section Browser with 21-browser's table and does what CONV-LINKS-01 says. `afterLimit`, `longQuietThreads` and `compactAhead` are new keys of the settings' top level, each with its check in `updateSettings` (SETTINGS-SAVE-01), and count for every project alike.

## What loads when, and what is measured

Each part is code of its own that loads with the first use of it (PERF-BUDGET-02, PERF-BUDGET-05). The sizes are targets until the part is built; its limit is then the size measured (PERF-BUDGET-03). The first load gains none of it.

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| Links: looking names up, cards, menus | the first finished text near the view | 6 KB | one request for all the names of a text; a thread of 200 turns opens as fast as before | CONV-LINKS-01 |
| Quoting, marking and copying | at rest after the first reply | 5 KB | a marking over 200 turns copied within 300 ms | CONV-QUOTE-01, CONV-EXPORT-01 |
| The marks at the edge | after the first page of a thread of three messages | 3 KB | no drawing while a reply streams (PERF-P1) | CONV-MAP-01 |
| Diagrams | the first `mermaid` block that is closed | 150 KB, and 10 to 60 KB for each kind | a flowchart of 50 parts within 500 ms | CONV-TEXT-05 |
| Formulas | the first formula | 80 KB, and the letters it uses | 100 formulas within 200 ms | CONV-TEXT-05 |
| Tables' copies, boxes, folded parts, the buttons of code | the first such block | 5 KB | nothing moves as they come | CONV-TEXT-05, CONV-CODE-01 |
| The viewer | the first picture that is pressed | 9 KB | the picture within 100 ms, from what the window has | CONV-VIEWER-01 |
| Pages and small apps | the first card near the view | 7 KB | at most four frames run | CONV-EMBED-01, CONV-APP-01 |
| All of an output, hits | the first "All of it", the first search opened | 5 KB | 80,000 lines with at most 200 drawn | CONV-OUTPUT-01 |
| The side question, the form of a file, the lines of a fork | the first use of each | 6 KB together | the side question open within 100 ms | CONV-SIDE-01, CONV-EXPORT-01 |

At idle, with a thread open and no turn running, nothing of this asks for anything (PERF-P6).

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-110 | `trebell/thread/fork`: a fork from any turn that has ended, also while one runs, in every harness, by its own copy or handed over; the kind `side`; `from` and `forks` on a thread | CONV-FORK-01, CONV-SIDE-01 |
| S4-111 | `afterLimit`, `trebell/thread/afterLimit`, `waits` in a thread's record: a turn that goes on when its limit resets, its tries, over a restart; a thread put away until then | CONV-LIMIT-01 |
| S4-112 | `trebell/thread/fresh`: a session that begins anew in the same thread and is handed nothing, as a stretch of its own (S4-69), in Codex too | CONV-FRESH-01 |
| S4-113 | What a message says of itself: `about` on each thing that went along, `names` for the skills and keys in its words, `by`; `GET /api/attachments/file`; `POST /api/attachments/quote`; a code for a Claude Code that is stuck in Plan mode | CONV-MSG-01, CONV-QUOTE-01, CONV-EDIT-01, COMPOSER-CHIP-01 |
| S4-114 | `GET /api/threads/messages` and `GET /api/threads/pictures`: those of a whole thread, whatever of it is loaded | CONV-MAP-01, CONV-VIEWER-01, COMPOSER-HISTORY-01 |
| S4-115 | Long outputs kept whole beside the thread, `GET /api/threads/output`, and the hits of a search as files and lines | CONV-OUTPUT-01 |
| S4-116 | `POST /api/threads/save`, its job `thread.save`, and `GET /api/threads/text`: a conversation as a web page, as Markdown and as text | CONV-EXPORT-01 |
| S4-117 | `POST /api/git/named`: which numbers and IDs of a text name a pull request, an issue or a commit | CONV-LINKS-01 |
| S4-118 | The tool `show_page`, the pages a thread keeps, `POST /api/thread-page` | CONV-EMBED-01 |
| S4-119 | Small apps of MCP servers: a connection of Trebell Code's own to a server, `POST /api/connections/app`, what an app may do | CONV-APP-01 |
| S4-120 | `quiet` and `compactsAt` with a thread's usage, `compactFirst` in a submit, compacting a thread that went quiet, `compactAhead` in each harness | CONV-LONG-01 |

A classic window's requests carry none of the new fields and get today's answers. Every new route, method and item has a schema in `src/ui-protocol/` under the name its item gives. Two new development dependencies come with this chapter, `mermaid` and `katex` (both MIT), used in the new UI's bundle alone.

## Carried

What this chapter carries of M4. The rows and features of the composer stand at the end of 04-composer, those of the requests at the end of 05-requests.

### Ledger rows

| Row | Item |
|---|---|
| LEDGER-COMP-139 | CONV-QUOTE-01, restated: the chip gives the first words, or the reply's time, and the length |
| LEDGER-CONV-59 | CONV-EDIT-01 (check d) |
| LEDGER-CONV-108 | CONV-QUOTE-01 (check b) |
| LEDGER-CONV-110 | CONV-QUOTE-01, restated: the sentence goes with a message that has quotes and no words, and never stands in the message box |
| LEDGER-CONV-111 | CONV-QUOTE-01 (check c) |
| LEDGER-CONV-112 | CONV-EXPORT-01 (check b) |
| LEDGER-CONV-120 | CONV-EDIT-01 (check a) |
| LEDGER-CONV-122 | CONV-QUOTE-01 (check h) |
| LEDGER-CONV-127 | CONV-FORK-01 (check g), with CHECKPOINT-BACK-01 for going back |
| LEDGER-CONV-128 | CONV-QUOTE-01 (check c) |
| LEDGER-PAL-26 | CONV-EXPORT-01 (check c), restated: a reply stands under its harness's name |

From earlier steps (their milestone is not M4):

| Row | What waited | Item |
|---|---|---|
| LEDGER-CONV-4 | files come back with Edit from here | CONV-EDIT-01 (check a) |

### Features

| Feature | Item |
|---|---|
| P-345 | CONV-LIMIT-01 (S4-111) |
| P-348 | CONV-LINKS-01, with FILES-OPEN-01 |
| P-350 | CONV-CODE-01, with CONV-STEP-02 for a step |
| P-351 | CONV-MSG-01 (S4-113), COMPOSER-CHIP-01, CONV-VIEWER-01 |
| P-368 | CONV-FORK-01 (S4-110), COMPOSER-SLASH-01 |
| P-369 | CONV-FRESH-01 (S4-112) |
| P-396 | CONV-LONG-01 (S4-120) |
| P-397 | CONV-LONG-01 (S4-120) |
| P-398 | CONV-SIDE-01 (S4-110) |
| P-486 | CONV-OUTPUT-01 (S4-115) |
| P-488 | CONV-MEDIA-01 |
| P-489 | CONV-VIEWER-01 (S4-114) |
| P-490 | CONV-LINKS-01 (S4-117) |
| P-491 | CONV-LINKS-01 |
| P-492 | CONV-MSG-01 |
| P-493 | CONV-MSG-01 (S4-113), COMPOSER-CHIP-01 |
| P-494 | CONV-MSG-01 |
| P-495 | CONV-CODE-01 |
| P-496 | CONV-TEXT-05 |
| P-497 | CONV-TEXT-05 |
| P-645 | CONV-EMBED-01 (S4-118) |
| P-646 | CONV-APP-01 (S4-119) |
| P-649 | CONV-CODE-01 |
| P-650 | CONV-TEXT-05 |
| P-651 | CONV-CODE-01 |
| P-652 | CONV-TEXT-05 |
| P-653 | CONV-TEXT-05, CONV-TEXT-01 |
| P-654 | CONV-EXPORT-01 |
| P-655 | CONV-MSG-01 (S4-113) |
| P-656 | CONV-QUOTE-01 (S4-113) |
| P-657 | CONV-QUOTE-01 |
| P-658 | CONV-QUOTE-01, with `addToMessage` of KEYS-TABLE-02 |
| P-659 | CONV-FORK-01 (S4-110) |
| P-660 | CONV-FORK-01 |
| P-661 | CONV-MAP-01 (S4-114) |
| P-665 | CONV-OUTPUT-01 (S4-115) |
| P-667 | CONV-VIEWER-01, COMPOSER-DRAW-01 |
| P-670 | CONV-LINKS-01, with DESKTOP-LINKS-01 |
| P-671 | CONV-LINKS-01 (check b) |
| P-680 | CONV-LONG-01 (S4-120), COMPOSER-CONTEXT-01 |
| P-754 | CONV-MSG-01 (check j) |
| P-791 | CONV-EXPORT-01 (S4-116) |
| P-793 | CONV-EDIT-01, CONV-FORK-01, with CHECKPOINT-BACK-01 |
| P-795 | CONV-QUOTE-01 |
