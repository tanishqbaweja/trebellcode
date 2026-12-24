# Strings

Every string the new UI shows, with its id, its text and where it shows. The UI takes each string from its string module by id (`ui-next/src/strings/strings.ts`, U1-1), and the module follows this file: a string the UI shows has an id here, and an id here is used by the UI (PRIN-VOICE-03). A chapter that quotes a string gives its first text; from then on this file is where it lives, and a change of wording is a change here.

This part holds the strings of `01-layout.md` (with the principles' strings its screens draw), `02-sidebar.md`, `03-conversation.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md`, `13-keyboard-and-focus.md` and the error screen. Later chapters add theirs.

**Changelog.**

- 2026-12-24 (S2-flow): `conv.proposal` and its nine, and `composer.carryOut` and its two, for a plan the agent proposes (CONV-PROPOSAL-01).
- 2026-12-24 (S2-flow): `conv.message.waits`, for a message sent into a turn that its harness has not read yet (CONV-MSG-01).
- 2026-12-24 (S2-flow): `conv.live.servers`, for a harness that still starts MCP servers (CONV-LIVE-02).
- 2026-12-24 (S2-flow): `conv.limit.*`, what is known of a used-up allowance (CONV-LIMIT-01).
- 2026-12-24 (S2-flow): `composer.continue` and its three, for COMPOSER-CONTINUE-01; `queue.sendNow.command`, for a queued command of the agent's.
- 2026-12-24 (S2-steps): CONV-TEXT-04's for a picture from the web. CONV-STEP-01's for a file created, deleted or moved, and a change's lines.
- 2026-12-24 (S2-rows): CONV-RETRY-01's words for a harness's own retry. COMPOSER-QUEUE-01's for a queued message that did not start. CONV-TEXT-03's for a reply's charts.
- 2026-12-24 (S2-plans): CONV-PLAN-01's words.
- 2026-12-24 (S2-sends): Every harness's composer: the harness picker, the mode, agent and account pickers and the / menu's words for another harness. The strings of a harness switch, of the reply step and of a message that could not follow a turn are gone.
- 2026-12-24 (M1-LEDGER): `queue.notSent`, for a queued message the server could not start, `queue.sendNow.off`, for a harness that takes no message into its turn, `conv.stop.refused`, for a Stop the server refused, `header.renameFailed` and `header.renameOffline`, for a rename that did not go, and `part.failed`, for a part whose code cannot load.
- 2026-12-22 (S2-1): CONV-LIVE-01 names the startup operation reported by the harness, without repeating process output or a sign-in address.
- 2026-12-22 (U2-3): Record the deliberate relay reply, mode picker and reason a second turn cannot start.
- 2026-12-22 (M2 integration): `conv.turn.metaNoModel` keeps a known access level visible when the harness does not name a model.
- 2026-12-22 (U2-2): Added the form card's title, actions and field checks. An answer line never repeats the values sent.

- 2026-12-21 (M1 integration): Record the setup checks and queue messages as shown by the integrated app.

- 2026-12-21 (R1-6): Add the two reasons a send waits for its thread. A failed read has its own Retry rather than looking like an empty model list.

- 2026-12-21 (U1-12b): added `sidebar.metaFailed` for a change that succeeded when the write for the classic UI did not. Reason: a failed copy of the change is not a refusal, and Undo stays available.

- 2026-12-17 (U1-11): added `composer.sendUnknown`, the note a send shows when Trebell's server never answered its submit, sent again too, or no longer knows its submission after a reconnect: the draft is kept, back in its composer, and the note says the turn may still start, as the classic's send does (LEDGER-COMP-88). Removed `thread.title`, the scaffold's thread placeholder, as a thread's address now shows its conversation with its composer. Reason: DECISIONS, R1-5's repair question 3; U1-11, which draws a thread's screen.
- 2026-12-17 (R1-5): seven strings the string module does not hold yet are written by the strings check's rules too, so the items that add them need not write them otherwise: the one forms of `notice.more`, `queue.label`, `queue.files`, `request.more` and `request.question.files` start with `{count}` ("{count} more", which reads "1 more"), `format.money.underCent` reads "Under $0.01", as PRIN-VOICE-02 now gives it, and `composer.option.default` reads "Default". How to read it names the two strings that start with a sign, `app.titleNeedsYou` and `keys.mod.mac`, which the check does not take as it stands. Reason: R1-5's review, finding 2.
- 2026-12-16 (R1-5): strings written as the string module has them, by the strings check's rules, which "How to read it" now gives: a step's status words and a file change's kinds start with a capital ("Waiting for approval", "Added", "Moved to {path}"), `format.duration.underSecond` reads "Under 1s" and `format.age.now` "Now", and the one form of a count that starts with its number is written with `{count}` ("{count} step", which reads "1 step"), `conv.toEnd.new` and `conv.context.tokens` among them. Reason: U1-7, U1-9 and U1-12a, whose strings the check holds to these rules.
- 2026-12-16 (R1-5): added: the six fold lines of a turn that took under a second (`conv.fold.*UnderSecond*`), whole sentences that read "under 1s" inside them; Trebell's short names for the model providers (`provider.*`), which a wait names (CONV-RETRY-01), with `provider.xai` the one string the strings check lets start in lower case; and the gallery's ids of U1-7, U1-8, U1-9, U1-10 and U1-12a: the conversation's sequences and its Markdown sequences, and the threads, composer and sidebar pages. Reason: U1-7, U1-8, U1-9, U1-10 and U1-12a.
- 2026-12-16 (R1-5): removed: `conv.turn.metaHarness`, as a turn with neither a model nor an access level shows the harness's own name (`harness.*`) and the module holds no string that is only a placeholder, which the strings check would match with any text; `sidebar.row.pr` and `sidebar.row.prMore`, as the pull request chip is drawn as data. The numbers section says that a share (the context meter's `18%`) and the chip's numbers have no string, as a clock has none. Reason: U1-7's repair, U1-10 and U1-12a.
- 2026-12-14 (R1-4): the strings of `02-sidebar.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `12-desktop.md` (the desktop notifications PRIN-ATTENTION-01 asks for) and `13-keyboard-and-focus.md`, and the project list's two of LAYOUT-START-01, `projects.loading` and `projects.failed`. Reason: spec part 3.
- 2026-12-14 (R1-4): the gallery's table gains `gallery.entry.conversation`, `gallery.entry.conversationRows`, `gallery.conversation.reload` and the eight `gallery.conversation.sequence.*` ids; `conv.context.tokens` says how its one form is written in the string module. Reason: U1-6 (7fbdf6fd).
- First written for `spec-M1-2` (R1-3).

## How to read it

- Every text follows the voice of PRIN-VOICE-01: sentence case, plain words, the app's own steps in the present tense with no ellipsis, digits for numbers, no exclamation marks, no dashes as punctuation, no three dots, no filler.
- `{name}` is a placeholder the UI fills: a number reads by PRIN-VOICE-02 (with thousands separators), a name or a path as it comes. A string that counts gives its forms as "one:" and "other:", picked by `{count}`.
- Every string starts as a sentence does, with a capital letter or a placeholder, as the strings check asks (`tests/ui-next-strings.test.mjs`). So a step's status, a file change's kind or an option's tag, which stands alone, starts with a capital ("Waiting for approval", "Added", "Default"), and the one form of a count that starts with its number is written with `{count}` ("{count} step"), which reads "1 step". A duration below a second is "Under 1s" where it stands alone, and a fold line has whole sentences of its own for it, which read "under 1s" inside them; money below a cent is "Under $0.01". The one string that starts in lower case is a brand its maker writes so, `provider.xai` ("xAI"), which the strings check lists by its id (`LOWER_CASE_BRANDS`). Two strings start with a sign, which the strings check does not take as it stands: the window title's count in brackets (`app.titleNeedsYou`) and macOS's Command key (`keys.mod.mac`). The string module holds neither yet; the item that adds them to it settles how the check takes them.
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
| `header.renameFailed` | Could not rename the thread. | Beside the title, before the server's reason, when it refused a rename |
| `header.renameOffline` | Could not rename the thread: the connection to Trebell's server is down. | The same for a rename made while the socket is down |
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
| `notice.setupUnconfirmed` | Could not confirm the active harness and provider. | Setup refresh failure, with Retry |
| `notice.mcpSignIn` | {server} needs you to sign in. | An MCP server's sign-in notice (M3) |
| `notice.mcpSignIn.action` | Sign in | Its action (M3) |
| `notice.update` | An update of Trebell Code is ready. | The update notice (M3) |
| `notice.update.action` | Restart to update | Its action (M3) |
| `notice.more` | one: {count} more; other: {count} more | The folded line of notices past the second |

## Empty and loading (LAYOUT-EMPTY-01, LAYOUT-LOADING-01, PRIN-NATIVE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harness.elsewhere` | This {harness} thread works in another environment. Continue it in the classic UI. | The strip of a thread this window can only read |
| `composer.mode` | Mode | The working mode picker of a harness with a Plan mode (COMPOSER-HARNESS-01) |
| `composer.mode.default` | Default | The harness's ordinary way of working |
| `composer.mode.plan` | Plan | Its Plan mode |
| `composer.agent` | Agent | The picker of the agents a harness lists |
| `composer.agent.default` | Default | The harness's own default agent |
| `composer.profile` | Account | The accounts a Claude Code thread can go on with (COMPOSER-HARNESS-03) |
| `composer.profile.running` | Stop the running turn before switching the account | Why the picker is off |
| `composer.profile.switching` | Checking the account | The same, while the server checks the picked one |
| `composer.profile.failed` | Could not switch to {profile}. | The note line, followed by the reason |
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
| `start.harness` | Harness | The harness picker's name (COMPOSER-HARNESS-02) |
| `start.harness.named` | {harness}, {profile} | The same, with one of the harness's profiles picked |
| `start.openFolder` | Open a folder | The picker's entry for a new folder |
| `start.general` | General chat | The picker's entry for no project |
| `start.path` | Folder path | The path field that stands for the folder picker in a browser tab |
| `start.pathOpen` | Open | Its button |
| `projects.loading` | Loading projects | The start screen's picker until the projects come (LAYOUT-START-01), and the palette's Projects (PALETTE-LIST-01) |
| `projects.failed` | Could not load the projects. | The same, when the read fails, followed by the reason and Retry (`action.retry`) |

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

## A part whose code cannot load (LAYOUT-ERROR-03)

| Id | Text | Where it shows |
|---|---|---|
| `part.failed` | This part of Trebell could not load. Reload Trebell to get it back. | In the part's place, over Reload (`action.reload`) |

## Startup failure (LAYOUT-ERROR-02)

| Id | Text | Where it shows |
|---|---|---|
| `startup.state` | Trebell Code could not load its local state | The startup failure when the state route answers 503, followed by the server's reason |
| `startup.noServer` | Trebell's server is not answering | The startup failure when the server does not answer |
| `startup.waiting` | Checking the active harness | A valid state with a slow setup response; also the composer's reason while it waits for setup |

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
| `provider.openai` | OpenAI | `{provider}` in a wait on the live tool line (CONV-RETRY-01), for the provider id `openai` of the turn's last model call |
| `provider.anthropic` | Anthropic | The same, `anthropic` |
| `provider.gemini` | Google Gemini | The same, `gemini` |
| `provider.xai` | xAI | The same, `xai`: the one string that starts in lower case, as its maker writes it, which the strings check lists by its id (`LOWER_CASE_BRANDS`, `tests/ui-next-strings.test.mjs`) |
| `provider.meta` | Meta | The same, `meta` |
| `provider.agentrouter` | AgentRouter | The same, `agentrouter` |
| `provider.justworker` | JustWorker.icu | The same, `justworker` |
| `provider.hcnsec` | HCNSec.cn | The same, `hcnsec` |
| `provider.vyceai` | VyceAi | The same, `vyceai`; a provider id with no name here reads `conv.wait.someProvider` |

## Numbers, times and units (PRIN-VOICE-02)

The forms every count, clock and duration takes. A running clock (`0:42`, `12:05`, `1:02:09`), a share (the context meter's `18%`, COMPOSER-CONTEXT-01), the pull request chip's numbers (`#42`, `#42 +1`, SIDEBAR-ROW-01) and a count with thousands separators are numbers only and have no string: each is drawn in an element of its own marked `data-tb-data`.

| Id | Text | Where it shows |
|---|---|---|
| `format.duration.underSecond` | Under 1s | A finished duration below a second where it stands alone: a step's tooltip, an opened step's facts. A fold line has whole sentences of its own for it (`conv.fold.*UnderSecond*`), which read "under 1s" inside them |
| `format.duration.seconds` | {seconds}s | A finished duration under a minute |
| `format.duration.minutes` | {minutes}m {seconds}s | A finished duration under an hour |
| `format.duration.minutesOnly` | {minutes}m | The same, with no seconds over |
| `format.duration.hours` | {hours}h {minutes}m | A finished duration of an hour or more (its seconds dropped) |
| `format.duration.hoursOnly` | {hours}h | The same, with no minutes over |
| `format.tokens.thousands` | {value}k | Tokens from 1,000 to under 1,000,000 |
| `format.tokens.millions` | {value}M | Tokens from 1,000,000 |
| `format.size.kilobytes` | {value} KB | A size under a megabyte |
| `format.size.megabytes` | {value} MB | A size from a megabyte |
| `format.money.underCent` | Under $0.01 | Money below a cent, where it stands alone |
| `format.age.now` | Now | An age under a minute, in lists |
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
| `conv.message.waits` | Waits until {harness} reads it | The same while its harness has it and has not read it |
| `conv.message.files` | Files sent with this message | The name of a message's list of files |

### Text, code and reasoning

| Id | Text | Where it shows |
|---|---|---|
| `conv.code.language` | Code | A code block's head when the block names no language (CONV-TEXT-02) |
| `conv.code.copy` | Copy code | A closed code block's Copy button |
| `conv.code.copied` | Copied | The same, for 1.5 s after a copy |
| `conv.code.copyFailed` | Copy failed | The same, when the clipboard refuses, until the next copy |
| `conv.retry` | Retrying. | Before what a harness says of a request it sends again by itself (CONV-RETRY-01) |
| `conv.retry.recovered` | Recovered after a retry | The same once the turn went on |
| `conv.retry.stopped` | Stopped while retrying | The same in a turn that ended first |
| `conv.retry.show` | Show why it was sent again | The name of its button while closed |
| `conv.retry.hide` | Hide why it was sent again | The same while open |
| `conv.plan` | Plan | The turn's plan or to-do list (CONV-PLAN-01) |
| `conv.plan.done` | {done} of {count} done | How far it is, in its row and over the composer |
| `conv.plan.show` | Show the plan's steps | The name of its button while closed |
| `conv.plan.hide` | Hide the plan's steps | The same while open |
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
| `conv.step.page` | Web page: {page} | A page on the web a tool opened, by its address without the protocol |
| `conv.step.helper` | Helper: {task} | An agent the agent gave a task to, by the task's words |
| `conv.step.helpers` | Wait for {count} helper / Wait for {count} helpers | The agent waits until those come back |
| `conv.step.helperTold` | Told a helper: {what} | The agent wrote to one of them |
| `conv.step.helperEnded` | Ended a helper | The agent closed one of them |
| `conv.step.skill` | Skill: {skill} | A skill the agent took up |
| `conv.step.later` | Planned for later: {what} | Work the agent set a time for, by its reason |
| `conv.step.asked` | one: Asked you a question, other: Asked you {count} questions | The agent's questions to the person |
| `conv.step.plan` | Proposed a plan | The end of Plan mode |
| `conv.step.todo` | To-do list | A change to the agent's to-do list, or a look at it, that shows as a step |
| `conv.step.backgroundCheck` | Checked on work in the background | A look at a command or helper that runs in the background |
| `conv.step.backgroundStop` | Stopped work in the background | The end of one |
| `conv.step.tools` | Looked for tools | A search through the tools the agent can load |
| `conv.step.imageView` | Looked at {file} | An image the model looked at (M2) |
| `conv.step.imageViewUnnamed` | Looked at an image | The same, with no path (M2) |
| `conv.step.imageGeneration` | Made an image | An image the model made (M2) |
| `conv.step.show` | Show the step's details | A step's name while closed (CONV-STEP-02) |
| `conv.step.hide` | Hide the step's details | The same while open |
| `conv.step.exitCode` | Exit code {code} | An opened command's facts |
| `conv.step.outputCut` | Output shortened | Under the output of a command whose harness kept only a part of it |
| `conv.step.outputLog` | Whole output: | Before the path of the file that holds all of it |
| `conv.step.copyPath` | Copy the path of the whole output | The name of the Copy after that path |
| `conv.step.cutAfter` | one: {count} more line not shown; other: {count} more lines not shown | Under the start of a long text or diff, cut |
| `conv.step.cutBefore` | one: {count} earlier line not shown; other: {count} earlier lines not shown | Above the end of a long command output, cut |
| `conv.step.created` | Created {file} | A change that made its file |
| `conv.step.create` | Create {file} | The same, not gone through |
| `conv.step.deleted` | Deleted {file} | A change that deleted its file |
| `conv.step.delete` | Delete {file} | The same, not gone through |
| `conv.step.moved` | Moved {file} to {to} | A change that moved its file |
| `conv.step.move` | Move {file} to {to} | The same, not gone through |
| `conv.step.createdFiles` | one: Created 1 file; other: Created {count} files | A change that made several files |
| `conv.step.createFiles` | one: Create 1 file; other: Create {count} files | The same, not gone through |
| `conv.step.deletedFiles` | one: Deleted 1 file; other: Deleted {count} files | A change that deleted several files |
| `conv.step.deleteFiles` | one: Delete 1 file; other: Delete {count} files | The same, not gone through |
| `conv.step.movedFiles` | one: Moved 1 file; other: Moved {count} files | A change that moved several files |
| `conv.step.moveFiles` | one: Move 1 file; other: Move {count} files | The same, not gone through |
| `conv.step.editedUnnamed` | Edited files | A change that went through and names no file |
| `conv.step.editUnnamed` | Edit files | The same, not gone through |
| `conv.step.linesAdded` | +{count} | The lines a change added, beside its words |
| `conv.step.linesRemoved` | −{count} | The lines it removed |
| `conv.step.lines` | Lines added: {added}, removed: {removed} | The tooltip of the two |
| `conv.step.change.added` | Added | An opened file change, by each file |
| `conv.step.change.changed` | Changed | The same |
| `conv.step.change.deleted` | Deleted | The same |
| `conv.step.change.moved` | Moved to {path} | The same |

### Step statuses (CONV-STEP-03)

| Id | Text | Where it shows |
|---|---|---|
| `conv.status.running` | Running | The name of a running step's clock |
| `conv.status.done` | Done | The name of a done step's mark |
| `conv.status.failed` | Failed | A failed step |
| `conv.status.declined` | Declined | A step whose approval was declined |
| `conv.status.notAllowed` | Not allowed | A step its access level or a rule refused |
| `conv.status.notRun` | Not run | A step that never ran |
| `conv.status.awaitingApproval` | Waiting for approval | A step waiting on its approval |
| `conv.status.stopped` | Stopped | A step a Stop or a failure cut off |
| `conv.status.pending` | Waiting to start | A relay harness's step not started yet (M2) |

### Groups (CONV-GROUP-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.changes.files` | one: {count} file changed, other: {count} files changed | The last row of a turn that changed files |
| `conv.changes.showFile` | Show what changed in {file} | The name of a file's line in that row, while its change is not shown |
| `conv.changes.hideFile` | Hide what changed in {file} | The same, while it is |
| `conv.changes.noLines` | Which lines changed is not known | A file opened there whose harness does not say |
| `conv.changes.sameLines` | No line of it changed | A file opened there that only moved |
| `conv.changes.more` | one: {count} more file not shown, other: {count} more files not shown | Under a list cut at 500 files |
| `conv.group.line.1` | {steps}: {kind1} | A group line of one kind of step (CONV-GROUP-01): `{steps}` from `conv.group.steps`, each `{kind}` a count from `conv.group.kind.*`, in CONV-GROUP-01's order |
| `conv.group.line.2` | {steps}: {kind1}, {kind2} | The same, two kinds |
| `conv.group.line.3` | {steps}: {kind1}, {kind2}, {kind3} | The same, three kinds ("4 steps: 1 command, 1 search, 2 reads") |
| `conv.group.line.4` | {steps}: {kind1}, {kind2}, {kind3}, {kind4} | The same, four kinds |
| `conv.group.line.5` | {steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5} | The same, five kinds |
| `conv.group.line.6` | {steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5}, {kind6} | The same, all six kinds |
| `conv.group.steps` | one: {count} step; other: {count} steps | The `{steps}` of a group line |
| `conv.group.kind.command` | one: {count} command; other: {count} commands | A group line's kinds |
| `conv.group.kind.edit` | one: {count} edit; other: {count} edits | The same |
| `conv.group.kind.write` | one: {count} write; other: {count} writes | The same |
| `conv.group.kind.search` | one: {count} search; other: {count} searches | The same |
| `conv.group.kind.read` | one: {count} read; other: {count} reads | The same |
| `conv.group.kind.other` | one: {count} other step; other: {count} other steps | The same |
| `conv.group.failed` | one: {count} failed; other: {count} failed | The mark beside a group line, or a fold line, when steps failed |

### Notices, errors, waits and limits

| Id | Text | Where it shows |
|---|---|---|
| `conv.context` | one: Trebell context, 1 file; other: Trebell context, {count} files | The context line (CONV-NOTICE-01) |
| `conv.context.tokens` | one: {count} token; other: {count} tokens | Beside it, `{count}` the tokens read by PRIN-VOICE-02 ("3.2k tokens"); its one form reads "1 token" |
| `conv.notice.warning` | Warning | The name of a warning's mark |
| `conv.error.noMessage` | The turn failed without saying why. | A failed turn with no message (CONV-ERROR-01) |
| `conv.end.noReply` | The turn finished without a reply. | A turn that completed with no reply |
| `conv.limit.month` | The monthly limit is used up. | Under a usage limit's line, which allowance it is, as far as the harness says (CONV-LIMIT-01) |
| `conv.limit.week` | The weekly limit is used up. | The same |
| `conv.limit.day` | The daily limit is used up. | The same |
| `conv.limit.days` | The {count}-day limit is used up. | The same, for a window of some days |
| `conv.limit.hours` | The {count}-hour limit is used up. | The same, of some hours |
| `conv.limit.minutes` | The {count}-minute limit is used up. | The same, of some minutes |
| `conv.limit.resetsToday` | It resets at {time}. | When it is back, on the same day |
| `conv.limit.resetsOn` | It resets on {day} at {time}. | When it is back, on another day |
| `conv.limit.more.self` | With credits on your account {harness} can go on sooner. | Where the person's account has none |
| `conv.limit.more.owner` | The owner of your workspace can add credits or raise the limit. | Where only the workspace's owner can |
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
| `conv.picture.show` | Show picture | Loads one picture of the web in the model's text (CONV-TEXT-04) |
| `conv.picture.always` | Always show pictures from {site} | The same, for every picture of its site from then on |
| `conv.picture.loading` | Loading the picture | The same, until it has come |
| `conv.picture.failed` | The picture could not be loaded. | The same, when its site did not give it |
| `conv.chart.loading` | Loading the chart {file} | A reply's chart until its page has loaded (CONV-TEXT-03) |
| `conv.chart.missing` | Chart not found: {file} | The same, whose file is gone |
| `conv.chart.failed` | Could not show the chart {file} | The same, whose file cannot be read |
| `conv.choice.model` | From here on: {model} | The line before a message that goes to another model than the turn before it (CONV-CHOICE-01) |
| `conv.choice.level` | From here on: Thinking {level} | The same for another Thinking level |
| `conv.choice.both` | From here on: {model}, Thinking {level} | The same for both |
| `conv.compaction.running` | Compacting the thread's context | The compaction divider while it runs (CONV-COMPACT-01) |
| `conv.compaction.done` | Compacted the thread's context | The same once done |
| `conv.compaction.held` | Compacted the thread's context: {before} full before | The same with how full the context was, a share of the model's window, while how full it is now is not known yet |
| `conv.compaction.freed` | Compacted the thread's context: {before} full before, {after} after | The same with both |
| `conv.compaction.heldTokens` | Compacted the thread's context: {before} tokens before | The same where the model's window is not known |
| `conv.compaction.freedTokens` | Compacted the thread's context: {before} tokens before, {after} after | The same with both |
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
| `conv.startup.check` | Checking {harness} | Checking the actual profile at startup |
| `conv.startup.launch` | Starting {harness} | Launching its process |
| `conv.startup.initialize` | Connecting to {harness} | Opening the protocol connection |
| `conv.startup.authenticate` | Signing in to {harness} | Only while the harness actually signs in |
| `conv.startup.load` | Loading the conversation | Loading an existing session |
| `conv.startup.resume` | Resuming the conversation | Resuming an existing session |
| `conv.startup.create` | Starting a new session | Requesting a new session |
| `conv.startup.model` | Setting the model | Applying the thread's model |
| `conv.working` | Working | The working line once the turn exists, beside its clock |
| `conv.working.waiting` | Waiting for you | The working line while a request waits on the person |
| `conv.working.stopping` | Stopping | The working line after a Stop, beside the Stop's clock |
| `conv.live.call` | Calling {model} | The live tool line while Native waits on its model (CONV-LIVE-02) |
| `conv.live.answering` | {model} is answering | The same once the call's text or reasoning starts to come |
| `conv.live.helpers` | Waiting for {count} helper / Waiting for {count} helpers | The same while nothing is open but the helpers the model gave work to |
| `conv.live.retry` | Waiting to send the request again | The live tool line while a harness waits to send its own request again (CONV-RETRY-01) |
| `conv.live.servers` | one: Starting the MCP server {names}; other: Starting the MCP servers {names} | The live tool line while a turn has done nothing yet and its harness still starts these |
| `conv.live.steps` | one: {step} and 1 more; other: {step} and {count} more | The same while several steps are open, `{step}` the words of the one that started last (CONV-STEP-01) |
| `conv.turn.meta` | {harness}, {model}, {access} | The right side of the working and fold lines |
| `conv.turn.metaNoModel` | {harness}, {access} | A turn with a known access level and no model name |
| `conv.turn.metaNoAccess` | {harness}, {model} | The same, for a turn with no access level. A turn with neither a model nor an access level shows the harness's own name alone (`harness.*`): the module holds no string that is only a placeholder, which the strings check would match with any text |
| `conv.stop` | Stop | The composer's button while a turn runs or a send is on its way and the draft is empty (CONV-STOP-01) |
| `conv.stop.tooltip` | Stop the turn | Its tooltip |
| `conv.stopping` | Stopping | The same button once Stop is pressed |
| `conv.forceStop` | Force stop | The live tool line's button once a Stop is unanswered |
| `conv.stop.unanswered` | one: {harness} has not stopped this turn 1 second after Stop. Force stop ends the turn and closes its session, and your next message starts it again.; other: {harness} has not stopped this turn {count} seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again. | The live tool line once a Stop is unanswered, `{count}` the server's wait in seconds |
| `conv.stop.notConnected` | Could not stop the turn: the connection to Trebell's server is down. | Beside Stop, pressed while the socket is down |
| `conv.stop.refused` | Could not stop the turn. | Beside Stop, before the server's reason, when it refused the Stop |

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
| `conv.fold.finishedUnderSecond` | one: Finished in under 1s, 1 step; other: Finished in under 1s, {count} steps | The fold line of a completed turn that took under a second (PRIN-VOICE-02) |
| `conv.fold.finishedUnderSecondNoSteps` | Finished in under 1s | The same, for a turn of no steps |
| `conv.fold.stoppedUnderSecond` | one: Stopped in under 1s, 1 step; other: Stopped in under 1s, {count} steps | The line of a stopped turn that took under a second |
| `conv.fold.stoppedUnderSecondNoSteps` | Stopped in under 1s | The same, for a turn of no steps |
| `conv.fold.failedUnderSecond` | one: Failed in under 1s, 1 step; other: Failed in under 1s, {count} steps | The fold line of a failed turn that took under a second |
| `conv.fold.failedUnderSecondNoSteps` | Failed in under 1s | The same, for a turn of no steps |
| `conv.fold.show` | Show the turn's work | The name of the turn's line, working or fold line, while the turn's work is folded (CONV-LIVE-01, CONV-FOLD-01) |
| `conv.fold.hide` | Hide the turn's work | The same while open |
| `conv.reply.copy` | Copy | The final reply's Copy |
| `conv.reply.copyName` | Copy the reply | Its name |
| `conv.reply.copied` | Copied | The same, for 1.5 s after a copy |
| `conv.reply.copyFailed` | Copy failed | The same, when the clipboard refuses |
| `conv.proposal` | Proposed plan | The name of the card of a plan the agent proposes (CONV-PROPOSAL-01) |
| `conv.proposal.more` | Show all of it | Opens a long plan that is folded to its beginning |
| `conv.proposal.less` | Show less | Folds it again |
| `conv.proposal.copy` | Copy the plan | The name of its Copy |
| `conv.proposal.save` | Save as a file | Saves the plan where the person keeps files |
| `conv.proposal.add` | Add to the project | Writes the plan into the project's plans folder |
| `conv.proposal.added` | In the project as {path} | Where it is, once it is written |
| `conv.proposal.addFailed` | Not added to the project: {reason} | The server's reason, when it could not be written |
| `conv.proposal.answer` | Answer a point | Opens the list of the plan's points |
| `conv.proposal.points` | The plan's points | That list's name |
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
| `conv.toEnd.new` | one: {count} new; other: {count} new | The same button's count |
| `conv.toEnd.withNew` | one: Go to the end of the thread, 1 new; other: Go to the end of the thread, {count} new | Its name with a count |
| `conv.history.loadEarlier` | Load earlier messages | The line above the loaded turns (CONV-HISTORY-01) |
| `conv.history.loading` | Loading earlier messages | The same while a page loads |
| `conv.history.failed` | Could not load earlier messages. | The same when a page failed, followed by the reason and Retry |

## The sidebar (02-sidebar)

A row's pull request chip (`#42`, `#42 +1`) is numbers drawn as data, with no string of its own (Numbers, times and units).

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.hide` | Hide the sidebar | The sidebar's top (SIDEBAR-TOP-01) |
| `sidebar.newThread` | New thread | The same |
| `sidebar.jump` | Search or jump to | The same, the button that opens the palette |
| `sidebar.search` | Search threads | The search field's name and hint (SIDEBAR-SEARCH-01) |
| `sidebar.searchClear` | Clear the search | Its clear button |
| `sidebar.noMatch` | No matching threads | The list when a search matches nothing |
| `sidebar.threads` | Threads | The list's heading, beside its count (SIDEBAR-LIST-01) |
| `sidebar.section.pinned` | Pinned | A section's heading |
| `sidebar.section.general` | General | The same |
| `sidebar.section.active` | Active | The same |
| `sidebar.section.snoozed` | Snoozed | The same |
| `sidebar.section.settled` | Settled | The same |
| `sidebar.row.untitled` | Untitled thread | A row, the header and a notification, for a thread with neither a name nor a message (SIDEBAR-ROW-01) |
| `sidebar.row.wakes` | Wakes {time} | A snoozed row in place of its age, and its tooltip with the full date |
| `sidebar.row.wakeDue` | Due to wake | A snoozed row whose wake time has passed |
| `sidebar.row.general` | General chat | A row's tooltip, for a thread with no project |
| `sidebar.row.activity` | Last activity {date} | A row's tooltip |
| `sidebar.row.menu` | Thread actions | A row's menu button |
| `sidebar.status.approval` | Waiting for your approval | A row's mark and tooltip (SIDEBAR-STATUS-01) |
| `sidebar.status.question` | Waiting for your answer | The same |
| `sidebar.status.form` | Waiting for you to fill in a form | The same |
| `sidebar.status.stopping` | Stopping | The same |
| `sidebar.status.working` | Working | The same |
| `sidebar.status.sending` | Sending | The same |
| `sidebar.status.failed` | Failed | The same, followed by the failure's message |
| `sidebar.status.finished` | Finished | The same |
| `sidebar.menu.pin` | Pin | The row's menu (SIDEBAR-MENU-01) |
| `sidebar.menu.unpin` | Unpin | The same, on a pinned thread |
| `sidebar.menu.snooze` | Snooze | The same |
| `sidebar.menu.wake` | Wake thread | The same, on a snoozed thread |
| `sidebar.menu.settle` | Settle | The same |
| `sidebar.menu.unsettle` | Un-settle | The same, on a settled thread |
| `sidebar.menu.fork` | Fork thread | The same, on a harness that can fork |
| `sidebar.menu.copyId` | Copy ID | The same |
| `sidebar.menu.archive` | Archive | The same |
| `sidebar.menu.delete` | Delete | The same |
| `sidebar.snooze.heading` | Snooze “{title}” | The snooze dialog's heading (SIDEBAR-SNOOZE-01) |
| `sidebar.snooze.for` | For | Its first way |
| `sidebar.snooze.until` | Until | Its second way |
| `sidebar.snooze.amount` | How long | The duration's field |
| `sidebar.snooze.minutes` | Minutes | The duration's unit |
| `sidebar.snooze.hours` | Hours | The same |
| `sidebar.snooze.days` | Days | The same |
| `sidebar.snooze.dateTime` | Date and time | Until's field |
| `sidebar.snooze.wakes` | Wakes {date} | The line under the two ways |
| `sidebar.snooze.past` | Pick a time in the future. | Beside Snooze, while the time has passed |
| `sidebar.snooze.whole` | Enter a whole number of 1 or more. | Beside Snooze, while the duration is not one |
| `sidebar.snooze.confirm` | Snooze | The dialog's main button |
| `sidebar.delete.question` | Delete “{title}”? This cannot be undone. | The delete dialog (SIDEBAR-DELETE-01) |
| `sidebar.delete.confirm` | Delete thread | Its main button |
| `sidebar.undo` | Undo | The undo toast's button (SIDEBAR-UNDO-01) |
| `sidebar.undo.pinned` | Thread pinned | The undo toast |
| `sidebar.undo.unpinned` | Thread unpinned | The same |
| `sidebar.undo.settled` | Thread settled | The same |
| `sidebar.undo.unsettled` | Thread un-settled | The same |
| `sidebar.undo.snoozed` | Thread snoozed | The same |
| `sidebar.undo.woken` | Thread woken | The same |
| `sidebar.undo.archived` | Thread archived | The same |
| `sidebar.undo.failed` | Could not put back “{title}”. | The toast's place when an Undo fails, followed by the reason |
| `sidebar.fail.pin` | Could not pin “{title}”. | The failure line (SIDEBAR-FAIL-01), followed by the reason |
| `sidebar.fail.unpin` | Could not unpin “{title}”. | The same |
| `sidebar.fail.snooze` | Could not snooze “{title}”. | The same |
| `sidebar.fail.wake` | Could not wake “{title}”. | The same |
| `sidebar.fail.settle` | Could not settle “{title}”. | The same |
| `sidebar.fail.unsettle` | Could not un-settle “{title}”. | The same |
| `sidebar.fail.fork` | Could not fork “{title}”. | The same |
| `sidebar.fail.archive` | Could not archive “{title}”. | The same |
| `sidebar.fail.delete` | Could not delete “{title}”. | The same |
| `sidebar.fail.copy` | Could not copy the ID of “{title}”. | The same, when the clipboard refuses |
| `sidebar.fail.offline` | The connection to Trebell's server is down, so nothing was changed. | The same, for an action while the socket is down |
| `sidebar.metaFailed` | The change to “{title}” was saved, but the classic UI may be out of date. | After a move, Archive or Undo succeeds but its metadata write fails, followed by the reason |
| `sidebar.loading` | Loading threads | The list's placeholder (SIDEBAR-EMPTY-01) |
| `sidebar.empty` | No threads yet. Send a message to start one. | An empty list |
| `sidebar.loadFailed` | Could not load threads. | A first read that failed, followed by the reason and Retry |
| `sidebar.refreshFailed` | Could not refresh threads. | A later read that failed over the list, followed by the reason and Retry |
| `sidebar.retrying` | Retrying | Retry while it runs |
| `sidebar.harness.connected` | Connected | The harness button's state (SIDEBAR-FOOTER-01) |
| `sidebar.harness.connecting` | Connecting | The same |
| `sidebar.harness.disconnected` | Not connected | The same |
| `sidebar.harness.starting` | Starting | The same, before Trebell says which harness runs |
| `sidebar.harness.configure` | Configure {harness} | The harness button's tooltip |
| `sidebar.harness.agent` | Agent harness | Under the name of a harness that is not Trebell Native |

## The composer (04-composer)

The context meter's share (`18%`) is a number drawn as data, marked `data-tb-data`, with no string of its own, as a clock is (Numbers, times and units).

| Id | Text | Where it shows |
|---|---|---|
| `composer.hint` | Type a message, / for commands, @ for files | The empty text box (COMPOSER-TEXT-01) |
| `composer.continue` | Continue | The button with nothing typed behind a turn that was stopped or failed (COMPOSER-CONTINUE-01) |
| `composer.continue.tooltip` | Go on from where the last turn stopped, without a message | Its tooltip |
| `composer.continuing` | Continuing | The same button once pressed, until the turn runs |
| `composer.continue.failed` | The turn could not go on. | The note line when the server refused it, followed by the reason |
| `composer.carryOut` | Carry it out | The button with nothing typed behind a turn that ended with a proposed plan (CONV-PROPOSAL-01) |
| `composer.carryOut.tooltip` | Tell the agent to do what its plan says | Its tooltip |
| `composer.carryOut.message` | Carry out the plan. | The message it sends |
| `composer.queue` | Queue | The button with a draft while a turn runs, by the setting (COMPOSER-FOLLOW-01) |
| `composer.queue.tooltip` | Send after this turn completes | Its tooltip |
| `composer.deny` | Deny with this | Beside Queue or Steer while a step's approval waits: the message goes as its refusal (REQUEST-REFUSE-01) |
| `composer.steer` | Steer | The same button, by the setting |
| `composer.steer.tooltip` | Send into the running turn | Its tooltip |
| `composer.off.connecting` | Connecting to Trebell's server | Send's tooltip while it is off (COMPOSER-SEND-01) |
| `composer.off.sending` | A message is being sent | The same |
| `composer.off.empty` | Type a message or attach a file to send | The same |
| `composer.off.tooLong` | one: The message is 1 character over the limit of 200,000. Shorten it or attach it as a file.; other: The message is {count} characters over the limit of 200,000. Shorten it or attach it as a file. | The same, and the note line (COMPOSER-TEXT-01) |
| `composer.off.uploading` | Waiting for the attached files to upload | Send's tooltip while it is off |
| `composer.off.opening` | Opening the thread | Send, Queue or Steer while reading the thread or refreshing permissions (COMPOSER-SEND-01) |
| `composer.off.level` | Pick another access level to send. | The same, while the harness will not run at the level shown; after the server's reason in the note line (COMPOSER-ACCESS-01) |
| `composer.off.openFailed` | Could not open this thread. | The failed read, with `action.retry` (COMPOSER-SEND-01) |
| `composer.off.modelsLoading` | Loading the models | The same |
| `composer.off.noModels` | {harness} has no models to offer. | The note line, followed by the server's reason and Configure |
| `composer.off.modelsFailed` | Could not load the models of {harness}. | The same, when the read fails |
| `composer.waitingFile` | Sends once {file} is attached | Send's tooltip while a picked file attaches |
| `composer.configure` | Configure | The note line's action, LAYOUT-MODAL-01's dialog in M1 |
| `composer.notSent` | Your message was not sent. | The note line after a send failed, followed by the server's reason (COMPOSER-SENT-01) |
| `composer.sendUnknown` | Trebell's server did not say whether this message went through, so its turn may still start. Your draft is kept. Check the conversation before you send it again. | The note line of a send whose submit was never answered, sent again too, or whose submission the server no longer knows after a reconnect: its draft is back in the composer (COMPOSER-SENT-01, WIRE-SUBMIT-01, WIRE-SUBMIT-05) |
| `composer.attach` | Attach files | The footer's + (COMPOSER-ATTACH-01) |
| `composer.drop` | Drop files to attach them | The composer while files are over it |
| `composer.attach.imageTooLarge` | {name} is over 10 MB, the most an image can be. | The note line, for a refused image |
| `composer.attach.fileTooLarge` | {name} is over 50 MB, the most a file can be. | The same, for any other file |
| `composer.attach.folder` | {name} is a folder, which cannot be attached. | The same, for a folder |
| `composer.attach.unreadable` | Could not read {name}. | The same, followed by the reason |
| `composer.attach.failed` | Could not attach {name}. | The same, when the server cannot keep it, followed by the reason |
| `composer.attach.leftOut` | one: A message holds up to 100 files, so 1 was left out.; other: A message holds up to 100 files, so {count} were left out. | The same, past 100 files |
| `composer.chip.uploading` | Uploading | A chip while its file uploads |
| `composer.chip.attaching` | Attaching | A chip while a file picked from the @ menu attaches |
| `composer.chip.remove` | Remove {name} | A chip's remove button |
| `composer.chip.pasted` | Pasted text | The chip of a long paste (COMPOSER-PASTE-01) |
| `composer.paste.failed` | Could not attach the pasted text, so it is in the message instead. | The note line, followed by the reason |
| `composer.mention.label` | Files | The @ menu's name (COMPOSER-MENTION-01) |
| `composer.mention.searching` | Searching | The same while it searches |
| `composer.mention.none` | No matching files | The same with no match |
| `composer.mention.failed` | Could not search the project's files. | The same when the search fails, followed by the reason and Retry |
| `composer.mention.attachFailed` | Could not attach {path}. | The same when a pick fails, followed by the reason and Retry |
| `composer.slash.label` | Commands | The / menu's name (COMPOSER-SLASH-01) |
| `composer.slash.none` | No matching commands | The same with no match |
| `composer.slash.compact` | Compact the thread's context | `/compact` in the menu |
| `composer.slash.plan` | Plan the work, then do it | `/plan` |
| `composer.slash.model` | Choose Trebell Native's model provider | `/model` |
| `composer.slash.pickModel` | Choose the model | `/model` on another harness |
| `composer.slash.planMode` | Plan first, then ask before the work starts | `/plan` on a harness with a Plan mode |
| `composer.slash.palette` | Open the command palette | `/palette` |
| `composer.slash.new` | Start a new thread | `/new` |
| `composer.slash.feedback` | Send OpenAI this thread and its logs, with your words | `/feedback`, on a Codex thread |
| `composer.slash.feedbackSent` | OpenAI has your feedback. | The composer's note once Codex has sent it |
| `composer.levels.now` | Codex goes on with it from its next step. | After a model, level or speed picked while a Codex turn runs, which took it (COMPOSER-HARNESS-01) |
| `composer.levels.next` | This turn goes on as it is. Your next message uses it. | The same, where the turn could not take it |
| `composer.plan.prompt` | Create a clear execution plan, then carry it out. | The words `/plan` puts in the draft |
| `composer.slash.failed` | Could not run {command}. | The note line, followed by the reason |
| `composer.model.label` | {harness}, {model} | The model picker (COMPOSER-MODEL-01) |
| `composer.model.choose` | Choose a model | The same, with no model picked |
| `composer.model.gone` | {model} is no longer offered. Choose a model to send. | The note line, for a thread whose model the list no longer has |
| `composer.thinking` | Thinking | The Thinking picker (COMPOSER-EFFORT-01) |
| `composer.thinking.default` | Default | Its first option, which sends no level, on every model that has no measured level |
| `composer.thinking.defaultNote` | The provider's own level | Under Default |
| `composer.option.default` | Default | Beside the level a model was measured at, in the Thinking picker (GPT-6 Luna's Max) |
| `composer.thinking.level.none` | None | A Thinking level's name, for the level id `none` |
| `composer.thinking.level.minimal` | Minimal | The same, `minimal` |
| `composer.thinking.level.low` | Low | The same, `low` |
| `composer.thinking.level.medium` | Medium | The same, `medium` |
| `composer.thinking.level.high` | High | The same, `high` |
| `composer.thinking.level.xhigh` | Extra high | The same, `xhigh` |
| `composer.thinking.level.max` | Max | The same, `max` |
| `composer.speed` | Speed | The Speed picker |
| `composer.speed.standard` | Standard | Its options |
| `composer.speed.fast` | Fast | The same |
| `composer.speed.fastNote` | Faster answers, at a higher price | Under Fast |
| `composer.access` | Access | The access level picker's name (COMPOSER-ACCESS-01); its options are `access.*` |
| `composer.workspace.thisFolder` | This folder | The footer's workspace in a project |
| `composer.context` | Context | The context meter's name (COMPOSER-CONTEXT-01) |
| `composer.context.tip` | {used} of {window} tokens in the last request, {total} in this turn so far | Its tooltip |
| `composer.context.tipNoWindow` | {used} tokens in the last request, {total} in this turn so far | The same, with no window known |
| `composer.context.compact` | Compact the thread's context | Its tooltip's last line, and the meter's press |
| `queue.editing` | Editing a queued message | The composer while a follow-up is edited (COMPOSER-QUEUE-01) |
| `queue.save` | Save | Its button; Cancel is `action.cancel` |
| `queue.label` | Queued messages | The accessible name of the queue (COMPOSER-QUEUE-01) |
| `queue.waiting` | These messages are waiting. Send one now or finish another turn to continue. | The queue after a turn was stopped or failed |
| `queue.sendNow` | Send now | A queued follow-up's button |
| `queue.sendNow.off` | {harness} cannot take a message into its running turn. Send now works once the turn ends. | Its tooltip while a turn runs that takes no message in |
| `queue.sendNow.command` | {command} runs as a turn of its own, once this one ends. | Its tooltip while a turn runs and the message starts with a command of the agent's |
| `queue.edit` | Edit | The same |
| `queue.remove` | Remove | The same |
| `queue.move` | Move message | The menu for moving one message |
| `queue.up` | Move up | Its menu |
| `queue.down` | Move down | The same |
| `queue.sending` | Sending | A follow-up on its way |
| `queue.files` | one: {count} file; other: {count} files | A follow-up's files |
| `queue.missing` | Not sent. Missing files: {files}. | Send now found one or more files missing |
| `queue.notSent` | Not sent. | Under a queued message the server could not start, before why in the server's words |
| `queue.failed` | Could not change the queue. | A change or a file check failed |
| `queue.readFailed` | Could not read the queue. | A failed list read with Retry |
| `queue.changed` | The queued message changed. Check the queue before trying again. | A conflicting edit in another window |
| `queue.restore` | Keep as draft | The alternative to overwriting another edit |

## Requests (05-requests)

| Id | Text | Where it shows |
|---|---|---|
| `request.approval.command` | Command needs approval | An approval card's title when the harness gives none (REQUEST-APPROVAL-01) |
| `request.approval.files` | File changes need approval | The same, for file changes |
| `request.approval.network` | Network access needs approval | The same, for a network host |
| `request.approval.access` | Additional access requested | The same, for more access |
| `request.access` | More access than this level gives: | An approval card, over the lines that name what is asked for (the server's words) |
| `request.below` | There is more. Scroll to see all of it. | Under a part of a request's card that scrolls, and beside its buttons, while something lies below its edge |
| `request.between` | one: {count} more character in between; other: {count} more characters in between | In a very long command, between its start and its end |
| `request.showAll` | Show the whole command | Under it |
| `request.file.add` | New file | An approval card, beside a file a change touches |
| `request.file.delete` | Deletes the file | The same |
| `request.file.write` | Writes the whole file | The same, where the harness gives only the new text and nothing says whether the file is there |
| `request.file.move` | Moves to {path} | The same |
| `request.file.added` | one: {count} line added; other: {count} lines added | An approval card, beside a file a change touches |
| `request.file.removed` | one: {count} line removed; other: {count} lines removed | The same |
| `request.file.secret` | Its lines are not shown here, since it can hold passwords or keys. | Under such a file |
| `request.moreFiles` | one: {count} more file; other: {count} more files | Under the files an approval names, where the change touches more |
| `request.deny` | Deny | An approval card's buttons |
| `request.note` | Say why, or what to do instead | An approval card, the line a refusal's words are written in (REQUEST-REFUSE-01) |
| `request.denyNote` | {option} with this note | The refusing button while that line holds words; option: its own word (Deny, Reject) |
| `request.denyStop` | Deny and stop | An approval card's button that ends the turn too |
| `request.allowSession` | Allow session | The same |
| `request.allowCommands` | Allow commands this session | The same, where the session covers commands |
| `request.allowEdits` | Allow edits this session | The same, where the session covers edits |
| `request.allowOnce` | Allow once | The same, the main button |
| `request.waitingIn` | Waiting in {thread} | A card shown outside its thread (REQUEST-PLACE-01) |
| `request.more` | one: {count} more question waiting; other: {count} more questions waiting | A question card with more waiting |
| `request.answered.allowOnce` | Allowed once | An answered card's line (REQUEST-ANSWER-01, CONV-REQ-01) |
| `request.answered.allowSession` | Allowed for this session | The same |
| `request.answered.deny` | Denied | The same |
| `request.answered.note` | Denied, and told the agent: {note} | A card's line once it was refused with a note |
| `request.answered.stop` | Denied, and the turn stopped | The same, with "Deny and stop" |
| `request.answered.option` | Answered: {option} | The same, for the harness's own choice |
| `request.answered.question` | Answered | The same, for a question or form |
| `request.answered.cancelled` | Cancelled | The same, for a question or form cancelled |
| `request.answered.declined` | Declined | The same, for a form declined |
| `request.question.open` | The work goes on meanwhile. Answer when you like. | A question its agent goes on working beside (REQUEST-OPEN-01) |
| `request.asked.answer` | You said: {answer} | Under a question the thread keeps (REQUEST-KEPT-01); answer: the choices picked, the person's own words, or the files alone |
| `request.asked.secret` | You gave an answer that only the agent reads | The same, for a password or a key |
| `request.asked.none` | Not answered | The same, for one left without an answer |
| `request.asked.waiting` | Waiting for an answer | The same, while it waits in another window |
| `request.asked.files` | Attached: {files} | Under the answer, the files that went with it |
| `request.asked.others` | Other choices: {choices} | Under the answer, the choices not picked |
| `request.asked.choices` | Choices: {choices} | Under a question without an answer, the choices there are |
| `request.settled` | No longer waiting for an answer | A card the server settled without this window's answer |
| `request.moved` | Waiting for an answer in another window | A card whose request the server gave to another window while this one's connection was down (REQUEST-ANSWER-01) |
| `request.notSent` | Your answer was not sent. | A card whose answer did not go, followed by the reason |
| `request.sendAgain` | Send again | Its button |
| `request.question.title` | {harness} asks | A question card's title (REQUEST-QUESTION-01) |
| `request.question.own` | Your own answer | Its field |
| `request.question.attach` | Attach files | Its files' button |
| `request.question.submit` | Submit | Its main button; Cancel is `action.cancel` |
| `request.question.needsAnswer` | Answer every question to submit | Submit's tooltip while it is off |
| `request.question.files` | one: {count} file of 100; other: {count} files of 100 | Its files' count |
| `request.form.refused` | {server} asked for a form, which this version of the new UI cannot show. It was refused, and the turn was told why. | The turn's warning for a refused form (REQUEST-FORM-01) |
| `request.form.title` | {server} asks | A form card's title |
| `request.form.decline` | Decline | Its actions also use `action.cancel` and `request.question.submit` |
| `request.form.choose` | Choose an option | An unanswered single choice |
| `request.form.yes` | Yes | A form's yes or no that can stay unanswered (REQUEST-FORM-01) |
| `request.form.no` | No | The same |
| `request.form.atLeast` | Choose at least {count} | Under a question or a form's field that wants several choices |
| `request.form.atMost` | Choose at most {count} | The same |
| `request.form.exactly` | Choose {count} | The same |
| `request.form.between` | Choose {min} to {max} | The same |
| `request.form.required` | Required | A required field's label |
| `request.form.requiredField` | {label} is required. | A missing answer |
| `request.form.invalid` | Check the value for {label}. | An invalid choice or value |
| `request.form.email` | {label} must be a valid email address. | The email check |
| `request.form.uri` | {label} must be a full address. | The address check |
| `request.form.number` | {label} must be a number. | The number check |
| `request.form.integer` | {label} must be a whole number. | The integer check |
| `request.form.minimum` | {label} must be at least {limit}. | A number below its minimum |
| `request.form.maximum` | {label} must be at most {limit}. | A number above its maximum |
| `request.form.minLength` | one: {label} needs at least {count} character.; other: {label} needs at least {count} characters. | A short answer |
| `request.form.maxLength` | one: {label} allows at most {count} character.; other: {label} allows at most {count} characters. | A long answer |
| `request.form.minItems` | one: {label} needs at least {count} selection.; other: {label} needs at least {count} selections. | Too few choices |
| `request.form.maxItems` | one: {label} allows at most {count} selection.; other: {label} allows at most {count} selections. | Too many choices |

## The palette (08-palette-and-find)

| Id | Text | Where it shows |
|---|---|---|
| `palette.name` | Command palette | The palette's name (PALETTE-OPEN-01) |
| `palette.field` | Search for a command, a thread or a project | Its field's hint |
| `palette.loading` | Loading | Its lists while its code loads |
| `palette.group.commands` | Commands | A group's name (PALETTE-LIST-01) |
| `palette.group.threads` | Threads | The same |
| `palette.group.projects` | Projects | The same |
| `palette.none` | Nothing matches | The palette with no match |
| `palette.project` | New thread in {project} | A project's entry |
| `palette.cmd.newThread` | New thread | A command's entry |
| `palette.cmd.newGeneral` | New General chat | The same |
| `palette.cmd.openFolder` | Open a folder | The same |
| `palette.cmd.stop` | Stop the turn | The same |
| `palette.cmd.pin` | Pin the thread | The same |
| `palette.cmd.unpin` | Unpin the thread | The same |
| `palette.cmd.settle` | Settle the thread | The same |
| `palette.cmd.unsettle` | Un-settle the thread | The same |
| `palette.cmd.rename` | Rename the thread | The same |
| `palette.cmd.copyId` | Copy the thread's ID | The same |
| `palette.cmd.hideSidebar` | Hide the sidebar | The same |
| `palette.cmd.showSidebar` | Show the sidebar | The same |
| `palette.cmd.showPanel` | Show the right panel | The same |
| `palette.cmd.hidePanel` | Hide the right panel | The same |
| `palette.cmd.light` | Switch to light | The same |
| `palette.cmd.dark` | Switch to dark | The same |
| `palette.cmd.searchThreads` | Search threads | The same |
| `palette.cmd.model` | Choose a model | The same |
| `palette.cmd.settings` | Settings | The same |
| `palette.cmd.usage` | Usage | The same |
| `palette.cmd.backToClassic` | Back to classic | The same |

## The desktop (12-desktop)

| Id | Text | Where it shows |
|---|---|---|
| `desktop.notify.approval.title` | Approval needed | A desktop notification's title (DESKTOP-NOTIFY-01) |
| `desktop.notify.approval.body` | {thread} is waiting for your approval. | Its body |
| `desktop.notify.question.title` | Question for you | The same |
| `desktop.notify.question.body` | {thread} is waiting for your answer. | The same |
| `desktop.notify.form.title` | Form waiting | The same |
| `desktop.notify.form.body` | {thread} is waiting for you to fill in a form. | The same |
| `desktop.notify.finished.title` | Turn finished | The same |
| `desktop.notify.finished.body` | {thread} finished its turn. | The same |
| `desktop.notify.failed.title` | Turn failed | The same |
| `desktop.notify.failed.body` | {thread} stopped with an error. | The same |

## Keys (13-keyboard-and-focus)

| Id | Text | Where it shows |
|---|---|---|
| `keys.ctrl` | Ctrl | A key's name where a shortcut shows (KEYS-TABLE-01) |
| `keys.shift` | Shift | The same |
| `keys.alt` | Alt | The same |
| `keys.mod.mac` | ⌘ | Mod on macOS |
| `keys.enter` | Enter | The same |
| `keys.tooltip` | {name}, {keys} | A tooltip that gives a command's key (COMPONENT-TIP-01) |

## Shown by the scaffold until their items are built

The scaffold of U1-1 shows these while the screens their items describe are not built yet. Each goes when its item is built.

| Id | Text | Where it shows, and what takes its place |
|---|---|---|
| `home.title` | No threads here yet | Home's placeholder; the start screen of LAYOUT-HOME-01 and LAYOUT-START-01 takes its place |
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
| `gallery.entry.conversation` | A conversation drawn from the server's frames |
| `gallery.entry.conversationRows` | The conversation's rows, one of each kind |
| `gallery.entry.threads` | Threads opened in turn, with their earlier turns, their places and the cache |
| `gallery.threads.list` | Threads |
| `gallery.threads.notice` | A notice above the conversation |
| `gallery.threads.draft` | A draft under the conversation |
| `gallery.entry.composer` | The composer under a thread's conversation, with a draft for each thread |
| `gallery.composer.places` | Drafts |
| `gallery.composer.new` | A new draft |
| `gallery.entry.sidebar` | The sidebar with threads in every section and state |
| `gallery.conversation.reload` | Open it again after a reload |
| `gallery.conversation.sequence.liveTurn` | A Native turn with its context, a warning, a steered message and its reply |
| `gallery.conversation.sequence.storedTurns` | A thread opened again: imported replies, a reply a restart cut off and an unknown step |
| `gallery.conversation.sequence.turnEnds` | Turns that failed, finished without a reply or stopped |
| `gallery.conversation.sequence.compactions` | Compactions: the person's Compact, a send's and a refused one |
| `gallery.conversation.sequence.reopenedCompaction` | A thread compacted through its third turn, opened again |
| `gallery.conversation.sequence.outOfDate` | The shown thread out of date, read again |
| `gallery.conversation.sequence.brokenRow` | A row that breaks while drawing |
| `gallery.conversation.sequence.longReplies` | Long replies and code blocks |
| `gallery.conversation.sequence.toolTurn` | A Native turn of tools: a search, a read, the tests and a write |
| `gallery.conversation.sequence.parallel` | Reads side by side, and writes that wait on their approval |
| `gallery.conversation.sequence.reasoning` | A turn that thinks before it writes |
| `gallery.conversation.sequence.folds` | Stored turns that fold, their steps grouped and opened |
| `gallery.conversation.sequence.stopped` | A turn that ended while its step ran, and a stopped turn |
| `gallery.conversation.sequence.stopping` | A Stop the turn does not answer |
| `gallery.conversation.sequence.resumedRunning` | A thread opened while its command runs |
| `gallery.conversation.sequence.clock` | The working line's clock, and each turn's model |
| `gallery.conversation.sequence.waits` | Waits to send a call again |
| `gallery.conversation.sequence.brokenStep` | A command step that breaks while drawing |
| `gallery.conversation.sequence.markdownReply` | A reply in Markdown whose code block closes as it streams |
| `gallery.conversation.sequence.markdownStream` | A 20 KB reply in Markdown at the server's pace |
| `gallery.conversation.sequence.markdownFirst` | The first reply after a load, in Markdown |
| `gallery.conversation.sequence.markdownResync` | A missing piece of a Markdown reply, read again |
| `gallery.conversation.sequence.markdownKinds` | A reply in Markdown with a heading, a list, a table, links and a code block |
