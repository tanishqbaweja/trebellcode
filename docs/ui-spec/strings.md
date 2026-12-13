# Strings

Every string the new UI shows, with its id, its text and where it shows. The UI takes each string from its string module by id (`ui-next/src/strings/strings.ts`, U1-1), and the module follows this file: a string the UI shows has an id here, and an id here is used by the UI (PRIN-VOICE-03). A chapter that quotes a string gives its first text; from then on this file is where it lives, and a change of wording is a change here.

This part holds the strings of `01-layout.md` (with the principles' strings its screens draw), `03-conversation.md` and the error screen. Later chapters add theirs.

**Changelog.** None yet: first written for `spec-M1-2` (R1-3).

## How to read it

- Every text follows the voice of PRIN-VOICE-01: sentence case, plain words, the app's own steps in the present tense with no ellipsis, digits for numbers, no exclamation marks, no dashes as punctuation, no three dots, no filler.
- `{name}` is a placeholder the UI fills: a number reads by PRIN-VOICE-02 (with thousands separators), a name or a path as it comes. A string that counts gives its forms as "one:" and "other:", picked by `{count}`.
- A clock or a duration shown beside a string (`Working` and `0:42`) is a number in its own element, not part of the string (PRIN-VOICE-02).
- Words the server sends (a harness's error, a provider's reason, a file name, a command line, the model's text) show as they come and are not here; they sit in elements marked `data-tb-data`.
- "M2", "M3", "M4" mark a string first shown in that milestone; a row with no mark is shown in M1. "The same" means the same place as the row above, and a row that needs a milestone mark has its own.
- A line that lists a varying number of entries (the kinds a group line counts) has one whole string for each number of entries, `conv.group.line.1` to `conv.group.line.6`, so nothing is put together in code (PRIN-VOICE-03); the entries fill it in the order its item gives.

## The window and shared actions

| Id | Text | Where it shows |
|---|---|---|
| `app.name` | Trebell Code | The window's title (PRIN-ATTENTION-01); the error report's heading |
| `app.titleNeedsYou` | ({count}) Trebell Code | The window's title while threads need the person (PRIN-ATTENTION-01) |
| `action.backToClassic` | Back to classic | The error screen, the startup failure, the version notice and the lane's harness notes |
| `action.retry` | Retry | A thread that failed to open, the startup failure, a history page that failed |
| `action.reload` | Reload | The version notice; a conversation row that could not be shown (`conv.row.reload`) |
| `action.cancel` | Cancel | The classic Settings dialog (LAYOUT-MODAL-01) |
| `action.dismiss` | Dismiss | A notice that has no end of its own (LAYOUT-NOTICES-01) |

## The shell (01-layout)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.label` | Sidebar | The sidebar's region name |
| `sidebar.settings` | Settings | The sidebar's Settings entry (LAYOUT-MODAL-01) |
| `sidebar.usage` | Usage | The sidebar's Usage entry (LAYOUT-MODAL-01) |
| `lane.label` | Conversation | The conversation lane's region name |
| `panel.name` | Right panel | The right panel's region name |
| `layout.resize.sidebar` | Resize the sidebar | The sidebar's handle (LAYOUT-RESIZE-01) |
| `layout.resize.panel` | Resize the right panel | The docked panel's handle |
| `layout.resize.terminal` | Resize the terminal | The terminal drawer's handle (M4) |
| `header.showSidebar` | Show the sidebar | The header's sidebar button while the sidebar is hidden (LAYOUT-HEADER-01) |
| `header.general` | General chat | The header's project name for a thread with no project |
| `header.newThread` | New thread | The header's title for a draft |
| `header.rename` | Rename the thread | The header title's tooltip |
| `header.titleInput` | Thread title | The rename field's name |
| `header.panelShow` | Show the right panel | The header's panel button while the panel is closed |
| `header.panelHide` | Hide the right panel | The header's panel button while the panel is open |
| `header.terminal` | Terminal | The header's terminal button (M4) |
| `window.minimize` | Minimize | The desktop window's controls (LAYOUT-HEADER-01) |
| `window.maximize` | Maximize | The same, while the window is not maximized |
| `window.restore` | Restore | The same, while the window is maximized |
| `window.close` | Close | The same |
| `layout.width.reading` | Reading | The conversation width setting (LAYOUT-LANE-01, M3) |
| `layout.width.wide` | Wide | The same (M3) |
| `layout.width.full` | Full | The same (M3) |

## Notices (LAYOUT-NOTICES-01)

| Id | Text | Where it shows |
|---|---|---|
| `notice.connection.connecting` | Connecting to Trebell's server | The connection notice when the page has had no connection yet 1 s after it started (LAYOUT-LOADING-01) |
| `notice.connection.reconnecting` | Reconnecting to Trebell's server | The connection notice once a connection the page had has dropped, while it connects again (WIRE-RESYNC-02) |
| `notice.connection.reading` | Catching up with Trebell's server | The same, while the window reads again after a reconnect |
| `notice.server.older` | Trebell's server is older than this new UI. Update Trebell Code, or go back to the classic UI. | The version notice when the hello is unknown (WIRE-HELLO-01) |
| `notice.server.newer` | Trebell's server is newer than this new UI. Reload to get the new UI that matches it, or go back to the classic UI. | The version notice when the server speaks none of the window's versions |
| `notice.nativeKey` | Trebell Native has no API key to use. Add one in Settings before you send. | The missing key notice (PRIN-NATIVE-01) |
| `notice.nativeKey.action` | Settings | Its action, which opens LAYOUT-MODAL-01's dialog in M1 and M2 |
| `notice.harnessNotReady` | {harness} is not ready. | The harness notice, followed by the server's status in its own words |
| `notice.mcpSignIn` | {server} needs you to sign in. | An MCP server's sign-in notice (M3) |
| `notice.mcpSignIn.action` | Sign in | Its action (M3) |
| `notice.update` | An update of Trebell Code is ready. | The update notice (M3) |
| `notice.update.action` | Restart to update | Its action (M3) |
| `notice.more` | one: 1 more; other: {count} more | The folded line of notices past the second |

## Empty and loading (LAYOUT-EMPTY-01, LAYOUT-LOADING-01, PRIN-NATIVE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harness.notNative` | In this version the new UI runs Trebell Native threads. The active harness is {harness}. | The lane while another harness is active |
| `harness.switchNative` | Switch to Trebell Native | Its action |
| `harness.otherThread` | This thread runs on {harness}, so it opens in the classic UI. | The lane for a thread of another harness, with Back to classic |
| `panel.noThread` | Open a thread to see its details here | The right panel with no thread open |
| `lane.opening` | Opening thread | The lane while a thread not in the cache opens, from 200 ms |
| `lane.openFailed` | Could not open this thread. | A thread whose open failed, followed by the reason and Retry |
| `composer.connecting` | Connecting | The Send button until the socket is ready |
| `composer.send` | Send | The Send button (04-composer); while a turn runs or a send is on its way and the draft is empty, it is Stop (`conv.stop`) |

## Home and the start screen (LAYOUT-HOME-01, LAYOUT-START-01)

| Id | Text | Where it shows |
|---|---|---|
| `start.heading.project` | What do you want to build? | The start screen's heading in a project |
| `start.heading.general` | What do you want to think through? | The start screen's heading in a General chat |
| `start.picker` | Project | The project picker's name |
| `start.openFolder` | Open a folder | The picker's entry for a new folder |
| `start.general` | General chat | The picker's entry for no project |
| `start.path` | Folder path | The path field that stands for the folder picker in a browser tab |
| `start.pathOpen` | Open | Its button |

## The right panel (LAYOUT-PANEL-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.tab.overview` | Overview | The panel's tab row |
| `panel.tab.files` | Files | The same (M4) |
| `panel.tab.diff` | Diff | The same (M4) |
| `panel.tab.git` | Git | The same (M4) |
| `panel.tab.browser` | Browser | The same (M4) |
| `panel.tab.context` | Context | The same (M4) |
| `panel.tab.goal` | Goal | The same (M4) |
| `panel.tab.agents` | Agents | The same (M4) |
| `panel.tab.runtime` | Runtime | The same (M4) |
| `panel.maximize` | Maximize | The panel's Maximize button |
| `panel.restore` | Restore | The same, while the panel is maximized |
| `panel.close` | Close | The panel's Close button |

## Settings and Usage (LAYOUT-MODAL-01)

| Id | Text | Where it shows |
|---|---|---|
| `dialog.classicSettings` | Settings and Usage are in the classic UI in this version. | The dialog Settings and Usage open in M1 and M2 |
| `dialog.classicSettings.open` | Open the classic UI | Its action |
| `modal.close` | Close | The Settings and Usage modals' close button (M3) |

## The error screen (LAYOUT-ERROR-01)

| Id | Text | Where it shows |
|---|---|---|
| `error.heading` | The new UI stopped working | The error screen's heading |
| `error.safe` | Your threads and any running turns are safe on Trebell's server. | Under the heading |
| `error.noMessage` | The error has no message. | In place of an error's message when it has none |
| `error.copy` | Copy error | The Copy button |
| `error.copied` | Copied | The same, for 1.5 s after a copy |
| `error.copyFailed` | Copy failed | The same, when the clipboard refuses |
| `error.reload` | Reload | The Reload button |
| `error.reportLabel` | Error report | The report's name |
| `error.report.heading` | Trebell Code new UI error report | The report's first line |
| `error.report.error` | Error: {name}: {message} | The report |
| `error.report.stack` | Stack: | The report, before the stack's lines |
| `error.report.noStack` | Stack: none | The report, for an error with no stack |
| `error.report.address` | Address: {address} | The report |
| `error.report.build` | Build: {build} | The report |
| `error.report.server` | Server version: {version} | The report |
| `error.report.serverUnknown` | Server version: not known | The report, before the server's version is known |
| `error.report.time` | Time: {time} | The report |
| `error.report.platform` | Platform: {platform} | The report |
| `error.report.platformUnknown` | Platform: not known | The report |

## Startup failure (LAYOUT-ERROR-02)

| Id | Text | Where it shows |
|---|---|---|
| `startup.state` | Trebell Code could not load its local state | The startup failure when the state route answers 503, followed by the server's reason |
| `startup.noServer` | Trebell's server is not answering | The startup failure when the server does not answer |

## Names

| Id | Text | Where it shows |
|---|---|---|
| `harness.native` | Trebell Native | Every place a harness is named (PRIN-NATIVE-01; `ui/src/App.jsx:388`) |
| `harness.codex` | Codex | The same |
| `harness.claude` | Claude Code | The same |
| `harness.cursor` | Cursor | The same |
| `harness.grok` | Grok Build | The same |
| `harness.opencode` | OpenCode | The same |
| `harness.antigravity` | Antigravity | The same |
| `harness.muse` | Muse Code | The same |
| `access.supervised` | Supervised | A turn's meta (CONV-LIVE-01) and every access level picker (04-composer) |
| `access.edits` | Auto-accept edits | The same |
| `access.auto` | Auto | The same |
| `access.full` | Full access | The same |
| `access.readOnly` | Read only | The same |

## Numbers, times and units (PRIN-VOICE-02)

The forms every count, clock and duration takes. A running clock (`0:42`, `12:05`, `1:02:09`) and a count with thousands separators are numbers only and have no string.

| Id | Text | Where it shows |
|---|---|---|
| `format.duration.underSecond` | under 1s | A finished duration below a second, as in a fold line |
| `format.duration.seconds` | {seconds}s | A finished duration under a minute |
| `format.duration.minutes` | {minutes}m {seconds}s | A finished duration under an hour |
| `format.duration.minutesOnly` | {minutes}m | The same, with no seconds over |
| `format.duration.hours` | {hours}h {minutes}m | A finished duration of an hour or more (its seconds dropped) |
| `format.duration.hoursOnly` | {hours}h | The same, with no minutes over |
| `format.tokens.thousands` | {value}k | Tokens from 1,000 to under 1,000,000 |
| `format.tokens.millions` | {value}M | Tokens from 1,000,000 |
| `format.size.kilobytes` | {value} KB | A size under a megabyte |
| `format.size.megabytes` | {value} MB | A size from a megabyte |
| `format.money.underCent` | under $0.01 | Money below a cent |
| `format.age.now` | now | An age under a minute, in lists |
| `format.age.minutes` | {minutes}m | An age under an hour |
| `format.age.hours` | {hours}h | An age under a day |
| `format.age.days` | {days}d | An age up to 7 days; past that, the date in the person's locale |

## The conversation (03-conversation)

### Rows and messages

| Id | Text | Where it shows |
|---|---|---|
| `conv.row.failed` | This part of the conversation could not be shown. | A row that broke while drawing (CONV-ROWS-01) |
| `conv.row.reload` | Reload | Its action |
| `conv.step.unknown` | Unknown step: {kind} | An item of a kind the UI does not know (CONV-ROWS-01) |
| `conv.message.steered` | Sent during the turn | A message steered into a running turn (CONV-MSG-01) |
| `conv.message.files` | Files sent with this message | The name of a message's list of files |

### Text, code and reasoning

| Id | Text | Where it shows |
|---|---|---|
| `conv.code.language` | Code | A code block's head when the block names no language (CONV-TEXT-02) |
| `conv.code.copy` | Copy code | A closed code block's Copy button |
| `conv.code.copied` | Copied | The same, for 1.5 s after a copy |
| `conv.code.copyFailed` | Copy failed | The same, when the clipboard refuses, until the next copy |
| `conv.reasoning` | Reasoning | The reasoning line's label (CONV-REASON-01) |
| `conv.reasoning.show` | Show the reasoning | The reasoning line's name while closed |
| `conv.reasoning.hide` | Hide the reasoning | The same while open |
| `conv.text.restartCut` | Cut off when Trebell restarted | The note over a reply a restart cut off (CONV-TEXT-01) |

### Steps

| Id | Text | Where it shows |
|---|---|---|
| `conv.step.read` | Read {file} | A file read (CONV-STEP-01) |
| `conv.step.readFile` | Read file | A file read that names no file |
| `conv.step.edited` | Edited {file} | An edit that went through |
| `conv.step.edit` | Edit {file} | An edit waiting, running, failed, declined or not run |
| `conv.step.wrote` | Wrote {file} | A write that went through |
| `conv.step.write` | Write {file} | A write waiting, running, failed, declined or not run |
| `conv.step.editedFiles` | one: Edited 1 file; other: Edited {count} files | A file change of several files that went through |
| `conv.step.editFiles` | one: Edit 1 file; other: Edit {count} files | The same, not gone through |
| `conv.step.lookedFor` | Looked for {text} | A search with its text |
| `conv.step.lookedForIn` | Looked for {text} in {folder} | The same, with its folder |
| `conv.step.listed` | Listed {pattern} | A search with only a file pattern |
| `conv.step.listedIn` | Listed {pattern} in {folder} | The same, with its folder |
| `conv.step.lookedIn` | Looked in {folder} | A search that names only a folder |
| `conv.step.lookedThrough` | Looked through the files | A search that names nothing |
| `conv.step.commandUnnamed` | A command | A command whose line did not come |
| `conv.step.tool` | {namespace} / {tool} | One of Trebell's tools nothing else names |
| `conv.step.mcpTool` | {server} / {tool} | An MCP server's tool, as another harness reports it (M2) |
| `conv.step.webSearch` | Web search: {query} | A web search (M2) |
| `conv.step.webSearchUnnamed` | Web search | A web search with no query (M2) |
| `conv.step.imageView` | Looked at {file} | An image the model looked at (M2) |
| `conv.step.imageViewUnnamed` | Looked at an image | The same, with no path (M2) |
| `conv.step.imageGeneration` | Made an image | An image the model made (M2) |
| `conv.step.show` | Show the step's details | A step's name while closed (CONV-STEP-02) |
| `conv.step.hide` | Hide the step's details | The same while open |
| `conv.step.exitCode` | Exit code {code} | An opened command's facts |
| `conv.step.cutAfter` | one: 1 more line not shown; other: {count} more lines not shown | Under the start of a long text or diff, cut |
| `conv.step.cutBefore` | one: 1 earlier line not shown; other: {count} earlier lines not shown | Above the end of a long command output, cut |
| `conv.step.change.added` | added | An opened file change, by each file |
| `conv.step.change.changed` | changed | The same |
| `conv.step.change.deleted` | deleted | The same |
| `conv.step.change.moved` | moved to {path} | The same |

### Step statuses (CONV-STEP-03)

| Id | Text | Where it shows |
|---|---|---|
| `conv.status.running` | running | The name of a running step's clock |
| `conv.status.done` | done | The name of a done step's mark |
| `conv.status.failed` | failed | A failed step |
| `conv.status.declined` | declined | A step whose approval was declined |
| `conv.status.notAllowed` | not allowed | A step its access level or a rule refused |
| `conv.status.notRun` | not run | A step that never ran |
| `conv.status.awaitingApproval` | waiting for approval | A step waiting on its approval |
| `conv.status.stopped` | stopped | A step a Stop or a failure cut off |
| `conv.status.pending` | waiting to start | A relay harness's step not started yet (M2) |

### Groups (CONV-GROUP-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.group.line.1` | {steps}: {kind1} | A group line of one kind of step (CONV-GROUP-01): `{steps}` from `conv.group.steps`, each `{kind}` a count from `conv.group.kind.*`, in CONV-GROUP-01's order |
| `conv.group.line.2` | {steps}: {kind1}, {kind2} | The same, two kinds |
| `conv.group.line.3` | {steps}: {kind1}, {kind2}, {kind3} | The same, three kinds ("4 steps: 1 command, 1 search, 2 reads") |
| `conv.group.line.4` | {steps}: {kind1}, {kind2}, {kind3}, {kind4} | The same, four kinds |
| `conv.group.line.5` | {steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5} | The same, five kinds |
| `conv.group.line.6` | {steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5}, {kind6} | The same, all six kinds |
| `conv.group.steps` | one: 1 step; other: {count} steps | The `{steps}` of a group line |
| `conv.group.kind.command` | one: 1 command; other: {count} commands | A group line's kinds |
| `conv.group.kind.edit` | one: 1 edit; other: {count} edits | The same |
| `conv.group.kind.write` | one: 1 write; other: {count} writes | The same |
| `conv.group.kind.search` | one: 1 search; other: {count} searches | The same |
| `conv.group.kind.read` | one: 1 read; other: {count} reads | The same |
| `conv.group.kind.other` | one: 1 other step; other: {count} other steps | The same |
| `conv.group.failed` | one: 1 failed; other: {count} failed | The mark beside a group line, or a fold line, when steps failed |

### Notices, errors, waits and limits

| Id | Text | Where it shows |
|---|---|---|
| `conv.context` | one: Trebell context, 1 file; other: Trebell context, {count} files | The context line (CONV-NOTICE-01) |
| `conv.context.tokens` | one: 1 token; other: {count} tokens | Beside it, `{count}` the tokens read by PRIN-VOICE-02 ("3.2k tokens") |
| `conv.notice.warning` | Warning | The name of a warning's mark |
| `conv.error.noMessage` | The turn failed without saying why. | A failed turn with no message (CONV-ERROR-01) |
| `conv.end.noReply` | The turn finished without a reply. | A turn that completed with no reply |
| `conv.wait.rateLimit` | {provider} is limiting requests. Trying again in {countdown}. | The live tool line during a wait (CONV-RETRY-01) |
| `conv.wait.network` | Waiting for the network. Trying again in {countdown}. | The same |
| `conv.wait.server` | {provider} answered with a server error. Trying again in {countdown}. | The same |
| `conv.wait.provider` | {provider} is busy. Trying again in {countdown}. | The same |
| `conv.wait.try` | Try {attempt} of {maxAttempts} | Beside a wait |
| `conv.wait.someProvider` | Your model provider | `{provider}` when Trebell has no name for it |
| `conv.retry.running` | Retrying | A harness's retry line while it retries (M2) |
| `conv.retry.recovered` | Recovered after a retry | The same once the turn goes on (M2) |
| `conv.retry.stopped` | Stopped while retrying | The same when the turn ended first (M2) |
| `conv.limit` | {harness} reached its usage limit. | The limit line (CONV-LIMIT-01, M2) |
| `conv.limit.resets` | Resets at {time} | The same, when the reset time is known (M3) |

### Compaction and replaced attempts

| Id | Text | Where it shows |
|---|---|---|
| `conv.compaction.running` | Compacting the thread's context | The compaction divider while it runs (CONV-COMPACT-01) |
| `conv.compaction.done` | Compacted the thread's context | The same once done |
| `conv.compaction.failed` | Could not compact the thread's context | The same when it failed, followed by the reason |
| `conv.compaction.stopped` | The compaction stopped before it finished | The same when a Stop or an error ended it |
| `conv.replaced` | Replaced attempt | A replaced attempt's fold (CONV-REPLACED-01) |
| `conv.replaced.restart` | The request was sent again | Its reason, `restart` |
| `conv.replaced.steer` | You steered the turn | Its reason, `steer` |
| `conv.replaced.rejected` | Trebell Native went on working | Its reason, `rejected` |
| `conv.replaced.replaced` | The turn ended with another answer | Its reason, `replaced` |
| `conv.replaced.show` | Show the replaced text | The fold's name while closed |
| `conv.replaced.hide` | Hide the replaced text | The same while open |

### The working line, the live tool line and Stop

| Id | Text | Where it shows |
|---|---|---|
| `conv.working.sending` | Sending | The working line from the press until a step or the turn (CONV-LIVE-01) |
| `conv.working.step.clone` | Waiting for the repository to finish cloning | The working line during the send's `clone` step |
| `conv.working.step.files` | Checking the attached files | The same, `files` |
| `conv.working.step.compaction` | Compacting the thread first | The same, `compaction` |
| `conv.working.step.thread` | Creating the thread | The same, `thread` |
| `conv.working.step.worktree` | Preparing a worktree | The same, `worktree` (M4) |
| `conv.working.step.checkpoint` | Saving a checkpoint | The same, `checkpoint` |
| `conv.working.step.context` | Reading the repository | The same, `context` |
| `conv.working.step.goal` | Setting the goal | The same, `goal` (M4) |
| `conv.working.step.turn` | Starting the turn | The same, `turn` |
| `conv.working` | Working | The working line once the turn exists, beside its clock |
| `conv.working.waiting` | Waiting for you | The working line while a request waits on the person |
| `conv.working.stopping` | Stopping | The working line after a Stop, beside the Stop's clock |
| `conv.live.call` | Calling {model} | The live tool line while Native waits on its model (CONV-LIVE-02) |
| `conv.live.answering` | {model} is answering | The same once the call's text or reasoning starts to come |
| `conv.live.steps` | one: {step} and 1 more; other: {step} and {count} more | The same while several steps are open, `{step}` the words of the one that started last (CONV-STEP-01) |
| `conv.turn.meta` | {harness}, {model}, {access} | The right side of the working and fold lines |
| `conv.turn.metaNoAccess` | {harness}, {model} | The same, for a turn with no access level |
| `conv.turn.metaHarness` | {harness} | The same, for a turn with no model or access level |
| `conv.stop` | Stop | The composer's button while a turn runs or a send is on its way and the draft is empty (CONV-STOP-01) |
| `conv.stop.tooltip` | Stop the turn | Its tooltip |
| `conv.stopping` | Stopping | The same button once Stop is pressed |
| `conv.forceStop` | Force stop | The live tool line's button once a Stop is unanswered |
| `conv.stop.unanswered` | one: {harness} has not stopped this turn 1 second after Stop. Force stop ends the turn and closes its session, and your next message starts it again.; other: {harness} has not stopped this turn {count} seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again. | The live tool line once a Stop is unanswered, `{count}` the server's wait in seconds |
| `conv.stop.notConnected` | Could not stop the turn: the connection to Trebell's server is down. | Beside Stop, pressed while the socket is down |

### The fold line and the reply (CONV-FOLD-01, CONV-REPLY-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.fold.finished` | one: Finished in {duration}, 1 step; other: Finished in {duration}, {count} steps | The fold line of a completed turn |
| `conv.fold.finishedNoSteps` | Finished in {duration} | The same, for a turn of no steps |
| `conv.fold.finishedUntimed` | one: Finished, 1 step; other: Finished, {count} steps | The same, with no measured duration |
| `conv.fold.finishedBare` | Finished | The same, with no duration and no steps |
| `conv.fold.stopped` | one: Stopped in {duration}, 1 step; other: Stopped in {duration}, {count} steps | The line of a stopped turn |
| `conv.fold.stoppedNoSteps` | Stopped in {duration} | The same, for a turn of no steps |
| `conv.fold.stoppedUntimed` | one: Stopped, 1 step; other: Stopped, {count} steps | The same, with no measured duration |
| `conv.fold.stoppedBare` | Stopped | The same, with no duration and no steps |
| `conv.fold.failed` | one: Failed in {duration}, 1 step; other: Failed in {duration}, {count} steps | The fold line of a failed turn |
| `conv.fold.failedNoSteps` | Failed in {duration} | The same, for a turn of no steps |
| `conv.fold.failedUntimed` | one: Failed, 1 step; other: Failed, {count} steps | The same, with no measured duration |
| `conv.fold.failedBare` | Failed | The same, with no duration and no steps |
| `conv.fold.show` | Show the turn's work | The name of the turn's line, working or fold line, while the turn's work is folded (CONV-LIVE-01, CONV-FOLD-01) |
| `conv.fold.hide` | Hide the turn's work | The same while open |
| `conv.reply.copy` | Copy | The final reply's Copy |
| `conv.reply.copyName` | Copy the reply | Its name |
| `conv.reply.copied` | Copied | The same, for 1.5 s after a copy |
| `conv.reply.copyFailed` | Copy failed | The same, when the clipboard refuses |
| `conv.reply.fork` | Fork | The final reply's Fork (M4) |
| `conv.reply.quote` | Quote | The final reply's Quote (M4) |

### Settings, scrolling and history

| Id | Text | Where it shows |
|---|---|---|
| `conv.visibility.label` | Steps shown | The step visibility setting's name (CONV-VIS-01, M3) |
| `conv.visibility.all` | All steps | Its first value (M3) |
| `conv.visibility.hideFinished` | Hide finished steps | Its second value (M3) |
| `conv.visibility.repliesOnly` | Replies only | Its third value (M3) |
| `conv.toEnd` | Go to the end of the thread | The new-content button's name with no count (CONV-SCROLL-02) |
| `conv.toEnd.new` | one: 1 new; other: {count} new | The same button's count |
| `conv.toEnd.withNew` | one: Go to the end of the thread, 1 new; other: Go to the end of the thread, {count} new | Its name with a count |
| `conv.history.loadEarlier` | Load earlier messages | The line above the loaded turns (CONV-HISTORY-01) |
| `conv.history.loading` | Loading earlier messages | The same while a page loads |
| `conv.history.failed` | Could not load earlier messages. | The same when a page failed, followed by the reason and Retry |

## Shown by the scaffold until their items are built

The scaffold of U1-1 shows these while the screens their items describe are not built yet. Each goes when its item is built.

| Id | Text | Where it shows, and what takes its place |
|---|---|---|
| `home.title` | No threads here yet | Home's placeholder; the start screen of LAYOUT-HOME-01 and LAYOUT-START-01 takes its place |
| `thread.title` | This thread opens in the classic UI | A thread's placeholder; the thread's conversation (03-conversation) takes its place |
| `classic.threadsThere` | In this version, threads open in the classic UI. | The same |

## The gallery (development builds only)

The gallery (`/next/gallery`, U1-1) draws parts of the new UI for development and tests; production builds leave it out. Its strings follow the same rules.

| Id | Text |
|---|---|
| `gallery.title` | Gallery |
| `gallery.intro` | Each entry draws a part of the new UI in one state, for development and tests. |
| `gallery.index` | All entries |
| `gallery.missing` | The gallery has no entry named {entry}. |
| `gallery.entry.shell` | The shell with Home |
| `gallery.entry.shellPanel` | The shell with the right panel open |
| `gallery.entry.thread` | The shell with a thread |
| `gallery.entry.errorScreen` | The error screen |
| `gallery.entry.crash` | A part that fails while drawing |
| `gallery.sampleError` | A sample error the gallery shows |
| `gallery.crashError` | The gallery's crash entry failed while drawing |
| `gallery.entry.timeline` | A long timeline in a virtual list |
| `gallery.timeline.rows` | one: {count} row; other: {count} rows |
| `gallery.entry.player` | A frame player that replays the server's frames into a store |
| `gallery.player.intro` | Plays a sequence of the server's frames into a store of this page's own. Each row draws one item from the store, and counts how often it drew. |
| `gallery.player.sequences` | Sequences |
| `gallery.player.sequence.nativeTurn` | A Native turn with commentary, tools and a final reply |
| `gallery.player.sequence.approval` | An approval request |
| `gallery.player.sequence.replacedAttempt` | A replaced attempt |
| `gallery.player.sequence.reconnectGap` | A reconnect with a gap |
| `gallery.player.sequence.endedDuringDrop` | A turn that ends while the socket is down |
| `gallery.player.sequence.outOfOrder` | Deltas out of order and repeated |
| `gallery.player.step` | Step |
| `gallery.player.play` | Play at its pace |
| `gallery.player.playFaster` | Play faster |
| `gallery.player.pause` | Pause |
| `gallery.player.restart` | Start again |
| `gallery.player.position` | Step {step} of {steps} |
| `gallery.player.items` | Items |
| `gallery.player.state` | The store |
| `gallery.player.sent` | Requests the window sent |
