# 15 Wire, version 1

What the new UI receives from Trebell's server and sends to it, in Trebell's names: the sockets and the per-window hello, the shape of threads, turns and items, how streamed text keeps its identity and how a window catches up, the turn's phases, the submit protocol, the agent's requests, the thread feed, history pages, and the contract that lets the new UI and the classic UI run side by side on one server.

The new UI speaks JSON-RPC in the shapes the classic UI already uses on the agent socket and the Codex socket. Every new method has the `trebell/` prefix, so it never meets a method of Codex's. A window gets the new shapes only after it asks for them with `trebell/hello`; a window that never says hello (every classic window) gets exactly what it gets today.

In the examples, `→` marks a message from the window to the server and `←` one from the server to the window; what follows the arrow is one JSON message. Times are milliseconds since 1970 (`...Ms`) or, where today's shapes have them, seconds (`startedAt`, `createdAt`).

**Changelog.**

- 2026-12-25 (S3-21): The servers a thread goes without are built: `without` on a `notice` (WIRE-SHAPE-02), with the answer that opens a thread (WIRE-RESUME-01) and in `trebell/connection/changed` (WIRE-CONNECT-01), with their schemas. `own` is null until CONNECT-SIGNIN-01 is there. Reason: CONNECT-REACH-01.
- 2026-12-25 (S3-18): WIRE-CONNECT-01 is built for a server and for the list, with its schemas, and WIRE-HELLO-01's feature `connections` with it. A server goes whole, set-up and all, so a window needs no read after it. WIRE-COEXIST-02: `agentServers` changes by one server at a time, and the classic UI's card sends one entry at a time.
- 2026-12-25 (M4-spec): What the second half of step 4 sends, all of it for windows that take the new features alone. New: WIRE-WORK-01, WIRE-GOAL-01 and WIRE-CHECKS-01, a thread's work, its goal and its checks, with the feature `work`; WIRE-TIMETABLE-01 (`timetable`); WIRE-TERMINAL-01, the socket of one terminal, and WIRE-TERMINAL-02 (`terminals`); WIRE-LIST-01, acts on threads and sections; WIRE-PROJECTS-01 (`projects`); WIRE-ROOM-01, a computer that runs low (`room`); WIRE-THREAD-01, a fork, a fresh start and what is to happen after a usage limit; WIRE-AGENT-01, an agent started anew and a fresh session behind the same thread. Their examples stand as lists until their schemas are there. WIRE-SOCKET-01: which sockets a window opens beside the agent's. WIRE-SHAPE-01: where a thread came from, its fresh starts, what it waits for, a suggestion, a snooze that ended early, what ended with a restart; which harness ran a turn and what began it, why a restart or a harness ended it. WIRE-SHAPE-02: who wrote a message, what a thing that went along says of itself, the whole of a long output, the hits of a search, a page an agent shows, a call about another thread or a helper. WIRE-PHASE-01: a harness without a word, a change of network, a fresh session made ready. WIRE-LIMIT-01: a broken connection of Codex's is waited for. WIRE-USAGE-01: `quiet` and `compactsAt`. WIRE-SUBMIT-01, WIRE-SUBMIT-02 and WIRE-SUBMIT-04: goals, comparisons, a hand-over, a send in the background, recipes, terminals of the start screen, places, names and keys in the words, threads in a WSL system or on a linked computer in every harness, a message that brings a thread back, and the refusals of all these. WIRE-FOLDER-01: a folder of several repositories. WIRE-PULL-01: how many pull requests wait for the person's review. WIRE-CODEX-04: a message to a thread that was archived here. WIRE-REQUEST-01: a page to open, a card for a secret, a list of changes, a question that outlived a restart; calls of the app's tools go to the desktop app itself. WIRE-FEED-01 to WIRE-FEED-04: the person's own sections, the further fields of a record, a mark the person put there. WIRE-HISTORY-01: pages of folded turns, `trebell/turn/read`, and a page around a turn. WIRE-COEXIST-01, WIRE-COEXIST-02 and WIRE-COEXIST-04: new keys, and what goes on by itself. Reason: 02-sidebar, 03-conversation, 04-composer, 05-requests, 07-terminal, 08-palette-and-find, 12-desktop, 13-keyboard-and-focus, 16-performance (PERF-P8), 22-work, 23-recovery, 24-projects.
- 2026-12-25 (M4-spec): What the first half of step 4 sends, all of it for windows that take the new features alone. New items: WIRE-FOLDER-01, WIRE-PULL-01 and WIRE-BACK-01, with the features `folders`, `pulls` and `threadFacts` in WIRE-HELLO-01; their examples stand as lists until their schemas are there. WIRE-SHAPE-02: a step of Trebell's browser says which page and which part it was about. WIRE-JOB-01: a job has the last line its program wrote. WIRE-SUBMIT-01, WIRE-SUBMIT-02 and WIRE-SUBMIT-04: a new worktree, its set-up, a wait for a Git action, and why each was refused. WIRE-FEED-03: `folder` and `issues`. WIRE-COEXIST-01: `trebell-next:panel` holds each thread's panel, `trebell-next:pages` a project's earlier pages, and `trebell-next:typed` is a database of words not saved or sent. WIRE-COEXIST-02: the further keys. Reason: 06-right-panel, 20-git, 21-browser.
- 2026-12-25 (S3-10): WIRE-USAGE-02: the feature `usage` is there with `{"records":true}`, for the sums and the latest turns. Its other members come with S3-70 and S3-78.
- 2026-12-25 (S3-12): WIRE-JOB-01: `needs` says when the program opened its page itself (`opened`) and when it takes the address the browser ended on in place of a code (`address`). WIRE-HARNESS-01: a status names its profile's account in one form for every harness (`account`, S3-27).
- 2026-12-25 (S2-land): WIRE-SUBMIT-01: a message to a thread that names no model goes to the thread's own.
- 2026-12-25 (S3-7): WIRE-USAGE-01: `cost` is built, on the frame and on the thread an answer opens, for windows with `phases` alone. A frame of its own says it where it changes with no word on the tokens, `trebell/thread/cost`: as a turn's record stands (Grok Build gives its tokens with its answer, and no usage frame), a price is saved, or records are cleared.
- 2026-12-25 (S3-9): WIRE-HARNESS-01: a status names the slow action of its program (`work`) and Trebell Code's own copy of it (`copy`). WIRE-JOB-01: a job that one press started with others names its place among them (`batch`).
- 2026-12-25 (S3-1): WIRE-COEXIST-02: `POST /api/shortcuts` is built (S3-14), and no window sends the whole list of shortcuts any more. The stored look (`trebell-next:appearance`) holds what each mode shows over the look's own colours.
- 2026-12-25 (S3-4): WIRE-HARNESS-01: Trebell Native's status is told as its provider, that one's key or the provider's last word on it changes, and a window that asked for such a change itself goes by the answer.
- 2026-12-25 (S3-3): WIRE-JOB-01: built, with its schemas (`src/ui-protocol/jobs.mjs`).
- 2026-12-25 (S2-claude): WIRE-RETRY-01: `connection`, a wait for the harness's connection.
- 2026-12-25 (S2-claude): New: WIRE-OPENCODE-01, what OpenCode does by itself is a turn of its own, its work in the background goes on as a running step, its commands run, and a turn outlasts a lost connection.
- 2026-12-25 (S2-claude): New: WIRE-CLAUDE-02, a Claude Code conversation the person goes on with in a terminal: its name and its new messages.
- 2026-12-24 (S2-claude): WIRE-SHAPE-02: `waits` on a message sent into a turn of Claude Code or Trebell Native, until the model has it.
- 2026-12-24 (S2-claude): WIRE-CLAUDE-01: what a running Claude Code is told, a picked model, level and speed.
- 2026-12-24 (M3-spec): What step 3 sends, all of it for windows that take the new features alone. New items: WIRE-USAGE-02, WIRE-JOB-01, WIRE-HARNESS-01 and WIRE-CONNECT-01, with the features `usage`, `jobs`, `harnesses`, `addedHarnesses` and `connections` in WIRE-HELLO-01; their examples stand as lists until the contract has their schemas. WIRE-SHAPE-01: which limit ended a turn, `stepsRemoved` on a turn, `broughtIn` on a thread and `cut` on a message. WIRE-SHAPE-02: `without` on a notice. WIRE-RESUME-01: what the thread goes without. WIRE-USAGE-01: what the turn and the thread cost. WIRE-CODEX-01: Codex's own list waits for the person's yes. WIRE-SUBMIT-01: a new thread's own switches; a harness that is switched off takes no new thread; a thread of Trebell Native keeps its provider. WIRE-SUBMIT-02 and WIRE-SUBMIT-04: the step `worktree` also makes a removed worktree again, and `worktree-failed` when it cannot. WIRE-COEXIST-01: the keys of Settings, Usage and the update notice, and the last model of Trebell Native kept for each provider. WIRE-COEXIST-02: a patch of `nextUi` is merged one key deep, a save that cannot be written changes nothing, and which shared keys Settings writes and how; `mcpServers` is a view. Reason: 09-settings (S3-10 to S3-19), 10-usage and 11-welcome (S3-2, S3-70 to S3-81), 17-harnesses (S3-20 to S3-36), 18-connections (S3-40 to S3-53) and 19-providers (S3-60 to S3-67).
- 2026-12-24 (S2-flow): WIRE-SEGMENT-01: a stretch that is a plan the harness proposes says so (check f).
- 2026-12-24 (S2-acp2): WIRE-PHASE-01: a `working` phase says which step of its own start a harness is on that starts with the message. WIRE-SUBMIT-02: OpenCode and Muse Code name their steps too, and `servers` is one.
- 2026-12-25 (S2-acp2): WIRE-ACP-01: a classic window hears whether the installed Antigravity takes a message into its turn (check b).
- 2026-12-24 (S2-acp2): WIRE-ACP-01: after a connection of Antigravity's broke, the next message starts it again (check f).
- 2026-12-24 (S2-acp2): WIRE-ACP-01: when a turn is over, and a conversation that grew too big. WIRE-LIMIT-01: what other harnesses say of a used-up allowance.
- 2026-12-24 (S2-acp2): WIRE-ACP-01: going back and compacting.
- 2026-12-24 (S2-acp2): WIRE-ACP-01: a turn's tokens.
- 2026-12-24 (S2-acp2): WIRE-ACP-01, new: a message into a running turn of Grok Build or Antigravity.
- 2026-12-24 (S2-acp2): WIRE-ACP-02, new: what goes to Antigravity (videos, other encodings, a Thinking level of its own).
- 2026-12-24 (S2-flow): WIRE-COEXIST-04: the server wakes snoozed threads, settles those whose pull requests are done and carries on Codex turns a restart cut off, while no classic window is open. `serverRuns` is gone: a classic window needs no word of it.
- 2026-12-24 (S2-flow): WIRE-CODEX-01: a message sent into a Codex turn is an item at once, `steer-<client id>`, with `waits` until Codex reads it. WIRE-CONTINUE-01: a message its harness never took in is sent again after a Stop too (check d).
- 2026-12-24 (S2-flow): WIRE-CODEX-04: what Codex is asked for beside a person's message. WIRE-PHASE-01: a `working` phase names the MCP servers that are still starting.
- 2026-12-24 (S2-flow): WIRE-LIMIT-01: what is known of a used-up allowance, and a Codex turn that goes on by itself once its model has room.
- 2026-12-24 (S2-flow): WIRE-CONTINUE-01: a stopped or failed turn goes on without a message.
- 2026-12-24 (S2-flow): WIRE-SUBMIT-02: a `steer` step that is skipped, for a message whose turn was over. WIRE-SUBMIT-04: `steer-refused` is for a turn the person stopped or that failed.
- 2026-12-24 (S2-asks): WIRE-CODEX-02: what Trebell answered once stands on every connection of the thread, and a request that is over before a window has it shows no card. WIRE-REQUEST-01: what a question can say beside its words.
- 2026-12-24 (S2-asks): WIRE-CODEX-03: a message to a chat that another Codex writes to fails in plain words, which say where to close it.
- 2026-12-24 (S2-asks): WIRE-CODEX-02: Auto names Codex's own reviewer, and a request that a Codex refuses for its `untrusted` goes again in the form OpenAI names in its place.
- 2026-12-24 (S2-asks): WIRE-CODEX-02: the questions Codex asks without stopping come as requests that hold nothing up.
- 2026-12-24 (S2-asks): WIRE-SHAPE-02: the `question` item, what an agent asked the person and what they answered. WIRE-REQUEST-01: a question names that item and its turn, and a choice can carry a `preview`. The item's `note` says why an answer did not reach the agent.
- 2026-12-24 (S2-asks): WIRE-REQUEST-01: an approval carries what its card draws, and a refusal can carry a note for the agent or stop the turn.
- 2026-12-24 (S2-asks): WIRE-CODEX-02: Auto-accept edits asks before each command of Codex's, as in every other harness, and Trebell allows the edits.
- 2026-12-24 (S2-codex): `GET /api/bootstrap` says whether the first run is done (`onboardingComplete`), which decides whether Codex, every fresh install's harness, is the person's default. WIRE-CODEX-02: every request to Codex names the person as the one it asks.
- 2026-12-24 (S2-steps): WIRE-PICTURE-01, new: a call names the pictures it answered with, which the thread keeps as files.
- 2026-12-24 (S2-steps): WIRE-SHAPE-01: a turn says which Thinking level its message went with (`effort`). WIRE-SHAPE-02: Codex's calls to its helpers read as steps.
- 2026-12-24 (S2-steps): WIRE-COMPACT-01, new: a compaction says how full the context was before it and is after it, and one a harness makes by itself is an item of its turn.
- 2026-12-24 (S2-steps): WIRE-CHANGES-01, new: a turn that ended says what it did to files, all together (`changes`), and `trebell/turn/changes` brings a harness's own word on it that comes later.
- 2026-12-24 (S2-steps): WIRE-SHAPE-02: a step that changed files gives each file's change in one shape for every harness, with its lines counted; a command says which part of its line matters and what it is for; a harness's own tool says what it does (`does`) and what it answered as text (`answer`), and a web search the pages it found (`results`). WIRE-PLAN-01: a task list an ACP harness keeps with a tool of its own is its turn's plan.
- 2026-12-24 (S2-codex): Codex's threads come to the new UI on the agent socket, in the timeline every harness's come in: WIRE-CODEX-01 (reading and following them), WIRE-CODEX-02 (Codex's requests) and WIRE-CODEX-03 (sharing a thread with a classic window). WIRE-SOCKET-01 and WIRE-HELLO-02: the new UI never opens the Codex socket. WIRE-HELLO-01, WIRE-RESUME-01, WIRE-SUBMIT-01 and WIRE-COEXIST-03 take Codex in. WIRE-SHAPE-02: a running MCP call's `progress`. Reason: a second socket would have needed a second protocol, a second way to send and a second state machine in the window, while the server needs the thread's state to send anyway.
- 2026-12-24 (S2-rows): WIRE-RETRY-01: a turn keeps the requests its harness sends again by itself, sent as `trebell/turn/retry` and read as the turn's `retries`. WIRE-SHAPE-02: the `notice` item, what a harness itself tells the person, which other windows get as the finished call it was; a to-do list an earlier build stored as a file change is no item; and `runsPastTurn`, work that goes on past its turn. WIRE-SHAPE-01: a usage limit's mark on a turn's error. WIRE-SUBMIT-01: a harness's thread takes a message after a failed turn. WIRE-SUBMIT-06: a window that opens a thread while a message is on its way to it reads that message and hears of the rest. WIRE-USAGE-01: the answer that opens a thread carries its newest reading. WIRE-SUBMIT-01: `thread/queue/list` says why a message's last start failed.
- 2026-12-24 (S2-plans): WIRE-PLAN-01: a turn keeps the plan or to-do list its harness gives, sent as `trebell/turn/plan` and read as the turn's `plan`. It replaces the `turnPlan` item planned for version 2: beside the items rather than among them, it changes nothing a classic window, the search or a model reads, so it needs no new version.
- 2026-12-24 (S2-sends): WIRE-HELLO-01, WIRE-SUBMIT-01, WIRE-SUBMIT-02, WIRE-SUBMIT-05 and WIRE-COEXIST-02 let a window send to every harness it names: new threads, replies, queued messages and steering. Each thread runs in its own harness and profile, whichever harness the app has active. One grant, `harnessSends`, replaces the earlier Cursor, Grok Build and Antigravity ones, which no release had.
- 2026-12-24 (M1-LEDGER): WIRE-COEXIST-03: a queued message the server could not start keeps why on its row (`notStarted`). WIRE-RESUME-01: a turn that began between a thread's resume and its page is the page's to give.
- 2026-12-22 (U2-4): WIRE-SHAPE-02 carries the server's delivery note on a steered message, including a report after Force stop or on a later read.
- 2026-12-22 (U2-consent): WIRE-REQUEST-01 gives the existing Claude Code permission question and the only answer that requests a session grant.
- 2026-12-22 (S2-1): WIRE-PHASE-01, WIRE-SUBMIT-02 and WIRE-SUBMIT-05 report a real session start before a turn exists and let the returning sender rejoin it without another prompt.
- 2026-12-22 (M2 integration): WIRE-REQUEST-01 checks both negative answer shapes. Neither a decline nor a cancellation carries values from the form.
- 2026-12-22 (U2-2): WIRE-REQUEST-01 distinguishes an ACP form's decline or cancel from the other agent-socket forms. The server's methods and routing are unchanged.
- 2026-12-22 (S2-picks): WIRE-COEXIST-02 scopes external model levels by harness and Cursor's model settings by individual option. Two windows changing different fields must keep both changes.
- 2026-12-22 (S2-3b review): WIRE-SUBMIT-01 keeps these sends on this computer. A fork joining startup cannot change the send's access. After restart the same profile checks apply before continuing a submitted turn.
- 2026-12-22 (S2-3b): WIRE-HELLO-01 and WIRE-SUBMIT-01 separate the right to send to a harness from reading its threads.

- 2026-12-22 (S2-3a review): WIRE-SUBMIT-01 checks a masked opening id in its stored form, refuses to revive a removed queue row, and requires the message and receipt to be saved before a submit can queue or interrupt a live turn.
- 2026-12-22 (S2-3a): WIRE-SUBMIT-01 recovers a lost first Native thread assignment after a restart or expiry. The server saves the assignment with the message, so a retry need not create a second thread or send the message twice.

- 2026-12-22 (S2-2): WIRE-SEGMENT-01, WIRE-STREAM-01 and WIRE-RESUME-01 cover the GUI's six relay readers, including replies masked across a tool call, the merged stream without segments and a reload in the middle of a reply.

- 2026-12-21 (U2-1): WIRE-HELLO-01, WIRE-RESUME-01 and WIRE-RESYNC-02 add a per-socket list of relay owners and a read that never starts their sessions. A reconnect must negotiate the list again.

- 2026-12-21 (M1 integration): WIRE-RESYNC-02 holds new sends until the current setup and permissions are known. WIRE-COEXIST-01 and WIRE-COEXIST-02 specify which draft and model keys another window may change. The settings schema checks a scoped model map separately so a save cannot also change another setting.

- 2026-12-21 (R1-6): WIRE-SEGMENT-03, WIRE-STREAM-02, WIRE-READ-01 and WIRE-RESUME-01 follow the displayed text and original step clocks across reads. WIRE-SUBMIT-01 distinguishes a lost answer from a refusal. WIRE-FEED-01 to 03 describe moved records, rewinds, progress wakes and safe Stop while opening. These changes keep a live turn and its recovered view in agreement without changing the classic display.

- 2026-12-21 (S1-13): WIRE-HELLO-01, WIRE-RESYNC-02 and WIRE-REQUEST-01: requests wait for `initialized`, including after a hello. A newer window has a short time to finish its handshake without a reconnect's first read overtaking its cards. The reconnect example names the approval it takes. A queued turn keeps its sender, and the server records browser evidence from a hello window's answer independently of `toolAccess`.

- 2026-12-17 (R1-5): what a window that takes the timeline without `segments` gets, said one way through the chapter, as the server decides it by `segments` alone (as of `86814b1f`, `keepTurnReply`, `src/agent-relay.mjs:1934-1939`, and `windowRead`, `:2624-2628`). WIRE-SHAPE-01, WIRE-SHAPE-02 and WIRE-SEGMENT-01 give the model's text as `textSegment` items to a window whose hello switched `segments` on, and every other window reads and gets the classic's items, the reply item among them (WIRE-SHAPE-01's example and checks a and b; WIRE-SEGMENT-01's example). WIRE-SEGMENT-03 keeps the reply item from the windows with `segments` alone, and every other window gets it as today, a window that takes the timeline without `segments` among them (its rules and checks a, c and d; WIRE-SEGMENT-02 c says the same of the reset frames). WIRE-SOCKET-01 and WIRE-SUBMIT-01: a submit with no answer within its 60 s is sent again once, and one sent again that has no answer either fails as any request with no answer does, so a server that never answers a submit does not leave the send on its way for good (WIRE-SUBMIT-01 k, to which WIRE-SOCKET-01 c points); after a reconnect, WIRE-SUBMIT-01 and WIRE-RESYNC-02 send again only the sends still on their way. WIRE-HELLO-01's `streamIdentity` row: its offsets are on every relay harness's reasoning, as Trebell Native's reasoning comes with `segments`. Reason: R1-5's review, findings 1, 3 and 6.
- 2026-12-16 (R1-5): WIRE-SUBMIT-01: submits are idempotent by `clientMessageId`. The server keeps each taken submission's `clientMessageId` for as long as it keeps the submission's outcome (WIRE-SUBMIT-05) and answers a submit whose `clientMessageId` it already took with that submission's id, starting nothing new; after a reconnect, or a submit with no answer within its 60 s, the window sends the same submit again for each of its sends that has no submission id and goes on from the answer (checks i and j). WIRE-SOCKET-01 and WIRE-RESYNC-02 say so where they name the timeout and the reads after a reconnect. Reason: U1-7's repair, finding 3, as decided for S1-10a and the new UI's adapter: a send whose submit got no answer read "Sending" until a reload.
- 2026-12-16 (R1-5): what S1-8 settled. WIRE-HELLO-01: the new UI takes `timeline`, `streamIdentity` and `segments` together, and a window that takes only some of them is not served in M1 (a rule, and check g); `streamIdentity` gives ids and offsets to Trebell Native's reply deltas and to every relay harness's reasoning and command output deltas. WIRE-STREAM-01: a relay harness's reply text gets its item id and offset in M2 (S2-2, on S1-9's segments), not from S1-8, as M1's live turns are Native's. WIRE-STREAM-02: `streamIdentity` gives every relay harness's reasoning and command output deltas their offsets in M1, not M2 (check d). WIRE-RESUME-01: a timeline window without `segments` gets the reply so far as an open `agentMessage` item, `assistant-<turnId>`, in `liveTurn`, and keeps `trebellLiveReply`; the turn's phase comes with `phases` on (check c). WIRE-READ-01: a read answers in the window's own view, so an item that view leaves out is `no-item`, and a window without `itemRead` gets -32601 (checks d and e). Their lines are as of `land-218` at `86814b1f`. Reason: S1-8's build questions 1 to 3.
- 2026-12-16 (R1-5): what S1-7a and S1-7b settled. WIRE-HELLO-01: the `segments` row also switches on Trebell Native's reasoning as `reasoning` items of its turn, named `reasoning-<turnId>-<n>` (WIRE-STREAM-02's Native part, its check c and its example; WIRE-SHAPE-01's list of item ids gains the name), and each segment's `item/started` before its first delta comes with it. WIRE-SEGMENT-02: a window whose hello switched `segments` on never gets `item/agentMessage/reset`; every other window keeps it, a window that takes the timeline without `segments` among them, as features are switched on one by one. Reason: S1-7a's and S1-7b's build questions.
- 2026-12-14 (R1-4): what S1-6 added. WIRE-HELLO-01's params gain `answers`, the server's request methods the window answers: left out, it names none, and a window that never says hello is given every request. WIRE-REQUEST-01 gains three rules: a request goes only to a window that answers its method; a window in the middle of its handshake (it sent `initialize`, and neither its hello nor `initialized` yet) is given none, and what waits reaches it with its `initialized`; with no open window that answers a method, its request waits. WIRE-SHAPE-01: a stored turn a restart cut off (`interrupted`) reads `cancelled` in a timeline read. WIRE-FEED-02: a timeline window's rename answer gives its thread in the timeline shape. Their lines are as of `land-218` at `d6177073`. Reason: S1-6.
- 2026-12-14 (R1-4): WIRE-COEXIST-02's shared keys gain `modelReasoningEfforts` and `modelServiceTiers`, written in the classic's shape, so a Thinking or Speed pick is kept for its model in both UIs (COMPOSER-EFFORT-01). Reason: 04-composer, LEDGER-COMP-29 and LEDGER-COMP-33.
- 2026-12-13 (R1-3): WIRE-SUBMIT-01's data and sources lines cite the code where S1-4a and S1-4b moved it: `presetFor` is now `permissionPreset` and a new thread's parameters `threadStartParams` (`src/thread-start-params.mjs`), a turn's parameters `turnStartParams` with `harnessTurnOptions`, `turnSandboxPolicy`, `turnToolNamespaces` and `turnInput` (`src/turn-start-params.mjs`), with the recorded rows in `tests/goldens/thread-start/` and `tests/goldens/turn-start/`; the window's `createThreadFor`, `startTurn` and Native follow-up lines are given as of `land-218` at `5262daff`. The behaviour is unchanged. Reason: S1-4a, S1-4b.
- 2026-12-13 (R1-3): WIRE-PHASE-01: a timeline window with `phases` on gets Trebell Native's waits only as `retry-wait` phases, never as the `error` frames with `willRetry` (or the 30 s wait row) that classic windows keep getting (its rule and check d); its `working` phase names the conversation's live tool line (CONV-LIVE-02), which names the running steps; its test hook puts the phases of the turn's work on that line, `data-tb="turn.live"`, and the stopping states on the working line. Reason: R1-3's build question on Native's waits, settled for S1-7b; 03-conversation's live tool line.
- 2026-12-13 (R1-3): WIRE-SOCKET-01: the new UI's development page joins the request guard's opt-in list of development origins through S1-1b, not U1-1. Reason: S1-1b and U1-1 both changed those lines, and the guard's list has one owner, lane S's S1-1b.
- 2026-12-13 (R1-3): WIRE-PHASE-02: its Stop and Force stop hooks are CONV-STOP-01's, as 03-conversation now holds Stop and Force stop. Reason: R1-3.
- Version 1, first written for `spec-M1-1`.

## Sockets and the hello

### WIRE-SOCKET-01 The sockets and their messages

- **Milestone:** M1, M4 (the sockets of terminals and of dictation).
- **What is sent, and when:** the new UI loads from `/next/` on Trebell's GUI server, the same origin as the server's API, so the server takes its sockets and changes as Trebell's own pages'. It reads `GET /api/bootstrap` (the app's default harness, what is known of it (`harnessStatus`, HARNESS-STATE-01, null while it runs in another environment), whether the first run is done, Trebell Native's provider and its key) and `GET /api/state`, then opens the agent socket, `/api/agent/ws`, which carries Trebell Native and every other harness, whatever the active harness is. It opens no other socket until M4, which adds one for each terminal in view (WIRE-TERMINAL-01) and one while the person dictates (COMPOSER-DICTATE-01): the Codex socket, `/api/codex/ws`, is the classic window's, and the server follows Codex's threads for the new UI (WIRE-CODEX-01). A socket's address is built from the page's own origin: `ws:` for an `http:` page, `wss:` for an `https:` one, then the path.
  - Messages: a request `{id, method, params}`, its answer `{id, result}` or `{id, error:{code, message, data}}`, a notification `{method, params}`. The server's own requests to the window (approvals, questions, forms, the agent's calls of Trebell's app tools) are requests with string ids, which the window answers on the same socket.
  - The window's first messages on a socket: `initialize`, with the same params the classic sends; after its answer, `trebell/hello` (WIRE-HELLO-01); after that answer, the `initialized` notification.
- **States:** connecting / initializing / saying hello / ready / dropped (WIRE-RESYNC-02).
- **Data:** the page is served at `/next/` (S1-2, `src/gui-server.mjs:3805-3806`); the request guard answers sockets and changes only from Trebell Code's own pages (S1-1, `src/local-request-guard.mjs:40-78`, applied at `src/gui-server.mjs:2329`, `:3873`); `/api/bootstrap` (`src/gui-server.mjs:3335-3337`, built at `:1486-1517`); `/api/state` (`src/gui-server.mjs:2342-2345`); the relay's socket and its messages (`src/agent-relay.mjs:2965-3090`), its error codes (-32601 for an unknown method, `:2962`; -32000 otherwise, `:3076`); the Codex socket (`src/codex-relay.mjs:32-66`); the classic's `initialize` (`ui/src/rpc.js:53-65`).
- **Rules:**
  - A request is answered within 60 s, or within 10 minutes for a method that may have to start the harness first (`turn/start`, `thread/start`, `thread/resume` and the others the classic lists, `ui/src/rpc.js:1-6`); after that the window treats it as failed and says so. A submit with no answer is first sent again, once (WIRE-SUBMIT-01).
  - A connection that does not open within 12 s is given up and tried again, 500 ms after a failure and backing off to 5 s (WW-TIME-23, WW-TIME-50).
  - The new UI's development server (`127.0.0.1:5174` and `localhost:5174`) is one of the origins the request guard takes as Trebell's own only while the development workflow opts in with `TREBELL_UI_DEV_SERVER=1`, which `npm run gui:server:dev` sets (`UI_NEXT_DEV_ORIGINS` and `UI_DEV_ORIGINS`, `src/local-request-guard.mjs:18-25`). S1-1b adds it to that opt-in list; UI items never change the guard.
- **Example:**

  ```
  ← GET /api/bootstrap {"agentRuntime":"codex","providerReady":true,"onboardingComplete":false,"version":"2.1.7"}
  → {"id":1,"method":"initialize","params":{"clientInfo":{"name":"trebell-code","title":"Trebell Code","version":"2.1.6"},"capabilities":{"experimentalApi":true,"mcpServerOpenaiFormElicitation":true,"extensions":{"openai/form":{},"openai/elicitation":{"form":{}}}}}}
  ← {"id":1,"result":{"userAgent":"trebell-agent-relay","capabilities":{"experimentalApi":true}}}
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses"]}}
  ← {"id":2,"result":{"protocol":1,"features":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses"],"server":{"version":"2.1.6"},"serverNowMs":1765350000123}}
  → {"method":"initialized","params":{}}
  ```

- **Checks:**
  - a. Given the server and `/next/` served by it, when the page opens the agent socket from its own origin, then the socket opens; given a page on another origin, then the handshake is refused with 403.
  - b. Given a fresh connection, then the window's first three messages are `initialize`, `trebell/hello` and `initialized`, each sent after the answer before it.
  - c. Given a request the server never answers, when 60 s pass, then the window treats it as failed (10 minutes for `turn/start`); a submit is first sent again, once (WIRE-SUBMIT-01 k).
- **Test hooks:** schemas `initializeParams`, `rpcRequest`, `rpcAnswer`, `rpcNotification` in `src/ui-protocol/`.
- **Sources:** `ui/src/rpc.js:1-65`; `src/agent-relay.mjs:2965-3090`; `src/codex-relay.mjs:32-66`, `:301-313`; WW-TIME-23, WW-TIME-50, WW-TIME-51.

### WIRE-HELLO-01 The hello on the agent socket

- **Milestone:** M1, M2 (the optional `relayThreads` and `harnessSends` results).
- **What is sent, and when:** once per socket, after `initialize` is answered and before `initialized`, the window asks for the version of the protocol it speaks and the features it can take, and names, in `answers`, the server's requests it answers, by method (REQUEST-METHODS-01). The server switches on, for this window only, each feature the window accepts and the server has, and answers which. From the answer on, the window gets frames and read answers shaped by those features, and only the server's requests of the methods it named (WIRE-REQUEST-01).

  | Feature | What it switches on | Item | Work |
  |---|---|---|---|
  | `timeline` | Reads in the timeline shape | WIRE-SHAPE-01 | S1-6, S1-5 |
  | `streamIdentity` | Item ids and offsets on Trebell Native's reply deltas (a relay harness's reply text from M2, S2-2) and on every relay harness's reasoning and command output deltas (Native's reasoning comes with `segments`, with its offsets) | WIRE-STREAM-01, WIRE-STREAM-02 | S1-8 |
  | `segments` | `textSegment` items, each with its `item/started` before its first delta, and superseded marks, in place of the classic's draft and reset frames; Trebell Native's reasoning as `reasoning` items of its turn; a harness's notices as `notice` items, and its turn's plan and retries (`trebell/turn/plan`, `trebell/turn/retry`) | WIRE-SEGMENT-01 to WIRE-SEGMENT-03, WIRE-STREAM-02, WIRE-SHAPE-02, WIRE-PLAN-01, WIRE-RETRY-01 | S1-7a, S1-7b, S1-9, S2-6 |
  | `phases` | `trebell/turn/phase`, the waits as phases, usage after each model call, what a thread came to (`trebell/thread/cost`) | WIRE-PHASE-01, WIRE-PHASE-02, WIRE-USAGE-01 | S1-7b |
  | `submit` | `trebell/turn/submit` and the submission events; from M4 also `trebell/thread/back`, `trebell/thread/fork`, `trebell/thread/fresh`, `trebell/thread/afterLimit`, `trebell/thread/restartAgent` and `trebell/thread/freshSession` | WIRE-SUBMIT-01 to WIRE-SUBMIT-05, WIRE-BACK-01, WIRE-THREAD-01, WIRE-AGENT-01 | S1-10a |
  | `threadFeed` | `trebell/threads/list`, `trebell/threads/changed`, `trebell/thread/seen` | WIRE-FEED-01 to WIRE-FEED-04 | S1-11 |
  | `itemRead` | `trebell/item/read` | WIRE-READ-01 | S1-8 |
  | `toolAccess` | The calling thread's access level on the agent's calls of the app's tools | WIRE-REQUEST-01 | S1-13 |
  | `jobs` | `trebell/job/changed` (M3) | WIRE-JOB-01 | S3-12 |
  | `harnesses` | `trebell/harness/changed`, `trebell/codex/said` (M3) | WIRE-HARNESS-01 | S3-20, S3-34 |
  | `addedHarnesses` | The harnesses the person added: their definitions, profiles and threads, and sends to them (M3) | HARNESS-ADD-01 | S3-35 |
  | `connections` | `trebell/connection/changed` (M3) | WIRE-CONNECT-01 | S3-42 |
  | `usage` | `trebell/usage/changed` (M3) | WIRE-USAGE-02 | S3-74, S3-70, S3-78 |
  | `folders` | `trebell/folder/watch`, `trebell/folder/changed` (M4) | WIRE-FOLDER-01 | S4-2 |
  | `pulls` | `trebell/pull/watch`, `trebell/pull/changed` (M4) | WIRE-PULL-01 | S4-37 |
  | `threadFacts` | The further fields of a thread's record (M4): `folder`, `issues`, `goal`, `helpers`, `background`, `checks`, `waits`, `from`, `own`, `place`, `runSinceMs`, `wokeAtMs`, `private`, `stays`, `moves`, `createdAtMs` and `archivedAtMs`, those M4 adds to `section`, `unseen`, `attention` and `pullRequests`, and what an opened thread has more (WIRE-SHAPE-01); the person's own sections with the list; `trebell/threads/do` and `trebell/sections/do`; `trebell/thread/facts`, `trebell/thread/suggestion` and `trebell/request/page` | WIRE-FEED-03, WIRE-LIST-01, COMPOSER-SUGGEST-01, REQUEST-APP-01 | S4-5, S4-44, S4-47, S4-60, S4-103, S4-104, S4-110 |
  | `work` | `trebell/work/watch`, `trebell/work/changed`, `trebell/goal/change`, `trebell/checks/do`, `trebell/helper/start`, a turn's `began` (M4) | WIRE-WORK-01, WIRE-GOAL-01, WIRE-CHECKS-01, WIRE-SHAPE-01 | S4-60, S4-61, S4-63, S4-65, S4-67 |
  | `timetable` | `trebell/timetable/changed` (M4) | WIRE-TIMETABLE-01 | S4-75 |
  | `projects` | `trebell/projects/changed`, for projects and environments (M4) | WIRE-PROJECTS-01 | S4-95, S4-102 |
  | `terminals` | `trebell/terminals/list`, `trebell/terminals/changed` (M4) | WIRE-TERMINAL-02 | S4-80 |
  | `foldedTurns` | `thread/turns/list` with `itemsView` `folded`, and `trebell/turn/read` (M4) | WIRE-HISTORY-01 | S4-4 |
  | `room` | `trebell/room/changed` (M4) | WIRE-ROOM-01 | S4-146 |

- **States:** classic (before the answer, or a window that never says hello) / timeline (from the answer on, with its features).
- **Data:** today the relay's `initialize` reads none of its params (`src/agent-relay.mjs:2289`) and `emit` sends one frame to every window (`:1740-1750`); the flag kept per window and the frames shaped per window are S1-6; `serverNowMs` is the server's clock as it answers (S1-6). As of `d6177073`: the hello's params with `answers` (`helloParams`, `src/ui-protocol/hello.mjs:16`), answered and kept with the socket (`answerHello`, `src/window-hello.mjs:27-42`; the relay's hello, `src/agent-relay.mjs:3116-3118`). As of `86814b1f`: the agent socket's features (`AGENT_SOCKET_FEATURES`, `src/window-hello.mjs:17`); each frame shaped for each window by its features (`emit`, `src/agent-relay.mjs:1812-1838`), ids and offsets for a window with `streamIdentity` (`toIdentityWindows`, `:117`), and Native's segments and reasoning items sent only to windows with `segments` (`emitSegment`, `:1842-1845`).
- **Rules:**
  - The answer's `features` are those the window accepts and the server has. A feature not in the answer stays off, and a feature the window did not name is never switched on.
  - On the agent socket only, a version 1 result with `timeline`, `segments`, `streamIdentity` and `itemRead` together can also give `relayThreads`. This is a list of distinct owners whose replies the relay is configured to segment, drawn from `codex`, `claude`, `cursor`, `grok`, `opencode`, `antigravity` and `muse`. Omit it if there are none. A missing, empty or malformed list, another version or a missing feature grants no view. Native does not belong in the list. `codex` is in it where the server runs Codex.
  - `relayThreads` allows only the read in WIRE-RESUME-01. Neither a send nor a Stop follows from it, even when `submit` is on.
  - A window that can drive a harness asks for it in `harnessSends`, a distinct list drawn from `native`, `codex`, `claude`, `cursor`, `grok`, `opencode`, `antigravity` and `muse`. The answer's `harnessSends` names those of them the server takes sends for: `native` with `submit`, and any other only with `submit` and the complete read grant that `relayThreads` gives. Leave it out if there are none. A missing, empty, repeated or unknown entry grants nothing and changes nothing else in the answer. A second hello cannot widen the first one. Ask again after reconnecting.
  - A window granted a harness works in each of that harness's threads under the thread's own harness, whichever one the app has active. A window without the grant is held to the active harness, as every classic window is.
  - `relayThreads` and `harnessSends` name Trebell Code's own harnesses alone. A window with `addedHarnesses` reads and sends in every added one; a window without it is told of none, not of a thread of theirs either (M3).
  - The new UI takes `timeline`, `streamIdentity` and `segments` together. A window that takes only some of them is not served in M1: one with `streamIdentity` and without `segments` gets Trebell Native's reply deltas with their ids and offsets but no `item/started` before them, and one with `segments` and without `timeline` gets neither `trebellLiveReply` nor `liveTurn` when it resumes a thread whose turn runs (WIRE-RESUME-01).
  - `answers` names the server's request methods the window answers. Left out, it names none: a window that says hello is never given a request it did not name. A window that never says hello (every classic window) is given every request, as before the hello.
  - A hello the server cannot serve (-32602) switches on no feature, and the window is still given only the requests its `answers` names.
  - `protocol` is the highest version the window speaks; the server answers the highest it speaks up to that, or the error -32602 with `data.protocols`, the versions it speaks, when it speaks none of them.
  - Frames sent before the answer are classic. The hello alone does not make the window ready for requests. Only after `initialized` can it receive one, in the shape it agreed with the server.
  - A second hello on the same socket gets the first one's answer and changes nothing.
  - The flag lives with the socket: a new socket starts classic and says hello again.
  - A server that has no hello answers -32601: it is older than the window. A server that speaks none of the window's versions answers -32602 with `data.protocols`: it is newer. Either way the window shows the version notice (LAYOUT-NOTICES-01), offers "Back to classic", and sends nothing that needs a feature.
  - The window keeps the difference between `serverNowMs` and its own clock as it got the answer, and shows every server time through it (PRIN-THIN-01).
- **Example:** a window that takes only the timeline reads:

  ```
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline"],"answers":["item/tool/requestApproval"]}}
  ← {"id":2,"result":{"protocol":1,"features":["timeline"],"server":{"version":"2.1.6"},"serverNowMs":1765350000123}}
  ```

  An older server:

  ```
  ← {"id":2,"error":{"code":-32601,"message":"Unsupported external-agent RPC method: trebell/hello"}}
  ```

  A newer server that no longer speaks version 1:

  ```
  ← {"id":2,"error":{"code":-32602,"message":"This server speaks versions 2 and 3 of the new UI's protocol.","data":{"protocols":[2,3]}}}
  ```

- **Checks:**
  - a. Given the agent socket, when a window says hello accepting every feature of the table, then the answer has `protocol` 1 and each feature the server has.
  - b. Given a classic window and a timeline window watching the same scripted Native turn, then the classic window's frames equal the golden frames of today's code after normalising times and generated ids (S1-3).
  - c. Given a window that accepts only `timeline`, then it gets no `trebell/*` notification and its deltas carry no `offset` it did not get before.
  - d. Given a server without hello, when the window says hello, then it shows the version notice and sends no `trebell/*` request; given a server that answers -32602 with `data.protocols` `[2]`, the same.
  - e. Given a hello answer whose `serverNowMs` is 5,000 ms ahead of the page's clock, when a turn's `turn/started` names a start time 2,000 ms before the server's time of the answer, then the working line reads `0:02` at once.
  - f. Given a window whose hello names only `item/tool/requestApproval`, then it is given that method's requests and no question, form or tool call; given a hello with no `answers`, it is given no request; given a classic window, it is given every request.
  - g. Given the new UI's hello, then its `accepts` names `timeline`, `streamIdentity` and `segments` together.
- **Test hooks:** schemas `helloParams`, `helloResult`.
- **Sources:** `src/agent-relay.mjs:2289`, `:1740-1750`, `:3069`; `src/window-hello.mjs:27-46`; as of `86814b1f`, `src/window-hello.mjs:17` and `src/agent-relay.mjs:1812-1845`; S1-3, S1-6, S1-7b, S1-8.

### WIRE-HELLO-02 The hello on the Codex socket

- **Milestone:** M1.
- **What is sent, and when:** the same hello on `/api/codex/ws`, which the new UI does not use (WIRE-CODEX-01). The GUI server's request hook answers it before any Codex app-server sees it, so Codex gets the window's `initialize` as sent and never a `trebell/` method. The answer has `protocol` 1 and no features.
- **States:** as WIRE-HELLO-01.
- **Data:** the Codex relay gives every request with an id to the hook first (`src/codex-relay.mjs:301-313`) and passes `initialize` on as the window sent it (`:322-323`), replaying it to every other app-server the window reaches (`:137-147`); the hook (`handleRequest`, `src/gui-server.mjs:3918`) answers hello from S1-6.
- **Rules:**
  - The thread feed is the agent socket's alone: `threadFeed` is never switched on for the Codex socket, so a window that opens both gets one feed.
  - Each socket keeps its own flag.
- **Example:**

  ```
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline","streamIdentity","threadFeed"]}}
  ← {"id":2,"result":{"protocol":1,"features":[],"server":{"version":"2.1.6"},"serverNowMs":1765350000456}}
  ```

- **Checks:**
  - a. Given a stand-in Codex app-server recording every message it gets, when a window sends `initialize`, `trebell/hello` and `initialized` on the Codex socket, then the stand-in has `initialize` and `initialized` and no `trebell/hello`.
  - b. The Codex socket's hello answers with no features.
- **Test hooks:** schemas `helloParams`, `helloResult`.
- **Sources:** `src/codex-relay.mjs:137-147`, `:301-313`, `:322-323`; `src/gui-server.mjs:3918`.

## The timeline shape

### WIRE-SHAPE-01 Threads, turns and items in a timeline read

- **Milestone:** M1, M4 (what an opened thread and a turn have more).
- **What is sent, and when:** with `timeline` on, `thread/read`, `thread/resume`, `thread/turns/list` and `thread/items/list` answer in the timeline shape:
  - a thread as the relay stores it: `{id, runtime, providerSessionId, cwd, model, agent, name, preview, providerMeta, createdAt, updatedAt, status:{type, activeFlags}, turns, archived, section}`, with `status.type` one of `idle`, `active`, `systemError` and times in seconds. One that was brought in has `broughtIn`, `{harness, atMs, earlier}`, `earlier` being how many of its messages stayed with that harness, or null, and the item of a message that was cut has `cut` true (SETTINGS-CHATS-01, M3);
  - a turn: `{id, status, startedAt, startedAtMs, completedAt, durationMs, error, model, modelLabel, effort, permissionProfile, items}`, with `status` one of `inProgress`, `completed`, `failed`, `cancelled` (a stopped turn, and a turn a restart cut off, which the store keeps as `interrupted` and a timeline read gives as `cancelled`, with its `error`). `error` is null or `{message}`, with `usageLimit` true for a turn a usage limit of its harness's ended, and from M3 `limit`, which limit that was and when it resets, or null (S3-2, USAGE-LEFT-01). The `error` notification has both too. A classic window gets no `limit`. From M4 it has `restart`, `{why, steps}`, for a turn that Trebell Code's end cut off (S4-143, RECOVERY-RESTART-01), or `harness`, `{what, said, tries, offers}`, for one whose harness broke (S4-144, RECOVERY-HARNESS-01); `message` stays, and is all a classic window gets. A completed turn has `brokenAfter` true when its connection broke after its reply was whole. `effort` is the Thinking level the message went with, `default` for the model's own, and absent where the server does not know it; no other window gets it. Where its harness gave them it also has `plan` (WIRE-PLAN-01) and `retries` (WIRE-RETRY-01). Where the rule of Storage deleted its steps it has `stepsRemoved`, `{count, atMs}` (SETTINGS-STORAGE-01, M3). From M4 a turn has `harness`, the one that ran it (AGENTS-HAND-01), and, for a window with `work`, `began`, null or what began a turn that no message of the person's did (AGENTS-BEGAN-01, S4-63);
  - its items in the order they started, each `{type, id, ...}`. A window whose hello switched `segments` on as well, as the new UI's does, reads the model's text as `textSegment` items (WIRE-SEGMENT-01) in their places between the tool items; any other reads the items a classic window reads, the turn's reply item among them and no segment (WIRE-SEGMENT-03).

  From M4 a thread has more in the answers of `thread/resume` and `trebell/thread/view`, for a window with `threadFacts`:
  - `from`, null, or `{"kind","threadId","turnId","title"}`, `kind` one of `fork`, `helper`, `side`, `title` null once that thread is gone, or `{"kind":"comparison","comparisonId"}` (AGENTS-MODELS-01), or `{"kind":"task","taskId"}` (SCHEDULE-RUN-01); and `forks`, `[{"threadId","title","turnId"}]`, the 50 newest (S4-110, CONV-FORK-01);
  - `fresh`, `[{"afterTurnId","atMs","used"}]` (S4-112, CONV-FRESH-01). In the thread's record each is a stretch with `fresh` `true` (AGENTS-HAND-01);
  - `waits`, as in its record (WIRE-FEED-03), with `why` after a try that failed (S4-111, CONV-LIMIT-01);
  - `suggestion`, `{"turnId","text"}` or null (S4-128, COMPOSER-SUGGEST-01);
  - `woke`, null or `{"atMs","wasMs"}`: when a snooze ended before its time, and the time it was to end, null for one without an end; from then until the thread's next message (S4-106, SIDEBAR-SNOOZE-01);
  - `endedWithRestart`, `{"atMs","entries":[{"id","kind","name","startAgain"}]}`, what ended with a restart, until its next message (S4-143, RECOVERY-RESTART-01).
- **States:** a stored turn / the running turn (its open items with their text so far, WIRE-RESUME-01).
- **Data:** the stored thread (`src/agent-thread-store.mjs:263-268`), turn (`:299-304`, ended at `:341-347`) and items (`:333-339`, bounded and redacted at `:80-92`); the reads (`src/agent-relay.mjs:2305-2398`); today's item ids: the person's message `user-<turnId>` (`src/agent-thread-store.mjs:302`), a steered message `steer-<id>` (`src/agent-relay.mjs:2849`, `:2860`), the turn's reply `assistant-<turnId>` (`:1781`), a reply a restart cut off `assistant-<turnId>-restart<n>` (`src/agent-thread-store.mjs:24-28`), a run of reasoning `reasoning-<uuid>` (`src/agent-relay.mjs:1139-1143`), a tool item the harness's own call id; a text segment `segment-<turnId>-<n>`, numbered from 1 in its turn (S1-5); a run of Trebell Native's thinking `reasoning-<turnId>-<n>`, numbered from 1 in its turn, which only a window with `segments` reads (S1-7b; as of `86814b1f`, `nativeReasoningId`, `src/text-segments.mjs:36`; WIRE-STREAM-02). As of `86814b1f`, a read's items are chosen by `segments`, not by the timeline: a window with `segments` reads the turn's segments in their places without the reply item a final segment holds, and every other window the classic's items (`windowRead`, `src/agent-relay.mjs:2624-2628`).
- **Rules:**
  - An item's id is unique within its turn and never changes; the thread's, the turn's and the item's ids together name an item everywhere: in reads, in frames and in `trebell/item/read`.
  - Items are listed in the order they started. An item that grows (text, output) keeps its place.
  - A turn's items in a read are the items its frames built, in the same order.
  - Classic windows' reads have none of the new kinds (WIRE-COEXIST-05).
- **Example:** a turn of a finished Native thread, as a window with `timeline` and `segments` on reads it:

  ```
  ← {"id":13,"result":{"data":[{"id":"tu-7","status":"completed","startedAt":1765350000,"startedAtMs":1765350000120,"completedAt":1765350184,"durationMs":184310,"error":null,"model":"gpt-5.6","permissionProfile":"supervised","itemsView":"full","items":[{"type":"userMessage","id":"user-tu-7","clientId":"c-19","content":[{"type":"text","text":"Fix the offsets in the parser's errors"}]},{"type":"textSegment","id":"segment-tu-7-1","phase":"commentary","text":"I'll read the parser first.","reply":null,"superseded":null},{"type":"dynamicToolCall","id":"call_a1","namespace":"trebell_repo","tool":"read_source","arguments":{"path":"src/parser.mjs"},"status":"completed","success":true},{"type":"textSegment","id":"segment-tu-7-2","phase":"final","text":"The offsets now count from the start of the line.","reply":{"itemId":"assistant-tu-7","offset":0},"superseded":null}]}],"nextCursor":null,"backwardsCursor":"agent-turn-v1:dHUtNw"}}
  ```

  The thread itself, without its turns (`thread/read`, `src/agent-relay.mjs:2305-2308`), and one page of a turn's items (`thread/items/list`, `:2387-2390`, each entry `{turnId, item}`, `:689-708`):

  ```
  → {"id":11,"method":"thread/read","params":{"threadId":"th-41","includeTurns":false}}
  ← {"id":11,"result":{"thread":{"id":"th-41","runtime":"native","providerSessionId":"ns-41","cwd":"H:/work/parser","model":"gpt-5.6","agent":null,"name":"Fix the parser's offsets","preview":"Fix the offsets in the parser's errors","providerMeta":null,"createdAt":1765349000,"updatedAt":1765350184,"status":{"type":"idle"},"turns":[],"archived":false,"section":null}}}
  → {"id":14,"method":"thread/items/list","params":{"threadId":"th-41","turnId":"tu-7","limit":2}}
  ← {"id":14,"result":{"data":[{"turnId":"tu-7","item":{"type":"userMessage","id":"user-tu-7","clientId":"c-19","content":[{"type":"text","text":"Fix the offsets in the parser's errors"}]}},{"turnId":"tu-7","item":{"type":"textSegment","id":"segment-tu-7-1","phase":"commentary","text":"I'll read the parser first.","reply":null,"superseded":null}}],"nextCursor":"agent-item-v1:WyJ0dS03IiwiY2FsbF9hMSJd","backwardsCursor":"agent-item-v1:WyJ0dS03IiwidXNlci10dS03Il0"}}
  ```

- **Checks:**
  - a. Given a scripted Native turn (text, tool, text), when it ends and a window whose hello switched `timeline` and `segments` on reads the thread, then its items are the person's message, a commentary segment, the tool item and a final segment, in that order.
  - b. Given the same turn watched live by such a window, then the items its frames built equal the read's items, id for id and in order.
  - c. Given two turns whose tools have the same call id, then each item is named by its turn's id with it, and `trebell/item/read` returns each one's own.
  - d. Given a stored turn a restart cut off (`interrupted`), when a timeline window reads its thread, then the turn's `status` is `cancelled` and its `error` is kept; a classic window's read of it is as before.
- **Test hooks:** schemas `timelineThread`, `timelineTurn`, `timelineItem`; to come with S3-2: `turnLimit`.
- **Sources:** `src/agent-thread-store.mjs:263-347`; `src/agent-relay.mjs:2305-2398`; `src/window-hello.mjs:64-91` (as of `d6177073`: a timeline read's turn statuses); as of `86814b1f`, `src/agent-relay.mjs:2624-2628`; `ui/src/activity-item.js:22` (ids are unique only inside a turn).

### WIRE-SHAPE-02 The item kinds

- **Milestone:** M1 (the kinds a Native turn makes), M2 (every harness's), M4 (work given to other agents, a review, and what the further fields name).
- **What is sent, and when:** the item kinds a timeline window reads, in the shapes the relay already stores:

  | Kind | What it is | Fields the new UI reads |
  |---|---|---|
  | `userMessage` | The person's message | `content` (text, and `localImage`, `localAudio` or `mention` paths; from M4 each with `about`, COMPOSER-CHIP-01), `clientId`, `notSent`, `waits` (true while its harness has a message sent into the turn and has not read it; only from a harness that says when, never in a turn that ended); from M4 `names`, the skills and the keys in its words, `by`, who wrote it when the person did not (CONV-MSG-01), and `recipe`, `{"id","name"}`, of one a recipe made (COMPOSER-RECIPE-01) |
  | `textSegment` | One stretch of the model's text (new), which only a window with `segments` reads | `phase`, `text`, `reply`, `superseded`, `plan` (WIRE-SEGMENT-01) |
  | `agentMessage` | The turn's reply as one text (for turns stored before segments, and Codex's messages from M2); a window without `segments` reads it for every turn that has a reply (WIRE-SEGMENT-03) | `text`, `phase` |
  | `reasoning` | The model's reasoning | `summary`, `content` |
  | `plan` | A plan the harness wrote as an item of its turn (Codex's, M2) | `text` |
  | `commandExecution` | A command | `command`, `cwd`, `status`, `aggregatedOutput`, `exitCode`, `durationMs`; `line`, `main` and `purpose` where they say more; `outputCut` and `logPath` where its harness shortened the output |
  | `fileChange` | An edit | `changes` (`path`, `kind`, `diff`, `movePath`, `added`, `removed`), `status`; `answer`, why one that failed did not go through |
  | `mcpToolCall` | A tool of an MCP server | `server`, `tool`, `arguments`, `answer` or `result`, `status` |
  | `dynamicToolCall` | One of Trebell's tools, or a harness's own (`namespace` `agent`) | `namespace`, `tool`, `arguments`, `contentItems`, `success`, `status`; `changes` when it changed a file; `does` and `answer`; `file` (`path`, `text`, `from`, `note`) when it read one; from M4 `page` (`number`, `address`, `title`, `part`) for a step of Trebell's browser, which comes as `trebell_browser` whichever harness made it (BROWSER-AGENT-01) |
  | `webSearch`, `imageView`, `imageGeneration` | A search, an image looked at or made | `query`, `status`, `results` (`title`, `url`, `snippet`) or `answer`; the image's path |
  | `context` | The repository context the message went with (the submit's `context` step) | `title`, `files`, `tokens`, `status` |
  | `contextCompaction` | A compaction of the thread's context | its status; `context` and `reason` (WIRE-COMPACT-01) |
  | `sessionHandoff` | The thread moved to another session or harness | `harness`, `title` |
  | `question` | What an agent asked the person and what they answered (REQUEST-KEPT-01), which only a window with `segments` reads: another gets the call it is stored on | `state` (`waiting`, `answered`, `unanswered`), `questions`, each `{header, question, answered, picked, others, said, files, secret}`, `note` (why the answer did not reach the agent) |
  | `notice` | What a harness itself tells the person (a hook's reason, a usage limit the turn waits for), or a server the turn went without (M3), which only a window with `segments` reads: another gets the finished `dynamicToolCall` it is stored as | `title`, `tone` (`info` or `warning`), and for a server the turn went without `without`, `{server, id, why, facts}` (CONNECT-REACH-01) |
  | `collabAgentToolCall`, `subAgentActivity` | Work given to other agents. Codex's calls to its helpers come as a `dynamicToolCall` whose `does` says which (a task given, a word to one, a wait for `count` of them, an end); from M4 `does` has `helper`, the id of the helper it is about (AGENTS-LIST-01) | `tool`, `kind`, `status` |
  | `enteredReviewMode`, `exitedReviewMode` | A review's start and end (M4, GOAL-REVIEW-01). Neither has a line; the text of the second is the turn's reply | `review` |

  A tool item's `status` is one of `inProgress`, `completed`, `failed`, `declined`, `notRun`, `notAllowed`, `awaitingApproval`.

  From M4 there is also `whole` (`lines`, `bytes`, `from`) on a `commandExecution` and a call whose output did not fit, and `hits` on a search through the project (S4-115, CONV-OUTPUT-01); `embed` (`id`, `title`, `height`, `bytes`) on a call of `show_page` (S4-118, CONV-EMBED-01); `app` (`server`, `title`) on a tool that answers with an app (S4-119, CONV-APP-01); and `given` (`id`, `name`, `againAtMs`) on a `question` that asked for a secret (S4-127, REQUEST-SECRET-01). A window without `segments` gets none of them.
- **States:** per kind, its `status`.
- **Data:** the kinds the classic maps to rows (`ui/src/activity-item.js:7-60`), `plan` among them (`:27`, its `text` read by `src/thread-history-handoff.mjs:40`); the stored context item (`trebellContextItem`, `src/agent-relay.mjs:436-442`, added at `:2781-2782`); their statuses (`ui/src/components/TurnActivityCard.jsx:77-85`); `textSegment` (S1-5); Trebell's own stored plans and task lists, `turnPlan` (S2-6, version 2).
- **Rules:**
  - A kind the window does not know shows as one step line naming its kind; it is never dropped in silence and never stops the conversation from drawing.
  - A step of work its harness goes on with past its turn says `runsPastTurn`, live and in a read, for as long as the harness follows it. Its frames keep coming under the turn that started it, after that turn's end too. A read of an ended turn leaves the mark out once nothing follows the work.
  - A Claude Code to-do list an earlier build stored as a file change with no file is left out for a window with `segments`; one that failed comes as the call it was.
  - A window with `segments` gets a step's `changes` in one shape, whichever harness made it (`stepChanges`, `src/step-changes.mjs`): one entry a file, `kind` one of `add`, `update`, `delete`, `move`, `diff` as a unified diff or a new or deleted file's whole text, and `added` and `removed` when the server knows both. They are made from what the harness gave: its diff, the texts before and after, or a call's input. A step that went through then leaves out the input and output they came from. The stored item, and a classic window's frame, stay as the harness's.
  - A window with `segments` gets of a command the line that really ran (`line`) where its harness titled it otherwise, the part of it that matters (`main`) where there is anything around it, and the agent's own words for it (`purpose`) where it gave some (`stepCommand`, `src/step-command.mjs`). Native's own `run` carries `main` too.
  - A window with `segments` gets of a harness's own tool what it does (`does`: `act`, one of `read`, `look`, `page`, `helper`, `skill`, `question`, `plan`, `todo`, `check`, `stop`, `later`, `tools`, `thread` (M4: what an agent did with another thread, with `do`, `threadId` and `name`, AGENTS-TOOLS-01), and `own` for one that goes by the words in `what`), and of every call what it answered as text (`answer`), in place of the raw output that text was read from (`stepCall`, `src/step-meaning.mjs`). An answer that is no text stays as it came. Every harness's web search comes as a `webSearch`, and Claude Code's `mcp__github__create_issue` as an `mcpToolCall` of `github`. A call of Trebell's repository tools by another harness comes as Trebell's own (`trebell_repo`).
  - An OpenCode edit, write or patch keeps the files it changes with its call from the start, by its own input, and once it went through by what OpenCode says it did (`openCodeChanges`, `src/opencode-edits.mjs`), in both OpenCode versions and for a classic window too.
  - A window with `segments` gets of a read the file it read (`file`), in place of the answer it stands in: its text without a harness's line numbers and markup, the number of its first line where it is known, and what the harness said of the read (`readFile`, `src/step-file.mjs`).
  - A command's output reaches every window while it runs, whichever harness runs it. Claude Code sends none of it: it writes it to a file in its temporary folder and names the command's task once it has run for about three seconds (`task_started`), and the server reads that file as it grows (`followClaudeCommand`, `src/claude-command-output.mjs`), where Claude Code runs on this machine. OpenCode keeps it in the running call's metadata.
  - A Claude Code edit keeps its file and change with its call from the start (`claudeEditChanges`), by the tool's own result once it went through, so a classic window names its file too.
  - `waits` belongs to the timeline's form of a message alone. The relay takes it off with a second `item/completed` once Claude Code's frames list the message, or Trebell Native's loop hands it to the model (`native.steering.applied`), and it is stored nowhere. A classic window gets one `item/completed` for the message, without it.
  - The text of a `userMessage` is the person's own words as stored, with secrets redacted by the server (`src/agent-thread-store.mjs:302`).
  - `item/notSent {threadId, turnId, itemId, notSent}` names a steered message and gives the server's sentence. It can arrive after the item's completion or the turn's own end. A later read can also supply the missing sentence. An older completion cannot erase it, or change another turn's message that has the same item id (`itemNotSent` in `src/ui-protocol/stream.mjs`).
- **Example:**

  ```
  ← {"method":"item/started","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"commandExecution","id":"call_b7","command":"npm test","cwd":"H:/work/parser","status":"inProgress","aggregatedOutput":"","exitCode":null},"startedAtMs":1765350310050}}
  ```

- **Checks:**
  - a. Given a stored turn with one item of each kind of the table, then each draws as its own kind, in order.
  - b. Given an item of a kind `futureKind`, then it draws as a step line naming `futureKind`, and the items after it draw.
- **Test hooks:** schema `timelineItem` (one variant per kind); `data-tb="turn.item"` with `data-tb-kind`.
- **Sources:** `ui/src/activity-item.js:7-60`; `ui/src/components/TurnActivityCard.jsx:77-85`.

### WIRE-SEGMENT-01 The model's text as `textSegment` items

- **Milestone:** M1 (Trebell Native), M2 (every relay harness, S2-2).
- **What is sent, and when:** each stretch of the model's text is an item of its own: for Trebell Native, the text of one model call (S1-7a); for a relay harness, the text between two tool calls (the mechanism of S1-9, on for every harness from S2-2). It streams, to each window whose hello switched `segments` on (WIRE-HELLO-01) and to no other, as `item/started` (no text, `phase` null), deltas (WIRE-STREAM-01) and `item/completed` (the whole text, `phase` set). Every other window, a window that takes the timeline without `segments` among them, gets the model's text as a classic window does (WIRE-SEGMENT-02, WIRE-SEGMENT-03).
  - `phase`: `commentary` for text the model wrote on its way (a Native call that also asked for tools; a relay stretch a tool call closed), `final` for the text that is the turn's answer (the Native call whose text is the reply; a relay turn's last stretch), and null while the segment is open.
  - `reply`: the turn's reply item that holds this text and where the text starts in it, `{itemId, offset}`, or null. Native's final segment names `assistant-<turnId>` at offset 0; each stretch of a relay turn names the merged reply and its offset there (S2-2), so a search hit in the reply maps to its stretch. `offset` counts in the reply as stored, which the store trims at both ends (`src/agent-relay.mjs:1780`). A superseded segment's `reply` is null: its text is no part of the reply.
  - `superseded`: null, or the mark of WIRE-SEGMENT-02.
  - `plan`: true for a plan the harness proposes (CONV-PROPOSAL-01), from its `item/started` on; no other stretch has it. Such a plan is a stretch of its own whatever text stands beside it. Codex has an item for it, `plan`, instead.
- **States:** open (streaming) / completed / superseded.
- **Data:** which Native calls make text the person may see: not a completion check, not a compaction, not a call with a JSON schema, not one that forces a tool (`nativeDraftEligible`, `src/native-agent-session.mjs:59-63`); today a Native draft shows only once it reads as an answer and nothing of it is stored (`:28-30`, `:572-606`), and the stream sink stops passing text at the first tool call (`src/provider-manager.mjs:445-458`); a relay turn's text goes into one reply, a blank line after each tool call (`src/agent-relay.mjs:110-117`, `:2106-2118`); the open stretch is kept in the turn's live record (S1-8), today only the merged reply (`src/agent-relay.mjs:1848-1873`). As of `86814b1f`, a segment's frames go only to the windows with `segments` (`emitSegment`, `src/agent-relay.mjs:1842-1845`), and every other window's frames carry no segment (`emit`, `:1812-1838`).
- **Rules:**
  - A segment is stored when it closes, as a tool item is. A relay tool call ends a stretch but may leave a header pending until the next word decides how to mask it. Keep each such stretch open at its original position. Its text can grow only by the characters whose spelling is settled. A live read and a reload see the same order. A restart keeps each interrupted stretch in place, linked to the masked reply.
  - A segment's text only grows while it is open.
  - A turn whose one model call answers with text that becomes the reply has one segment, `final`.
  - A break between stretches comes only from a tool call starting, never from a tool's update, and never cuts a word in two.
  - Every reader of stored threads that exists today skips `textSegment` items and gives the same output as for the thread without them: Native's history rebuilt for a model (`src/native-agent-session.mjs:135-155`), the handoff text (`src/thread-history-handoff.mjs:24-40`), both search rows (`src/sqlite-agent-thread-store.mjs:19-25`, `src/agent-thread-store.mjs:33`), the summary page view (`src/agent-relay.mjs:480-486`) and the classic reads (WIRE-COEXIST-05). This is S1-5.
- **Example:** a Native call's text, as a window with `segments` gets it:

  ```
  ← {"method":"item/started","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"textSegment","id":"segment-tu-8-1","phase":null,"text":"","reply":null,"superseded":null},"startedAtMs":1765350301200}}
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-1","offset":0,"delta":"I'll read the parser"}}
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-1","offset":20,"delta":" first."}}
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"textSegment","id":"segment-tu-8-1","phase":"commentary","text":"I'll read the parser first.","reply":null,"superseded":null},"completedAtMs":1765350302950}}
  ```

- **Checks:**
  - a. Given a scripted Native turn whose calls give text and a tool call, text and a tool call, then text alone, then the timeline holds a commentary segment, a tool item, a commentary segment, a tool item and a final segment, in that order.
  - b. Given a turn whose only call answers with text, then it has one segment, `final`, with `reply` naming `assistant-<turnId>` at offset 0.
  - c. Given a call that forces a tool, then it makes no segment.
  - d. Given a stored thread with segments, then each reader listed above gives output byte for byte equal to the same thread without them.
  - e. Given a header split over two tool calls, the deltas for each stretch join to its completed text, the value stays hidden and a crash before the value arrives keeps both positions (`tests/relay-text-segments.test.mjs`).
  - f. Given a plan Claude Code, Cursor or Grok Build proposes between words of its own, then it is one stretch with `plan`, live, stored and to a window that joins, and the reply a classic window reads is unchanged (`tests/harness-proposals.test.mjs`).
- **Test hooks:** schema `textSegmentItem`.
- **Sources:** `src/native-agent-session.mjs:28-30`, `:59-63`, `:572-606`; `src/provider-manager.mjs:445-458`; `src/agent-relay.mjs:110-117`, `:2106-2118`; as of `86814b1f`, `src/agent-relay.mjs:1812-1845`; LEDGER-CONV-14, LEDGER-CONV-15.

### WIRE-SEGMENT-02 Replaced text is marked, not removed

- **Milestone:** M1.
- **What is sent, and when:** text the person has seen that is then replaced keeps its segment, marked `superseded:{reason}`:
  - `restart`: the model call was sent again after nothing it returned was used (the stream's restart, `src/provider-manager.mjs:458`);
  - `steer`: the person steered the turn and the call started again;
  - `rejected`: the loop did not take a text-only answer and went on;
  - `replaced`: the loop ended with an answer that is not this segment's text, or with none: it wrote the reply itself or replaced the call's text with its own (`src/native-agent-session.mjs:909`). The loop's reply, when there is one, follows as a new final segment (WIRE-SEGMENT-03).

  An open segment gets the mark in its `item/completed`. A segment already completed gets a second `item/completed` with the same id, carrying the mark and `reply` null, which replaces the item. The new UI folds a superseded segment in its place under one line, "Replaced attempt" (03-conversation).
- **States:** shown / superseded (folded).
- **Data:** today a Native draft that goes another way is cleared with a reset frame and its text vanishes (`src/agent-relay.mjs:2066-2069`; the rules at `src/native-agent-session.mjs:583-606`); the marks are S1-7a. As of `86814b1f`, the reset frame is kept from windows with `segments` alone (`textShape`, `src/agent-relay.mjs:2233`, and `notToSegmentWindows`, `:113`).
- **Rules:**
  - Superseded text is never part of a reply, a handoff, a search row or what Native sends to a model (S1-5, S1-7a).
  - A window whose hello switched `segments` on never gets `item/agentMessage/reset`. Every other window keeps it as today, a window that takes the timeline without `segments` among them: WIRE-HELLO-01 switches features on one by one, and such a window still gets the classic text frames (the new UI always asks for `segments`).
- **Example:**

  ```
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"textSegment","id":"segment-tu-8-2","phase":"commentary","text":"The offsets are counted from","reply":null,"superseded":{"reason":"restart"}},"completedAtMs":1765350306100}}
  ```

- **Checks:**
  - a. Given a scripted provider call that streams text and is then sent again, then its segment completes with `superseded.reason` `restart`, and the call sent again streams into a new segment.
  - b. Given a final segment completed and then replaced by a reply the loop wrote, then a second `item/completed` for that id carries `replaced` and `reply` null, the window shows it folded, and the loop's reply follows as a new final segment (WIRE-SEGMENT-03 d).
  - c. Given a classic window watching the same turns, then it gets today's reset frames and no `textSegment`; so does a window that takes the timeline without `segments`.
- **Test hooks:** schema `textSegmentItem` (`superseded`); `data-tb="turn.replaced"`.
- **Sources:** `src/agent-relay.mjs:2066-2069`; `src/native-agent-session.mjs:583-606`; `src/provider-manager.mjs:458`; LEDGER-CONV-15 (a replaced attempt never stands as the answer).

### WIRE-SEGMENT-03 The turn's reply and its segments

- **Milestone:** M1.
- **What is sent, and when:** the reply item, `agentMessage` with the id `assistant-<turnId>`, keeps today's meaning for every reader: the turn's reply, stored as the turn ends with white space at both ends trimmed. A window whose hello switched `segments` on does not get the reply item of a turn that has segments, in frames or in reads: its text is already represented by the segments. Every other window gets the reply item as today, a window that takes the timeline without `segments` among them, as it gets the classic text frames (WIRE-SEGMENT-02). When no segment holds the reply's text, because Native's loop wrote the reply itself, replaced the last call's text with its own, or took it from a call that makes no segment, the server sends the windows with `segments` the reply as a segment of its own, after the turn's other items and before `turn/completed`: its `item/started`, one delta with the whole text, and its `item/completed` with `phase` `final` and `reply` `{itemId:"assistant-<turnId>", offset:0}`. The segment it replaces, if any, is first marked `replaced` (WIRE-SEGMENT-02). A turn stored before segments existed, or imported from another app's history, has no segments, and its reply item shows as its final text.
- **States:** a turn with segments, its reply in a call's segment / its reply in a segment of the loop's / a turn without segments.
- **Data:** the reply stored as the turn ends, trimmed (`keepTurnReply`, `src/agent-relay.mjs:1779-1783`); Native withdraws a kept draft that is not the loop's reply text with `replaced`, then sends the loop's reply whole (`src/native-agent-session.mjs:908-910`); imported threads (`/api/history-import`, `src/gui-server.mjs:2813`); S1-6, S1-7a. As of `86814b1f`, the reply's `item/completed` is kept from the windows with `segments` alone, and only when a segment holds the reply (`keepTurnReply`, `src/agent-relay.mjs:1934-1939`, with `notToSegmentWindows`, `:113`), and a read gives every window without `segments` the classic's items, the reply item among them (`windowRead`, `:2624-2628`).
- **Rules:**
  - The turn's text reaches a window with `segments` once.
  - For Native, the one final segment not superseded equals the reply after trimming at both ends. If there is no reply there is no final segment.
  - When relay segmentation is enabled for a harness, the stored reply can span several stretches. Their `reply.offset` values count UTF-16 units in the masked, trimmed reply, not in the raw stream. Only the last stretch is final on success, even if a tool came last. Stop does not promote a partial stretch. Revising a call already open starts neither a new step nor a new stretch.
  - After a restart, a surviving stretch can point into `assistant-<turnId>-restart<n>`. Resolve its offset after trimming and bounding that numbered reply. The segmented view shows the interrupted text once and keeps the continuation's own answer separate. A closed stretch supersedes its older live snapshot.
  - Negotiating `segments` does not turn segmentation on for an external harness. M1 enables Native; other harnesses need their own rollout and coexistence checks.
  - Classic windows, and windows that take the timeline without `segments`, get the reply item as today, in frames and in reads.
- **Example:** the loop replaces the last call's text with a reply of its own:

  ```
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-9","item":{"type":"textSegment","id":"segment-tu-9-3","phase":"final","text":"The offsets count from the line's start.","reply":null,"superseded":{"reason":"replaced"}},"completedAtMs":1765350502000}}
  ← {"method":"item/started","params":{"threadId":"th-41","turnId":"tu-9","item":{"type":"textSegment","id":"segment-tu-9-4","phase":null,"text":"","reply":null,"superseded":null},"startedAtMs":1765350502010}}
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-9","itemId":"segment-tu-9-4","offset":0,"delta":"The offsets now count from the start of the line, and the parser's tests cover it."}}
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-9","item":{"type":"textSegment","id":"segment-tu-9-4","phase":"final","text":"The offsets now count from the start of the line, and the parser's tests cover it.","reply":{"itemId":"assistant-tu-9","offset":0},"superseded":null},"completedAtMs":1765350502015}}
  ```

- **Checks:**
  - a. Given a Native turn with segments, then the read of a window with `segments` has no `assistant-<turnId>` item, and the text of its one final segment that is not superseded equals the stored reply's text once white space at both ends of each is removed (the store trims the reply, `src/agent-relay.mjs:1780`); and the read of a window that takes the timeline without `segments` has the `assistant-<turnId>` item and no segment.
  - b. Given a thread imported from history, then its turns' replies show as final text.
  - c. Given a Native turn watched by a window with `segments`, then its final text arrives once, as the final segment.
  - d. Given a scripted Native turn whose last call answers "The offsets count from the line's start." and whose loop then ends with a reply of its own, then a window with `segments` gets that call's segment marked `replaced` with `reply` null, then a new final segment holding the loop's reply with `reply` naming `assistant-<turnId>` at offset 0, before `turn/completed`; the window shows the loop's reply as the answer and the call's text folded; and that window's read of the turn gives the same items.
  - e. Given a scripted call whose answer ends with a line break and two spaces, then the final segment keeps them, the stored reply has none, and check a holds.
  - f. Given two stretches separated by a tool, with a value masked across the boundary, the open read, subsequent deltas and stored segments agree. Each link lands on the displayed stretch, including after a restart. The classic window gets the merged reply.
- **Test hooks:** schemas `timelineTurn`, `textSegmentItem`.
- **Sources:** `src/agent-relay.mjs:1779-1783`; `src/native-agent-session.mjs:908-910`; `src/gui-server.mjs:2813`; as of `86814b1f`, `src/agent-relay.mjs:113`, `:1934-1939`, `:2624-2628`; LEDGER-CONV-15 (a replaced attempt never stands as the turn's answer).

## Streaming and catching up

### WIRE-STREAM-01 Text streams with its item's id and offset

- **Milestone:** M1 (Trebell Native's text), M2 (a relay harness's reply text, S2-2).
- **What is sent, and when:** with `streamIdentity` on, every text delta of Trebell Native names its item and where it goes, and from M2 every relay harness's too: `item/agentMessage/delta {threadId, turnId, itemId, offset, delta}`, where `offset` is the length of the item's text before the delta. With `segments` on as well, as the new UI takes them (WIRE-HELLO-01), a text item gets `item/started` before its first delta and `item/completed`, with its whole text, after its last (WIRE-SEGMENT-01 has an example).
- **States:** before the item starts / streaming / completed.
- **Data:** today Native's drafts carry the item id and offset (`src/agent-relay.mjs:2062-2065`) and relay text carries neither (`:2115`); S1-8. As of `86814b1f`: a draft's deltas carry them (`flushNativeDraft`, `src/agent-relay.mjs:2223-2226`), and with `streamIdentity` so does the rest of Native's reply (`nativeReplyShape`, `:2236-2239`, sent at `:2476`); a relay harness's reply text still carries neither (`:2473-2476`), and gets them in M2 with S2-2, on S1-9's segments, not from S1-8, as M1's live turns are Native's.
- **Rules:**
  - `offset` counts UTF-16 code units, as a JavaScript string's length does, never bytes.
  - The first piece of a text goes out at once and later pieces at most every 50 ms for each item, as Native's drafts do today (`src/agent-relay.mjs:2056-2061`; as of `86814b1f`, `:2212-2222`).
  - For a window that takes `segments` too, every delta of an item comes after its `item/started` and before its `item/completed`, and the completed text equals its deltas joined.
  - With `streamIdentity` but without `segments`, a relay observer follows a single masked `assistant-<turnId>` across tool calls. The first safe text goes out at once. Batch later text for 50 ms and flush any remainder before completion. Reads and resumes start from the last text actually sent, not a pending batch (`publishMergedReply` in `src/agent-relay.mjs`). A window without either feature still gets the original classic pieces.
- **Example:** the first piece of a segment at once, then what arrived in the next 50 ms as one delta, its offset counting the emoji as two units:

  ```
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-3","offset":0,"delta":"Tests pass 🎉"}}
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-3","offset":13,"delta":" on the parser, 14 of 14."}}
  ```

- **Checks:**
  - a. Given a scripted 20 KB reply with emoji and Chinese text in it, then the deltas joined equal the completed text, and each delta's offset equals the length of all the deltas before it.
  - b. Given any text item and a window that takes `streamIdentity` and `segments`, then no delta comes before its `item/started` or after its `item/completed`.
  - c. Given a reply streamed 24 characters every 10 ms, then after the first delta no two deltas of the item are less than 50 ms apart.
- **Test hooks:** schemas `itemStarted`, `agentMessageDelta`, `itemCompleted`.
- **Sources:** `src/agent-relay.mjs:2051-2070`, `:2115`; as of `86814b1f`, `:2212-2239`, `:2473-2476`; S2-2.

### WIRE-STREAM-02 Reasoning and command output carry offsets

- **Milestone:** M1 (Native's reasoning where its provider gives it; Native's command output; every relay harness's reasoning and command output deltas with their offsets, which the new UI shows from M2).
- **What is sent, and when:** with `streamIdentity` on, reasoning deltas, `item/reasoning/textDelta {threadId, turnId, itemId, contentIndex, offset, delta}`, and command output, `item/commandExecution/outputDelta {threadId, turnId, itemId, offset, delta}`, carry offsets as text does, every relay harness's from M1 (S1-8). Native's reasoning streams where its provider gives it (Anthropic's thinking, S1-7b), as `reasoning` items of its turn, named `reasoning-<turnId>-<n>` and numbered from 1 in it, which only a window whose hello switched `segments` on gets, in frames and in reads, with offsets (WIRE-HELLO-01); a relay harness's reasoning item keeps its `reasoning-<uuid>` and reaches every window. Native's commands stream their output while they run (S1-12).
- **States:** streaming / completed.
- **Data:** Native forwards provider-supplied reasoning (`agent_reasoning_delta` in `src/native-agent-session.mjs`, `handleNativeReasoning` in `src/agent-relay.mjs`); its OpenAI requests still ask for no reasoning summaries. `nativeCommandOutput` in `src/native-command-output.mjs` reads the command pipes for display. The relay sends output and progress to `streamIdentity` windows; `withoutNativeCommandOutput` preserves the other views.
- **Rules:**
  - A reasoning offset counts within its content part (`contentIndex`).
  - Native keeps the `dynamicToolCall` id of `trebell_terminal` / `run` as `itemId`. The display decodes the two pipes separately, masks the combined text and each pipe, and bounds the result to 262,144 UTF-16 units without splitting a character. Offsets count the displayed units, including any mask. None of this changes the stdout, stderr or tool result the model receives.
  - `item/tool/progress` replaces a tool item's fields. When it carries a command's whole output so far (`aggregatedOutput`), that output replaces the streamed one, and the next delta's offset counts from it.
- **Example:**

  ```
  ← {"method":"item/reasoning/textDelta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"reasoning-tu-8-1","contentIndex":0,"offset":0,"delta":"The error offset is counted"}}
  ← {"method":"item/commandExecution/outputDelta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"call_b7","offset":0,"delta":"> parser@1.0.0 test\n"}}
  ← {"method":"item/tool/progress","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"dynamicToolCall","id":"call_b7","namespace":"trebell_terminal","tool":"run","arguments":{"command":"npm test"},"status":"inProgress","aggregatedOutput":"> parser@1.0.0 test\n> node --test\n"}}}
  ← {"method":"item/commandExecution/outputDelta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"call_b7","offset":34,"delta":"Ready.\n"}}
  ```

- **Checks:**
  - a. Given a scripted Native command printing a line every 500 ms for 2 s, then four output deltas arrive while it runs, with offsets that follow on from each other.
  - b. Given a progress frame with the whole output so far, followed by a delta at that output's length, then the window's output is the progress output plus the delta.
  - c. Given a scripted Anthropic call with thinking, then a window with `segments` gets its reasoning item, streamed with offsets before the call's text and read back in its place, and a classic window and a window that takes only the timeline get none of it.
  - d. Given a relay harness's scripted turn whose reasoning streams and whose command prints while it runs, then a window with `streamIdentity` gets each reasoning and output delta with its offset, and a classic window gets them as before.
  - e. Given a live Native command, a fresh page can open its step before exit and recover every retained line once. Stop keeps the output so far. A window without `streamIdentity` gets no extra Native output field. See `ui-next/e2e/live-command.spec.js`.
- **Test hooks:** schemas `reasoningTextDelta`, `commandOutputDelta`, `toolProgress`.
- **Sources:** `src/agent-relay.mjs:1139-1151`, `:2122-2142`; `src/provider-manager.mjs:465`; as of `86814b1f`, `src/agent-relay.mjs:117-119`, `:1203-1209`, `:2317-2337`, `src/text-segments.mjs:33-41`, `src/provider-manager.mjs:445-452`; S1-7b, S1-8.

### WIRE-RESYNC-01 The offset rule

- **Milestone:** M1.
- **What is sent, and when:** nothing new: this is what the window does with each delta. Given that the window holds L characters of an item's text, and a delta comes at offset o with the text d:
  - o equals L: the window appends d;
  - o plus the length of d is at most L: the window has that text already and drops the delta;
  - any other case (o past L, or o before L with d going past it): the window reads the item again (`trebell/item/read`, WIRE-READ-01), holds the item's later deltas until the answer comes, and then applies them by this same rule.

  A delta for an item the window has had no `item/started` for: when the window shows that thread, it reads the item; otherwise it drops the delta and marks its copy of that thread out of date, to be read again when the thread shows.
- **States:** in step / reading again (deltas held) / out of date (a thread not shown).
- **Data:** the offsets of WIRE-STREAM-01 and WIRE-STREAM-02 (S1-8); the classic's rule for Native's drafts (`ui/src/assistant-stream-sync.js:7-17`).
- **Rules:**
  - The same rule holds for reasoning (per content part) and command output.
  - One read is asked per item at a time.
- **Example:** a window that holds 10 characters gets a delta at 14, so it reads the item:

  ```
  ← {"method":"item/agentMessage/delta","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-2","offset":14,"delta":" the line"}}
  → {"id":31,"method":"trebell/item/read","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-2"}}
  ```

- **Checks:**
  - a. Given an item holding 10 characters, when a delta at 10 comes, then it is appended.
  - b. Given the same item, when a delta at 4 with 6 characters comes, then it is dropped and nothing is read.
  - c. Given the same item, when a delta at 14 comes and then one at 23, then one `trebell/item/read` is sent, both deltas wait, and after the answer the item's text equals the server's.
  - d. Given the thread shown, when a delta comes for an item the window never saw start, then the window reads that item.
- **Test hooks:** the new UI's adapter unit tests over hand-written frames (U1-5).
- **Sources:** `ui/src/assistant-stream-sync.js:7-17`.

### WIRE-READ-01 `trebell/item/read`

- **Milestone:** M1.
- **What is sent, and when:** the window asks for one item as it stands, by thread, turn and item. The answer is the item with its whole body: an open item from the turn's live record, with its text so far.
- **States:** the item open / completed / not found.
- **Data:** S1-8; stored items and their bounds (outputs up to 256 KB, a reasoning part up to 64 KB, `src/agent-thread-store.mjs:80-92`); the classic keeps 16 KB of a restored row's text (`ui/src/activity-item.js:9`). As of `86814b1f`: the read, in the window's own view of the thread (`readItem`, `src/agent-relay.mjs:2417-2427`; `windowThread`, `:2631`), answered only for a window with `itemRead` (`:2667-2670`).
- **Rules:**
  - The server builds the answer and sends it in one step, so every delta sent after the answer goes on from the length it gives.
  - An item the server does not have answers the error -32602 with `data.reason` `no-item`.
  - A read answers in the window's own view (WIRE-HELLO-01): an item that view leaves out, a text segment or one of Native's reasoning items for a window without `segments`, is `no-item` too.
  - A window whose hello did not switch `itemRead` on, and a classic window, get the error -32601: for them the server has no such method.
  - A body the store bounds comes as stored.
  - An open tool can carry its original `startedAtMs`. An item read fills a missing clock, never replaces an earlier observation. A progress replacement changes the next output offset, not that time.
- **Example:**

  ```
  → {"id":31,"method":"trebell/item/read","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-2"}}
  ← {"id":31,"result":{"item":{"type":"textSegment","id":"segment-tu-8-2","phase":null,"text":"The offsets are counted from","reply":null,"superseded":null},"open":true,"turnStatus":"inProgress"}}
  ```

  An item the server does not have:

  ```
  → {"id":32,"method":"trebell/item/read","params":{"threadId":"th-41","turnId":"tu-8","itemId":"segment-tu-8-9"}}
  ← {"id":32,"error":{"code":-32602,"message":"This turn has no item segment-tu-8-9.","data":{"reason":"no-item"}}}
  ```

- **Checks:**
  - a. Given an open segment streaming, when the window reads it, then the answer's text followed by the deltas after it (by the offset rule) equals the segment's completed text.
  - b. Given a completed command, then the read gives its whole stored output.
  - c. Given an unknown item id, then the answer is the error -32602 with `no-item`.
  - d. Given a window whose hello did not switch `itemRead` on, and a classic window, when either reads an item, then the answer is the error -32601.
  - e. Given a window that takes `itemRead` without `segments`, when it reads a text segment of a Native turn, then the answer is the error -32602 with `no-item`.
- **Test hooks:** schemas `itemReadParams`, `itemReadResult`.
- **Sources:** `src/agent-thread-store.mjs:80-92`, `:333-339`; `ui/src/activity-item.js:9`; as of `86814b1f`, `src/agent-relay.mjs:2417-2427`, `:2631`, `:2667-2670`; S1-8.

### WIRE-RESUME-01 Opening a thread whose turn runs

- **Milestone:** M1, M2 (viewing relay threads).
- **What is sent, and when:** the window opens a Native thread with `thread/resume` and `excludeTurns:true` or a supported relay thread with `trebell/thread/view` and only `threadId`, which answers the thread and the cursors of its history, and then reads its pages (WIRE-HISTORY-01). For a timeline window the answer also carries `liveTurn`: the running turn in the timeline shape and in the window's own view (WIRE-HELLO-01), with every item so far in order, open items with their text so far, and, with `phases` on, the turn's phase. For a window that takes `segments` too, as the new UI does, it stands in for today's `trebellLiveReply`, which holds only the merged reply's text. A timeline window without `segments` gets the reply so far in `liveTurn` as an open `agentMessage` item, `assistant-<turnId>`, as its text frames build that item, and keeps `trebellLiveReply`. With `connections` on (M3), the answer has `without`, the servers the thread goes without now, as WIRE-CONNECT-01 sends them, or an empty list; so has that of `trebell/thread/view`.
- **States:** no turn running (`liveTurn` absent) / a turn running.
- **Data:** the resume and its cursors (`src/agent-relay.mjs:711-720`, `:2370-2386`); the running turn's reply so far (`trebellLiveReply`, `:2378-2385`); the open items in the live record and the timeline resume (S1-8). As of `86814b1f`: the running turn as a window reads it (`liveTurnFor`, `src/agent-relay.mjs:2401-2405`), its open items in the window's view, the reply so far among them for a window without `segments` (`liveTurnItems`, `:2383-2389`), and the resume's answer, which keeps `trebellLiveReply` for a window without `segments` (`:2747-2751`).
- **Rules:**
  - Determine the owner from the feed or, when missing, `thread/read` with `includeTurns:false`. Never send `thread/resume` for a non-Native thread. When this socket lists its owner in `relayThreads`, send `trebell/thread/view` with exactly `{threadId}`. The answer is the same snapshot as a paged resume, without starting, probing, signing in to or selecting a harness. No queue or turn starts. The read is not activity.
  - Without a negotiated list the method is unavailable (-32601). A missing thread, an owner outside the list or invalid params are refused (-32602). Do not replace a failed read with a resume. Retry uses the same read for the same thread.
  - Everything sent after the answer goes on from it: no item or character is missing, and no more is repeated than the offset rule drops. Hold the same frames, read the same newest and earlier pages, and repair gaps by the same item ids. Show an older merged reply as stored. A relay stretch with no text yet keeps its place for the next piece without drawing a blank card.
  - The page is read after this answer. A turn it holds as running that the answer did not name began in between, or goes on after a restart: its work so far is the page's to give, as `liveTurn` would have given it.
  - Each open tool in `liveTurn` carries its original start as `startedAtMs` when known. The window can fill a missing clock from it. No time means no clock. For Native `run`, the output so far belongs to the same call and is shown only with `streamIdentity`.
  - A classic window's resume answers as today.
- **Example:**

  ```
  → {"id":12,"method":"thread/resume","params":{"threadId":"th-41","excludeTurns":true}}
  ← {"id":12,"result":{"thread":{"id":"th-41","runtime":"native","cwd":"H:/work/parser","name":"Fix the parser's offsets","status":{"type":"active","activeFlags":[]},"turns":[],"historyMode":"paginated"},"turnsBackwardsCursor":"agent-turn-v1:dHUtOA","itemsBackwardsCursor":"agent-item-v1:WyJ0dS04IiwiY2FsbF9hMiJd","liveTurn":{"id":"tu-8","status":"inProgress","startedAt":1765350301,"startedAtMs":1765350301000,"phase":{"kind":"model-call","model":"gpt-5.6","provider":"openai","call":2,"startedAtMs":1765350305400},"items":[{"type":"userMessage","id":"user-tu-8","clientId":"c-20","content":[{"type":"text","text":"Add a test for the offsets"}]},{"type":"textSegment","id":"segment-tu-8-1","phase":"commentary","text":"I'll read the parser first.","reply":null,"superseded":null},{"type":"dynamicToolCall","id":"call_a2","namespace":"trebell_repo","tool":"read_source","arguments":{"path":"src/parser.mjs"},"status":"completed","success":true},{"type":"textSegment","id":"segment-tu-8-2","phase":null,"text":"The offsets are counted from","reply":null,"superseded":null}]}}}
  ```

- **Checks:**
  - a. Given a scripted Native turn half done, when a window opens its thread, then it shows every item so far in order, and then every later character once (the check of S1-8).
  - b. Given a classic window opening the same thread, then its answer has `trebellLiveReply` and no `liveTurn`.
  - c. Given a window that takes `timeline` without `segments` or `phases`, when it opens the same thread, then its `liveTurn` has no text segment, no reasoning item of Native's and no phase, and holds the reply so far as an open `agentMessage` item, `assistant-<turnId>`, whose text equals the answer's `trebellLiveReply`.
  - d. Given a scripted relay command in progress, a new window sees the owner, reasoning, text so far, original clock and output, then the completion once. The scripted harness has only the session and prompt the first window started.
  - e. Given a stored thread of a different owner than the list allows, `trebell/thread/view` refuses it, with no probe or start.
  - f. On the GUI server's own relay, reload a viewer while a reply that crosses a tool call is still being written. Both views keep the value masked and show the same call. The scripted harness sees one prompt (`ui-next/e2e/relay-thread-gui.spec.js`).
- **Test hooks:** schemas `threadViewParams`, `resumeResult`, `liveTurn`.
- **Sources:** `src/agent-relay.mjs:711-720`, `:2370-2386`; as of `86814b1f`, `:2383-2405`, `:2747-2751`; LEDGER-CONV-17, LEDGER-CONV-30.

### WIRE-RESYNC-02 After a reconnect

- **Milestone:** M1, M2 (check relay support again).
- **What is sent, and when:** when its socket drops, the window connects again (WIRE-SOCKET-01), sends `initialize`, `trebell/hello` and `initialized`, and before it applies any delta it reads again: first the open thread (Native's `thread/resume` or a newly negotiated `trebell/thread/view`, WIRE-RESUME-01), then the feed (`trebell/threads/list`, WIRE-FEED-01), then each of its submissions still on its way (`trebell/submission/read`, WIRE-SUBMIT-05); a send still on its way whose submit got no answer, so that it has no submission id, is submitted again under the same `clientMessageId` (WIRE-SUBMIT-01). Frames that come before those answers are held and applied after them, by the offset rule. Approvals, questions and forms that wait on the person are asked again by the server when `initialized` arrives, with their own ids.
- **States:** connected / dropped / reconnecting (with the attempt) / reading again / caught up.
- **Data:** the server offers waiting requests again on `initialized` (`askAgain`, `src/window-requests.mjs`); a request held by another open window stays with it. The classic reconnects and resumes the threads it followed (`ui/src/App.jsx:2823-2908`; WW-WIN-4, WW-WIN-6).
- **Rules:**
  - Even when a newer window is finishing its handshake, the server reissues every card still waiting for this window before answering its first request after `initialized` (WIRE-REQUEST-01, REQUEST-ANSWER-01). It does not wait for the person to answer.
  - The notices lane shows the connection notice while the window is dropped or reconnecting (LAYOUT-NOTICES-01).
  - Keep the visible conversation through the drop but discard its read grant. Check the new hello before any recovery read, even if the screen still points at the old thread. If the owner is no longer supported, show the classic note and send neither a view nor a resume for it.
  - The composer keeps its draft through a drop, and a send waits for the connection (LEDGER-REC-1).
  - Reconfirm the active harness and provider with `GET /api/bootstrap`. A new submit to any thread waits until its own reads and the reconnect's held frames have settled. This does not change the identity of an unanswered submit already in flight.
- **Example:**

  ```
  → {"id":1,"method":"initialize","params":{"clientInfo":{"name":"trebell-code","title":"Trebell Code","version":"2.1.6"},"capabilities":{"experimentalApi":true,"mcpServerOpenaiFormElicitation":true,"extensions":{"openai/form":{},"openai/elicitation":{"form":{}}}}}}
  ← {"id":1,"result":{"userAgent":"trebell-agent-relay","capabilities":{"experimentalApi":true}}}
  → {"id":2,"method":"trebell/hello","params":{"protocol":1,"accepts":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses"],"answers":["item/tool/requestApproval"]}}
  ← {"id":2,"result":{"protocol":1,"features":["timeline","streamIdentity","segments","phases","submit","threadFeed","itemRead","toolAccess","harnesses"],"server":{"version":"2.1.6"},"serverNowMs":1765350420500}}
  → {"method":"initialized","params":{}}
  ← {"id":"agent-23","method":"item/tool/requestApproval","params":{"threadId":"th-41","reason":"Run npm test","toolCall":{"toolCallId":"call_b8","title":"npm test"}}}
  → {"id":3,"method":"thread/resume","params":{"threadId":"th-41","excludeTurns":true}}
  → {"id":4,"method":"trebell/threads/list","params":{"limit":200}}
  ```

- **Checks:**
  - a. Given a scripted Native turn streaming, when the server closes the window's socket and the window reconnects, then the reply's text on screen equals the server's, each character once.
  - b. Given an approval waiting before the drop, then after the reconnect it shows again with the same id, once.
  - c. Given the drop, then the connection notice shows within 1 s and goes once the window has caught up.
- **Test hooks:** `data-tb="notice"` with `data-tb-kind="connection"` and `data-tb-state="reconnecting|reading"`.
- **Sources:** `src/agent-relay.mjs:935-939`, `:3069`; `ui/src/App.jsx:2823-2908`; LEDGER-REC-1, LEDGER-REC-3.

## Phases and usage

### WIRE-PHASE-01 Turn phases

- **Milestone:** M1 (Trebell Native), M2 (every harness's start-up steps, S2-1).
- **What is sent, and when:** with `phases` on, `trebell/turn/phase {threadId, turnId, phase}` names what the turn is doing whenever that changes. Each phase replaces the one before, and the turn's end ends it. The kinds:
  - `model-call {model, provider, call, startedAtMs}`: Native asked its provider for the next step (`call` counts the turn's model calls);
  - `retry-wait {reason, attempt, maxAttempts, retryAtMs, startedAtMs}`: Native waits to send a call again, `reason` one of `rate-limit`, `network`, `server`, `provider`;
  - `working {startedAtMs, startup?, servers?}`: the call answered and the turn runs its tools (the conversation's live tool line names them, CONV-LIVE-02). `startup` is the step of its own start a harness is on that starts with the turn's message and not before it (Claude Code), by the names of WIRE-SUBMIT-02, until its turn has done anything. `servers` names the MCP servers that a harness says are still starting while its turn has done nothing yet (Codex's `mcpServer/startupStatus/updated`), sent again as each is ready or fails;
  - `stopping` and `stop-unanswered` (WIRE-PHASE-02).
  - from M4 `silent {sinceMs}`: a harness other than Trebell Native has not said a word since the message, sent once a minute has passed (S4-144, RECOVERY-HARNESS-01);
  - from M4 `network {state, sinceMs}`, `state` `changed` or `none`: the harness has to connect again, or there is no network (S4-145, RECOVERY-NETWORK-01);
  - from M4 `handover {sinceMs}`: a fresh session is made ready and given what was said, a summary of it being written first where one was asked for (S4-144, RECOVERY-HARNESS-01).
- **States:** the kinds above.
- **Data:** Native's loop reports each call (`native.model.requested`, `src/native-agent-loop.mjs:2209`) and each retry, with its delay and whether it was a rate limit, the network or the provider's server (`native.model.retrying`, `:2258`); today those reach only the trace journal (`src/agent-relay.mjs:1545`), and a Native call unanswered for 30 s shows as a wait row (`:1726-1737`, `nativeProviderWaitNoticeMs` at `:907`); S1-7b.
- **Rules:**
  - The phases of the turn's work come only from what the loop reports, never from a timer. The one phase a timer makes is `stop-unanswered`, 15 s after a Stop the turn has not answered (WIRE-PHASE-02), and from M4 `silent`, which the harness's first sign of work ends.
  - A turn that goes on with another model, picked by the person or by its harness, names it in `model` and `modelLabel` beside its phase. The turn's line and the live line name that one from then on.
  - Startup before `turn/started` has no turn id. Report it as a phase of the matching submission (WIRE-SUBMIT-02), never as a phase of the preceding turn.
  - For timeline windows the phases stand in for the classic's wait row and for the `error` frames with `willRetry` that Native's waits send today (`src/agent-relay.mjs:1577-1581`, the wait row at `:1735`): a window with `phases` on gets Native's waits only as `retry-wait` phases. Classic windows keep today's frames and wait row and never get a phase.
- **Example:**

  ```
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-8","phase":{"kind":"model-call","model":"gpt-5.6","provider":"openai","call":2,"startedAtMs":1765350305400}}}
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-8","phase":{"kind":"retry-wait","reason":"rate-limit","attempt":1,"maxAttempts":4,"retryAtMs":1765350309400,"startedAtMs":1765350305400}}}
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-8","phase":{"kind":"working","startedAtMs":1765350311020}}}
  ```

- **Checks:**
  - a. Given a scripted provider that answers its first call after 2 s, when the turn starts, then a `model-call` phase with `call` 1 comes before any text, and a `working` phase comes once the call answers with a tool call.
  - b. Given a scripted provider that refuses with a rate limit asking for 4 s, then a `retry-wait` phase with `rate-limit` comes, its `retryAtMs` 4 s after its start, and then a `model-call` phase.
  - c. Given a classic window watching the same turns, then it gets no `trebell/turn/phase`, and its wait row comes after 30 s as today.
  - d. Given a timeline window with `phases` on and a scripted provider that refuses with a rate limit asking for 4 s, then the window gets the `retry-wait` phase and no `error` frame with `willRetry` for that wait, while a classic window watching the same turn gets today's `error` frame with `willRetry` and no phase.
  - e. Given a Claude Code thread's first turn, then its `working` phases name the launch and the new conversation, then the MCP servers Claude Code says are still starting, each phase once, and the turn after it names none.
- **Test hooks:** schema `turnPhase`; `data-tb="turn.live"` with `data-tb-state` for the phases of the turn's work (CONV-LIVE-02, CONV-RETRY-01) and `data-tb="turn.working"` with `data-tb-state` for `stopping` and `stop-unanswered` (CONV-LIVE-01, CONV-STOP-01).
- **Sources:** `src/native-agent-loop.mjs:2209`, `:2258`; `src/agent-relay.mjs:1545`, `:1577-1581`, `:1726-1737`; LEDGER-CONV-11, LEDGER-CONV-12.

### WIRE-PHASE-02 Stopping and Force stop

- **Milestone:** M1.
- **What is sent, and when:** Stop is `turn/interrupt`, as today. A timeline window gets the phase `stopping {startedAtMs}` as soon as the server takes the Stop. When the turn has not ended 15 s later, the window gets the phase `stop-unanswered {startedAtMs}`, and the Stop's answer says `unanswered`. Force stop is then `turn/forceStop`, which ends the turn stopped and closes its session. The turn's end (`turn/completed`, with the status `cancelled` for a stopped turn) ends the phase.
- **States:** stopping / stop unanswered / ended.
- **Data:** Stop and its 15 s wait (`turn/interrupt`, `src/agent-relay.mjs:2798-2822`; `stopConfirmMs` at `:907`), the classic's row for an unanswered Stop (`stopUnansweredMessage`, `:877-881`); Force stop (`turn/forceStop`, `:2823-2829`); the phases (S1-7b).
- **Rules:**
  - One press sends one Stop (LEDGER-CONV-32).
  - Force stop is offered only once the Stop is unanswered.
  - Classic windows keep today's `error` row with `stopUnanswered`.
- **Example:**

  ```
  → {"id":44,"method":"turn/interrupt","params":{"threadId":"th-41","turnId":"tu-8"}}
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-8","phase":{"kind":"stopping","startedAtMs":1765350320000}}}
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-8","phase":{"kind":"stop-unanswered","startedAtMs":1765350335000}}}
  ← {"id":44,"result":{"ok":true,"unanswered":true}}
  → {"id":45,"method":"turn/forceStop","params":{"threadId":"th-41","turnId":"tu-8"}}
  ← {"id":45,"result":{"ok":true,"ended":true}}
  ```

  The turn's end, as every window gets it (`src/agent-relay.mjs:1797` after Force stop, `:1937` for a turn that ends by itself; the turn as stored, its items shortened here to the person's message):

  ```
  ← {"method":"turn/completed","params":{"threadId":"th-41","turn":{"id":"tu-8","status":"cancelled","startedAt":1765350301,"startedAtMs":1765350301000,"model":"gpt-5.6","permissionProfile":"supervised","completedAt":1765350336,"durationMs":35210,"error":null,"items":[{"type":"userMessage","id":"user-tu-8","clientId":"c-20","content":[{"type":"text","text":"Add a test for the offsets"}]}]}}}
  ← {"method":"thread/status/changed","params":{"threadId":"th-41","status":{"type":"idle"}}}
  ```

- **Checks:**
  - a. Given a scripted Native turn that ends 1 s after a Stop, then the window gets `stopping` and then `turn/completed` with `cancelled`, and no `stop-unanswered`.
  - b. Given a harness stand-in that ignores the Stop, then `stop-unanswered` comes 15 s after `stopping`, and `turn/forceStop` ends the turn.
  - c. Given a double press on Stop, then one `turn/interrupt` is sent.
- **Test hooks:** schema `turnPhase`; `data-tb="turn.stop"`, `data-tb="turn.forceStop"` (CONV-STOP-01).
- **Sources:** `src/agent-relay.mjs:877-881`, `:2798-2829`; LEDGER-CONV-32, LEDGER-CONV-35.

### WIRE-CONTINUE-01 `trebell/turn/continue`

- **Milestone:** M2.
- **What is sent, and when:** `{threadId, turnId}`, as the person carries the thread's last turn on, which they stopped or which failed. The answer is `{turn:{id, status}}`, the turn that runs from here on.
  - In Trebell Native and the harnesses the relay runs, it is the same turn: `turn/started` comes again under its id, with the items it has. What it had answered stays as a reply of its own, and none of its earlier text is `final` any more.
  - In Codex it is a turn of Codex's own, which no message starts.
- **States:** taken / refused.
- **Data:** `runAgain` in `src/agent-relay.mjs`, which a restart's continuation uses too; `reopenTurn` in `src/agent-thread-store.mjs`; `carryOn` in `src/codex-threads.mjs`.
- **Rules:**
  - The harness is told in Trebell's words that its turn stopped part way, that it should check what a cut-off command did before it repeats anything, and to finish what was left (`CARRY_ON_PROMPT`). A message it never took in is sent again instead, with its files: the thread keeps that of a turn that was stopped or failed (`delivered`).
  - Refused with `-32602` for any turn but the last one, and for one that runs or completed. Refused too while something else of the thread is on its way. Two requests at once start it once.
  - One that cannot begin, once opened again, ends failed with why.
- **Checks:**
  - a. Given a stopped Cursor turn, when it is continued twice at once, then it runs again once, under the same id, with the same one message, both replies kept apart.
  - b. Given a turn that failed, when it is continued and fails again, then it ends with the new reason and can be continued once more.
  - c. Given a stopped Codex turn, then Codex starts a turn with no input, the words in its context, and the thread's own model and level.
  - d. Given a Cursor turn whose message Cursor refused outright, when it is continued, then the message goes again with its file, a second time too, and once Cursor has taken it in only the words go.
- **Test hooks:** schemas `turnContinueParams` and `turnContinueResult`; `tests/turn-continue.test.mjs`, `tests/codex-threads.test.mjs`.
- **Sources:** `src/restart-continuation.mjs`; LEDGER-REC-9, LEDGER-CONV-106.
### WIRE-CHANGES-01 What a turn did to files

- **Milestone:** M2.
- **What is sent, and when:** every read and frame that carries a turn that ended carries `changes` when it changed files, to a window whose hello switched `segments` on: `{files, added?, removed?, more?}`, one entry a file with `path`, `kind` (`add`, `update`, `delete`, `move`), `movePath`, `added` and `removed`, as a step's change has them (WIRE-SHAPE-02), and either `diff` (with `left`, how many of its last lines are left out) or `items`, the ids of the steps that made it. What changes after the turn's end, by a harness's later word or an edit that goes through only then, is sent as `trebell/turn/changes {threadId, turnId, changes}`, whole.
- **States:** none / by the turn's edits / by the turn's own diff.
- **Data:** the turn's items (`editsChanges`, `src/turn-changes.mjs`); Codex's `turn/diff/updated`; what OpenCode 1.x keeps on the turn's user message (`summary.diffs`), which the turn keeps in the thread store.
- **Rules:**
  - The turn's own diff goes before its edits, and a window that has it keeps it over a later copy made from the edits.
  - `added` and `removed` of the whole are given only where every file's are known. At most 500 files are listed, `more` counting the rest, and at most 2,000 lines of each diff.
  - Codex keeps no diff with a stored turn. The server gives the last one Codex sent for as long as it holds the turn; a turn read back from Codex says what its edits did.
  - A classic window gets `turn/diff/updated` as before, and no read or frame of it carries `changes`.
- **Example:**

  ```
  ← {"method":"turn/completed","params":{"threadId":"th-41","turn":{"id":"tu-8","status":"completed","items":[],"changes":{"files":[{"path":"src/parser.js","kind":"update","added":3,"removed":2,"items":["call-1","call-3"]},{"path":"notes.md","kind":"add","added":2,"removed":0,"items":["call-2"]}],"added":5,"removed":2}}}}
  ```

- **Checks:**
  - a. Given a turn that edited one file twice and made and deleted another, then its end carries one file with the lines of both edits.
  - b. Given a classic window on the same turn, then its frames and reads are what they were.
- **Test hooks:** schemas `turnChanges`, `turnChangesUpdated`.
- **Sources:** `tests/turn-changes.test.mjs`; CONV-CHANGES-01; LEDGER-CONV-22, LEDGER-CONV-45, LEDGER-CONV-97, LEDGER-CONV-139.

### WIRE-PICTURE-01 The pictures a tool answered with

- **Milestone:** M2.
- **What is sent, and when:** a call whose answer holds pictures names them in `pictures`, in order, once it has ended: `{id}` for one the thread keeps, read from `GET /api/thread-picture?threadId=...&id=...`; `{path}` for a file on the thread's own disk, read as any file of a folder is (`/api/workspace/raw`); `{url}`, the picture itself, for a thread of Codex's, which keeps it there.
- **States:** none / one or more.
- **Data:** the image parts of each harness's answers: Claude Code's `image` blocks, OpenCode 1.x's `attachments` and OpenCode 2's `file` parts, the Agent Client Protocol's `image` content, MCP's `image` and `resource` parts, Trebell Native's and Codex's `inputImage` parts; the store of a thread's pictures (`createPictureStore`, `src/tool-pictures.mjs`).
- **Rules:**
  - The thread keeps a picture as a file named by its contents, in a folder of its own beside the threads' database. It goes when the thread is deleted, and a fork has its own copy. PNG, JPEG, GIF and WebP are pictures; SVG and anything else is not.
  - At most 12 pictures of one answer are kept, each up to 24 MB.
  - No frame and no read of a relay thread that a window with `segments` gets holds a picture as text. What Trebell Native gives its model again when a thread starts anew stays with the stored call.
  - The route answers only for a picture the named thread keeps, with its own type and nothing that could run.
- **Example:**

  ```
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"mcpToolCall","id":"call-4","server":"browser","tool":"screenshot","arguments":{},"status":"completed","answer":"Two shots.","pictures":[{"id":"5f0c7a1e9b1d4c35a2f86e0d7b9c3a4415263748596a7b8c9d0e1f2031425364.png"}]},"completedAtMs":1765350301000}}
  ```

- **Checks:**
  - a. Given a tool of Claude Code's, OpenCode's (1.x and 2), Cursor's and Trebell Native's that answers with a picture, then the item names one picture, the thread keeps its bytes, and neither the frames nor a read hold it as text.
  - b. Given the thread deleted, then its pictures are gone, and no name asked for reaches outside its folder.
- **Test hooks:** schema `stepPicture`.
- **Sources:** `tests/tool-pictures.test.mjs`; `tests/harness-pictures.test.mjs`; CONV-PICTURE-01.

### WIRE-COMPACT-01 A compaction and what it freed

- **Milestone:** M2.
- **What is sent, and when:** a compaction a harness makes in a turn is a `contextCompaction` item of that turn, from its start (`item/started`) to its end (`item/completed`). One between two turns is a `thread/compacted` frame with `{threadId, compaction: {id, context?}}` as it ends. `context` is `{before, after?, window?}`: how many tokens the thread's context held before and after it, and the model's window. When `after` is known only later, the item comes again whole, or the frame with the same `id`.
- **States:** the item's `status`: `inProgress`, `completed`, `failed` (with a `reason`) or `stopped`.
- **Data:** Claude Code's `status` and `compact_boundary` messages; OpenCode 1.x's `compaction` part and `session.compacted`, OpenCode 2's `session.compaction.started`, `.ended` and `.failed`; the Agent Client Protocol's `compaction_update`; Muse Code's `compaction` items it triggers itself; Codex's `contextCompaction` items; Trebell Native's own, and one its provider makes within a request (OpenAI's server compaction); `createThreadCompactions` (`src/thread-compactions.mjs`).
- **Rules:**
  - `before` is the thread's last context reading as the compaction starts. `after` is the harness's own count, else the last lower reading that came while it ran, else the first one after it. A reading that is not lower than `before` is none.
  - The thread keeps the latest one between turns: `providerMeta.nativeCompaction` for Trebell Native, `providerMeta.lastCompaction` for any other harness.
  - A compaction that a harness runs as a turn of its own at Trebell's request (Grok Build) is one item, also where the harness tells of it too.
  - A classic window gets the same items without a later copy of one, and `thread/compacted` as before.
  - Codex keeps an item for a compaction and not what it freed. The server says that for as long as it holds the turn.
- **Example:**

  ```
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-8","item":{"type":"contextCompaction","id":"compaction-6d1f","status":"completed","context":{"before":164000,"after":21000,"window":200000}},"completedAtMs":1765350301000}}
  ← {"method":"thread/compacted","params":{"threadId":"th-41","compaction":{"id":"compaction-9a02","context":{"before":160000,"window":200000}}}}
  ```

- **Checks:**
  - a. Given each harness's own signs of a compaction in a turn, then the turn holds one item for it, with the counts the harness gave or the readings around it.
  - b. Given a compaction between turns and a next request that reads 12,000 tokens, then the window gets the same `id` again with `after` 12,000, a classic window gets nothing more, and a later read of the thread has both counts.
- **Test hooks:** schema `contextRoom`.
- **Sources:** `tests/thread-compactions.test.mjs`; `tests/harness-compactions.test.mjs`; CONV-COMPACT-01; LEDGER-CONV-33, LEDGER-CONV-156, LEDGER-CONV-239.

### WIRE-PLAN-01 A turn's plan

- **Milestone:** M2.
- **What is sent, and when:** when a harness gives or revises the plan or to-do list of a turn, a window whose hello switched `segments` on gets `trebell/turn/plan` with `{threadId, turnId, plan}`. The turn keeps that plan, and every read and frame that carries the turn carries it as `plan`: `{id, steps, afterItemId, startedAtMs, updatedAtMs}`, each step `{text, status, priority?, format?}` with `status` one of `pending`, `inProgress`, `completed`, `cancelled`, `failed`.
- **States:** none / given / revised / emptied (`steps` empty).
- **Data:** the harness's own events, as the relay reads them (`acpPlanEvent`, `src/agent-relay.mjs`); the turn's record in the thread store (`updateTurn`, `src/agent-thread-store.mjs`).
- **Rules:**
  - A revision replaces the whole plan. Its place is that of the turn's first one: `afterItemId` is the item that had started last by then, or null where none had, and `startedAtMs` stays the first one's.
  - A list an ACP harness keeps with a tool of its own is its turn's plan as well: the `todos` such a call is given, and the checklist Antigravity writes as `task.md` in its own folder (`AcpTaskList`, `src/acp-task-list.mjs`). The call is no step of the turn, unless it failed.
  - The plan belongs to the turn that keeps it. Work a harness goes on with past its turn revises that turn's plan, not the newest one's.
  - Steps are in the harness's words and order, at most 200 of 4,000 characters, without secrets. A plan file is named, never read.
  - A classic window gets `turn/plan/updated` as before, and no read or frame of it carries `plan`. The turn's items are the same with a plan and without.
  - A window keeps the plan with the later `updatedAtMs`, so a read that left before a revision brings no older one back.
- **Example:**

  ```
  ← {"method":"trebell/turn/plan","params":{"threadId":"th-41","turnId":"tu-8","plan":{"id":null,"steps":[{"text":"Fix the offsets","status":"completed"},{"text":"Run the tests","status":"inProgress"}],"afterItemId":"segment-tu-8-1","startedAtMs":1765350000456,"updatedAtMs":1765350031200}}}
  ```

- **Checks:**
  - a. Given a Cursor, Grok Build or Antigravity turn that writes text, gives a plan, runs a command and revises the plan, then the window gets both, the second with the first's place and start; a window that opens the thread during the command reads the first in `liveTurn`, and one that opens it later the second.
  - b. Given a classic window on the same turn, then its frames and reads are what they were before plans were kept.
  - c. Given Trebell started again, then the turn still has its plan.
- **Test hooks:** schemas `turnPlan`, `turnPlanUpdated`.
- **Sources:** `tests/relay-turn-plan.test.mjs`; CONV-PLAN-01; LEDGER-CONV-48, LEDGER-CONV-55, LEDGER-CONV-56, LEDGER-CONV-80, LEDGER-CONV-83, LEDGER-CONV-160.

### WIRE-LIMIT-01 A used-up allowance, and a model with no room

- **Milestone:** M2.
- **What is sent, and when:** Codex names why a request failed for good, and the server tells three cases apart.
  - An allowance of the plan is used up (`usageLimitExceeded`, or retries that ran out on HTTP 429). The server asks that app-server for the account's limits (`account/rateLimits/read`, 3 s at most) and then gives the turn's end, whose `error` has `usageLimit` and, where Codex says it, `limit: {windowMins, resetsAtMs, more}`: the window of the allowance that resets last, when, and who could add credits (`self`, `owner` or null).
  - The model has no room, or got too many requests in a short time (`serverOverloaded`, `rateLimitExceeded`). The turn does not end: it gets a retry that runs (WIRE-RETRY-01) with `retryAtMs`, after 15 s, 30 s, 60 s and 120 s in a row. Then Codex goes on in a turn of its own that no message starts, as with Continue (WIRE-CONTINUE-01). The turn that waited completes as that one starts, with `wentOn: true`, no error, and its retry `recovered`.
  - Anything else, a limit on money too, fails the turn as before.
  - From M4 a connection to OpenAI that broke in the middle of a turn, once Codex's own tries are over (`kind` `transport`, `src/codex-messages.mjs:87-95`), is waited for as a model with no room is, for 5, 15 and 45 seconds, and Codex goes on in a turn of its own. A turn whose final reply was whole by then completes with `brokenAfter` (S4-144, RECOVERY-HARNESS-01).
  - A harness that speaks the Agent Client Protocol says it with that protocol's own error, "Quota exceeded" (`-32003`), whose `resetsAt` gives `limit` its `resetsAtMs`; Antigravity's program says it in words, which the turn shows, with `usageLimit` and no `limit`. Nothing waits or goes on by itself there.
- **States:** a used-up allowance, known or not / waiting / gone on / given up.
- **Data:** `src/codex-limits.mjs`; `hold` and `letGo` in `src/codex-timeline.mjs`; `waitToGoOn` and `goOn` in `src/codex-threads.mjs`; the turn's notes (`wentOn`, `limit`, `cancelled`), since Codex stores each of these turns as failed.
- **Rules:**
  - A turn that got some work done since the last wait starts the count afresh. The try after the last wait fails as Codex said, and nothing more starts by itself.
  - `turn/interrupt` on a turn that waits ends it, cancelled, without asking Codex. One that comes as the turn goes on stops the turn it goes on in.
  - `turn/steer` into a turn that waits is answered as missed, and the message starts the next turn at once (COMPOSER-FOLLOW-01). A `thread/settings/update` that names a model lets the turn go on at once with that model.
  - The thread reads at work until it goes on, and its queue waits. A classic window gets Codex's own frames.
  - A wait lasts only as long as its app-server: when that goes, or Trebell stops, the turn has failed as Codex said.
- **Checks:**
  - a. Given a model with no room twice, then the turn waits twice and goes on, three turns with one message, the first two `wentOn` with a recovered retry each, live, in a later read and after a restart.
  - b. Given a model that never has room, then the turn fails with Codex's words after the last try.
  - c. Given a turn that waits, then Stop cancels it with no request to Codex, a steered message goes at once, and another model picked meanwhile takes over.
  - d. Given a used-up allowance, then the turn's error names its window and when it resets, live and in a later read, and has no `limit` where Codex cannot say.
  - e. Given an Antigravity turn that ends with "Quota exceeded" and a time, then its error has `usageLimit` and that time, live and after a reload, and a classic window reads the words and `usageLimit` alone.
- **Test hooks:** schema `usageLimit`; `tests/codex-threads-limits.test.mjs`, `tests/codex-limits.test.mjs`.
- **Sources:** OpenAI's page on the app-server (errors, rate limits); CONV-LIMIT-01; CONV-RETRY-01.

### WIRE-RETRY-01 A request a harness sends again

- **Milestone:** M2.
- **What is sent, and when:** when a harness says that it sends a request of its turn's again by itself, a window whose hello switched `segments` on gets `trebell/turn/retry` with `{threadId, turnId, retry}`, and again when that retry ends. The turn keeps them, and every read and frame that carries the turn carries them as `retries`, in the order they came: `{id, message, state, afterItemId, startedAtMs, updatedAtMs, retryAtMs}`, `state` one of `running`, `recovered`, `stopped`.
- **States:** none / running / recovered (the harness went on with the turn) / stopped (the turn ended first).
- **Data:** the harness's own notice (`runtime_error` with `willRetry`, `keepRetry` in `src/agent-relay.mjs`); its first work on the turn after it, which the retry watch hears too (`heardFrom`); the turn's end (`finishTurn`).
- **Rules:**
  - `message` is what the harness says, without secrets. `retryAtMs` is when it sends the request again, or null where it does not say. `connection` `true` says that the turn waits for the connection to its harness, which runs on, and that nothing is sent again (WIRE-OPENCODE-01).
  - A second notice of the same wait changes the retry that runs. One that comes after the turn went on is a retry of its own, after the item that had started last by then (`afterItemId`).
  - A turn keeps the latest 50. A window keeps, of each, the copy with the later `updatedAtMs`.
  - A classic window gets its `error` frame with `willRetry` as before, and no read or frame of it carries `retries`. Trebell Native's waits stay phases (WIRE-PHASE-01).
- **Example:**

  ```
  ← {"method":"trebell/turn/retry","params":{"threadId":"th-41","turnId":"tu-8","retry":{"id":"retry-1","message":"429 Too Many Requests. OpenCode sends the request again in 30 s, as retry 1.","state":"running","afterItemId":"user-tu-8","startedAtMs":1765350301000,"updatedAtMs":1765350301000,"retryAtMs":1765350331000}}}
  ```

- **Checks:**
  - a. Given a harness that retries twice before it answers and once more after a tool call, then the window gets one retry that changes and ends recovered, and a second one after that call; a window that opens the thread meanwhile reads the same.
  - b. Given a turn stopped while a retry runs, then the retry reads stopped in the turn's end and in every later read.
  - c. Given a classic window on the same turn, then its frames and reads are what they were.
- **Test hooks:** schemas `turnRetry`, `turnRetryUpdated`.
- **Sources:** `tests/relay-turn-retry.test.mjs`; CONV-RETRY-01; LEDGER-CONV-79, LEDGER-CONV-86.

### WIRE-USAGE-01 Usage after each model call

- **Milestone:** M1.
- **What is sent, and when:** with `phases` on, a Native turn sends its token usage after each model call, not only at its end, so the composer's context meter moves while the turn runs. The frame is today's `thread/tokenUsage/updated`. From M3 the frame has `cost` beside `tokenUsage`, and so has the answer that opens a thread: `{"turn":{"amount":0.42,"about":true},"thread":{"amount":3.1,"about":true,"noPrice":0}}` (S3-79, USAGE-COUNT-01). `tokenUsage.cost` stays what the harness named. Where the cost changes with no word on the tokens, as a turn's record stands, a price is saved, or records are cleared or go with age, `trebell/thread/cost` says it, with null once nothing of the thread is counted any more. From M4 (S4-120) the frame and that answer also have `quiet`, `{"tokens","sinceMs","dearAtMs","cost"}`, and `compactsAt`, `{"tokens","by"}`, both null where nothing is known (CONV-LONG-01). A classic window gets neither.
- **States:** during the turn / at its end.
- **Data:** the usage of each call (`native.model.completed`, `src/native-agent-loop.mjs:2297`); today Native reports usage only as its turn ends or fails (`src/native-agent-session.mjs:911`, `:923`); the frame's shape (`src/agent-relay.mjs:2146-2168`); S1-7b.
- **Rules:**
  - Classic windows get usage at the turn's end only, as today.
  - `total` is the turn's usage so far, and `last` the latest call's prompt, which the meter reads.
  - The answer that opens a thread (`thread/resume`, `trebell/thread/view`) carries its newest reading as the thread's `tokenUsage`: that of a turn still running, else the one its last turn left. A classic window's is the one the last ended turn left, as today.
  - A cost goes to windows with `phases` alone. It is worked out by the server, the same for a frame and for the answer that opens the thread, and a thread nothing was counted of has none.
  - `trebell/thread/cost` is sent for a thread whose cost a window was told, or whose turn just ended, and only when it is another than the one told last.
- **Example:**

  ```
  ← {"method":"thread/tokenUsage/updated","params":{"threadId":"th-41","turnId":"tu-8","tokenUsage":{"total":{"totalTokens":18240,"inputTokens":16100,"cachedInputTokens":12000,"cacheWriteInputTokens":0,"outputTokens":1840,"reasoningOutputTokens":300},"last":{"totalTokens":9800,"inputTokens":9200,"cachedInputTokens":8000,"cacheWriteInputTokens":0,"outputTokens":600,"reasoningOutputTokens":0},"modelContextWindow":400000,"cost":null},"cost":{"turn":{"amount":0.42,"about":true},"thread":{"amount":3.1,"about":true,"noPrice":0}}}}
  ← {"method":"trebell/thread/cost","params":{"threadId":"th-41","cost":{"turn":{"amount":0.42,"about":true},"thread":{"amount":3.1,"about":true,"noPrice":2}}}}
  ← {"method":"trebell/thread/cost","params":{"threadId":"th-41","cost":null}}
  ```

- **Checks:**
  - a. Given a scripted Native turn of three model calls, then a timeline window gets three usage frames during the turn, their totals growing.
  - b. Given a classic window, then it gets usage once, at the turn's end.
  - c. Given a Claude Code turn still running after its second request, when a timeline window opens the thread, then the thread's `tokenUsage` is that request's, while a classic window reads none until the turn has ended.
  - d. Given a thread at $3.10 and a price of the person's own saved for its model, then a window with `phases` gets one `trebell/thread/cost` with what its turns come to now, and none when the same price is saved again.
- **Test hooks:** schemas `tokenUsageUpdated`, `tokenUsage`, `threadCost` and `threadCostChanged`.
- **Sources:** `src/native-agent-loop.mjs:2297`; `src/native-agent-session.mjs:911`, `:923`; `src/agent-relay.mjs:2146-2168`.

### WIRE-ACP-01 A turn of Cursor, Grok Build or Antigravity

- **Milestone:** M2.
- **What is sent, and when:** the three speak the Agent Client Protocol with the server, which gives the windows their turns in this chapter's shapes. What they can do differs, and the server goes by what the program that runs says of itself, so an older one keeps working.
- **States:** a turn that runs / one its harness ended / one it left open, ended by Trebell.
- **Data:** `src/acp-agent-session.mjs`; `src/acp-usage.mjs`; `src/thread-history-handoff.mjs`. Google's own Antigravity program (`agy acp`) names itself "Antigravity ACP Server"; the server before it does not.
- **Rules:**
  - **A message into the turn** (COMPOSER-FOLLOW-01) goes to Grok Build with its own call (`_x.ai/interject`), as text, its files named by their lines, and to Google's Antigravity program as a prompt sent while the first one runs. The turn then ends once the last of them is answered. Neither says when its model read the message, so it has no `waits`. Cursor takes none, and nor does the Antigravity server before Google's program: there the message is queued, whatever the window asked for. A classic window, which sends a steer itself, hears from the app's capabilities that the installed Antigravity takes none, and queues it.
  - **Tokens.** The server offers to hear of each model call (the protocol's `token_usage`). A turn's tokens are those of its calls together, else what came with its answer (Grok Build's `_meta.usage`), and count on the Usage page. `usage_update` says how full the context is, which is no count of the turn's tokens and never stands in for one the harness gave.
  - **The end.** An Antigravity turn whose reply was written and that then says nothing for 5 minutes, with no tool open and nobody asked, is finished. Without a reply it has failed after 15 minutes, as before. Google's own program, whose helpers can work in silence, gets the 15 minutes in both cases. The time the computer slept counts for none of it. The next message starts Antigravity again.
  - **A connection that broke** under an Antigravity turn fails that turn with Antigravity's words. The next message starts Antigravity again and goes on in the same conversation, since its process can fail each message after such a break.
  - **A conversation that grew too big** to be sent (an attachment, a long thread) goes on in a fresh session that is handed what the thread says, with the same message, once.
  - **Going back** in a conversation, and compacting one where the harness has no command for it (Cursor), both go on in a fresh session: the thread is cut, or kept whole, and its next message starts that session with what it holds, also one sent while the session before it is still ending. The turn that carries it says so.
- **Checks:**
  - a. Given a running Grok Build turn, then a message with a picture goes in as text that names the picture's file, and one that is a command comes back; given a running turn of Google's Antigravity program, then the turn ends once both messages are answered.
  - b. Given the Antigravity server before that program, then a message sent into its turn is in the queue and goes next, and a classic window is told that it takes none.
  - c. Given counts of two model calls, or one with the answer, then the turn's record on the Usage page holds their sum, and the context meter reads the harness's own reading.
  - d. Given a reply after which nothing comes, then the turn is finished after a third of the limit, and a computer that slept eight hours in between ends nothing.
  - e. Given a prompt Antigravity refuses as too big, then the message is answered from a fresh session that was handed the thread, and one that is too big by itself fails with Antigravity's words.
  - f. Given an Antigravity turn whose connection was reset, then it fails saying so, and the next message is answered from a new process that has taken the same conversation up.
- **Test hooks:** `tests/harness-steering.test.mjs`, `tests/acp-usage.test.mjs`, `tests/acp-turn-lifecycle.test.mjs`, `tests/harness-fresh-session.test.mjs`.
- **Sources:** the protocol's pages (agentclientprotocol.com: prompt turn, token usage, quotas and limits); Google's page on its program's ACP server (antigravity.google/docs/ide/extensions/acp); Grok Build's own guide, which it installs (15-agent-mode, 14-headless-mode); LEDGER-CONV-169, LEDGER-CONV-170, LEDGER-SET-8.

### WIRE-ACP-02 What goes to Antigravity

- **Milestone:** M2.
- **What is sent, and when:** what a message to Antigravity carries, and the settings its turn runs with.
- **States:** none.
- **Data:** `antigravityPromptParts` in `src/acp-agent-session.mjs`; `src/text-encodings.mjs`; `antigravityModelLevels` in `src/acp-model-catalog.mjs`.
- **Rules:**
  - A text file goes as its text, saved as UTF-8 or as UTF-16 with or without its mark, also when Antigravity opens it itself through Trebell. A file that is no text goes as a link.
  - A video in a format Google's models take (MP4, MOV, MPEG, AVI, FLV, WebM, WMV, 3GP) goes to Google's own program as itself beside its link, up to 20 MiB, with at most 30 MiB of pictures, sound and video in one message. Any other goes as the link alone.
  - Google's own program offers a Thinking level beside the model. The model list names each model's own levels, read once by putting a session that asks nothing on each model, and the one it starts with. A level the model does not have is not sent, and with none picked the model has its own again.
  - Each access level runs in the mode the program has for it. In its Auto mode the program decides what is routine, and what it still asks goes to the person.
- **Checks:**
  - a. Given a UTF-16 file, then Antigravity gets its text; given binary data, then the link.
  - b. Given videos of 18, 13 and 12 MiB, then the first and the third go as themselves and the second as its link.
  - c. Given three models with levels of their own, then each lists its own, and a turn runs at the one picked for its model.
- **Test hooks:** `tests/text-encodings.test.mjs`, `tests/antigravity-video.test.mjs`, `tests/antigravity-levels.test.mjs`.
- **Sources:** Google's page on its program's ACP server; ai.google.dev/gemini-api/docs/video-understanding; LEDGER-COMP-123, LEDGER-REQ-51, LEDGER-HARN-68.

## The submit

### WIRE-USAGE-02 `trebell/usage/changed`

- **Milestone:** M3.
- **What is sent, and when:** with `usage` on, one of these each time it changes, whoever changed it: an account, when a reading of it began, ended or failed (`account`, whole), or when it has no card any more (`gone`, its id); the harnesses that have no card (`without`, the whole list); what came to the budget (`budget`); and `{"records":true}` when turns were recorded, records were cleared or deleted, chats outside were counted, or a price or what a model counts as changed, at most once in 2 s.
- **States:** none of its own.
- **Data:** `account` and `without` as `GET /api/usage/limits` gives them (S3-70); `budget` as it stands there, with `at`, 80 or 100, in the one frame that first passes it in a month (S3-78).
- **Rules:**
  - The window keeps, for each account, the one with the later `readAtMs`, and of two with the same the one that came last: an answer to a read that was sent before never undoes a newer one.
  - After `{"records":true}` a window reads the sums and the latest turns again while Usage is open, and nothing else. After a reconnect it reads what it shows once.
  - No key, no sign-in and no text of a thread is in any of it.
  - A window that did not take `usage` gets none of this.
- **Example:**

  ```
  ← {"method":"trebell/usage/changed","params":{"records":true}}
  ```

  The others are a list for now: with their schemas, S3-70, they move into the block, which the wire test checks.
  - `← {"method":"trebell/usage/changed","params":{"account":{"id":"codex-work","harness":"codex","profiles":["codex-work"],"account":{"by":"sign-in","label":"ChatGPT Plus","address":"sam@example.com","organization":null},"maker":"OpenAI","page":"https://chatgpt.com/codex/settings/usage","state":"read","from":"harness","readAtMs":1766550000000,"reading":false,"failure":null,"limits":[{"id":"codex:primary","windowMins":300,"month":false,"money":false,"name":null,"model":null,"usedPercent":65,"amount":null,"startsAtMs":1766543700000,"resetsAtMs":1766561700000,"then":null}],"gateway":null,"stop":null,"credits":{"kind":"none"},"resets":null}}}`
  - `← {"method":"trebell/usage/changed","params":{"gone":"claude-work"}}`
  - `← {"method":"trebell/usage/changed","params":{"budget":{"amount":50,"currency":"USD","used":40.1,"about":true,"noPrice":0,"startsAtMs":1764527400000,"resetsAtMs":1767205800000,"at":80}}}`

- **Checks:**
  - a. Given two windows with `usage`, when Refresh is pressed in one, then both get each account twice, with `reading` true and then with its new numbers.
  - b. Given five turns that end within a second, then a window gets at most two `{"records":true}`.
  - c. Given an account pushed while a read sent before it is on its way, when that read lands with an older `readAtMs`, then the pushed one stays shown.
  - d. Given a classic window, then it gets no frame of this method.
- **Test hooks:** schema `usageChanged`, so far of `records`; the others to come with S3-70.
- **Sources:** USAGE-LEFT-01; USAGE-WINDOW-01; USAGE-BUDGET-01; WIRE-HELLO-01; `src/window-hello.mjs:17-42`.

### WIRE-JOB-01 `trebell/job/changed`

- **Milestone:** M3.
- **What is sent, and when:** with `jobs` on, each change of a slow action the server runs (a job, SETTINGS-JOB-01), whichever window or none started it: when it starts, at most once a second while it goes on, when it waits for the person, and always when it ends. The job goes whole each time, from M4 with `said`, the last line its program wrote (GIT-RUN-01). The jobs that ran before the window came are read with `GET /api/jobs`, once after the hello and once after each reconnect.
- **States:** waiting / running / needs-you / done / failed / cancelled.
- **Data:** the fields of a job (SETTINGS-JOB-01, S3-12); the notification goes to every window that took the feature, whatever thread it shows.
- **Rules:**
  - A job's id is never used again while the server runs. A window keeps the newest of what it read and what it was sent, by the state and `endedAtMs`: an end is never followed by a change of the same job.
  - `percent` never goes back within one job.
  - A code the person gave and a key are in no frame. The page of a sign-in is in `needs.open` while the job waits for the person and in no later frame, and no log holds it.
  - A window that did not take `jobs` gets none of this, and starts and reads actions as before: a route called without `"job":true` answers as it does today.
- **Example:**

  ```
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-81","kind":"storage.shrink","target":null,"state":"running","step":"Giving back empty space","percent":42,"startedAtMs":1766550000000,"endedAtMs":null,"canCancel":true,"needs":null,"result":null,"error":null}}}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-81","kind":"storage.shrink","target":null,"state":"done","step":null,"percent":100,"startedAtMs":1766550000000,"endedAtMs":1766550042000,"canCancel":false,"needs":null,"result":{"bytes":712376320},"error":null}}}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-83","kind":"harness.update","target":{"harness":"claude","profile":"claude-default"},"state":"waiting","step":"Waiting for Codex","percent":null,"startedAtMs":1766550050000,"endedAtMs":null,"canCancel":true,"batch":{"id":"4e1c","number":2,"all":2},"needs":null,"result":null,"error":null}}}
  ```

- **Checks:**
  - a. Given two windows with `jobs`, when one starts a job, then both get its start, its changes at most once a second, and its end.
  - b. Given a job that ends while a window's socket is down, when it is back, then `GET /api/jobs` gives the end, and the window says it once.
  - c. Given a classic window, then it gets no frame of this method.
  - d. Given a pasted code, then no frame, no answer and no log holds it.
- **Test hooks:** schemas `job`, `jobChangedParams`, `jobsResult`; `tests/jobs.test.mjs`, `tests/jobs-server.test.mjs`.
- **Sources:** SETTINGS-JOB-01; WIRE-HELLO-01; `src/window-hello.mjs:17-42`.

### WIRE-HARNESS-01 `trebell/harness/changed` and `trebell/codex/said`

- **Milestone:** M3.
- **What is sent, and when:** with `harnesses` on, `trebell/harness/changed` with a `status` each time a check of a harness or profile of this computer ends, and each time what the server knows of one changes: its slow action, its account, its newest version, its key. With `{"list":true}` when the list itself changed: a harness or profile added, changed or removed, or one switched off or on, whoever did it. And `trebell/codex/said` with what Codex says by itself of its own features, each with the profile it comes from.
- **States:** none of its own.
- **Data:** a status as `GET /api/agent-runtimes?as=known` gives it (S3-20, S3-30; `work` and `copy`: HARNESS-INSTALL-01), with `usedUp` beside it (S3-62, PROVIDER-FALLBACK-01); of Codex's own messages the ones HARNESS-CODEX-01 and HARNESS-SANDBOX-01 name, as Codex sends them (S3-34).
- **Rules:**
  - The window keeps, for each profile, the status with the later `checkedAtMs`: an answer to a read that was sent before never undoes a newer one.
  - After `{"list":true}` the window reads the list again when it shows it, and at the latest when it needs it next. After a reconnect it reads it once.
  - Trebell Native's status is told as another provider is picked for it, as that one's key comes or goes, and as the provider refuses the key or takes it again. A window whose own setup reads otherwise reads the app's start again. One that asked for the change goes by the answer alone, whichever of the two comes first.
  - Nothing of a sign-in's page, code or key is in either.
  - A window that did not take `harnesses` gets neither.
- **Example:**

  ```
  ← {"method":"trebell/harness/changed","params":{"status":{"id":"claude-default","kind":"claude","state":"signed-out","why":null,"note":null,"checking":false,"checkedAtMs":1766550004000,"available":false}}}
  ← {"method":"trebell/harness/changed","params":{"status":{"id":"codex-default","kind":"codex","state":"installing","work":"update","why":null,"note":null,"checking":false,"checkedAtMs":1766550004000,"available":true,"version":"0.181.0"}}}
  ← {"method":"trebell/harness/changed","params":{"list":true}}
  ```

  And with S3-34 (a line for now: with its schema it moves into the block):
  - `← {"method":"trebell/codex/said","params":{"profile":"codex-default","method":"configWarning","params":{"summary":"Unknown key in config.toml","path":"~/.codex/config.toml"}}}`

- **Checks:**
  - a. Given two windows with `harnesses`, when one asks for a refresh, then both get each harness's status as its check ends.
  - b. Given a status pushed while a read sent before it is on its way, when that read lands with an older `checkedAtMs`, then the pushed one stays shown.
  - c. Given a profile added in a classic window, then a window with `harnesses` gets `{"list":true}`.
  - d. Given a classic window, then it gets no frame of either method.
- **Test hooks:** schema `harnessChanged`; to come with S3-34, `codexSaid`.
- **Sources:** HARNESS-LIST-01; HARNESS-STATE-01; HARNESS-CODEX-01; WIRE-HELLO-01; `src/window-hello.mjs:17-42`; `src/gui-server.mjs:1945-1973`.

### WIRE-CONNECT-01 `trebell/connection/changed`

- **Milestone:** M3.
- **What is sent, and when:** with `connections` on, one of five things each time it changes, whoever changed it: a server of the list, when its state, its tools or its set-up changed (`server`); the list itself, when one was added, removed or brought in, or a switch was turned (`list`); what a harness's own servers and skills are known to be, when a read of them ended (`own`); a code host, when a question to it ended or its accounts changed (`host`); and the servers a thread goes without, when a turn of it began or ended without one or with one again (`threadId` with `without`).
- **States:** none of its own.
- **Data:** a server as `GET /api/connections` gives it (S3-40, S3-42); `own` as `GET /api/connections/own` gives one harness (S3-46); a host as `GET /api/source-control/hosts` gives one (S3-50); `without`, a list of `{server, id, why, facts, own, told}` (S3-41, S3-45), whole each time.
- **Rules:**
  - The window keeps, for each server, the one with the later `checkedAtMs`, and for each harness and host the one with the later `readAtMs`: an answer to a read that was sent before never undoes a newer one.
  - After `{"list":true}` the window reads the list again when it shows it, and at the latest when it needs it next. After a reconnect it reads what it shows once.
  - No secret, sign-in, code, token or local address is in any of it.
  - `without` goes to every window with the feature, whatever thread it shows.
  - A window that did not take `connections` gets none of this.
- **Example:**

  ```
  ← {"method":"trebell/connection/changed","params":{"server":{"id":"mcp-77a1","name":"docs","kind":"web","url":"https://mcp.example.com/mcp","headers":[{"name":"Authorization","value":"Bearer ${KEY}"}],"on":true,"for":{"cursor":false},"rest":true,"variables":[{"name":"KEY","from":"secret","saved":true}],"state":"works","why":null,"facts":{},"said":null,"tools":12,"checkedAtMs":1766550004000,"own":[]}}}
  ← {"method":"trebell/connection/changed","params":{"server":{"id":"mcp-3f0c","name":"files","kind":"program","command":"npx","args":["-y","@example/files-mcp"],"folder":null,"on":true,"for":{},"rest":true,"variables":[{"name":"FILES_ROOT","from":"computer","set":false}],"state":"no-key","why":"not-set","facts":{"names":["FILES_ROOT"]},"said":null,"tools":null,"checkedAtMs":null,"own":[]}}}
  ← {"method":"trebell/connection/changed","params":{"list":true}}
  ← {"method":"trebell/connection/changed","params":{"threadId":"th-41","without":[{"server":"docs","id":"mcp-77a1","why":"signed-out","facts":{},"own":null,"told":false}]}}
  ```

  To come, a code host (S3-50):

  - `{"host":{"id":"gitlab","state":"works","accounts":[{"id":"own","login":"ada","host":"gitlab.com","from":"program"}],"readAtMs":1766550004000}}`

- **Checks:**
  - a. Given two windows with `connections`, when one adds a server, then both get `{"list":true}` and then the server's state as its first answer comes.
  - b. Given a state pushed while a read sent before it is on its way, when that read lands with an older `checkedAtMs`, then the pushed one stays shown.
  - c. Given a thread whose turn starts without docs, then each window gets its `without` with `told` false, and with the next message sent without docs the same entry with `told` true.
  - d. Given a server entry changed in a classic window, then a window with `connections` gets `{"list":true}`; the classic window gets no frame of this method.
- **Test hooks:** schemas `connectionChanged`, `connectionServer`, `threadWithout` (`src/ui-protocol/connections.mjs`); `tests/connections-server.test.mjs`, `tests/connections-reach.test.mjs`.
- **Sources:** CONNECT-SERVERS-01; CONNECT-SIGNIN-01; CONNECT-OWN-01; CONNECT-HOSTS-01; WIRE-HELLO-01; `src/window-hello.mjs:17-42`.

### WIRE-FOLDER-01 `trebell/folder/watch` and `trebell/folder/changed`

- **Milestone:** M4.
- **What is sent, and when:** with `folders` on, the window sends `trebell/folder/watch` with every folder it shows and what it needs to know of each, again whenever that changes. The list replaces the one before it; an empty one ends all of them, and so do a closed socket and a new hello. The answer says for each how it is watched and how its Git stands. After that `trebell/folder/changed` comes each time something in one of them changed, whoever changed it.
- **States:** of a folder: watched by the system (`system`) / looked at from time to time (`look`) / not watched, with why (`none`).
- **Data:** the fields are FILES-LIVE-01's (S4-2). `git` is `{"branch","commit","notCommitted","doing"}`, for a project with several repositories `{"several":[{"in","branch","commit","notCommitted","doing"}]}` with one entry for each that counts (PROJECT-REPOS-01, S4-101), or null when nothing in the repository's own data changed or the folder has no Git repository. After news from the host, a push, a new branch or a stash it is there too, though its fields may read as before.
- **Rules:**
  - What changes within 150 ms is one frame, and at most four a second go for one folder.
  - `seq` grows by one with each frame of a folder. A window that misses one, and one that comes back after a reconnect, sends its list again and reads what it shows once.
  - At most 200 files are named in a frame; more than that is `all`: true.
  - At most 20 folders in one list. A folder that is not a thread's or a project's is refused with -32602.
  - No frame holds what stands in a file. Paths are from the folder's own.
  - A window that did not take `folders` gets none of this.
- **Example** (a list for now: with its schemas, S4-2, it moves into a block, which the wire test then checks):
  - `→ {"id":33,"method":"trebell/folder/watch","params":{"folders":[{"path":"H:/work/parser","environmentId":null,"what":["files","changes","git"],"files":["src/parser.js"],"folders":["src"]}]}}`
  - `← {"id":33,"result":{"folders":[{"path":"H:/work/parser","environmentId":null,"by":"system","why":null,"seq":118,"git":{"branch":"fix-offsets","commit":"9f2c41d0","notCommitted":7,"doing":null}}]}}`
  - `← {"method":"trebell/folder/changed","params":{"path":"H:/work/parser","environmentId":null,"seq":119,"atMs":1766550000000,"files":[{"path":"src/parser.js","is":"changed","version":"41aa","by":{"threadId":"th-41","turnId":"tu-8"}}],"all":false,"changes":true,"git":null}}`

- **Checks:**
  - a. Given two windows on one folder, when a file in it is written, then both get one frame naming it, and the server has one watch.
  - b. Given a window that sends an empty list, then no frame comes for a change after its answer, and with no window left the watch has ended.
  - c. Given 1,000 files written within a second, then at most 5 frames come, the last with `all` true.
  - d. Given a commit made in a terminal of the system, then a frame comes with `git` and the new commit.
  - e. Given a classic window, then it gets no frame of this method.
- **Test hooks:** schemas to come with S4-2: `folderWatchParams`, `folderWatchResult`, `folderChangedParams`.
- **Sources:** FILES-LIVE-01; WIRE-HELLO-01; `src/window-hello.mjs:17-42`; LEDGER-PANEL-1, LEDGER-PANEL-142.

### WIRE-PULL-01 `trebell/pull/watch` and `trebell/pull/changed`

- **Milestone:** M4.
- **What is sent, and when:** a window that took `pulls` names the pull requests and issues it has open in front of the person, not the rows of a list, with the request `trebell/pull/watch`, `{keys}`; each request takes the place of the one before it, and an empty list, a closed socket and a new hello end them. The answer repeats the keys the server knows. It also has `asked`, how many of the pull requests the server keeps wait for the person's review, and so does `trebell/pull/changed` when that number changed; a window sends the request once at its start with no keys for it (SIDEBAR-FOOTER-01, S4-36). No host is asked for the number. While a window that shows one is in front, the server asks the host at the pace of SETTINGS-BACKGROUND-01 and tells every window that took the feature what is new, with `trebell/pull/changed`: for one pull request or issue `key`, the `parts` to read again and its record (`pull` or `issue`); for the list of a repository `list`.
- **States:** none of its own.
- **Data:** the records of GIT-NEXT-01 and GIT-ISSUES-01 (S4-36, S4-37, S4-44); the parts of `GET /api/source-control/pr-detail` (GIT-PULL-01).
- **Rules:**
  - `parts` holds `head`, `story`, `files`, `commits` or `checks`. A window reads again only what it shows.
  - What a window's own action changed comes the same way, to every window, also to the one that asked.
  - A pull request linked to a thread is told of though no window watches it, as the sweep finds it.
  - No frame holds a comment's text or a log: they are read through the routes.
- **Example** (a list for now: with its schemas, S4-37, it moves into a block, which the wire test then checks):
  - `→ {"id":63,"method":"trebell/pull/watch","params":{"keys":["github.com|acme/parser|42"]}}`
  - `← {"id":63,"result":{"keys":["github.com|acme/parser|42"]}}`
  - `← {"method":"trebell/pull/changed","params":{"list":{"repository":"github.com|acme/parser","readAtMs":1766550000000}}}`

- **Checks:**
  - a. Given two windows with `pulls` and a check that ends at the host, then both get one `trebell/pull/changed` with `checks` among its parts, and only the one that shows it reads them.
  - b. Given a window that takes the watch back, then the host is no longer asked for that pull request at the pace of a shown one.
  - c. Given a classic window, then it gets no frame of this method.
- **Test hooks:** schemas to come with S4-37: `pullWatchParams`, `pullWatchResult`, `pullChangedParams`.
- **Sources:** GIT-PULL-01; WIRE-HELLO-01; `src/branch-pull-request-sweep.mjs`.

### WIRE-WORK-01 `trebell/work/watch` and `trebell/work/changed`

- **Milestone:** M4.
- **What is sent, and when:** a window that took `work` names the threads whose work it shows, at most 4, the comparisons and the workflows it has open, with `trebell/work/watch`, `{threadIds, comparisonIds, flows}`; each request takes the place of the one before it, and an empty one, a closed socket and a new hello end them. The answer has the whole work of each. After that `trebell/work/changed` comes with the parts of one thread that changed, each whole.
- **States:** none of its own.
- **Data:** the parts are AGENTS-TAB-01's (S4-60): `goal`, `notes`, `checks`, `helpers`, `sides`, `background`, `timetable`, `comparison`, and `failed`; `agents` for a workflow that is open (AGENTS-FLOW-01). A frame about a comparison alone has `comparisonId` in place of `threadId` (AGENTS-MODELS-01).
- **Rules:**
  - A state that changes goes at once; what only moves goes at most once in two seconds for a thread.
  - `seq` grows by one with each frame of a thread. A window that misses one watches again.
  - No frame holds a helper's steps or a command's output: they are read through their own ways.
  - A window that did not take `work` gets none of this.
- **Example** (a list for now: with its schemas, S4-60, it moves into a block, which the wire test then checks):
  - `→ {"id":51,"method":"trebell/work/watch","params":{"threadIds":["th-41"]}}`
  - `← {"method":"trebell/work/changed","params":{"threadId":"th-41","seq":13,"background":[{"id":"bg-7","kind":"command","name":"npm test","state":"runs"}]}}`

- **Checks:**
  - a. Given two windows on one thread, when a helper ends, then both get one frame with `helpers`, and a window on another thread gets none.
  - b. Given a command that prints 500 lines a second, then at most one frame goes in two seconds.
  - c. Given a classic window, then it gets no frame of this method.
- **Test hooks:** schemas to come with S4-60: `workWatchParams`, `workWatchResult`, `workChangedParams`.
- **Sources:** AGENTS-TAB-01; WIRE-HELLO-01.

### WIRE-GOAL-01 `trebell/goal/change`

- **Milestone:** M4.
- **What is sent, and when:** everything the person does with a thread's goal and its notes but for setting one with a message: `{threadId, do, version, …}`, `do` one of `set`, `edit`, `pause`, `resume`, `done`, `clear`, `notes`, `clearNotes`. The answer comes once it is done, for `pause`, `clear` and `resume` once the turn that had to end has ended, with the goal or the notes as they then are.
- **States:** done / refused.
- **Data:** S4-61, S4-62 (GOAL-SET-01, GOAL-FOLLOW-01, GOAL-EDIT-01).
- **Rules:**
  - It comes with the feature `work`, and is for every harness, Codex's threads too, which take none of `thread/goal/*` on this socket today.
  - The error's `data.reason` is one of GOAL-SET-01's, `used-up`, `changed` or `cannot`, with the numbers its words name.
  - The window waits 90 seconds for the answer, since a compaction may have to end first.
  - Every window that watches the thread is told by `trebell/work/changed`. A classic window goes on with `thread/goal/*` and `thread/continuity/*`.
- **Example** (a list for now, as above, S4-61):
  - `→ {"id":54,"method":"trebell/goal/change","params":{"threadId":"th-41","do":"pause"}}`
  - `← {"id":54,"result":{"goal":{"state":"paused","why":"person","version":8}}}`

- **Checks:**
  - a. Given a Codex thread, when the window pauses its goal, then Codex gets the pause, and a classic window on the thread shows it.
  - b. Given two changes of one goal sent at once, then the second is refused with `changed` or made after the first, never lost.
- **Test hooks:** schemas to come with S4-61: `goalChangeParams`, `goalChangeResult`.
- **Sources:** `src/agent-relay.mjs:3572-3594`; GOAL-SET-01.

### WIRE-CHECKS-01 `trebell/checks/do` and `trebell/helper/start`

- **Milestone:** M4.
- **What is sent, and when:** `trebell/checks/do`, `{threadId, id, do, step, passed}`, when the person presses at a turn's checks; `trebell/helper/start` with a helper's task and how it works, when they give work to one. The first answers once the turn is there; the second at once, with the helper's record, whose worktree and thread are made after it.
- **States:** done / refused.
- **Data:** S4-65 (GOAL-CHECKS-01), S4-67 (AGENTS-GIVE-01).
- **Rules:**
  - Both come with the feature `work`.
  - `do` is `check`, `mend`, `tick`, `untick` or `look`. The error's `data.reason` is `turn-running`, `nothing`, `older`, `goal-budget` or `refused`.
  - A helper's start is taken once for each `clientId`; the same one sent again is answered with the helper it made. How far it is comes with `trebell/work/changed`.
- **Example** (a list for now, as above, S4-65, S4-67):
  - `→ {"id":64,"method":"trebell/checks/do","params":{"threadId":"th-41","id":"vr-31","do":"mend"}}`
  - `← {"id":64,"result":{"turnId":"tu-9"}}`

- **Checks:**
  - a. Given a turn that runs, then `mend` is refused with `turn-running`.
  - b. Given one helper's start sent twice, then one thread is made.
- **Test hooks:** schemas to come with S4-65 and S4-67: `checksDoParams`, `helperStartParams`.
- **Sources:** `src/agent-relay.mjs:3594-3713`; GOAL-CHECKS-01; AGENTS-GIVE-01.

### WIRE-TIMETABLE-01 `trebell/timetable/changed`

- **Milestone:** M4.
- **What is sent, and when:** to every window that took `timetable`, when a task is made, changed, paused or deleted and when a run begins or ends: `{seq, tasks, removed}`, each task without its text and its earlier runs; `last` is the run the frame tells of, whole.
- **States:** none of its own.
- **Data:** S4-75 (SCHEDULE-TASK-01).
- **Rules:**
  - A window that misses a `seq` reads `GET /api/timetable` again.
- **Example** (a list for now, as above, S4-75):
  - `← {"method":"trebell/timetable/changed","params":{"seq":9,"tasks":[{"id":"tt-2","state":"on","next":[1798444800000]}],"removed":["tt-1"]}}`

- **Checks:**
  - a. Given two windows, when one pauses a task, then both get one frame.
- **Test hooks:** schema to come with S4-75: `timetableChangedParams`.
- **Sources:** SCHEDULE-TASK-01.

### WIRE-TERMINAL-01 The socket of one terminal

- **Milestone:** M4.
- **What is sent, and when:** each terminal a window has in view has a socket of its own, `/api/terminal/ws?v=2&session=<id>&cols=<n>&rows=<n>`, opened as it comes into view and closed as it leaves it. The server's first message says what the terminal shows (`state`), or with `since`, the last `at` the window had, the output from there on. Then each piece of output comes as the program writes it, a size another place gave it, and its end. The window sends what the person types and pastes, the size of its place, and how far it has drawn.

  | From the server | Fields | When |
  |---|---|---|
  | `state` | `cols`, `rows`, `at`, `gone`, `screen` | first; again when a program starts anew in the same terminal, when a window that was hidden shows, and when the output after `since` is not held any more |
  | `output` | `at`, `data` | as it is written; `at` is the count behind this piece |
  | `size` | `cols`, `rows` | the terminal has another size now |
  | `end` | `exit`, null when it is not known | its program ended; the socket stays open |
  | `gone` | `why`, `closed` or `lost` | it was closed, or the worker broke; the server closes the socket after it |

  | From the window | Fields | When |
  |---|---|---|
  | `input` | `data` | typed, as the program gets it |
  | `paste` | `data` | pasted text, or the path of what was pulled here: at most 1 MB in one message, more of it in several. The server gives it to the program as that takes it: marked as pasted, as a whole by PowerShell's own way, or line by line (TERMINAL-PUT-01) |
  | `size` | `cols`, `rows` | its place has another size, and the person last pressed or typed there |
  | `seen` | `at` | after each 64 KB it has drawn, and when nothing is left to draw |

- **States:** opening / live / held back / its program ended / closed.
- **Data:** S4-81 (TERMINAL-SCREEN-01, TERMINAL-KEEP-01); today's socket, which goes on without `v=2` (`src/terminal-manager.mjs:199-221`).
- **Rules:**
  - `at` counts the characters of output from the terminal's first one on, as JavaScript counts a text, and goes on when another program starts in it. The last 1 MB of output is held for a window that comes back.
  - `screen` is what draws the screen and the lines kept behind it into an empty emulator: colours, the cursor's place, the second screen, the modes a program set.
  - At most 1 MB that is not `seen` is on its way to a window. The window whose size the terminal has is waited for: the program is held back until it has drawn down to 256 KB. Another window that falls behind gets no more output, and a new `state` once it has drawn what it has.
  - Input goes to the program in its order, once. What was sent on a socket that dropped is not sent again.
  - The answers a program asks a terminal for come from the server's side alone, never from a window.
  - The socket goes through the request guard as every other (WIRE-SOCKET-01). A terminal that is not there is refused with 404 before the socket opens, as today.
  - One that ended or is at rest answers with a `state` made of the text that is kept, and sends nothing more until a program starts in it again.
  - `v=2` is all of its agreement: it has no hello. The classic's `snapshot`, `output` and `exit` messages and `watch=1` stay as they are for sockets without it.
- **Example** (a list for now: with its schemas, S4-81, it moves into a block, which the wire test then checks):
  - `← {"type":"state","cols":132,"rows":14,"at":48211,"gone":12040,"screen":"\u001b[0mPS H:\\work\\parser> "}`
  - `→ {"type":"input","data":"npm test\r"}`
  - `← {"type":"output","at":48320,"data":"npm test\r\n"}`
  - `→ {"type":"seen","at":48320}`
  - `← {"type":"end","exit":1}`

- **Checks:**
  - a. Given a socket cut after `at` 48320 and opened again with `since=48320`, then the first message is an `output` that begins there, and no character comes twice or is missing; given 5 MB written meanwhile, then a `state` comes.
  - b. Given a program that writes 100 MB and a window that sends no `seen`, then at most 1 MB comes, the program stands still, and it goes on with the next `seen`.
  - c. Given two windows, one of which draws slowly and is not the one typed in, then the program goes on at the pace of the other, and the slow one ends on the same screen.
  - d. Given a program that asks for the cursor's place with two windows open, then it gets one answer.
  - e. Given a classic window on the same terminal, then its messages are those of today.
- **Test hooks:** schemas to come with S4-81: `terminalState`, `terminalOutput`, `terminalInput`.
- **Sources:** `src/terminal-manager.mjs:89-101`, `:199-221`; TERMINAL-SCREEN-01; WIRE-RESYNC-01.

### WIRE-TERMINAL-02 `trebell/terminals/list` and `trebell/terminals/changed`

- **Milestone:** M4.
- **What is sent, and when:** a window that took `terminals` asks once with `trebell/terminals/list` and gets every terminal there is, of all threads, those at rest among them, and how many closed ones of each can come back. After that `trebell/terminals/changed` comes with the records that changed, each whole, and the IDs of those that went.
- **States:** none of its own.
- **Data:** the record is TERMINAL-DRAWER-01's (S4-80); what the person does with a terminal goes through `POST /api/terminals`, an action through `/api/project-script/*` (TERMINAL-ACTIONS-01).
- **Rules:**
  - `state`, `busy`, `exit` and `rangAtMs` go at once; `lines`, `title`, `folder`, `typed` and `takesLines` at most once a second for a terminal, and only when they changed.
  - `seq` grows by one with each frame. A window that misses one asks for the list again.
  - Every window that took the feature gets every frame, also the one whose press it was. No frame holds what a terminal printed.
  - A command line in `busy` and a title have their secrets taken out.
  - A window that did not take `terminals` gets none of this.
- **Example** (a list for now, as above, S4-80):
  - `→ {"id":71,"method":"trebell/terminals/list","params":{}}`
  - `← {"id":71,"result":{"seq":40,"terminals":[{"id":"tm-3","number":2,"name":null,"kind":"shell","of":{"threadId":"th-41","root":"H:/work/parser","environmentId":null},"state":"runs","busy":null}],"closed":{"th-41":2}}}`
  - `← {"method":"trebell/terminals/changed","params":{"seq":41,"terminals":[],"removed":["tm-3"],"closed":{"th-41":3}}}`

- **Checks:**
  - a. Given two windows, when one opens a terminal, then both get one frame with its record, and the first one's answer names the same ID.
  - b. Given a server in a terminal that prints a line each second and nobody looking, then at most one frame a second goes, and none holds a line.
  - c. Given the worker ended by hand, then one frame has every terminal that ran as `lost`.
- **Test hooks:** schemas to come with S4-80: `terminalRecord`, `terminalsListResult`, `terminalsChangedParams`, `terminalAct`.
- **Sources:** TERMINAL-DRAWER-01; WIRE-HELLO-01.

### WIRE-LIST-01 `trebell/threads/do` and `trebell/sections/do`

- **Milestone:** M4.
- **What is sent, and when:** each act of the person's on threads of the list is one request, for one thread or many: `trebell/threads/do`, `{do, threadIds, …}`. What they do with a section of their own is `trebell/sections/do`, `{do, …}`. The answer comes once it is done, with what was done, what was not and why, and the `undoId` that takes it back.
- **States:** done / done in part / refused, with nothing changed.
- **Data:** S4-103. The values of `do` and what goes with each stand in SIDEBAR-BULK-01's table, those of sections in SIDEBAR-SECTIONS-01.
- **Rules:**
  - They come with the feature `threadFacts`. Up to 500 threads go in one request, each once. A `do` that is not known, or one without what it needs, is refused with -32602 before anything is done.
  - Every thread is tried, whichever harness it runs in. One that could not be changed stands in `failed`, `{threadId, code, error}`, `code` one of `no-thread`, `refused`, `not-connected`, `running` (what an agent asks for a thread at work, SIDEBAR-TIDY-01) or `moved`, and holds up no other. What went along stands in `also`, `{turns, stopped, runs, ended}`.
  - What changed comes to every window by `trebell/threads/changed`, before the answer or after it; the answer holds no records.
  - `undo` takes an `undoId` once, within an hour. A thread that was changed since stays as it is and stands in `failed` with `moved`. A deletion answers with none.
  - The same request sent again after a dropped connection finds what is done already done, and answers so.
  - `delete` with `look` true changes nothing and answers `{count, goes}`, what a deletion would take along: `turns`, `queued`, `helpers`, `sides`, `tasks`, `background`, `terminals` (the names of what is busy in them) and `worktrees`, `{go, stay}` (SIDEBAR-DELETE-01, SIDEBAR-BULK-01).
  - `delete` takes `all` in the place of `threadIds`, the question of `GET /api/threads` whose answer the person saw, with `count`, their number. When another number fits by then nothing is deleted, and the error has `data` `{"reason":"changed","count":1199}` (SIDEBAR-ALL-01).
  - A classic window, and a window without the feature, goes on with `thread/section/move`, `thread/archive`, `thread/unarchive`, `thread/delete` and `POST /api/thread-meta` as today; what one of them does reaches the others by the same records.
- **Example** (a list for now: with its schemas, S4-103, it moves into a block, which the wire test then checks):
  - `→ {"id":90,"method":"trebell/threads/do","params":{"do":"settle","threadIds":["th-41","th-52","th-60"]}}`
  - `← {"id":90,"result":{"done":["th-41","th-52"],"failed":[{"threadId":"th-60","code":"refused","error":"Codex did not answer."}],"undoId":"un-9"}}`
  - `→ {"id":89,"method":"trebell/sections/do","params":{"do":"make","name":"Login work","icon":"key","colour":"teal","threadIds":["th-41"]}}`
  - `← {"id":89,"result":{"section":{"id":"sec-3","name":"Login work","icon":"key","colour":"teal","top":false},"undoId":"un-8"}}`

- **Checks:**
  - a. Given three threads of three harnesses, one of which refuses, then one answer names two as done and one as failed, and both windows' lists say so without a press.
  - b. Given the socket dropped before the answer and the same request sent again, then nothing is done twice.
  - c. Given a classic window that pins a thread, then the new window's record has it, and its place.
  - d. Given an `undoId` used a second time, then it is refused and nothing changes.
- **Test hooks:** schemas to come with S4-103: `threadsDoParams`, `threadsDoResult`, `sectionsDoParams`, `threadSection`.
- **Sources:** `src/agent-relay.mjs:3240-3252`; `src/thread-section-order.mjs:1-72`; SIDEBAR-BULK-01; SIDEBAR-SECTIONS-01; SIDEBAR-UNDO-01.

### WIRE-PROJECTS-01 `trebell/projects/changed`

- **Milestone:** M4.
- **What is sent, and when:** to every window that took `projects`, when a project or an environment was added, changed, archived, removed or brought back, when a look at its Git, its folder or its place found something else than was known, and when the counts of its threads change: `{seq, projects, gone, environments, environmentsGone}`, each entry whole.
- **States:** none of its own.
- **Data:** the records of `GET /api/projects?as=list` (S4-95, PROJECT-PAGE-01) and `GET /api/environments?as=list` (S4-102, PROJECT-ENV-01).
- **Rules:**
  - `seq` is one count for both lists. A window that misses one, and one that comes back after a reconnect, reads both again.
  - What only counts, the threads of a project, goes at most once in two seconds. How far a clone is comes with its job (WIRE-JOB-01), and here only its beginning and its end.
  - No frame holds a picture's bytes, a command of an action, a key file's contents or an address that has a password in it.
  - Nothing is looked at for it: a frame tells of what the server did or was asked to look at.
  - A window that did not take `projects` gets none of this, and a classic window goes on asking.
- **Example** (a list for now, as above, S4-95):
  - `← {"method":"trebell/projects/changed","params":{"seq":15,"projects":[],"gone":["pr-7"],"environments":[],"environmentsGone":[]}}`

- **Checks:**
  - a. Given two windows with `projects`, when one renames a project, then both get one frame with its record whole.
  - b. Given ten turns that start and end within a second in one project, then at most one frame comes for its counts in two seconds.
  - c. Given a classic window, then it gets no frame of this method.
- **Test hooks:** schemas to come with S4-95 and S4-102: `projectsChangedParams`, `projectRecord`, `environmentRecord`.
- **Sources:** PROJECT-PAGE-01; PROJECT-ENV-01; WIRE-HELLO-01.

### WIRE-ROOM-01 `trebell/room/changed`

- **Milestone:** M4.
- **What is sent, and when:** with `room` on, each change of whether this computer runs low: something becomes low, is over, is full, the person puts the notice off, or the computer had stood still. The newest one is also sent once, right after the hello, when something is low then.
- **States:** enough / low / put off / full.
- **Data:** S4-146 (RECOVERY-ROOM-01): `room` with `atMs`; `low`, a list of `memory`, `disk` and `processor`; `full`, the disk that is full, or null; `memory` and `disks` with what is free and what there is, `processor` with its share; `stoodStillMs`, or null; `most`, up to three programs in the form of AGENTS-RUNNING-01; `later`, `hour`, `tomorrow`, `over` or null; `environmentId` for another place.
- **Rules:**
  - It goes to every window that took the feature, whatever thread it shows, and at most once in ten seconds. A classic window gets none.
  - The figures are those of the moment it was sent; nothing is sent because a figure alone changed.
  - `POST /api/room` puts it off for all windows, and the frame that follows says so.
- **Example** (a list for now: with its schemas, S4-146, it moves into a block, which the wire test then checks):
  - `← {"method":"trebell/room/changed","params":{"room":{"atMs":1766550000000,"environmentId":null,"low":["memory"],"full":null,"memory":{"free":700000000,"all":17100000000},"disks":[],"processor":{"used":34},"stoodStillMs":null,"most":[{"id":"pr-4102-1766549000","name":"Claude Code","threadId":"th-41","memory":3100000000,"processor":6}],"later":null}}}`

- **Checks:**
  - a. Given two windows with `room` and memory that runs low, then both get one frame; given "For an hour" pressed in one, then both get `later` `hour`.
  - b. Given a window that connects while the disk is full, then it is told right after its hello.
- **Test hooks:** schemas to come with S4-146: `roomChangedParams`, `roomParams`.
- **Sources:** RECOVERY-ROOM-01; AGENTS-RUNNING-01; WIRE-HELLO-01.

### WIRE-CODEX-01 Codex's threads in the timeline

- **Milestone:** M2.
- **What is sent, and when:** a window with `codex` in its `relayThreads` reads and hears Codex's threads on the agent socket in the shapes of every other harness: `trebell/thread/view`, `thread/turns/list`, `trebell/item/read`, and the frames of the running turn. Codex keeps its threads in its own app-servers and speaks its own protocol there. The server is one more window on them (`relay.connect`, `src/codex-relay.mjs`), follows a thread for the new UI (`src/codex-threads.mjs`) and gives what Codex says in this chapter's shapes (`src/codex-timeline.mjs`).
  - A thread that does not run is only read, from one app-server for all such threads of a profile: opening it starts no process and no queued message. It is followed once a turn of it runs, whoever started that turn, or to send to it.
  - Codex's messages are `textSegment` items under Codex's own ids: `commentary` and `partial_answer` read commentary, `final_answer` final. A thought is a `reasoning` item whose `content` holds Codex's summary parts and the model's own words, each a part, in the order they came. Codex's plan is the turn's `plan` (WIRE-PLAN-01), and the text of its Plan mode a `plan` item, whose text streams as a segment's does.
  - Codex numbers no piece of text. The server keeps each open item's text and gives every delta the offset it starts at.
  - What Codex does not store with a turn, the server keeps: the model and access level it ran with, its plan, its retries, its notices, what stopped it when the person did not, and its last usage (`src/codex-turn-notes.mjs`). A later read carries them, each notice where it came.
  - Codex tells of the message that started a turn just after the turn's start. The server gives both as one `turn/started` with the message in it, as for every other harness; what Codex said before stands under the message. When something else comes first, or the turn's end or a Stop, the start goes ahead of it.
  - Codex tells of a message sent into its turn only once it reads it, after the step that runs. The server gives it at once, as the item `steer-<client id>` with `waits: true`, and again without it when Codex tells of it, whose own id for it is never shown. One it had not read when the turn ended comes as `item/notSent` (WIRE-SHAPE-02), and later reads of the turn hold it with that note, since Codex has no copy of it.
- **States:** at rest / followed / its app-server gone.
- **Data:** Codex's app-server protocol as version 0.179.0 describes it (`codex app-server generate-json-schema`); the threads' records in Trebell's own state, whose `threadSnapshot` every list of threads reads and which the server now writes too.
- **Rules:**
  - A message Codex gives no phase shows as it streams, and stays open until what follows says what it was: another item, commentary; the turn's end, final.
  - The end of a turn holds every item of it. For a turn that was joined on its way, the server reads the steps from before from Codex first. A message joined in its middle starts with "…" until its end gives it whole.
  - A stored message shows as the person typed it, with its files apart: without the lines Codex keeps them by, and without the instruction a goal's first message has.
  - A turn that Codex still names running, which nothing here runs, reads stopped.
  - A turn whose end came before Codex's answer to its start is over: the late answer does not have the thread working again.
  - When an app-server goes during a turn, the turn ends failed with what the app-server said, and the next message starts one again.
  - A Codex from before pages gives a thread whole. The server pages it.
  - From M3 Codex's own list of its chats, from which those of a terminal and of its other apps join the feed, is asked for only with the person's yes for Codex (`chatAccess`, S3-80). With it, a chat joins by itself when its folder was a project here already as it was last used; any other comes in by being brought in (WELCOME-ASK-01, SETTINGS-CHATS-01). A classic window that runs Codex goes on writing what Codex lists into the shared catalog.
- **Example:** Codex tells of a piece of text by its item alone. The frame of it says where it starts:

  ```
  ← {"method":"item/agentMessage/delta","params":{"threadId":"019a","turnId":"tu-3","itemId":"msg-1","offset":20,"delta":" first."}}
  ```

- **Checks:**
  - a. Given a Codex turn that thinks, writes, runs a command, edits, keeps a plan and answers, then each arrives live, in that order, and a later read of the turn holds the same items, plan, model and access level.
  - b. Given two Codex threads at rest after a restart, when both open, then one process reads both and no thread is resumed.
  - c. Given a turn a classic window started, when the new UI opens the thread half way through, then it shows every step so far and goes on to the same end; and the next turn of that window shows with no thread opened again.
  - d. Given a Codex that dies in the middle of a turn, then the turn ends failed with why, what was written stays, and the next message is answered.
  - e. Given a window without the grant, then `trebell/thread/view` of a Codex thread is refused.
- **Test hooks:** the schemas of this chapter; `tests/codex-timeline.test.mjs`, `tests/codex-threads.test.mjs` with a stand-in Codex in processes of its own (`tests/fixtures/codex-app-server.mjs`).
- **Sources:** `ui/src/App.jsx:3949-4175`, `ui/src/thread-history.js`; LEDGER-CONV-64, LEDGER-CONV-67, LEDGER-CONV-89, LEDGER-CONV-95, LEDGER-CONV-97, LEDGER-CONV-98, LEDGER-CONV-192, LEDGER-REC-5.

### WIRE-CODEX-02 Codex's requests

- **Milestone:** M2.
- **What is sent, and when:** what Codex asks, once Trebell's own rules have answered what they can, reaches the window by the methods of WIRE-REQUEST-01, and the server gives the answer back in Codex's shape (`src/codex-requests.mjs`).

  | Codex asks | The window is asked | A yes, a session's yes, a no |
  |---|---|---|
  | To run a command, reach a host or change files | `item/tool/requestApproval` with the command, the host or the files | `accept`, `acceptForSession`, `decline` |
  | For more access (network, folders) | the same, with a line for each thing it asks for in `trebellAccess` | all of it for the turn or the session, or nothing |
  | To use an app's or MCP server's tool | the same, with the tool, its values and `approvalOptions` | once, for the session or always, each only where the server of the tool offers it |
  | Questions | `item/tool/requestUserInput`, with `trebellOptional` where `isBlocking` is false | the answers, or none |
  | Questions of a message Codex sends on its way (its `questions`) | `item/tool/requestUserInput` with `trebellOptional` | nothing on a request: the answer goes as the person's message (REQUEST-OPEN-01) |
  | An MCP server's form | `mcpServer/elicitation/request` | its values, or declined |
  | An MCP server's page to open | `item/tool/requestApproval` with `trebellLink` | done, or declined |
  | A check that it is the person | `item/tool/requestApproval` | the signed proof Codex makes on this device, or cancelled |

- **States:** as WIRE-REQUEST-01.
- **Data:** Trebell's own answers (`resolveCodexServerRequest`, `src/gui-server.mjs`): its policy, "Allow session", Full access's tool calls and Trebell's repository tools.
- **Rules:**
  - A request waits for a window that can take it, however long, and outlives the window that showed it. The window that sent the thread's turn is asked first. Only windows with `codex` in their `relayThreads` are asked.
  - Every connection that follows the thread is asked, a classic window too, and the first answer settles it. When Codex says it is settled, or the turn ends, the card goes. What Trebell answered itself on one connection it answers the same on the others, also on one that hears of it late.
  - A request that Codex settles before a window has it never shows, since nothing would take its card down. A question that holds nothing up still does: its answer goes as the person's message (REQUEST-OPEN-01).
  - A call of a window's tool goes to one window only: the one that sent the turn, else the first it reaches.
  - A device check without its proof is answered as cancelled, never as a yes.
  - A step that Codex's own reviewer refused comes as a card too, "Let Codex do it anyway?", with the step, Leave it refused and Allow anyway. Codex does not wait for it (`trebellOptional`): the turn goes on, and the card goes once the next turn begins. The `notice` above it says what was refused and why, so the card says neither again. A yes goes to Codex as `thread/approveGuardianDeniedAction`.
  - The access level of a message is its own. Codex cannot tell Auto-accept edits from Supervised, so the server keeps the level it was sent with and answers by that. The message names it as `_trebellPermissionMode`, which stays with Trebell.
  - The person answers what Codex asks: each request that sets how a thread's turns run (`thread/start`, `thread/resume`, `thread/fork`, `turn/start`) names them (`approvalsReviewer: "user"`), from either window. Codex gives its questions to a reviewer model of its own for some accounts, and nobody would be asked. Only Auto names that reviewer (`auto_review`), with `on-request` and a sandbox without the network.
  - Supervised asks before every command and every edit, whichever window sends: Codex is told `untrusted`, which lets only commands pass that it knows to read alone. Auto-accept edits is told the same, and Trebell allows the edits of the project's files, since Codex's `on-request` would run commands in the project's folder too without asking (REQUEST-LEVEL-01). A message that names no level, on a thread that has none, is Supervised.
- **Example:** none beyond WIRE-REQUEST-01's.
- **Checks:**
  - a. Given an approval that waits as its window closes, when the next one opens, then it is asked the same under the same id, and its answer lets the command run.
  - b. Given "Allow session" on one command, then the next command of the turn asks nothing; given Auto-accept edits, then an edit asks nothing and a command asks.
  - c. Given Stop while a card waits, then the card goes and the turn ends stopped.
- **Test hooks:** `tests/codex-requests.test.mjs`, `tests/codex-threads.test.mjs`.
- **Sources:** `ui/src/approval-utils.js`, `ui/src/mcp-elicitation.js`, `ui/src/turn-support.js:42-107`; LEDGER-REQ-19, LEDGER-REQ-20, LEDGER-REQ-21, LEDGER-REQ-36, LEDGER-REQ-59, LEDGER-REQ-60, LEDGER-REQ-63, LEDGER-REQ-65.

### WIRE-CODEX-03 Sending to Codex, and sharing a thread with a classic window

- **Milestone:** M2.
- **What is sent, and when:** a message to Codex is a submit like any other (WIRE-SUBMIT-01). The server names in Codex's `turn/start` the message's client id, the model, the level, the speed where one was picked, the working mode with Codex's own instructions for it, and the approval and sandbox settings of the access level; a file is named by a line under the text, a document's with the file its text is in, and an image or recording goes as itself too. `thread/settings/update` with `{threadId, effort, serviceTier, model}` keeps a level or speed picked in an open thread as the thread's own. `thread/settings/updated` with `{threadId, model, settings}` tells every window what Codex goes on with.
- **States:** none of its own.
- **Data:** `src/turn-submit.mjs`, `src/turn-start-params.mjs`; the thread's `settings` (`collaborationMode`, `effort`, `serviceTier`).
- **Rules:**
  - Codex keeps a thread's model, level, speed and mode, and goes on with them. A message whose level nobody picked names the thread's own while it stays on its model, else the model's own default. A speed nobody picked is not named: the thread's, or the person's own Codex settings', holds.
  - Stop waits for Codex to begin the turn, then ends it. A thread with an active goal has the goal paused first, or Codex would start its next turn.
  - `thread/settings/update` during a turn goes to that turn as well (`turn/settings/update`), with a `model` if one was picked. `changed` in the answer says whether the turn took it, and a changed model is a `notice` in the turn.
  - `trebell/thread/feedback` with `{threadId, reason}` has Codex send OpenAI the thread and its logs. Only the person's `/feedback` asks for it.
  - Compact runs as a turn of Codex's own.
  - A message whose answer was lost is never sent to Codex twice: the server keeps which turn took it.
  - Codex lets one program at a time write to a chat. A message to one that is open in another Codex fails with "This chat is open in another Codex: its app, a terminal or an editor. Only one of them can write to a chat at a time. Close it there, then send again.", in both windows, with Codex's own words beside it (`data.codexMessage`). The draft comes back to the composer as after any send that failed (`src/codex-errors.mjs`).
  - An app-server serves its thread for as long as any window follows the thread. One window that lets the thread go, or picks another harness, profile or environment for itself, ends nobody else's turn. One that nobody follows stops after ten minutes at rest, as every harness's session does.
- **Example:** High picked in an open thread:

  ```
  → {"id":91,"method":"thread/settings/update","params":{"threadId":"019a","effort":"high"}}
  ← {"method":"thread/settings/updated","params":{"threadId":"019a","model":"gpt-6-astra","settings":{"effort":"high","serviceTier":"priority"}}}
  ← {"id":91,"result":{"thread":{"id":"019a","runtime":"codex","model":"gpt-6-astra","settings":{"effort":"high","serviceTier":"priority"},"status":{"type":"idle"}},"changed":false}}
  ```

- **Checks:**
  - a. Given High, Fast and Plan picked, then Codex's turn runs with them; the next message, with nothing picked, goes on at High; one with another model runs at that model's own level.
  - b. Given a message queued behind a running turn, then it starts by itself with the access level it was queued with; one steered goes into the running turn.
  - c. Given Stop before Codex began the turn, while it runs, and with a Codex that does not answer, then the turn ends stopped, stopped, and by Force stop.
  - d. Given a classic window that shows the thread, leaves it and picks Codex for itself while a turn runs, then the turn goes on and the same app-server serves the next one.
  - e. Given the same submit again after Trebell restarted, then the answer names the turn that took it, and Codex got it once.
- **Test hooks:** `tests/codex-threads.test.mjs`, `tests/codex-relay-own-window.test.mjs`.
- **Sources:** `ui/src/App.jsx:4255-4468`, `:4577`, `:4720-4762`; LEDGER-CONV-101, LEDGER-CONV-106, LEDGER-COMP-67, LEDGER-COMP-68, LEDGER-COMP-129, LEDGER-COMP-130, LEDGER-COMP-138.

### WIRE-CODEX-04 What Codex is asked for beside the message

- **Milestone:** M2.
- **What is sent, and when:** where the person's own Codex settings say nothing of it, the server adds two things to what it asks of Codex, for the new UI's threads. It reads those settings from Codex (`config/read` for the thread's folder), keeps them for a minute, and waits 1.5 s for them at most.
  - `thread/start` and `thread/resume` give MCP servers that are not ready 10 s (`config.mcp_optional_startup_grace_ms`; Codex's own is 1 s), when any are set up, so that a server that is fetched as it starts has its tools in the first answer.
  - `turn/start` asks for a summary of the thinking (`summary: "auto"`), since some models show nothing without.
- **States:** left open / set by the person / not known, which adds nothing.
- **Data:** `src/codex-threads.mjs` (`ownSettings`, `patience`, `forEars`, `outOfArchive`); `src/codex-model-options.mjs`; `inputModalities` and `availableAccessPrograms` in Codex's `model/list`.
- **Rules:**
  - A recording goes as sound (`localAudio`) only to a model that Codex lists with `audio`. Any other gets it as a file its message names. A model Codex says nothing of takes no sound.
  - Codex goes on with no thread that is in its archive and copies none. One that another Codex app put there comes out of it (`thread/unarchive`) as the person goes on with it or forks it, and reading it changes nothing. One archived here stays there until M4; from then on a message brings it back first, as it does any thread that was put away (SIDEBAR-AWAY-01, S4-106).
  - Where OpenAI approved an account for more than the standard security access, each model's options offer what Codex lists for it ("Security access"), and a turn names the one picked (`cyberAccessProgram`). Without a pick the turn names none, and Codex decides.
  - Codex writes the summary of its thinking beside its next step by itself (0.179.0), so nothing is asked for that.
- **Checks:**
  - a. Given MCP servers and settings that leave both open, then a thread starts and resumes with the 10 s and each turn asks for the summary; given the person's own values, no servers, or a Codex that cannot say, then what they leave out is not sent.
  - b. Given a recording and a picture, then a model that hears gets both, and one that does not gets the picture, with the recording named in the text, also in a message sent into a running turn.
  - c. Given a chat archived in another Codex app, then it is read as it is, and sending to it or forking it takes it out of the archive first.
  - d. Given an account with Daybreak Blue for a model, then the option shows, the turn names it once picked, and a value the model does not offer is not sent.
- **Test hooks:** `tests/codex-threads-settings.test.mjs`.
- **Sources:** OpenAI's configuration reference and the app-server protocol of Codex 0.179.0; COMPOSER-HARNESS-01.

### WIRE-CLAUDE-01 What a Claude Code that runs is told

- **Milestone:** M2.
- **What is sent, and when:** one Claude Code takes all messages of a thread, from the first until it has rested long enough. `thread/settings/update` with `{threadId, model, modelLabel, effort, serviceTier}`, each only where it was picked and null for Claude Code's own, hands the turn that runs what the person picked. `effort` `none` is its thinking turned off. `changed` in the answer says whether that Claude Code took all of it.
- **States:** taken / not taken (no turn runs, or a Claude Code too old to be told).
- **Data:** `setModel` and `applyFlagSettings` of Claude Code's own SDK (`effortLevel`, `fastMode` and `ultracode`, where null clears what was said), `setMaxThinkingTokens` (0 turns thinking off); `goOnWith` in `src/claude-agent-session.mjs` and `src/agent-relay.mjs`.
- **Rules:**
  - A pick is kept nowhere: the next message names the model, the level and the speed itself. At rest nothing is told and `changed` is false.
  - A message at rest brings another model, level, speed or Ultracode (`modelOptions.ultracode`) to the same Claude Code, whose background commands and agents go on. Another access level, Plan mode or another agent needs a new Claude Code, and so does one too old to be told. That is refused while background work runs, since it would end it.
  - A model the turn goes on with is the turn's and the thread's from there on: `trebell/turn/phase` names it (`model`, `modelLabel`), and the turn says "From here on Claude Code works with Claude Sonnet 5." A reply of the model before that was on its way is not called Claude Code's own choice.
  - Two picks in a row end as the last one.
  - A Claude Code that starts gets the thread's MCP servers before its first message, and answers nothing else until each has started or failed. A server has 15 seconds for that (Claude Code's own `MCP_TIMEOUT`, 30 by default; one the person set for the profile holds), three local ones at a time. The turn's `working` phase names them from the first second on (`servers`). The turn then goes on with those that started, and a `notice` names each of the others with why (CONV-NOTICE-01): that it ran out of its time and what gives it longer, or Claude Code's own words, in which a secret is masked, since they can repeat what is set for a server. When no answer comes in that time and one round of starts more, the conversation opens once more with Trebell's own servers alone, and a notice names each of the rest.
  - `thread/runtimeInstance/set` ends the Claude Code that runs. While it still works in the background the request is refused with the code -31001 and `data.backgroundWork`, the name of each thing it does; the same request with `endWork: true`, the person's yes, goes through.
- **Example:** another model picked while a turn runs:

  ```
  → {"id":94,"method":"thread/settings/update","params":{"threadId":"th-41","model":"claude-sonnet-5","modelLabel":"Claude Sonnet 5","effort":null,"serviceTier":null}}
  ← {"method":"trebell/turn/phase","params":{"threadId":"th-41","turnId":"tu-7","phase":{"kind":"working","startedAtMs":1766600000000},"model":"claude-sonnet-5","modelLabel":"Claude Sonnet 5"}}
  ```

- **Checks:**
  - a. Given a turn that runs, when another model and level are picked, then Claude Code is told each once and `changed` is true; the next message with the same picks tells nothing more and starts no other Claude Code.
  - b. Given a background command and a message with another model, level and speed, then the same Claude Code gets all three and the command goes on. Given one with another access level, then it is refused with the reason and the command goes on too.
  - c. Given a Claude Code that takes none of them, then a message at rest starts a new one with them, while a pick in a turn answers `changed` false and changes nothing of the turn.
- **Test hooks:** `tests/claude-told.test.mjs`, `tests/claude-told-relay.test.mjs`, `tests/claude-mcp-over-stdin.test.mjs`.
- **Sources:** `src/claude-agent-session.mjs:40`, `:928`, `:1070`, as of `49bb6f62`; COMPOSER-HARNESS-01.

### WIRE-CLAUDE-02 A Claude Code conversation gone on with in a terminal

- **Milestone:** M2.
- **What is sent, and when:** Claude Code keeps each conversation in a file of its own, and the person can go on with it in a terminal (`claude --resume`). The server looks at that record as the thread opens (`trebell/thread/view`, `thread/resume`), before each message goes, and as the person comes back to the window, which then sends `trebell/thread/view` once more and takes only the frames. Another name comes as `thread/name/updated`. Messages come as turns that have ended, each in a `turn/completed` of its own; a classic window gets `thread/reverted`, on which it reads the thread anew.
- **States:** in step / something was added / not read yet (a turn runs, or Claude Code still works in the background).
- **Data:** `getSessionInfo`, `getSessionMessages` and `renameSession` of Claude Code's own SDK, for a profile with a settings folder of its own through the SDK's `sessionStore`; what the server saw of each, its own note that no window gets (`src/claude-record-marks.mjs`); `src/claude-sessions.mjs`.
- **Rules:**
  - A look with nothing new reads only the size of the file, or what was written since the last look. Opening a thread waits 2.5 seconds for it at most, and a message 10: after that it comes when it is read. A thread in a remote environment is not looked at.
  - The turn of a message sent in a terminal has the id `outside-` and that message's own, its time there, the person's words and Claude Code's replies, without the steps between them. The first of those a look brings says so in one line: "This message was sent in Claude Code, outside Trebell Code.", or "This message and the 3 after it were sent in Claude Code, outside Trebell Code."
  - A message Trebell sent is never taken for one of a terminal's, also when Trebell Code stopped before the turn ended. What Claude Code itself writes in the person's place (the output of a command, a report of background work, the summary of a compaction) is no message, nor is a command it answers without the model (`/model`).
  - After a compaction in the terminal only what was said since then is there to read.
  - The Claude Code that rests between two turns does not know what was said in a terminal. It is let go, and the next message opens one that has the whole conversation. One that still works in the background goes on, and the messages come once it is done.
  - The name the person gives a thread goes to Claude Code's list too, for a conversation with no message there yet once its first turn has ended. A name given there is the thread's from the next look on, when it is not the one both had. The first look cannot tell which of two names came later, so the thread keeps its own.
- **Example:** two messages sent in a terminal, then the window comes back:

  ```
  → {"id":96,"method":"trebell/thread/view","params":{"threadId":"th-41"}}
  ← {"method":"turn/completed","params":{"threadId":"th-41","turn":{"id":"outside-6f1d","status":"completed","startedAtMs":1766600100000,"durationMs":3000,"items":[{"type":"userMessage","id":"user-6f1d","content":[{"type":"text","text":"And the docs?"}]},{"type":"notice","id":"claude-notice:6f1d","tone":"info","title":"This message and the one after it were sent in Claude Code, outside Trebell Code."},{"type":"agentMessage","id":"assistant-7c30","text":"The docs are done."}]}}}
  ← {"method":"turn/completed","params":{"threadId":"th-41","turn":{"id":"outside-a20c","status":"completed","startedAtMs":1766600160000,"durationMs":2000,"items":[{"type":"userMessage","id":"user-a20c","content":[{"type":"text","text":"Now the tests"}]},{"type":"agentMessage","id":"assistant-b118","text":"The tests pass."}]}}}
  ```

- **Checks:**
  - a. Given a thread whose conversation got two messages in a terminal, when it opens, then both are its newest turns with their words, replies and times, the first says where they were sent, and a second look brings nothing more. The next message starts a Claude Code that resumes the conversation.
  - b. Given a turn Trebell Code did not see the end of, then neither its message nor its replies come back as a terminal's, and what was said after it does.
  - c. Given a thread the person names, then Claude Code's list has the name, also when the profile has a settings folder of its own, and, when it was named before its first message, after that turn. Given a name given in a terminal, then the thread takes it, and its own old name never goes back there.
  - d. Given the window comes back to a Claude Code thread, then it asks once, and for a thread of another harness nothing.
- **Test hooks:** `tests/claude-outside.test.mjs`, `tests/ui-next-timeline-adapter.test.mjs`.
- **Sources:** `src/claude-agent-session.mjs:1023`, as of `49bb6f62`; CONV-HISTORY-03, LAYOUT-HEADER-01.

### WIRE-OPENCODE-01 What OpenCode does by itself

- **Milestone:** M2.
- **What is sent, and when:** OpenCode also works in a conversation without a message of Trebell's: a subagent it runs in the background reports back, or another window of OpenCode writes into the same conversation. Such a run is a turn of its own. `turn/started` gives it without a message, a message another window wrote follows as an `item/completed` with that `userMessage`, and then come its reply, steps, approvals and questions, as in every turn.
- **States:** at rest / it runs for a message of Trebell's / it runs by itself / its connection is lost.
- **Data:** OpenCode 2's events `session.execution.*`, `session.inbox.*` and `shell.exited`, and its requests `session.active`, `session.background` and `session.command`; OpenCode 1.x's `session.status` and the parts of its messages; `src/opencode2-agent-session.mjs`, `src/opencode-agent-session.mjs`.
- **Rules:**
  - The turn starts with the first thing OpenCode says or does in the run, so a run that says and does nothing has none, nor has a compaction the person asked for. It ends with the run. Stop ends it as any turn.
  - A message of the person's that comes meanwhile ends that turn with what it said so far, and goes on with the run in its own.
  - What OpenCode itself writes on the person's side, a subagent's report among it, is not shown as a message.
  - A subagent or a command that goes on after its call has returned keeps that call's step running, on the turn that started it, until its own end, which says whether it failed (CONV-STEP-03). OpenCode 2 from 2.3 on runs every subagent so. The steps of a subagent in the background are not shown; its approvals and questions are.
  - A message sent into an OpenCode 2 turn is followed by `session.background`: the command or subagent the turn waits on goes on in the background, and the model reads the message at once. An OpenCode without that request reads it once they end.
  - A message that starts with the name of one of OpenCode's commands, also one kept in a folder (`/git/commit`), runs that command with the text and the files after it. It leaves out what Trebell adds to a message. The turn ends with the run the command started, or with the command itself when it started none. A path or a name OpenCode does not list goes as a message.
  - When the connection to OpenCode 2 breaks, the turn waits with the text it has and Trebell connects again, four times within ten seconds. The server Trebell started is asked for as long as it runs and cannot be reached; after those ten seconds the turn's retry line says so. Stop ends the turn at once, and OpenCode is told again when it is back. Of a server that is not Trebell's, one that has ended, and one that can be reached but does not say what it runs, the turn ends after those four and says why.
- **Example:** a subagent reports back after its turn:

  ```
  ← {"method":"turn/started","params":{"threadId":"th-41","turn":{"id":"tu-9","status":"inProgress","startedAtMs":1766600200000,"items":[]}}}
  ← {"method":"item/completed","params":{"threadId":"th-41","turnId":"tu-9","completedAtMs":1766600204000,"item":{"type":"textSegment","id":"seg-1","phase":"final","text":"The reviewer found two problems.","superseded":null,"reply":{"itemId":"assistant-tu-9","offset":0}}}}
  ```

- **Checks:**
  - a. Given a turn that has ended and a subagent that reports back, then the reply is a turn of its own in every window, which waits on an approval OpenCode asks for in it, and both turns are there after a reopen.
  - b. Given a message written in another window of OpenCode, then it is the message of that turn; a message of Trebell's is never shown twice.
  - c. Given such a turn that runs and a message sent, then that turn ends as completed with what it said, and the rest is the message's.
  - d. Given a subagent or a command in the background, then its step reads running through the end of its turn, the next turn and a reopen, and then done or failed; its own steps are in no turn.
  - e. Given "/git/commit the docs too" and OpenCode listing `git/commit`, then OpenCode is sent the command and "the docs too". Given a command that asks no model, then the turn ends with it. Given Stop before the command answers, then the turn ends stopped. "/src/parser.js drops quotes" goes as a message.
  - f. Given the server Trebell started, alive and out of reach for longer than ten seconds, then the turn goes on once it is back, with what was said meanwhile; Stop ends it at once.
- **Test hooks:** `tests/opencode-own-runs.test.mjs`, `tests/opencode2-stream-reconnect.test.mjs`, `ui-next/e2e/opencode-turns.spec.js`.
- **Sources:** `src/opencode2-agent-session.mjs:170`, `:502`, `:721`, `src/opencode-agent-session.mjs:1285`, as of `49bb6f62`; CONV-STEP-03, CONV-RETRY-01, COMPOSER-FOLLOW-01, COMPOSER-SLASH-01.

### WIRE-SUBMIT-01 `trebell/turn/submit`

- **Milestone:** M1 (Trebell Native, This folder), M2 (every harness, S2-3), M4 (New worktree, goals, recipes).
- **What is sent, and when:** the person's send is one request. It names the draft, where it goes and how, and the server answers at once with the submission's id. Everything after that, each step and the turn's start or a refusal, comes as events (WIRE-SUBMIT-02, WIRE-SUBMIT-04).
  - `clientMessageId`: a fresh random UUID per message, unique across windows and launches, which the server stores as the message's `clientId`, and by which it knows a submit sent again (the rules below).
  - `target`: `{threadId}` for a thread that exists; `{project:{path, environmentId}}` for a new thread in a project; `{general:true}` for a new General chat, from M4 with `environmentId` for one in a WSL system or on a linked computer (PROJECT-ENV-01).
  - `draft`: `{text, attachments, contextChips}`: the files the window already sent to the server's attachment routes, as `{path, name, mime, size}`, and the mentions picked in the composer, as `{type:"mention", path}`. From M4 an attachment can have `about` (COMPOSER-CHIP-01); its `first` is the server's, in the stored message alone. `contextChips` then takes more than these mentions: one with `place` `true` and `about`, for a folder or a file that is read where it is (S4-121); `{"type":"thread","threadId","about"}` and `{"type":"skill","id","name","start"}` (S4-123); `{"type":"secret","id","name","start"}`, which never holds the value (S4-127).
  - `harness`, `model`, `provider` (Native's), `thinking` (the reasoning effort), `speed` (the service tier), `modelOptions`, `permissionMode` (`supervised`, `edits`, `auto`, `full`, `read-only`), `workspaceMode` (`current`; `worktree` from M4, with `worktree`: `{from, fresh}` for a new one, `from` being a branch or null for where the folder is, or `{path}` for one that is there; WORKTREE-MAKE-01), `collaborationMode`, `providerAgent`, and from M4 `goal` (`{"do":"set","doneWhen","keepTo","check","budget"}`, whose words are the draft's text, GOAL-SET-01), `compare` (for a new thread: the models a comparison goes to, in place of `harness`, `profile`, `provider`, `model` and `thinking`; the answer then has `comparisonId`, AGENTS-MODELS-01), `handOver` (`{"from","endBackground"}`, with which a thread goes on with another harness, AGENTS-HAND-01) and `background` (true for a thread the window does not open, AGENTS-SEND-01).
  - `desktopTools`: `{browser, computer}`, whether this window can answer the browser and computer tools.
  - `connections` (M3): for a new thread, the servers and skills switched for its draft, `{key: true or false}` (CONNECT-SCOPE-01); refused for a thread that exists, whose switches go through `POST /api/connections/thread`.
  - `terminals` (M4): for a new thread, the IDs of the start screen's terminals, `["tm-4"]`, which are the thread's from then on, in the folder they were opened in (S4-80, TERMINAL-DRAWER-01). One that is gone by then is passed over, and none of them ever fails a submit.
  - `recipe` (M4): `{"id","input"}`, in place of `draft.text`, with the draft's files and chips (S4-124, COMPOSER-RECIPE-01). A submit with both a text and a recipe is refused with -32602.
  - `compactFirst` (M4): `true` has the step `compaction` run whatever the share (S4-120, CONV-LONG-01); without it the server decides as today.
  - `followUp`: what to do when the thread's turn is running: `queue` (the follow-up waits in the thread's queue, to start as a turn of its own by the rules below), `steer` (it goes into the running turn), or null. The composer picks it, by the `followUpMode` setting or the person's choice (04-composer).
- **States:** accepted (answered with its id) / under way (WIRE-SUBMIT-02) / started (its turn exists), queued or steered / failed or cancelled (WIRE-SUBMIT-04).
- **Data:** today the window builds the thread and the turn and runs the send (`createThreadFor`, `ui/src/App.jsx:4255-4262`, whose `thread/start` parameters `threadStartParams` builds, `src/thread-start-params.mjs:39`; `startTurn`, `ui/src/App.jsx:4374-4468`, whose `turn/start` parameters `turnStartParams` builds, `src/turn-start-params.mjs:120`, with `harnessTurnOptions` (`:22`), `turnSandboxPolicy` (`:34`), `turnToolNamespaces` (`:41`) and `turnInput` (`:94`); window-work.md sections 5 and 6); the parameter modules (S1-4a, S1-4b), with what the classic window sends recorded in `tests/goldens/thread-start/` and `tests/goldens/turn-start/`; the submit itself (S1-10a) and its other steps (S1-10b); the message's `clientId`, null today (`src/agent-thread-store.mjs:302`); the access levels (`permissionPreset`, `src/thread-start-params.mjs:24`); the tool groups a new thread is given by whether the window can answer them (WW-NEW-2); Native's own queue, whose follow-up holds its input and starts with the thread's settings (`thread/queue/add` and `thread/queue/start`, `src/agent-relay.mjs:2596-2602`, `:2625-2634`), and Native's steering (`turn/steer`, `:2853-2863`); the follow-up setting (`followUpMode`, `src/trebell-state.mjs:23`); the submissions the server keeps by their `clientMessageId`, and the window's submit sent again, are S1-10a's and the new UI's adapter's (U1-7's repair, finding 3; as of `86814b1f` the server has no submit yet, and the window keeps each send by its `clientMessageId` from the press, `ui-next/src/adapter/timeline-adapter.ts:480-515`).
- **Rules:**
  - The server builds `thread/start` and `turn/start` from these fields with the shared modules, so a submit and the classic window's send give the same parameters for the same input.
  - A message to a thread that names no `model` goes to the thread's own, whether it is sent or waited in the queue. One that starts a new thread needs a model.
  - Unreadable params and conflicts with a taken id are refused at once with -32602, and then nothing starts. Every other refusal comes as `trebell/submission/failed`, never as the request's error.
  - Submits are idempotent by `clientMessageId`. The server keeps each taken submission's `clientMessageId` for as long as it keeps the submission's outcome (WIRE-SUBMIT-05), and a submit whose `clientMessageId` it already took is answered with that submission's id and starts nothing new.
  - Reusing a kept id for a different draft or destination is refused with -32602. It does not transfer ownership. For an existing thread after expiry or restart, check stored messages and `queuedSubmissions` before starting or enqueueing another copy.
  - For a new Native thread in This folder or General, a submit sent again after expiry or restart gets a fresh submission id and just `turn` done with the original thread and turn ids. This works once the opening user message is saved, even if the turn was interrupted, the thread moved or was archived, or its files are gone. The server does not prepare the workspace, check the files or model, create a thread or checkpoint, enqueue or dispatch again. It does not unarchive the thread.
  - The server saves a private receipt with the message or queue entry. It compares hashes of the client id and of that id with the exact submitted target and draft, including the project's path and environment, the file details in order and the mentions. General has no environment field. Later model picks do not change the match. A queued or steered message or a send to an existing thread cannot stand in for a new-thread assignment. If the recorded opening message no longer exists, refuse the retry with -32602. After thread deletion only the id hash remains.
  - No receipt is made just for preparing a thread or stopping before the message is saved. Older sends without receipts keep the existing-thread and queue checks only. The server does not search history or guess a lost assignment from a client id, title or folder. When a stored opening id was masked, check it in its stored form only after looking up the receipt by the original id's hash.
  - A submit that cannot save its queue entry and receipt together fails with `not-queued` and adds nothing. If it cannot save its steering message and receipt together it fails with `not-steered` without interrupting the live call. Once the submission expires or the server restarts, a receipt whose message is no longer in the thread or queue, including one held for Send now, refuses a retry with -32602. Only the existing transfer can steer that held row or put it back.
  - After a reconnect (WIRE-RESYNC-02), the window sends the same submit again, under the same `clientMessageId`, for each of its sends still on its way that has no submission id yet, and goes on from the answer. When a send's first submit has no answer within its 60 s (WIRE-SOCKET-01), the window sends it again the same way, once; when a submit sent again, after a reconnect or a timeout, has no answer within its 60 s either, the outcome is unanswered, not a refusal. Free the composer and return its draft with `composer.sendUnknown` unless the turn is already present. Keep the message and do not send again. An answer of -32602 to it still means nothing started: the message leaves the conversation (COMPOSER-SENT-01).
  - For Native, `followUp` matters only while the thread's turn runs. A submit to a running thread with no `followUp` is refused (`turn-running`). A Native `queue` follow-up whose turn has ended by the time the server takes it starts a turn at once, as a send to an idle thread does.
  - In version 1 follow-ups go to Trebell Native's own queue and steering; every harness gets them with one server queue in version 2 (S2-5).
  - A queued follow-up starts as Native's own queue starts one today: the server starts the queue's first follow-up once the running turn completes (`src/agent-relay.mjs:1938`). After a turn that was stopped or failed, the queue waits: nothing in it starts by itself until the person sends one at once (`thread/queue/start`, WW-QUEUE-19) or a later turn of the thread completes; with `continueThreadsAfterRestart` on, a window's `initialized` also starts the first follow-up of each idle Native thread (`src/agent-relay.mjs:2041-2044`).
  - A queued follow-up's turn starts with `turn/start` and its input as queued (`thread/queue/start`, `src/agent-relay.mjs:2625-2634`). In version 1 it gets no checkpoint and no context packet, as a Native follow-up queued in the classic does today, and no submission events: its turn's frames are the thread's, as any turn's are.
  - Queued follow-ups are listed, edited, removed, reordered and sent at once with today's `thread/queue/*` methods (WW-QUEUE-19, WW-QUEUE-23).
  - A queue start claims a single id before session or model preparation. Reject a competing start or a change to the claimed row. A window can send `expectedInput` to reject an edit, removal or start overtaken by another edit. Only the removing window can use its `forSteer` transfer (`fromQueuedSubmissionId`) to steer that message or put it back with its original client id.
  - Without `harnessSends` only `harness` `native` is taken, and only while Trebell Native is the active harness (`harness-switching`). With it the server takes every harness it granted, whichever one is active: a new thread in a project or General, a reply, a queued follow-up and a message into the running turn. Until M4 a new worktree and a goal are refused (`not-yet`). From M4 a thread that exists takes another `harness` than its own with `handOver` alone, and none goes to Trebell Native (AGENTS-HAND-01). A harness that was not granted is refused (`harness-not-supported`).
  - `profile` names the harness profile a new thread starts in. Left out, it is the app's pick for that harness, else the harness's own profile. An existing thread keeps its own, and a different `profile` is refused. A profile that is turned off or gone is refused (`profile-unavailable`), never replaced by another, which may be signed in to a different account.
  - A new thread for a harness that is switched off in its project is refused with `profile-unavailable`; a thread that exists is never refused for it (HARNESS-USE-01, M3).
  - `provider` is that of the model picked. From M3 a submit to a Native thread that names none goes to the thread's own provider, and one for a new thread to the provider picked in Settings (S3-60).
  - A harness that cannot take a message into its running turn refuses a steer (`cannot-steer`): Cursor, Grok Build and Antigravity. Plan mode is taken for Codex, Claude Code and Cursor. An agent must be one the harness lists (`agent-not-offered`).
  - A follow-up queued for another harness keeps the composer's picks (model, Thinking, Speed, model options, access, mode and agent). The server starts it by itself once the running turn completes, as a send of its own with a checkpoint and the repository context, and tells no window of a submission for it. A start that fails leaves the message in the queue and says why.
  - Grok Build takes the thread model and its own supported effort. Antigravity uses the chosen model and its access level's mode. Neither takes Cursor's collaboration mode or model switches. A resumed session keeps the existing id. A submission belongs to one harness even when its draft and model id also match another.
  - A thread whose last turn failed, or was cut off by a restart of Trebell that does not continue it, takes the next message as any other thread does.
  - When a send is due a compaction, the harness compacts its own conversation first, for as long as that takes. Grok Build does so in a turn of its own: the message waits for that turn to end and is then sent once. Stop meanwhile ends the compaction in the harness too and returns the draft.
  - Use the thread's own folder and exact stored profile. Refuse a missing, disabled or inconsistent profile and a running session that belongs to another one. Both a thread and a new thread's project must be on this computer, with no named environment, until a later item adds environments: an environment id and folder can stay the same when the host changes. Recheck after waits through session and prompt setup. Before saving, return the draft; after saving, fail the turn without sending its prompt. A retry of a saved message acknowledges its turn without preparing another send.
  - The access level of a message applies to that message's own turn from its start, also when it is stricter than the thread's stored level.
  - A fork waiting on a send's startup uses the resulting session without applying its older access level. On restart, identify a submitted turn by its private receipt. Apply the same selection checks to its continuation, including when a fork keeps the profile only in `providerMeta.runtimeInstanceId`. Never substitute the first available profile.
  - Check the selected Cursor profile's model list in the active environment. Send the model and its label, Thinking, Speed, offered model options, access and Default or Plan mode through the same turn start as the classic window. Read only uses Cursor's ask mode. Keep attachment order. Checkpoint and link a project as in WIRE-SUBMIT-02, with full repository evidence in the relay prompt, not Native's seed.
  - From M4 a queued follow-up keeps its attachments and chips with all they say of themselves, and `thread/queue/list` and `thread/queue/update` have them for a window that said hello. `about` changes nothing of what a harness gets (COMPOSER-CHIP-01).
  - From M4 (S4-102) a thread runs in the environment and the folder of its own project in every harness, several places at once, whatever the classic has active; until then a new thread elsewhere is Trebell Native's alone (`not-yet`). The harness is started there by the environment's own program, with `cwd` the thread's folder.
  - From M4 (S4-106) a submit to a thread that is settled, snoozed or archived brings it back to its section before the first step, and so does carrying a stopped turn on (WIRE-CONTINUE-01). A submit that is refused leaves it where it was.
  - From M4 (S4-102) an attachment that was copied to a WSL system or a linked computer has `here` beside `path`: the copy on this computer, from which a picture goes to the harness (PROJECT-ENV-01).
- **Example:**

  ```
  → {"id":40,"method":"trebell/turn/submit","params":{"clientMessageId":"c-20","target":{"threadId":"th-41"},"draft":{"text":"Add a test for the offsets","attachments":[{"path":"/trebell-home/attachments/3f2a/log.txt","name":"log.txt","mime":"text/plain","size":40960}],"contextChips":[{"type":"mention","path":"src/parser.mjs"}]},"harness":"native","model":"gpt-5.6","provider":"openai","thinking":"medium","speed":null,"modelOptions":{},"permissionMode":"supervised","workspaceMode":"current","collaborationMode":null,"providerAgent":null,"goal":null,"desktopTools":{"browser":true,"computer":false},"followUp":null}}
  ← {"id":40,"result":{"submissionId":"sub-1f9a"}}
  ```

  A follow-up queued behind the running turn (its steps are in WIRE-SUBMIT-02), and the queue's change, which every window gets (`src/agent-relay.mjs:2601`):

  ```
  → {"id":42,"method":"trebell/turn/submit","params":{"clientMessageId":"c-22","target":{"threadId":"th-41"},"draft":{"text":"Then run the parser's tests","attachments":[],"contextChips":[]},"harness":"native","model":"gpt-5.6","provider":"openai","thinking":"medium","speed":null,"modelOptions":{},"permissionMode":"supervised","workspaceMode":"current","collaborationMode":null,"providerAgent":null,"goal":null,"desktopTools":{"browser":true,"computer":false},"followUp":"queue"}}
  ← {"id":42,"result":{"submissionId":"sub-3c11"}}
  ← {"method":"thread/queue/changed","params":{"threadId":"th-41"}}
  ```

- **Checks:**
  - a. Given the input table of S1-4a and S1-4b (Native in a project and in a General chat, each access level, Thinking, Speed, attachments), when each is submitted, then the `thread/start` and `turn/start` the server sends equal the ones recorded from the classic window for the same input.
  - b. Given a checkpoint step scripted to take 2 s, when the window submits, then the answer with the submission's id comes before the checkpoint step starts.
  - c. Given M1, when a submit names `harness` `codex`, then the submission fails with `harness-not-supported` and the draft comes back.
  - d. Given a Native thread whose turn runs, when the window submits to it with no `followUp`, then the submission fails with `turn-running`.
  - e. Given a Native thread whose turn runs, when the window submits with `followUp` `queue`, then the follow-up is in the thread's queue (`thread/queue/changed`), and once the running turn completes it starts as a turn of its own, once.
  - f. Given a Native thread whose turn runs, when the window submits with `followUp` `steer`, then the message goes into the running turn and shows as the person's message in that turn.
  - g. Given a follow-up queued behind a turn that the person then stops (and, in a second case, behind a turn scripted to fail), then the turn ends, the follow-up stays in the queue and no turn starts; when the window sends it with `thread/queue/start`, then it starts once.
  - h. Given a queued follow-up in a project thread that starts once the turn before it completes, then its turn has no `checkpoint` or `context` step: the server makes no checkpoint, asks for no context packet and sends no `trebell/submission/phase` for it, as for a follow-up queued in the classic.
  - i. Given a submit the server took, when the same submit comes again with the same `clientMessageId`, then the answer is the first submission's id, and one turn starts.
  - j. Given the socket dropped before a submit was answered, when the window reconnects, then it sends that submit again under the same `clientMessageId`, goes on from the answer, and the conversation shows the one turn it started; a send whose submit is answered -32602 leaves the conversation.
  - k. Given a server that keeps the socket open and never answers a submit, then the window sends that submit again once, 60 s after the first, and 60 s after that reports the unanswered send, keeps the message and restores the draft with a warning that the turn may still start. The submit is sent no third time.
  - l. Given a lost assignment in a project or General, when the server restarts or the submission expires and the same submit comes again, then its one step and its read name the original turn. The thread, checkpoint, queue and model call counts do not grow. A changed draft or target under that id gets -32602 and leaves the original assignment intact.
  - m. On a Cursor reader with `submit` but no separate grant, the draft comes back and the harness receives nothing. With a grant, a scripted command pauses with its output visible in a view and its approval goes to the sender. Switching profiles during setup or cancelling before the message is saved starts no turn. Reconnecting or restarting and retrying the same saved message starts no second prompt (`tests/turn-submit-cursor.test.mjs`).
- **Test hooks:** schemas `submitParams`, `submitResult`.
- **Sources:** `ui/src/App.jsx:4255-4262`, `:4374-4468`, `:4281-4302` (the classic's Native follow-ups, queued without a checkpoint or a context packet); `src/thread-start-params.mjs:24`, `:39`; `src/turn-start-params.mjs:22-120`; `src/agent-relay.mjs:1938`, `:2041-2044`, `:2596-2634`, `:2853-2863`; WW-NEW-1 to WW-NEW-9, WW-SEND-1 to WW-SEND-26, WW-QUEUE-19, WW-QUEUE-23; LEDGER-CONV-5, LEDGER-COMP-35, LEDGER-COMP-49.

### WIRE-SUBMIT-02 `trebell/submission/phase`

- **Milestone:** M1 (the steps of a Native send in This folder), M4 (worktree, goal, another harness, a place that is asked first).
- **What is sent, and when:** each step of the send, as it starts and as it ends, to the window that submitted: `{submissionId, step, state, atMs, threadId, turnId, detail}`, with `state` one of `running`, `done`, `skipped`, `failed`. The steps, in their order:

  | Step | What the server does | Ends with |
  |---|---|---|
  | `clone` | Waits for the project's clone to finish | |
  | `files` | Checks the attached files are there and readable | |
  | `compaction` | Compacts the thread first, when its last known use is at the threshold | |
  | `thread` | Creates the thread and its record | `threadId` |
  | `worktree` | Makes the thread's worktree again when it was removed (M3, S3-53); makes a new one, and runs its set-up where the agent waits for it (M4, S4-47) | For a removed one it comes first of all, as the files, the compaction and the session need the folder. For a new one it comes after `files` and before `thread`, so that the session begins in it, with `detail` `{job, branch, path}`; it ends `done` when the person starts the turn without waiting for the set-up (WORKTREE-SETUP-01). It is not sent for a worktree that is there, and one that fails ends the submission |
  | `git` | Waits for a Git action that changes the folder's files (M4, S4-30) | `detail` `{job}`. It comes before `checkpoint` and is not sent when none runs |
  | `checkpoint` | Saves a checkpoint of the project's files | |
  | `context` | Builds the repository context for the turn | `detail.files` |
  | `goal` | Stops the turn that runs, or waits for a compaction, where the harness keeps goals, and sets the goal the send carries (M4, S4-61, S4-62) | `detail` `{waitsFor}`, `turn` or `compaction`, while it waits. One that fails ends the submission: nothing was set |
  | `handOver` | Begins the session of another harness and hands it what was said (M4, S4-69) | It takes the place of `thread`, with `detail` `{entries, fit}` |
  | `turn` | Starts the turn | `turnId`, and the submission ends |

  A follow-up to a running turn has one step instead of `thread` to `turn`:

  | Step | What the server does | Ends with |
  |---|---|---|
  | `queue` | Puts the follow-up in the thread's queue | `detail.queuedSubmissionId`, and the submission ends |
  | `steer` | Sends the follow-up into the running turn | `turnId` of the running turn, and the submission ends |

  A `steer` step that ends `skipped` missed its turn, which had completed: the submission goes on as an ordinary send, from `thread` to `turn`, or with a `queue` step when another turn runs by then.

- **States:** per step: running / done / skipped / failed.
- **Data:** today's send steps in the window: the clone wait (WW-SEND-3), the file checks (WW-SEND-4), compaction first (WW-SEND-7), the thread and its record (WW-NEW-6, WW-NEW-8), the checkpoint (WW-SEND-12), the context packet (WW-SEND-11), the goal (WW-SEND-13), the turn (WW-SEND-19); S1-10a, S1-10b.
- **Rules:**
  - A step that does not apply is not sent: a General chat has no checkpoint and no context step.
  - `checkpoint` and `context` may run at the same time: the context is asked for while the checkpoint is made (LEDGER-PERF-45).
  - A `checkpoint` or `context` step that fails does not end the submission: the turn goes on without file restore, or without repository context, and the event's `detail.notice` says so.
  - Every event after the thread exists carries `threadId`.
  - A granted send with `startupProgress:true` can report `detail.startup` while its harness starts: on the running `thread` step of a new thread, or on the running `turn` step of an existing one before the turn id exists. Its values are `check`, `launch`, `initialize`, `authenticate`, `create`, `load`, `resume`, `servers` or `model`. Send only real operations as they begin and only to the sender; replace the one step's detail in a read. A warm session needs no launch. A failed load can be followed by a real fresh start. A stopped or ended step gets no later startup reports, and a window that did not ask gets none. From M4 `check` also stands on the first step while the server asks a WSL system or a linked computer whether it is there, with `environment`, its name (PROJECT-ENV-01).
  - A submission ends with exactly one of: the `turn`, `queue` or `steer` step done, or `trebell/submission/failed`.
  - A queued follow-up that later starts is a turn like any other: its frames come as the turn's, and the queue says it left (`thread/queue/changed`).
  - Events go only to the window that submitted.
  - `turn/started` for the submission's turn may come before the `turn` step's done event: the window matches them by the turn's id, or by its message's client id.
- **Example:** a new thread in a project:

  ```
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"thread","state":"running","atMs":1765350400010}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"thread","state":"done","threadId":"th-52","atMs":1765350400420}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"checkpoint","state":"running","threadId":"th-52","atMs":1765350400425}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"context","state":"running","threadId":"th-52","atMs":1765350400426}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"checkpoint","state":"done","threadId":"th-52","atMs":1765350400910}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"context","state":"done","threadId":"th-52","detail":{"files":14},"atMs":1765350401300}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"turn","state":"running","threadId":"th-52","atMs":1765350401305}}
  ← {"method":"turn/started","params":{"threadId":"th-52","turn":{"id":"tu-1","status":"inProgress","startedAt":1765350401,"startedAtMs":1765350401310,"model":"gpt-5.6","permissionProfile":"supervised","completedAt":null,"durationMs":null,"error":null,"items":[{"type":"userMessage","id":"user-tu-1","clientId":"c-21","content":[{"type":"text","text":"Add a test for the offsets"}]}]}}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"turn","state":"done","threadId":"th-52","turnId":"tu-1","atMs":1765350401380}}
  ```

  `turn/started` is today's frame, with the turn as stored (`src/agent-relay.mjs:2776`; `src/agent-thread-store.mjs:299-305`); the working line's clock counts from its `startedAtMs` (PRIN-THIN-01). A thread's status changes come as `thread/status/changed` (WIRE-PHASE-02 has an example).

  A checkpoint that fails:

  ```
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-2b07","step":"checkpoint","state":"failed","threadId":"th-52","detail":{"notice":"Could not save a checkpoint, so this turn's file changes cannot be put back."},"atMs":1765350400910}}
  ```

  A follow-up queued behind a running turn:

  ```
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-3c11","step":"queue","state":"running","threadId":"th-41","atMs":1765350420000}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-3c11","step":"queue","state":"done","threadId":"th-41","detail":{"queuedSubmissionId":"q-77e0"},"atMs":1765350420015}}
  ```

- **Checks:**
  - a. Given a new thread in a project, then the steps come in the table's order, each running and then done, with `checkpoint` and `context` allowed to interleave, and `context` done with `detail.files` equal to the fixture's 14.
  - b. Given a checkpoint scripted to fail, then its step is `failed` with a notice and the turn still starts.
  - c. Given a second window open, then it gets none of the submission's events.
- **Test hooks:** schema `submissionPhase`.
- **Sources:** WW-SEND-3, WW-SEND-4, WW-SEND-7, WW-SEND-11, WW-SEND-12, WW-SEND-19; LEDGER-PERF-45.

### WIRE-SUBMIT-03 `trebell/submission/cancel`

- **Milestone:** M1.
- **What is sent, and when:** Stop pressed while a submission is under way. A cancel before the server sends `turn/start` stops the submission: nothing more is done, and it ends with `trebell/submission/failed` (`reason` `cancelled`) with the draft. A cancel while `turn/start` is on its way waits for the harness to name the turn, stops it at once, and answers `interrupted` with the turn's id; the turn then ends stopped. A cancel once the turn exists answers `cancelled:false` with the turn's id, and the window sends `turn/interrupt` for it.
- **States:** cancelled before the turn / the turn stopped as it began / too late (the turn exists).
- **Data:** today the window's send waits as "on its way" and ends at a Stop pressed meanwhile (WW-SEND-10, WW-SEND-18; `ui/src/App.jsx:4433-4436`, `:4466`), and sends a Stop pressed meanwhile to the new turn (`interruptStoppedSend`, `:4384-4389`); S1-10a.
- **Rules:**
  - A thread the submission already created stays, with no turn; the draft goes back into its composer (LAYOUT-EMPTY-01).
  - One press of Stop leads to one cancel and at most one `turn/interrupt`.
  - A follow-up's submission ends as soon as it is queued or steered, so there is nothing left to cancel: a queued follow-up is taken out of the queue with `thread/queue/delete`, and Stop is the running turn's.
- **Example:**

  ```
  → {"id":41,"method":"trebell/submission/cancel","params":{"submissionId":"sub-1f9a"}}
  ← {"id":41,"result":{"cancelled":true}}
  ```

  While `turn/start` was on its way:

  ```
  ← {"id":41,"result":{"cancelled":true,"interrupted":true,"turnId":"tu-9"}}
  ```

  Too late:

  ```
  ← {"id":41,"result":{"cancelled":false,"turnId":"tu-9"}}
  ```

- **Checks:**
  - a. Given a checkpoint scripted to take 2 s, when the window cancels during it, then no `turn/start` reaches the relay and the submission fails with `cancelled` and the draft.
  - b. Given a turn that already started, when the window cancels, then the answer is `cancelled:false` with the turn's id, and the window sends one `turn/interrupt`.
  - c. Given a cancel while `turn/start` is on its way, then the answer is `interrupted` and the turn ends `cancelled`.
- **Test hooks:** schemas `cancelParams`, `cancelResult`.
- **Sources:** `ui/src/App.jsx:4384-4389`, `:4433-4436`, `:4466`; WW-SEND-10, WW-SEND-18, WW-SEND-22.

### WIRE-SUBMIT-04 `trebell/submission/failed`

- **Milestone:** M1.
- **What is sent, and when:** the end of a submission that did not start its turn: `{submissionId, threadId, reason, error:{code, message}, draft}`. `reason` is `cancelled` (the person stopped it), `refused` (the server would not start it) or `error` (a step failed). `error.code` names a refusal: `harness-switching`, `harness-not-supported`, `model-not-offered`, `turn-running` (a turn runs and the submit named no follow-up), `cannot-steer` (the harness cannot take a message into its running turn), `steer-refused` (the person stopped the turn, or it failed, before the message went in, or it had not started yet), `not-connected` (the harness is not running), `clone-failed`, `files-missing`, `files-unreadable`, `worktree-failed` (M3: the thread's worktree was removed and could not be made again; M4: a new one could not be made, or the set-up the agent waits for failed; `error.why` is `not-made`, `branch-gone` or `set-up`), `copy-asked` (M4: the folder holds the files of a pull request from a fork, and the person has not said yet whether its code may run), `goal-refused` (M4: `error.why` is a reason of GOAL-SET-01, with `error.goalSet` true when the goal stands and only its first turn did not begin), `goal-budget` (M4: the goal's budget is used up, GOAL-RUN-01), `background-runs` (M4: a hand-over would end what the first harness runs, with `error.entries`, AGENTS-HAND-01), `cannot-compare` (M4: no Git, no branch, or a harness that cannot, AGENTS-MODELS-01), `folder-gone` (M4: the thread's or the project's folder is not there; `error.why` is `folder`, `drive` or `no-access`, PROJECT-GONE-01), `environment-away` (M4: the WSL system or the linked computer did not take the thread; `error.why` is a code of PROJECT-ENV-01 or `off`), `recipe-gone`, `recipe-harness`, `recipe-model`, `recipe-tools`, `recipe-isolated` and `recipe-goal` (M4: a recipe that cannot be sent as it is, COMPOSER-RECIPE-01), `key-over` (M4: a key of the message is not kept any more, or its file could not be written, COMPOSER-SECRET-01), `not-yet` (a mode of a later milestone). `error.message` says what happened and what to do, in plain words. `draft` is the draft as submitted, or null for a window that only follows the submission (WIRE-SUBMIT-06).
- **States:** cancelled / refused / error.
- **Data:** today's send refusals and failure (WW-SEND-2, WW-SEND-26; `ui/src/App.jsx:4483-4495`); the file check names missing files (`POST /api/attachments/validate`, WW-SEND-4); S1-10a.
- **Rules:**
  - The draft goes back into the composer it came from: the thread's, when a thread exists (`threadId`), else the start screen's.
  - A missing or unreadable file is named in `error.files`, so the composer can mark it (04-composer).
  - The message never holds an internal id or a stack (PRIN-VOICE-01).
- **Example:**

  ```
  ← {"method":"trebell/submission/failed","params":{"submissionId":"sub-1f9a","threadId":"th-41","reason":"refused","error":{"code":"files-missing","message":"2 attached files are gone: log.txt and trace.json. Attach them again or remove them to send.","files":["log.txt","trace.json"]},"draft":{"text":"Add a test for the offsets","attachments":[{"path":"/trebell-home/attachments/3f2a/log.txt","name":"log.txt","mime":"text/plain","size":40960},{"path":"/trebell-home/attachments/3f2a/trace.json","name":"trace.json","mime":"application/json","size":1200}],"contextChips":[]}}}
  ```

- **Checks:**
  - a. Given an attached file deleted before the send, then the submission fails with `files-missing`, naming the file, and the composer holds the draft again.
  - b. Given `thread/start` scripted to fail, then the submission fails with `error`, `threadId` null, and the start screen holds the draft again.
  - c. Given a cancelled submission, then `reason` is `cancelled` and the draft equals the one submitted.
- **Test hooks:** schema `submissionFailed`.
- **Sources:** `ui/src/App.jsx:4483-4495`; WW-SEND-2, WW-SEND-4, WW-SEND-26; LEDGER-REC-1.

### WIRE-SUBMIT-05 `trebell/submission/read`

- **Milestone:** M1.
- **What is sent, and when:** after a reconnect the window asks how each of its submissions still on its way went: `running` with the step, `done` with the thread and the turn, or `failed` with the reason, the error and the draft.
- **States:** running / done / failed / unknown.
- **Data:** S1-10a.
- **Rules:**
  - The server keeps a submission's outcome until 10 minutes after it ends, or until the server stops.
  - Ids are long and random; a window may read any submission whose id it has. An id the server does not have answers the error -32602 with `data.reason` `no-submission`.
  - The window takes a read outcome as if its events had come.
  - For a running submit to another harness the returning window may also send the original `clientMessageId` with the submission id. If the sending socket closed and the replacement has the same send support, the remaining events follow that window. A plain read, a mismatch or a read while the sender is still present never changes the recipient.
- **Example:**

  ```
  → {"id":52,"method":"trebell/submission/read","params":{"submissionId":"sub-1f9a"}}
  ← {"id":52,"result":{"submissionId":"sub-1f9a","state":"done","threadId":"th-41","turnId":"tu-9","steps":[{"step":"checkpoint","state":"done"},{"step":"context","state":"done","detail":{"files":14}},{"step":"turn","state":"done"}]}}
  ```

  A submission the server no longer has (it ended more than 10 minutes ago, or the server restarted):

  ```
  → {"id":53,"method":"trebell/submission/read","params":{"submissionId":"sub-0d42"}}
  ← {"id":53,"error":{"code":-32602,"message":"This server has no submission sub-0d42.","data":{"reason":"no-submission"}}}
  ```

- **Checks:**
  - a. Given the socket dropped during a submission whose turn then started, when the window reconnects and reads it, then the answer is `done` with the turn's id, and the conversation shows the turn.
  - b. Given one that failed meanwhile, then the read gives the draft back, and the composer holds it.
  - c. Given an unknown id, then the answer is the error -32602 with `no-submission`.
- **Test hooks:** schemas `submissionReadParams`, `submissionReadResult`.
- **Sources:** WIRE-RESYNC-02.

### WIRE-SUBMIT-06 A message on its way, in another window

- **Milestone:** M2 (every harness, Trebell Native too).
- **What is sent, and when:** a window with `submit` on that opens a thread (WIRE-RESUME-01) while a submission to it is on its way, before its turn, gets `sending` with the answer: `{submissionId, clientMessageId, harness, model, permissionMode, draft, steps}`, `steps` as WIRE-SUBMIT-05 gives them. From then on it gets that submission's events (WIRE-SUBMIT-02, WIRE-SUBMIT-04) as the window that sent it does.
- **States:** no message on its way (`sending` absent) / one on its way.
- **Data:** `onItsWay` in `src/turn-submit.mjs`.
- **Rules:**
  - The message that opens the turn carries `clientMessageId` as its `clientId`, by which a window knows it as the one it shows.
  - The `draft` of `trebell/submission/failed` is null for a window that only follows. It goes to the window that sent the message, or, once that one is closed, to the first of the others. A read of a failed submission gives the draft by the same rule.
  - A queued follow-up has no `sending`: the queue shows it, also as the server starts it.
  - A window without `submit` gets none of this, and its answer is as before.
- **Example:**

  ```
  → {"id":47,"method":"trebell/thread/view","params":{"threadId":"th-52"}}
  ← {"id":47,"result":{"thread":{"id":"th-52","runtime":"muse","cwd":"H:/work/parser","name":"Port the parser","status":{"type":"idle","activeFlags":[]},"turns":[]},"sending":{"submissionId":"sub-77c2","clientMessageId":"c-31","harness":"muse","model":"muse-wonder-1.0","permissionMode":"supervised","draft":{"text":"Go on with the port","attachments":[],"contextChips":[]},"steps":[{"step":"compaction","state":"running"}]}}}
  ← {"method":"trebell/submission/phase","params":{"submissionId":"sub-77c2","step":"compaction","state":"done","atMs":1765350600000,"threadId":"th-52"}}
  ```

- **Checks:**
  - a. Given a message whose checkpoint is held, when another window opens its thread, then it reads the message with that step running, then gets the same events as the sender, and the turn's message carries the same client id.
  - b. Given that message stopped while its window is open, then that window has the draft and the other one `draft` null; given its window closed first, then the other one has it.
  - c. Given a classic window that opens the thread meanwhile, then its answer has no `sending`.
- **Test hooks:** schemas `sendOnItsWay`, `resumeResult`, `submissionFailed`.
- **Sources:** `tests/harness-sends.test.mjs`; CONV-MSG-01; LEDGER-CONV-70, LEDGER-CONV-71.

### WIRE-BACK-01 `trebell/thread/back`

- **Milestone:** M4.
- **What is sent, and when:** when the person goes back to before one of their messages, one request with `threadId`, `beforeTurnId` and `files` (whether the files go back too). The server does the whole act and answers once it is done: how many `turns` went, the `files` that were put back and those that stayed, the `undoId` under which the files are kept as they were, how many `helpers` were stopped and `notes` put back. `POST /api/workspace/changes/back` with that `undoId` brings back the files that went, but for one that was changed since, which its answer names (DIFF-BACK-01).
- **States:** going back / gone back / refused, with everything as it was.
- **Data:** S4-46 (CHECKPOINT-BACK-01).
- **Rules:**
  - It comes with the feature `submit`, and takes a thread of a harness the window was granted in `harnessSends` alone.
  - The error's `data.reason` is `turn-running`, `cannot`, `files`, `refused` or `no-turn`, `data.filesPutBack` says whether files that had gone back were put as they were, and `data.helpers` how many helpers were stopped by then.
  - The window waits 10 minutes for the answer, as for a turn's start (WIRE-SOCKET-01). The same request sent again, after a dropped connection or a reload, is answered with what came of the first, while that runs and for 10 minutes after.
  - While it runs, a submit to the thread waits for its end. Every window that shows the thread gets `thread/reverted` once, and then reads its turns again.
  - A classic window goes on with `thread/revert` and `POST /api/checkpoints/restore` as today.
- **Example** (a list for now: with its schemas, S4-46, it moves into a block, which the wire test then checks):
  - `→ {"id":70,"method":"trebell/thread/back","params":{"threadId":"th-41","beforeTurnId":"tu-7","files":true}}`
  - `← {"id":70,"error":{"code":-32000,"message":"Stop the running turn first.","data":{"reason":"turn-running","filesPutBack":false}}}`

- **Checks:**
  - a. Given two windows on one thread, when one goes back, then the other shows the shorter conversation without a press.
  - b. Given a submit that lands while it runs, then it starts after it, or is refused with the thread as it then is; it never lands in a turn that goes.
  - c. Given the socket dropped while it runs, when the window asks again for the same turn, then it gets the first request's answer and no more turns go.
- **Test hooks:** schemas to come with S4-46: `backParams`, `backResult`.
- **Sources:** `src/agent-relay.mjs:4181-4227`; CHECKPOINT-BACK-01; CONV-EDIT-01.

### WIRE-THREAD-01 `trebell/thread/fork`, `trebell/thread/fresh` and `trebell/thread/afterLimit`

- **Milestone:** M4.
- **What is sent, and when:** three acts of the person's on a thread, each one request. `trebell/thread/fork` makes a second thread from any turn that has ended. `trebell/thread/fresh` has the next message begin a session that knows nothing of the turns before it, or takes that back. `trebell/thread/afterLimit` says what is to happen when the usage limit that ended the thread's last turn resets.
- **States:** taken / refused, with nothing changed.
- **Data:** S4-110 (CONV-FORK-01, CONV-SIDE-01), S4-112 (CONV-FRESH-01), S4-111 (CONV-LIMIT-01).
- **Rules:**
  - They come with the feature `submit`, and take a thread of a harness the window was granted in `harnessSends` alone.
  - `fork`: `threadId`, `turnId` (null for the last turn that has ended), `kind`, `fork` or `side`, and `clientId`, the window's own for this press. It answers once the new thread can be opened: `threadId`, `turns`, and `by`, `harness` or `handed`. The same `clientId` sent again, as after a dropped connection, is answered with the thread it made. `data.reason` of a refusal is `no-turn`, `refused` or `not-connected`.
  - `fresh`: `threadId` and `on`. It is refused with `turn-running` while a turn runs and with `no-turn` where none has ended. Taking it back after a message went is refused with `used`.
  - `afterLimit`: `threadId`, `turnId` and `do`, `goOn`, `putAway` or null. It is refused with `no-limit` for a turn no limit ended or whose reset is not known, and with `not-last` for any turn but the last.
  - Every window that lists the thread gets its record in `trebell/threads/changed`, and one that shows it `trebell/thread/facts` with the thread's `from`, `forks`, `fresh` and `waits` as they then are.
  - A classic window goes on with `thread/fork` as today.
- **Example** (a list for now: with its schemas it moves into a block, which the wire test then checks):
  - `→ {"id":81,"method":"trebell/thread/fork","params":{"threadId":"th-41","turnId":"tu-7","kind":"fork","clientId":"fk-3"}}`
  - `← {"id":81,"result":{"threadId":"th-58","turns":3,"by":"harness"}}`
  - `→ {"id":84,"method":"trebell/thread/afterLimit","params":{"threadId":"th-41","turnId":"tu-9","do":"goOn"}}`
  - `← {"id":84,"result":{"waits":{"for":"limit","do":"goOn","untilMs":1766571600000,"tries":0}}}`
  - `← {"method":"trebell/thread/facts","params":{"threadId":"th-41","from":null,"forks":[{"threadId":"th-58","title":"Fix the parser (fork)","turnId":"tu-7"}],"fresh":[],"waits":null}}`

- **Checks:**
  - a. Given a fork asked for twice under one `clientId` after a dropped connection, then one thread was made.
  - b. Given two windows on a thread, when one asks for a fresh start, then the other shows the line without a press.
  - c. Given `afterLimit` for a turn that was carried on meanwhile, then it is refused with `not-last`.
- **Test hooks:** schemas to come with S4-110, S4-111 and S4-112: `forkParams`, `forkResult`, `freshParams`, `freshResult`, `afterLimitParams`, `threadWaits`, `threadFacts`.
- **Sources:** `src/agent-relay.mjs:3836-3872`; `src/codex-threads.mjs:683-695`; WIRE-BACK-01; WIRE-CONTINUE-01; WIRE-LIMIT-01.

### WIRE-AGENT-01 `trebell/thread/restartAgent` and `trebell/thread/freshSession`

- **Milestone:** M4.
- **What is sent, and when:** `restartAgent` ends the program behind a thread, so that its next message starts one anew that knows the conversation. `freshSession` begins a new session of the thread's harness behind the same thread, hands it what AGENTS-HAND-01 hands over, and sends the message of the turn that failed again.
- **States:** taken / refused, with nothing changed.
- **Data:** S4-144 (RECOVERY-HARNESS-01).
- **Rules:**
  - They come with the feature `submit`, and take a thread of a harness the window was granted in `harnessSends` alone.
  - `restartAgent`: `threadId` and `endBackground`. It is refused with `turn-running` while a turn runs, and with `background-runs` and the `entries` that would end, unless `endBackground` is true. It answers with the thread's `session`, `none`, and what it ended.
  - `freshSession`: `threadId`, `turnId`, the thread's last turn, and `why`, `refused` or `outgrown`. It is refused with `not-last` for any other turn and with `turn-running`. It answers at once with the new turn and `given`, `{entries, fit, summary}`, `summary` whether one is being written; until the session answers the turn has the phase `handover` (WIRE-PHASE-01), and a Stop then leaves the thread as it was. The same request sent again while that turn runs is answered with it.
  - Neither changes the thread's harness, profile, model, level, folder or goal. Every window that shows the thread gets the turn as any other.
  - For Trebell Native `restartAgent` has its MCP servers and settings read anew with the next turn, and changes nothing else of its request; `freshSession` is refused with `not-this-harness`.
- **Example** (a list for now: with its schemas, S4-144, it moves into a block, which the wire test then checks):
  - `→ {"id":86,"method":"trebell/thread/restartAgent","params":{"threadId":"th-41","endBackground":false}}`
  - `← {"id":86,"error":{"code":-32000,"message":"Claude Code still runs 2 things here.","data":{"reason":"background-runs","entries":["bg-7","bg-9"]}}}`
  - `→ {"id":87,"method":"trebell/thread/freshSession","params":{"threadId":"th-41","turnId":"tu-9","why":"outgrown"}}`
  - `← {"id":87,"result":{"turn":{"id":"tu-10","status":"inProgress"},"given":{"entries":61,"fit":42,"summary":true}}}`

- **Checks:**
  - a. Given a thread at rest, when `restartAgent` is sent twice, then both are answered with `none` and nothing starts.
  - b. Given `freshSession` sent twice under a dropped connection, then one session began and one message went.
  - c. Given a turn that runs, then both are refused with `turn-running`.
- **Test hooks:** schemas to come with S4-144: `restartAgentParams`, `freshSessionParams`, `freshSessionResult`.
- **Sources:** RECOVERY-HARNESS-01; AGENTS-HAND-01; WIRE-CONTINUE-01.

## Requests to the person and the agent's calls to the app

### WIRE-REQUEST-01 Which window answers, and with what

- **Milestone:** M1, M4 (the calls of the app's tools go to the desktop app itself; a page, a secret and a list of changes on a card).
- **What is sent, and when:** approvals (methods with `requestApproval` in them, `applyPatchApproval`, `execCommandApproval`), questions (`item/tool/requestUserInput`), forms (`mcpServer/elicitation/request`) and the agent's calls of Trebell's app tools (`item/tool/call`) come to a window as the server's requests, in the same shapes for both UIs. With `toolAccess` on, `item/tool/call` also carries the calling thread's access level, `trebellAccess:{permissionMode}`, from which the window decides whether the computer tools may use the mouse and keyboard (Full access only). A tool's answer is a result, `{contentItems, success}`, also when the tool failed.
- **States:** asked / answered / waiting for another window (the one asked has closed) / given up.
- **Data:** the turn's sender, requests and handover (`turnWindows`, `serverRequest` and the window's close in `src/agent-relay.mjs`); the choice of window and the access level on a call (`offer`, `src/window-requests.mjs`); the classic's answers and refusals (`ui/src/turn-support.js:42-107`; `ui/src/App.jsx:3240-3261`).
- **Rules:**
  - A request goes only to a window that answers its method: a window that said hello answers the methods its hello's `answers` names (WIRE-HELLO-01), a classic window every method.
  - A window gets no requests until `initialized`, even after the server answers its hello. With no ready window that answers the method, the request waits.
  - The ready window that sent the turn gets first choice if it answers the method. This is the sender of the submit, `turn/start` or queued message, not the window that opened the session or started the queue.
  - Otherwise the request goes to the newest ready window that answers the method. If a newer window is still in its handshake and has not declined the method, give it up to 250 ms to finish. More connections cannot extend that wait. A reconnect gets its waiting requests before its first read answer (WIRE-RESYNC-02).
  - A question names the item of the turn that keeps it (`itemId`, WIRE-SHAPE-02), and can say who asks (`trebellAsker`, REQUEST-ASKER-01), that nothing waits for it (`trebellOptional`, REQUEST-OPEN-01) and how many choices it wants (`minChoices`, `maxChoices`). An option answers with its `value` where it has one, else with its label, and can carry a `preview`.
  - If the holder closes, approvals, questions and forms are offered again under the same id. An app tool call already given to the window fails instead, since it may have run.
  - The server records one browser receipt from a hello window's answer, even without `toolAccess`. The classic window sends its own receipt before answering (WW-TOOL-6).
  - `trebell_source_control/link_pull_request` and `trebell_delegate` are answered by the server for the calling thread and never reach a window (S1-13).
  - From M4 the calls of the app's browser and computer tools of a turn that a window of the new UI sent go to the desktop app's main process and never to a window, so none of them ends with a window (S4-1, DESKTOP-TOOLS-01). A turn a classic window sent goes on as above.
  - On the agent socket a typed form answers `{action:"accept",content:{...},_meta:null}` with only the requested values. Decline and Cancel give `action:"decline"` and `action:"cancel"`, respectively, with `_meta:null`. For `_meta.trebell_source:"acp"` those two answers omit `content`; the others give `content:null`. A form carries the relay's `threadId`, not a thread guessed from a harness session (REQUEST-FORM-01). The checker accepts both negative shapes, but rejects any negative answer carrying form values (`tests/form-wire.test.mjs`).
  - On the same method a Claude Code permission question has `mode:"form"`, `requestedSchema:{type:"object",properties:{}}` and `_meta:{trebell_source:"claude",persist:["session"]}`. It still counts as `pending:"form"`. All four answers have `content:null`. Allow once gives `{action:"accept",content:null,_meta:null}`. Only Allow session gives `{action:"accept",content:null,_meta:{persist:"session"}}`. Decline and Cancel give `action:"decline"` and `action:"cancel"` with `_meta:null`. The session, not the window, remembers which server and message were allowed (REQUEST-FORM-01).
  - An approval carries what its card draws, the same for every harness: `command`, `trebellCommand`, `trebellFileChanges`, `trebellFileChangesMore` and `trebellAccess` (REQUEST-APPROVAL-01; `approvalParams`, `src/ui-protocol/requests.mjs`). A window works none of it out itself.
  - An approval is answered with `{decision}`. Where the request's `trebellRefusal` offers it, a refusal can carry `note`, words for the agent, and `stop:true`, which ends the turn. The server brings the note to the agent in the way its harness takes one (REQUEST-REFUSE-01; `approvalResult`, `src/ui-protocol/requests.mjs`).
  - A window refuses a request it does not answer with -32601 (WW-REQ-10). An app tool call no window answers fails after 5 minutes (`src/agent-relay.mjs:2976-2981`).
  - From M4 an approval can have `trebellPage`, `{"address","host","ends"}`, `ends` `itself` or `asks`, and `trebellCancel`, `true` where a third answer, `{"decision":"cancel"}`, is there (S4-129, REQUEST-APP-01). A window that did not say hello gets the elicitation it gets today.
  - From M4 an approval can have `trebellChanges`, a list of what would change, each with its `do`, what it is about, `now` and `ends` (S4-109, REQUEST-APPROVAL-01). A window that did not say hello gets the same as lines in `command`.
  - From M4 a question can have `trebellSecret`, `{"name","for","program"}`, and its answer `trebellFor`, `turn`, `hour` or `day` (S4-127, REQUEST-SECRET-01); and `trebellOutlived` `true` (S4-129, REQUEST-KEPT-01).
- **Example:**

  ```
  ← {"id":"agent-17","method":"item/tool/call","params":{"threadId":"th-52","turnId":"tu-3","callId":"call_c4","namespace":"trebell_computer","tool":"click","arguments":{"x":640,"y":320},"trebellAccess":{"permissionMode":"supervised"}}}
  → {"id":"agent-17","result":{"contentItems":[{"type":"inputText","text":"Desktop mouse and keyboard control requires Full access mode."}],"success":false}}
  ```

  A question (`src/agent-relay.mjs:3033-3046`) and a form (Native's, `:1469-1471`; a relay harness's, `:3050-3058`), each with an answer in today's shape (the question's, `ui/src/App.jsx:5005`; the form's, `ui/src/components/McpElicitationModal.jsx:100`). Which requests the new UI can answer is in 05-requests. An approval is in WIRE-RESYNC-02's example.

  ```
  ← {"id":"agent-18","method":"item/tool/requestUserInput","params":{"threadId":"th-41","turnId":"tu-7","itemId":"toolu_01","questions":[{"id":"q1","header":"Test runner","question":"Which runner should the new test use?","required":true,"allowMultiple":false,"options":[{"label":"node --test","description":"The runner the parser's tests use today"},{"label":"vitest","description":"","preview":"describe(\"parser\", ...)"}]}]}}
  → {"id":"agent-18","result":{"answers":{"q1":{"answers":["node --test"]}}}}
  ← {"id":"agent-19","method":"mcpServer/elicitation/request","params":{"threadId":"th-41","serverName":"tracker","message":"Which board should the issue go on?","requestedSchema":{"type":"object","properties":{"board":{"type":"string","enum":["parser","docs"]}},"required":["board"]},"_meta":{"trebell_source":"native","mcp_server_id":"mcp-3"}}}
  → {"id":"agent-19","result":{"action":"accept","content":{"board":"parser"},"_meta":null}}
  ```

- **Checks:**
  - a. Given a Native thread whose turn window A sent and window B open too, then the turn's approval goes to A; when A closes, it shows in B with the same id.
  - b. Given a session started from window A and a later turn sent from window B, then that turn's approval goes to B.
  - c. Given the example's computer click from a Supervised thread, then the window answers `success:false` with the Full access reason, whatever its composer shows. This checks the window's own refusal. Trebell Native refuses such a click before dispatch.
  - d. Given a Native call of `link_pull_request`, then no window gets a request for it, and the link is the calling thread's.
  - e. Given a classic window and a window whose hello names no `item/tool/requestUserInput`, when a question comes of a session the second window started, then the question goes to the classic window.
  - f. Given only that second window open, then the question waits; when a classic window connects, it gets the question once its `initialized` comes, under the same id.
  - g. Given a window that has sent `initialize` and a hello naming `item/tool/requestApproval`, when an approval waits, then that window gets none until it sends `initialized`.
  - h. Given a reconnect that takes approvals and a newer classic window that never finishes its handshake, then the reconnect gets the same approval id before the answer to its first `thread/resume`.
  - i. Given a typed ACP form with an unrelated harness thread id, when its original window closes, then the viewer gets the same request with the relay's thread id. Its one typed answer reaches the asking session.
- **Test hooks:** schemas `toolCallParams`, `toolCallResult`; the e2e bridge stub records each browser and computer call and its answer. The scripted ACP session records the actual answer to `session/elicitation`.
- **Sources:** `src/agent-relay.mjs:1396-1413`, `:1507-1521`, `:2972-2986`, `:3078-3088`; as of `d6177073`, the routing by method and the handshake (`takes`, `holderFor` and `askAgain`, `src/agent-relay.mjs:944-959`; `:3111`, `:3116-3120`; `takesRequest`, `src/window-hello.mjs:44-46`); `ui/src/turn-support.js:42-107`; WW-REQ-5, WW-TOOL-8, WW-TOOL-12, WW-TOOL-16.

## The thread feed

### WIRE-FEED-01 `trebell/threads/list`

- **Milestone:** M1.
- **What is sent, and when:** the window asks for the list of threads once it is ready, and again after a reconnect. The answer holds one record per stored thread of every harness (WIRE-FEED-03), newest activity first (by `activityAtMs`; threads with the same time by id, descending), and the feed's position, `seq`.
- **States:** loading / listed / more pages (`nextCursor`).
- **Data:** the thread catalog across harnesses (`threadMetaCatalogPage`, `src/trebell-state.mjs:519-525`, served as `GET /api/thread-meta?view=catalog`, `src/gui-server.mjs:2931-2937`; its fields, `src/sqlite-state-collections.mjs:41-46`), whose own order is the meta record's `updatedAt` (`src/sqlite-state-collections.mjs:141-149`), which every write to the record moves (`src/trebell-state.mjs:506-508`), so the feed does not take its order from it; the relay's threads, listed by their own last-update time (`src/agent-thread-store.mjs:251-253`), the time the classic's list orders by too (`ui/src/thread-catalog.js:131`); today `thread/list` lists only the active harness's threads (`src/agent-relay.mjs:2303`); S1-11.
- **Rules:**
  - Archived threads are left out unless the window asks with `archived:true`.
  - A page holds up to `limit` records, 200 unless asked otherwise, at most 500.
  - From M4 a window with `threadFacts` gets `sections` with the first page: the person's own sections in their order, each `{id, name, icon, colour, top}` (SIDEBAR-SECTIONS-01, S4-103).
  - The order is the threads' activity (`activityAtMs`, WIRE-FEED-03), the order the classic's list shows. A write to a thread's meta record (a seen time, a pin, a snooze, a pull request link) never moves a thread.
  - `seq` is the feed's position when the page was built: a `trebell/threads/changed` with a higher `seq` is newer.
  - A record that changes while the window reads the pages comes in a changed frame (WIRE-FEED-02), so a thread that moves between pages is never lost.
  - A cursor is opaque to the window. It includes the time the server built the page. On the next read the server also sends changes for threads that moved ahead of the pages already read. Follow valid pages to the end, not to a fixed page count.
- **Example:**

  ```
  → {"id":4,"method":"trebell/threads/list","params":{"limit":200}}
  ← {"id":4,"result":{"threads":[{"id":"th-41","harness":"native","runtimeInstanceId":"native-default","title":"Fix the parser's offsets","project":{"path":"H:/work/parser","environmentId":null},"section":{"kind":"active","name":null},"snoozedUntil":null,"archived":false,"parentThreadId":null,"run":"idle","pending":null,"lastError":null,"unseen":"finished","attention":null,"activityAtMs":1765350184000,"pullRequests":[],"seq":4410}],"nextCursor":null,"seq":4410}}
  ```

- **Checks:**
  - a. Given stored threads of Native, Claude Code and Codex, when Native is the active harness, then the list holds all three, each with its harness.
  - b. Given 450 threads and a limit of 200, then three pages list them all, each once.
  - c. Given threads A, B and C whose last turns ended in that order, when B is pinned and then seen, then the list still reads C, B, A.
  - d. Given 450 threads read in pages of 200, when a thread of the second page has a turn end before the window reads that page, then a changed frame brings its record, and the window holds every thread once.
- **Test hooks:** schemas `threadsListParams`, `threadsListResult`.
- **Sources:** `src/trebell-state.mjs:506-525`; `src/sqlite-state-collections.mjs:141-149`; `src/gui-server.mjs:2931-2937`; `src/agent-relay.mjs:2303`; `ui/src/thread-catalog.js:131`; LEDGER-THREAD-15, LEDGER-THREAD-44.

### WIRE-FEED-02 `trebell/threads/changed`

- **Milestone:** M1.
- **What is sent, and when:** to each timeline window with `threadFeed` on, whenever a thread's record changes: a turn starts or ends, a request starts or stops waiting on the person, an error, a change of title, section, snooze, archive or pull request, a seen mark. The frame holds each changed record whole, the threads deleted, and the feed's new `seq`. Records of several threads may come in one frame, at most one frame every 100 ms.
- **States:** none of its own.
- **Data:** the events the record follows: `thread/status/changed` (`src/agent-relay.mjs:2008`, `:1937`), the waiting requests (`src/agent-relay.mjs:933-939`), the record's writes (`POST /api/thread-meta`, `src/gui-server.mjs:2931-2944`), names (`thread/name/set`, `src/agent-relay.mjs:2400`); S1-11.
- **Rules:**
  - Streamed text never changes a record.
  - From M4 the frame has `sections`, all of them in their order, when one of the person's own was made, changed, moved or taken away, for a window with `threadFacts` (S4-103).
  - A rewind (`thread/reverted`) removes turns. Report the new last turn's error, unseen mark and attention event, even when that clears them.
  - The window keeps, for each thread, the record with the highest `seq`.
  - An `attention` id (WIRE-FEED-03) that first comes in a changed frame is a new event: the window asks for a notification for it once (PRIN-ATTENTION-01). Ids already in the list's answer are old and are not notified.
- **Example:**

  ```
  ← {"method":"trebell/threads/changed","params":{"seq":4411,"threads":[{"id":"th-41","harness":"native","runtimeInstanceId":"native-default","title":"Fix the parser's offsets","project":{"path":"H:/work/parser","environmentId":null},"section":{"kind":"active","name":null},"snoozedUntil":null,"archived":false,"parentThreadId":null,"run":"working","pending":"approval","lastError":null,"unseen":null,"attention":{"id":"th-41:tu-9:approval:1","kind":"needs-you","atMs":1765350402000},"activityAtMs":1765350401000,"pullRequests":[{"number":42,"url":"https://github.com/acme/parser/pull/42","state":"open"}],"seq":4411}],"removed":[]}}
  ```

  A rename (`thread/name/set`, `src/agent-relay.mjs:2400-2402`): every window gets `thread/name/updated` as today, timeline windows the changed record too. The answer's thread is shortened here: a classic window gets the stored thread, as today, and a timeline window the thread in the timeline shape (WIRE-SHAPE-01; `timelineRead`, `src/window-hello.mjs:82-91` as of `d6177073`), so a turn a restart cut off reads `cancelled` in it.

  ```
  → {"id":61,"method":"thread/name/set","params":{"threadId":"th-41","name":"Fix offsets"}}
  ← {"method":"thread/name/updated","params":{"threadId":"th-41","name":"Fix offsets"}}
  ← {"id":61,"result":{"thread":{"id":"th-41","runtime":"native","cwd":"H:/work/parser","name":"Fix offsets","updatedAt":1765350410,"status":{"type":"active","activeFlags":[]},"archived":false,"section":null}}}
  ← {"method":"trebell/threads/changed","params":{"seq":4412,"threads":[{"id":"th-41","harness":"native","runtimeInstanceId":"native-default","title":"Fix offsets","project":{"path":"H:/work/parser","environmentId":null},"section":{"kind":"active","name":null},"snoozedUntil":null,"archived":false,"parentThreadId":null,"run":"working","pending":"approval","lastError":null,"unseen":null,"attention":{"id":"th-41:tu-9:approval:1","kind":"needs-you","atMs":1765350402000},"activityAtMs":1765350410000,"pullRequests":[{"number":42,"url":"https://github.com/acme/parser/pull/42","state":"open"}],"seq":4412}],"removed":[]}}
  ```

- **Checks:**
  - a. Given a Native turn that asks for an approval, then a changed frame comes with `pending` `approval` and a new `attention` id, and when the approval is answered, one with `pending` null.
  - b. Given a reply streaming 32 deltas a second, then no changed frame comes for its text.
  - c. Given a classic window, then it gets no `trebell/threads/changed`.
  - d. Given a thread with a turn a restart cut off, when a timeline window renames it, then the answer's thread gives that turn `cancelled`; a classic window's rename of it answers with the stored thread, as before.
- **Test hooks:** schema `threadsChanged`.
- **Sources:** `src/agent-relay.mjs:933-939`, `:1937`, `:2008`; PRIN-ATTENTION-01.

### WIRE-FEED-03 The thread record

- **Milestone:** M1, M4 (the fields for a window with `threadFacts`).
- **What is sent, and when:** one compact record per thread, the same in the list and in changed frames:

  | Field | What it says | Where it comes from |
  |---|---|---|
  | `id`, `harness`, `runtimeInstanceId` | The thread and its harness and profile | the catalog's `runtime` and `runtimeInstanceId` (`src/sqlite-state-collections.mjs:46`) |
  | `title` | The thread's name, else its preview | the relay's `name` and `preview` (`src/agent-thread-store.mjs:263-268`), else the catalog's copy of the listed thread |
  | `project` | `{path, environmentId}`, or null for a General chat | the catalog's `cwd`, `environmentId` and `projectless` |
  | `section` | `{kind, name}`, `kind` one of `pinned`, `general`, `active`, `snoozed`, `settled`, `named`; from M4 also `id`, for a section of the person's own, and `sinceMs`, since when the thread is in it | the thread's section (`src/agent-thread-store.mjs:268`), by the classic's rule: no section is General for a thread with no project and Active otherwise (`ui/src/thread-sidebar-groups.js:40-46`) |
  | `snoozedUntil`, `archived`, `parentThreadId` | As named. From M4 `snoozedUntil` is null for a thread in Snoozed that has no end (SIDEBAR-SNOOZE-01) | the catalog |
  | `run` | `idle`, `starting` (a submission under way), `working`, `stopping` | the thread's status (`src/agent-relay.mjs:2008`, `:1937`), submissions (S1-10a), the stopping phase (WIRE-PHASE-02) |
  | `activeTurnId` | Optional, only a working Native turn whose id is known. Never a pending submission or a stopped turn. | Same last-turn read as the record (`src/thread-feed.mjs`, `recordOf`) |
  | `pending` | null, `approval`, `question` or `form`: what waits on the person | the requests waiting (`src/agent-relay.mjs:933-939`) |
  | `lastError` | `{message, atMs}` of the last turn's failure, until the next turn starts | the turn's `error` (`src/agent-thread-store.mjs:341-347`) |
  | `unseen` | null, `finished` or `failed`: the thread's last turn completed (`finished`) or failed (`failed`) after the thread was last seen in the new UI (WIRE-FEED-04). A thread never seen there counts as seen at the feed's baseline, the moment the server first answered `trebell/threads/list` on this Trebell home. From M4 also `unread`, which the person put there and which goes like the two others (SIDEBAR-MENU-01, S4-104); a window without `threadFacts` gets `finished` in its place | the last turn's status and its end to the millisecond, its `startedAtMs` plus its `durationMs` (`src/agent-thread-store.mjs:13-17`, `:341-348`); the seen times and the baseline (S1-11) |
  | `attention` | `{id, kind, atMs}`: the latest event that calls the person, `kind` one of `needs-you`, `finished`, `failed`; a new event has a new id. From M4 also `what`, which of the events of DESKTOP-NOTIFY-01's table it is, and `facts`, what its words name | S1-11; S4-5 |
  | `activityAtMs` | When the thread last had activity, which orders the feed | the thread's own last-update time as its harness lists it, in ms: the relay's stored `updatedAt`, which a send, turn start, stored item, turn end, rename, `thread/settings/update`, Native compaction or `thread/tools/ensure` moves, but a move between sections does not (`src/agent-thread-store.mjs:285-287`, `:305`, `:339`, `:348`); for a thread the relay does not hold (Codex), the `updatedAt` of the catalog's copy of the listed thread (`threadSnapshot`, `src/thread-snapshot.mjs:9`) |
  | `pullRequests` | `{number, url, state}` of the linked pull requests and the branch's; from M4 also `key`, `title` and `by`, who linked it: `person`, `agent`, `git`, `itself` or `stack`, null for the branch's alone | the catalog's `linkedPullRequests` and `branchPullRequest`; S4-108 (SIDEBAR-LINKS-01) |
  | `folder` | M4: where the thread works, `{path, branch, worktree}`, the branch as of its last turn; `setUp`, how its worktree's set-up stands, until that is done; `gone`, `{atMs, by, branch}`, while its worktree is not there, `branch` saying whether its branch still is; for a project's own folder that is not there its `by` is `folder`, with `why`, `folder`, `drive` or `no-access` (PROJECT-GONE-01, S4-100); `branches`, how many the ones that count differ in, for a project with several repositories (PROJECT-REPOS-01, S4-101); null in a General chat | the thread's folder, the state its last turn ended with, and its worktree (S4-45, S4-47) |
  | `issues` | M4: the issues linked to it, by their keys | the thread's record (S4-44) |
  | `goal` | M4: null, or `{"state","why"}`, `state` one of `works`, `kept`, `waits`, `paused`, `blocked`, `met` | the thread's goal (S4-60, GOAL-RUN-01) |
  | `helpers` | M4: null, or `{"works","waits","failed","done"}`, how many | its helpers' records (S4-60, AGENTS-LIST-01) |
  | `background` | M4: null, or `{"runs","servers"}`, how many | what runs on after its turn (S4-60, AGENTS-BACKGROUND-01) |
  | `checks` | M4: null, or `{"state","id"}` of the last turn that has any | its checks (S4-60, GOAL-CHECKS-01) |
  | `waits` | M4: null, or `{"for","untilMs"}`, `for` one of `background`, `plan` (the last turn proposed one nobody has answered, S4-104, CONV-PROPOSAL-01) and `limit`, while no turn runs; for `limit` also `do` and `tries` | AGENTS-TAB-01, CONV-LIMIT-01, SIDEBAR-ROW-01 |
  | `from` | M4: what it belongs to or came from: `{kind, threadId, turnId}`, `kind` one of `fork`, `helper`, `side`; `{kind:"comparison", comparisonId}`; `{kind:"task", taskId}`; null for none | the thread's record (S4-110) |
  | `own`, `place` | M4: the ID of the person's own section it belongs to, also while it is pinned, snoozed or settled, or null; and null, or the number that is the place the person gave it in its section, in the scale of `activityAtMs` | the thread's record (S4-103, SIDEBAR-SECTIONS-01) |
  | `runSinceMs` | M4: since when its turn runs; null while none does | the running turn's start (S4-104, SIDEBAR-ROW-01) |
  | `wokeAtMs` | M4: when it came back from a snooze, until it was seen; else null | the thread's record (S4-104, S4-106) |
  | `private`, `stays` | M4: true for a thread the person marked as private, or as one that quiet threads settle without; else false | the thread's record (S4-104; SIDEBAR-PRIVATE-01, SIDEBAR-AWAY-01) |
  | `moves` | M4: null, or `{"to":{"id","name"},"undoId"}` while it waits for its turn to end to go on in another project, `to` null for a General chat | S4-100 (PROJECT-MOVE-01) |
  | `createdAtMs`, `archivedAtMs` | M4: when it began; since when it is archived, or null | the thread's record (S4-107, SIDEBAR-ALL-01) |
  | `seq` | The feed's position when the record last changed | S1-11 |

- **States:** run: idle / starting / working / stopping; pending: none / approval / question / form; unseen: none / finished / failed, from M4 also unread.
- **Data:** the catalog (`threadMetaCatalogProjection`, `src/sqlite-state-collections.mjs:41-46`); the relay's stored threads and turns (`src/agent-thread-store.mjs:263-348`); the requests waiting (`src/agent-relay.mjs:933-939`); and what S1-11 adds: the submissions' runs, the attention ids, `seq`, the seen times and the feed's baseline. Each row of the table names its own.
- **Rules:**
  - The server works out every field; the window shows them as they come and works none of them out itself (PRIN-THIN-01).
  - `activityAtMs` is never the meta record's own `updatedAt`, which every write to that record moves (`src/trebell-state.mjs:508`).
  - The feed's baseline is stored once, the first time the server answers `trebell/threads/list` on a Trebell home, and never moves (S1-11). So the threads whose last turns ended before the person first opened the new UI carry no mark, and a thread that has never shown in the new UI is unseen only for a turn that ended after the baseline.
  - A stopped turn (`cancelled`) leaves no `unseen` mark: the person ended it.
  - A `progressWake` (a Monitor update while work continues) reads working while running. Once it ends, `unseen`, `lastError` and `attention` are those of the preceding visible turn.
  - A Codex thread's `run` comes from Codex's status as the GUI server sees it (S1-11); until it has seen one, `idle`.
  - A snoozed or archived thread's `attention` events have `kind` set as usual, but the window never notifies for them (PRIN-ATTENTION-01).
  - `folder`, `issues` and every other field that is marked M4 here, what M4 adds to `section`, `unseen`, `attention` and `pullRequests` among them, go only to a window that took `threadFacts`, so that a window of an earlier step gets the record it knows.
  - From M4 `harness` is that of the thread's last stretch (AGENTS-HAND-01), and turns that follow each other by themselves, as a goal's, move `unseen` and `attention` once, with the last of them (AGENTS-BEGAN-01). While helpers of its harness go on after its reply the thread counts as not finished: neither moves until the last is done (AGENTS-LIST-01).
- **Example:** in WIRE-FEED-01 and WIRE-FEED-02.
- **Checks:**
  - a. Given a thread with no section and no project, then `section.kind` is `general`; given one with a project, `active`; given one in a section named "Snoozed", `snoozed`.
  - b. Given a turn that fails while the thread is not shown, then `unseen` is `failed` and `lastError` holds its message; once the thread is seen, `unseen` is null.
  - c. Given a Native turn running, `run` is `working` and both the list and the changed frame name its `activeTurnId`. A Stop before resume uses this id only on the current connection. The server rejects a stale id before interrupting anything. Once Stop is taken the record reads `stopping`, then `idle` at the end, without the working id.
  - d. Given a Trebell home with threads whose last turns completed or failed before the server first answered `trebell/threads/list`, when the new UI lists the feed for the first time, then no record has an `unseen` mark; when one of those threads then completes a turn while the new UI shows another thread, then its record says `unseen` `finished`.
  - e. Given a thread whose record says `unseen` `finished`, when a classic window opens it and shows its turns, then its record still says `unseen` `finished` (WIRE-FEED-04's accepted mismatch); when the new UI then shows it in a focused window, `unseen` becomes null.
  - f. Given a turn stopped with Stop while its thread is not shown, then the thread's record has no `unseen` mark.
- **Test hooks:** schema `threadRecord`; `data-tb="sidebar.row"` with `data-tb-state` (02-sidebar).
- **Sources:** `src/sqlite-state-collections.mjs:41-46`; `src/agent-thread-store.mjs:13-17`, `:263-348`; `src/thread-snapshot.mjs:9`; `ui/src/thread-sidebar-groups.js:40-46`.

### WIRE-FEED-04 `trebell/thread/seen`

- **Milestone:** M1.
- **What is sent, and when:** the window says a thread has been seen when the thread shows in a visible, focused window while its record says `unseen` (its last turn ended after it was last seen), and again when a turn ends while it shows. The server keeps the time it takes the write as the thread's seen time, in a store of its own apart from the thread's meta record (S1-11), and sends the record, with `unseen` null, to every timeline window.
- **States:** unseen / seen.
- **Data:** the seen times and the feed's baseline (S1-11). The thread's meta record is left alone: its one write today, `updateThreadMeta` (`src/trebell-state.mjs:506-517`, also behind `POST /api/thread-meta`, `src/gui-server.mjs:2938-2943`), stamps `updatedAt` on any change (`:508`), and that time orders the catalog (`src/sqlite-state-collections.mjs:141-149`; `src/trebell-state.mjs:519-525`) that `/api/state` gives the classic its newest 250 threads from (`src/gui-server.mjs:2344`), that the classic pages by (`ui/src/thread-history-paging.js:247`) and that its catalog merge reads (`ui/src/thread-catalog.js:92`).
- **Rules:**
  - A thread is not seen while the window is hidden or not focused.
  - A thread whose record has no `unseen` mark is not reported again.
  - From M4 a thread the person marked as unread has `unseen` `unread` until it is seen, and one marked while it shows is reported as seen only once it was left and opened again (`trebell/threads/do` with `unread`, WIRE-LIST-01).
  - The seen write changes nothing a classic window reads: the thread's meta record keeps every field, so its `updatedAt` stays and so does its place in the catalog's order, and `/api/state` and `/api/thread-meta` answer as before. It is never made through `updateThreadMeta` or `POST /api/thread-meta`.
  - A view in a classic window is not a view in the new UI: the classic reports none, so a thread read only there keeps its `unseen` mark in the new UI until it shows there. This is an accepted mismatch while both UIs are in use, to be looked at again with the switch to the new UI (M5).
  - A thread the server does not have answers the error -32602 with `data.reason` `no-thread`.
- **Example:**

  ```
  → {"id":60,"method":"trebell/thread/seen","params":{"threadId":"th-41"}}
  ← {"id":60,"result":{"ok":true}}
  → {"id":62,"method":"trebell/thread/seen","params":{"threadId":"th-99"}}
  ← {"id":62,"error":{"code":-32602,"message":"This server has no thread th-99.","data":{"reason":"no-thread"}}}
  ```

- **Checks:**
  - a. Given a thread whose turn finished while another thread showed, when the person opens it in a focused window, then `trebell/thread/seen` is sent once, and every timeline window gets its record with `unseen` null.
  - b. Given the window hidden when a turn of the shown thread ends, then nothing is sent until the window shows again.
  - c. Given a thread with no `unseen` mark, when the person opens it, then no `trebell/thread/seen` is sent.
  - d. Given threads A, B and C in the catalog, A's meta record written last, when `trebell/thread/seen` is sent for C, then `GET /api/state` and every page of `GET /api/thread-meta?view=catalog` answer byte for byte as before, C's meta record keeps its `updatedAt`, and the feed's order is unchanged; with the SQLite store and with the JSON one.
- **Test hooks:** schemas `threadSeenParams`, `threadSeenResult`.
- **Sources:** `src/trebell-state.mjs:506-525`; `src/sqlite-state-collections.mjs:141-149`; `src/gui-server.mjs:2344`, `:2938-2943`; `ui/src/thread-history-paging.js:247`; `ui/src/thread-catalog.js:92`.

## History

### WIRE-HISTORY-01 Pages of whole turns

- **Milestone:** M1 (whole turns), M4 (lighter pages, S4-4).
- **What is sent, and when:** after the resume, the window reads the thread's turns with `thread/turns/list`, newest first, 20 a page, whole (`itemsView:"full"`), in the timeline shape, and the next page with `nextCursor` as the person scrolls up. A page that holds the running turn gives it as the resume did, with its work so far.
- **States:** first page / more pages / all loaded / a page failed.
- **Data:** turn pages and their cursors (`paginateAgentThreadTurns`, `src/agent-relay.mjs:658-673`; the item views, `:480-486`; the method, `:2391-2394`); the store reads and parses the whole thread before it pages (`src/agent-thread-store.mjs:145-156`), which S4-4 changes.
- **Rules:**
  - A cursor the server no longer knows answers the error -32602, and the window reads the thread again from its resume.
  - A page that fails says so where it would show, with Retry, and the conversation stays (LEDGER-CONV-9).
  - From M4 a window with `foldedTurns` asks for `itemsView` `folded`, 20 turns first and 50 a page after that (S4-4, PERF-P8). Each turn then has the items that stay in view after the fold (CONV-FOLD-02), `steps` `{count, failed, bytes}` for its line, its `changes` (WIRE-CHANGES-01), and `itemsView` `folded`. A turn that runs, and the newest one while it is a stopped one, come whole.
  - `trebell/turn/read` `{threadId, turnId}` answers one turn whole, each output over 4 KB cut to its first and last lines with `cut` `{bytes, shown}`; `trebell/item/read` gives such an output in full. A turn the thread does not have is refused with -32602 and `data.reason` `no-turn`. Its item ids and their order are those of a whole page.
  - Both work for every harness; Codex's turns the server folds as it hands them on. Any other window, a classic one too, gets whole turns as today.
  - From M4 a request can name `around`, a turn, in place of a cursor (S4-88, FIND-BAR-01). The page then holds that turn and the ones on both sides of it, `limit` in all, in the order asked for, and says `around`, `before` and `after`: how many turns of the thread lie before its first one and after its last. Its two cursors go on from its ends. It works for every harness; Codex's pages the server reads itself until it has the turn. A turn that is not in the thread any more is refused with -32602 and `data.reason` `no-turn`.
- **Example:**

  ```
  → {"id":13,"method":"thread/turns/list","params":{"threadId":"th-41","limit":20,"sortDirection":"desc","itemsView":"full"}}
  ← {"id":13,"result":{"data":[{"id":"tu-7","status":"completed","startedAt":1765350000,"startedAtMs":1765350000120,"completedAt":1765350184,"durationMs":184310,"error":null,"model":"gpt-5.6","itemsView":"full","items":[{"type":"userMessage","id":"user-tu-7","clientId":"c-19","content":[{"type":"text","text":"Fix the offsets in the parser's errors"}]}]}],"nextCursor":"agent-turn-v1:dHUtNg","backwardsCursor":"agent-turn-v1:dHUtNw"}}
  ```

- **Checks:**
  - a. Given a thread of 45 turns, when it opens and the person scrolls to its start, then three pages load, each turn once, in order.
  - b. Given a cursor the server no longer knows, then the window reads the thread again and shows it whole.
  - c. (M4) Given one thread read once in whole pages and once in folded ones, then the folded turns' items are those of the whole ones that stay in view, each `steps` counts the others, and `trebell/turn/read` of each gives the whole turn back, but for outputs that are cut.
- **Test hooks:** schemas `turnsListParams`, `turnsListResult`; to come with S4-4: `turnReadParams`, `turnReadResult`, `turnSteps`.
- **Sources:** `src/agent-relay.mjs:480-486`, `:658-673`, `:2391-2394`; `src/agent-thread-store.mjs:145-156`; LEDGER-CONV-8, LEDGER-CONV-9.

## Living beside the classic UI

### WIRE-COEXIST-01 Browser storage

- **Milestone:** M1.
- **What is sent, and when:** both UIs load from one origin and so share the browser's storage. Every key the new UI writes starts with `trebell-next:`; for example `trebell-next:appearance` (read by the page's first-frame script), `trebell-next:layout` (LAYOUT-SIZE-01), `trebell-next:panel` (LAYOUT-PANEL-01) and `trebell-next:drafts` (drafts per thread and per draft, with their files and chips). From M3 also:
  - `trebell-next:settings`, in session storage: the section of Settings open last (SETTINGS-WINDOW-01).
  - `trebell-next:update`: the version whose notice was dismissed (SETTINGS-ABOUT-01).
  - `trebell-next:usage`, `{"time","place","unit","hidden","table"}` (USAGE-WINDOW-01), with `budgetSaid` (USAGE-BUDGET-01).
  - `trebell-next:appearance` in SETTINGS-LOOK-01's form, which holds the look's colours and fonts; the older form, `{"mode","theme"}`, is still read.
  - `trebell-next:composer`: `lastModel` holds Trebell Native's for each provider, as `native:<provider>`; an older `native` is read as that of the provider picked in Settings. `lastNative`, `{"provider":"anthropic","picked":"openai"}`, is the provider of the model last used with Trebell Native and the one that was picked in Settings then. While Settings still has that pick, a new draft goes to `provider`; once it has another, to that one (PROVIDER-START-01).
  From M4 also:
  - `trebell-next:panel` in local storage: what the right panel shows for each thread and each project, `{"v":2,"last","threads","projects"}`, with `git` in a record for what Git keeps of it, 512 KB at most, so that `trebell-next:drafts` always finds room (PANEL-MEMORY-01). In session storage the same name goes on holding this window's `{"state","tab"}`.
  - `trebell-next:layout` gains `panelList`, `{"width":240,"hidden":[]}` (PANEL-ROOM-01).
  - `trebell-next:sidebar` gains `only`, the projects the list is narrowed to, each `local|<path>` or `<environment>|<path>`, and `general` for General chats (SIDEBAR-VIEW-01).
  - `trebell-next:searches` in local storage: the last searches of the list, `[{"words","atMs"}]`, 20 at most (SIDEBAR-SEARCH-01).
  - `trebell-next:typed`, a database of the browser (IndexedDB) and not a key: words typed and not saved or sent, one record for each thing they are about (PANEL-MEMORY-01).
  - `trebell-next:pages` in local storage: the pages looked at last in each project, `{"v":1,"projects":{"local|H:/work/parser":[{"address","title","atMs","times"}]}}`, 256 KB at most (BROWSER-ADDRESS-01).
  - `trebell-next:terminal` in local storage: what each thread's drawer and the panel's Terminal tab show, `{"v":1,"threads","projects"}`, 128 KB at most, kept and forgotten as `trebell-next:panel` (TERMINAL-DRAWER-01).
  - `trebell-next:palette` in local storage: what was run in the palette last, `{"v":1,"used":[{"id","atMs"}]}`, 100 entries (PALETTE-RANK-01).
  - `trebell-next:back` in session storage: this window's steps for Back and Forward, and the threads it showed last, `{"v":1,"at","steps","recent"}` (KEYS-BACK-01, KEYS-SWITCH-01). It never reads or writes the classic's `trebell-navigation-v1`.
  - `trebell-next:alerts` in local storage, in a browser without the desktop app: `{"on":true}` once the person allowed this browser's alerts (DESKTOP-NOTIFY-01).
  - `trebell-next:drafts` keeps what each file and chip says of itself (`about`) and where names, skills and keys stand in the words, never a key's value (COMPOSER-DRAFT-01, COMPOSER-SECRET-01).
- **States:** first run (no key of its own yet) / running.
- **Data:** the classic's keys: `trebell-appearance-v1` (`ui/src/App.jsx:372`, written at `:2037`, read before the styles load at `ui/index.html:9-18`), `trebell-layout-v1` (`ui/src/App.jsx:1472`, `:1786`), `trebell-last-model:<harness>` (`:479`, `:2446-2449`), `trebell:browser-history:v1:<project>` (`ui/src/components/PreviewPage.jsx:15`), the editor picked for Open in (`ui/src/components/OpenInControl.jsx:5-6`), the diff's line wrap (`ui/src/components/WorkspacePanel.jsx:18`), and in session storage `trebell-window-key` (`ui/src/App.jsx:285-287`) and `trebell-navigation-v1` (`ui/src/navigation-history.js:6`).
- **Rules:**
  - The new UI reads `trebell-appearance-v1` only once, to seed its own appearance when it has none, and from M4 `trebell.preferredEditor` once, as the start of `nextUi.editor` (FILES-OPENIN-01), and `trebell:browser-history:v1:<project>` once for each project, as the start of its earlier pages (BROWSER-ADDRESS-01). It writes no key of the classic's.
  - A draft lives in the browser until it is sent or emptied; a draft whose submission failed comes back into it (WIRE-SUBMIT-04).
  - Home text, chips, file references and destination belong to one record. A window's session storage is its own reload copy, distinct from the shared restart copy. Changing only a destination in a second reader never redirects the shared record.
- **Example:**

  ```
  trebell-next:appearance = {"mode":"system","dark":{"theme":"midnight","tokens":{"canvas":"#06070d","text":"#e9eaf0"}},"light":{"theme":"trebell","tokens":{}},"type":{"fs-code":"14px"},"density":"compact","width":"reading"}
  trebell-next:layout = {"sidebarWidth":304,"rightPanelWidth":440,"terminalHeight":330}
  trebell-next:update = {"dismissed":"2.2.0"}
  ```

- **Checks:**
  - a. Given a session of the new UI (open threads, send, resize, switch the appearance), then every storage key that does not start with `trebell-next:` is byte for byte as before.
  - b. Given a first run with `trebell-appearance-v1` light, then the new UI's first frame is light and `trebell-next:appearance` says light.
- **Test hooks:** the e2e suite reads `localStorage` and `sessionStorage` before and after.
- **Sources:** `ui/src/App.jsx:285-287`, `:372`, `:479`, `:1472`, `:1786`, `:2037`; `ui/index.html:9-18`.

### WIRE-COEXIST-02 Settings

- **Milestone:** M1.
- **What is sent, and when:** both UIs read and change one settings object: `GET /api/settings`, and `POST /api/settings` with a patch that normally replaces each key it names. The scoped model edits below are the exception. The new UI keeps its own settings under one key it owns, `nextUi` (for example the conversation width and the step visibility), and since a patch replaces a key's whole value, it always sends its whole `nextUi` object. From M3 a patch is merged into `nextUi` one key deep: it sends the key it changes, or `null` to take one away, and a patch that holds the whole object works as before (S3-10). Shared keys it may write, only in the shapes the classic reads: `appearance` and `appearanceMode`, `panelAnimationMs`, `keybindingRules`, `followUpMode`, `notifications` and `notificationSound`, `defaultPermissionMode`, and the Thinking and Speed kept for each model, `modelReasoningEfforts` and `modelServiceTiers` (`src/trebell-state.mjs:57-58` as of `d6177073`; the classic writes one entry per harness, provider and model, `ui/src/App.jsx:5275-5284`).

  From M3 Settings writes more of them, and two go: `appearance`, which the new UI then only reads, and `keybindingRules`, which go through `POST /api/shortcuts` (S3-14).

  | Written with | Keys |
  |---|---|
  | `POST /api/settings` | `backgroundMode`, `continueThreadsAfterRestart`, `autoCompactContext`, `autoCompactThresholdPercent`, `customThemes`, `storageCleanup`, `agentBrowser`, `agentComputer`, `backgroundChecks` (09-settings); `harnessesOff`, `harnessAutoUpdate`, `harnessCheckTime` (17-harnesses); `newThread`, `planFallback`, `shortTexts` (19-providers); `autoPull`, `worktreeSubmodules`, `worktreeCleanup`, `sourceControlTextStyle`, `sourceControlCustomInstructions`, `sourceControlFollowTemplates`, `sourceControlMergeMethod`, `autoSettleMergedThreads`, `skillFolders`, and `connectionSwitches`, merged one key deep (18-connections); from M4 `autoFetch`, `branchAfterMerge`, `mergeWithoutCredits`, `defaultWorkspaceMode`, `worktreeFolder`, `worktreeParts` and `branchNames` (20-git), `turnChecks` and `agentHelpers` (22-work), `afterLimit`, `longQuietThreads`, `compactAhead`, `suggestNext`, and `shownModels` and `dictation`, both merged one key deep (03-conversation, 04-composer), `threadNames`, also for a project, and `settleQuietThreads` (02-sidebar), `cloneInto`, merged one key deep (24-projects), `keepAwake` and `lowRoom` (12-desktop, 23-recovery); `onboardingComplete` (`true`, once), `chatAccess`, merged one key deep, `null` taking an answer away, `usageOutside`, `usageKeepDays`, `monthBudget` (10-usage, 11-welcome); from M4 `terminalShell` (07-terminal), `browserProfiles`, and `browserAllowed`, which the desktop's main process writes as a page's question is answered (21-browser) |
  | `nextUi` in the same route | `clock`, `openAt`, `askFirst`, `coverPrivate`, `themes`, `fonts`, `contrast`, `embedWidth`, `alertFinished`, `sounds`, `labs` and `limitsAs`, beside `conversationWidth`, `stepVisibility` and `density`; from M4 also `openResult`, `openFiles`, `overview`, `diffView`, `fileView`, `fileSearch`, `editor` and `changeColours` (06-right-panel), `pulls`, `{"order":"oldest","bots":false,"settled":false,"files":"folder"}` and `pullViews` (20-git), `webLinks`, `searchEngine`, `newPages`, `recording` and `pagePicture` (21-browser), `sendKey`, `wrapCode`, `photos`, `skillsApart` and `styledWriting` (03-conversation, 04-composer), `threadList`, `{"group","apart","row","foot"}`, and `snoozeTimes` (02-sidebar), `projects`, `{"order"}` (24-projects), `alertInside`, `alertStays` and `alertBadge` (12-desktop) |
  | the server alone, on a route of its own | `agentRuntimeInstances`, `addedHarnesses`, `removedProfiles` (`POST` and `DELETE /api/agent-runtimes`, S3-28, S3-35); `modelProvider` (`POST /api/providers`, S3-60); `customModels` (`POST /api/own-models`, S3-61); `modelsCountAs` (`POST /api/models-count-as`, S3-66); `gatewayLimits` (`POST /api/gateway-limits`, S3-67); `agentServers` (`POST /api/connections`, S3-40); `githubAccounts` (`POST /api/source-control/hosts`, S3-52), a project's `githubAccount` going through `POST /api/scoped-settings`; from M4 `codeHosts` (`POST /api/source-control/hosts`, S4-35), `recipes` (`POST /api/recipes`, S4-124), `threadSections` (`trebell/sections/do`, S4-103), what a project keeps (`POST /api/projects` with `do`, S4-95 to S4-101), the environments (`POST /api/environments` with `do`, S4-102) and `outsidePrograms` (`POST /api/outside`, S4-140) |

  It never writes `defaultModel`, `sourceControlTextModel` or `mcpServers`.
- **States:** none of its own.
- **Data:** the settings and their defaults (`src/trebell-state.mjs:22-64`); the patch, merged one key deep (`updateSettings`, `src/trebell-state.mjs:336-365`); the route (`src/gui-server.mjs:2357-2369`), where a patch naming `agentRuntime` selects the harness.
- **Rules:**
  - The new UI never changes the active harness, by a settings patch or otherwise (PRIN-NATIVE-01): each thread names its own.
  - It never writes a shared key in a shape the classic does not read.
  - A key the server cannot take is refused with 400 and `setting-refused`; a file it cannot write leaves every value as saved and answers 500 with `setting-not-saved`; a project's own value does not count as opening the project (SETTINGS-SAVE-01, M3).
  - `mcpServers` is from M3 on a view the server makes of `agentServers` for the classic UI. The new UI neither reads nor writes it (CONNECT-SERVERS-01).
  - A scoped Thinking or Speed save posts exactly one map, with `x-trebell-model-picks` containing the percent-encoded JSON array of changed model keys (`harness:provider:model`). Apply just those entries to the latest map. An edited key absent from the posted map means reset. Reject unrelated fields, invalid values or a result over 500 choices before any write. Without the header the classic whole-key rule still applies.
  - Outside Native, a Thinking pick is for Claude Code, Cursor, Grok Build, OpenCode or Muse Code, and a Speed pick for Claude Code or Cursor. Validate against the harness that the key names. A saved OpenCode variant keeps its case. These edits cannot change the active profile or select a harness.
  - A Cursor model's other settings use one `modelOptionValues` map. In the same header, name the exact edits as `{model,option}` pairs, where `model` is the full model key. Reset a named option missing from that model's map. Keep every option not named, even one under the same model in an older copy of the map. Check the final result against the existing limit of 16 options per model and 500 models, then apply the whole change or none.
  - `GET /api/harnesses` answers where a new thread can run: each harness the server takes sends for with its profiles that are turned on (`id`, `name`), the one it runs in by itself first. A Claude Code profile also names the others that can go on with its threads (`continues`), which `thread/runtimeInstance/set` then checks before it switches. `native` has no profiles and is always there; a harness with none turned on is left out. It reads the settings alone, so it never starts or checks a harness. From M3 it takes the project, `path` and `environmentId`, and leaves out the harnesses switched off there (`harnessesOff`, S3-21). Each profile has its `colour`, and a Codex profile names `continues` too. `known` names every profile there is or was, for the threads that run in one. A profile whose plan is used up has `usedUp`, the limit, when it resets, and the model it counts for; `first` names the profile a draft would start in, whose limits the server reads again when it has to (S3-62).
  - `GET /api/models?harness=<harness>` lists one harness's models whichever harness is active, with `profile` for its profile and, for `native`, `provider`. The answer names the profile it read (`agentRuntimeInstanceId`), and says beside the list, or beside why there is none, what is known of that profile (`status`, HARNESS-STATE-01) and the models that need a newer version of the harness (`needsUpdate`, HARNESS-VERSION-01). A profile that is turned off or gone gives no models, `ready:false` and a reason, never another profile's list. A harness the server takes no sends for is an error. A request without `harness` keeps the original contract: the active harness's list. From M3 with `path` and `environmentId` it lists what that project adds (S3-32), and `needsUpdate` names the models that need a newer version of the harness (S3-33).
  - An interrupted save is not automatically repeated with a later unrelated edit. A save response acknowledges that edit alone; it can update notification preferences but cannot replace the default access level or a later pick.
- **Example:**

  ```
  → POST /api/settings {"nextUi":{"conversationWidth":"wide"}}
  → POST /api/shortcuts {"command":"threadPin","rules":[{"key":"Mod+Alt+P","when":null},{"key":"F9","when":"threadOpen"}]}
  → POST /api/settings {"appearanceMode":"light"}
  ```

- **Checks:**
  - a. Given the new UI sets the conversation width, then it posts its whole `nextUi`, from M3 that key of `nextUi` alone, and every other key, in `nextUi` too, reads as before.
  - b. Given `nextUi` saved, when the server restarts, then `nextUi` is still there.
  - c. Given the appearance switched to light in the new UI, then the classic shows light after a reload.
  - d. Given Fast picked for GPT-5.6 in the new UI's composer, then `modelServiceTiers` holds it in the classic's shape, and the classic's composer shows Fast for that model after a reload.
  - e. Given the reply to a save on model X is lost, then another window resets X, and the first window changes model Y, then Y is saved and X remains reset.
  - f. Given a stale Cursor map, a context change or reset preserves a simultaneous change to the same model's thinking switch. A mixed settings patch or an invalid option changes nothing (`tests/relay-model-picks.test.mjs`).
- **Test hooks:** schemas `settingsPatch` and `shortcutPatch` check the request bodies. `ui-next/src/app/app-settings.test.ts` checks the `POST /api/settings` bodies and the changed-model header. `ui-next/e2e/live-pickers.spec.js` checks the settings after competing writes.
- **Sources:** `updateModelPicks` in `src/trebell-state.mjs`, `harnessTurnOptions` in `src/turn-start-params.mjs`, the settings route in `src/gui-server.mjs:2470-2471`, `createSettingsSource` in `ui-next/src/app/app-settings.ts:78-105`; COMPOSER-EFFORT-01.

### WIRE-COEXIST-03 Follow-up queues

- **Milestone:** M1 (the rule), M2 (one queue for every harness).
- **What is sent, and when:** the new UI never reads or writes the classic window's own queue, `trebellQueue` in a thread's record, which the classic keeps for the harnesses without a queue of their own and for Codex threads in a project. Trebell Native's follow-ups wait in the server's queue (`thread/queue/*`), which the classic already uses for Native and which the server starts itself after a turn that completes (WIRE-SUBMIT-01); the new UI queues there through the submit, so a Native follow-up queued in either UI is in one queue and is sent once, whichever UI is open. From M2 one server queue serves every harness and takes over the follow-ups the classic saved (S2-5).
- **States:** none of its own.
- **Data:** Native's own queue (`nativeQueue`, `src/runtime-capabilities.mjs:36`); the classic's choice of queue (`shouldUseRuntimeNativeQueue`, `ui/src/native-queue.js:21-24`); its own queue (`ui/src/App.jsx:3188-3233`; window-work.md section 7); the relay starts a Native thread's next follow-up itself after a turn that completes (`autoStartNextNativeQueue`, `src/agent-relay.mjs:1752-1764`, `:1938`).
- **Rules:**
  - Until S2-5, a follow-up the classic queued in its own queue starts only while a classic window is open.
  - Codex keeps a queue of its own too, where the classic puts a General chat's follow-ups. The new UI puts none there: its follow-ups to Codex wait in the server's queue, as every harness's do. What waits in Codex's own queue Codex starts by itself.
  - A queued message the server could not start stays in its place, and its row in `thread/queue/list` carries `notStarted`, why in the server's words, until it is tried again or edited. The window hears of it by `thread/queue/changed`. Only a window with `submit` gets the field; a classic one gets its `error` frame, as before.
- **Example:** none: nothing new is sent.
- **Checks:**
  - a. Given the new UI used on a thread with a classic queue saved, then no `POST /api/thread-meta` from the new UI names `trebellQueue`.
  - b. Given a Native follow-up queued in the classic and only the new UI open, when the running turn completes, then the follow-up starts once.
  - c. Given a classic window and the new UI open on one Native thread, when each queues a follow-up during its turn, then both are in the thread's one queue, and each starts once, in the order queued.
- **Test hooks:** the e2e suite records `POST /api/thread-meta` bodies.
- **Sources:** `src/runtime-capabilities.mjs:36`; `ui/src/native-queue.js:21-24`; `src/agent-relay.mjs:1752-1764`; WW-QUEUE-1 to WW-QUEUE-23.

### WIRE-COEXIST-04 What goes on by itself

- **Milestone:** M1 (the rule), M2 (the server does it, S2-7), M4 (a turn's checks, with the page that shows them, and what the lines of M4 name).
- **What is sent, and when:** some work goes on with a thread while nobody presses anything. A classic window does it all while it is open. The server does it while no classic window is, on either socket, so nothing runs twice and the classic window stays as it is:
  - a snoozed thread wakes at its time: it leaves Snoozed, and its record forgets the time;
  - a thread whose pull requests are all merged or closed goes into Settled, once for the state they are in, where Settings has that on, and never while a turn of it runs;
  - a Codex turn that a restart of Trebell cut off goes on once a window that sends to Codex says hello, where Settings has that on: Codex goes on in a turn of its own that no message starts (`trebell-restart-continuation`), as with Continue (WIRE-CONTINUE-01). One that may have acted, or that restarts kept cutting off, is left to the person, and its end says why. The other harnesses' turns go on as before (LEDGER-REC-9);
  - from M4 a snoozed thread also wakes when it asks for something or fails, and with a message (SIDEBAR-SNOOZE-01, SIDEBAR-AWAY-01, S4-106);
  - from M4 a thread nobody touched for the days Settings has goes into Settled, looked at once an hour (SIDEBAR-AWAY-01, S4-106);
  - from M4 a thread gets a name of its own after its first message, where Settings has that on (SIDEBAR-NAME-01, S4-105);
  - from M4 actions of a project run or end as their thread is settled or archived (PROJECT-ACTIONS-01, S4-99), and a thread that waits to move goes on in its new project as its turn ends (PROJECT-MOVE-01, S4-100);
  - from M4 a turn that a usage limit ended goes on when the limit resets, or its thread is put away until then, where the person picked that or Settings has it (CONV-LIMIT-01, S4-111);
  - from M4 a long thread that went quiet is compacted shortly before its provider lets go of what it keeps of it, where Settings has "Compact first" (CONV-LONG-01, S4-120);
  - from M4 the turns that a restart cut off go on by the server alone, for every harness, as it starts and without a window, up to three at a time, where Settings has that on (RECOVERY-RESTART-01, S4-143). While a classic window is open it carries Codex's on itself, as before.

  The records every list of threads reads are the server's own by now (WIRE-CODEX-01). What the lines of M4 name the server does also while a classic window is open, since that one does none of it, but for the turns of Codex a restart cut off. The classic keeps waking snoozed threads at their time and settling the ones whose pull requests are done while it is open, as before. Planning a turn's checks and running them stays the classic window's until M4: such a turn spends the person's money, so it comes with the page that shows it. From M4 the server works a turn's checks out while no classic window is open, and starts a turn for one only as `turnChecks` or a press says (GOAL-CHECKS-01, S4-65). A goal that goes on, a helper's reply, a command that ended and the timetable are the server's whatever window is open, as no classic window does them (22-work).
- **States:** a classic window does it / the server does it.
- **Data:** `src/automations.mjs`; the thread's record (`snoozedUntil`, `linkedPullRequests`, `restartRecovery`); `windows` of `src/agent-relay.mjs` and `src/codex-relay.mjs`; the settings `autoSettleMergedThreads` and `continueThreadsAfterRestart`.
- **Rules:**
  - The new UI never calls `POST /api/verification/plan-turn`, `GET /api/source-control/settlements` or `/api/recovery` to do any of it.
  - The server looks as a window opens or closes, at the next snoozed thread's time, from M4 at the next reset of a usage limit that a thread waits for, and every 30 s. One thread that fails holds up no other and is tried again after a minute. A turn is carried on once, whether or not that works.
- **Example:** a thread that woke by itself reaches the windows as any other change of the feed does:

  ```
  ← {"method":"trebell/threads/changed","params":{"seq":4420,"threads":[{"id":"th-41","harness":"native","runtimeInstanceId":"native-default","title":"Fix offsets","project":{"path":"H:/work/parser","environmentId":null},"section":{"kind":"active","name":null},"snoozedUntil":null,"archived":false,"parentThreadId":null,"run":"idle","pending":null,"lastError":null,"unseen":null,"attention":null,"activityAtMs":1765350410000,"pullRequests":[],"seq":4420}],"removed":[]}}
  ```

- **Checks:**
  - a. Given M1 and a turn finished in the new UI, then the new UI sends no verification plan request.
  - b. Given a snoozed thread whose time comes while a classic window and a new one are open, then the server leaves it to the classic window; once that one is closed, the thread wakes and the new window's list says so.
  - c. Given a thread whose only pull request was merged, then it settles, and stays out once the person takes it out again.
  - d. Given Trebell restarted during a Codex turn that was writing and during another that ran `npm publish`, when a new window opens, then the first goes on, once, and the second stays stopped and says why.
- **Test hooks:** the e2e suite records the API requests; `tests/automations.test.mjs`, `tests/automations-server.test.mjs`.
- **Sources:** `ui/src/App.jsx:2947-2989`; `ui/src/turn-support.js:155-190`; LEDGER-REC-9, LEDGER-PERF-48.

### WIRE-COEXIST-05 What classic windows keep

- **Milestone:** M1.
- **What is sent, and when:** a classic window, one that never says hello, gets exactly today's frames and read answers. New pushes (`trebell/*` notifications, timeline-shaped frames) go only to windows whose hello switched them on, and reads leave the new item kinds (`textSegment`, and later `turnPlan`) out of a classic window's answers. The only exceptions are deliberate fixes, each with its tests: the request guard (S1-1), the agent's link and delegation calls answered for the calling thread (S1-13), and the automations taken over by the server (S2-7).
- **States:** none of its own.
- **Data:** the golden frames and reads of today's code (S1-3); the read projection (S1-5); the per-window shaping (S1-6).
- **Rules:**
  - Every server change of the new UI's work is checked against the goldens before it merges.
- **Example:** none: nothing changes for a classic window.
- **Checks:**
  - a. Given the scripted Native, Claude Code and OpenCode turns of the goldens, with and without a timeline window connected, then the classic window's frames equal the goldens.
  - b. Given a thread with segments, then a classic window's `thread/read` has no `textSegment` and equals the golden of the same thread without them.
- **Test hooks:** the golden recorder and its normaliser (S1-3).
- **Sources:** `src/agent-relay.mjs:1740-1750`, `:2305-2398`; S1-3, S1-5, S1-6.

## Not in version 1

- Progress notes of Native's loop (`trebell/turn/progress`): version 1 sends none; model calls and retries are phases (WIRE-PHASE-01). Which other loop events, if any, become notes is still open.
- Follow-ups while a turn runs for harnesses other than Trebell Native, queued or steered, through the submit: version 2 (S2-5).
- A queued follow-up's turn started with the submit's steps (a checkpoint, the context packet): with the one server queue of version 2 (S2-5), which takes over the classic's own queue, whose follow-ups get those steps today (WW-QUEUE-8).
- Codex's frames in the timeline shape and the submit on the Codex socket: version 2 (S2-3).
- Lighter history pages and item bodies on demand: S4-4, with the feature `foldedTurns` (WIRE-HISTORY-01).

A window ignores any `trebell/` notification it does not know, and a later version adds features only through the hello, so a window of version 1 keeps working against a newer server.
