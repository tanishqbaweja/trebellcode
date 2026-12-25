# 03 Conversation

How a thread's conversation shows the model's work as it happens: the rows a turn is made of, the live turn while it runs, how text streams and how a window catches up, how a turn ends and folds, the step visibility and width settings, scrolling, history, and errors, waits, limits and stops. Approvals, questions and forms have their own chapter, 05-requests; this one says only what the conversation shows of them (CONV-REQ-01).

In M1 the conversation runs Trebell Native threads; an item names where it extends to the other harnesses in M2. Every fact a row shows comes from the server, in the shapes of 15-wire: the conversation works out its own layout and nothing else (PRIN-THIN-01). Its words are in `strings.md` under `conv.*`.

Lines in this chapter's data and sources lines are as of `land-218` at `5262daff`.

**Changelog.**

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
- **What the person sees:** one column of rows, oldest at the top. Each turn reads, top to bottom: the person's message; the turn's line (the working line while the turn runs, the fold line once it ends: CONV-LIVE-01, CONV-FOLD-01); the turn's items in the order they started (the model's text, its reasoning, its tool steps, notices, and any message the person steered in); and, while the turn runs, the live tool line at its end (CONV-LIVE-02). A compaction divider sits between turns (CONV-COMPACT-01). Text is never set apart from the steps: what the model wrote before a tool call reads just above that call's step.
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

- **Milestone:** M1 (the bubble, its files and a message steered into the turn), M2 (the note on a steered message that a harness reports it never took in).
- **What the person sees:** the message in a bubble on the right of the lane, about three quarters of the lane wide at most, its text as written (line breaks kept, in its own direction). Under the text, each file it went with by its name: a picture, a recording, a file attached or mentioned, a long pasted text kept as a file. The bubble shows the moment the person sends, before the server answers, and stays in place when the server's copy of the message takes over. A message the person steered into a running turn shows inside that turn, where it went in, marked "Sent during the turn". From M2 one that its harness has and has not read yet says so, "Waits until Claude Code reads it". A message steered just before a Trebell Native turn ends (by a Stop or by itself) can miss that turn's model, and it still reads "Sent during the turn", since the next turn has it. From M2, a harness that reports the steered messages it never took in before a Stop (Claude Code) has each say so under its text, in the server's words, and its text and files go back to the composer.
- **States:** sending (shown at the press, the server's copy not yet come) / sent / waiting in the turn until its harness reads it / steered into the turn / not sent (the server's note, M2) / taken back (the send failed before its turn existed, so the bubble leaves and the draft goes back, WIRE-SUBMIT-04).
- **Data:** the `userMessage` item: its text, its file parts (`localImage`, `localAudio`, `mention`, each a path and an optional name; `FILE_INPUTS`, `src/agent-relay.mjs:96-101`) and its `clientId`, which the submit stores from the window's `clientMessageId` (WIRE-SUBMIT-01; null today, `src/agent-thread-store.mjs:302`); a file's name from its path (`attachmentName`, `src/attachment-line.mjs:22`, as the classic shows it, `ui/src/App.jsx:603`); a steered message, `steer-<id>` with an id of the relay's own, added to the running turn with `item/completed` (`src/agent-relay.mjs:2863-2864`); Native keeps the steered messages it has not taken in until its turn ends and then drops them with no event (`pendingSteering`, `src/native-agent-session.mjs:945`); (M2) the note on a steered message a Stop left untaken, `item/notSent` with the server's sentence, sent only for a harness whose stopped turn names those messages (Claude Code's `notTaken`, `src/claude-agent-session.mjs:1313-1314`; `markNotTaken`, `src/agent-relay.mjs:1768-1779`); the turn's start, whose items begin with the message (`turn/started`, `src/agent-relay.mjs:2779`).
- **Rules:**
  - The bubble shows within one frame of the press. The server's copy takes the bubble's place under the same key: the message's client id matches the item's `clientId`, or the submission's turn when the item has none (WIRE-SUBMIT-02's rule).
  - A harness reads a message sent into its turn once the step that runs is over, which can be minutes. Where it says when (Codex, Claude Code, Trebell Native), the message stands in the turn from the moment it was sent, marked "Waits until Codex reads it", and takes "Sent during the turn" in place once it was read (the item's `waits`, WIRE-SHAPE-02). When the turn ends first it was not sent: the note says so and the draft comes back.
  - The message's text is the server's copy once it comes, with secrets redacted by the server (WIRE-SHAPE-02's rule).
  - Files show by name only, the one the person attached them under and never the longer one Trebell saved them by, each with a mark of its kind; the full path is in the name's tooltip. They show the same live, after the thread is opened again and after a reload.
  - A message is never cut short; a very long one scrolls with the conversation.
  - A message on its way shows in every window that opens its thread meanwhile, also after a reload, with the working line and the steps of its send, and no window offers to send it again. The server sends it, so it goes also when the window that sent it is closed. If it fails, only that window has the draft back, or, once it is gone, one that shows the message (WIRE-SUBMIT-06).
  - The note on a message not sent comes only from the server. It takes the place of "Sent during the turn" and appears below that message with its files, even folded or after a reload. A Stop alone does not imply failed delivery.
  - Only the window that owns the matching steer and submission returns its original draft to the same thread. A queued message sent now into the turn is the steer of the window where Send now was pressed, and comes back as it stood in the queue. The note's turn, the thread's harness and the client id must match. Keep newer edits and files. A duplicate frame, a later page or another window reading the stopped turn never returns the same draft a second time.
  - Edit from here (rewinding the thread to before a message) is M4, with the checkpoints (LEDGER-CONV-114 to LEDGER-CONV-120); M1 offers no action on the bubble.
- **Checks:**
  - a. Given a draft "Fix the offsets" with `log.txt` attached, when the person sends, then the bubble reads "Fix the offsets" with `log.txt` under it in the next frame; when the server's copy comes, the bubble keeps its key; after a reload it reads the same.
  - b. Given a Native turn running a command, when the person steers in "Also run the tests", then the bubble shows inside the running turn after the command's step, marked "Sent during the turn".
  - c. (M2) Given a Claude Code turn stopped while "Also run the tests", steered in, waits behind a command, when `item/notSent` comes for it with the note "Not sent: Claude Code had not taken this message in when the turn was stopped.", then the bubble shows the note, and the composer holds "Also run the tests" again.
  - d. Given a submission that fails with `files-missing` before its turn, then the bubble leaves and the draft is back in the composer (WIRE-SUBMIT-04).
  - f. Given a message waiting for its harness to compact first, when the person reloads the window or opens the thread in another one, then both show the message on its way under the running compaction, and it goes once.
  - g. Given a Codex turn running a command, when the person sends "And the docs" into it, then the bubble stands in the turn at once and waits, also after a reload; once the command is over it reads sent during the turn. Given a second one and a Stop before Codex read it, then its note says it was not sent, live and later, and the composer holds it again.
  - h. Given a Trebell Native turn that runs a long command, when the person sends "Also run the tests" into it, then the bubble waits until the command is over and the model gets the message, and reads sent during the turn from then on, also in a window that opens the thread meanwhile. The same for a Claude Code turn, whose own frames say when. A classic window gets what it always got.
  - e. Given a Native turn that the person stops right after steering in "Also run the tests", then the bubble stays in the turn marked "Sent during the turn", no note shows under it, live and after a reload, and the composer keeps what it held.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="userMessage"` and `data-tb-state="sending|sent|waiting|steered|notSent"`; `data-tb="message.file"` with `data-tb-file-kind="image|audio|file"`; `data-tb="message.steered"`; `data-tb="message.notSent"` (M2).
- **Sources:** `ui/src/App.jsx:598-604`; `src/agent-relay.mjs:96-101`, `:1768-1779`, `:2833-2866`; `src/native-agent-session.mjs:945`; `src/claude-agent-session.mjs:1313-1314`; LEDGER-CONV-4, LEDGER-CONV-5, LEDGER-CONV-219, LEDGER-COMP-65.

### CONV-TEXT-01 The model's text: commentary and the final reply

- **Milestone:** M1 (Trebell Native's model calls), M2 (each stretch of a relay harness's text, S2-2; Codex's messages).
- **What the person sees:** the model's text as Markdown, full width in the lane with no bubble, where it was written. Text the model wrote on its way (commentary) reads in the same face as the reply, a step lighter in colour, so the eye finds the answer. The text that is the turn's answer (the final reply) reads at full strength and stays in view after the turn folds. Markdown shows headings, emphasis, lists, links, tables and code blocks; a single line break in the text stays a line break, so text written one item per line keeps its lines. A web or mail link opens in a new tab that cannot reach back to the app; a link to a file opens that file under the reply (CONV-FILE-01); any other link reads as plain text with its target in the tooltip. Text a turn had written when Trebell restarted while it ran stays where it was, read as commentary under a quiet note, "Cut off when Trebell restarted", and never stands as the turn's answer.
- **States:** open (streaming, its phase not known yet) / commentary / final / superseded (CONV-REPLACED-01) / cut off by a restart.
- **Data:** the `textSegment` item with its `phase` (`commentary`, `final`, or null while open) and `text` (WIRE-SEGMENT-01, S1-7a); the turn's reply as a final segment (WIRE-SEGMENT-03); a turn stored before segments, or imported, has its `agentMessage` reply only, which reads as its final text (WIRE-SEGMENT-03); a reply a restart cut off, an `agentMessage` whose id is the turn's reply id followed by `-restart` and a count, `assistant-<turnId>-restart<n>`, which the store keeps when Trebell starts again after it stopped while the turn ran (`keepCutReply`, `src/agent-thread-store.mjs:22-28`, called at `:223-226`), and which timeline reads give, as WIRE-SEGMENT-03 holds back only `assistant-<turnId>`; the classic's Markdown: GitHub-flavoured, raw HTML kept as text, unsafe links dropped (`ui/src/components/ChatMarkdown.jsx:10-21`), single line breaks kept (`ui/src/markdown-breaks.js:1-31`), only absolute web and mail links (`ui/src/markdown-links.js:1-8`).
- **Rules:**
  - A segment open while its phase is not known reads as commentary until its `item/completed` names its phase; a final segment then takes full strength in place, with no other change.
  - The answer of a turn is its one final segment that is not superseded; there is at most one (WIRE-SEGMENT-03's rule). Text never stands as the answer because it came last.
  - A reply a restart cut off (`assistant-<turnId>-restart<n>`) reads as commentary where it stands, under the note "Cut off when Trebell restarted", and is never the answer, whether the turn went on after the restart or ended there; the turn's answer is what it wrote after the restart (its final segment, or its reply item `assistant-<turnId>`). Every other `agentMessage` of a turn without segments reads as its final text.
  - A plan that a harness proposes in its Plan mode (a `plan` item with its text) reads as the answer: it streams, stays in view after the fold and is copied as a reply is.
  - Raw HTML in the text shows as text, never as markup.
  - The Markdown renderer is loaded before the first reply draws, and a reply is never shown as plain Markdown source first (PERF-P7).
- **Checks:**
  - a. Given a reply holding a heading, bold text, a list, a table, a link to `https://example.com`, a link to `src/parser.mjs` and a code block, in a thread with no folder, then each shows as such, the web link opens in a new tab with no opener, and `src/parser.mjs` reads as text with its target in the tooltip.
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

- **Milestone:** M1.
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

- **Milestone:** M2.
- **What the person sees:** where the model's text holds a picture from a web site, its name and its whole address stand in its place, with two choices: Show picture, and Always show pictures from that site. The first loads this picture. The second loads every picture of that site, from then on, in every thread. A picture on its way reads "Loading the picture", and one that cannot be had says so and can be asked for again.
- **Why:** the address of a picture is a message to whoever runs its site. An agent tricked by a text it read can write what it knows into one, and a picture that loads by itself sends that before anyone has seen it.
- **States:** waiting / loading / shown / failed.
- **Data:** the picture's address and its name in the text (`![name](address)`); the sites the person trusts, kept in the browser as `trebell-next:pictures` (`{sites: ["https://example.com"]}`, WIRE-COEXIST-01).
- **Rules:**
  - Nothing is asked of a picture's site before the press: no picture, no preview, no icon. This holds in every text drawn as Markdown: replies, commentary, thoughts, plans and requests.
  - A press shows one address, in this window until it is loaded again, wherever that address stands. Trust is for a site as its address begins (`https://example.com`), never for the sites under it or for the same name without encryption.
  - The site is not told which page showed the picture.
  - A picture in a link shows beside the link, which keeps the picture's name and its own target. A press for the picture never opens the link.
  - An address that is not a full web address is no picture from the web: its name reads as text with the address in the tooltip, as a link's does (CONV-TEXT-01), and nothing is asked for it.
  - The choice lasts while the reply goes on streaming. The keyboard stays with the picture when its button goes.
- **Checks:**
  - a. Given a reply and a thought with pictures from two sites, when the thread opens, then no request leaves for either site, and each picture's place shows its address.
  - b. Given a press on Show picture, then one request goes, for that address, without a referrer, and the picture shows; the others still wait.
  - c. Given a press on Always show pictures from `pictures.example`, then its pictures show, also after a reload, and those of another site wait.
  - d. Given a picture shown while its reply streams, then it stays shown as text arrives and after the turn has ended, and was asked for once.
  - e. Given a site that answers 404, then the place reads "The picture could not be loaded." with the address, and Show picture asks again.
- **Test hooks:** `data-tb="md.picture"` with `data-tb-state="waiting|loading|shown|failed"`; `data-tb="md.picture.show"`, `data-tb="md.picture.always"`; `data-tb="md.pictureText"` on an address that is none of the web.
- **Sources:** `ui-next/src/markdown/pictures.ts`; CONV-TEXT-01; WIRE-COEXIST-01.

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

- **Milestone:** M1 (Trebell Native's tools), M2 (every harness's).
- **What the person sees:** each tool call is one line in the turn, from the moment it starts: a mark of its kind (a command, a file change, a read, a search, an MCP tool, one of Trebell's tools), what it does in plain words, and its status (CONV-STEP-03). Its words name what it did: "Read src/parser.mjs", "Looked for slugify in src", "npm test", "Edited src/parser.mjs". A change says what became of its file ("Created notes.md", "Deleted old.txt", "Moved a.txt to docs/a.txt") and, beside its words, how many lines it added and removed ("+12 −3"). A change that has not gone through names what it attempts ("Write w3.txt", "Edit src/parser.mjs") and takes the past tense ("Wrote w3.txt") only once done. While a step runs, its clock counts beside it from the step's start; a step that was already running when the window opened its thread (or when the page loaded) has no start the window was given, so it reads running with no clock until it ends. Once done, its duration shows in its tooltip when the server reported one. A running command shows the last 6 lines of its output under its line as the output grows (CONV-LIVE-03).
- **States:** the step's status (CONV-STEP-03); its clock running / no clock (its start not known); closed / opened (CONV-STEP-02).
- **Data:** the tool items: in M1, Native's tools as `dynamicToolCall` by `namespace` and `tool` (every Native call carries its namespace, `src/native-agent-session.mjs:720`, `:732`, which the relay makes a `dynamicToolCall`, `src/agent-relay.mjs:324`); from M2 also `commandExecution`, `fileChange`, `mcpToolCall`, `webSearch`, `imageView`, `imageGeneration` (WIRE-SHAPE-02); their start and end (`item/started` with `startedAtMs`, `item/completed` with `completedAtMs`, `src/agent-relay.mjs:2125-2145`), a better name or status in place (`item/tool/progress`), a command's `durationMs`; a resume or `trebell/item/read` can also give the original start of an open item (`liveTurnFor` and `readItem` in `src/agent-relay.mjs`); the classic's naming of a call from its tool and arguments, Native's own first (`dynamicToolLabel`, `ui/src/tool-activity.js:1-139`), and of every kind (`activityRow`, `ui/src/activity-item.js:23-56`), carried over with their tests.
- **Rules:**
  - A step's words come from the classic's naming rules: the file a read names, a search's text, then its file pattern, then its folder by its last part ("Looked through the files" when it names none), a command's line, and an MCP tool, whichever harness calls it, by "{server} / {tool}". Missing arguments never invent a name.
  - A harness's own tool, and Trebell Native's, says what it does and never shows its internal name: a web search by its words, a page by its address, a helper by its task, a skill by its name, a question, a proposed plan, the to-do list, work in the background, work planned for later. The server reads this from the tool's name and what it was called with (WIRE-SHAPE-02). A tool nothing here knows goes by its name in words ("Notebook read", "Browser: click"), and a title a harness wrote for the call stays as it came.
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

- **Milestone:** M1 (Native's tools), M2 (every harness's, and a turn's workspace diff).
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
- **Test hooks:** `data-tb="step.toggle"` with `aria-expanded`; `data-tb="step.body"`; `data-tb="step.command"`, `data-tb="step.path"`, `data-tb="step.facts"`, `data-tb="step.output"`, `data-tb="step.change"` with `data-tb-change-kind`, `data-tb="step.diff"`, `data-tb="step.given"`, `data-tb-hue` on a coloured word of an output, `data-tb-line` on a numbered line, `data-tb="step.note"`, `data-tb="step.log"`, `data-tb="step.copyPath"`, `data-tb="step.hits"` with a `data-tb="step.hit"` each, `data-tb="step.page"`, `data-tb="step.link"`, `data-tb="step.cut"`.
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

- **Milestone:** M2. The press that opens the changes in the right panel's Diff tab comes with that tab (M4).
- **What the person sees:** a turn that changed files ends with one row under its answer: "3 files changed" and, beside it, the lines added and removed ("+12 −3"). Pressing it shows the files, a line each: the file, what became of it when it was not only edited (added, deleted, moved and where to) and its own lines. Pressing a file shows its change under it, in place. A turn's only file shows its change as soon as the row is opened.
- **States:** no row (a turn that runs, or that changed no file) / closed / opened, each file closed or opened.
- **Data:** the turn's `changes` (WIRE-CHANGES-01). A file the turn's edits changed takes its diff from the steps that made it, which the window has already.
- **Rules:**
  - The row shows once the turn ended, however it ended, and stays: folded or not, after a reload, and once more turns came under it.
  - A harness that gives the turn's own diff is taken at its word, since a command can have changed files too: Codex, and OpenCode 1.x, whose word can come after the turn's end and then changes the row. For every other harness and for Trebell Native the turn's edits that went through say it: a file changed twice counts once with the lines of both, and one made and deleted in the same turn does not count.
  - Lines show only where those of every file are known, never a guess. A file that only moved has none, and one whose change is not known says so when opened.
  - A file's change is cut as a step's diff is (CONV-STEP-02), with a count of the lines left out, and scrolls inside itself.
  - However often a harness sends its diff, the turn has one row.
- **Checks:**
  - a. Given a Claude Code turn that edited `src/parser.js` twice, made `notes.md` and failed to edit a third file, when it ends, then under its answer stands "2 files changed" with "+5 −2", and no such row stood there while it ran; it is the same after a reload, and once the thread's next turn ended.
  - b. Given that row, when the person opens it and then `src/parser.js`, then both of its edits show there, in the order they were made, and nothing of the edit that failed.
  - c. Given a Codex turn whose diff Codex sent 64 times, the last with a `package-lock.json` a command wrote, then one row counts both files, and the long one opens to its first 400 lines with the count of the rest; and given what OpenCode sums a turn up to after its end, then the row says that, also after a reload.
- **Test hooks:** `data-tb="turn.changes"` with `data-tb-turn-id`; `data-tb="changes.toggle"` with `aria-expanded`; `data-tb="changes.line"`; `data-tb="changes.files"`; `data-tb="changes.file"` with `data-tb-change-kind`; `data-tb="changes.fileToggle"`; `data-tb="changes.path"`; `data-tb="changes.more"`.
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

- **Milestone:** M1 (the context packet, the send's notices, a session handoff), M2 (the notices of the other harnesses), M3 (a server the turn went without).
- **What the person sees:** a notice is one quiet line in the turn, with a mark of its kind:
  - the repository context the message went with: "Trebell context, 14 files", with its size in tokens;
  - a step of the send that failed but let the turn go on, in the server's words ("Could not save a checkpoint, so this turn's file changes cannot be put back."), marked as a warning;
  - the thread moving to a new session or harness, in the server's words;
  - what a harness itself tells the person (M2): a hook's reason for dropping their message, a switch to another model, a usage limit the turn waits for, a skill it had to skip, what it warns of in its settings, a line one of the person's hooks printed. It shows whole, in the harness's words, marked as a warning when it holds the message or the turn up. What it says between two turns, as when its host ended by itself, stands under the last reply, in no turn, with what the next message does, until the next turn starts;
  - that another model answered than the one the person picked, which one and why as far as the harness says, and that a turn they wanted fast ran at normal speed (M2);
  - that one of the MCP servers the harness started did not come up, or needs a sign-in, with its name and the harness's reason (M2). A Claude Code turn begins without a server that takes longer than 15 seconds to start, and says that of it;
  - a server the turn went without, with the reason: "Went without docs: it needs you to sign in." (M3, `conv.without.*`, CONNECT-REACH-01).

  Every notice stays in view after the turn folds, in its place (CONV-FOLD-02). A notice does not open, and but for a harness's own words it is one line.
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
- **Checks:**
  - a. Given a send in a project whose context step reports 14 files and 3,200 tokens, then the turn shows "Trebell context, 14 files" with "3.2k tokens" first among its items, live and after a reload.
  - b. Given a checkpoint step that fails with its notice, then the turn shows the notice as a warning, and it is still in view after the turn folds.
  - c. Given a General chat's turn, then no context line shows.
  - d. Given a finished turn with its context line, a handoff line and steps, then after the fold the context line and the handoff line are still in view, the steps are not, and pressing the context line opens nothing.
  - e. Given a Claude Code hook that drops the person's message with a reason, then the turn shows that reason once, as a warning, live, folded and after a reload, and has no step and no answer.
  - f. Given a Muse Code host that exits between turns, then a warning under the last reply says so and that the next message starts it again, the turn before it stays finished, and the warning goes as that message's turn starts.
  - g. Given a Claude Code thread on Claude Opus 5.5 with Fast, whose turn Claude Sonnet 5 answers at normal speed, then the turn says both, with Claude Code's reason for the speed, live and after a reload. The next turn, which goes the same way, says neither again.
  - h. Given a harness that speaks the Agent Client Protocol and sends a note as its session starts and one in the middle of its reply, then the first stands first in the turn, the second after the words it came in, and the reply holds neither.
  - i. Given a Codex thread whose Codex warns of a key in its settings with each start, and a hook that prints a line in color, then each shows once in the thread, as clean text, with the file and line of the setting.
  - j. Given Claude Code, or OpenCode 1.x or 2, with one MCP server that did not start and one that needs a sign-in, then the thread's first turn names both, with the reason, and its second turn neither.
  - k. Given a Claude Code thread with the servers docs, which hangs, and jira, then the live tool line reads "Starting the MCP servers docs, jira" after a second, the turn begins after 15 seconds at most with jira's tools, and says once that docs did not start, that it took longer than 15 seconds, and what gives a slow server longer.
- **Test hooks:** `data-tb="turn.item"` with `data-tb-kind="context"`, `sessionHandoff` or `notice`; `data-tb="turn.notice"` with `data-tb-kind="checkpoint|context|form|harness|sessionHandoff|server"` and `data-tb-tone="info|warning"`, and on a server's `data-tb-server` and `data-tb-why`.
- **Sources:** `src/agent-relay.mjs:436-442`, `:2783-2786`; `ui/src/turn-support.js:452-500`; WIRE-SUBMIT-02; LEDGER-CONV-57, LEDGER-CONV-61, LEDGER-CONV-76, LEDGER-CONV-90, LEDGER-CONV-91, LEDGER-CONV-183, LEDGER-CONV-218, LEDGER-CONV-258; `src/claude-notes.mjs`; `src/codex-notes.mjs`; `#note` in `src/acp-agent-session.mjs`; `#toldSpeed` in `src/native-agent-session.mjs`.

### CONV-ERROR-01 How a turn ends without an answer

- **Milestone:** M1.
- **What the person sees:** a turn that failed ends with an error line after its last row, saying what happened in plain words, as the server words it (a provider's refusal with its reason, never a raw JSON body), and it stays in view after the fold. A turn that finished with no reply ends with "The turn finished without a reply." A turn the person stopped needs no line of its own: its fold line says it stopped (CONV-FOLD-01). One that something else stopped, such as one of the person's hooks in Codex, ends with a warning line that says what and why. These lines show live, after a reload and when the thread is opened again.
- **States:** failed (its error) / finished without a reply / stopped by the person (the fold line only) / stopped by something else (what stopped it).
- **Data:** the turn's end, `turn/completed` with `status` `failed` and `error.message`, and the `error` notification before it (`src/agent-relay.mjs:1975-1978`, `:1937`); a provider's refusal in plain words (`plainProviderFailure`, `src/provider-failure-words.mjs:46`); a turn stopped at a provider's limit or refusal says so (`earlyStopFailure`, `src/agent-relay.mjs:870-875`); a turn run again after a restart ends with its last run's error (`restartTurn`, `src/agent-thread-store.mjs:311-317`); a reply kept as the turn ends (WIRE-SEGMENT-03).
- **Rules:**
  - The error line shows the turn's own `error.message`. A turn that failed with no message reads "The turn failed without saying why."
  - A stopped turn whose end carries an `error.message` shows it as the line of what stopped it.
  - The error shows once per turn, even when the `error` notification and the turn's end both carry it.
  - A turn imported from history, or whose items the window does not all hold, never reads as finished without a reply.
  - A turn that ends with no items of its own besides the message (a send that failed at once) still ends with its line.
- **Checks:**
  - a. Given a Native turn its provider refuses with a 400 and a JSON body, then the error line says so in plain words with the provider's reason and holds no `{`.
  - b. Given a turn that failed before any item, then its fold line and error line show, live and after a reload.
  - c. Given a turn that completed with no final segment and no reply, then it ends with "The turn finished without a reply."
  - d. Given a turn the server ran again after a restart that failed twice with different errors, then the line shows the last error.
  - e. Given a Codex turn a hook of the project's stopped, then its fold line reads stopped and the line under it names the hook and its reason, live and after a reload.
- **Test hooks:** `data-tb="turn.error"`; `data-tb="turn.end"` with `data-tb-state="noReply|stopped"`.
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

- **Milestone:** M2 (the harnesses that report a usage limit: Claude Code, OpenCode, Muse Code, Grok Build, Codex), M3 (the reset time as a field, S3-2).
- **What the person sees:** a turn a harness's usage limit ended ends with a limit line instead of an error line: that the harness reached its usage limit, and its own words; from M3 which limit is used up ("5-hour limit of Claude Code is used up."), or that the harness reached its usage limit when it does not say which; when it resets, when that is known ("Resets at 14:30", "Resets on Mon, 09:00"); and "Usage", which opens Usage at that account's card (USAGE-WINDOW-01). Trebell Native has no usage limit of its own: a provider out of credit fails the turn (CONV-ERROR-01), and a rate limit is a wait (CONV-RETRY-01).
- **States:** the reset time known / not known / past.
- **Data:** a turn a usage limit ended carries `usageLimit` on its error and on its `error` notification (`src/agent-relay.mjs:1975-1978`; Codex's, `src/gui-server.mjs:4024-4026`); which limit it was and when it resets are `error.limit` (S3-2, USAGE-LEFT-01), null when the harness does not say; today the time is in the harness's own message alone (Muse Code's, `src/muse-agent-session.mjs:1083-1094`).
- **Rules:**
  - The name and the time come from `error.limit` alone. Without it, as in a turn from before, the line shows the harness's message as it comes, and no name and no time of its own.
  - (M3) Once the reset time has passed, by the window's minute, the line reads "5-hour limit of Claude Code was used up." with no time.
  - An empty balance never resets, so a turn it ended has an error line in the harness's words. Too many requests in a short time are no used-up limit either (CONV-RETRY-01).
  - What Codex says of its limits stands under its words in a smaller line: which one is used up ("The weekly limit is used up."), when it resets ("It resets at 14:30.", with the day when that is not today), and what would help: credits on the person's account, or the owner of their workspace. Of two that are used up it is the one that resets last. Nothing shows where Codex cannot say.
  - The time shows in the person's locale (PRIN-VOICE-02).
- **Checks:**
  - a. Given (M2) a Claude Code turn that ends with `usageLimit` and the message "Claude usage limit reached. Resets at 2:30pm.", then the turn ends with the limit line holding that message, and no error line.
  - b. Given a Native turn its provider fails for lack of credit, then it ends with an error line, not a limit line.
  - c. Given a Codex turn its weekly limit ended, on an account without credits, then the limit line names the weekly limit, the day and time it resets and that credits would help, live and after a reload.
  - d. Given (M3) a Claude Code turn whose error has `limit` `five_hour` with a reset at 17:20, then the line reads "5-hour limit of Claude Code is used up." and "Resets at 17:20", and Usage opens at Claude Code's card; given 17:20 past, then "5-hour limit of Claude Code was used up." with no time.
- **Test hooks:** `data-tb="turn.limit"` with `data-tb-state="reset-known|reset-unknown"`, `reset-past` from M3, and `data-tb-limit`; `data-tb="limit.usage"`.
- **Sources:** `src/agent-relay.mjs:1975-1978`; `src/gui-server.mjs:4024-4026`; `src/muse-agent-session.mjs:1083-1094`; LEDGER-CONV-61, LEDGER-CONV-79, LEDGER-CONV-88.

### CONV-COMPACT-01 The compaction divider

- **Milestone:** M1, M2 (a harness's own, and how full the context was and is).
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

- **Milestone:** M1 (Trebell Native's send steps and phases), M2 (each harness's start-up steps, S2-1).
- **What the person sees:** right under the person's message, from the press of Send, one line with the working mark and what the turn is doing. Before the turn exists it names the send's step as the server reports it: "Sending" until the first step, then "Waiting for the repository to finish cloning", "Checking the attached files", "Compacting the thread first", "Creating the thread", "Saving a checkpoint", "Reading the repository", "Starting the turn". Once the turn exists it reads "Working" and the turn's clock, "Working 0:42", counted from the server's start time. While a request waits on the person it reads "Waiting for you", the clock running and the mark at rest. After a Stop it reads "Stopping", with a clock counted from the Stop (CONV-STOP-01). On the line's right, muted, the turn's harness, model and access level: "Trebell Native, GPT-5.6, Supervised". Pressing the line folds the turn's work under it, also while the turn runs and before it starts, and pressing it again opens it (CONV-FOLD-01). When the turn ends, the line becomes its fold line in the same place.
- **States:** sending / preparing (a step of the send) / working / waiting on the person / stopping / stop unanswered / ended (the fold line); open / folded by the person.
- **Data:** the send's steps, `trebell/submission/phase` (WIRE-SUBMIT-02; S1-10a, S1-10b); the turn's start, `turn/started` with `startedAtMs` (`src/agent-relay.mjs:2779`), shown through the hello's clock offset (WIRE-HELLO-01); a request of the turn waiting on the person (WIRE-REQUEST-01) and the thread record's `pending` (WIRE-FEED-03); the `stopping` and `stop-unanswered` phases (WIRE-PHASE-02); the turn's `model`, `modelLabel` and `permissionProfile`, stored as it starts (`src/agent-relay.mjs:2771`; WIRE-SHAPE-01); the access levels' names (`permissionModeLabel`, `ui/src/turn-outcome.js:7-11`); the harnesses' names (`ui/src/App.jsx:388`); today the classic draws nothing under the message until a row or text comes (`ui/src/App.jsx:569-571`).
- **Rules:**
  - The line shows in the first frame after the press, and keeps one key from the press until it is the fold line (PRIN-CALM-01).
  - Every step it names is one the server sent; a step not sent (a General chat has no checkpoint) is never named.
  - A message to another harness than Trebell Native asks for its startup progress, and the line names the operation that runs while it waits: checking and launching the harness, connecting, signing in only if asked, loading, resuming or starting a conversation and setting the model. For a new thread these come with the thread's step, for an open one with its turn's. Reuse the send's one line and keep it untimed. A reused session has no invented launch. Unrecognised details leave the ordinary step label alone.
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

- **Milestone:** M1 (Trebell Native's phases and steps), M2 (each harness's start-up steps as phases, S2-1, and its tools).
- **What the person sees:** at the end of a running turn, below its newest row, one line that says what the turn is doing right now. It shows from the turn's first phase to the turn's end, always in that place and one line high until a Stop goes unanswered; only its words change:
  - while Trebell Native waits on its model: "Calling GPT-5.6" with that call's clock, then "GPT-5.6 is answering" once the call's text or reasoning starts to come (the text itself grows in its own row above);
  - while Native waits to send a call again: the wait, with its countdown (CONV-RETRY-01);
  - while the turn runs its tools: the step that started last among those still open (running or waiting for approval), in the words of that step's row and with its status mark (CONV-STEP-01, CONV-STEP-03), and, when other steps are open beside it, how many: "Read src/parser.mjs and 2 more". Between two steps of the phase, with none open, it names the step that ended last, with its done, failed or stopped mark;
  - while the turn has done nothing yet and its harness says that MCP servers are still starting: "Starting the MCP servers linear, github", one fewer as each is ready;
  - while the only steps open are helpers the agent gave work to, and it writes nothing itself: "Waiting for 2 helpers", with how many are still at work (M2);
  - while the person is asked something and no step is open: "Waiting for you", as the working line says;
  - after a Stop, what it named when the Stop came, until the turn ends; once the Stop goes unanswered, the unanswered note with Force stop (CONV-STOP-01).

  The line goes when the turn ends. Each step keeps its own row above it, with its clock and its output; the line is where the eye finds what runs now.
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
  - g. Given the turn's end, then the line is gone.
  - h. Given a question that waits with no step open, then the line reads "Waiting for you" and its mark does not move; given a card the person may leave (a step Codex's own reviewer refused), then the turn's lines go on saying what the turn does.
  - i. Given a turn with two helpers and a command open, then the line names the step that started last and "2 more"; once the command ends it reads "Waiting for 2 helpers", then "Waiting for 1 helper" as one comes back, and the model's own words again once it writes.
  - j. Given a Codex thread whose two MCP servers are still starting as its first turn runs, then the line names both, then the one that is left, and goes on to the turn's first step once that comes, whether or not the server is ready.
  - k. Given a Claude Code thread's first message, then the live line says that Claude Code starts, then that it starts a new session, and goes on with the reply's first words.
- **Test hooks:** `data-tb="turn.live"` with `data-tb-key`, `data-tb-state="call|answering|retry|starting|servers|step|waiting|unanswered"`, `data-tb-step-id` (the item it names, while it names a step) and `data-tb-more` (how many other steps are open); `data-tb-clock` on its clock; `data-tb-loop` on its mark while it pulses.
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

- **Milestone:** M1.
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

- **Milestone:** M1.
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
- **Checks:**
  - a. Given a Native turn that completed in 184,310 ms with 9 steps, then its line reads "Finished in 3m 4s, 9 steps" and its steps are hidden; pressing the line shows them in order, and pressing it again hides them.
  - b. Given a turn stopped after 52 s with 4 steps, the thread's newest, then its line reads "Stopped in 52s, 4 steps" and its rows stay in view, also after a reload; when the person sends the thread's next message, it folds before that message's turn starts.
  - c. Given an imported turn with `durationMs` 0 and 2 steps, then its line reads "Finished, 2 steps".
  - d. Given a thread of 3 completed turns, when it opens, then each turn shows folded under its own line, and a reload shows the same.
  - e. Given a turn of 184,310 ms with 9 steps of which one failed and one was declined, then its line reads "Finished in 3m 4s, 9 steps" with the mark "1 failed" beside it.
  - f. Given a turn's end, then its fold line is the element that was its working line (the same `data-tb-key`).
  - g. Given a running turn whose working line the person presses, then the steps that come next come folded, and when the turn completes it stays folded; given a running turn the person folds and then opens again, when it completes, then it stays open.
  - h. Given a finished turn the person opened, when the person sends the thread's next message and that turn ends, then the earlier turn is still open.
- **Test hooks:** `data-tb="turn.working"` with `data-tb-state="ended"`, `data-tb-outcome="finished|stopped|failed"`, `data-tb-steps`, `data-tb-failed` and `aria-expanded`; `data-tb="turn.stepsRemoved"`.
- **Sources:** `src/agent-thread-store.mjs:13-17`, `:341-348`; `ui/src/turn-outcome.js:127-147`; `ui/src/turn-activity.js:117-131`; `ui/src/components/TurnActivityCard.jsx:11-31`; LEDGER-CONV-19, LEDGER-CONV-26, LEDGER-CONV-28, LEDGER-CONV-29, LEDGER-CONV-31, LEDGER-CONV-141, LEDGER-CONV-238, LEDGER-CONV-240, LEDGER-CONV-243, LEDGER-CONV-244, LEDGER-CONV-250, LEDGER-CONV-254.

### CONV-FOLD-02 What stays in view after the fold

- **Milestone:** M1.
- **What the person sees:** under a folded turn's line these stay in view, each in its place in the turn: every message the person sent in the turn (the first above the line, any steered in below it); its notices: the context line, warnings and a handoff (CONV-NOTICE-01); its requests: an answered request's line, and the warning for a form that cannot be shown (CONV-REQ-01); its failed steps, each on its own line (CONV-STEP-03); the final reply; a plan the harness proposed (CONV-PROPOSAL-01); the turn's error or end line (CONV-ERROR-01); and what the turn did to files (CONV-CHANGES-01). Everything else folds: commentary (a reply a restart cut off with it), reasoning, the steps that did not fail, and replaced attempts. A turn with no reply shows its error or end line where the reply would be. A running turn the person folded also keeps its live tool line and any request still waiting in view.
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

- **Milestone:** M2 (Codex, Claude Code, Cursor, Grok Build).
- **What the person sees:** when a harness proposes a plan and leaves it to the person, the plan stands in a card of its own in the turn, named "Proposed plan", apart from the words before and after it. It grows as it is written. Under a finished one: Copy; Save as a file; Add to the project, which writes it into the project's `plans` folder and says where; Answer a point, a list of the plan's headings and entries, each of which goes into the message box as a quote to write under; and, once the turn has ended, its time. A long plan is whole while it is in the thread's newest turn. Behind a later turn it folds to its beginning, with Show all of it. While a thread ends with such a plan, the empty message box's button reads "Carry it out": a press sends "Carry out the plan." as the person's message, out of the harness's Plan mode.
- **States:** growing / whole / folded to its beginning; not added / being added / added, with its path / not added, with why.
- **Data:** Codex's `plan` item; a `textSegment` with `plan` (WIRE-SEGMENT-01) in the other harnesses; the thread's folder and environment; `PUT /api/workspace/file` with no version, which never writes over a file; the submit (WIRE-SUBMIT-01).
- **Rules:**
  - A plan the harness keeps for its own work is CONV-PLAN-01's. Trebell's own words in place of a plan the harness never wrote are no plan.
  - The card stays in view when its turn folds, and a turn that ended with a plan is not one without a reply.
  - The file is named after the plan's first heading. The same plan added again is the file that is there; another plan of that name, or one the person has changed since, gets a number.
  - Answer a point adds after what the message box holds, gives it the keyboard and sends nothing.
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
- **What the person sees:** under the final reply of a turn that has ended, a quiet row of actions: Copy, which copies the reply's text as Markdown ("Copied" for 1.5 s, or "Copy failed" when the clipboard refuses), and the time the turn ended as a time of day, with the date when it was not today, whose tooltip holds the full date and time. From M4 the row also offers Fork (a new thread from here) and Quote (the reply's text into the composer).
- **States:** idle / copied / copy refused.
- **Data:** the reply's text (CONV-TEXT-01; WIRE-SEGMENT-03); the turn's `completedAt` (`src/agent-thread-store.mjs:341-348`); copying through the Clipboard API, else the older copy command (`ui/src/clipboard.js:1-20`).
- **Rules:**
  - Copy copies the reply alone: no commentary, replaced attempts, steps or meta.
  - The row shows only for a final reply, once its turn has ended.
  - Copy gives the keyboard back to its button.
- **Checks:**
  - a. Given a finished turn whose final reply is "The offsets now count from the start of the line.", when the person presses Copy, then the clipboard holds that text and the button reads "Copied" for 1.5 s.
  - b. Given a turn that ended today, then its time reads as a time of day the way the person's region writes it (SETTINGS-TIME-01), and its tooltip as the full date and time.
  - c. Given a running turn, then no reply actions show.
  - d. Given an answer left in view through local midnight, then its time gains the date without waiting for new text. Its full tooltip is unchanged.
- **Test hooks:** `data-tb="reply.actions"`; `data-tb="reply.copy"` with `data-tb-state="idle|copied|refused"`; `data-tb="reply.time"` with `datetime`.
- **Sources:** `ui/src/clipboard.js:1-20`; `src/agent-thread-store.mjs:341-348`; LEDGER-CONV-189.

## Settings

### CONV-VIS-01 How much of the work shows

- **Milestone:** M1 (All steps, the only value until the setting can be chosen), M3 (the setting in Settings, with Hide finished steps and Replies only).
- **What the person sees:** one setting, for every thread, of how much of the work the conversation shows:
  - **All steps** (the default): everything this chapter describes.
  - **Hide finished steps**: a step shows while it runs and goes once done; a failed step stays; text, reasoning, notices and requests show.
  - **Replies only**: the person's messages, final replies, error and end lines, warnings and requests; while a turn runs, its working line and live tool line too.

  While the find bar is open (08-palette-and-find), rows the setting hides show again and folds holding a match open; when it closes, they hide again.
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

## History

### CONV-HISTORY-01 Earlier turns, in pages of whole turns

- **Milestone:** M1 (whole turns), M4 (lighter pages, S4-4).
- **What the person sees:** a long thread opens on its newest turns. As the person scrolls toward its start, earlier turns load above, 20 at a time and whole, and the row being read stays where it is. Above the loaded turns, while earlier ones exist, a line offers "Load earlier messages", which loads them too, and reads "Loading earlier messages" while a page comes. A page that fails says so on that line, with the reason and Retry, and the conversation stays as it was. At the thread's start the line goes.
- **States:** more to load / loading / a page failed / all loaded.
- **Data:** `thread/turns/list`, newest first, 20 turns a page, whole (`itemsView:"full"`), its `nextCursor` (WIRE-HISTORY-01; `src/agent-relay.mjs:2394-2398`); the resume's cursors (WIRE-RESUME-01); the classic loads a page on a press (`ui/src/App.jsx:706`) and keeps the first message in view in place as it lands (`ui/src/thread-scroll.js:50-102`; LEDGER-CONV-224).
- **Rules:**
  - A page loads by itself when the view comes within one view's height of the loaded turns' top, and once for each press of the line; one page loads at a time.
  - Pages hold whole turns, so no turn ever shows partly loaded, and a turn in two pages shows once, in its place.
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
| LEDGER-CONV-4 | CONV-MSG-01 (the files named under the message); Edit from here goes with LEDGER-CONV-114 to LEDGER-CONV-120, in M4 |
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
