# Strings

Every string the new UI shows, with its id, its text and where it shows. The UI takes each string from its string module by id (`ui-next/src/strings/strings.ts`, U1-1), and the module follows this file: a string the UI shows has an id here, and an id here is used by the UI (PRIN-VOICE-03). A chapter that quotes a string gives its first text; from then on this file is where it lives, and a change of wording is a change here.

This part holds the strings of `01-layout.md` (with the principles' strings its screens draw), `02-sidebar.md`, `03-conversation.md`, `04-composer.md`, `05-requests.md`, `08-palette-and-find.md`, `09-settings.md`, `10-usage.md`, `11-welcome.md`, `12-desktop.md`, `13-keyboard-and-focus.md`, `17-harnesses.md`, `18-connections.md`, `19-providers.md`, `06-right-panel.md`, `07-terminal.md`, `20-git.md`, `21-browser.md`, `22-work.md`, `23-recovery.md`, `24-projects.md` and the error screen. Later chapters add theirs.

**Changelog.**

- 2026-12-25 (M4-spec): The strings of the second half of step 4: a section each for 07-terminal, 22-work, 23-recovery and 24-projects, and at the end of theirs what 02-sidebar, 03-conversation, 04-composer, 05-requests, 08-palette-and-find, 12-desktop and 13-keyboard-and-focus add; the shell, the notices, the start screen; Settings, with Dictation as a section of its own; the table of commands. Rows that change with step 4 give their later words in their last column. `log.can.fork.not` names a thread with @, as COMPOSER-MENTION-01 has it. New at the question before going back: `checkpoint.back.background`. Strings that stood here already and that these chapters need too are used again. Reason: the second half of the spec of step 4.
- 2026-12-25 (M4-spec): The strings of the first half of step 4: a section each for 06-right-panel, 20-git and 21-browser, and what they add to the shared actions, the shell, the right panel, Settings (its sections, a slow action, General, Appearance, the table of commands) and Connections and Git. The names of four tabs that are gone went with them (Context, Goal, Agents, Runtime), and so did `settings.desktop.signIns`, which was never shown. `settings.shortcuts.cmd.copyReference`, `settings.access.browser.about` and `git.templates.about` keep their words until step 4 is built and name the ones they have from then on; How to read it says how such a row changes. Strings that stood here already and that these chapters need too are used again and name the new place. Reason: 06-right-panel, 20-git, 21-browser.
- 2026-12-25 (S3-10): The strings of what was used, of the chart, the latest turns, the records and the closer look are used. `usage.left.classic` says of the first part of Usage that it is still the classic UI's, until it is built. `dialog.classicSettings` no longer names Usage. `composer.slash.usage` is the command that opens it. `models.countAs.done`, `.left`, `.failed` and `.noOther` say what came of counting a model as another. `models.look.shareCostSmall` is for a small share within the sentence.
- 2026-12-25 (S3-7): Prices: `models.prices.more`, under a search that finds more than it shows; `models.price.removed`, the toast with Undo; `models.price.oneNumber`, for a model no price can turn into a cost. Storage says how many usage records went (`settings.storage.now.usage`). The strings of Usage that are used so far are in a module of their own, `ui-next/src/strings/usage.ts`, which the string module takes in.
- 2026-12-25 (S3-1): `settings.look.contrast.softerBy` and `settings.look.contrast.strongerBy`: the slider says at every step how far it stands from the middle, where its two ends alone had a word.
- 2026-12-25 (S3-4): `settings.key.cannotTell`, for a saved key whose test could not be made, and two of the gallery's page of Settings. The strings of a harness's key are in `ui-next/src/strings/harnesses.ts` and those of Models in `ui-next/src/strings/providers.ts`.
- 2026-12-25 (S3-3): Storage: what could not all be cleaned is a sentence for each kind (`settings.storage.now.*.failed`) in the place of one with a gap for its name. `settings.storage.steps.days` is for a number of days that was not set in Settings. A size stands in brackets after its count, as in what was deleted: "1,840, 2.3 GB" read as one number. `settings.storage.shrink.noSpace` is gone, since no database is written anew as a whole, and `settings.storage.failed.again`: a second failure reads "Still could not read this." in every section (`settings.readFailed.again`).
- 2026-12-24 (S3-1): the strings General and the Settings window use are in the UI's own module, `ui-next/src/strings/settings.ts`, which the string module takes in. `settings.elsewhere`, `start.folderFailed`, `start.restore` and the gallery's page of Settings are new here, `dialog.classicSettings` says what is still in the classic UI, `settings.general.continue.classic` is gone, and five counted strings write their two forms as the others do. A test holds every string of the module to this file.
- 2026-12-24 (M3-spec): The strings of step 3: a section each for 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers, and what they add to the shared actions, the notices, the start screen, the right panel, the numbers, the conversation, the sidebar, the composer and the palette. `composer.profile`, `composer.profile.running` and `composer.profile.switching` name a profile, no longer an account. `conv.retry.recovered` and `conv.retry.stopped`, which stood here twice, stand once. Reason: the spec of step 3.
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
- Every string starts as a sentence does, with a capital letter or a placeholder, as the strings check asks (`tests/ui-next-strings.test.mjs`). So a step's status, a file change's kind or an option's tag, which stands alone, starts with a capital ("Waiting for approval", "Added", "Default"), and the one form of a count that starts with its number is written with `{count}` ("{count} step"), which reads "1 step". A duration below a second is "Under 1s" where it stands alone, and a fold line has whole sentences of its own for it, which read "under 1s" inside them; money below a cent is "Under $0.01". The one string that starts in lower case is a brand its maker writes so, `provider.xai` ("xAI"), which the strings check lists by its id (`LOWER_CASE_BRANDS`). Two strings start with a sign, which the strings check does not take as it stands: the window title's count in brackets (`app.titleNeedsYou`) and macOS's Command key (`keys.mod.mac`). The string module holds neither yet; the item that adds them to it settles how the check takes them. So it is with the sentences of 20-git that begin with a thread's name in quotes (`gitTab.busy`, "“{thread}” works in this folder."), and with those of the chapters after it that do.
- A clock or a duration shown beside a string (`Working` and `0:42`) is a number in its own element, not part of the string (PRIN-VOICE-02).
- The rows of `palette.words.*` are never shown: the palette looks in them (PALETTE-LIST-01).
- Words the server sends (a harness's error, a provider's reason, a file name, a command line, the model's text) show as they come and are not here; they sit in elements marked `data-tb-data`.
- "M2", "M3", "M4" mark a string first shown in that milestone; a row with no mark is shown in M1. In the sections of 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers a row with no mark is shown in M3, and in those of 06-right-panel, 07-terminal, 20-git, 21-browser, 22-work, 23-recovery and 24-projects in M4. "The same" means the same place as the row above, and a row that needs a milestone mark has its own.
- A text that changes with a later milestone keeps its words here until then, and its last column gives the new ones, after "From M4 it reads". The item that brings them changes this row and the string module together, so the two always read the same.
- A line that lists a varying number of entries (the kinds a group line counts) has one whole string for each number of entries, `conv.group.line.1` to `conv.group.line.6`, so nothing is put together in code (PRIN-VOICE-03); the entries fill it in the order its item gives.

## The window and shared actions

| Id | Text | Where it shows |
|---|---|---|
| `app.name` | Trebell Code | The window's title (PRIN-ATTENTION-01); the error report's heading |
| `app.titleNeedsYou` | ({count}) Trebell Code | The window's title while threads need the person (PRIN-ATTENTION-01) |
| `action.backToClassic` | Back to classic | The error screen, the startup failure, the version notice and the lane's harness notes |
| `action.retry` | Retry | A thread that failed to open, the startup failure, a history page that failed |
| `action.reload` | Reload | The version notice; a conversation row that could not be shown (`conv.row.reload`) |
| `action.cancel` | Cancel | The classic Settings dialog (LAYOUT-MODAL-01); from M3 every question, form and slow action that can be stopped |
| `action.dismiss` | Dismiss | A notice that has no end of its own (LAYOUT-NOTICES-01) |
| `action.add` | Add | A form's or a result's button (M3) |
| `action.add.doing` | Adding | The same while it runs (M3) |
| `action.edit` | Edit | An entry of a list (SETTINGS-LIST-01) (M3) |
| `action.save` | Save | A form, a key, a theme while it is made (M3) |
| `action.save.doing` | Saving | The same while it runs, and a row whose save takes longer than 200 ms (SETTINGS-SAVE-01) (M3) |
| `action.remove` | Remove | Last in an opened entry; a key's row (M3) |
| `action.remove.doing` | Removing | The same while it runs (M3) |
| `action.replace` | Replace | A key's row (SETTINGS-KEY-01) (M3) |
| `action.install` | Install | A harness's row (M3) |
| `action.install.doing` | Installing | The same while it runs (M3) |
| `action.update` | Update | A harness's row (M3) |
| `action.update.doing` | Updating | The same while it runs (M3) |
| `action.signIn` | Sign in | A harness, a host, an MCP server (M3) |
| `action.signIn.doing` | Signing in | The same while it runs (M3) |
| `action.signOut` | Sign out | The same (M3) |
| `action.signOut.doing` | Signing out | The same while it runs (M3) |
| `action.test` | Test | A key's row, short texts (M3) |
| `action.test.doing` | Testing | The same while it runs (M3) |
| `action.bringIn` | Bring in | Chats, projects, servers, themes (M3) |
| `action.bringIn.doing` | Bringing in | The same while it runs (M3) |
| `action.refresh` | Refresh | The head of a section, of a list and of Usage; a harness's row (M3) |
| `action.refresh.doing` | Refreshing | The same while it reads (M3) |
| `action.copy` | Copy | The version, a path, the facts of a report (M3) |
| `action.copied` | Copied | The same, for 1.5 s after a copy (M3) |
| `action.open` | Open | A folder; a notice that leads to a setting (M3) |
| `action.show` | Show | A covered address (SETTINGS-ADDRESS-01) (M3) |
| `action.hide` | Hide | The same while it is shown (M3) |
| `action.play` | Play | Beside a sound (SETTINGS-ALERTS-01) (M3) |
| `action.putBack` | Put back | A setting that is not as it came (SETTINGS-CHANGED-01) (M3) |
| `action.delete` | Delete | A theme, old steps, old usage records (M3) |
| `action.back` | Back | A section in a narrow window; Find themes; Licences (M3) |
| `action.lookAgain` | Look again | Where something was looked for and is looked for once more: Git that is missing or does not work (GIT-NONE-01), web servers (BROWSER-SERVERS-01) (M4) |
| `action.lookAgain.doing` | Looking | The same while it looks (M4) |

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
| `layout.resize.list` | Resize the list | The border between a list in the panel and what is opened from it (PANEL-ROOM-01) (M4) |
| `header.showSidebar` | Show the sidebar | The header's sidebar button while the sidebar is hidden (LAYOUT-HEADER-01) |
| `header.general` | General chat | The header's project name for a thread with no project |
| `header.newThread` | New thread | The header's title for a draft |
| `header.rename` | Rename the thread | The header title's tooltip |
| `header.titleInput` | Thread title | The rename field's name |
| `header.renameFailed` | Could not rename the thread. | Beside the title, before the server's reason, when it refused a rename |
| `header.renameOffline` | Could not rename the thread: the connection to Trebell's server is down. | The same for a rename made while the socket is down |
| `header.panelShow` | Show the right panel | The header's panel button while the panel is closed |
| `header.panelHide` | Hide the right panel | The header's panel button while the panel is open |
| `header.terminal` | Terminal | The header's terminal button; its tooltip gives `palette.cmd.openTerminal` or `palette.cmd.closeTerminal` with the key (M4) |
| `pages.back` | Back to the thread | The mark at the sidebar's top, on a page (SIDEBAR-TOP-01) (M4) |
| `pages.toDraft` | Back to your draft | The same, when a draft showed before the page (M4) |
| `header.project.menu` | {project}, menu of the project | The name of the project's button for a screen reader (LAYOUT-HEADER-01) (M4) |
| `header.noBranch` | On no branch | The header, a project's row, for a folder on no branch (M4) |
| `header.notCommitted` | one: {count} not committed; other: {count} not committed | The branch's tooltip; a project's row (M4) |
| `header.more` | More | The menu of what does not fit in the header (M4) |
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
| `notice.nativeKey.action` | Settings | Its action, which opens LAYOUT-MODAL-01's dialog in M1 and M2, and the provider's key in Settings from M3 (`models.key`) |
| `notice.harnessNotReady` | {harness} is not ready. | The harness notice, followed by the server's status in its own words, from M3 by the sentence of its state (HARNESS-STATE-01) |
| `notice.harnessNotReady.action` | Settings | The harness notice's action, which opens that harness's row (M3) |
| `notice.setupUnconfirmed` | Could not confirm the active harness and provider. | Setup refresh failure, with Retry |
| `notice.mcpSignIn` | {server} needs you to sign in. | An MCP server's sign-in notice (M3) |
| `notice.mcpSignIn.own` | {harness}'s server {server} needs you to sign in. | The same, for a harness's own server (M3) |
| `notice.mcpSignIn.action` | Sign in | Its action (M3) |
| `notice.mcpSignIn.off` | Switch off | Its second action (M3) |
| `notice.mcpSignIn.switchedOff` | {server} is switched off | The toast after it, with Undo (M3) |
| `notice.mcpSignIn.settings` | Settings | Its third action, which opens that server in Connections (M3) |
| `notice.update` | An update of Trebell Code is ready. | The update notice (M3) |
| `notice.update.action` | Restart to update | Its action (M3) |
| `notice.update.out` | Trebell Code {version} is out. | The update notice while a new version is not loaded yet (LAYOUT-NOTICES-01) (M3) |
| `notice.update.out.action` | What is new | Its action, which opens `about.update` (M3) |
| `notice.saveFailed` | Could not save “{setting}”. | The notice of a setting whose save failed out of sight, with `action.open` (M3) |
| `notice.jobFailed` | Not finished: {job}. | The notice of a slow action that failed out of sight, `{job}` being `settings.job.name.*` or its chapter's name for it, with `action.open` (M3) |
| `notice.budget.near` | {percent} of your budget for {month} is used. | The notice at 80%, with `action.open`, waits for the owner with USAGE-BUDGET-01 (M3) |
| `notice.budget.full` | Your budget for {month} is used up. | The notice at the full amount, the same, waits for the owner with USAGE-BUDGET-01 (M3) |
| `notice.clone` | Cloning {project}, {percent} | The notice of a clone, with `action.cancel`; a project's row and the picker (PROJECT-CLONE-01) (M4) |
| `notice.clone.failed` | Could not clone {project}. | The same once it failed, before the reason, with `action.retry` (M4) |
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
| `composer.profile` | Profile | The profiles a Codex or Claude Code thread can go on with (COMPOSER-HARNESS-03); it reads Account until M3 is built |
| `composer.profile.running` | Stop the running turn before switching the profile | Why the picker is off; it names the account until then |
| `composer.profile.switching` | Checking the profile | The same, while the server checks the picked one; it names the account until then |
| `composer.profile.failed` | Could not switch to {profile}. | The note line, followed by the reason |
| `composer.profile.endsWork` | one: Claude Code still runs {work} in the background. Switching to {profile} ends it.; other: Claude Code still runs {count} things in the background: {work}. Switching to {profile} ends them. | The question before a switch that would end background work; work: each by its name |
| `composer.profile.endWork` | one: Switch and end it; other: Switch and end them | Its yes |
| `composer.profile.keepWork` | one: Keep it running; other: Keep them running | Its no, which has the keyboard |
| `harness.otherThread` | This thread runs on {harness}, so it opens in the classic UI. | The lane for a thread of another harness, with Back to classic |
| `panel.noThread` | Open a thread to see its details here | The right panel with no thread open, until M4 (LAYOUT-EMPTY-01) |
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
| `start.folderFailed` | Could not open the folder. | Under the picker, followed by the reason |
| `start.restore` | Restore unsent draft | The button that brings back a draft whose thread could not start |
| `start.path` | Folder path | The path field that stands for the folder picker in a browser tab |
| `start.pathOpen` | Open | Its button |
| `start.path.none` | There is no folder at this path. | Under it, also in Welcome; under a skill folder, and on one that went away (CONNECT-SKILLS-01) (M3) |
| `start.find` | Find a project | The field of the project picker; of the page Projects (M4) |
| `start.pick` | Pick a project | The picker, when the draft's project was removed (M4) |
| `start.newProject` | New project | The picker's foot; the page Projects (PROJECT-NEW-01) (M4) |
| `start.clone` | Clone a repository | The same (PROJECT-CLONE-01) (M4) |
| `start.elsewhere` | In another environment | The same (PROJECT-ADD-01) (M4) |
| `start.usedUp` | {limit} of {harness}: used up until {time}. | Under the start screen's pickers (PROVIDER-FALLBACK-01). `{limit}` is the limit's name as Usage has it, `{harness}` a harness or `start.harness.named` (M3) |
| `start.usedUp.moved` | This thread starts with {choice}. | After it, when the draft took the second choice (M3) |
| `start.usedUp.useFirst` | Use {choice} anyway | The button that brings the first choice back (M3) |
| `start.suggest.explain` | Explain the code | A suggestion in a project (WELCOME-SUGGEST-01) (M3) |
| `start.suggest.explain.words` | Inspect this project and explain the architecture. | The words it puts into the text box (M3) |
| `start.suggest.fix` | Fix a bug | A suggestion in a project (M3) |
| `start.suggest.fix.words` | Find a useful bug, fix it, and run the relevant tests. | The words it puts in (M3) |
| `start.suggest.build` | Build a feature | A suggestion in a project (M3) |
| `start.suggest.build.words` | Implement the next missing feature and validate it end-to-end. | The words it puts in (M3) |
| `start.suggest.plan` | Plan an idea | A suggestion in a General chat (M3) |
| `start.suggest.plan.words` | Help me plan the architecture for this idea before I choose a repository. | The words it puts in (M3) |
| `start.suggest.research` | Research a topic | A suggestion in a General chat (M3) |
| `start.suggest.research.words` | Research this technical question and give me a practical recommendation: | The words it puts in, with a space after them (M3) |
| `start.suggest.spec` | Draft a spec | A suggestion in a General chat (M3) |
| `start.suggest.spec.words` | Turn this rough idea into a clear technical specification: | The words it puts in, with a space after them (M3) |
| `projects.loading` | Loading projects | The start screen's picker until the projects come (LAYOUT-START-01), and the palette's Projects (PALETTE-LIST-01) |
| `projects.failed` | Could not load the projects. | The same, when the read fails, followed by the reason and Retry (`action.retry`); the page Projects has `project.failed` |

## The right panel (LAYOUT-PANEL-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.tab.overview` | Overview | The panel's tab row |
| `panel.tab.files` | Files | The same (M4) |
| `panel.tab.diff` | Diff | The same (M4) |
| `panel.tab.git` | Git | The same (M4) |
| `panel.tab.browser` | Browser | The same (M4) |
| `panel.tab.work` | Work | The same (M4) |
| `panel.tab.log` | Log | The same (M4) |
| `panel.tab.terminal` | Terminal | The same, while a terminal stands there (M4) |
| `panel.tab.changed` | one: {tab}, {count} file changed, not looked at yet; other: {tab}, {count} files changed, not looked at yet | Diff's name for a screen reader, and its tooltip, while it has its mark (M4) |
| `panel.tab.notCommitted` | one: {tab}, {count} file not committed; other: {tab}, {count} files not committed | Git's, the same (M4) |
| `panel.tab.recording` | {tab}, recording | Browser's, while it records (M4) |
| `panel.tab.agent` | {tab}, an agent works in a page | Browser's, while one does (M4) |
| `panel.tab.needsYou` | {tab}, something waits for you | Work's, while it has the needs-you mark (M4) |
| `panel.connections` | Servers and skills | A part of Overview in the right panel (M3) |
| `panel.connections.servers` | one: {on} of {count} server; other: {on} of {count} servers | Its line, followed by `harnesses.codex.plugin.skills` (M3) |
| `panel.connections.none` | No servers and no skills here. | It, read and empty (M3) |
| `panel.connections.reading` | Reading what this thread gets | It, from 200 ms on (M3) |
| `panel.connections.thread` | Set for this thread | Beside a switch that is the thread's own (M3) |
| `panel.connections.useProject` | As for the project | Takes the thread's own switch away (M3) |
| `panel.maximize` | Maximize | The panel's Maximize button |
| `panel.restore` | Restore | The same, while the panel is maximized |
| `panel.close` | Close | The panel's Close button |

## Settings and Usage (LAYOUT-MODAL-01)

| Id | Text | Where it shows |
|---|---|---|
| `dialog.classicSettings` | Some settings are still in the classic UI in this version. | The dialog a way into a setting opens that step 3 has not built yet |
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
| `private.failed` | Private details could not be covered | The question that shows alone when "Cover private details" is on and its code cannot load (SETTINGS-PRIVATE-01), with `action.reload` (M3) |
| `private.failed.about` | Everything is hidden until you choose, so that nothing shows that you wanted covered. | Under it (M3) |
| `private.failed.show` | Show everything | Its other button, which turns the switch off (M3) |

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
| `provider.openai` | OpenAI | `{provider}` in a wait on the live tool line (CONV-RETRY-01), for the provider id `openai` of the turn's last model call; from M3 wherever a provider is named before a noun (19-providers) |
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
| `format.size.gigabytes` | {value} GB | A size from a gigabyte (SETTINGS-TIME-01) (M3) |
| `format.size.unknown` | Unavailable | A size that is missing or negative (M3) |
| `format.money.underCent` | Under $0.01 | Money below a cent, where it stands alone |
| `format.money.about` | About {amount} | A cost worked out from prices, wherever it stands alone: Usage, the closer look, the context meter's tooltip (M3) |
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
| `conv.text.restartCut` | Cut off when Trebell restarted | The note over a reply a restart cut off (CONV-TEXT-01). From M4 it reads "Cut off when Trebell Code was closed" (RECOVERY-RESTART-01) |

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
| `conv.step.helpers` | one: Wait for {count} helper; other: Wait for {count} helpers | The agent waits until those come back |
| `conv.step.pictureLarge` | Show the picture large | The name of a step's small picture, which a press makes large (CONV-PICTURE-01) |
| `conv.step.pictureSmall` | Show the picture small | The same once it is large |
| `conv.step.helperTold` | Told a helper: {what} | The agent wrote to one of them |
| `conv.step.helperEnded` | Ended a helper | The agent closed one of them |
| `conv.step.skill` | Skill: {skill} | A skill the agent took up |
| `conv.step.later` | Planned for later: {what} | Work the agent set a time for, by its reason |
| `conv.step.asked` | one: Asked you a question; other: Asked you {count} questions | The agent's questions to the person |
| `conv.step.plan` | Proposed a plan | The end of Plan mode |
| `conv.step.todo` | To-do list | A change to the agent's to-do list, or a look at it, that shows as a step |
| `conv.step.backgroundCheck` | Checked on work in the background | A look at a command or helper that runs in the background |
| `conv.step.backgroundStop` | Stopped work in the background | The end of one |
| `conv.step.tools` | Looked for tools | A search through the tools the agent can load |
| `conv.step.imageView` | Looked at {file} | An image the model looked at (M2) |
| `conv.step.imageViewUnnamed` | Looked at an image | The same, with no path (M2) |
| `conv.step.imageGeneration` | Made an image | An image the model made (M2) |
| `conv.step.imageMake` | Make an image | The same while it is being made, or when it was not |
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
| `conv.changes.files` | one: {count} file changed; other: {count} files changed | The last row of a turn that changed files |
| `conv.changes.showFile` | Show what changed in {file} | The name of a file's line in that row, while its change is not shown |
| `conv.changes.hideFile` | Hide what changed in {file} | The same, while it is |
| `conv.changes.noLines` | Which lines changed is not known | A file opened there whose harness does not say |
| `conv.changes.sameLines` | No line of it changed | A file opened there that only moved |
| `conv.changes.more` | one: {count} more file not shown; other: {count} more files not shown | Under a list cut at 500 files |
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
| `conv.without.signedOut` | Went without {server}: it needs you to sign in. | A line in the turn for a server it went without (CONV-NOTICE-01), for `signed-out` (M3) |
| `conv.without.notSet` | one: Went without {server}: {names} is not set.; other: Went without {server}: {names} are not set. | The same, `not-set` (M3) |
| `conv.without.asksKey` | Went without {server}: it wants a key. | The same, `asks-key` (M3) |
| `conv.without.failed` | Went without {server}: it did not start. | The same, `failed`, followed by what the server said (M3) |
| `conv.without.elsewhere` | Went without {server}: the OpenCode server at {address} runs on another computer. | The same, `elsewhere` (M3) |
| `conv.without.notTaken` | Went without {server}: {harness} takes no servers from Trebell Code. | The same, `not-taken` (M3) |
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
| `conv.limit` | {harness} reached its usage limit. | The limit line (CONV-LIMIT-01, M2) |
| `conv.limit.which` | {limit} of {harness} is used up. | The limit line (CONV-LIMIT-01), when the limit is known, before `conv.limit.resets` or `usage.resets.on`; `{limit}` is the limit's name as Usage has it (M3) |
| `conv.limit.was` | {limit} of {harness} was used up. | The same line once that limit has started anew (M3) |
| `conv.limit.resets` | Resets at {time} | The limit line, when the reset time is known (M3) |

### Compaction and replaced attempts

| Id | Text | Where it shows |
|---|---|---|
| `conv.file.reading` | Reading the file | Under a reply while a file it names is read (CONV-FILE-01) |
| `conv.file.failed` | The file could not be read. | The same when it could not, followed by the server's reason |
| `conv.file.close` | Close the file | The name of the button that closes it |
| `conv.file.cut` | one: {count} line not shown; other: {count} lines not shown | Under the part of a long file that shows |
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
| `conv.startup.servers` | Starting the MCP servers | Handing over the MCP servers of the thread, which the harness starts |
| `conv.startup.model` | Setting the model | Applying the thread's model |
| `conv.working` | Working | The working line once the turn exists, beside its clock |
| `conv.working.waiting` | Waiting for you | The working line while a request waits on the person |
| `conv.working.stopping` | Stopping | The working line after a Stop, beside the Stop's clock |
| `conv.live.call` | Calling {model} | The live tool line while Native waits on its model (CONV-LIVE-02) |
| `conv.live.answering` | {model} is answering | The same once the call's text or reasoning starts to come |
| `conv.live.helpers` | one: Waiting for {count} helper; other: Waiting for {count} helpers | The same while nothing is open but the helpers the model gave work to |
| `conv.live.retry` | Waiting to send the request again | The live tool line while a harness waits to send its own request again (CONV-RETRY-01) |
| `conv.live.connection` | Waiting for the connection to {harness} | The same while the harness runs and its connection is away (CONV-RETRY-01) |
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
| `conv.steps.removed` | one: Its {count} step was deleted on {date} to save space.; other: Its {count} steps were deleted on {date} to save space. | An opened turn whose steps are gone (CONV-FOLD-01) (M3) |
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
| `conv.reply.fork` | Fork | The final reply's Fork; from M4 also a plan's card (M4) |
| `conv.reply.quote` | Quote | The final reply's Quote; from M4 also a plan's card and the button beside marked words (M4) |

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
| `conv.broughtIn.earlier` | one: The {count} earlier message of this chat is with {harness}.; other: The {count} earlier messages of this chat are with {harness}. | Over the first message of a chat that was brought in shortened (CONV-HISTORY-01) (M3) |
| `conv.broughtIn.cut` | The rest of this message is with {harness}. | Under a message that was too long to be brought in whole (CONV-HISTORY-01) (M3) |

What step 4 adds uses these too, which stand elsewhere in this file: `browser.menu.ownBrowser` ("Open in your browser"), `gitTab.commits.openOn` ("Open on {host}"), `panel.gone` ("This is not there any more."), `files.picture.size`, `files.add` ("Add to the message"), `files.menu.save`, `files.menu.showInFolder`, `files.view.looks` ("As it looks"), `files.view.source` ("Source"), `files.openInBrowser`, `files.putBeside`; `panel.off.*`, `panel.list.*`, `panel.open.copyAddress`; `checkpoint.back.*`, the question of Edit from here; `work.began.*`, the line of a turn that began by itself; `background.anew` and `background.anew.do`, the question before a level, a model or a profile that ends what the harness runs. `{title}`, `{thread}`, `{file}`, `{path}`, `{words}`, `{name}`, `{site}`, `{host}`, `{service}`, `{model}` and `{app}` are data and show as they come.

### Messages (CONV-MSG-01, CONV-EDIT-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.message.copyName` | Copy your message | The name of Copy (`action.copy`) under the person's message (M4) |
| `conv.message.edit` | Edit from here | Under a message that began a turn; at a refusal of Claude Code that is stuck in Plan mode (M4) |
| `conv.message.gone` | Not there any more | At a file of a message that is gone (M4) |
| `conv.message.byThread` | From the agent of “{title}” | Over a message another thread's agent wrote (M4) |
| `conv.message.byTask` | From the timetable: {name} | Over a message a task sent into a turn that ran (M4) |
| `conv.message.byTrebell` | From Trebell Code | Over a message Trebell Code sent into a turn that ran (M4) |
| `conv.message.showWhole` | Show the whole message | The name of that line while it is folded (M4) |
| `conv.message.fold` | Fold the message | The same while it is open (M4) |
| `conv.message.recipe` | Recipe {name} | Over a message that a recipe made (COMPOSER-RECIPE-01) (M4) |
| `conv.message.picture` | Picture {name}, open it large | The name of a small picture (M4) |
| `conv.message.video` | Video {name}, open it large | The same of a video (M4) |
| `conv.edit.putAside` | one: {count} file did not fit and is put aside.; other: {count} files did not fit and are put aside. | The note line after Edit from here (M4) |
| `conv.edit.covered` | A part of this message was covered as a key. Put it in again if it is needed. | The same (M4) |

### What stands in a text (CONV-TEXT-05, CONV-CODE-01, CONV-MEDIA-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.table.copy` | Copy the table | At a table's corner (M4) |
| `conv.table.sheet` | For a spreadsheet | Its ways (M4) |
| `conv.table.markdown` | As Markdown | The same (M4) |
| `conv.table.text` | As plain text | The same (M4) |
| `conv.table.picture` | As a picture | The same (M4) |
| `conv.diagram` | Diagram | The head of a diagram (M4) |
| `conv.diagram.large` | Open large | The same; a page's card (M4) |
| `conv.diagram.failed` | This diagram could not be drawn. | Over its text, before the reason (M4) |
| `conv.diagram.big` | This diagram is large. | Over the text of one that waits (M4) |
| `conv.diagram.draw` | Draw it | Its button (M4) |
| `conv.formula.copy` | Copy the formula | The menu of a formula (M4) |
| `conv.note.note` | Note | The head of a box (M4) |
| `conv.note.tip` | Tip | The same (M4) |
| `conv.note.important` | Important | The same (M4) |
| `conv.note.warning` | Warning | The same (M4) |
| `conv.note.caution` | Careful | The same (M4) |
| `conv.note.insight` | Insight | The same, for Claude Code's lessons (M4) |
| `conv.code.wrap` | Wrap | The head of a code block (M4) |
| `conv.code.wrapName` | Break long lines of this code | Its name for a screen reader (M4) |
| `conv.code.terminal` | Put it in the terminal | The same, for a shell's code (M4) |
| `conv.code.terminalLines` | This shell would start these lines by itself. Copy them instead. | Why that is off (M4) |
| `conv.code.terminalSigns` | This holds signs you cannot see. | The same (M4) |
| `conv.media.changed` | Changed since this reply | Beside a picture whose file changed (M4) |
| `conv.media.gone` | {file} was not found. | In the place of one that is gone (M4) |
| `conv.media.play` | Play {name} | The name of a player (M4) |

### Links (CONV-LINKS-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.link.inTrebell` | Open in Trebell's browser | A web link's menu (M4) |
| `conv.link.leadsTo` | Leads to {host} | Behind words that name another host (M4) |
| `conv.link.reading` | Reading | The card at a link, from 200 ms on (M4) |
| `conv.link.threadGone` | This thread is not there any more. | The same, for a thread that was deleted (M4) |

### Pages and small apps (CONV-EMBED-01, CONV-APP-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.embed.loading` | Loading the page {name} | The card until the page has loaded (M4) |
| `conv.embed.failed` | Could not show the page {name} | The same when it cannot be shown (M4) |
| `conv.embed.gone` | This page is not kept any more. | The same when its bytes are gone (M4) |
| `conv.embed.save` | Save as a file | Its menu (M4) |
| `conv.embed.source` | Show its source | The same (M4) |
| `conv.embed.web` | This page asks for things from the web, which stay out here. | Under its head, once (M4) |
| `conv.embed.enter` | Use the page. Escape leads out of it. | The card's description for a screen reader (M4) |
| `conv.app.message` | “{app}” wants to put this into your message: | The app's line, before the words (M4) |
| `conv.app.open` | “{app}” wants to open {host} | The same (M4) |
| `conv.app.tool` | “{app}” wants to use “{tool}” of {server} | The same (M4) |
| `conv.app.sites` | “{app}” loads from {host} | The same (M4) |
| `conv.app.put` | Put it there | Yes to words (M4) |
| `conv.app.once` | This once | Yes to a tool (M4) |
| `conv.app.thread` | In this thread | The same (M4) |
| `conv.app.always` | For this server | Yes to its sites (M4) |
| `conv.app.no` | No | A refusal (M4) |
| `conv.app.readOnly` | At Read only an app changes nothing. | Why a tool is off (M4) |
| `conv.app.own` | This server is {harness}'s own, so its app cannot show here. | Under the step's answer (M4) |
| `conv.app.silent` | {server} does not answer. | The card, with Retry (M4) |
| `conv.app.chip` | From {app} | The chip of what an app tells the agent (M4) |

### Steps (CONV-STEP-02, CONV-OUTPUT-01, CONV-ERROR-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.step.openFile` | Open the file | An opened step that touched a file (M4) |
| `conv.step.all` | All of it | Beside the count of lines left out (M4) |
| `conv.step.allReading` | Reading the rest | The same while it is read (M4) |
| `conv.step.allFailed` | Could not read the rest. | The same when it failed, before the reason (M4) |
| `conv.step.notKept` | The rest was not kept. | An output from before step 4 (M4) |
| `conv.step.restGone` | The rest is not there any more. | An output whose file is gone (M4) |
| `conv.step.taller` | Make this taller or shorter | The name of the grip (M4) |
| `conv.step.copyOutput` | Copy the whole output | The name of Copy at an opened step (M4) |
| `conv.step.tooMuch` | This is too much for a message. Mark fewer lines. | At Add to the message (M4) |
| `conv.step.foundIn` | one: {file}, {count} hit; other: {file}, {count} hits | A file's line in an opened search (M4) |
| `conv.step.foundNone` | Nothing found. | An opened search without hits (M4) |
| `conv.step.foundMore` | one: {count} more hit; other: {count} more hits | Under the hits (M4) |
| `conv.error.whatHappened` | What happened | At the error line of a failed turn (M4) |

### A usage limit (CONV-LIMIT-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.limit.goOn` | Go on at {time} | The limit line, with its reset known (M4) |
| `conv.limit.putAway` | Put it away until {time} | The same (M4) |
| `conv.limit.willGoOn` | Goes on by itself at {time} | The same, once that is picked (M4) |
| `conv.limit.isAway` | Put away until {time} | The same (M4) |
| `conv.limit.now` | Go on now | The same, once the time is there or the turn can go on (M4) |
| `conv.limit.drop` | Leave it to me | The same: takes the pick back (M4) |
| `conv.limit.began` | Goes on now that the limit has reset | In the place of a message, at the turn of its own in which Codex goes on (AGENTS-BEGAN-01) (M4) |
| `conv.limit.tryAgain` | {harness} still refuses. Trying again in {countdown}. | The same between two tries (M4) |
| `conv.limit.gaveUp` | It did not go on by itself. | The same after the last try, before the harness's words (M4) |
| `conv.limit.closed` | The time passed while Trebell Code was closed. | The same after a day (M4) |
| `conv.limit.unknown` | It does not say when it resets. | The limit line without a time (M4) |

### Forks and side questions (CONV-FORK-01, CONV-SIDE-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.fork.name` | A new thread from this reply | Fork's tooltip and name (M4) |
| `conv.fork.doing` | Forking | Fork while it runs (M4) |
| `conv.fork.failed` | Could not fork from here. | Under Fork, before the reason (M4) |
| `conv.fork.of` | Fork of “{title}”, from its reply of {time} | A fork's first line (M4) |
| `conv.fork.ofGone` | Fork of a thread that was deleted | The same (M4) |
| `conv.fork.sameFolder` | It works in the same folder. The files are as they are now. | The same (M4) |
| `conv.fork.worktree` | Give it a worktree | Its button (M4) |
| `conv.fork.files` | Put its files as they were then | The menu of that line (M4) |
| `conv.fork.startedBy` | Started by “{title}” | The first line of a helper's thread (M4) |
| `conv.fork.bringBack` | Bring it back | Under a fork's reply (M4) |
| `conv.fork.bringBackName` | Put this reply into the message of “{title}” | Its tooltip (M4) |
| `conv.fork.broughtBack` | It is in the message of “{title}”. | The toast; its button is `usage.latest.open` ("Open the thread") (M4) |
| `conv.side.title` | Side question | The name of one in Work, before its first words (M4) |
| `conv.side.knows` | Knows this thread up to {time}. It reads, and changes nothing. | Its first line (M4) |
| `conv.side.hint` | Ask about this thread | The hint of its message box (M4) |
| `conv.side.toThread` | Make it a thread | Its menu (M4) |
| `conv.side.none` | The thread has no reply yet. | Why it is off; the note line after `/clear` where there is nothing to forget (M4) |

### Quoting (CONV-QUOTE-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.quote.doing` | Quoting | The button beside marked words while it runs (M4) |
| `conv.quote.words` | Quote the marked words | Its name for a screen reader (M4) |
| `conv.quote.whole` | Quote this reply | The name of Quote under a reply (M4) |
| `conv.quote.tooLong` | Too long to quote | The button with too much marked (M4) |
| `conv.quote.limit` | Quote takes up to 6,000 characters. Under the reply it takes the whole of it. | Its tooltip then (M4) |
| `conv.quote.failed` | Could not quote this. | At the button, before the reason (M4) |
| `conv.quote.chip` | one: “{words}”, {count} character; other: “{words}”, {count} characters | The chip (M4) |
| `conv.quote.chipWhole` | one: The reply of {time}, {count} character; other: The reply of {time}, {count} characters | The chip of a whole reply (M4) |
| `conv.quote.remark` | Write a remark | The chip's menu (M4) |
| `conv.quote.remarkField` | Your remark on this | The hint of its line (M4) |
| `conv.quote.gone` | This reply is not in the thread any more. | The chip when its reply went (M4) |

### A fresh start, and long threads (CONV-FRESH-01, CONV-LONG-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.fresh.asked` | The agent starts afresh from here. | The line after `/clear` (M4) |
| `conv.fresh.new` | A new thread is {command}. | After it, in quiet text; `{command}` is `/new` (M4) |
| `conv.fresh.used` | The agent knows nothing of what stands above. | The same once a message went (M4) |
| `conv.fresh.back` | Take it back | Its button until then (M4) |
| `conv.fresh.background` | one: {count} program in the background ends with your next message.; other: {count} programs in the background end with your next message. | The same line (M4) |
| `composer.sumUp` | Sum it up first | The switch beside Send (M4) |
| `composer.sumUp.cost` | {tokens} tokens are read anew with your next message, about {amount}. | Its tooltip, with a price (M4) |
| `composer.sumUp.plan` | {tokens} tokens are read anew with your next message. They count towards your plan. | The same, on a plan (M4) |
| `composer.sumUp.tokens` | {tokens} tokens are read anew with your next message. | The same, without a price (M4) |
| `composer.context.compactsAt` | {who} compacts at {share} | The meter's tooltip, `{who}` a harness (M4) |
| `composer.context.trebellAt` | Trebell Code compacts at {share}, before a message | The same (M4) |
| `conv.compaction.quiet` | It was quiet for a while. | Behind the divider's words (M4) |

### The viewer (CONV-VIEWER-01)

| Id | Text | Where it shows |
|---|---|---|
| `viewer.name` | Picture | The layer's name (M4) |
| `viewer.place` | {index} of {total} | At its foot (M4) |
| `viewer.fromMessage` | From your message, {time} | The same (M4) |
| `viewer.fromStep` | From a step of {harness}, {time} | The same (M4) |
| `viewer.fromReply` | From a reply of {harness}, {time} | The same (M4) |
| `viewer.fromPage` | From the page {title}, {time} | The same (M4) |
| `viewer.previous` | Previous | Its buttons (M4) |
| `viewer.next` | Next | The same (M4) |
| `viewer.smaller` | Smaller | The same (M4) |
| `viewer.larger` | Larger | The same (M4) |
| `viewer.fit` | Fit | The same (M4) |
| `viewer.real` | Real size | The same (M4) |
| `viewer.draw` | Draw on it | The same; a chip's menu (M4) |
| `viewer.inThread` | Show in the thread | The same (M4) |
| `viewer.close` | Close | The same (M4) |
| `viewer.gone` | This picture is not there any more. | In its place (M4) |
| `viewer.failed` | This picture cannot be shown here. | The same, with Save a copy (M4) |
| `viewer.copyRecording` | Save the recording instead. | Why Copy is off (M4) |

### Copying and saving the conversation (CONV-EXPORT-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.save` | Save as a file | The thread's menu; the form's heading (M4) |
| `conv.save.as` | As | The form (M4) |
| `conv.save.page` | A web page | The same (M4) |
| `conv.save.page.about` | Opens in any browser. Everything is in one file. | The same (M4) |
| `conv.save.markdown` | Markdown | The same (M4) |
| `conv.save.with` | With | The same (M4) |
| `conv.save.messages` | Messages and replies | The same (M4) |
| `conv.save.steps` | And the steps | The same (M4) |
| `conv.save.pictures` | Pictures and files | The same (M4) |
| `conv.save.cover` | Cover private details | The same (M4) |
| `conv.save.warning` | Anyone who has the file can read what is in it. | Under it (M4) |
| `conv.save.do` | Save it | Its button (M4) |
| `conv.save.doing` | Writing the file | The same while it runs (M4) |
| `conv.save.done` | Saved {file} | The toast (M4) |
| `conv.save.failed` | Could not save the conversation. | The form, before the reason (M4) |
| `conv.copy.done` | one: Copied {count} message or reply.; other: Copied {count} messages and replies. | The toast (M4) |
| `conv.copy.failed` | Could not copy the conversation. | The same (M4) |
| `conv.copy.doing` | Copying the conversation | The same, from 200 ms on, while it is gathered (M4) |
| `conv.copy.you` | You: | Before each of the person's messages in the copy; `{harness}:` before a reply (M4) |
| `conv.save.you` | You | The heading of each of the person's messages in the file; `{harness}` over a reply (M4) |
| `conv.save.running` | This turn was still running. | In the file, at the end of a turn that ran (M4) |

### The edge and the end (CONV-MAP-01, CONV-END-01)

| Id | Text | Where it shows |
|---|---|---|
| `conv.map.name` | Your messages | The column's name (M4) |
| `conv.map.mark` | Message {index} of {total}, {time}: {words} | A mark's name for a screen reader (M4) |
| `conv.end.name` | About this thread | The name of the lines at the thread's end (M4) |
| `conv.end.morePulls` | one: {count} more; other: {count} more | Under three pull requests (M4) |

### The steps of an earlier turn (CONV-FOLD-01, PERF-P8)

| Id | Text | Where it shows |
|---|---|---|
| `conv.fold.reading` | Reading its steps | An opened turn whose steps are on the way, from 200 ms on (M4) |
| `conv.fold.readFailed` | Could not read its steps. | The same, before the reason and Retry (M4) |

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
| `sidebar.unpin.question` | Unpin “{title}”? | The dialog, with Unpinning on in `general.askFirst` (SIDEBAR-MOVE-01) (M3) |
| `sidebar.archive.question` | Archive “{title}”? | The dialog, with Archiving on (SIDEBAR-ARCHIVE-01) (M3) |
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
| `sidebar.deleted` | Thread deleted | The toast after a delete that did not ask (SIDEBAR-DELETE-01) (M3) |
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

### The top, the foot and the view (SIDEBAR-TOP-01, SIDEBAR-FOOTER-01, SIDEBAR-VIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.place.reviews` | one: Pull requests, {count} waits for your review; other: Pull requests, {count} wait for your review | The name of the page's button at the foot, while some do (M4) |
| `sidebar.place.stopped` | Timetable, a task has stopped | The same, for Timetable (M4) |
| `sidebar.place.hide` | Hide this | The menu of such a button (M4) |
| `sidebar.places` | Places at the foot | An entry of the View menu; what the search of Settings finds (M4) |
| `sidebar.view` | View | The button at the end of the line Threads (M4) |
| `sidebar.view.title` | The list of threads | The menu's name; what the search of Settings finds (M4) |
| `sidebar.view.group` | Grouped | An entry of the menu (M4) |
| `sidebar.view.group.section` | By section | Its first value (M4) |
| `sidebar.view.group.project` | By project | Its second value (M4) |
| `sidebar.view.only` | Only | An entry of the menu (M4) |
| `sidebar.view.only.all` | All projects | Its first line, which ends the narrowing (M4) |
| `sidebar.view.general` | General chats | A line of it; the last head in the list by project; a filter's value on All threads (M4) |
| `sidebar.view.apart` | Threads at work | An entry of the menu (M4) |
| `sidebar.view.apart.among` | Among the others | Its first value (M4) |
| `sidebar.view.apart.own` | In a part of their own | Its second value (M4) |
| `sidebar.view.row` | Rows show | An entry of the menu (M4) |
| `sidebar.view.row.pull` | Pull request | A tick under it, with Project, Branch, Agent, Terminal and Age (M4) |
| `sidebar.view.hidden` | one: {count} private thread is hidden; other: {count} private threads are hidden | A line of the menu, while private details are covered (SIDEBAR-PRIVATE-01) (M4) |
| `sidebar.view.hiddenWaits` | one: {count} of them waits for you; other: {count} of them wait for you | After it (M4) |
| `sidebar.section.work` | At work | The part of the threads at work (M4) |
| `sidebar.only.project` | Only {project}, {shown} of {all} | The line under the search field, for one project or for General chats (M4) |
| `sidebar.only.projects` | one: Only {count} project, {shown} of {all}; other: Only {count} projects, {shown} of {all} | The same, for several (M4) |
| `sidebar.only.clear` | Show all threads | Its cross (M4) |
| `sidebar.only.waits` | one: {count} more waits for you; other: {count} more wait for you | After it, for threads that are left out (M4) |
| `sidebar.only.elsewhere` | one: {count} more in other projects; other: {count} more in other projects | Under the hits of a search in a narrowed list (M4) |

### Sections and places (SIDEBAR-SECTIONS-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.section.new` | New section | The View menu; under Move to (M4) |
| `sidebar.section.look` | Icon and colour | A section's menu and its form (M4) |
| `sidebar.section.top` | Keep it at the top | A section's menu, with a tick (M4) |
| `sidebar.section.newThread` | New thread here | The same (M4) |
| `sidebar.section.snoozeAll` | Snooze all of them | The same (M4) |
| `sidebar.section.settleAll` | Settle all of them | The same (M4) |
| `sidebar.section.archiveAll` | Archive all of them | The same (M4) |
| `sidebar.section.activity` | By activity again | The same (M4) |
| `sidebar.section.remove` | Take the section away | The same (M4) |
| `sidebar.section.removed` | The section {section} is gone | The toast, with Undo (M4) |
| `sidebar.section.none` | Nothing in it yet. | Under the head of an open section with no thread (M4) |
| `sidebar.section.away` | one: {count} put away; other: {count} put away | At the head's end, when all its threads are (M4) |
| `sidebar.section.taken` | There is a section of this name already. | Under the name's field (M4) |
| `sidebar.section.failed` | Could not change the section {section}. | At its head, before the reason (M4) |
| `sidebar.section.newFailed` | Could not make the section. | The form, before the reason (M4) |
| `sidebar.menu.up` | Move up | A row's Move to, a section's menu (M4) |
| `sidebar.menu.down` | Move down | The same (M4) |
| `sidebar.menu.noSection` | None of them | Under Move to, for a thread in a section of the person's own (M4) |
| `sidebar.moved` | Moved to {section} | The toast, with Undo; also after a move to another project (M4) |
| `sidebar.moved.at` | {at} of {all} in {section} | Read out after each step of a move (M4) |
| `sidebar.fail.move` | Could not move “{title}” in {section}. | The failure line, followed by the reason (M4) |
| `sidebar.fail.moveTo` | Could not move “{title}” to {section}. | The same (M4) |
| `sidebar.row.section` | In {section} | A row's tooltip in the list by project (M4) |

### Several at once (SIDEBAR-BULK-01)

With one thread changed the toast has the words of one (`sidebar.undo.pinned` and the others).

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.many.pinned` | one: {count} thread pinned; other: {count} threads pinned | The toast, with Undo (M4) |
| `sidebar.many.unpinned` | one: {count} thread unpinned; other: {count} threads unpinned | The same (M4) |
| `sidebar.many.settled` | one: {count} thread settled; other: {count} threads settled | The same (M4) |
| `sidebar.many.unsettled` | one: {count} thread un-settled; other: {count} threads un-settled | The same (M4) |
| `sidebar.many.snoozed` | one: {count} thread snoozed; other: {count} threads snoozed | The same (M4) |
| `sidebar.many.woken` | one: {count} thread woken; other: {count} threads woken | The same (M4) |
| `sidebar.many.archived` | one: {count} thread archived; other: {count} threads archived | The same (M4) |
| `sidebar.many.back` | one: {count} thread brought back; other: {count} threads brought back | The same (M4) |
| `sidebar.many.stopped` | one: {count} turn was stopped.; other: {count} turns were stopped. | After it, when several were archived (M4) |
| `sidebar.many.moved` | one: {count} thread moved to {section}; other: {count} threads moved to {section} | The same; also to a project (M4) |
| `sidebar.many.deleted` | one: {count} thread deleted; other: {count} threads deleted | The same, without Undo (M4) |
| `sidebar.many.fail.pin` | one: Could not pin {count} thread.; other: Could not pin {count} threads. | The failure line, when one reason holds for all (M4) |
| `sidebar.many.fail.unpin` | one: Could not unpin {count} thread.; other: Could not unpin {count} threads. | The same (M4) |
| `sidebar.many.fail.settle` | one: Could not settle {count} thread.; other: Could not settle {count} threads. | The same (M4) |
| `sidebar.many.fail.unsettle` | one: Could not un-settle {count} thread.; other: Could not un-settle {count} threads. | The same (M4) |
| `sidebar.many.fail.snooze` | one: Could not snooze {count} thread.; other: Could not snooze {count} threads. | The same (M4) |
| `sidebar.many.fail.wake` | one: Could not wake {count} thread.; other: Could not wake {count} threads. | The same (M4) |
| `sidebar.many.fail.archive` | one: Could not archive {count} thread.; other: Could not archive {count} threads. | The same (M4) |
| `sidebar.many.fail.back` | one: Could not bring {count} thread back.; other: Could not bring {count} threads back. | The same (M4) |
| `sidebar.many.fail.move` | one: Could not move {count} thread to {section}.; other: Could not move {count} threads to {section}. | The same (M4) |
| `sidebar.many.fail.delete` | one: Could not delete {count} thread.; other: Could not delete {count} threads. | The same (M4) |
| `sidebar.many.snooze` | one: Snooze {count} thread; other: Snooze {count} threads | The heading of the times and the dialog (M4) |
| `sidebar.many.settle` | one: Settle {count} thread; other: Settle {count} threads | Beside the pointer while it is pulled down from Settle; a line of the card of SIDEBAR-TIDY-01 (M4) |
| `sidebar.many.unpinAsk` | one: Unpin {count} thread?; other: Unpin {count} threads? | The question, with Unpinning on in `general.askFirst` (M4) |
| `sidebar.many.archiveAsk` | one: Archive {count} thread?; other: Archive {count} threads? | The same, with Archiving on (M4) |
| `sidebar.many.deleteAsk` | one: Delete {count} thread? This cannot be undone.; other: Delete {count} threads? This cannot be undone. | The question before several are deleted (M4) |
| `sidebar.many.delete` | one: Delete {count} thread; other: Delete {count} threads | Its main button (M4) |

### The menu (SIDEBAR-MENU-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.menu.unread` | Mark as unread | A thread's menu (M4) |
| `sidebar.menu.read` | Mark as read | The same, on a thread that has the mark (M4) |
| `sidebar.menu.project` | Another project | Under Move to (PROJECT-MOVE-01) (M4) |
| `sidebar.menu.window` | Open in a window of its own | A thread's menu (DESKTOP-WINDOWS-01) (M4) |
| `sidebar.menu.link` | Link a pull request or an issue | The same (SIDEBAR-LINKS-01); an entry of the palette (M4) |
| `sidebar.menu.copy.link` | Link | Under Copy (M4) |
| `sidebar.menu.copy.id` | ID | The same (M4) |
| `sidebar.menu.stays` | Keep it among the active | A thread's menu, with a tick (SIDEBAR-AWAY-01) (M4) |
| `sidebar.menu.private` | Private | The same, with a tick; the tooltip of its mark (SIDEBAR-PRIVATE-01) (M4) |
| `sidebar.menu.private.about` | Hidden while private details are covered. | The entry's tooltip (M4) |
| `sidebar.menu.back` | Bring it back | The menu of an archived thread; its line at its end (M4) |
| `sidebar.undo.back` | Thread brought back | The toast, with Undo (M4) |
| `sidebar.fail.back` | Could not bring “{title}” back. | The failure line, followed by the reason (M4) |
| `sidebar.fail.rename` | Could not rename “{title}”. | The same (M4) |
| `sidebar.fail.unread` | Could not mark “{title}”. | The same, for unread, read, private and kept among the active (M4) |
| `sidebar.fail.copyLink` | Could not copy the link to “{title}”. | The same, when the clipboard refuses (M4) |
| `sidebar.fail.copyBranch` | Could not copy the branch of “{title}”. | The same (M4) |
| `sidebar.fail.copyPath` | Could not copy the path of “{title}”. | The same (M4) |

### Rows, marks and what was not sent (SIDEBAR-ROW-01, SIDEBAR-STATUS-01, SIDEBAR-LIST-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.section.drafts` | Not sent | The heading of the new threads begun and never sent (M4) |
| `sidebar.draft.drop` | Throw it away | The cross of such a line (M4) |
| `sidebar.draft.dropped` | Draft thrown away | The toast, with Undo (M4) |
| `sidebar.row.notSent` | Not sent: {words} | The tooltip of a thread with a draft (M4) |
| `sidebar.row.underMinute` | Under 1m | The row's end in the first minute of a turn (M4) |
| `sidebar.row.works` | Works for {duration} | The same for a screen reader, and the tooltip (M4) |
| `sidebar.row.goesOn` | Goes on at {time} | The row's end, after a usage limit (M4) |
| `sidebar.row.later` | Goes on later | The same, while something it left running ends first (M4) |
| `sidebar.row.plan` | Plan ready | The same, while its plan waits (M4) |
| `sidebar.row.noEnd` | Until you wake it | The same, for a thread snoozed without an end (M4) |
| `sidebar.status.plan` | Its plan waits for your yes | A row's mark and tooltip (M4) |
| `sidebar.status.helper.approval` | {helper} waits for your approval | The same, while a helper waits (M4) |
| `sidebar.status.helper.question` | {helper} waits for your answer | The same (M4) |
| `sidebar.status.helper.form` | {helper} waits for you to fill in a form | The same (M4) |
| `sidebar.status.helpers` | one: {count} helper at work; other: {count} helpers at work | The same, after the thread's own turn has ended (M4) |
| `sidebar.status.goal` | Working on its goal | The same, between two turns of a goal (M4) |
| `sidebar.status.limit` | Its usage limit is used up | The same, followed by `conv.limit.resets` where it is known (M4) |
| `sidebar.status.woke` | Back from its snooze | The same (M4) |
| `sidebar.status.unread` | Marked as unread | The same (M4) |
| `sidebar.status.waits` | Goes on when what it runs has ended | The same (M4) |

### Names (SIDEBAR-NAME-01)

| Id | Text | Where it shows |
|---|---|---|
| `title.write` | Write one | Beside a title that is being changed (M4) |
| `title.write.failed` | Could not write a name. | Under the field, before the reason (M4) |

### Snooze (SIDEBAR-SNOOZE-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.snooze.hour` | In an hour | A ready-made time (M4) |
| `sidebar.snooze.inMinutes` | one: In {count} minute; other: In {count} minutes | The same (M4) |
| `sidebar.snooze.inHours` | one: In {count} hour; other: In {count} hours | The same (M4) |
| `sidebar.snooze.inDays` | one: In {count} day; other: In {count} days | The same (M4) |
| `sidebar.snooze.today` | Today | The same, for a time before 17:00 (M4) |
| `sidebar.snooze.evening` | This evening | The same, from 17:00 on (M4) |
| `sidebar.snooze.tomorrow` | Tomorrow | The same, from noon on (M4) |
| `sidebar.snooze.morning` | Tomorrow morning | The same, before noon (M4) |
| `sidebar.snooze.noEnd` | Until I wake it | The entry without an end (M4) |
| `sidebar.snooze.other` | Another time | The entry that opens the dialog (M4) |
| `sidebar.snooze.noDay` | That month has no day {day}. | Beside Snooze (M4) |
| `sidebar.snooze.incomplete` | The date is not complete. | The same (M4) |
| `sidebar.snooze.tooFar` | Pick a year up to 9999. | The same (M4) |
| `sidebar.snooze.was` | It was snoozed until {time}. | The end of a thread that came back before its time (M4) |
| `sidebar.snooze.was.noEnd` | It was snoozed without an end. | The same (M4) |

### Threads that are put away (SIDEBAR-AWAY-01)

| Id | Text | Where it shows |
|---|---|---|
| `away.settled` | Settled on {date} | The line at the thread's end, with `sidebar.menu.unsettle` (M4) |
| `away.settled.today` | Settled today | The same (M4) |
| `away.snoozed` | Snoozed until {time} | The same, with `away.wake`; a row of All threads (M4) |
| `away.snoozed.noEnd` | Snoozed until you wake it | The same (M4) |
| `away.archived` | Archived on {date} | The same, with `sidebar.menu.back` (M4) |
| `away.archived.today` | Archived today | The same (M4) |
| `away.wake` | Wake it | Its button (M4) |

### All threads and the search (SIDEBAR-ALL-01, SIDEBAR-SEARCH-01)

| Id | Text | Where it shows |
|---|---|---|
| `threads.title` | All threads | The page's name; its button at the foot; a project's menu, while the list is narrowed to it (M4) |
| `threads.find` | Find a thread | The page's field (M4) |
| `threads.reading` | Reading the threads | The page, from 200 ms on (M4) |
| `threads.where` | Where | A filter (M4) |
| `threads.where.list` | In the list | Its first value, before Settled, Snoozed and Archived (M4) |
| `threads.project.none` | Folders of no project | The last value of the filter Project (M4) |
| `threads.section` | Section | A filter (M4) |
| `threads.kind` | Kind | A filter (M4) |
| `threads.kind.tasks` | Runs of tasks | Its last value, after Threads, Helpers and Side questions (M4) |
| `threads.has` | Has | A filter (M4) |
| `threads.has.pull` | A pull request | Its values (M4) |
| `threads.has.issue` | An issue | The same (M4) |
| `threads.has.worktree` | A worktree | The same (M4) |
| `threads.sort.began` | When it began | How the page is sorted (M4) |
| `threads.sort.name` | By name | The same; the page Projects (M4) |
| `threads.sort.archived` | When it was archived | The same (M4) |
| `threads.row.helper` | Helper of “{title}” | A row of a helper thread (M4) |
| `threads.row.side` | Side question of “{title}” | A row of a side question (M4) |
| `threads.said` | Look in what was said | Under the hits, there and in the list (PALETTE-SAID-01) (M4) |
| `threads.everywhere` | Look in all threads | Under the hits of the list (M4) |
| `threads.deleteAll` | one: Delete {count}; other: Delete all {count} | Beside the count, with Archived on alone (M4) |
| `threads.deleteAll.ask` | one: Delete {count} archived thread? This cannot be undone.; other: Delete {count} archived threads? This cannot be undone. | The question (M4) |
| `threads.deleteAll.doing` | Deleting | Its button while they go (M4) |
| `sidebar.search.last` | Your last searches | The name of the list under the empty field (M4) |
| `sidebar.search.forget` | Forget this search | The cross of one (M4) |
| `sidebar.search.forgetAll` | Forget them all | The list's last line (M4) |
| `sidebar.search.forgot` | one: {count} search forgotten; other: {count} searches forgotten | The toast, with Undo (M4) |
| `sidebar.search.helper` | Helper: {title} | The tooltip of a thread that was found by its helper (M4) |
| `sidebar.search.side` | Side question: {title} | The same, by a side question (M4) |

### Archiving, deleting, undoing (SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01, SIDEBAR-UNDO-01)

| Id | Text | Where it shows |
|---|---|---|
| `sidebar.archived.see` | See the archived ones | The toast after Archive, beside Undo (M4) |
| `sidebar.archived.stopped` | Its turn was stopped. | The same, after its words, when a turn ran (M4) |
| `sidebar.delete.looking` | Looking at what goes with it | The question before a thread is deleted, from 200 ms on (M4) |
| `sidebar.delete.lookFailed` | Could not see what goes with it. | The same, when that could not be read (M4) |
| `sidebar.delete.turn` | one: {count} turn runs and is stopped.; other: {count} turns run and are stopped. | The same, a line of it (M4) |
| `sidebar.delete.queue` | one: {count} message waits and is not sent.; other: {count} messages wait and are not sent. | The same (M4) |
| `sidebar.delete.draft` | What you typed and did not send goes too. | The same (M4) |
| `sidebar.delete.helpers` | one: {count} helper thread goes with it.; other: {count} helper threads go with it. | The same (M4) |
| `sidebar.delete.sides` | one: {count} side question goes with it.; other: {count} side questions go with it. | The same (M4) |
| `sidebar.delete.tasks` | one: {count} task on the timetable works in it and stops.; other: {count} tasks on the timetable work in it and stop. | The same (M4) |
| `sidebar.undo.changed` | “{title}” was changed since, so it stays as it is. | In the toast's place, for a thread an Undo leaves alone (M4) |

### Links (SIDEBAR-LINKS-01)

| Id | Text | Where it shows |
|---|---|---|
| `link.field` | Number, title or address | The field that links (M4) |
| `link.none` | Nothing is linked to this thread yet. | Under it, while the thread has no link (M4) |
| `link.refused` | This is not the address of a pull request or an issue. | The same (M4) |
| `link.failed` | Could not link {name}. | The same, before the reason; `{name}` is the pull request or the issue (M4) |
| `link.full` | This thread has 50 links already. | The same (M4) |
| `link.noRepository` | This thread's folder has no code host. An address works all the same. | The same, where there is nothing to list (M4) |

### Private threads (SIDEBAR-PRIVATE-01)

| Id | Text | Where it shows |
|---|---|---|
| `private.covered` | This thread is private. | In the place of its conversation, while private details are covered (M4) |
| `private.show` | Show it here | Its button (M4) |
| `private.title` | Private thread | The header meanwhile (M4) |

### An agent that tidies (SIDEBAR-TIDY-01)

| Id | Text | Where it shows |
|---|---|---|
| `tidy.ask` | Change the list of threads? | The card's title (M4) |
| `tidy.unsettle` | one: Un-settle {count} thread; other: Un-settle {count} threads | A line of the card; to settle is `sidebar.many.settle` (M4) |
| `tidy.pin` | one: Pin {count} thread; other: Pin {count} threads | The same (M4) |
| `tidy.unpin` | one: Unpin {count} thread; other: Unpin {count} threads | The same (M4) |
| `tidy.snooze` | one: Snooze {count} thread until {time}; other: Snooze {count} threads until {time} | The same (M4) |
| `tidy.wake` | one: Wake {count} thread; other: Wake {count} threads | The same (M4) |
| `tidy.section.new` | one: Make the section {section} with {count} thread; other: Make the section {section} with {count} threads | The same (M4) |
| `tidy.section` | one: Put {count} thread into {section}; other: Put {count} threads into {section} | The same (M4) |
| `tidy.section.none` | one: Take {count} thread out of its section; other: Take {count} threads out of their sections | The same (M4) |
| `tidy.rename` | Rename “{title}” to “{name}” | The same (M4) |
| `tidy.ends` | {name} of “{title}” ends. | The same, for what goes with settling (M4) |
| `tidy.done` | one: Tidied {count} thread; other: Tidied {count} threads | The step's line, with `diff.back.putBack` (M4) |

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
| `composer.off.uploading` | Waiting for the attached files to upload | Send's tooltip while it is off, until M4: Send no longer turns off for uploads |
| `composer.off.opening` | Opening the thread | Send, Queue or Steer while reading the thread or refreshing permissions (COMPOSER-SEND-01) |
| `composer.off.level` | Pick another access level to send. | The same, while the harness will not run at the level shown; after the server's reason in the note line (COMPOSER-ACCESS-01) |
| `composer.off.openFailed` | Could not open this thread. | The failed read, with `action.retry` (COMPOSER-SEND-01) |
| `composer.off.modelsLoading` | Loading the models | The same |
| `composer.off.noModels` | {harness} has no models to offer. | The note line, followed by the server's reason and Configure |
| `composer.off.modelsFailed` | Could not load the models of {harness}. | The same, when the read fails |
| `composer.waitingFile` | Sends once {file} is attached | Send's tooltip while a picked file attaches |
| `composer.waitingModels` | Sends once the models are loaded | The same, once it was pressed while the models load |
| `composer.waiting` | Waiting | The Send button from such a press on, until the message goes |
| `composer.configure` | Configure | The note line's action, LAYOUT-MODAL-01's dialog in M1 |
| `composer.notSent` | Your message was not sent. | The note line after a send failed, followed by the server's reason (COMPOSER-SENT-01) |
| `composer.sendUnknown` | Trebell's server did not say whether this message went through, so its turn may still start. Your draft is kept. Check the conversation before you send it again. | The note line of a send whose submit was never answered, sent again too, or whose submission the server no longer knows after a reconnect: its draft is back in the composer (COMPOSER-SENT-01, WIRE-SUBMIT-01, WIRE-SUBMIT-05) |
| `composer.attach` | Attach files | The footer's + (COMPOSER-ATTACH-01); from M4 the first entry of the menu at + |
| `composer.drop` | Drop files to attach them | The composer while files are over it |
| `composer.attach.imageTooLarge` | {name} is over 10 MB, the most an image can be. | The note line, for a refused image |
| `composer.attach.fileTooLarge` | {name} is over 50 MB, the most a file can be. | The same, for any other file; from M4 only where a place cannot be had, in a browser window or for a thread elsewhere (COMPOSER-PATH-01) |
| `composer.attach.folder` | {name} is a folder, which cannot be attached. | The same, for a folder, until M4: a folder goes by its place (COMPOSER-PATH-01) |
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
| `composer.slash.usage` | Open Usage | `/usage` |
| `composer.slash.feedback` | Send OpenAI this thread and its logs, with your words | `/feedback`, on a Codex thread |
| `composer.slash.feedbackSent` | OpenAI has your feedback. | The composer's note once Codex has sent it |
| `composer.levels.now` | {harness} goes on with it from its next step. | After a model, level or speed picked while a turn of Codex runs, or a model while one of Claude Code runs, which took it (COMPOSER-HARNESS-01) |
| `composer.levels.soon` | {harness} has it, and uses it with your next message at the latest. | The same for a level or speed in a turn of Claude Code, which can finish the turn at the old one |
| `composer.levels.next` | This turn goes on as it is. Your next message uses it. | The same, where the turn could not take it |
| `composer.plan.prompt` | Create a clear execution plan, then carry it out. | The words `/plan` puts in the draft |
| `composer.slash.failed` | Could not run {command}. | The note line, followed by the reason |
| `composer.model.label` | {harness}, {model} | The model picker (COMPOSER-MODEL-01) |
| `composer.model.choose` | Choose a model | The same, with no model picked |
| `composer.model.gone` | {model} is no longer offered. Choose a model to send. | The note line, for a thread whose model the list no longer has |
| `composer.model.needs` | Needs {harness} {version} | The model picker (COMPOSER-MODEL-01), under a model the installed version does not know (M3) |
| `composer.model.projectUnread` | Could not read the models of this project. These are the ones {harness} lists for every project. | The model picker, followed by the reason (M3) |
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
| `composer.access.autoAsks` | {harness} asks for every step with this model. | Under Auto in its list, for a model without Auto (COMPOSER-ACCESS-01) |
| `composer.workspace.thisFolder` | This folder | The footer's workspace in a project |
| `composer.context` | Context | The context meter's name (COMPOSER-CONTEXT-01) |
| `composer.context.tip` | {used} of {window} tokens in the last request, {total} in this turn so far | Its tooltip |
| `composer.context.tipNoWindow` | {used} tokens in the last request, {total} in this turn so far | The same, with no window known |
| `composer.context.compact` | Compact the thread's context | Its tooltip's last line, and the meter's press |
| `composer.context.turnCost` | This turn cost {amount} | The context meter's tooltip (COMPOSER-CONTEXT-01), for a cost the harness named (M3) |
| `composer.context.turnCostAbout` | This turn cost about {amount} | The same, for one worked out from prices (M3) |
| `composer.context.turnCostSmall` | This turn cost under $0.01 | The same, below a cent (M3) |
| `composer.context.threadCost` | This thread cost {amount} so far | Under it (M3) |
| `composer.context.threadCostAbout` | This thread cost about {amount} so far | The same (M3) |
| `composer.context.threadCostSmall` | This thread cost under $0.01 so far | The same (M3) |
| `composer.context.threadCostLeast` | This thread cost at least {amount} so far | The same, while a turn of it has no price (M3) |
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

What step 4 adds uses these too: `timetable.fromMessage`, the fourth entry of the arrow beside Send; `composer.model.several` and `helper.hand`, at the foot of the model picker; `action.hide`, in a model's menu.

### The foot and the menu at + (COMPOSER-PARTS-01, COMPOSER-KEYS-01, COMPOSER-SEND-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.add` | Add to this message | The name of + (M4) |
| `composer.add.folder` | A folder | Its menu (M4) |
| `composer.add.window` | A picture of a window | The same (M4) |
| `composer.add.screen` | A picture of the screen | The same (M4) |
| `composer.add.voice` | A voice message | The same (M4) |
| `composer.add.secret` | A hidden key | The same (M4) |
| `composer.add.recipes` | Recipes | The same (M4) |
| `composer.add.aside` | Put this aside | The same (M4) |
| `composer.add.asideList` | Drafts put aside | The same, with an empty box, the count beside it (M4) |
| `composer.add.styled` | Style what I write | The same (M4) |
| `composer.more` | More | The foot under 480 px (M4) |
| `composer.more.changed` | More, something in it is changed | Its name for a screen reader (M4) |
| `composer.sendMenu` | Other ways to send | The arrow beside Send (M4) |
| `composer.send.background` | Send in the background | Its menu, on the start screen (M4) |
| `composer.send.steer` | Send it into the running turn | The same, while a turn runs (M4) |
| `composer.send.queue` | Send it after the running turn | The same (M4) |
| `composer.send.next` | Send, and open the next thread | The same (M4) |
| `composer.send.new` | Send, and begin a new one | The same (M4) |
| `composer.waits` | Waits | Send while a message waits for its files (M4) |
| `composer.waits.for` | one: Sends once {count} file is in: {files}; other: Sends once {count} files are in: {files} | The note line (M4) |
| `composer.waits.stop` | Do not send | Its button (M4) |
| `composer.waits.ended` | Not sent: {file} did not go up. | The note line (M4) |
| `composer.off.failedFile` | A file did not go up. Try again, or take it off. | Why Send is off (M4) |
| `composer.off.key` | A key of this message is not kept yet. | The same; at a follow-up in the queue whose key is gone (M4) |

### Files (COMPOSER-ATTACH-01, COMPOSER-PASTE-01, COMPOSER-CHIP-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.chip.failed` | Did not go up | A chip whose upload failed (M4) |
| `composer.chip.again` | Try again | Its button; at a recording that gave no text (M4) |
| `composer.chip.attachAgain` | Attach it again | The same, after a reload (M4) |
| `composer.chip.fitting` | Making it fit | A chip of a large photo (M4) |
| `composer.chip.fitted` | {name}, made to fit | The same once it is (M4) |
| `composer.chip.putIn` | Put it into the message | The menu of a long paste (M4) |
| `composer.chip.open` | Open {name} | A chip's name for a screen reader (M4) |
| `composer.chip.menu` | More for {name} | The name of its menu (M4) |
| `composer.chip.removed` | {name} taken off | The toast, with Undo (M4) |
| `composer.drop.message` | Into this message | Files over the conversation (M4) |
| `composer.drop.thread` | Into the message of “{title}” | Files over a row of the list (M4) |
| `composer.drop.draft` | Into the new message | Files over the start screen (M4) |
| `composer.drop.off` | Nothing can be sent to this thread here. | Files over a thread that takes none (M4) |
| `composer.place.looking` | Looking at {name} | The chip of a folder or a large file, until its place is known (M4) |
| `composer.place.folder` | one: {name}, a folder with {count} file; other: {name}, a folder with {count} files | The chip of a folder (M4) |
| `composer.place.many` | {name}, a folder with more than 100,000 files | The same (M4) |
| `composer.place.file` | {name}, {size}, read where it is | The chip of a file over the limit (M4) |
| `composer.place.ask` | A browser window does not say where this folder is. Give its path: | The note line (M4) |
| `composer.place.none` | There is nothing at this path. | The same; the chip (M4) |
| `composer.place.notAllowed` | Trebell Code is not allowed to read this. | The same (M4) |
| `composer.place.elsewhere` | This thread works on {environment}, which cannot read folders of this computer. | The same (M4) |
| `composer.document.leftOut` | one: {name}, {count} hidden part left out; other: {name}, {count} hidden parts left out | The chip of a document (M4) |
| `composer.document.agent` | What the agent reads | The second view of a document (M4) |
| `composer.document.hiddenHere` | Hidden parts are in this text. | That view, in a Trebell Native thread (M4) |

### Drawing on a picture (COMPOSER-DRAW-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.draw.pen` | Pen | Its tools (M4) |
| `composer.draw.arrow` | Arrow | The same (M4) |
| `composer.draw.frame` | Frame | The same (M4) |
| `composer.draw.words` | Words | The same (M4) |
| `composer.draw.cover` | Cover | The same (M4) |
| `composer.draw.cover.about` | What lies under it is not in the picture you send. | The sentence of Cover (M4) |
| `composer.draw.red` | Red | Its colours (M4) |
| `composer.draw.yellow` | Yellow | The same (M4) |
| `composer.draw.blue` | Blue | The same (M4) |
| `composer.draw.black` | Black | The same (M4) |
| `composer.draw.width` | Width of the line | Its widths (M4) |
| `composer.draw.redo` | Redo | Beside Undo (M4) |
| `composer.draw.done` | Done | Puts the picture into the message (M4) |
| `composer.draw.asItWas` | As it was | The chip's menu (M4) |
| `composer.draw.making` | Making the picture | Done while it runs (M4) |
| `composer.draw.failed` | Could not make the picture. | Before the reason (M4) |

### Names behind @, # and $ (COMPOSER-MENTION-01, COMPOSER-SKILL-01, COMPOSER-SLASH-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.mention.files` | Files and folders | A heading of the @ menu (M4) |
| `composer.mention.threads` | Threads | The same (M4) |
| `composer.mention.projects` | Projects | The same (M4) |
| `composer.mention.models` | Models | The same (M4) |
| `composer.mention.pulls` | Pull requests | A heading of the # menu (M4) |
| `composer.mention.issues` | Issues | The same (M4) |
| `composer.mention.more` | More | Under a heading (M4) |
| `composer.mention.groupFailed` | Could not look here. | Under a heading, with Retry (M4) |
| `composer.skill.label` | Skills | The $ menu's name (M4) |
| `composer.skill.none` | No skill fits. | The same (M4) |
| `composer.skill.read` | Read it | An entry's second action (M4) |
| `composer.skill.putIn` | Put its text in | The same; the card (M4) |
| `composer.skill.folder` | Open its folder | The card (M4) |
| `composer.skill.reading` | Reading the skill | The card, from 200 ms on (M4) |
| `composer.skill.failed` | Could not read this skill. | The same, before the reason (M4) |
| `composer.skill.off` | This skill is switched off. | At its word (M4) |
| `composer.skill.asFile` | Its text is too long for the message, so it is attached. | The note line (M4) |
| `composer.slash.goal` | What this thread works towards, turn after turn. Add pause, resume or clear to act on it. | The / menu (GOAL-SET-01) (M4) |
| `composer.slash.review` | Review what is not committed | The same (M4) |
| `composer.slash.fork` | A new thread from the last reply | The same (M4) |
| `composer.slash.side` | Ask something on the side | The same (M4) |
| `composer.slash.clear` | Start afresh in this thread: the agent forgets, the messages stay | The same (M4) |
| `composer.slash.restart` | Start the agent anew, the conversation stays | The same (M4) |
| `composer.slash.limits` | Show what is left of your plan | The same (M4) |
| `composer.slash.ps` | Show what runs in the background | The same (M4) |
| `composer.slash.stop` | End all that runs in the background | The same (M4) |
| `composer.slash.terminal` | Open the terminal | The same (M4) |
| `composer.slash.diff` | Show what changed | The same (M4) |
| `composer.slash.git` | Open Git | The same (M4) |
| `composer.slash.preview` | Open Trebell's browser | The same (M4) |
| `composer.slash.agents` | Show the helpers | The same (M4) |
| `composer.slash.save` | Save the conversation as a file | The same (M4) |
| `composer.slash.secret` | Put in a key that nobody reads | The same (M4) |
| `composer.slash.link` | Make a link that opens Trebell Code with this draft | The same (M4) |
| `composer.slash.off` | {command}: {reason} | The note line, for one that cannot run here (M4) |

### Recipes (COMPOSER-RECIPE-01)

| Id | Text | Where it shows |
|---|---|---|
| `recipe.title` | Recipes | The list (M4) |
| `recipe.project` | Of this project | A heading of it (M4) |
| `recipe.all` | For all projects | The same (M4) |
| `recipe.reading` | Reading the recipes | The list, from 200 ms on (M4) |
| `recipe.readFailed` | Could not read the recipes. | The same, before the reason, with Retry (M4) |
| `recipe.none` | No recipes yet. Keep a prompt you use often. | The empty list (M4) |
| `recipe.new` | New recipe | Its button (M4) |
| `recipe.keep` | Keep as a recipe | The list; the menu of a message (M4) |
| `recipe.name` | Name | The form (M4) |
| `recipe.name.about` | What you type after the slash | The same (M4) |
| `recipe.about` | What it does | The same (M4) |
| `recipe.words` | Its words | The same (M4) |
| `recipe.words.about` | What you type after the name goes where the word input stands in braces, or at the end. | The same (M4) |
| `recipe.for` | For | The same (M4) |
| `recipe.harness` | Harness | The same (M4) |
| `recipe.model` | Model | The same (M4) |
| `recipe.access` | Access level | The same (M4) |
| `recipe.asThread` | As the thread | The first value of the last three (M4) |
| `recipe.access.about` | It never gets more than the thread has. | Under Access level (M4) |
| `recipe.context` | Words only the agent sees | Under More (M4) |
| `recipe.artifacts` | What should be there at its end | The same (M4) |
| `recipe.validation` | How it is checked | The same (M4) |
| `recipe.tools` | Tools it may use | The same (M4) |
| `recipe.helpers` | Helpers it may start | The same (M4) |
| `recipe.nameTaken` | {name} is a command of Trebell Code. | At Name (M4) |
| `recipe.nameTwice` | There is a recipe of this name already. | The same (M4) |
| `recipe.nameMissing` | Give it a name. | The same (M4) |
| `recipe.wordsMissing` | Give it its words. | At Its words (M4) |
| `recipe.saveFailed` | Could not save this recipe. | At Save, before the reason (M4) |
| `recipe.deleted` | Recipe deleted | The toast, with Undo (M4) |
| `recipe.off.gone` | There is no recipe of this name any more. | The note line; an entry of the list that is off (M4) |
| `recipe.off.harness` | This recipe runs in {harness}. | The same (M4) |
| `recipe.off.harnessNew` | Start it in a new thread there | Its button (M4) |
| `recipe.off.model` | {model} is not offered here, and this recipe wants it. | The same (M4) |
| `recipe.off.tools` | This recipe keeps to certain tools, which only Trebell Native can do. | The same (M4) |
| `recipe.off.isolated` | This recipe wants an environment of its own. | The same (M4) |
| `recipe.off.goal` | This thread has a goal at work. Finish or clear it first. | The same (M4) |

### Drafts put aside, the queue, and a suggestion (COMPOSER-ASIDE-01, COMPOSER-QUEUE-01, COMPOSER-SUGGEST-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.aside` | Put aside | The list's heading (M4) |
| `composer.aside.mark` | one: {count} draft put aside; other: {count} drafts put aside | The mark's name for a screen reader (M4) |
| `composer.aside.doing` | Putting it aside | The note line, from 200 ms on (M4) |
| `composer.aside.backDoing` | Bringing it back | The same (M4) |
| `composer.aside.reading` | Reading the drafts | The list, from 200 ms on (M4) |
| `composer.aside.readFailed` | Could not read the drafts. | The same, before the reason, with Retry (M4) |
| `composer.aside.back` | Bring it back | An entry (M4) |
| `composer.aside.full` | one: {count} draft is put aside already. Bring one back or delete one first.; other: {count} drafts are put aside already. Bring one back or delete one first. | The note line (M4) |
| `composer.aside.failed` | Could not put this aside. | The same, before the reason (M4) |
| `composer.aside.backFailed` | Could not bring it back. | The same (M4) |
| `composer.aside.deleted` | Draft deleted | The toast, with Undo (M4) |
| `queue.removed` | Queued message removed | The toast after Remove, with Undo (COMPOSER-QUEUE-01) (M4) |
| `queue.editDropped` | Change dropped | The toast after Cancel or Escape with something changed, with Undo (COMPOSER-QUEUE-01) (M4) |
| `composer.suggestion` | Suggestion: {text}, Tab takes it | Read out (M4) |

### Hidden keys (COMPOSER-SECRET-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.secret.hidden` | {name}, hidden | A key's tag (M4) |
| `composer.secret.until` | Until {time} | The same once it was sent (M4) |
| `composer.secret.over` | {name}, its time is over | The same (M4) |
| `composer.secret.again` | Put it in again | The same (M4) |
| `composer.secret.asIs` | Send it as it is | Its menu (M4) |
| `composer.secret.forget` | Forget it | The same; the line of a card (M4) |
| `composer.secret.pasteAsIs` | Paste it as it is | The toast after a paste (M4) |
| `composer.secret.pasted` | one: {count} key in what you pasted is hidden.; other: {count} keys in what you pasted are hidden. | The same (M4) |
| `composer.secret.found` | one: This message holds {count} key.; other: This message holds {count} keys. | The note line (M4) |
| `composer.secret.hideAll` | Hide them | Its button (M4) |
| `composer.secret.name` | Its name | The field of `/secret` (M4) |
| `composer.secret.value` | The key | The same (M4) |
| `composer.secret.add` | Put it in | Its button (M4) |
| `composer.secret.badName` | A name takes capitals, digits and an underscore. | At Its name (M4) |

### Dictation and voice (COMPOSER-DICTATE-01, COMPOSER-VOICE-01)

| Id | Text | Where it shows |
|---|---|---|
| `dictation.start` | Dictate | The microphone's name (M4) |
| `dictation.listening` | Listening | The line over the box (M4) |
| `dictation.elsewhere` | Dictation goes into “{title}” | The same with another thread open (M4) |
| `dictation.asking` | Asking for the microphone | The same (M4) |
| `dictation.turning` | Turning it into text | The same after Stop (M4) |
| `dictation.drop` | Drop it | The same (M4) |
| `dictation.dropped` | Dictation dropped | The toast, with Undo (M4) |
| `dictation.ask` | How should speech become text? | The first press (M4) |
| `dictation.here` | On this computer | A way (M4) |
| `dictation.here.about` | Your voice stays here. A model is loaded once: Quick, 190 MB, or Exact, 570 MB. | Its sentence (M4) |
| `dictation.key` | With a key of a speech service | A way (M4) |
| `dictation.key.about` | Your recordings go to {service}, which bills them to your key. | Its sentence (M4) |
| `dictation.mac` | Apple's own, on this Mac | A way (M4) |
| `dictation.mac.about` | Your voice stays here, and nothing has to be loaded. | Its sentence (M4) |
| `dictation.nothing` | No text came back. | The line after a recording that gave none (M4) |
| `dictation.keep` | Keep it as a sound | The same (M4) |
| `dictation.asSaid` | As I said it | The line after tidying (M4) |
| `dictation.left` | These words were still on their way when the window went. | The note line, once the words of a window that went stand in the message (M4) |
| `dictation.refused` | The microphone is blocked. Allow it for Trebell Code to dictate. | The note line (M4) |
| `dictation.noMicrophone` | No microphone was found. | The same (M4) |
| `dictation.busy` | Another program holds the microphone. | The same (M4) |
| `dictation.noSpeech` | No speech was heard. | The same (M4) |
| `dictation.noModel` | The model is not loaded yet. | The same (M4) |
| `dictation.service` | {service} refused it. | The same, before its words (M4) |
| `dictation.offline` | {service} could not be reached. | The same (M4) |
| `dictation.failed` | Dictation stopped. | The same, before the reason (M4) |
| `dictation.otherWindow` | Another window is listening. | The same (M4) |
| `dictation.otherComputer` | This works on the computer Trebell Code runs on. | The same (M4) |
| `dictation.tooLong` | Dictation ended after 10 minutes. | The same (M4) |
| `dictation.damaged` | The model did not arrive whole. | The setting's job (M4) |
| `dictation.voice.stop` | Stop recording | The line of a voice message (M4) |
| `dictation.voice.chip` | Voice message, {duration} | Its chip (M4) |
| `dictation.voice.words` | {harness} takes no sound, so its words go along. | The same (M4) |
| `dictation.voice.off` | {harness} takes no sound. Set up dictation to send its words. | Why the entry is off (M4) |
| `dictation.voice.said` | What was said: | Before its words in the message (M4) |

### The pickers (COMPOSER-MODEL-01, COMPOSER-ACCESS-01)

| Id | Text | Where it shows |
|---|---|---|
| `composer.model.search` | Find a model | The field over the list (M4) |
| `composer.model.none` | No model has “{words}” in its name. | The list (M4) |
| `composer.model.star` | Keep {model} at the top | The star's name (M4) |
| `composer.model.unstar` | Take {model} from the top | The same (M4) |
| `composer.model.show` | Show again | A model's menu, among the hidden ones (M4) |
| `composer.model.hidden` | one: {count} hidden; other: {count} hidden | The list's end (M4) |
| `composer.model.older` | one: {count} older; other: {count} older | Under the newest version (M4) |
| `composer.model.new` | New | A model's tag for 7 days (M4) |
| `composer.access.supervised` | Asks before every edit, command and web page | Under Supervised (M4) |
| `composer.access.edits` | Edits the project's files, asks before the rest | Under Auto-accept edits (M4) |
| `composer.access.auto` | Does routine steps, asks before the rest | Under Auto (M4) |
| `composer.access.full` | Does everything without asking | Under Full access (M4) |
| `composer.access.readOnly` | Reads and searches, changes nothing | Under Read only (M4) |
| `composer.access.editsToo` | {harness} edits files at this level too | Behind Supervised, for Muse Code (M4) |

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
| `request.answered.cancelled` | Cancelled | The same, for a question or form cancelled; from M4 also an app's card (REQUEST-APP-01) |
| `request.answered.declined` | Declined | The same, for a form declined; from M4 also an app's card (REQUEST-APP-01) |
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

### Apps, servers and secrets, and a question that outlives a restart (REQUEST-APP-01, REQUEST-SECRET-01, REQUEST-KEPT-01)

| Id | Text | Where it shows |
|---|---|---|
| `request.always` | Always allow | An app's card (REQUEST-APP-01) (M4) |
| `request.always.about` | {harness} keeps this, for every thread. Take it back in Settings, at the app. | Under it (M4) |
| `request.allowSessionThis` | Allow for this session | The same card (M4) |
| `request.page.title` | {server} asks you to open a page | The card's title (M4) |
| `request.page.note` | Trebell Code never reads what you enter there. | Under the address (M4) |
| `request.page.open` | Open the page | Its button (M4) |
| `request.page.waiting` | Waiting until you are done there. | The card after that press (M4) |
| `request.page.again` | Open it again | The same (M4) |
| `request.page.done` | I have done it | The same (M4) |
| `request.page.refused` | This address cannot be opened here. | At an address that is not allowed (M4) |
| `request.proof.title` | Confirm that it is you | The card's title (M4) |
| `request.proof.do` | Confirm on this device | Its button (M4) |
| `request.proof.none` | This computer has no way to confirm it. | Why it is off (M4) |
| `request.close` | Cancel this request | The cross in an app's card (M4) |
| `request.answered.always` | Always allowed | The card's line afterwards (M4) |
| `request.answered.page` | You opened the page | The same (M4) |
| `request.answered.proof` | Confirmed | The same (M4) |
| `request.openHelper` | Open the helper | The card of a helper with a thread of its own (M4) |
| `request.outlived` | Trebell Code was closed while this waited. Your answer goes to the agent as a message. | A question after a restart (REQUEST-KEPT-01) (M4) |
| `request.secret.title` | {harness} needs {name} | A card for a secret (REQUEST-SECRET-01) (M4) |
| `request.secret.prompt` | {program} asks for the password of {account} at {host} | The same, for a command's prompt (M4) |
| `request.secret.promptPlain` | {program} asks for a password | The same, where it names neither (M4) |
| `request.secret.file` | Commands of this thread can read it from a private file. The agent never sees it, and it stands nowhere in this thread. | Under the field (M4) |
| `request.secret.toPrompt` | It goes to this prompt alone, and is kept nowhere. | The same, for a prompt (M4) |
| `request.secret.admin` | This gives the command the rights of an administrator. | The same, for `sudo` (M4) |
| `request.secret.server` | It is kept with the MCP server {name}, and stands nowhere in this thread. | The same, for a value a server needs (M4) |
| `request.secret.for` | For | Its time (M4) |
| `request.secret.turn` | This turn | The same (M4) |
| `request.secret.hour` | An hour | The same (M4) |
| `request.secret.day` | Today | The same (M4) |
| `request.secret.give` | Give it | Its button (M4) |
| `request.secret.refuse` | Refuse | The same (M4) |
| `request.secret.show` | Show while pressed | At the field (M4) |
| `request.secret.typeAgain` | Type it again: it was kept nowhere. | After the window was loaded anew (M4) |
| `request.secret.given` | You gave {name}, until {time} | The card's line (M4) |
| `request.secret.givenPrompt` | You answered {program} | The same, for a prompt (M4) |
| `request.secret.refused` | You refused {name} | The same (M4) |
| `request.secret.over` | {name}, its time is over | The same (M4) |
| `request.secret.again` | Asked for again at {time} | The same (M4) |
| `request.secret.failed` | Could not keep it. | The card, before the reason (M4) |

## The palette (08-palette-and-find)

| Id | Text | Where it shows |
|---|---|---|
| `palette.name` | Command palette | The palette's name (PALETTE-OPEN-01) |
| `palette.field` | Search for a command, a thread or a project | Its field's hint. From M4 it reads "Search commands, threads, files, messages and settings" (PALETTE-LIST-01) |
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
| `palette.cmd.coverPrivate` | Cover private details | The palette (PALETTE-LIST-01) (M3) |
| `palette.cmd.showPrivate` | Show private details | The same, while they are covered (M3) |

### The palette in step 4 (PALETTE-LIST-01, PALETTE-RUN-01, PALETTE-SAID-01)

| Id | Text | Where it shows |
|---|---|---|
| `palette.group.files` | Files | A group's name (M4) |
| `palette.group.messages` | Messages | The same (M4) |
| `palette.group.settings` | Settings | The same (M4) |
| `palette.all` | one: All {count}; other: All {count} | At a group's end (M4) |
| `palette.only.leave` | Show all groups | The cross at a group's name in the field (M4) |
| `palette.looking.files` | Looking through files | A group, from 200 ms on (M4) |
| `palette.looking.messages` | Looking through messages | The same (M4) |
| `palette.failed.files` | Could not look through the files. | The same, before the reason (M4) |
| `palette.failed.messages` | Could not look through the messages. | The same (M4) |
| `palette.failed.again` | Could not read the projects again. | Over the last list, before the reason (M4) |
| `palette.said.you` | {thread}, you, {age} | Under a message of the person's (M4) |
| `palette.said.harness` | {thread}, {harness}, {age} | Under a reply; under a message somebody else wrote in the person's place, with that one's name (CONV-MSG-01) (M4) |
| `palette.said.label.you` | Message of yours in {thread}, {age} | The same entries for a screen reader (M4) |
| `palette.said.label.harness` | Reply of {harness} in {thread}, {age} | The same (M4) |
| `palette.missing` | {harness} did not answer, so its threads are missing here. | Under the hits (M4) |
| `palette.notRunning` | Older chats of {harness} were not looked through. | The same (M4) |
| `palette.lookThere` | Look there too | Its button (M4) |
| `palette.cmd.openTerminal` | Open the terminal | A command's entry, for what `terminal` would do now; the header's button (M4) |
| `palette.cmd.closeTerminal` | Close the terminal | The same (M4) |
| `palette.cmd.wake` | Wake the thread | The same, for `threadSnooze` in a snoozed thread (M4) |
| `palette.cmd.bringBack` | Bring the thread back | The same, for `threadArchive` in an archived one (M4) |
| `palette.cmd.maximizePanel` | Maximize the right panel | The same, for `rightPanelMaximize` (M4) |
| `palette.cmd.restorePanel` | Restore the right panel | The same, while it is maximized (M4) |
| `palette.cmd.showDiff` | Show the changes | The same, for `diffToggle` (M4) |
| `palette.cmd.hideDiff` | Hide the changes | The same, while Diff shows (M4) |
| `palette.cmd.showBrowser` | Show the Browser tab | The same, for `previewToggle` (M4) |
| `palette.cmd.hideBrowser` | Hide the Browser tab | The same, while Browser shows (M4) |
| `palette.cmd.leaveFullScreen` | Leave the whole screen | The same, for `fullScreen` while it is filled (M4) |
| `palette.cmd.theme` | Theme: {theme} | An entry for each theme (M4) |
| `palette.cmd.mode.dark` | Mode: Dark | The same for the mode (M4) |
| `palette.cmd.mode.light` | Mode: Light | The same (M4) |
| `palette.cmd.mode.system` | Mode: As this computer | The same (M4) |
| `palette.cmd.given` | What the agent was given | An entry (PANEL-GIVEN-01) (M4) |
| `palette.cmd.helpers` | Helpers of the thread | The same (AGENTS-LIST-01) (M4) |

What a command is found by beside its name. These rows are never shown; the palette looks in them.

| Id | Text | For |
|---|---|---|
| `palette.words.newChat` | New task, start, begin | `newChat` (M4) |
| `palette.words.newGeneral` | New chat without a project | `newGeneral` (M4) |
| `palette.words.openFolder` | Workspace, add a project | `openFolder` (M4) |
| `palette.words.projects` | Recent projects, checkouts, folders | `projects` (M4) |
| `palette.words.files` | Browse, edit | `files` (M4) |
| `palette.words.diffToggle` | Diff, changes, what changed | `diffToggle` (M4) |
| `palette.words.source` | Source control, branch, pull request | `source` (M4) |
| `palette.words.log` | Runtime, trace, context, what happened | `log` (M4) |
| `palette.words.terminal` | Shell, console, command line | `terminal` (M4) |
| `palette.words.previewToggle` | Browser, preview, web page | `previewToggle` (M4) |
| `palette.words.goal` | Objective | `goal` (M4) |
| `palette.words.review` | Code review | `review` (M4) |
| `palette.words.helpers` | Agents, delegate, subagents | Helpers of the thread (M4) |
| `palette.words.environments` | WSL, SSH, linked computer | `environments` (M4) |
| `palette.words.usage` | Tokens, cost, limits, plan | `usage` (M4) |
| `palette.words.settings` | Preferences, options | `settings` (M4) |
| `palette.words.thinkingPicker` | Reasoning, effort | `thinkingPicker` (M4) |
| `palette.words.accessPicker` | Permissions, approvals, mode | `accessPicker` (M4) |
| `palette.words.workspacePicker` | Worktree, folder | `workspacePicker` (M4) |
| `palette.words.stash` | Stash, keep for later | `stash` (M4) |
| `palette.words.threadFind` | Search this thread | `threadFind` (M4) |
| `palette.words.cycleAppearance` | Dark mode, light mode | `cycleAppearance` (M4) |
| `palette.words.cycleTheme` | Colours, appearance | `cycleTheme` (M4) |
| `palette.words.copyConversation` | Share, copy the thread | `copyConversation` (M4) |
| `palette.words.coverPrivate` | Screen sharing, hide, privacy | `coverPrivate` (M4) |
| `palette.words.windowReload` | Refresh, restart the window | `windowReload` (M4) |

### Find (FIND-BAR-01)

| Id | Text | Where it shows |
|---|---|---|
| `find.thread` | Find in this thread | The field's name and hint (M4) |
| `find.output` | Find in this output | The same (M4) |
| `find.file` | Find in {file} | The same (M4) |
| `find.changes` | Find in the changes | The same (M4) |
| `find.terminal` | Find in {terminal} | The same (M4) |
| `find.count` | {place} of {all} | Beside the field (M4) |
| `find.countSoFar` | {place} of {all} so far | The same while it still looks (M4) |
| `find.countCut` | {shown} of {all}, narrow it | The same, for more places than are marked (M4) |
| `find.outputs` | What commands printed too | A switch, in a thread (M4) |
| `find.close` | Close find | The last button (M4) |
| `find.again` | From the start again | For a second, going past the end (M4) |
| `find.failed` | Could not look through this. | In the bar, before the reason (M4) |
| `find.said` | {place} of {all}, {owner}, {line} | Read out at each place (M4) |
| `find.gap` | one: {count} turn is not loaded; other: {count} turns are not loaded | The line where turns are missing (M4) |
| `find.gap.load` | Load them | Its button (M4) |
| `find.gap.loading` | Loading them | The same while they come (M4) |
| `find.gap.failed` | Could not load these turns. | Under it, before the reason (M4) |

## Settings (09-settings)

`{harnesses}` stands for names with commas between them, drawn as data.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `action.dismiss`, `action.reload`, `action.backToClassic`, `sidebar.settings`, `sidebar.undo`, `sidebar.menu.unpin`, `sidebar.menu.archive`, `sidebar.delete.*`, `modal.close`, `access.*`, `harness.*`, `provider.*`, `conv.visibility.*` (Steps shown and its three values), `layout.width.*` (Reading, Wide, Full), `keys.*`, `format.*`, `projects.loading`, `projects.failed`, `start.openFolder`, `notice.update`, `notice.update.action`, `error.copyFailed`.

### The window (SETTINGS-WINDOW-01, SETTINGS-SEARCH-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.search` | Search settings | The search field's name and hint |
| `settings.search.clear` | Clear the search | Its clear button |
| `settings.search.none` | No setting matches “{words}”. | The rail with no match |
| `settings.search.count` | one: {count} setting; other: {count} settings | Read to a screen reader as the results change |
| `settings.heading.agents` | Agents | A heading of the rail |
| `settings.heading.app` | The app | The same |
| `settings.heading.work` | Your work | The same |
| `settings.section.harnesses` | Harnesses | A section's name, in the rail and over it |
| `settings.section.harnesses.about` | The programs that do the work | The line under it |
| `settings.section.models` | Models | The same |
| `settings.section.models.about` | Trebell Native's provider and key, your models and prices | The same |
| `settings.section.connections` | Connections | The same |
| `settings.section.connections.about` | MCP servers and skills your agents can use | The same |
| `settings.section.git` | Git | The same |
| `settings.section.git.about` | Code hosts, commit texts, pull requests and worktrees | The same |
| `settings.section.access` | Access | The same |
| `settings.section.access.about` | What agents may use, and when they ask | The same |
| `settings.section.general` | General | The same |
| `settings.section.general.about` | How threads behave, and what runs in the background | The same |
| `settings.section.appearance` | Appearance | The same |
| `settings.section.appearance.about` | Colours, fonts and sizes | The same |
| `settings.section.notifications` | Notifications | The same |
| `settings.section.notifications.about` | Alerts and sounds | The same |
| `settings.section.shortcuts` | Shortcuts | The same |
| `settings.section.shortcuts.about` | Every command and its keys | The same |
| `settings.section.desktop` | Desktop | The same |
| `settings.section.desktop.about` | The closed window, and pictures of other windows | The same |
| `settings.section.dictation` | Dictation | The section's name (M4) |
| `settings.section.dictation.about` | Speech that becomes text | Its sentence (M4) |
| `settings.section.browser` | Browser | The same, in the desktop app (M4) |
| `settings.section.browser.about` | Pages beside the thread, and what they may use | The same (M4) |
| `settings.section.projects` | Projects | The same |
| `settings.section.projects.about` | What one project does its own way, and projects to bring in | The same |
| `settings.section.storage` | Storage | The same |
| `settings.section.storage.about` | What Trebell Code keeps on this computer | The same |
| `settings.section.labs` | Labs | The same |
| `settings.section.labs.about` | Things that are still being tested | The same |
| `settings.section.about` | About | The same |
| `settings.section.about.about` | Version, updates, licences and help | The same |
| `settings.leave` | Leave without saving? | The question before a half filled form is lost |
| `settings.leave.about` | What you typed is not saved yet. | Under it; from M4 also under the question before an edit of a file is dropped (FILES-EDIT-01) |
| `settings.leave.keep` | Keep editing | Its safe choice; the same there |
| `settings.leave.leave` | Leave | Its other button; from M4 of a page that is left (BROWSER-ALLOW-01) |
| `settings.elsewhere` | The other settings are still in the classic UI. | The foot of the rail, with the button that opens it, until step 3 has built every section |

### Shared parts of a row

| Id | Text | Where it shows |
|---|---|---|
| `settings.more` | More | A section's fold (SETTINGS-FOLD-01) |
| `settings.more.changed` | one: More, {count} changed; other: More, {count} changed | The same while settings in it are not as they came |
| `settings.saveFailed` | Could not save this. | Under a row whose save failed, followed by the reason and Retry |
| `settings.takes.message` | From the next message | When a change takes effect (SETTINGS-ROW-01) |
| `settings.takes.thread` | From the next thread | The same |
| `settings.takes.terminal` | From the next terminal | The same (M4) |
| `settings.takes.restart` | After Trebell Code restarts | The same |
| `settings.takes.harness` | After {harness} starts again | The same |
| `settings.value.on` | On | A switch's value in words, in What you changed and in Projects |
| `settings.value.off` | Off | The same |
| `settings.value.none` | None | A value that is empty, in the same places |
| `settings.value.custom` | Your own | The value of a setting of several parts, in the same places |
| `settings.changed` | What you changed | The rail's foot and the list it opens (SETTINGS-CHANGED-01) |
| `settings.changed.about` | Settings that are not as they came | The line under its name |
| `settings.changed.none` | Everything is as it came. | The list with nothing in it |
| `settings.changed.now` | Now: {value} | An entry |
| `settings.changed.came` | Came as: {value} | The same |
| `settings.putBack.tip` | Put back: {value} | Put back's tooltip |
| `settings.putAll` | Put everything back | Over the list |
| `settings.putAll.question` | one: Put {count} setting back?; other: Put {count} settings back? | Its question |
| `settings.putAll.about` | Keys, sign-ins, profiles, servers, models, themes and your projects' own values stay. | Under it |
| `settings.from.trebell` | As Trebell Code comes | Where a value comes from (SETTINGS-SOURCE-01) |
| `settings.from.computer` | Set for this computer | The same |
| `settings.from.place` | Set for {place} | The same, for a project, a WSL system or a linked computer |
| `settings.from.differ` | one: {count} project has its own; other: {count} projects have their own | The same, in the setting's own section |
| `settings.from.differSystem` | one: {count} system has its own; other: {count} systems have their own | The same, for WSL systems and linked computers |
| `settings.from.useGeneral` | As for all projects | Takes one place's own value away; in Projects the heading over the settings that have none |
| `settings.from.useGeneralAll` | All as for all projects | The same for every one |
| `settings.from.useGeneralAll.question` | Let every project follow “{setting}” again? | Its question |
| `settings.from.useGeneralAll.about` | one: {count} project or system loses its own value.; other: {count} projects and systems lose their own values. | Under it |
| `settings.thisComputer` | This computer | Where a place is named |
| `settings.key.none` | No key saved | A key's row (SETTINGS-KEY-01) |
| `settings.key.saved` | A key is saved | The same |
| `settings.key.variable` | From the variable {name} | The same |
| `settings.key.works` | It works. | The same after Test |
| `settings.key.refused` | {service} refused this key. | The same, followed by the service's own words |
| `settings.key.keptOld` | The key saved before goes on working. | The same, when there is one |
| `settings.key.notTested` | Could not test this key, so it was not saved. | The same, followed by the reason and Retry |
| `settings.key.cannotTell` | Could not test this key now. | The same after Test, followed by the reason and Retry |
| `settings.key.firstUse` | It cannot be tested here. The first use tells whether it works. | The same, for a service with no test |
| `settings.address.covered` | Address covered | In place of an account's address (SETTINGS-ADDRESS-01) |
| `settings.job.needsYou` | Finish signing in in your browser | A job that waits for the person (SETTINGS-JOB-01) |
| `settings.job.openAgain` | Open the page again | The same |
| `settings.job.code` | Code from the page | The name of its field |
| `settings.job.code.send` | Send the code | Its button |
| `settings.job.type` | Type this code on the page: {code} | The same, where the page asks for one |
| `settings.job.cancelled` | Cancelled | A job's end |
| `settings.job.quiet` | Nothing heard for {duration} | The line of any job that wrote nothing for a minute (M4) |
| `settings.job.cancelling` | Cancelling | Cancel of any job, once it was pressed (M4) |
| `settings.job.name.scan` | Looking for projects and chats | A job's name, on its button and in a notice |
| `settings.job.name.bringIn` | Bringing in chats | The same |
| `settings.job.name.clean` | Cleaning up | The same |
| `settings.job.name.shrink` | Giving back empty space | The same |
| `settings.job.name.signIn` | Signing in to {name} | The same, `{name}` a harness, an MCP server or a code host |
| `settings.readAt` | Read at {time} | A list or a figure from before (SETTINGS-ERROR-01) |
| `settings.readFailed` | Could not read this. | A read that failed, followed by the reason and Retry |
| `settings.readFailed.again` | Still could not read this. | The same when it failed again |
| `settings.signIn.failed` | Could not sign in to {name}. | The row of a harness, an MCP server or a code host, followed by why |
| `settings.list.row` | {name}, {state} | What a screen reader hears for a row of a list: a harness, a server, a skill, a code host |
| `settings.field.name` | Name | A field of a form: of a theme, a profile, a variable, a server, a model or an added harness; from M4 of a browser profile |
| `settings.field.address` | Address | The same: of a web service, of a program for short texts, of a gateway |
| `settings.field.key` | Key | The same, for a web service or a gateway that wants one |
| `settings.by` | By {maker} | What others made: a theme found, an agent on the list, a plugin, a share |
| `settings.added` | Added | The same, in place of Add, once it is here |
| `settings.showMore` | Show more | At the end of results that have more: Find themes, Codex's plugins; from M4 the commits of a branch (GIT-HISTORY-01), and every list whose rest has no number |
| `settings.showMore.doing` | Loading | The same while it runs |

### Access (SETTINGS-ACCESS-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.access.level` | New threads start at | The setting's name |
| `settings.access.level.about` | Each thread can have another level, picked where you write. | Its sentence |
| `settings.access.level.supervised` | Reads the project by itself. Asks before every change and every command. | Under Supervised in the picker, and in Welcome |
| `settings.access.level.edits` | Changes files in the project by itself. Asks before commands. | Under Auto-accept edits, the same |
| `settings.access.level.auto` | Works by itself. Asks before what is risky or cannot be undone. | Under Auto, the same |
| `settings.access.level.full` | Does everything without asking, also outside the project. | Under Full access, the same |
| `settings.access.level.readOnly` | Reads and answers. Changes nothing and runs no command. | Under Read only, the same |
| `settings.access.browser` | Agents may use Trebell's browser | The setting's name |
| `settings.access.browser.about` | A browser window of their own, to read pages and to try what they build. For {harnesses}. | Its sentence. From M4 it reads "The browser beside the thread, to read pages and to try what they build. You see what they do there." (BROWSER-TOOLS-01) |
| `settings.access.browser.others` | A browser that a harness or an MCP server brings along has its own switch, in Harnesses or Connections. | Under it |
| `settings.access.computer` | Agents may use this computer's screen, mouse and keyboard | The setting's name |
| `settings.access.computer.about` | They can look at the screen in any access level, and use the mouse and keyboard only at Full access. For {harnesses}. | Its sentence |
| `settings.access.helpers` | Agents may hand work to other agents | The setting's name (AGENTS-TOOLS-01) (M4) |
| `settings.access.helpers.about` | An agent can start a helper thread, look into other threads and write to them. Each call goes by its thread's access level. | Its sentence (M4) |
| `settings.access.pictures` | Pictures from the web | The setting's name |
| `settings.access.pictures.about` | In a reply they wait until you show them. Those of these sites show by themselves. | Its sentence, over the sites |
| `settings.access.pictures.none` | No sites yet. Where a picture waits, you can let its whole site. | In the list's place |
| `settings.access.pictures.removed` | Pictures from {site} wait for you again | The toast after Remove, with Undo |

### General (SETTINGS-GENERAL-01, SETTINGS-ASK-01, SETTINGS-PRIVATE-01, SETTINGS-TIME-01, SETTINGS-BACKGROUND-01)

The name and sentence of Open Welcome again are 11-welcome's.

| Id | Text | Where it shows |
|---|---|---|
| `settings.general.followUps` | A message sent while a turn runs | The setting's name |
| `settings.general.followUps.about` | It waits in the queue, or goes straight into the turn. | Its sentence |
| `settings.general.followUps.always` | Always waits in {harnesses} | Under it, when a harness that is on cannot take one in |
| `settings.general.followUps.queue` | Waits for the turn to end | Its first value |
| `settings.general.followUps.steer` | Goes into the turn | Its second value |
| `settings.general.steps.about` | How much of the agent's work a thread shows. Failures and requests always show. | The sentence of Steps shown (`conv.visibility.label`) |
| `settings.general.openAt` | A thread opens | The setting's name |
| `settings.general.openAt.about` | Where a thread stands when you open it. | Its sentence |
| `settings.general.openAt.left` | Where you left it | Its first value |
| `settings.general.openAt.lastMessage` | At your last message | Its second value |
| `settings.general.askFirst` | Ask before | The setting's name |
| `settings.general.askFirst.about` | What asks you before it happens. | Its sentence |
| `settings.general.askFirst.unpin` | Unpinning a thread | A switch of it |
| `settings.general.askFirst.archive` | Archiving a thread | The same |
| `settings.general.askFirst.delete` | Deleting a thread | The same |
| `settings.general.askFirst.delete.note` | A deleted thread cannot be brought back. | Under it |
| `settings.general.askFirst.closeTerminal` | Closing a terminal that is still busy | The same (M4) |
| `settings.general.askFirst.commitMain` | Committing or pushing on the main branch | The same (M4) |
| `settings.general.askFirst.quit` | Quitting while agents work | The same (M4) |
| `settings.general.sendKey` | Enter | The setting's name (COMPOSER-KEYS-01) (M4) |
| `settings.general.sendKey.about` | In the message box. The other way to send is Ctrl+Enter, or Alt+Enter. | Its sentence; the module names Cmd on macOS (M4) |
| `settings.general.sendKey.send` | Sends | Its first value (M4) |
| `settings.general.sendKey.line` | Starts a new line | Its second value (M4) |
| `settings.general.shell` | Terminals open with | The setting's name (M4) |
| `settings.general.shell.about` | The program that takes your commands in a new terminal. | Its sentence (M4) |
| `settings.general.shell.elsewhere` | In a WSL system or on a linked computer the shell of the account there opens. | Under it (M4) |
| `settings.general.shell.usual` | This computer's usual shell | Its first value (M4) |
| `settings.general.shell.own` | Another one | Its last value (M4) |
| `settings.general.shell.program` | Its program | The first field of that (M4) |
| `settings.general.shell.args` | Started with | The second (M4) |
| `settings.general.shell.noProgram` | There is no program at this place. | Under the first field (M4) |
| `settings.general.shell.looking` | Looking for shells | The list, from 200 ms on (M4) |
| `settings.general.shell.gone` | {shell} is not there any more, so the usual one opens. | Under the setting (M4) |
| `settings.general.clock` | Times | The setting's name |
| `settings.general.clock.about` | How clock times read. | Its sentence |
| `settings.general.clock.computer` | As this computer | Its first value |
| `settings.general.clock.hours` | {hours} hours | Its other two values, 12 hours and 24 hours |
| `settings.general.clock.sample` | Like this: {time}, {date} | Under it, with the time now |
| `settings.general.private` | Cover private details | The setting's name |
| `settings.general.private.about` | Lays a bar over mail and network addresses, keys and sums of money, for when you share your screen. What you copy or send stays the same. | Its sentence |
| `settings.private.covered` | Covered | What a screen reader hears for a bar |
| `settings.general.continue` | Continue threads after a restart | The setting's name |
| `settings.general.continue.about` | A turn cut off by the end of Trebell Code goes on by itself when it runs again. | Its sentence |
| `settings.general.checks` | After a turn that changed files | The setting's name (GOAL-CHECKS-01) (M4) |
| `settings.general.checks.about` | What Trebell Code does by itself once a turn has changed files. | Its sentence (M4) |
| `settings.general.checks.check` | Check it | Its first value (M4) |
| `settings.general.checks.check.about` | It sees which checks the turn ran and looks over the changed files. What is left waits for your press. This starts no turn. | Under that value (M4) |
| `settings.general.checks.mend` | Check and mend it | Its second value (M4) |
| `settings.general.checks.mend.about` | The agent then goes on by itself, runs what is left and mends what fails. At most 6 turns, which cost what turns cost. | Under that value (M4) |
| `settings.general.checks.none` | Do nothing | Its third value (M4) |
| `settings.general.compact` | Compact long threads | The setting's name |
| `settings.general.compact.about` | Before a message goes, a thread that fills this much of its model's context is compacted first. | Its sentence |
| `settings.general.compact.at` | At {percent} | Its values but Off (`settings.value.off`) |
| `settings.general.compact.notIn` | Not in {harnesses} | Under it, when a harness that is on has no way to be compacted from here |
| `settings.general.background` | Checks in the background | The setting's name |
| `settings.general.background.about` | How often Trebell Code looks at pull requests, projects and new versions by itself. | Its sentence |
| `settings.general.background.sparing` | Sparing | Its first value |
| `settings.general.background.normal` | Normal | Its second value |
| `settings.general.background.full` | Full speed | Its third value |
| `settings.general.rest` | Rest | The setting's name |
| `settings.general.rest.about` | When Trebell Code looks at nothing by itself. | Its sentence |
| `settings.general.rest.battery` | On battery | A switch of it |
| `settings.general.rest.locked` | While the screen is locked | The same |
| `settings.general.rest.browserTab` | Only the desktop app knows when this computer is on battery or locked. | Why both are off in a browser tab |
| `settings.general.versions` | Look for new versions of harnesses | The setting's name |
| `settings.general.versions.about` | While this is off, only Refresh in Harnesses looks for them. | Its sentence |
| `settings.general.names` | Name threads by what they are about | The setting's name (M4) |
| `settings.general.names.about` | One small request for each new thread, to the writer of short texts. | Its sentence, with the way to `models.shortTexts` (M4) |
| `settings.general.names.rules` | How names should read | The field under it, while it is on (M4) |
| `settings.general.names.rules.hint` | In German, five words at most | In the empty field (M4) |
| `settings.general.snoozeTimes` | Ready-made times to snooze | The setting's name (M4) |
| `settings.general.snoozeTimes.about` | What Snooze offers first, up to 8 of them. | Its sentence (M4) |
| `settings.general.settleQuiet` | Settle quiet threads | The setting's name (M4) |
| `settings.general.settleQuiet.about` | A thread nobody touched for a while goes to Settled by itself. | Its sentence (M4) |
| `settings.general.settleQuiet.days` | one: After {count} day; other: After {count} days | Its second value; the first is `settings.storage.never` (M4) |
| `settings.general.settleQuiet.spare` | Not while a pull request is open | The tick under it (M4) |
| `settings.general.openResult` | Show what a turn changed when it ends | The setting's name (PANEL-WAYS-01) (M4) |
| `settings.general.openResult.about` | The changes, or a new pull request, come up beside the conversation. What you close stays closed. | Its sentence (M4) |
| `settings.general.openFiles` | A file from the conversation opens | The setting's name (FILES-OPEN-01) (M4) |
| `settings.general.openFiles.about` | In the panel beside the thread, or in a card over it, for a quick look on a small screen. | Its sentence (M4) |
| `settings.general.openFiles.beside` | Beside the thread | Its first value (M4) |
| `settings.general.openFiles.over` | Over the thread | Its second value (M4) |
| `settings.general.afterLimit` | When a usage limit ends a turn | The setting's name (CONV-LIMIT-01) (M4) |
| `settings.general.afterLimit.about` | It asks at the end of that turn, or does one of these by itself. | Its sentence (M4) |
| `settings.general.afterLimit.ask` | Ask | Its first value (M4) |
| `settings.general.afterLimit.goOn` | Go on when it resets | Its second value (M4) |
| `settings.general.afterLimit.putAway` | Put the thread away until then | Its third value (M4) |
| `settings.general.quietLong` | A long thread that was quiet for a while | The setting's name (CONV-LONG-01) (M4) |
| `settings.general.quietLong.about` | Its next message is read with the whole conversation again, which costs more. | Its sentence (M4) |
| `settings.general.quietLong.say` | Say what the next message costs | Its first value (M4) |
| `settings.general.quietLong.compact` | Compact first | Its second value (M4) |
| `settings.general.quietLong.nothing` | Say nothing | Its third value (M4) |
| `settings.general.compactAhead` | Prepare the summary while the work goes on | The setting's name (M4) |
| `settings.general.compactAhead.about` | The agent does not stop to shorten a long conversation. Every summary uses tokens. | Its sentence (M4) |
| `settings.general.notIn` | Not in {names} | Under a setting some harnesses cannot take (M4) |
| `settings.general.suggest` | Suggest the next message | The setting's name (COMPOSER-SUGGEST-01) (M4) |
| `settings.general.suggest.about` | Claude Code and Codex make it. It uses a little of your plan. | Its sentence (M4) |
| `settings.general.photos` | Make large photos fit | The setting's name (COMPOSER-ATTACH-01) (M4) |
| `settings.general.photos.about` | Photos over the limit, and those an iPhone saves, are converted and scaled down as you attach them. | Its sentence (M4) |
| `settings.general.skillsApart` | Keep skills out of the / menu | The setting's name (COMPOSER-SKILL-01) (M4) |
| `settings.general.skillsApart.about` | They stay behind $ then. | Its sentence (M4) |

### Appearance (SETTINGS-LOOK-01, SETTINGS-THEMES-01, SETTINGS-LIBRARY-01, SETTINGS-TYPE-01, SETTINGS-MOTION-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.look.mode` | Mode | The setting's name |
| `settings.look.mode.about` | Dark, light, or whichever this computer has now. | Its sentence |
| `settings.look.mode.dark` | Dark | Its values; from M4, with the next two, the look of a page (BROWSER-DEVICE-01) |
| `settings.look.mode.light` | Light | The same |
| `settings.look.mode.system` | As this computer | The same |
| `settings.look.dark` | Dark theme | The setting's name |
| `settings.look.dark.about` | The colours in dark mode. | Its sentence |
| `settings.look.light` | Light theme | The setting's name |
| `settings.look.light.about` | The colours in light mode. | Its sentence |
| `settings.look.showsInDark` | Shows in dark mode. | On Dark theme while light shows |
| `settings.look.showsInLight` | Shows in light mode. | On Light theme while dark shows |
| `settings.look.theme.trebell` | Trebell | The look's own theme, in both pickers |
| `settings.look.theme.midnight` | Midnight | A dark theme |
| `settings.look.theme.black` | Black | The same |
| `settings.look.theme.coolGrey` | Cool grey | A light theme |
| `settings.look.theme.white` | White | The same |
| `settings.look.inUse` | In use | Beside the theme that is picked |
| `settings.look.group.yours` | Your themes | A group of the pickers, and the name of `look.own` |
| `settings.look.group.folder` | From the themes folder | A group of the pickers |
| `settings.look.madeForDark` | Made for dark | The same; and an entry of Your themes |
| `settings.look.madeForLight` | Made for light | The same |
| `settings.look.gone` | The theme “{theme}” is not there any more, so Trebell shows. | Under a picker whose theme is gone |
| `settings.look.own.about` | Themes you made or brought in. | The sentence of Your themes |
| `settings.look.own.none` | No themes of your own yet. Make one, or bring in a file made for VS Code. | The empty list |
| `settings.look.own.make` | Make a theme | At the list's end |
| `settings.look.own.files` | Bring in files | The same |
| `settings.look.own.copy` | Make a copy | An opened theme, and one of the themes folder |
| `settings.look.own.saveFile` | Save as a file | An opened theme |
| `settings.look.own.deleted` | Theme “{theme}” deleted | The Undo toast |
| `settings.look.own.undoFailed` | Could not put the theme “{theme}” back. | In the list or a notice, followed by the reason |
| `settings.look.own.use` | Use it | A theme just brought in or added |
| `settings.look.edit.from` | Start from | Making a theme |
| `settings.look.edit.newName` | My theme | The name a new one starts with |
| `settings.look.edit.madeFor` | Made for | The mode it is made for |
| `settings.look.edit.more` | More colours | A fold |
| `settings.look.edit.code` | Code colours | The same |
| `settings.look.edit.background` | Background | A colour's name |
| `settings.look.edit.accent` | Accent | The same |
| `settings.look.edit.text` | Text | The same |
| `settings.look.edit.text2` | Secondary text | The same |
| `settings.look.edit.text3` | Quiet text | The same |
| `settings.look.edit.sidebar` | Sidebar | The same |
| `settings.look.edit.card` | Cards | The same |
| `settings.look.edit.raised` | Raised rows | The same |
| `settings.look.edit.codeBackground` | Code background | The same |
| `settings.look.edit.border` | Lines | The same |
| `settings.look.edit.borderStrong` | Strong lines | The same |
| `settings.look.edit.needs` | Needs you | The same |
| `settings.look.edit.fail` | Failed | The same |
| `settings.look.edit.add` | Added | The same |
| `settings.look.edit.del` | Removed | The same |
| `settings.look.edit.codeComment` | Comment | A code colour's name |
| `settings.look.edit.codeKeyword` | Keyword | The same |
| `settings.look.edit.codeString` | String | The same |
| `settings.look.edit.codeNumber` | Number | The same |
| `settings.look.edit.codeFunction` | Function | The same |
| `settings.look.edit.codeVariable` | Variable | The same |
| `settings.look.edit.codeSign` | Sign | The same |
| `settings.look.edit.codeLink` | Link | The same |
| `settings.look.edit.workedOut` | Worked out | A colour's field while it is empty |
| `settings.look.edit.moved` | Shows as {colour}, so that it can be read. | Under a colour that was moved |
| `settings.look.edit.notColour` | Write it like #1B1A17. | Under a value that is no colour |
| `settings.look.edit.point` | Point at a colour | The button |
| `settings.look.edit.pointing` | Press a part of the window to find its colour. Escape stops. | While it is on |
| `settings.look.file.done` | Brought in “{theme}”. | A file's line |
| `settings.look.file.notTheme` | It is not a theme file. | The same, after the file's name |
| `settings.look.file.noBackground` | It names no background colour. | The same |
| `settings.look.file.tooLarge` | It is larger than {size}. | The same |
| `settings.look.file.unreadable` | It could not be read. | The same |
| `settings.look.file.partMissing` | It builds on {file}, which is missing, so it came in without that part. | The same |
| `settings.look.file.exists` | You already have “{theme}”. | The question for a name that is taken |
| `settings.look.file.renew` | Renew it | Its answers; and an added theme the library has newer |
| `settings.look.file.both` | Keep both | The same |
| `settings.look.file.skip` | Leave it out | The same |
| `settings.look.file.rest` | Do the same for the rest | The same |
| `settings.look.folder` | Themes folder | The setting's name |
| `settings.look.folder.about` | Theme files in this folder show as choices. | Its sentence |
| `settings.look.folder.takes` | It takes {files} files of up to {size} each, {all} in all. | Under it, from the server's limits |
| `settings.look.folder.none` | The folder holds no theme files. | Its list, empty |
| `settings.look.folder.failed` | Could not read the themes folder. | A read that failed, followed by the reason |
| `settings.look.folder.openFailed` | Could not open the themes folder. | Under Open, followed by the reason |
| `settings.look.folder.badName` | Its name cannot be used. Use letters, digits, dots, hyphens and underscores, and not the name of a theme that comes with Trebell Code. | A file it could not use |
| `settings.look.folder.notFile` | It is a link or a folder, not a file. | The same |
| `settings.look.folder.tooMany` | Only the first {count} files are read. | The same |
| `settings.look.folder.noRoom` | The files before it fill the {size} that are read in all. | The same |
| `settings.look.library` | Find themes | The button and the search's name |
| `settings.look.library.from` | From Open VSX, a public library of free extensions. What you type here is sent there. | Over the results |
| `settings.look.library.field` | Search for a theme | Its field |
| `settings.look.library.popular` | Most popular | Over the results while the field is empty |
| `settings.look.library.downloads` | one: {count} download; other: {count} downloads | A result |
| `settings.look.library.noLicence` | No licence named | The same |
| `settings.look.library.addCount` | Add {count} | A result that holds several, with its ticks; the form for servers, for several at once (CONNECT-SERVER-01) |
| `settings.look.library.none` | No theme matches “{words}”. | No result |
| `settings.look.library.failed` | Open VSX does not answer. | A search that failed, followed by the reason and Retry |
| `settings.look.library.addFailed` | Could not add “{theme}”. | A result, followed by the reason |
| `settings.look.library.tooMany` | It holds more than {count} themes. | Why one could not be added |
| `settings.look.library.edited` | You changed “{theme}” since you added it. | The question of Renew |
| `settings.look.fonts` | Fonts | The setting's name |
| `settings.look.fonts.about` | The font and the size of each part. | Its sentence |
| `settings.look.fonts.zoom` | Ctrl++ and Ctrl+- make the whole window larger or smaller. | Under it, in the desktop app |
| `settings.look.fonts.interface` | Interface | A font |
| `settings.look.fonts.conversation` | Conversation | The same |
| `settings.look.fonts.code` | Code | The same |
| `settings.look.fonts.terminal` | Terminal | The same (M4) |
| `settings.look.fonts.interface.sample` | New thread, 3 files changed, 12 minutes | Its sample |
| `settings.look.fonts.conversation.sample` | The offsets now count from the start of the line. | The same |
| `settings.look.fonts.own` | {font}, the look's own | The first entry of a font's picker |
| `settings.look.fonts.find` | Find or write a font | The picker's field |
| `settings.look.fonts.size` | Size | A size's name |
| `settings.look.fonts.px` | {size} px | A size |
| `settings.look.fonts.reading` | Reading the fonts of this computer | The picker while they are listed |
| `settings.look.fonts.notListed` | The fonts of this computer cannot be listed here. Write a name. | The same, when they cannot |
| `settings.look.fonts.notHere` | The font “{font}” is not on this computer. | Under a font that is refused |
| `settings.look.fonts.notEqual` | The letters of “{font}” are not equally wide. | The same, for Code and Terminal |
| `settings.look.fonts.gone` | The font “{font}” is not on this computer any more, so {own} shows. | Under a font that went away |
| `settings.look.width` | Conversation width | The setting's name |
| `settings.look.width.about` | How wide the text of a thread is. | Its sentence |
| `settings.look.spacing` | Spacing | The setting's name |
| `settings.look.spacing.about` | How close rows and lines stand. | Its sentence |
| `settings.look.spacing.comfortable` | Comfortable | Its first value |
| `settings.look.spacing.compact` | Tight | Its second value |
| `settings.look.contrast` | Contrast | The setting's name |
| `settings.look.contrast.about` | How strong lines, picked rows and the mark of the keyboard's place are. | Its sentence |
| `settings.look.contrast.softer` | Softer | The slider's left end |
| `settings.look.contrast.middle` | As it came | Its value in the middle |
| `settings.look.contrast.stronger` | Stronger | Its right end |
| `settings.look.contrast.softerBy` | {percent} softer | Its value left of the middle, by how far it stands from there |
| `settings.look.contrast.strongerBy` | {percent} stronger | The same right of it |
| `settings.look.embeds` | Pages and charts in a reply | The setting's name |
| `settings.look.embeds.about` | How wide they show. | Its sentence |
| `settings.look.embeds.text` | As wide as the text | Its first value |
| `settings.look.changes` | Added and removed lines | The setting's name (DIFF-VIEW-01) (M4) |
| `settings.look.changes.about` | In every change, and in every count of lines. | Its sentence (M4) |
| `settings.look.changes.green` | Green and red | Its first value (M4) |
| `settings.look.changes.blue` | Blue and orange | Its second value (M4) |
| `settings.look.wrapCode` | Long lines of code in replies | The setting's name (CONV-CODE-01) (M4) |
| `settings.look.wrapCode.about` | A button at each block does the other. | Its sentence (M4) |
| `settings.look.wrapCode.scroll` | Scroll | Its first value (M4) |
| `settings.look.wrapCode.wrap` | Wrap | Its second value (M4) |
| `settings.look.panels` | Time panels take to open | The setting's name |
| `settings.look.panels.about` | The sidebar, the right panel and the terminal. | Its sentence |
| `settings.look.panels.atOnce` | At once | Its value at 0 |
| `settings.look.panels.ms` | {ms} ms | Its other values |
| `settings.look.panels.reduced` | This computer asks for less motion, so panels open at once. | Under it |

### Notifications (SETTINGS-ALERTS-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.alerts.show` | Alerts | The setting's name |
| `settings.alerts.show.about` | The desktop shows one when a thread calls you while this window is not in front. | Its sentence |
| `settings.alerts.finished` | Also when a turn finishes well | The setting's name |
| `settings.alerts.finished.about` | While this is off, only failures, approvals and questions call you. | Its sentence |
| `settings.alerts.sounds` | Sounds | The setting's name |
| `settings.alerts.sounds.about` | One plays when a thread calls you, with an alert or without. | Its sentence |
| `settings.alerts.soundDone` | When a turn is done | The setting's name |
| `settings.alerts.soundWaits` | When a thread waits for you | The same |
| `settings.alerts.sound.chime` | Chime | A sound's name |
| `settings.alerts.sound.twoNotes` | Two notes | The same |
| `settings.alerts.sound.knock` | Knock | The same |
| `settings.alerts.sound.bell` | Bell | The same |
| `settings.alerts.sound.pop` | Pop | The same |
| `settings.alerts.cannotPlay` | Could not play this sound. | Under a picker after a press on Play, followed by the reason |
| `settings.alerts.needSounds` | Switch on Sounds first. | Why the two pickers are off |
| `settings.alerts.needEither` | Switch on Alerts or Sounds first. | Why "Also when a turn finishes well" is off |
| `settings.alerts.inside` | Tell me inside the window too | The setting's name (M4) |
| `settings.alerts.inside.about` | While you work in one thread, a small notice says that another is done, has failed or waits for you. | Its sentence (M4) |
| `settings.alerts.stay` | An alert stays until I have seen it | The setting's name (M4) |
| `settings.alerts.stay.about` | It goes when you click it, close it, or open its thread. | Its sentence (M4) |
| `settings.alerts.stay.mac` | On macOS the system decides how long an alert stays: Notifications in its settings, at Trebell Code. | Under it, on macOS (M4) |
| `settings.alerts.badge` | Count on the taskbar icon | The setting's name; on macOS `settings.alerts.badge.mac` (M4) |
| `settings.alerts.badge.mac` | Count on the Dock icon | The same, on macOS (M4) |
| `settings.alerts.badge.about` | How many threads wait for you, failed or have finished since you looked. | Its sentence (M4) |
| `settings.alerts.needAlerts` | Switch on Alerts first. | Why the first two are off (M4) |
| `settings.alerts.tab` | Alerts from this tab | The setting's name, in a browser tab alone (M4) |
| `settings.alerts.tab.about` | This browser can alert you as the desktop app does, once you allow it here. | Its sentence (M4) |
| `settings.alerts.tab.on` | This tab may alert you. | Where it stands (M4) |
| `settings.alerts.tab.refused` | Your browser does not allow alerts from this page. Its page settings change that. | The same (M4) |
| `settings.alerts.tab.desktop` | The desktop app of this computer alerts you. | The same, beside a running desktop app (M4) |
| `settings.alerts.room` | Say when this computer runs low | The setting's name (M4) |
| `settings.alerts.room.about` | When memory, a disk or the processor is nearly used up while an agent works. A full disk is always told. | Its sentence (M4) |

### Shortcuts (SETTINGS-KEYS-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.shortcuts.find` | Find a command | The list's search |
| `settings.shortcuts.findByKeys` | Press keys to find | The button beside it |
| `settings.shortcuts.none` | No command matches. | The list with no match |
| `settings.shortcuts.group.threads` | Threads | A group's name |
| `settings.shortcuts.group.messages` | Messages | The same |
| `settings.shortcuts.group.window` | Window | The same |
| `settings.shortcuts.group.panel` | Right panel | The same |
| `settings.shortcuts.group.terminal` | Terminal | The same |
| `settings.shortcuts.group.browser` | Browser | The same |
| `settings.shortcuts.group.look` | Look | The same |
| `settings.shortcuts.group.actions` | Actions of {project} | The same, for a project's actions |
| `settings.shortcuts.runAction` | Run {action} | A project action's name |
| `settings.shortcuts.noKey` | No key | A command without one |
| `settings.shortcuts.add` | Add a key | A command's row |
| `settings.shortcuts.change` | Change {keys} | A key's name as a button |
| `settings.shortcuts.remove` | Remove {keys} | Its cross |
| `settings.shortcuts.recording` | Press the keys | While one is recorded |
| `settings.shortcuts.recording.about` | Escape leaves it as it was. Keys that this computer or the window keeps for itself do not arrive here. | Under it |
| `settings.shortcuts.when` | When it works | A row's fold, and the condition's name |
| `settings.shortcuts.when.always` | Everywhere | The condition's field while it is empty |
| `settings.shortcuts.asText` | Written as text | The shortcut's field in the fold |
| `settings.shortcuts.everyProgram` | In every program | The row of window pictures |
| `settings.shortcuts.takenBy` | {command} has {keys} too and runs in its place. | A command whose key another one takes |
| `settings.shortcuts.takes` | Takes {keys} from {command}. | The other one |
| `settings.shortcuts.take` | Take {keys} from it | A button of the first |
| `settings.shortcuts.outsideFields` | Works outside text fields only. | A key with none of Ctrl, Alt or Command |
| `settings.shortcuts.classicOnly` | In the classic UI for now. | A command whose surface the new UI does not have yet |
| `settings.shortcuts.browserKeeps` | Your browser keeps this key. It works in the desktop app. | In a browser tab |
| `settings.shortcuts.notToProgram` | In a terminal this key no longer reaches the program. | A command's row, for a key of the person's own that programs use (M4) |
| `settings.shortcuts.kept` | one: {count} shortcut is kept for a command that is not here.; other: {count} shortcuts are kept for commands that are not here. | At the list's end, for commands this version does not know and actions that are gone |
| `settings.shortcuts.broken` | It does not work until this is put right. | After the fault of a saved shortcut |
| `settings.shortcuts.until` | Until then {keys} goes on working. | After the fault of one being written |
| `settings.shortcuts.untilWhen` | Until then the saved condition is used. | The same, for a condition |
| `settings.shortcuts.bad.types` | This types “{sign}” on your keyboard, so it cannot be a shortcut. | A key typed with AltGr |
| `settings.shortcuts.bad.plus` | The + key cannot be part of a shortcut. | The same place |
| `settings.shortcuts.bad.same` | This command has {keys} already. | The same |
| `settings.shortcuts.bad.unfinished` | Add a key after {keys}. | A shortcut written as text |
| `settings.shortcuts.bad.held` | The key “{name}” is not one that is held. Use Ctrl, Alt, Shift or Mod. | The same |
| `settings.shortcuts.bad.nameUse` | There is no key named “{name}”. Use {right}. | The same |
| `settings.shortcuts.bad.name` | There is no key named “{name}”. Use a letter, a digit or a name such as F2, Enter or ArrowUp. | The same |
| `settings.shortcuts.bad.sign` | The sign “{sign}” cannot be used here. Join names with {and}, {or} and {not}. | A condition; the three are the signs themselves, drawn as data |
| `settings.shortcuts.bad.nameBefore` | Add a name before “{sign}”. | The same |
| `settings.shortcuts.bad.nameAfter` | Add a name after “{sign}”. | The same |
| `settings.shortcuts.bad.close` | Close the bracket with “)”. | The same |
| `settings.shortcuts.bad.extraBracket` | Remove the extra “)”. | The same |
| `settings.shortcuts.bad.place` | The name “{name}” is out of place. Join names with {and} or {or}. | The same |
| `settings.shortcuts.bad.whenUse` | There is no condition named “{name}”. Use {right}. | The same |
| `settings.shortcuts.bad.when` | There is no condition named “{name}”. The names stand below. | The same |
| `settings.shortcuts.bad.always` | Leave the field empty to use the shortcut everywhere. | The same, for "always" |
| `settings.shortcuts.name.chatFocus` | The keyboard is in the composer | What a name of a condition means |
| `settings.shortcuts.name.codexRuntime` | The classic UI works in Codex | The same |
| `settings.shortcuts.name.threadSearch` | The thread can be searched | The same |
| `settings.shortcuts.name.terminalFocus` | The keyboard is in the terminal | The same |
| `settings.shortcuts.name.terminalOpen` | The terminal is open | The same |
| `settings.shortcuts.name.previewFocus` | The keyboard is in the Browser tab | The same |
| `settings.shortcuts.name.modelPickerOpen` | The model picker is open | The same |
| `settings.shortcuts.name.textInputFocus` | The keyboard is in a text field | The same |
| `settings.shortcuts.name.projectOpen` | The thread belongs to a project | The same |
| `settings.shortcuts.name.threadOpen` | A thread shows | The same |
| `settings.shortcuts.name.running` | Its turn runs | The same |
| `settings.shortcuts.name.queueHeld` | Queued messages wait for you | The same |
| `settings.shortcuts.name.modalOpen` | A dialog is open | The same |
| `settings.shortcuts.name.rightPanelOpen` | The right panel is open | The same |
| `settings.shortcuts.name.sidebarOpen` | The sidebar shows | The same |
| `settings.shortcuts.name.undoAvailable` | An Undo is offered | The same |
| `settings.shortcuts.name.pullRequestOpen` | A pull request shows | The same |
| `settings.shortcuts.name.desktop` | This is the desktop app | The same |
| `settings.shortcuts.name.panelFocus` | The keyboard is in the right panel | The same (M4) |
| `settings.shortcuts.name.pageShown` | A page of Browser shows | The same (M4) |
| `settings.shortcuts.name.marked` | Something is marked that can go along with a message | The same (M4) |
| `settings.shortcuts.name.linesMarked` | Lines of a file or of the changes are marked | The same (M4) |
| `settings.shortcuts.name.findOpen` | A find bar is open | The same (M4) |
| `settings.shortcuts.name.hitsOpen` | A file opened from a search shows | The same (M4) |
| `settings.shortcuts.name.repository` | The folder has a Git repository | The same (M4) |
| `settings.shortcuts.name.replyDone` | The thread has a finished reply | The same (M4) |
| `settings.shortcuts.name.queued` | A message waits in the queue | The same (M4) |
| `settings.shortcuts.name.usageOpen` | Usage is open | The same (M4) |

The commands, by their ids in `ui/src/keybindings.js`, each `settings.shortcuts.cmd.<id>` in the group named:

| Id | Text | Where it shows |
|---|---|---|
| `settings.shortcuts.cmd.newChat` | New thread | Threads |
| `settings.shortcuts.cmd.threadStop` | Stop the turn | The same |
| `settings.shortcuts.cmd.threadSettle` | Settle or un-settle the thread | The same |
| `settings.shortcuts.cmd.threadPin` | Pin or unpin the thread | The same |
| `settings.shortcuts.cmd.threadPrevious` | Previous thread | The same |
| `settings.shortcuts.cmd.threadNext` | Next thread | The same |
| `settings.shortcuts.cmd.threadFind` | Find in the thread | The same. From M4 it reads "Find in what shows" (FIND-BAR-01) |
| `settings.shortcuts.cmd.threadJump` | Open thread {number} | The same, for `threadJump1` to `threadJump9` |
| `settings.shortcuts.cmd.goal` | Goal of the thread | The same |
| `settings.shortcuts.cmd.undoThreadAction` | Undo the last thread action | The same |
| `settings.shortcuts.cmd.copyReference` | Copy the pull request's link or the thread's ID | The same. From M4 it reads "Copy what the panel shows" (FILES-MENU-01) |
| `settings.shortcuts.cmd.copyPullRequestNumber` | Copy the pull request's number | The same |
| `settings.shortcuts.cmd.threadRecent` | The threads you were in last, while held | The same (M4) |
| `settings.shortcuts.cmd.threadRename` | Rename the thread | The same (M4) |
| `settings.shortcuts.cmd.threadUnread` | Mark as unread or read | The same (M4) |
| `settings.shortcuts.cmd.threadSnooze` | Snooze the thread | The same (M4) |
| `settings.shortcuts.cmd.threadFork` | Fork the thread | The same (M4) |
| `settings.shortcuts.cmd.threadArchive` | Archive the thread | The same (M4) |
| `settings.shortcuts.cmd.threadDelete` | Delete the thread | The same (M4) |
| `settings.shortcuts.cmd.threadLink` | Copy the thread's link | The same (M4) |
| `settings.shortcuts.cmd.review` | Review the changes | The same (M4) |
| `settings.shortcuts.cmd.restartAgent` | Start the agent anew | The same (M4) |
| `settings.shortcuts.cmd.findNext` | Next match | The same (M4) |
| `settings.shortcuts.cmd.findPrevious` | Previous match | The same (M4) |
| `settings.shortcuts.cmd.newGeneral` | New General chat | The same (M4) |
| `settings.shortcuts.cmd.sideQuestion` | Ask on the side | The same; the thread's menu (M4) |
| `settings.shortcuts.cmd.copyConversation` | Copy the conversation | The same; the thread's menu (M4) |
| `settings.shortcuts.cmd.saveConversation` | Save the conversation as a file | The same (M4) |
| `settings.shortcuts.cmd.composerFocus` | Go to the composer | Messages |
| `settings.shortcuts.cmd.modelPicker` | Choose a model | The same |
| `settings.shortcuts.cmd.modelJump` | Choose model {number} | The same, for `modelJump1` to `modelJump9` |
| `settings.shortcuts.cmd.steerQueued` | Send the oldest queued message now | The same |
| `settings.shortcuts.cmd.stash` | Put the draft aside | The same |
| `settings.shortcuts.cmd.addToMessage` | Add to the message | The same (M4) |
| `settings.shortcuts.cmd.workspacePicker` | Where this thread works | The same (M4) |
| `settings.shortcuts.cmd.messagePrevious` | Your previous message | The same (M4) |
| `settings.shortcuts.cmd.messageNext` | Your next message | The same (M4) |
| `settings.shortcuts.cmd.convStart` | The start of the conversation | The same (M4) |
| `settings.shortcuts.cmd.convEnd` | The end of the conversation | The same (M4) |
| `settings.shortcuts.cmd.convPageUp` | A page up in the conversation | The same (M4) |
| `settings.shortcuts.cmd.convPageDown` | A page down in the conversation | The same (M4) |
| `settings.shortcuts.cmd.thinkingPicker` | Choose Thinking | The same (M4) |
| `settings.shortcuts.cmd.thinkingUp` | Think more | The same (M4) |
| `settings.shortcuts.cmd.thinkingDown` | Think less | The same (M4) |
| `settings.shortcuts.cmd.accessPicker` | Choose the access level | The same (M4) |
| `settings.shortcuts.cmd.dictate` | Dictate, by a press or while held | The same (M4) |
| `settings.shortcuts.cmd.sendNext` | Send, and open the next thread | The same (M4) |
| `settings.shortcuts.cmd.sendNew` | Send, and begin a new one | The same (M4) |
| `settings.shortcuts.cmd.queueLast` | Change the last waiting message | The same (M4) |
| `settings.shortcuts.cmd.commandPalette` | Command palette | Window |
| `settings.shortcuts.cmd.navigationBack` | Go back | The same |
| `settings.shortcuts.cmd.navigationForward` | Go forward | The same |
| `settings.shortcuts.cmd.sidebarToggle` | Hide or show the sidebar | The same |
| `settings.shortcuts.cmd.projectSearch` | Search threads | The same |
| `settings.shortcuts.cmd.projects` | Projects | The same |
| `settings.shortcuts.cmd.environments` | Environments | The same |
| `settings.shortcuts.cmd.settings` | Settings | The same |
| `settings.shortcuts.cmd.pulls` | Pull requests | The same (M4) |
| `settings.shortcuts.cmd.timetable` | Timetable | The same (M4) |
| `settings.shortcuts.cmd.allThreads` | All threads | The same (M4) |
| `settings.shortcuts.cmd.running` | Running | The same (M4) |
| `settings.shortcuts.cmd.usage` | Usage | The same (M4) |
| `settings.shortcuts.cmd.usageUnit` | Cost or tokens in Usage | The same (M4) |
| `settings.shortcuts.cmd.openFolder` | Open a folder | The same (M4) |
| `settings.shortcuts.cmd.coverPrivate` | Cover or show private details | The same (M4) |
| `settings.shortcuts.cmd.fullScreen` | Fill the whole screen | The same (M4) |
| `settings.shortcuts.cmd.windowReload` | Load the window again | The same (M4) |
| `settings.shortcuts.cmd.rightPanelToggle` | Show or hide the right panel | Right panel |
| `settings.shortcuts.cmd.rightPanelMaximize` | Maximize or restore the right panel | The same |
| `settings.shortcuts.cmd.rightPanelClose` | Close the right panel | The same |
| `settings.shortcuts.cmd.files` | Files | The same |
| `settings.shortcuts.cmd.source` | Git | The same |
| `settings.shortcuts.cmd.diffToggle` | Show or hide the changes | The same |
| `settings.shortcuts.cmd.overview` | Overview | The same (M4) |
| `settings.shortcuts.cmd.log` | Log | The same (M4) |
| `settings.shortcuts.cmd.openNext` | Next of what is open | The same (M4) |
| `settings.shortcuts.cmd.openPrevious` | Previous of what is open | The same (M4) |
| `settings.shortcuts.cmd.panelReopen` | Open the last closed again | The same (M4) |
| `settings.shortcuts.cmd.searchInFiles` | Search in the project's files | The same (M4) |
| `settings.shortcuts.cmd.openInEditor` | Open in your editor | The same; the button over a file and a file's menu, with no editor picked (M4) |
| `settings.shortcuts.cmd.remark` | Write a remark | The same (M4) |
| `settings.shortcuts.cmd.gitCommit` | Commit | The same (M4) |
| `settings.shortcuts.cmd.gitPull` | Pull | The same (M4) |
| `settings.shortcuts.cmd.gitPush` | Push | The same (M4) |
| `settings.shortcuts.cmd.gitFetch` | Ask for news | The same (M4) |
| `settings.shortcuts.cmd.gitBranches` | Switch the branch | The same (M4) |
| `settings.shortcuts.cmd.pullMake` | Make a pull request | The same (M4) |
| `settings.shortcuts.cmd.terminal` | Open or close the terminal | Terminal |
| `settings.shortcuts.cmd.terminalFocus` | Go to the terminal | The same |
| `settings.shortcuts.cmd.terminalNew` | New terminal | The same |
| `settings.shortcuts.cmd.terminalSplit` | Split the terminal side by side | The same |
| `settings.shortcuts.cmd.terminalSplitVertical` | Split the terminal one above the other | The same |
| `settings.shortcuts.cmd.terminalClose` | Close the terminal in use | The same |
| `settings.shortcuts.cmd.terminalPageUp` | A page up in the terminal | The same (M4) |
| `settings.shortcuts.cmd.terminalPageDown` | A page down in the terminal | The same (M4) |
| `settings.shortcuts.cmd.terminalStart` | The start of the terminal's output | The same (M4) |
| `settings.shortcuts.cmd.terminalEnd` | The end of the terminal's output | The same (M4) |
| `settings.shortcuts.cmd.terminalSelectAll` | Mark all of the terminal's output | The same (M4) |
| `settings.shortcuts.cmd.previewToggle` | Show or hide the Browser tab | Browser |
| `settings.shortcuts.cmd.previewRefresh` | Load the page again | The same |
| `settings.shortcuts.cmd.previewFocusUrl` | Go to the address | The same |
| `settings.shortcuts.cmd.previewZoomIn` | Make the page larger | The same |
| `settings.shortcuts.cmd.previewZoomOut` | Make the page smaller | The same |
| `settings.shortcuts.cmd.previewResetZoom` | Show the page at its own size | The same |
| `settings.shortcuts.cmd.pageNew` | New page | The same (M4) |
| `settings.shortcuts.cmd.pageClose` | Close the page | The same (M4) |
| `settings.shortcuts.cmd.pageBack` | Back a page | The same (M4) |
| `settings.shortcuts.cmd.pageForward` | Forward a page | The same (M4) |
| `settings.shortcuts.cmd.pageFresh` | Load the page afresh | The same (M4) |
| `settings.shortcuts.cmd.pagePoint` | Point at a part of the page | The same (M4) |
| `settings.shortcuts.cmd.pagePicture` | Take a picture of the page | The same (M4) |
| `settings.shortcuts.cmd.pageInspector` | Inspector of the page | The same (M4) |
| `settings.shortcuts.cmd.cycleAppearance` | Switch between dark and light | Look |
| `settings.shortcuts.cmd.cycleTheme` | Next theme | The same; from M4 the next of the mode that shows (KEYS-TABLE-02) |

### Dictation (COMPOSER-DICTATE-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.dictation.way` | Speech becomes text | The setting's name (COMPOSER-DICTATE-01) (M4) |
| `settings.dictation.way.off` | Off | Its first value (M4) |
| `settings.dictation.model` | Model | The setting's name (M4) |
| `settings.dictation.model.quick` | Quick, {size} | Its first value (M4) |
| `settings.dictation.model.exact` | Exact, {size} | Its second value (M4) |
| `settings.dictation.model.load` | Load it | Its button (M4) |
| `settings.dictation.model.loading` | Loading the model | The job's step (M4) |
| `settings.dictation.key` | Speech service | The setting's name (M4) |
| `settings.dictation.key.native` | Use the key of Trebell Native | Its first choice, with OpenAI's key there (M4) |
| `settings.dictation.language` | Language | The setting's name (M4) |
| `settings.dictation.language.auto` | As I speak | Its first value (M4) |
| `settings.dictation.microphone` | Microphone | The setting's name (M4) |
| `settings.dictation.microphone.usual` | The computer's | Its first value (M4) |
| `settings.dictation.tidy` | Tidy up | The setting's name (M4) |
| `settings.dictation.tidy.about` | Filler words go, and a sentence you corrected comes out as you meant it. | Its sentence (M4) |
| `settings.dictation.tidy.to` | Your words go to {provider} for this. | Under it, with a writer elsewhere (M4) |
| `settings.dictation.words` | Your words | The setting's name (M4) |
| `settings.dictation.words.about` | Names and terms, spelled as they should be. A project can have its own beside them. | Its sentence (M4) |

### Desktop (SETTINGS-DESKTOP-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.desktop.keep` | Keep Trebell Code running when its window is closed | The setting's name |
| `settings.desktop.keep.about` | It waits behind a small icon beside the clock, and starts by itself when you sign in to this computer. | Its sentence |
| `settings.desktop.keep.whileOff` | While this is off, closing the window ends what runs. | Under it, while it is off |
| `settings.desktop.keep.windowsOff` | Windows does not start it: its entry is off in Task Manager. | Under it |
| `settings.desktop.keep.noIcon` | This desktop has no place for small icons, so the window is minimized. | Under it, where a Linux desktop has none (M4) |
| `settings.desktop.awake` | Keep this computer awake while agents work | The setting's name (M4) |
| `settings.desktop.awake.about` | The screen still goes dark, and closing the lid still sends a laptop to sleep. On battery Windows may let it sleep all the same. | Its sentence (M4) |
| `settings.desktop.pictures` | Window pictures | The setting's name |
| `settings.desktop.pictures.about` | One shortcut takes a picture of the window in front, in any program, for you to send to an agent. | Its sentence |
| `settings.desktop.pictures.wait` | one: {count} picture waits to go into a draft.; other: {count} pictures wait to go into a draft. | Under it |
| `settings.desktop.pictures.classic` | The classic UI puts them into the draft for now. | The same, until M4 |
| `settings.desktop.takeOne` | Take one now | Its button |
| `settings.desktop.takeOne.doing` | Taking a picture | The same while it is taken |
| `settings.desktop.takeOne.about` | A picture of this window, to try the sound and the flash. | Its tooltip |
| `settings.desktop.takeOne.failed` | Could not take a picture. | Under it, followed by the reason |
| `settings.desktop.pictureKey` | Shortcut | The setting's name |
| `settings.desktop.pictureKey.about` | Taken in every program while window pictures are on. | Its sentence |
| `settings.desktop.pictureKey.same` | {command} has this key too. While window pictures are on, the picture takes it. | Under it, and on that command in Shortcuts |
| `settings.desktop.pictureKey.taken` | Another program has this key. | Under one that is refused |
| `settings.desktop.pictureKey.needsHeld` | It is taken in every program, so it needs Ctrl, Alt or the Windows key, or F1 to F24 or Print Screen. | The same |
| `settings.desktop.pictureText` | Also take the window's text | The setting's name |
| `settings.desktop.pictureText.about` | What the window says and where its buttons are, up to 250 pieces. It can hold what the picture does not show. | Its sentence |
| `settings.desktop.pictureSound` | Sound | The setting's name |
| `settings.desktop.pictureSound.pop` | Soft pop | A value; None is `settings.value.none` |
| `settings.desktop.pictureSound.shutter` | Camera shutter | The same |
| `settings.desktop.pictureFlash` | Flash the window | The setting's name |
| `settings.desktop.command` | The trebell command in every terminal | The setting's name (M4) |
| `settings.desktop.command.about` | Type trebell in a terminal to open a folder here, or to start and read threads from a script. | Its sentence (M4) |
| `settings.desktop.command.reopen` | Terminals that are open now know it once they are opened again. | Under it, after it was switched on (M4) |
| `settings.desktop.command.other` | Terminals find another trebell first, in {folder}. | The same (M4) |
| `settings.desktop.command.failed` | Could not put the command there. | The same, before the reason (M4) |
| `settings.desktop.notRead` | Could not read this from the desktop app. | A setting whose value did not come, followed by the reason and Retry |

### Projects and chats (SETTINGS-PROJECTS-01, SETTINGS-CHATS-01)

The names and sentences of "Trebell Code may read the chats of" are 11-welcome's, and so are those of the list of folders.

| Id | Text | Where it shows |
|---|---|---|
| `settings.projects.pick` | Project | The picker's name |
| `settings.projects.system` | All projects on {system} | An entry for a WSL system or a linked computer |
| `settings.projects.own` | Its own way | The heading over the settings the project has for itself |
| `settings.projects.none` | No projects yet. Open a folder, or find some below. | A computer with no projects |
| `settings.projects.failed` | Could not read what your projects do their own way. | Under the picker, followed by the reason and Retry |
| `settings.projects.find` | Find projects and chats | The setting's name |
| `settings.projects.find.about` | Looks through the chats other harnesses keep here, for the folders you worked in. | Its sentence |
| `settings.projects.find.look` | Look for them | Its button, also in Welcome |
| `settings.chats.none` | No projects or chats found. | A look that found nothing |
| `settings.chats.archived` | Archived | A chat's mark |
| `settings.chats.here` | Here already | The same, and on a folder found that is a project already |
| `settings.chats.untitled` | Untitled chat | A chat with neither a name nor a message |
| `settings.chats.all` | All of them | Over a folder's chats |
| `settings.chats.count` | one: {count} chat; other: {count} chats | A folder found, here and in Welcome; the `{chats}` of what came in; an app Codex saw in the chats it took over |
| `settings.chats.bringIn` | one: Bring in {count} chat; other: Bring in {count} chats | The button |
| `settings.chats.progress` | {done} of {count} | Beside it while it runs |
| `settings.chats.in` | one: Brought in {count} chat.; other: Brought in {count} chats. | What came of it |
| `settings.chats.wereHere` | one: {count} was here already.; other: {count} were here already. | The same |
| `settings.chats.failed` | one: {count} could not be brought in:; other: {count} could not be brought in: | The same, before each by name with its reason |
| `settings.chats.offline` | They show once the connection to Trebell's server is back. | The same |
| `settings.chats.more` | Only the newest {count} chats of each harness are listed. | Under the list |
| `settings.chats.foldersGone` | one: {count} chat belongs to a folder that is gone.; other: {count} chats belong to folders that are gone. | The same |
| `settings.chats.notAsked` | Could not ask {harness}. | A harness that failed, followed by the reason, also when it was asked for its servers |
| `settings.chats.notAllowed` | Trebell Code may not read the chats of {harness}. Allow it below. | The same, without a yes |
| `settings.chats.why.gone` | It is not there any more. | Why a chat did not come in |
| `settings.chats.why.empty` | It holds no message. | The same |
| `settings.chats.why.unreadable` | It could not be read. | The same, followed by the harness's own words |
| `settings.chats.why.folderGone` | Its folder is gone. | The same |
| `settings.chats.why.cannotList` | This version of {harness} cannot list its chats. | The same, for a harness |

### Storage (SETTINGS-STORAGE-01)

The name and sentence of Keep usage records are 10-usage's.

| Id | Text | Where it shows |
|---|---|---|
| `settings.storage.reading` | Reading what is kept | The figures until they come |
| `settings.storage.failed` | Could not read what is kept. | A read that failed, followed by the reason and Retry |
| `settings.storage.held.threads` | Threads: {count} ({size}) | What is held |
| `settings.storage.held.threads.empty` | {size} of it is empty | After it |
| `settings.storage.held.files` | Attached files: {count} ({size}) | What is held |
| `settings.storage.held.terminals` | Text of closed terminals: {count} | The same |
| `settings.storage.held.worktrees` | Worktrees: {count} | The same, with a way to Git |
| `settings.storage.held.usage` | Usage records: {count} since {date} | The same, with a way to Usage |
| `settings.storage.held.usageNone` | Usage records: none yet | The same, before the first |
| `settings.storage.held.copies` | one: {count} copy of your threads from before an update, {size}; other: {count} copies of your threads from before an update, {size} | The same (RECOVERY-START-01) (M4) |
| `settings.storage.held.damaged` | one: {count} damaged file that was kept, {size}; other: {count} damaged files that were kept, {size} | The same (M4) |
| `settings.storage.shrink` | Give back empty space | The setting's name and its button |
| `settings.storage.shrink.about` | Makes the thread database as small as what is in it. | Its sentence |
| `settings.storage.shrink.nothing` | There is no empty space to give back. | Why it is off |
| `settings.storage.shrink.done` | Gave back {size}. | Its end |
| `settings.storage.now` | Clean up now | The setting's name and its button |
| `settings.storage.now.about` | Deletes by the rules below, and worktrees by the rules in Git. | Its sentence |
| `settings.storage.now.noRule` | Set a rule first. | Why it is off, and why Remove unused worktrees now is |
| `settings.storage.now.files` | one: Deleted {count} attached file ({size}).; other: Deleted {count} attached files ({size}). | Its end, a line for each that had something |
| `settings.storage.now.terminals` | one: Deleted the text of {count} terminal.; other: Deleted the text of {count} terminals. | The same |
| `settings.storage.now.worktrees` | one: Removed {count} worktree.; other: Removed {count} worktrees. | The same, and what came of Remove unused worktrees now |
| `settings.storage.now.steps` | one: Deleted {count} old step.; other: Deleted {count} old steps. | The same |
| `settings.storage.now.usage` | one: Deleted {count} usage record.; other: Deleted {count} usage records. | The same |
| `settings.storage.now.nothing` | There was nothing to delete. | The same |
| `settings.storage.now.files.failed` | Could not delete every attached file. | The same, followed by the reason |
| `settings.storage.now.worktrees.failed` | Could not remove every worktree. | The same |
| `settings.storage.now.steps.failed` | Could not delete every old step. | The same |
| `settings.storage.now.usage.failed` | Could not delete every old usage record. | The same |
| `settings.storage.copies.delete` | Delete all but the newest | The button at `settings.storage.held.copies` (M4) |
| `settings.storage.damaged.question` | Delete the damaged files? | The question after `action.delete` at `settings.storage.held.damaged` (M4) |
| `settings.storage.damaged.question.about` | What could not be brought over from them is lost with them. | Under it (M4) |
| `settings.storage.files` | Delete attached files after | The setting's name |
| `settings.storage.files.about` | Files a draft or a queued message still needs stay. | Its sentence |
| `settings.storage.terminals` | Delete the text of closed terminals after | The setting's name |
| `settings.storage.terminals.about` | Terminals that run are never touched. | Its sentence |
| `settings.storage.days` | Days | Beside both fields |
| `settings.storage.never` | Never | A field while it is empty, and a value of Delete old steps |
| `settings.storage.days.wrong` | Write a number of days, or nothing for never. | Under a value that is no number |
| `settings.storage.steps` | Delete old steps | The setting's name |
| `settings.storage.steps.about` | What agents read, ran and changed in threads nobody used in that time. Messages, answers, plans and file checkpoints stay. | Its sentence |
| `settings.storage.steps.4weeks` | After 4 weeks | A value |
| `settings.storage.steps.8weeks` | After 8 weeks | The same |
| `settings.storage.steps.halfYear` | After half a year | The same |
| `settings.storage.steps.days` | one: After {count} day; other: After {count} days | The same, for a number of days that was not set here |
| `settings.storage.steps.question` | one: Delete the old steps of {count} thread?; other: Delete the old steps of {count} threads? | The question when a time is picked that takes steps at once, with `action.delete` |
| `settings.storage.steps.question.about` | They cannot be brought back. From then on others go once nobody used them for that long. | Under it |
| `settings.storage.steps.waits` | It waits until the database is over 1 GB. It is {size} now. | Under it, while the database is smaller |
| `settings.storage.untouched` | Project files and Git branches are never touched. | The section's last line |

### Labs (SETTINGS-LABS-01)

| Id | Text | Where it shows |
|---|---|---|
| `settings.labs.top` | What stands here can change or go. | Over the switches |

### About (SETTINGS-ABOUT-01, SETTINGS-REPORT-01, SETTINGS-LICENCES-01)

The lines on what leaves this computer wait for the owner's yes (P-272).

| Id | Text | Where it shows |
|---|---|---|
| `settings.about.version` | Version | The row's name |
| `settings.about.version.new` | What is new in {version} | Its fold |
| `settings.about.update` | Updates | The row's name |
| `settings.about.update.idle` | Not looked for a new version yet. | Where things stand |
| `settings.about.update.checking` | Looking for a new version | The same |
| `settings.about.update.current` | This is the newest version. Looked at {time}. | The same |
| `settings.about.update.out` | Version {version} is out. | The same |
| `settings.about.update.loading` | Loading version {version} | The same, beside its share |
| `settings.about.update.ready` | Version {version} is ready. | The same |
| `settings.about.update.installing` | Restarting | The same |
| `settings.about.update.development` | This is a development build, which does not update itself. | The same |
| `settings.about.update.browserTab` | The computer that Trebell Code runs on installs it. | The same, in a browser tab |
| `settings.about.update.check` | Check now | Its button |
| `settings.about.update.download` | Download | The same |
| `settings.about.update.downloadAgain` | Download again | The same, after a failure |
| `settings.about.update.open` | Open the newest version | The same, in a browser tab |
| `settings.about.update.since` | What is new since yours | The fold with the newer versions |
| `settings.about.update.all` | All changes | A version's page |
| `settings.about.update.noNotes` | This version says nothing of what is new. | The fold, for a version without a list |
| `settings.about.update.question` | Restart Trebell Code to update to {version}? | The question before it goes in |
| `settings.about.update.question.runs` | Turns and commands that run may be cut off. | Under it, until M4: the entries under `desktop.quit.*` name what would end, and with nothing of these no question comes (DESKTOP-UPDATE-01) |
| `settings.about.update.question.goesOn` | Threads that were cut off go on afterwards. | The same, with `general.continue` on |
| `settings.about.update.question.stops` | Threads that were cut off stay stopped. “Continue threads after a restart” in General changes that. | The same, with it off |
| `settings.about.loadUpdates` | Load new versions by themselves | The setting's name (M4) |
| `settings.about.loadUpdates.about` | A new version is loaded while you work and goes in when you quit, never over a connection that Windows knows is paid for by volume. | Its sentence (M4) |
| `settings.about.channel` | Versions you get | The setting's name (M4) |
| `settings.about.channel.about` | Early versions come sooner and are less tried. Your threads stay when you change this. | Its sentence (M4) |
| `settings.about.channel.finished` | Finished ones | Its first value (M4) |
| `settings.about.channel.early` | Early ones too | Its second value (M4) |
| `settings.about.leaves` | What leaves this computer | A heading |
| `settings.about.leaves.messages` | What you write, the files you attach and what agents read go to the maker of the model you picked: with Trebell Native to your provider, with another harness through that harness's own program. Short texts go to the model you picked for them in Models. | Under it |
| `settings.about.leaves.places` | Git, code hosts and MCP servers talk to the places you set them up with. | The same |
| `settings.about.leaves.gateway` | Your company's gateway is asked how much is left, with the key you gave for it. | The same, while one is set up in Models |
| `settings.about.leaves.versions` | Trebell Code asks GitHub for its own new versions, and the makers of your harnesses or npm for theirs. While you look for a theme it asks Open VSX, and while you add a harness the public list of agents. | The same. From M4 one sentence more, on Windows and Linux: "The first time you write in a language, its word list comes from Google." (DESKTOP-MENU-01) |
| `settings.about.leaves.nothing` | Trebell Code reports nothing about you or your work to its maker. | The same |
| `settings.about.report` | Copy the facts for a report | The row's name and button |
| `settings.about.report.about` | Versions, the system, your harnesses and the last errors, without names, folders, addresses or keys. | Its sentence |
| `settings.about.report.read` | What was copied | The fold with the text |
| `settings.about.report.app` | Trebell Code {version}, {app}, build {build} | A line of the report |
| `settings.about.report.desktop` | Desktop app | `{app}` in it |
| `settings.about.report.browserTab` | Browser tab | The same |
| `settings.about.report.system` | System: {name} {version}, {arch} | A line of the report |
| `settings.about.report.harness` | Harness: {harness} {version}, {state} | The same, one for each |
| `settings.about.report.harnessNoVersion` | Harness: {harness}, {state} | The same, for one whose version is not known |
| `settings.about.report.provider` | Provider: {provider} | The same |
| `settings.about.report.errors` | Last errors: | The same |
| `settings.about.report.error` | Error at {time} from {harness}: {message} | The same, one for each |
| `settings.about.report.noErrors` | Last errors: none | The same |
| `settings.about.classic` | Use the classic UI | The row's name and button |
| `settings.about.classic.about` | Your threads are the same in both. | Its sentence |
| `settings.about.health` | Health and log | The row's name |
| `settings.about.health.reading` | Reading how your harnesses are | Until the first answer |
| `settings.about.health.failed` | Could not read how your harnesses are. | A read that failed, followed by the reason and Retry |
| `settings.about.health.trebell` | Trebell Code's own messages | Its last entry |
| `settings.about.health.process` | Process {number} | An entry whose program stays running |
| `settings.about.health.good` | Nothing went wrong here. | An entry with no lines |
| `settings.about.health.native` | Trebell Native runs inside Trebell Code. Its provider's errors and its failed turns show here. | What a log holds |
| `settings.about.health.harness` | Failed turns of {harness}, and what Trebell Code said of it, show here. | The same |
| `settings.about.health.record` | {harness} keeps its own record in {folder}. | The same |
| `settings.about.health.codex` | What Codex printed goes when Trebell Code ends. | The same. From M4 it reads "What Codex printed is in the log files." (RECOVERY-LOG-01) |
| `settings.about.log` | Log files | The row's name (M4) |
| `settings.about.log.about` | What Trebell Code and your harnesses reported, kept for 14 days, without keys and without what you wrote. | Its sentence (M4) |
| `settings.about.log.holds` | one: {count} day, {size}; other: {count} days, {size} | Under it (M4) |
| `settings.about.licences` | Licences | The row's name and the list's |
| `settings.about.licences.about` | The packages Trebell Code is built from, with the text of each licence. | Its sentence |
| `settings.about.licences.search` | Search by package, version or licence | The field |
| `settings.about.licences.count` | {shown} of {count} | Beside it |
| `settings.about.licences.reading` | Reading the licences | The list until it comes |
| `settings.about.licences.failed` | Could not read the licences. | A read that failed, followed by the reason and Retry |
| `settings.about.licences.empty` | There are no packages to list. | An empty list |
| `settings.about.licences.none` | No package matches “{words}”. | No match |
| `settings.about.licences.textReading` | Reading the text | An opened package |
| `settings.about.licences.textFailed` | Could not read this text. | The same, followed by the reason and Retry |

## Usage (10-usage)

`{harness}` is a harness's name (`harness.*`, or that of one the person added), and where it has several profiles `start.harness.named` ("Codex, Work"). `{names}` stands for several names with commas between them, or semicolons when one of them holds a comma itself. `{maker}` is who makes a harness, as the server names it, and `{what}` a model or a group of models as the harness names it. `{amount}`, `{left}`, `{used}` and `{limit}` in a string about money are sums of money, `{percent}` a whole share, `{tokens}` a number of tokens, `{time}` and `{date}` a time and a date (PRIN-VOICE-02, SETTINGS-TIME-01). All of them are drawn as data.

What the server or a harness sends shows as it comes and is not here: the reason of a failure, the step of a job, a plan's name, a limit's own name, the messages of a Codex workspace.

Usage and Welcome use these too, which stand elsewhere in this file: `sidebar.usage` ("Usage"), the window's name and the button at a limit line; `modal.close`; `action.retry`, `action.cancel`, `action.dismiss`; `harness.*`; `start.harness.named`; `conv.limit.resets` ("Resets at {time}"); `format.tokens.*`, `format.duration.*`, `format.money.underCent`; `sidebar.row.general`; `start.openFolder`, `start.path`, `start.pathOpen`; `access.*`; `action.refresh`, `action.signIn`, `action.update`, `action.install`, `action.open`, `action.delete`, `action.show` with their running forms; `settings.readAt`, `settings.saveFailed`, `settings.address.covered`, `settings.thisComputer`, `settings.section.models` ("Models"), `settings.access.level.*`, `settings.chats.here` ("Here already"), `settings.chats.why.*`, `settings.chats.notAsked`, `settings.chats.progress`, `settings.projects.find.look` ("Look for them"), `settings.job.name.scan` ("Looking for projects and chats"), `settings.leave.*`, `notice.jobFailed`; `harnesses.state.*`, `harnesses.about.*`, `harnesses.why.*`, `harnesses.addKey`, `harnesses.install.page` ("Open {harness}'s page"); `format.money.about` ("About {amount}"), `models.look.cost` ("Cost"), `models.look.tokens` ("Tokens"), `models.look.sum` ("Together"), `models.look.shareSmall` ("Under 1%"), `models.price.newInput`, `models.price.stored`, `models.price.output`, `models.price.none` ("No price"), `models.price.set` ("Set a price"), `models.countAs.as`, `models.countAs.not`, `models.gateway` ("Limits from a gateway"), `models.gateway.unnamed` ("Limit of the gateway"), `models.key.usedBy` ("Also used by {names}."), `models.provider`, `models.key.about`; `settings.chats.count`; `start.path.none`.

### What is left (USAGE-LEFT-01, USAGE-PACE-01)

| Id | Text | Where it shows |
|---|---|---|
| `usage.left` | What is left | The first part's heading, and the first value of Limits show |
| `usage.left.classic` | What is left of your plans is still in the classic UI in this version. | In that part until it is built, with `dialog.classicSettings.open` |
| `usage.left.reading` | Reading what is left | The part, and a card, until its first answer, from 200 ms on |
| `usage.left.failed` | Could not read what is left. | The same when the read fails, followed by the reason and Retry |
| `usage.limitsAs` | Limits show | The setting's name |
| `usage.limitsAs.about` | Which way round every limit in Trebell Code reads. | Its sentence, in the search of Settings |
| `usage.limitsAs.used` | What is used | Its second value |
| `usage.limit.minutes` | one: {count}-minute limit; other: {count}-minute limit | A limit's name, by the time it is for |
| `usage.limit.hours` | one: {count}-hour limit; other: {count}-hour limit | The same |
| `usage.limit.day` | Daily limit | The same |
| `usage.limit.days` | one: {count}-day limit; other: {count}-day limit | The same |
| `usage.limit.week` | Weekly limit | The same |
| `usage.limit.month` | Monthly limit | The same |
| `usage.limit.money` | Spending limit | A limit in money |
| `usage.limit.short` | Short limit | The shorter of two whose times are not known |
| `usage.limit.long` | Long limit | The longer of them |
| `usage.limit.of` | Limit of {harness} | A limit of which nothing is known but whose it is |
| `usage.limit.for` | {limit} for {what} | A limit that counts for one model or group of models, `{limit}` being one of the names above |
| `usage.share.left` | {percent} left | A limit's share, with What is left |
| `usage.share.used` | {percent} used | The same, with What is used |
| `usage.share.none` | Nothing left | The same, both ways, at the end |
| `usage.share.low` | Almost used up | Beside it, at 10% or less left |
| `usage.amount.left` | {left} of {limit} left | The amounts of a limit in money, and of the budget |
| `usage.amount.used` | {used} of {limit} used | The same, with What is used |
| `usage.resets.on` | Resets on {date} | When a limit resets, more than 24 hours from now |
| `usage.resets.past` | Reset at {time}, not read since | A limit whose reset has passed since the last reading |
| `usage.pace.lasts` | Lasts at this pace | Behind a bar |
| `usage.pace.runsOut` | Used up around {time} at this pace | The same, `{time}` a time, a day or a date |
| `usage.pace.even.left` | Even use would leave {percent} now. | A bar's tooltip |
| `usage.pace.even.used` | Even use would have used {percent} by now. | The same, with What is used |
| `usage.stopped.until` | Nothing is left until {time}. | A card with a limit for everything at its end |
| `usage.stopped` | Nothing is left. | The same, with no reset time |
| `usage.then.extra` | Extra use goes on after it. | Under such a limit, while the account's extra use is on |
| `usage.then.credits` | Credits go on after it. | The same, while there are credits |
| `usage.from` | From {harness}, read at {time} | A card's foot |
| `usage.from.answer` | From {harness}, with an answer at {time} | The same, for numbers that come with an answer |
| `usage.from.gateway` | From your gateway, read at {time} | The same, for a gateway's limits |
| `usage.from.old` | This is from {time}. | Numbers from before a read that failed; from M4 whatever the right panel had read before one (PANEL-FAIL-01) |
| `usage.page` | Open {maker}'s page | A card's foot; and under the cards, for a harness that does not say what is left |
| `usage.state.afterTurn` | {harness} tells what is left with each answer. It shows here after its next turn. | A card, for `state` `after-turn` |
| `usage.state.resetSince` | Its limits started anew since its last answer. They show again after its next turn. | The same, `reset-since` |
| `usage.state.nothing` | Nothing is counted for this account yet. | The same, `nothing` |
| `usage.state.noLimits` | This account has no limits to show. | The same, `no-limits` |
| `usage.state.tooOld` | {harness} says what is left from version {needed} on. This one is {version}. | The same, `too-old`, with Update |
| `usage.without.silent` | one: {names} does not say what is left.; other: These do not say what is left: {names}. | Under the cards, for `why` `silent` |
| `usage.without.key` | one: {names} runs on an API key, which has no plan. What it costs stands below.; other: These run on API keys, which have no plan: {names}. What they cost stands below. | The same, `key` |
| `usage.without.service` | one: {names} runs on a cloud service, which has no plan. What it costs stands below.; other: These run on cloud services, which have no plan: {names}. What they cost stands below. | The same, `service` |
| `usage.without.endpoint` | one: {names} sends its requests to an address of your own. If that gateway tells how much is left, add it in Settings.; other: These send their requests to addresses of your own: {names}. If a gateway there tells how much is left, add it in Settings. | The same, `endpoint`, with `models.gateway` |
| `usage.without.ownProvider` | one: {names} runs on a model provider of its own, which has no plan here.; other: These run on model providers of their own, which have no plan here: {names}. | The same, `own-provider` |
| `usage.without.signedOut` | {harness} is signed out. | The same, `signed-out`, one line for each, with Sign in |
| `usage.without.all` | Sign in to a harness that has a plan, and what is left of it stands here. | After them, while Trebell Native alone is named |

### Codex's account (USAGE-CODEX-01, USAGE-RESET-01)

| Id | Text | Where it shows |
|---|---|---|
| `usage.credits` | Credits: {amount} | A Codex card; `{amount}` is a number of credits |
| `usage.credits.unlimited` | Credits without a limit | The same |
| `usage.credits.some` | Credits are left | The same, for credits without a number |
| `usage.credits.none` | No credits | The same |
| `usage.stop.limit` | A limit is used up. | The same, for `stop` `limit`, followed by `usage.stopped.until` |
| `usage.stop.credits` | The credits of your workspace are used up. | The same, `credits` |
| `usage.stop.workspace` | The limit of your workspace is reached. | The same, `workspace` |
| `usage.stop.other` | OpenAI takes no ordinary use of this plan at the moment. | The same, `other` |
| `usage.codex.more` | More from Codex | The fold at the card's end |
| `usage.codex.reading` | Reading Codex's figures | In it, from 200 ms on |
| `usage.codex.failed` | Could not read Codex's figures. | In it, followed by the reason and Retry |
| `usage.codex.lifetime` | Tokens in all | A figure's name |
| `usage.codex.peak` | Most on one day | The same |
| `usage.codex.streak` | Days in a row | The same |
| `usage.codex.longest` | Longest turn | The same |
| `usage.codex.thread` | This thread | The same, for the Codex thread behind Usage |
| `usage.codex.thread.credits` | one: {count} credit; other: {count} credits | Under it, beside its cost |
| `usage.codex.messages` | Messages from your workspace | The heading over them |
| `usage.codex.messagesFailed` | Could not read the messages of your workspace. | In their place, followed by the reason |
| `usage.reset.count` | one: {count} earned reset; other: {count} earned resets | A Codex card |
| `usage.reset.about` | It starts a used limit anew before its time. | Under it |
| `usage.reset.use` | Use one | Its button |
| `usage.reset.use.doing` | Using it | The same while it runs |
| `usage.reset.question` | Use an earned reset of Codex now? | The question |
| `usage.reset.question.about` | It starts a limit anew at once, and cannot be given back. | Under it |
| `usage.reset.confirm` | Use the reset | Its main button |
| `usage.reset.done` | The limit started anew. | What came of it |
| `usage.reset.nothing` | There is no limit it could start anew now. | The same |
| `usage.reset.gone` | There is no earned reset any more. | The same |
| `usage.reset.already` | This reset was used already. | The same |
| `usage.reset.failed` | Could not use the reset. | The same, followed by Codex's reason |
| `usage.reset.used` | The reset was used. | The same, after Codex had stopped |
| `usage.reset.notUsed` | The reset was not used. | The same, followed by the reason |
| `usage.reset.unknown` | It is not known whether the reset was used. The next reading of the limits tells. | The same |

### A budget (USAGE-BUDGET-01)

These wait for the owner's yes with their item.

| Id | Text | Where it shows |
|---|---|---|
| `usage.budget` | Budget for a month | The setting's name, and its field's |
| `usage.budget.about` | Counts what is billed by use. It tells you at 80% and at the full amount, and stops nothing. | Its sentence |
| `usage.budget.set` | Set a budget | Its button, while there is none |
| `usage.budget.of` | Budget for {month} | The row, `{month}` being the month's name |
| `usage.budget.noPrice` | one: {count} turn without a price is not in it.; other: {count} turns without a price are not in it. | Under it |
| `usage.budget.wrong` | A budget is an amount above 0. | Under the field |

### What you used (USAGE-USED-01, USAGE-SAVED-01)

| Id | Text | Where it shows |
|---|---|---|
| `usage.used` | What you used | The second part's heading |
| `usage.used.reading` | Reading what you used | The part until its first answer, from 200 ms on |
| `usage.used.failed` | Could not read what you used. | The same when the read fails, followed by the reason and Retry |
| `usage.used.nothing` | No turns in this time. | The chart, Models and The latest turns |
| `usage.used.never` | What your agents use stands here after their first turn. | The part before the first turn ever |
| `usage.time` | Time | The name of the picker of the time |
| `usage.time.hours` | one: Last {count} hour; other: Last {count} hours | A value of it |
| `usage.time.days` | one: {count} day; other: {count} days | The same, 7, 30 and 90; a value of Keep usage records |
| `usage.time.years` | one: {count} year; other: {count} years | The same, 1 |
| `usage.time.all` | All | The same |
| `usage.place` | Where | The name of the picker of the place, and a column of the latest turns |
| `usage.place.all` | Everywhere | Its first value |
| `usage.unit` | Go by | The name of the choice between Cost and Tokens |
| `usage.turns` | Turns | A figure |
| `usage.figure.plans` | Your plans cover {amount} of it. | Under Cost |
| `usage.figure.plansAbout` | Your plans cover about {amount} of it. | The same, when any of it was worked out from prices |
| `usage.figure.noPrice` | one: {count} turn has no price: {names}; other: {count} turns have no price: {names} | Under Cost, with `models.price.set` |
| `usage.figure.more` | one: {names} and {count} more; other: {names} and {count} more | In the place of `{names}`, when more than three are meant |
| `usage.figure.oneNumber` | one: {count} turn came with one number, so it is in no other figure: {names}; other: {count} turns came with one number, so they are in no other figure: {names} | Under Tokens |
| `usage.figure.kept` | {tokens} of it kept for later requests | Under New input |
| `usage.figure.thinking` | {tokens} of it thinking | Under Output |
| `usage.figure.thinkingBut` | {tokens} of it thinking, not counting {names} | The same, when some do not say it |
| `usage.figure.thinkingUnsaid` | one: {names} does not say how much of it was thinking.; other: These do not say how much of it was thinking: {names}. | The same, when none says it |
| `usage.figure.outside` | one: {count} chat outside Trebell Code counts too.; other: {count} chats outside Trebell Code count too. | Under Turns |
| `usage.saved` | It saved about {amount}. | Under Stored input |
| `usage.saved.but` | It saved about {amount}, not counting {names}. | The same, when some have no price |
| `usage.saved.nothing` | It has saved nothing yet. | The same |
| `usage.saved.unknown` | What it saved cannot be known without a price: {names} | The same, when none has one |

### The chart, the models and the turns (USAGE-CHART-01, USAGE-MODELS-01, USAGE-TURNS-01)

| Id | Text | Where it shows |
|---|---|---|
| `usage.chart.hour` | By the hour | The chart's heading |
| `usage.chart.day` | By the day | The same |
| `usage.chart.week` | By the week | The same, where a day would be too narrow |
| `usage.chart.month` | By the month | The same, where a week would be |
| `usage.chart.hidden` | Hidden here: {names}. The figures above count them too. | Under the names over the chart |
| `usage.chart.allHidden` | Every harness is hidden here. | In the chart's place |
| `usage.chart.added` | Added harnesses | One part of a bar, and its name over the chart |
| `usage.chart.noPrice` | one: {count} turn without a price is not in the bars.; other: {count} turns without a price are not in the bars. | Under the chart, by cost |
| `usage.chart.numbers` | The numbers | The fold with the table |
| `usage.chart.when` | When | The first column of that table, and of the latest turns |
| `usage.showAll` | one: Show all {count}; other: Show all {count} | Under the first ten models; under the first ten folders in Welcome |
| `usage.models.turns` | one: {count} turn; other: {count} turns | A model's row |
| `usage.models.noName` | Model not named | A model's name, for turns that name none |
| `usage.latest` | The latest turns | The third part's heading |
| `usage.latest.reading` | Reading the latest turns | The part until its first answer, from 200 ms on |
| `usage.latest.failed` | Could not read the latest turns. | The same when the read fails, followed by the reason and Retry |
| `usage.latest.newest` | The newest {shown} of {all}. | Under the rows, when there are more |
| `usage.latest.thread` | Thread | A column |
| `usage.latest.compaction` | Compacting a thread | A row that is no turn |
| `usage.latest.text` | A short text | The same |
| `usage.latest.gone` | A thread that is gone | A row whose thread was deleted |
| `usage.latest.open` | Open the thread | An opened row; from M4 a refusal that names a thread (GIT-RUN-01) |

### Records, and chats outside Trebell Code (USAGE-HISTORY-01, USAGE-OUTSIDE-01)

| Id | Text | Where it shows |
|---|---|---|
| `usage.records` | Records | The last part's heading |
| `usage.records.since` | Trebell Code has records since {date}. | In it |
| `usage.records.none` | There are no records yet. | The same, before the first |
| `usage.records.always` | They are kept for good. | After it |
| `usage.records.days` | one: They are kept for {count} day.; other: They are kept for {count} days. | The same |
| `usage.records.years` | one: They are kept for {count} year.; other: They are kept for {count} years. | The same |
| `usage.records.change` | Change it in Storage | Its button |
| `usage.records.clear` | Clear records | Its button, and the question's main one |
| `usage.records.clear.doing` | Clearing | The same while it runs |
| `usage.records.clear.question` | one: Clear {count} usage record?; other: Clear all {count} usage records? | The question |
| `usage.records.clear.about` | They go for every time and every place, and cannot be brought back. What your accounts say of their limits stays. | Under it |
| `usage.records.clear.failed` | Could not clear the records. | In the part, followed by the reason |
| `usage.keep` | Keep usage records | The setting's name, in Storage |
| `usage.keep.about` | What each turn used and cost, for the Usage window. | Its sentence |
| `usage.keep.always` | Always | Its first value |
| `usage.keep.question` | one: Delete {count} record older than that?; other: Delete {count} records older than that? | The question of a shorter time, with `action.delete` |
| `usage.keep.question.about` | They cannot be brought back. | Under it |
| `usage.outside` | Also count chats outside Trebell Code | The setting's name |
| `usage.outside.about` | What you ran in a terminal, in an editor, or before you had Trebell Code. | Its sentence |
| `usage.outside.counted` | one: {count} chat, since {date}; other: {count} chats, since {date} | Beside a harness's switch |
| `usage.outside.none` | It has no chats here. | The same |
| `usage.outside.unread` | one: {count} chat could not be read.; other: {count} chats could not be read. | The same |
| `usage.outside.failed` | Could not count the chats of {harness}. | The same, followed by the reason and Retry |
| `usage.outside.job` | Counting chats outside Trebell Code | The job's name, while it runs and in a notice |

## Welcome (11-welcome)

What its words stand for, and which others it uses, is said over Usage.

### Welcome (WELCOME-PAGE-01, WELCOME-HARNESS-01, WELCOME-ACCESS-01, WELCOME-AGAIN-01)

| Id | Text | Where it shows |
|---|---|---|
| `welcome.header` | Welcome | The header while the page shows |
| `welcome.title` | Welcome to Trebell Code | The page's heading |
| `welcome.about` | Everything here can be changed later in Settings. | Under it |
| `welcome.start` | Start | The page's button on a first run |
| `welcome.start.doing` | Starting | The same while it saves |
| `welcome.done` | Done | The same, opened again |
| `welcome.failed` | Could not finish. | Beside it, followed by the reason |
| `welcome.says.settingUp` | Still being set up: {names}. That goes on by itself. | Beside it |
| `welcome.says.comingIn` | Your projects still come in. That goes on by itself. | The same |
| `welcome.says.noneReady` | No harness is ready yet. The start screen says what is missing. | The same |
| `welcome.who` | Who does the work | The first part's heading |
| `welcome.who.about` | One of these is enough. More can be added at any time. | Under it |
| `welcome.who.provider` | Provider | The name of the picker in Trebell Native's row |
| `welcome.who.tick` | Set up {harness} | A tick's name |
| `welcome.who.setUp` | one: Set up {count}; other: Set up {count} | The button for the ticked ones |
| `welcome.who.setUp.doing` | Setting up | The same while it runs |
| `welcome.who.plan.install` | Installs {names}. | Beside it: what it will do |
| `welcome.who.plan.signIn` | one: Opens {count} sign-in.; other: Opens {count} sign-ins, one after the other. | The same |
| `welcome.who.plan.both` | one: Installs {names} and opens {count} sign-in.; other: Installs {names} and opens {count} sign-ins, one after the other. | The same |
| `welcome.who.after` | Its sign-in comes after {harness}'s. | A row that waits for its turn |
| `welcome.access` | How much agents may do | The third part's heading |
| `welcome.again` | Open Welcome again | The setting's name and button, in General |
| `welcome.again.about` | To set up another harness or bring in more projects. | Its sentence |

### Where you work (WELCOME-ASK-01, WELCOME-PROJECTS-01)

| Id | Text | Where it shows |
|---|---|---|
| `welcome.where` | Where you work | The second part's heading |
| `welcome.ask` | May Trebell Code look through the chats of {harness} to find your projects? | A question in it |
| `welcome.ask.elsewhere` | May Trebell Code read the chats of {harness}? | The same question in another place that needs the chats |
| `welcome.ask.about` | It reads them on this computer, sends them nowhere and changes nothing in them. | Under the questions |
| `welcome.ask.yes` | Yes | An answer |
| `welcome.ask.no` | No | The same |
| `welcome.ask.isYes` | Trebell Code may read the chats of {harness}. | An answered question |
| `welcome.ask.isNo` | Trebell Code reads no chats of {harness}. | The same |
| `welcome.ask.change` | Change | Beside it |
| `welcome.ask.notAllowed` | Trebell Code may not read the chats of {harness}. | A place that needs them, after a no |
| `welcome.ask.allow` | Allow it | Beside it |
| `welcome.mayRead` | Trebell Code may read the chats of | The setting's name, in Projects |
| `welcome.mayRead.about` | To find your projects, to bring chats in and to count their use. | Its sentence |
| `welcome.mayRead.notAsked` | Not asked yet | A switch without an answer |
| `welcome.projects.tick` | Bring in {project} | A tick's name |
| `welcome.projects.none` | No folder was found in those chats. | The list, empty |
| `welcome.projects.failed` | Could not look for projects. | In its place, followed by the reason and Retry |
| `welcome.projects.bringIn` | one: Bring in {count} project; other: Bring in {count} projects | The button |
| `welcome.projects.with` | With their chats of the last {days} days, at most {most} for each. | Beside it |
| `welcome.projects.count` | one: {count} project; other: {count} projects | The `{projects}` of what came in |
| `welcome.projects.done` | Brought in {projects} with {chats}. | What came of it |
| `welcome.projects.notIn` | Could not be brought in: {names} | The same, after the reason they share |
| `welcome.projects.openFailed` | Could not open this folder. | Under Open a folder and the path field, followed by the reason |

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

### Starting and closing (DESKTOP-START-01)

| Id | Text | Where it shows |
|---|---|---|
| `desktop.start.shell` | Reading your shell's settings | The same, on macOS and Linux (M4) |
| `desktop.start.last` | Waiting until the last Trebell Code has closed | The same, while one from before still closes (M4) |
| `desktop.start.copy` | Keeping a copy of your threads first | The same, beside its share (RECOVERY-START-01) (M4) |
| `desktop.start.data` | Bringing your threads up to date | The same, beside its share (M4) |
| `desktop.start.long` | This takes longer than usual. | Under the line, from 10 s on (M4) |
| `desktop.start.log` | Open the log | A button there, and at a start that failed (M4) |
| `desktop.quit.title` | Quit Trebell Code? | The question before quitting (M4) |
| `desktop.quit.turns` | one: {count} agent works:; other: {count} agents work: | A heading in it, over the threads (M4) |
| `desktop.quit.programs` | one: {count} program runs:; other: {count} programs run: | The same, over what runs in the background and in terminals (M4) |
| `desktop.quit.jobs` | one: {count} action is not done:; other: {count} actions are not done: | The same, over slow actions (M4) |
| `desktop.quit.pages` | one: {count} page holds words that are not sent:; other: {count} pages hold words that are not sent: | The same, over pages of Browser. These four headings stand in the question before an update as well, but for the first, which is `update.question.threads` there (M4) |
| `desktop.quit.held` | {size} of what your agents wrote could not be kept, since the disk {disk} is full. It is lost when Trebell Code closes. | A line in both questions, while a full disk holds words back (RECOVERY-ROOM-01) (M4) |
| `desktop.quit.inTerminal` | {program}, in {terminal} | An entry of it (M4) |
| `desktop.quit.goesOn` | Your threads go on when Trebell Code runs again. | Under the list, with `general.continue` on (M4) |
| `desktop.quit.stops` | Your threads stay stopped until you go on with them. | The same, with it off (M4) |
| `desktop.quit.windowOnly` | Close the window only | Its second button (M4) |
| `desktop.quit.quit` | Quit | Its last button (M4) |
| `desktop.quit.hold` | Hold {keys} to quit | Over the window on macOS, after one press (M4) |

### The window, its zoom and its windows (DESKTOP-WINDOW-01, DESKTOP-ZOOM-01, DESKTOP-WINDOWS-01)

| Id | Text | Where it shows |
|---|---|---|
| `desktop.zoom.largest` | {percent}, the largest | At the window's foot; the share alone is a number and has no string (M4) |
| `desktop.zoom.smallest` | {percent}, the smallest | The same (M4) |
| `desktop.window.back.about` | Shows the thread in the main window again. | Its tooltip (M4) |
| `desktop.window.many` | Eight windows are open already. Close one first. | Under the thread's menu (M4) |
| `desktop.window.failed` | Could not open a window for {thread}. | The same, before the reason (M4) |

### The right mouse button (DESKTOP-MENU-01)

| Id | Text | Where it shows |
|---|---|---|
| `context.noWord` | No word like it | In the place of the words for a wrong one (M4) |
| `context.learn` | Add “{word}” to your dictionary | An entry (M4) |
| `context.cut` | Cut | The same (M4) |
| `context.pastePlain` | Paste as plain text | The same (M4) |
| `context.link.words` | Copy its words | The same (M4) |
| `desktop.menu.file` | File | A menu of the bar on macOS (M4) |
| `desktop.menu.edit` | Edit | The same (M4) |
| `desktop.menu.view` | View | The same (M4) |
| `desktop.menu.window` | Window | The same (M4) |
| `desktop.menu.help` | Help | The same (M4) |
| `desktop.menu.about` | About Trebell Code | Its first menu, which opens About (M4) |
| `desktop.menu.quit` | Quit Trebell Code | The same, and the small icon's menu (M4) |

### The small icon (DESKTOP-KEEP-01)

| Id | Text | Where it shows |
|---|---|---|
| `desktop.icon.thread` | {thread} waits for you | An entry of the small icon's menu (M4) |
| `desktop.icon.working` | one: {count} agent works; other: {count} agents work | A line of the small icon's tooltip, under `app.name`; an entry of its menu, with their threads under it (M4) |
| `desktop.icon.waiting` | one: {count} thread waits for you; other: {count} threads wait for you | The next line of the tooltip (M4) |
| `desktop.icon.show` | Show Trebell Code | The same (M4) |

### Alerts and notices (DESKTOP-NOTIFY-01)

| Id | Text | Where it shows |
|---|---|---|
| `desktop.notify.helper.approval` | {helper}, a helper of {thread}, is waiting for your approval. | The body of an alert for a helper's approval (M4) |
| `desktop.notify.helper.question` | {helper}, a helper of {thread}, is waiting for your answer. | The same, for its question (M4) |
| `desktop.notify.helper.form` | {helper}, a helper of {thread}, is waiting for you to fill in a form. | The same, for its form (M4) |
| `desktop.notify.secret.title` | Private answer needed | An alert's title (REQUEST-SECRET-01) (M4) |
| `desktop.notify.secret.body` | {thread} is waiting for a password or a key. | Its body (M4) |
| `desktop.notify.denied.title` | A step was refused | An alert's title (M4) |
| `desktop.notify.denied.body` | {thread} needs your decision. | Its body (M4) |
| `desktop.notify.limit.title` | Usage limit reached | An alert's title (CONV-LIMIT-01) (M4) |
| `desktop.notify.limit.body` | {thread} stopped. {limit} is used up until {time}. | Its body, `{limit}` as the limit's line names it (M4) |
| `desktop.notify.limit.bodyGoesOn` | {thread} stopped. {limit} is used up until {time}. It goes on by itself then. | The same, where it goes on (M4) |
| `desktop.notify.limit.bodyNoTime` | {thread} stopped, as {harness} reached its usage limit. | The same, without a known time (M4) |
| `desktop.notify.notGoneOn.title` | It did not go on | An alert's title, after a limit or a restart (M4) |
| `desktop.notify.notGoneOn.body` | {thread} could not go on by itself. | Its body (M4) |
| `desktop.notify.goalMet.title` | Goal met | An alert's title (GOAL-RUN-01) (M4) |
| `desktop.notify.goalMet.body` | {thread} has met its goal. | Its body (M4) |
| `desktop.notify.goalStopped.title` | Goal paused | An alert's title (M4) |
| `desktop.notify.goalStopped.body` | {thread} does not go on with its goal. | Its body (M4) |
| `desktop.notify.comparison.title` | Comparison done | An alert's title (AGENTS-MODELS-01) (M4) |
| `desktop.notify.comparison.body` | one: {count} model has answered “{thread}”.; other: {count} models have answered “{thread}”. | Its body (M4) |
| `desktop.notify.task.done` | The run is done. | The body of an alert whose title is a task's name (SCHEDULE-RUN-01) (M4) |
| `desktop.notify.task.failed` | The run failed. | The same (M4) |
| `desktop.notify.task.waits` | The run is waiting for you. | The same (M4) |
| `desktop.notify.task.stopped` | The task stopped by itself. | The same, for a task that no longer runs (SCHEDULE-TASK-01) (M4) |
| `desktop.notify.job.done` | Done: {job}. | The title of an alert for a slow action, `{job}` as in `notice.jobFailed` (M4) |
| `desktop.notify.many.title` | one: {count} thread has news.; other: {count} threads have news. | One alert for several, after a drop (M4) |
| `desktop.notify.many.body` | Trebell Code was not connected for a while. | Its body (M4) |
| `toast.thread.open` | Open {thread} | The button of a notice inside the window, for a screen reader; it reads `action.open` (M4) |
| `toast.thread.close` | Close this notice | Its cross (M4) |

### Updates (DESKTOP-UPDATE-01)

| Id | Text | Where it shows |
|---|---|---|
| `update.stalled.loading` | Nothing has come for a minute, so the loading was ended. | The row Updates (M4) |
| `update.stalled.checking` | Nothing has come for a minute, so the look for a new version was ended. | The same (M4) |
| `update.metered` | This connection is paid for by volume, so it is not loaded by itself. | The same, after `settings.about.update.out` (M4) |
| `update.readyByItself` | Version {version} is ready. It goes in when you quit Trebell Code. | The same (M4) |
| `update.notTaken` | Version {version} did not go in. You still have {current}. | The same, and the notice after such a start (M4) |
| `update.noSpace` | There is not enough room for version {version}. It needs {needs}, and {free} are free. | The row Updates (M4) |
| `update.notOurs` | This update does not come from the maker of Trebell Code, so it was not put in. | The same (waits for the owner with P-738) (M4) |
| `update.early` | Version {version} is out, an early one. | The same (M4) |
| `update.haveEarly` | You have an early version. The next finished one takes its place. | The same, back on finished versions (M4) |
| `update.back` | Go back to {version} | Its button (M4) |
| `update.noBack` | {version} cannot read what this version has written. The next finished version takes its place. | In its place (M4) |
| `update.question.threads` | one: {count} thread is at work and would be cut off:; other: {count} threads are at work and would be cut off: | The question before an update goes in, over the threads (M4) |

### Pictures of windows and of the screen (DESKTOP-PICTURES-01)

| Id | Text | Where it shows |
|---|---|---|
| `pictures.reading` | Looking for windows | The list, from 200 ms on (M4) |
| `pictures.none` | No window is open that can be taken. | The empty list (M4) |
| `pictures.chip.window` | {program}, {title} | The chip's name (M4) |
| `pictures.chip.screen` | Screen, {width} × {height} | The same, for the screen (M4) |
| `pictures.chip.text` | With its text | After it, where the window's text goes along (M4) |
| `pictures.added` | Picture of {program} added to the message | Read out (M4) |
| `pictures.notAllowed` | {program} allows no picture of its window. | The note line (M4) |
| `pictures.gone` | The picture is no longer on this computer. | The same (M4) |
| `pictures.failed` | Could not take the picture. | The same, before the reason (M4) |
| `pictures.windowsOnly` | This works in the desktop app on Windows. | Why both entries are off elsewhere (M4) |

### Links and files (DESKTOP-LINKS-01, DESKTOP-FILES-01)

| Id | Text | Where it shows |
|---|---|---|
| `link.draft` | This came with a link. Read it before you send it. | Over the message box (M4) |
| `link.draft.taken` | one: This came with a link. {count} sign that does not show was taken out of it. Read it before you send it.; other: This came with a link. {count} signs that do not show were taken out of it. Read it before you send it. | The same (M4) |
| `link.draft.cut` | The link was longer than 8,000 characters and was cut. | After it (M4) |
| `link.draft.asked` | The link asked for {access}. That is for you to pick. | The same (M4) |
| `link.draft.noProject` | This link is for {address}, which is no project here. | The same, with `project.clone` as its button (M4) |
| `link.draft.notHad` | The link asked for {name}, which cannot be had here. | The same, for a harness or a model (M4) |
| `link.noThread` | The thread of this link is not on this computer. | The small notice's place (M4) |
| `link.copied` | The link is copied. It holds your words, the project, the harness, the model and Thinking. | The note line after `/link` (M4) |
| `link.left` | one: {count} file did not fit into a link.; other: {count} files did not fit into a link. | After it (M4) |
| `link.tooLong` | This is too long for a link. A link holds 4,000 characters. | The same (M4) |
| `link.nothing` | Type a message first. | The same, with an empty box (M4) |
| `files.opened.gone` | There is no {name} in {folder}. | The small notice's place, for a path that is not there (M4) |

### The command and programs from outside (DESKTOP-COMMAND-01, DESKTOP-OUTSIDE-01)

What the command prints in a terminal is the command's own and stands in its item; it follows the voice rules.

| Id | Text | Where it shows |
|---|---|---|
| `conv.by.command` | From a terminal | Over a message the command sent (CONV-MSG-01) (M4) |
| `settings.connections.outside` | Programs that may use Trebell Code | The setting's name (M4) |
| `settings.connections.outside.about` | An agent in a terminal of its own can start threads here, write to them and wait for the answer, as far as you let it. | Its sentence (M4) |
| `outside.none` | No program from outside may use Trebell Code. | The empty list (M4) |
| `outside.add` | Add a program | Its button (M4) |
| `outside.projects` | It may work in | A field of the form (M4) |
| `outside.projects.picked` | The projects picked | Its second value; the first is `connections.field.counts.all` (M4) |
| `outside.access` | Threads it starts are at most | A field (M4) |
| `outside.reads` | It may read | The same (M4) |
| `outside.writes` | It may write to | The same (M4) |
| `outside.own` | The threads it started | A value of both (M4) |
| `outside.all` | All threads of those projects | The same (M4) |
| `outside.atOnce` | At work at once | A field (M4) |
| `outside.command` | Give this to the program | Over the line to copy (M4) |
| `outside.used` | Used at {time} | The row (M4) |
| `outside.works` | one: {count} thread at work; other: {count} threads at work | The same (M4) |
| `outside.takenBack` | {name} may no longer use Trebell Code | The toast, with Undo (M4) |
| `outside.limits` | It keeps a program to what you give it here. A program that runs under your name on this computer can read your files all the same. | Under the list (M4) |
| `conv.by.program` | From {name}, a program outside | Over a message such a program wrote, and in the thread's tooltip (M4) |

## Keys (13-keyboard-and-focus)

| Id | Text | Where it shows |
|---|---|---|
| `keys.ctrl` | Ctrl | A key's name where a shortcut shows (KEYS-TABLE-01) |
| `keys.shift` | Shift | The same |
| `keys.alt` | Alt | The same |
| `keys.mod.mac` | ⌘ | Mod on macOS |
| `keys.enter` | Enter | The same |
| `keys.tooltip` | {name}, {keys} | A tooltip that gives a command's key (COMPONENT-TIP-01) |

### Back, and the last threads (KEYS-BACK-01, KEYS-SWITCH-01)

| Id | Text | Where it shows |
|---|---|---|
| `keys.back` | Back | The button's name (M4) |
| `keys.forward` | Forward | The same (M4) |
| `keys.backTo` | Back to {place} | Its tooltip; `{place}` is a thread's title in “ ”, a page's name, or a step in the panel (`keys.step`) (M4) |
| `keys.forwardTo` | Forward to {place} | The same (M4) |
| `keys.step` | {tab}, {name} | A step in the panel: Files, parser.js (M4) |
| `keys.steps` | Earlier steps | The list a held button opens (M4) |
| `keys.steps.ahead` | Steps ahead | The same, at Forward (M4) |
| `keys.recent` | The threads you were in last | The card's name (M4) |
| `keys.recent.none` | This window has shown no other thread yet. | The card with nothing in it (M4) |
| `keys.digit` | {title}, opens with {keys} | A row that shows its digit, for a screen reader (M4) |

## Harnesses (17-harnesses)

`{harness}` is a harness's name (`harness.*`, or the name of one the person added), `{provider}` a provider's (`provider.*`, or OpenCode's own words for one of its), `{profile}`, `{path}`, `{command}`, `{option}` and `{names}` what the person or the program named, drawn as data; `{names}` stands for several with commas between them. `{maker}` is who makes a harness, a plugin or an agent, as the server names it. `{size}`, `{date}` and `{time}` read by PRIN-VOICE-02.

What the server sends shows as it comes and is not here: the step of a job, what a program printed, a provider's reason, the words of Codex about its plugins, apps, features and hooks.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `harness.*`, `provider.*`, `notice.harnessNotReady`, `notice.more`; `start.harness.named` ("Codex, Work") wherever a profile is named after its harness: a tooltip, a notice, a question; `action.add`, `action.save`, `action.remove`, `action.install`, `action.update`, `action.signIn`, `action.signOut`, `action.test`, `action.refresh`, `action.copy`, `action.copied`, `action.open`, `action.show`, `action.hide` with their running forms; `settings.section.harnesses` and its line; `settings.more`, `settings.saveFailed`, `settings.takes.message`, `settings.value.on`, `settings.value.off`, `settings.value.none`, `settings.from.*`, `settings.key.*`, `settings.address.covered`, `settings.job.*`, `settings.readAt`, `settings.readFailed`; `notice.jobFailed`, whose `{job}` is one of the names under "Names of slow actions" here; `settings.field.name`, `settings.list.row`, `settings.by`, `settings.added`, `settings.showMore`, `settings.signIn.failed`, `settings.chats.count`.

### The list (HARNESS-LIST-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.reading` | Reading the harnesses | The section before its first answer, from 200 ms on |
| `harnesses.readFailed` | Could not read the harnesses. | In the list's place, with nothing read before, followed by the reason and Retry |
| `harnesses.checkFailed` | Could not check the harnesses again. This is from {time}. | The section's head over the rows read before, followed by the reason and Retry |
| `harnesses.newer` | one: {count} harness has a newer version; other: {count} harnesses have a newer version | The line beside Update all |
| `harnesses.versionOut` | {version} is out | Behind a row's version, for a newer one Trebell Code does not put in place itself |
| `harnesses.profilesReady` | {ready} of {all} profiles ready | In place of the state, for a harness with several profiles |
| `harnesses.providerAndKey` | Provider and key | Trebell Native's main action, which goes to Models |
| `harnesses.native.calls` | Trebell Native is part of Trebell Code. It calls {provider}. | Trebell Native's opened row |
| `harnesses.command` | Command | The name of a command a person can copy, for a screen reader |

### The states (HARNESS-STATE-01)

Installing, Updating, Removing and Signing in are the running forms of the actions.

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.state.off` | Off | The state's word, in the row, in Welcome, on Usage, in About and in notices |
| `harnesses.state.checking` | Checking | The same |
| `harnesses.state.notInstalled` | Not installed | The same; also an app of Codex's that is only in its catalog |
| `harnesses.state.signedOut` | Signed out | The same |
| `harnesses.state.noKey` | No API key | The same |
| `harnesses.state.keyRefused` | Key refused | The same |
| `harnesses.state.wrongVersion` | This version does not work here | The same |
| `harnesses.state.starting` | Starting | The same |
| `harnesses.state.noModels` | No models | The same |
| `harnesses.state.notAnswering` | Not answering | The same |
| `harnesses.state.ready` | Ready | The same |
| `harnesses.about.off` | Switched off. It is not offered for new threads, and its threads stay. | The opened row, and after `notice.harnessNotReady` |
| `harnesses.about.notInstalled` | {harness} is not on this computer. | The same |
| `harnesses.about.signedOut` | No account is signed in to {harness}. | The same |
| `harnesses.about.noKey` | {harness} is set to run on an API key, and none is saved. | The same |
| `harnesses.about.keyRefused` | {provider} refused the saved key. | The same, followed by the provider's reason |
| `harnesses.about.starting` | {harness} is getting ready. This changes by itself. | The same |
| `harnesses.about.noModels` | {harness} answers, and lists no models. | The same |
| `harnesses.why.unfinished` | The install of {harness} did not finish. Install puts it there again. | The same, for `why` `unfinished` |
| `harnesses.why.companion` | Antigravity's own app is on this computer. Trebell Code needs its program too, which Install gets. | The same, `companion` |
| `harnesses.why.noProvider` | No model provider is connected to OpenCode yet. | The same, `no-provider` |
| `harnesses.why.timedOut` | one: {harness} did not answer in {count} second. A slow computer can need longer.; other: {harness} did not answer in {count} seconds. A slow computer can need longer. | The same, `timed-out` |
| `harnesses.why.ended` | {harness} stopped with an error when it was checked. | The same, `ended`, followed by what it printed |
| `harnesses.why.cannotStart` | {harness} could not be started. | The same, `cannot-start`, also why a sign-in failed |
| `harnesses.why.accountUnread` | Trebell Code could not find out which account Codex uses. | The same, `account-unread` |
| `harnesses.why.modelsUnread` | {harness} could not list its models. | The same, `models-unread` |
| `harnesses.why.serverPassword` | The OpenCode server at this address did not take the password. Set OPENCODE_SERVER_PASSWORD under Variables, as a secret. | The same, `server-password` |
| `harnesses.why.serverClosed` | The OpenCode server at this address wants a password, and Trebell Code gives one only to an OpenCode 1.x it starts itself. Leave the address empty, and it starts one. | The same, `server-closed` |
| `harnesses.why.serverAway` | Nothing answers at the address of this OpenCode server. | The same, `server-away` |
| `harnesses.why.noIpv6` | Antigravity needs IPv6, which this computer has switched off. | The same, `no-ipv6`, also why a sign-in failed |
| `harnesses.why.noFolder` | The folder of this profile belongs to a user this computer does not have. | The same, `no-folder`, also why a sign-in did not start |
| `harnesses.note.ownEndpoint` | Its requests go to an address of your own, which holds the sign-in. The first message tells whether it works. | A ready harness's opened row, for `note` `own-endpoint` |
| `harnesses.note.ownProvider` | Its own settings name the model provider, which needs no sign-in here. | The same, `own-provider` |
| `harnesses.note.signInUnchecked` | {harness} does not say whether it is signed in. The first message tells. | The same, `sign-in-unchecked` |
| `harnesses.addKey` | Add a key | The main action with no key saved |
| `harnesses.replaceKey` | Replace the key | The main action after a refused key |

### Only the ones you use (HARNESS-USE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.use` | Use {harness} | The switch in a harness's row and in Projects |
| `harnesses.use.about` | Offers it for new threads. While it is off, its threads stay and go on. | Its sentence, also for a profile's own switch |
| `harnesses.use.here` | Which ones new threads can start in. The threads of one that is off stay and go on. | Under Harnesses in Projects, over the switches |

### Installing (HARNESS-INSTALL-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.install.runs` | Install runs {command} | The opened row, and Install's tooltip |
| `harnesses.install.gets` | Install gets {harness} from {host} | The same, for a download |
| `harnesses.install.byHand` | Install {harness} from its maker's page, then press Refresh. | The opened row of one with a page alone |
| `harnesses.install.page` | Open {harness}'s page | Its main action |
| `harnesses.install.nodePage` | Open Node.js's page | Under the failure for want of npm |
| `harnesses.install.done` | Installed {version} | The end of an install |
| `harnesses.install.failed` | Could not install {harness}. | The row, followed by why |
| `harnesses.failed.noNpm` | {harness} is installed with npm, which comes with Node.js. Install Node.js, then press Install again. | Why an install or update failed: `no-npm` |
| `harnesses.failed.noRoom` | {harness} needs {needed} and {free} is free on the drive of {folder}. | The same, `no-room` |
| `harnesses.failed.badDownload` | The download is not the file {harness}'s maker lists. Nothing was installed. | The same, `bad-download` |
| `harnesses.failed.notForHere` | {harness} is not made for this computer. | The same, `not-for-here`, also in the list of agents |
| `harnesses.failed.offline` | The download could not be reached. | The same, `offline` |
| `harnesses.failed.didNotStart` | {harness} was put in place and did not start. | The same, `did-not-start`, followed by what it printed |
| `harnesses.failed.tooLong` | one: It did not finish in {count} minute, so Trebell Code stopped it.; other: It did not finish in {count} minutes, so Trebell Code stopped it. | The same, `too-long` |
| `harnesses.failed.toolFailed` | {tool} ended with an error. | The same, `tool-failed`, followed by what it printed |
| `harnesses.failed.inUse` | Another program still uses {harness}. Close it, then try again. | The same, `in-use` |
| `harnesses.program.at` | It runs from {path} | More of a row: where the program is |
| `harnesses.program.by` | Installed with {tool} | The same: who installed it |
| `harnesses.program.unknown` | Trebell Code cannot tell what installed it. | The same |
| `harnesses.program.copy` | Trebell Code's own copy, {version} | The same, for a download |
| `harnesses.program.google` | Google's own program, {version} | The same, for Antigravity |
| `harnesses.program.googleOld` | Google's program here is {version}, and Trebell Code needs {needed} or newer, so it runs a copy of its own. | The same |
| `harnesses.removeCopy` | Remove this copy | More of Antigravity's row, for a copy Trebell Code downloaded |
| `harnesses.removeCopy.size` | It takes {size} | Beside it |
| `harnesses.removeCopy.question` | Remove Trebell Code's copy of {harness}? This frees {size}. Its sign-in and its threads stay. | Its question |
| `harnesses.removeCopy.done` | Removed. {size} is free again. | The end of it |
| `harnesses.removeCopy.failed` | Could not remove the copy of {harness}. | The row, followed by why |

### Updating (HARNESS-UPDATE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.updateAll` | Update all | The section's head; Codex's marketplaces |
| `harnesses.updateAll.running` | Updating {number} of {all} | The same while it runs |
| `harnesses.update.out` | {harness} {version} is out | The opened row |
| `harnesses.update.runs` | Update runs {command} | Under it, and Update's tooltip |
| `harnesses.update.gets` | Update gets it from {host}, beside the copy in use | The same, for a download |
| `harnesses.update.byHand` | Update it with {command} | Under it, where the person has to run it, with Copy |
| `harnesses.update.unknown` | Update it the way you installed it. It is at {path}. | The same, where Trebell Code cannot tell what installed it |
| `harnesses.update.held` | {version} is out. npm on this computer takes it from {date}. | The same, for a version npm still holds back |
| `harnesses.update.toolBehind` | {tool} has no newer version yet. | The same, for a tool that lags behind the maker, and why its update failed: `tool-behind` |
| `harnesses.update.serverOld` | The OpenCode server at {address} still runs {version}. Restart it to use the new one. | A profile at a server on this computer |
| `harnesses.update.done` | Updated to {version} | The end of an update |
| `harnesses.update.same` | The update ran, and {harness} is still {version}. It runs from {path}. | The end of one that changed nothing |
| `harnesses.update.failed` | Could not update {harness}. | The row, followed by why |

### Updating by themselves (HARNESS-AUTO-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.keepUpdated` | Keep harnesses up to date | The setting's name |
| `harnesses.keepUpdated.about` | Installs a new version once it has been out for 3 days and no agent is at work. | Its sentence |
| `harnesses.keepUpdated.off` | Switch on “Look for new versions of harnesses” in General first. | Why it is off, a press on it goes there |
| `harnesses.auto.date` | Updates by itself from {date} | A row with a newer version |
| `harnesses.auto.work` | Updates by itself once no agent is at work | The same |
| `harnesses.auto.press` | {tool} may ask for permission, so this one waits for you to press Update. | The same, for WinGet and Homebrew casks |
| `harnesses.auto.done` | Updated to {version} by itself on {date} | The row afterwards |
| `harnesses.auto.failed` | Could not update by itself. | The row, followed by why |

### Versions (HARNESS-VERSION-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.version.old` | {harness} {version} is older than Trebell Code can use. | The opened row, for `why` `too-old` |
| `harnesses.version.new` | {harness} {version} is newer than Trebell Code can use. | The same, `too-new` |
| `harnesses.version.fault` | {harness} {version} has a fault that stops it here. | The same, `fault` |
| `harnesses.version.install` | Install {version} | Its main action |
| `harnesses.version.byHand` | Install {version} yourself with {command} | Under it, where the person has to run it, with Copy |
| `harnesses.version.byHandUnknown` | Install {version} the way you installed {harness}. | The same, with no command known |

### Signing in and out (HARNESS-SIGNIN-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.account` | Account | The name of the account's line |
| `harnesses.account.signedIn` | Signed in | An account that names no plan |
| `harnesses.account.endpoint` | An address of your own | In place of a plan, for Claude Code behind a gateway |
| `harnesses.account.providers` | one: {count} provider; other: {count} providers | In place of a plan, for OpenCode |
| `harnesses.account.organization` | {plan} at {organization} | A plan with its organisation |
| `harnesses.otherAccount` | Use another account | Beside the account |
| `harnesses.otherAccount.question` | Use another account in {harness}? | The question, while threads work on the account it has |
| `harnesses.otherAccount.signsOut` | {harness} takes one account at a time, so this one is signed out first. | Under it, for a harness that will not sign in over an account |
| `harnesses.signIn.address` | Address your browser ended on | The name of the field for Codex, when its page cannot come back to this computer |
| `harnesses.signIn.address.send` | Send the address | Its button |
| `harnesses.signIn.wrongAddress` | This is not the address the sign-in waits for. | Under it |
| `harnesses.signIn.useCode` | Use a code instead | Codex's other way, while the page is waited for |
| `harnesses.signIn.terminal` | In a terminal instead | Folded under the sign-in |
| `harnesses.signIn.terminal.about` | Run this in a terminal, then press Refresh. | In it, over the command, also over one that installs a code host's program |
| `harnesses.signIn.notFinished` | one: It was not finished in {count} minute.; other: It was not finished in {count} minutes. | Why it failed: `not-finished` |
| `harnesses.signIn.noPage` | {harness} gave no page and no code. | The same, `no-page` |
| `harnesses.signIn.noPlan` | This account's plan does not include {harness}. | The same, `no-plan` |
| `harnesses.signIn.noStart` | The sign-in went through, and {harness} could not start with it. | The same, `no-start` |
| `harnesses.providers` | Model providers | What OpenCode is connected to, in place of the account, and the name of the list |
| `harnesses.provider.reading` | Reading OpenCode's providers | OpenCode's row after Sign in, until they are listed |
| `harnesses.provider.unread` | Could not read OpenCode's providers. | The same, followed by the reason and Retry |
| `harnesses.provider.search` | Search providers | The field over OpenCode's providers |
| `harnesses.provider.none` | No provider matches “{words}”. | The list with no match |
| `harnesses.provider.connected` | Connected | A provider's mark |
| `harnesses.provider.key` | API key | The field of a provider that takes one |
| `harnesses.provider.keptBy` | {harness} keeps this key itself. | Under it |
| `harnesses.provider.connect` | Connect | The field's button |
| `harnesses.provider.connect.doing` | Connecting | The same while it runs |
| `harnesses.provider.disconnect` | Disconnect | A connected provider |
| `harnesses.provider.disconnect.doing` | Disconnecting | The same while it runs |
| `harnesses.provider.failed` | Could not connect {provider}. | Under the provider, followed by OpenCode's words |
| `harnesses.provider.disconnectFailed` | Could not disconnect {provider}. | The same |
| `harnesses.signOut.question` | Sign out of {harness}? | The question, while a turn runs or the sign-in belongs to the whole computer |
| `harnesses.stops` | one: {count} thread is working in it and is stopped.; other: {count} threads are working in it and are stopped. | Under this question, and under the one before a profile or an added harness goes, while turns run in it |
| `harnesses.signOut.stay` | Its threads stay. | Under it |
| `harnesses.signOut.everywhere` | This signs {harness} out in the terminal too. | Under it, for a sign-in of the whole computer |
| `harnesses.signOut.none` | {harness} has no command to sign out. | In place of Sign out |
| `harnesses.signOut.failed` | Could not sign out of {harness}. | The row, followed by why |

### Running on a key (HARNESS-KEY-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.runsOn` | Runs on | The setting's name |
| `harnesses.runsOn.about` | Its own sign-in uses your account's plan. An API key is billed by use. | Its sentence |
| `harnesses.runsOn.signIn` | Its own sign-in | Its first value |
| `harnesses.runsOn.key` | An API key | Its second value; also what Google Cloud takes, for Antigravity |
| `harnesses.runsOn.server` | The server at this address has its own sign-in, so it cannot run on a key from here. | Why An API key is off, for OpenCode at a server of the person's own |
| `harnesses.key` | {provider} API key | The key's name, and the row's line in place of a plan |
| `harnesses.key.shared` | The same key Trebell Native uses. Saved or removed here, it is for both. | Its sentence |
| `harnesses.key.byUse` | Billed by use | Beside the key |
| `harnesses.key.anyOne` | One of these keys is enough. | Over OpenCode's four fields |
| `harnesses.key.stops` | one: {count} thread is working on this key and is stopped.; other: {count} threads are working on this key and are stopped. | The question before a key goes, while a turn runs on it |

### Profiles (HARNESS-PROFILE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.profiles` | Profiles | The setting's name |
| `harnesses.profiles.about` | Another account, program or set of variables for {harness}. | Its sentence |
| `harnesses.profile.add` | Add a profile | The list's last line |
| `harnesses.profile.noName` | A profile needs a name. | Under Name, left empty |
| `harnesses.profile.colour` | Colour | The setting's name |
| `harnesses.profile.colour.about` | Marks this profile in the lists and on its threads. | Its sentence |
| `harnesses.colour.blue` | Blue | One of its values, and what a screen reader hears for the mark |
| `harnesses.colour.teal` | Teal | The same |
| `harnesses.colour.olive` | Olive | The same |
| `harnesses.colour.yellow` | Yellow | The same |
| `harnesses.colour.orange` | Orange | The same |
| `harnesses.colour.brown` | Brown | The same |
| `harnesses.colour.pink` | Pink | The same |
| `harnesses.colour.grey` | Grey | The same |
| `harnesses.profile.use` | Use this profile | The profile's switch |
| `harnesses.profile.chats` | Its chats | The name of the choice while a Codex profile is added |
| `harnesses.profile.shareChats` | Share chats with {profile} | Its first value |
| `harnesses.profile.ownChats` | Keep its own chats | Its second value |
| `harnesses.profile.claudeChats` | It keeps its own chats, as Claude Code keeps its sign-in beside them. | In the form, for Claude Code |
| `harnesses.profile.oneSignIn` | {harness} has one sign-in for this whole computer, so its profiles share it. | In the form and in the profile |
| `harnesses.profile.terms` | How many accounts one person may use is set by {maker}'s terms. | In the form, with an account signed in already |
| `harnesses.profile.terms.read` | Read the terms | Its link |
| `harnesses.profile.addFailed` | Could not add the profile. | The form, followed by why |
| `harnesses.profile.remove.question` | Remove {profile}? | The question |
| `harnesses.profile.remove.about` | Its paths, variables and saved secrets go. | Under it |
| `harnesses.profile.remove.gateway` | The gateway set up for it goes too, and its key with it. | Under it, for a profile with one (PROVIDER-GATEWAY-01) |
| `harnesses.profile.remove.goOn` | one: {count} thread ran in it. It stays, and goes on in {profile}.; other: {count} threads ran in it. They stay, and go on in {profile}. | Under it, with another profile on the same folder |
| `harnesses.profile.remove.readOnly` | one: {count} thread ran in it. It stays, to be read.; other: {count} threads ran in it. They stay, to be read. | Under it, with none; also for an added harness (HARNESS-ADD-01) |
| `harnesses.profile.remove.signIn` | Its sign-in stays in its folder. Sign out first to take that away too. | Under it, while an account is signed in |
| `harnesses.profile.remove.failed` | Could not remove {profile}. | The profile, followed by why |

### Program, folders, variables and options (HARNESS-ENV-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.env.program` | Program | The setting's name, also in the form for a program of the person's own and for a server |
| `harnesses.env.program.about` | The program this profile runs. The path may start with ~. | Its sentence |
| `harnesses.env.program.found` | Found by itself | Its hint while none is named, before the path in use |
| `harnesses.env.program.none` | There is no program at this path. | Under it |
| `harnesses.env.folder` | Settings folder | The setting's name |
| `harnesses.env.folder.about` | Where {harness} keeps its settings and chats. | Its sentence |
| `harnesses.env.folder.before` | Threads from the folder before go on from their saved messages. | Under it, once it is changed |
| `harnesses.env.noUser` | This computer has no user {user}. | Under a path |
| `harnesses.env.signInFolder` | Sign-in folder | The setting's name |
| `harnesses.env.signInFolder.about` | This account's own sign-in is kept here. Chats, skills and settings come from the settings folder. | Its sentence |
| `harnesses.env.server` | Server address | The setting's name |
| `harnesses.env.server.about` | Trebell Code starts OpenCode by itself. Give an address to use a server that runs already. | Its sentence |
| `harnesses.env.server.bad` | This is not a web address. | Under it, and under every other field for a web address |
| `harnesses.env.server.hasKey` | The address has a password in it. Set OPENCODE_SERVER_PASSWORD under Variables instead, as a secret. | The same, for `address-has-key` |
| `harnesses.env.variables` | Variables | The setting's name, also of a server's |
| `harnesses.env.variables.about` | {harness} already gets your system's basic variables, your proxy and those of your development tools. Add a name here for anything else, or for one of those with a password in it. | Its sentence |
| `harnesses.env.variables.mise` | {harness} is started by mise. Add __MISE_DIFF for the variables mise sets, which can hold secrets. | After it, while mise starts the program |
| `harnesses.env.variable.add` | Add a variable | The list's last line |
| `harnesses.env.variable.value` | Value | A field |
| `harnesses.env.variable.computer` | As on this computer | In place of a value |
| `harnesses.env.variable.secret` | Secret | A variable's switch |
| `harnesses.env.variable.saved` | A value is saved | A secret's field, in place of its value |
| `harnesses.env.variable.bad` | {names} cannot be a name. Use letters, digits and _, with no digit first. | Under the list, for `bad-variable` |
| `harnesses.env.variable.holdsKey` | one: {names} holds an API key or a sign-in. To run {harness} on a key, set “Runs on” to “An API key”.; other: {names} hold API keys or sign-ins. To run {harness} on a key, set “Runs on” to “An API key”. | The same, `name-holds-key` |
| `harnesses.env.variable.holdsSignIn` | one: {names} holds an API key or a sign-in. {harness} runs on its own sign-in alone.; other: {names} hold API keys or sign-ins. {harness} runs on its own sign-in alone. | The same, for a harness that takes no key |
| `harnesses.env.variable.needsSecret` | one: {names} looks like a secret. Switch on “Secret” for it.; other: {names} look like secrets. Switch on “Secret” for them. | The same, `name-needs-secret` |
| `harnesses.env.variable.valueNeedsSecret` | one: The value of {names} has a secret in it. Switch on “Secret” for it.; other: The values of {names} have secrets in them. Switch on “Secret” for them. | The same, `value-needs-secret` |
| `harnesses.env.options` | Start options | The setting's name, also in the form for a program of the person's own |
| `harnesses.env.options.about` | One on each line, as you would type it. | Its sentence |
| `harnesses.env.options.access` | {option} cannot be set here. Each thread's access level decides that. | Under it, for `option-access` |
| `harnesses.env.options.thread` | {option} cannot be set here. Each thread decides that itself. | The same, `option-thread` |
| `harnesses.env.options.own` | {option} cannot be set here. Trebell Code needs it for itself. | The same, `option-own` |
| `harnesses.env.options.secret` | {option} has a secret in it. Save it under Variables instead. | The same, `option-secret` |

### Models, and Claude Code (HARNESS-MODELS-01, HARNESS-CLAUDE-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.chrome` | Use your own Chrome | The setting's name |
| `harnesses.chrome.about` | Claude can work in the browser you are signed in to. It needs Anthropic's extension in Chrome or Edge. | Its sentence |
| `harnesses.chrome.get` | Get the extension | Its link |
| `harnesses.chrome.off` | It needs Claude Code's own sign-in. Set “Runs on” to “Its own sign-in” first. | Why it is off |
| `harnesses.compactAt` | Compact at | The setting's name |
| `harnesses.compactAt.about` | Claude Code shortens a thread by itself once it holds this many tokens. | Its sentence |
| `harnesses.compactAt.left` | Left to Claude Code | Its hint while it is empty |
| `harnesses.compactAt.range` | It takes a whole number from {least} to {most}. | Under it |

### Antigravity (HARNESS-ANTIGRAVITY-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.wayIn` | Sign in with | The setting's name |
| `harnesses.wayIn.google` | A Google account | Its first value |
| `harnesses.wayIn.company` | A company plan | Its second value |
| `harnesses.wayIn.cloud` | Google Cloud | Its third value |
| `harnesses.wayIn.project` | Google Cloud project | A field of the last two |
| `harnesses.wayIn.region` | Region | The same |
| `harnesses.wayIn.takes` | Google Cloud takes | The choice between a key and the computer's own sign-in |
| `harnesses.wayIn.computer` | This computer's own Google Cloud sign-in | Its second value |
| `harnesses.wayIn.key` | Google Cloud API key | The key's field |
| `harnesses.wayIn.needsProject` | Name the project first. | Why Sign in is off |
| `harnesses.wayIn.needsRegion` | Name the project and the region first. | The same |

### Codex's own features (HARNESS-CODEX-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.codex` | Codex's own features | The setting's name |
| `harnesses.codex.about` | Read from Codex itself when a part is opened. | Its sentence |
| `harnesses.codex.profile` | Profile | Which profile the parts are for |
| `harnesses.codex.project` | Project | Which project the parts are for |
| `harnesses.codex.noProject` | No project | A value of it |
| `harnesses.codex.reading` | Reading this from Codex | A part, from 200 ms on |
| `harnesses.codex.unread` | Could not read this from Codex. | A part, followed by the reason and Retry |
| `harnesses.codex.notOffered` | This version of Codex does not have it. | A part whose call Codex does not know |
| `harnesses.codex.cutOff` | Codex stopped before it said how this ended. | An action Codex did not live to answer |
| `harnesses.codex.memory` | Memory | A part's name |
| `harnesses.codex.memory.threads` | one: Learned from {count} finished thread; other: Learned from {count} finished threads | In it |
| `harnesses.codex.memory.enough` | That is enough for Codex to use it. | The same |
| `harnesses.codex.memory.building` | Codex uses it once it has learned from {least}. | The same |
| `harnesses.codex.memory.learn` | Learn from this thread | Its action for the thread behind Settings |
| `harnesses.codex.memory.leaveOut` | Leave this thread out | The same |
| `harnesses.codex.memory.learns` | Codex learns from “{title}”. | What came of it |
| `harnesses.codex.memory.leftOut` | Codex leaves “{title}” out. | The same |
| `harnesses.codex.memory.noThread` | Open a Codex thread behind Settings first. | Why both are off |
| `harnesses.codex.memory.setFailed` | Could not change this for the thread. | Under them, followed by the reason |
| `harnesses.codex.memory.empty` | Empty the memory | Its last action |
| `harnesses.codex.memory.empty.doing` | Emptying | The same while it runs |
| `harnesses.codex.memory.empty.question` | Empty Codex's memory? What it learned from your threads goes for good. The threads stay. | Its question |
| `harnesses.codex.memory.emptied` | The memory is empty. | What came of it |
| `harnesses.codex.memory.emptyFailed` | Could not empty the memory. | Under it, followed by the reason |
| `harnesses.codex.plugins` | Plugins | A part's name |
| `harnesses.codex.plugins.search` | Search plugins | Its field |
| `harnesses.codex.plugins.searchIn` | Search in | Its choice |
| `harnesses.codex.plugins.everything` | Everything | Its first value |
| `harnesses.codex.plugins.workspace` | Your ChatGPT workspace | Its second value |
| `harnesses.codex.plugins.yours` | Yours | Its third value; also a setting found that is the person's own |
| `harnesses.codex.plugins.searching` | Searching | Beside the field while it runs |
| `harnesses.codex.plugins.searchFailed` | Could not search the plugins. | Under the field, followed by the reason |
| `harnesses.codex.plugins.none` | Codex lists no plugins. | The catalog, read and empty |
| `harnesses.codex.plugins.noMatch` | No plugin matches “{words}”. | A search that found nothing |
| `harnesses.codex.plugin.away` | Codex does not offer this one now. | Why Install is off |
| `harnesses.codex.plugin.skills` | one: {count} skill; other: {count} skills | What an opened plugin holds, and what a thread gets (CONNECT-SCOPE-01) |
| `harnesses.codex.plugin.hooks` | one: {count} hook; other: {count} hooks | The same |
| `harnesses.codex.plugin.apps` | one: {count} app; other: {count} apps | The same |
| `harnesses.codex.plugin.servers` | one: {count} MCP server; other: {count} MCP servers | The same |
| `harnesses.codex.plugin.scheduled` | one: {count} scheduled task; other: {count} scheduled tasks | The same |
| `harnesses.codex.plugin.readSkill` | Read this skill | Beside each of its skills |
| `harnesses.codex.plugin.readSkill.doing` | Reading | The same while it runs, also while a server's resource is read |
| `harnesses.codex.plugin.noText` | This skill has no text. | A skill read and empty |
| `harnesses.codex.plugin.uninstall` | Uninstall | An installed plugin |
| `harnesses.codex.plugin.uninstall.doing` | Uninstalling | The same while it runs |
| `harnesses.codex.plugin.share` | Share privately | One of the person's own |
| `harnesses.codex.plugin.share.doing` | Sharing | The same while it runs |
| `harnesses.codex.plugin.updateShare` | Update the share | The same, once it is shared |
| `harnesses.codex.plugin.shared` | Shared | Its mark |
| `harnesses.codex.plugins.match` | Match your account | Plugins' last action |
| `harnesses.codex.plugins.match.about` | Puts right what differs between Codex here and your account. | Its sentence |
| `harnesses.codex.plugins.match.doing` | Matching | The same while it runs |
| `harnesses.codex.plugins.matched` | one: {count} plugin changed.; other: {count} plugins changed. | What came of it |
| `harnesses.codex.plugins.matchedNone` | Nothing differed. | The same |
| `harnesses.codex.plugins.matchLeft` | one: {count} could not be changed.; other: {count} could not be changed. | The same |
| `harnesses.codex.shared` | Shared plugins | A part's name |
| `harnesses.codex.shared.none` | This account shares no plugins, and none is shared with it. | It, read and empty |
| `harnesses.codex.shared.copy` | Get a copy | A shared plugin that is not here yet |
| `harnesses.codex.shared.copy.doing` | Getting a copy | The same while it runs |
| `harnesses.codex.shared.who` | Who can find it | The choice of one |
| `harnesses.codex.shared.invited` | Only those invited | Its first value |
| `harnesses.codex.shared.link` | Anyone with the link | Its second value |
| `harnesses.codex.shared.everyone` | Everyone | Its third value |
| `harnesses.codex.shared.delete` | Delete the share | Its last action |
| `harnesses.codex.shared.delete.doing` | Deleting | The same while it runs |
| `harnesses.codex.shared.delete.question` | Delete the share of “{plugin}”? Everyone it was shared with loses it, and this cannot be undone. | Its question |
| `harnesses.codex.marketplaces` | Marketplaces | A part's name |
| `harnesses.codex.marketplaces.none` | Codex has no marketplaces yet. | It, read and empty |
| `harnesses.codex.marketplaces.source` | Git address or folder | The field to add one |
| `harnesses.codex.marketplaces.plugins` | one: {count} plugin; other: {count} plugins | A marketplace with no folder of its own |
| `harnesses.codex.apps` | Apps | A part's name |
| `harnesses.codex.apps.count` | one: {works} of {count} app works now; other: {works} of {count} apps work now | Its line |
| `harnesses.codex.apps.none` | Codex lists no apps. | It, read and empty |
| `harnesses.codex.apps.works` | Works now | An app's word |
| `harnesses.codex.apps.installed` | Installed | The same |
| `harnesses.codex.app.from` | Comes with {names} | An opened app: the plugins that bring it |
| `harnesses.codex.app.page` | Open its install page | The same |
| `harnesses.codex.app.nothing` | Codex says nothing more of this app. | The same, for one it does not know |
| `harnesses.codex.app.readsOnly` | Only reads | One of its tools, also a tool of an MCP server |
| `harnesses.codex.experimental` | Experimental features | A part's name |
| `harnesses.codex.experimental.none` | Codex has no experimental features now. | It, read and empty |
| `harnesses.codex.experimental.fixed` | Codex sets this one in its own configuration. | A switch that went back |
| `harnesses.codex.hooks` | Hooks | A part's name |
| `harnesses.codex.hooks.none` | This project has no hooks. | It, read and empty |
| `harnesses.codex.hooks.noProject` | Pick a project to see its hooks. | It, with No project picked |
| `harnesses.codex.hooks.ran` | Ran lately | Over the last ones that ran |
| `harnesses.codex.permissions` | Permission profiles | A part's name |
| `harnesses.codex.permissions.none` | Codex has no permission profiles. | It, read and empty |
| `harnesses.codex.permissions.allowed` | Allowed | One that Codex's rules allow |
| `harnesses.codex.permissions.refused` | Not allowed by its rules | One they do not |
| `harnesses.codex.configuration` | Configuration | A part's name |
| `harnesses.codex.configuration.none` | Codex reads no configuration files. | It, read and empty |
| `harnesses.codex.configuration.inUse` | In use | A file Codex reads |
| `harnesses.codex.configuration.notUsed` | Not in use | One it passes over, followed by Codex's reason |
| `harnesses.codex.configuration.layer` | File {number} | One that Codex gives no name |
| `harnesses.codex.configuration.warnings` | What Codex warns of | Over its warnings |
| `harnesses.codex.configuration.provider` | What its models' provider can do | Over the three below |
| `harnesses.codex.configuration.webSearch` | Search the web | One of them |
| `harnesses.codex.configuration.images` | Make pictures | The same |
| `harnesses.codex.configuration.toolGroups` | Take tools in groups | The same |
| `harnesses.codex.configuration.yes` | Yes | The value of each |
| `harnesses.codex.configuration.no` | No | The same |
| `harnesses.codex.configuration.whole` | The whole configuration | Folded, with Copy |
| `harnesses.codex.process` | Its process | A part's name |
| `harnesses.codex.process.memory` | Memory in use | One of its numbers |
| `harnesses.codex.process.threads` | Open threads | The same |
| `harnesses.codex.process.turns` | Running turns | The same |
| `harnesses.codex.process.servers` | MCP connections | The same |
| `harnesses.codex.process.orMore` | {number} or more | A number that was cut short |
| `harnesses.codex.process.all` | All its numbers | Folded |
| `harnesses.codex.failed.install` | Could not install “{name}”. | Under a plugin, followed by Codex's reason |
| `harnesses.codex.failed.uninstall` | Could not uninstall “{name}”. | The same |
| `harnesses.codex.failed.read` | Could not read “{name}”. | Under a plugin, a skill or an app, the same |
| `harnesses.codex.failed.share` | Could not share “{name}”. | Under a plugin, the same |
| `harnesses.codex.failed.updateShare` | Could not update the share of “{name}”. | The same |
| `harnesses.codex.failed.match` | Could not match your account. | Under Match your account, the same |
| `harnesses.codex.failed.copy` | Could not get a copy of “{name}”. | Under a shared plugin, the same |
| `harnesses.codex.failed.who` | Could not change who can find “{name}”. | The same |
| `harnesses.codex.failed.deleteShare` | Could not delete the share of “{name}”. | The same |
| `harnesses.codex.failed.addMarketplace` | Could not add this marketplace. | Under the field, the same |
| `harnesses.codex.failed.updateMarketplaces` | Could not update the marketplaces. | Under Update all, the same |
| `harnesses.codex.failed.update` | Could not update “{name}”. | Under a marketplace, the same |
| `harnesses.codex.failed.remove` | Could not remove “{name}”. | The same |
| `harnesses.codex.failed.feature` | Could not change “{name}”. | Under an experimental feature, the same |

### Codex's Windows sandbox (HARNESS-SANDBOX-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.sandbox` | Windows sandbox | A part's name |
| `harnesses.sandbox.about` | With it, Codex keeps its commands inside the project's folder. | Its sentence |
| `harnesses.sandbox.ready` | Set up | Its state |
| `harnesses.sandbox.notSetUp` | Not set up yet | The same |
| `harnesses.sandbox.again` | Needs setting up again | The same |
| `harnesses.sandbox.setUp` | Set up | Its first action |
| `harnesses.sandbox.setUpAdmin` | Set up as administrator | Its second action |
| `harnesses.sandbox.setUpAdmin.about` | Windows asks for permission. | Under it |
| `harnesses.sandbox.settingUp` | Setting up | Either while it runs |
| `harnesses.sandbox.otherWay` | Your organisation allows only the other way. | Why one is off |
| `harnesses.sandbox.noWay` | Your organisation allows neither way. | Why both are off |
| `harnesses.sandbox.failed` | Could not set up the sandbox. | Under them, followed by Codex's reason |
| `harnesses.sandbox.cutOff` | Codex stopped before it said how the setup ended. It may still be running. | The same |
| `harnesses.sandbox.folders` | Codex cannot protect these folders, as everybody on this computer can write to them. | Over up to three folders |
| `harnesses.sandbox.foldersMore` | one: {count} more; other: {count} more | After them |
| `harnesses.sandbox.notAllChecked` | Codex could not check every folder for this. | The same, after a scan that did not finish |

### Settings from other harnesses (HARNESS-SETTINGS-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.takeOver` | Settings from other harnesses | A part's name |
| `harnesses.takeOver.about` | Codex can take over what other harnesses on this computer are set up with. Nothing of theirs changes. | Its sentence |
| `harnesses.takeOver.look` | Look for settings | Its first action |
| `harnesses.takeOver.look.doing` | Looking | The same while it runs |
| `harnesses.takeOver.lookFailed` | Could not look for settings. | Under it, followed by Codex's reason |
| `harnesses.takeOver.none` | Codex found nothing to take over. | A look that found nothing |
| `harnesses.takeOver.bringIn` | one: Bring in {count}; other: Bring in {count} | Its second action, for the ticked ones, and the button that brings servers in (CONNECT-BRING-01) |
| `harnesses.takeOver.started` | Bringing in {names} | The line while it runs, nothing done yet |
| `harnesses.takeOver.running` | Bringing in {names}: {done} done | The same |
| `harnesses.takeOver.runningFailed` | Bringing in {names}: {failed} failed | The same |
| `harnesses.takeOver.runningBoth` | Bringing in {names}: {done} done, {failed} failed | The same |
| `harnesses.takeOver.done` | Brought in {names}: {done} done | The line at the end |
| `harnesses.takeOver.doneFailed` | Brought in nothing of {names}: {failed} failed | The same, when none went through |
| `harnesses.takeOver.doneBoth` | Brought in {names}: {done} done, {failed} failed | The same |
| `harnesses.takeOver.couldNot` | Could not be brought in. | A failure that names no reason |
| `harnesses.takeOver.step` | Failed at: {step} | Under a failure |
| `harnesses.takeOver.failed` | Could not bring these in. | Under the action, for one that did not start, followed by Codex's reason |
| `harnesses.takeOver.earlier` | Brought in earlier | Over the earlier ones |
| `harnesses.takeOver.earlier.in` | one: {count} came in; other: {count} came in | One of them |
| `harnesses.takeOver.earlier.failed` | one: {count} failed; other: {count} failed | The same, which opens the list of them |
| `harnesses.takeOver.apps` | Apps seen in those chats | Over the apps |

### Add a harness (HARNESS-ADD-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.add` | Add a harness | The list's last row |
| `harnesses.add.about` | Any agent that speaks the open Agent Client Protocol. | Under it, opened |
| `harnesses.add.fromList` | From the list of agents | The first way |
| `harnesses.add.fromProgram` | A program on this computer | The second way |
| `harnesses.add.search` | Search agents | The list's field |
| `harnesses.add.reading` | Reading the list of agents | The list, from 200 ms on |
| `harnesses.add.unread` | Could not read the list of agents. | The list, followed by the reason and Retry |
| `harnesses.add.old` | Could not read the list of agents again. This one is from {date}. | Over the copy from before |
| `harnesses.add.noMatch` | No agent matches “{words}”. | A search that found nothing |
| `harnesses.add.licence` | Licence: {licence} | One agent |
| `harnesses.add.download` | Comes as a download | The same |
| `harnesses.add.npm` | Comes with npm | The same |
| `harnesses.add.uv` | Comes with uv | The same |
| `harnesses.add.website` | Its website | The same |
| `harnesses.add.noNpm` | It needs npm, which comes with Node.js. | Why it cannot be added |
| `harnesses.add.noUv` | It needs uv, which is not on this computer. | The same |
| `harnesses.add.noChecksum` | The list has no checksum for it, so Trebell Code does not download it. You can get it yourself and add it as a program on this computer. | The same |
| `harnesses.add.question` | Add {harness}? | The question before it is added |
| `harnesses.add.question.about` | {harness} is made by {maker}, and Trebell Code has not tested it. It comes from {host} and is checked against the list. It then runs on this computer with your rights, and keeps to a thread's access level only where it asks first. | Under it, for a download |
| `harnesses.add.question.package` | {harness} is made by {maker}, and Trebell Code has not tested it. It comes from {host}, at the version the list names. It then runs on this computer with your rights, and keeps to a thread's access level only where it asks first. | The same, with npm or uv |
| `harnesses.add.testAndAdd` | Test and add | The form's button |
| `harnesses.add.answered` | It answered as {name} {version} | The form, once it has |
| `harnesses.add.noAnswer` | This program did not answer as an agent. | The same, followed by what it printed |
| `harnesses.add.failed` | Could not add {harness}. | An agent or the form, followed by why |
| `harnesses.add.remove` | Remove {harness} | Last in the row of an added one |
| `harnesses.add.remove.question` | Remove {harness}? Its download, variables and saved secrets go. | Its question |
| `harnesses.add.remove.program` | Remove {harness}? Its variables and saved secrets go. The program stays where it is. | The same, for a program of the person's own |

### Time for checks (HARNESS-TIME-01)

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.checkTime` | Time for checks | The setting's name |
| `harnesses.checkTime.about` | For a slow computer. A harness that takes longer reads Not answering. | Its sentence |
| `harnesses.checkTime.normal` | Normal | Its first value |
| `harnesses.checkTime.twice` | Twice as long | Its second value |
| `harnesses.checkTime.four` | Four times as long | Its third value |
| `harnesses.checkTime.more` | Give it more time | A row whose check ran out of time |

### Names of slow actions (SETTINGS-JOB-01)

What `{job}` is in `notice.jobFailed`, "Not finished: Installing Codex."

| Id | Text | Where it shows |
|---|---|---|
| `harnesses.job.install` | Installing {harness} | The notice of one that failed out of sight |
| `harnesses.job.update` | Updating {harness} | The same |
| `harnesses.job.remove` | Removing the copy of {harness} | The same |
| `harnesses.job.codexInstall` | Installing “{name}” in Codex | The same, for an action of Codex's own features |
| `harnesses.job.codexUninstall` | Uninstalling “{name}” in Codex | The same |
| `harnesses.job.codexShare` | Sharing “{name}” | The same |
| `harnesses.job.codexUpdateShare` | Updating the share of “{name}” | The same |
| `harnesses.job.codexCopy` | Getting a copy of “{name}” | The same |
| `harnesses.job.codexWho` | Changing who can find “{name}” | The same |
| `harnesses.job.codexDeleteShare` | Deleting the share of “{name}” | The same |
| `harnesses.job.codexMatch` | Matching Codex to your account | The same |
| `harnesses.job.codexMarketplaces` | Changing Codex's marketplaces | The same |
| `harnesses.job.codexFeature` | Changing “{name}” in Codex | The same |
| `harnesses.job.codexMemory` | Changing Codex's memory | The same |
| `harnesses.job.codexSandbox` | Setting up Codex's Windows sandbox | The same |
| `harnesses.job.codexTakeOver` | Bringing settings into Codex | The same |

## Connections and Git (18-connections)

`{server}`, `{tool}`, `{account}`, `{owner}`, `{project}`, `{option}` and `{names}` are what the person, a server or a host named, drawn as data; `{names}` stands for several with commas between them. `{harness}` is a harness's name (`harness.*`, or that of one the person added), `{host}` one of `git.host.*`. `{program}` is a program's name as the server gives it ("npx", "GitHub CLI", "tea"). `{example}` is what to write in a secret's place, `${NAME}` with the name the form proposes. `{size}`, `{time}` and `{version}` read by PRIN-VOICE-02.

What a server, a service, a program or Git says shows as it comes and is not here.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `harness.*`, `sidebar.undo`, `notice.mcpSignIn`, `notice.mcpSignIn.action`; `action.add`, `action.edit`, `action.save`, `action.remove`, `action.replace`, `action.signIn`, `action.signOut`, `action.test`, `action.bringIn`, `action.refresh`, `action.copy`, `action.copied`, `action.open`, `action.show`, `action.hide` with their running forms; `settings.section.connections`, `settings.section.git` and their lines, `settings.section.projects` over an account's projects; `settings.more`, `settings.saveFailed`, `settings.takes.message`, `settings.value.on`, `settings.value.off`, `settings.value.none`, `settings.from.*`, `settings.key.*`, `settings.address.covered`, `settings.job.*`, `settings.readAt`, `settings.readFailed`, `settings.leave.*`, `settings.look.library.addCount` on the form's button for several servers, `settings.chats.notAsked` for a harness that could not be asked for its servers, `settings.storage.now.noRule` and `settings.storage.now.worktrees` for Remove unused worktrees now, `notice.mcpSignIn.settings`, `notice.jobFailed` with `settings.job.name.signIn` or `git.job.clear` as its `{job}`; `harnesses.state.off`, `harnesses.state.starting`, `harnesses.state.signedOut`, `harnesses.state.notInstalled`, `harnesses.account.signedIn`, `harnesses.addKey`, `settings.field.name`, `harnesses.env.program`, `harnesses.env.variables`, `harnesses.env.variable.*`, `harnesses.env.options.about` under Options, `harnesses.env.server.bad` under an address, `harnesses.signIn.address`, `harnesses.signIn.wrongAddress`, `harnesses.signIn.notFinished`, `harnesses.signIn.terminal`, `harnesses.signIn.terminal.about` (also over a command that installs), `harnesses.command`, `harnesses.codex.noProject`, `harnesses.codex.plugins.yours`, `harnesses.codex.plugin.skills`, `harnesses.codex.plugin.readSkill.doing`, `harnesses.codex.app.readsOnly`, `harnesses.codex.memory.noThread`, `harnesses.takeOver.bringIn` on the button that brings servers in; `start.harness.named` where a profile is named after its harness; `settings.list.row`, `settings.field.address`, `settings.field.key`, `settings.signIn.failed`; `start.path.none`.

### The list of servers (CONNECT-SERVERS-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.servers` | MCP servers | The setting's name |
| `connections.servers.about` | Programs and web services that give agents more tools. One list for every harness. | Its sentence |
| `connections.servers.reading` | Reading the servers | The list before its first answer, from 200 ms on |
| `connections.servers.failed` | Could not read the servers. | The list, followed by the reason and Retry |
| `connections.servers.none` | No servers yet. Add one, or bring in those your harnesses already use. | The list, read and empty |
| `connections.servers.add` | Add a server | The list's last line, and the form's name |
| `connections.tools` | one: {count} tool; other: {count} tools | A row, once the server was asked |
| `connections.only` | Only in {project} | A row, for a server that counts in one project alone |
| `connections.for` | Harnesses that get it | Over the switches in an opened server |
| `connections.for.own` | {harness} has it from its own settings. | Beside a harness's switch that is off for that reason |
| `connections.state.unread` | Not asked yet | The state's word |
| `connections.state.works` | Works | The same |
| `connections.state.noKey` | Key missing | The same |
| `connections.state.failed` | Not working | The same; also a code host's |
| `connections.off.about` | No agent gets it. | Under Off |
| `connections.unread.about` | No thread has used it since Trebell Code started. | Under Not asked yet |
| `connections.signedOut.about` | It wants you to sign in. Until then threads go without it. | Under Signed out |
| `connections.why.notSet` | one: {names} is not set. Until then threads go without it.; other: {names} are not set. Until then threads go without it. | Under Key missing, for `not-set` |
| `connections.why.asksKey` | It wants a key. Until then threads go without it. | The same, `asks-key` |
| `connections.why.keyRefused` | It refused the saved key. | The same, `key-refused` |
| `connections.why.noProgram` | There is no program {program} on this computer. | Under Not working, for `no-program` |
| `connections.why.ended` | It stopped as it started. | The same, `ended` |
| `connections.why.timedOut` | one: It did not answer in {count} second.; other: It did not answer in {count} seconds. | The same, `timed-out` |
| `connections.why.away` | Its address could not be reached. | The same, `away` |
| `connections.why.refused` | It refused to answer. | The same, `refused` |
| `connections.why.notMcp` | What answers there is not an MCP server. | The same, `not-mcp` |

### Adding, changing and removing one (CONNECT-SERVER-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.putIn` | Address, command or JSON | The form's first field |
| `connections.putIn.about` | Put in what the server's own page gives. The rest fills itself in. | Under it |
| `connections.putIn.found` | one: {count} server in it; other: {count} servers in it | Over the servers of a JSON with several |
| `connections.field.program.about` | A path, which may start with ~, or the name of a program on this computer. | Under Program |
| `connections.field.options` | Options | A field, for a program |
| `connections.field.options.seen` | Other people who use this computer can read a program's options while it runs. | Under it, when an option names a secret |
| `connections.field.counts` | Counts in | A field: for all projects, or one |
| `connections.field.counts.all` | All projects | Its first value |
| `connections.field.folder` | Folder | A field under More, for a program |
| `connections.field.folder.own` | The thread's own | Its hint while it is empty |
| `connections.field.starts` | Starts | A field under More, for a program (PERF-REST-01) (M4) |
| `connections.field.starts.use` | With its first use | Its first value (M4) |
| `connections.field.starts.thread` | With every thread | Its second value (M4) |
| `connections.field.starts.about` | One that keeps something in memory between calls should start with every thread. | Under it (M4) |
| `connections.field.headers` | Sent with each request | A field under More, for a web service |
| `connections.field.headers.add` | Add a header | Its last line |
| `connections.bad.nothing` | This is neither a web address, nor a command, nor the JSON of a server. | Under the first field, for `nothing-found` |
| `connections.bad.noName` | A server needs a name. | Under Name, `no-name` |
| `connections.bad.nameTaken` | Another server has this name. | The same, `name-taken` |
| `connections.bad.nameOwn` | Trebell Code uses this name itself. | The same, `name-own` |
| `connections.bad.addressKey` | The address has a secret in it. Save it under Variables, and write {example} in its place. | Under Address, `address-has-key` |
| `connections.bad.noProgram` | Name the program. | Under Program, `no-command` |
| `connections.bad.optionKey` | {option} has a secret in it. Save it under Variables, and write {example} in its place. | Under Options, `option-secret` |
| `connections.bad.headerKey` | one: {names} has a secret in it. Save it under Variables, and write {example} in its place.; other: {names} have secrets in them. Save them under Variables, and write {example} in their place. | Under Sent with each request, `header-secret` |
| `connections.bad.noVariable` | one: {names} is used here and does not stand under Variables.; other: {names} are used here and do not stand under Variables. | Under Options, Address or a header, `no-variable` |
| `connections.bad.tooMany` | The list takes 100 servers at most. | The form, and where servers are brought in, `too-many` |
| `connections.addFailed` | Could not add the server. | The form, followed by why |
| `connections.remove` | Remove “{server}”? | The question |
| `connections.remove.about` | Its set-up, its secrets and its sign-in go, and its tools with them, in every harness. | Under it |
| `connections.removeFailed` | Could not remove “{server}”. | The row, followed by why |

### Variables and secrets (CONNECT-KEYS-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.key.removeAsk` | Remove the key of {server}? | The question before a web service's key goes |
| `connections.key.remove` | Threads go without {server} until a key is saved again. | Before a key goes |
| `connections.variable.set` | Set on this computer | A variable as on this computer that is there |
| `connections.variable.notSet` | Not set on this computer | The same, for one that is not |
| `connections.variable.restart` | One you set now counts after Trebell Code restarts. | Under it |

### Signing in (CONNECT-SIGNIN-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.signIn.needsApp` | This service lets in only apps it knows. Make one on its site with the address below, and put its ID here. | Why a sign-in failed, for `needs-app` |
| `connections.signIn.appRefused` | The service does not know this app. | The same, `app-refused` |
| `connections.signIn.noPage` | This service names no page to sign in. It may want a key. | The same, `no-page` |
| `connections.signIn.portTaken` | Another program holds the address the page comes back to. Close it, then try again. | The same, `port-taken` |
| `connections.signIn.away` | The service could not be reached. | The same, `away` |
| `connections.signIn.elsewhere` | Sign in to it in {harness}, or bring it in. | In place of Sign in, where the harness has no way for it from here |
| `connections.signIn.done` | You are signed in. You can close this page. | The page the browser ends on |
| `connections.signIn.notDone` | The sign-in did not go through. Go back to Trebell Code to see why. | The same, when it failed |
| `connections.app` | An app of your own | The fold for a service that lets in only apps it knows |
| `connections.app.address` | Address to give the service | In it, with Copy |
| `connections.app.id` | App ID | A field |
| `connections.app.secret` | App secret | The same |
| `connections.app.scopes` | What it may do | The same |
| `connections.app.scopes.about` | Left empty, the service decides. | Under it |

### What a server offers (CONNECT-TOOLS-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.offers` | What it offers | The part of an opened server |
| `connections.offers.reading` | Asking the server | It, from 200 ms on |
| `connections.offers.none` | It offers no tools and no resources. | It, read and empty |
| `connections.offers.most` | one: Trebell Native uses the first {count} tool of a server.; other: Trebell Native uses the first {count} tools of a server. | It, for a server with more |
| `connections.offers.mostAll` | Trebell Native uses the first {most} tools of all its servers together. | It, when the servers that are on have more |
| `connections.offers.resources` | Resources | Over its resources |
| `connections.tool.changes` | Can change things | A tool that does not say that it only reads |
| `connections.tool.json` | What it takes, as JSON | The one field of a tool a form cannot ask for |
| `connections.tool.badJson` | This is not JSON. | Under it |
| `connections.tool.ask` | Try {tool}? It can delete or overwrite things. | The question before a tool that says so |
| `connections.try` | Try it | A tool's button |
| `connections.try.doing` | Trying | The same while it runs |
| `connections.try.failed` | {tool} did not work. | Under it, followed by what the server said |
| `connections.try.nothing` | It answered with nothing. | Under it |
| `connections.try.asked` | It asked for more while it ran. Only a thread can answer that. | Under it |
| `connections.try.cut` | Only the first {size} show. | Under an answer that was too long |
| `connections.resource.read` | Read | A resource's button |
| `connections.auth.none` | Needs no sign-in | One of Codex's own servers |
| `connections.auth.key` | Runs on a key | The same |
| `connections.auth.unknown` | Sign-in unknown | The same |

### Bringing servers in (CONNECT-BRING-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.bringIn` | Bring in servers your harnesses already use | The setting's name, a line under the list |
| `connections.bringIn.about` | Your harnesses' own settings stay as they are. | Its sentence |
| `connections.bringIn.asking` | Asking {harness} | While it looks, and a harness's group while that one is asked (CONNECT-OWN-01) |
| `connections.bringIn.none` | Your harnesses have no servers of their own. | Nothing found |
| `connections.bringIn.have` | In your list already | A server that is there |
| `connections.bringIn.asks` | one: {count} secret to type again; other: {count} secrets to type again | A server found |
| `connections.bringIn.failed` | Could not add the servers. | Under the button, followed by why |
| `connections.bringIn.gone` | {harness} has {names} no more. | Why, for `gone` |

### Servers of the harnesses' own (CONNECT-OWN-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.harnessServers` | Servers your harnesses bring along | The setting's name |
| `connections.harnessServers.about` | From each harness's own settings. A switch here counts for Trebell Code's threads alone. | Its sentence |
| `connections.shownFor` | Shown for | The picker over the lists, for the project they are read for |
| `connections.ask` | Ask now | A harness that was not asked yet |
| `connections.own.none` | {harness} has no servers of its own. | A harness's group, read and empty |
| `connections.own.silent` | {harness} does not tell which it has. | A harness that gives no list |
| `connections.own.unread` | Could not read this from {harness}. | A group whose read failed, followed by the reason and Retry |
| `connections.from.project` | This project's | Where a server or a skill is from |
| `connections.from.plugin` | From a plugin | The same |
| `connections.from.account` | From your claude.ai account | The same |
| `connections.from.organization` | From your organisation | The same |
| `connections.from.harness` | Comes with {harness} | The same, for a skill |
| `connections.noSwitch` | {harness} gives no way to switch it off from here. | Why a switch is off |
| `connections.noSwitch.plugin` | It comes with a plugin. Switch that off in Codex's own features. | The same, for a server a plugin brings to Codex |
| `connections.noSwitch.name` | Codex can switch off a server only when its name has nothing but letters, digits, _ and -. | The same, for a name with others |

### Skills (CONNECT-SKILLS-01)

| Id | Text | Where it shows |
|---|---|---|
| `connections.skills` | Skills | The setting's name |
| `connections.skills.about` | What agents have learned to do, and read about when the work needs it. | Its sentence |
| `connections.skills.find` | Find a skill | The field over the list |
| `connections.skills.noMatch` | No skill matches “{words}”. | A search that found nothing |
| `connections.skills.none` | {harness} has no skills here. | A harness's group, read and empty |
| `connections.skills.codex` | This is Codex's own setting, so it counts in the terminal too. | Over Codex's skills |
| `connections.skills.kept` | Codex keeps this one as it is. | A switch that went back |
| `connections.skillFolders` | More skill folders | The setting's name |
| `connections.skillFolders.about` | Codex looks for skills in these too. | Its sentence |
| `connections.skillFolders.add` | Add a folder | The list's last line |

### Code hosts (CONNECT-HOSTS-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.hosts` | Code hosts | The setting's name |
| `git.hosts.about` | Where your projects are published. Each host's own program does the work. | Its sentence |
| `git.version` | Git {version} | The list's head |
| `git.missing` | Git is not on this computer. Trebell Code needs it for everything here. | The same, without it |
| `git.host.github` | GitHub | A host's name |
| `git.host.gitlab` | GitLab | The same |
| `git.host.forgejo` | Forgejo or Gitea | The same |
| `git.host.bitbucket` | Bitbucket | The same |
| `git.host.azure` | Azure DevOps | The same |
| `git.host.asking` | Asking {host} | A row before its first answer; from M4 Refresh and Ask for news in Git while they run, and Whose in Put it online while the host is asked |
| `git.host.notReady` | Not ready | The state's word, for `needs-part` |
| `git.host.tokenMissing` | Token missing | The same, for Bitbucket |
| `git.host.tokenRefused` | Token refused | The same |
| `git.host.notReached` | Not reached | The same, `away` |
| `git.host.signedOut.about` | {program} is here, and no account is signed in. | Under Signed out |
| `git.host.notInstalled.about` | Trebell Code works with {host} through {program}. | Under Not installed |
| `git.host.needsPart.about` | {program} is here without its part for Azure DevOps. | Under Not ready |
| `git.host.tokenMissing.about` | Bitbucket has no program of its own, so it takes a token. | Under Token missing |
| `git.host.tokenRefused.about` | Bitbucket refused the saved token. | Under Token refused |
| `git.host.failed.about` | {program} ended with an error. | Under Not working, followed by its words |
| `git.host.notReached.about` | {host} could not be reached, so the sign-in could not be checked. | Under Not reached |
| `git.host.setUp` | How to set up | The main action of a host that is not installed or not ready |
| `git.host.page` | Open its page | Where there is no command to install it with |
| `git.host.counts` | This is the sign-in of {program} itself, so it counts in the terminal too. | Before Sign in |
| `git.host.ownServer` | For a server of your own, name it: {command} | Under the command |
| `git.host.otherProgram` | Trebell Code does not use the sign-in of fj. Add this server with tea. | Forgejo's row, with fj signed in alone |
| `git.hosts.unknown` | Servers Trebell Code does not know | A result in the search of Settings, which leads to Git (GIT-HOST-01) (M4) |
| `git.fork` | Whose pull requests a fork shows | The same (M4) |
| `pull.shown` | How a pull request is shown | The same, which leads to Git's pull requests (GIT-PULL-01) (M4) |

### Bitbucket (CONNECT-BITBUCKET-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.bitbucket` | Bitbucket token | The setting's name, and the field's |
| `git.bitbucket.add` | Add a token | The row's main action without one |
| `git.bitbucket.replace` | Replace the token | The same, for one that was refused |
| `git.bitbucket.page` | Make a token | Opens Atlassian's page |
| `git.bitbucket.rights` | It needs these rights: read your account, read and change repositories and pull requests. | Under it |
| `git.bitbucket.address` | Atlassian mail address | The first field |
| `git.bitbucket.address.about` | Leave it empty for an access token of a repository or a project. | Under it |
| `git.bitbucket.saved` | A token is saved | The row, once there is one |
| `git.bitbucket.gitOwn` | For pull requests and publishing. Git pushes and pulls with its own sign-in. | Under the fields |
| `git.bitbucket.remove` | Trebell Code cannot read or open pull requests on Bitbucket until a token is saved again. | Before the token goes |

### GitHub accounts (CONNECT-GITHUB-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.accounts` | GitHub accounts | The setting's name |
| `git.accounts.about` | One for work and one for yourself. Which one counts goes by the owner of a repository, or by the project. | Its sentence |
| `git.accounts.main` | {account}, for everything else | The account GitHub's own program has active |
| `git.accounts.add` | Add an account | The list's last line |
| `git.accounts.owners` | Owners | An added account's owners |
| `git.accounts.owners.about` | Repositories of these users and organisations go by this account. | Under it |
| `git.accounts.owners.add` | Add an owner | Its field |
| `git.accounts.owners.moved` | {owner} went by {account} before. | Under it, for one that another account had |
| `git.accounts.project` | GitHub account | The setting's name in Projects |
| `git.accounts.byOwner` | By its owner | Its first value |
| `git.accounts.gives` | {account}, for {owner} | Beside it |
| `git.accounts.notOnGitHub` | This project is not on GitHub. | Why GitHub account is off in Projects |
| `git.accounts.one` | Add a second account in Git first. | The same, while there is one account |
| `git.accounts.commits` | Commits keep the name and the mail address Git has. | Under the accounts |
| `git.accounts.elsewhere` | Threads on an OpenCode server of your own, in a WSL system or on a linked computer go by the account that is signed in there. | In Projects, while such a place is in use |
| `git.accounts.tooOld` | This needs {program} {version} or newer. | Why Add an account is off |
| `git.accounts.twice` | {account} is here already. | After a sign-in to an account that is in the list |
| `git.accounts.signedOut` | {account} is signed out. | An account's line, and why something failed that would go to GitHub as that account |
| `git.accounts.remove` | Remove {account}? | The question |
| `git.accounts.remove.about` | It is signed out here, and its projects go by the other account again. | Under it |
| `git.accounts.removeFailed` | Could not remove {account}. | Its line, followed by the program's words |

### Commit and pull request texts, merging, pulling (CONNECT-GIT-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.style` | Commit and pull request texts | The setting's name |
| `git.style.about` | How the texts Trebell Code writes for you should read. | Its sentence |
| `git.style.repository` | Like the repository | Its first value |
| `git.style.repository.about` | Follows the last commits and the guidance files of the project. | Under it |
| `git.style.conventional` | Conventional Commits | Its second value |
| `git.style.conventional.about` | Commits read like “feat: add a search”. Pull request titles stay free. | Under it |
| `git.style.own` | Your own words | Its third value |
| `git.style.own.field` | Your instructions | The box under it |
| `git.style.own.empty` | Until you write some, the texts describe the change in plain words. | Under the box while it is empty |
| `git.style.writer` | Written by {writer} | Under the setting, leading to `models.shortTexts`; from M4 the tooltip of Write it (GIT-TEXT-01) |
| `git.templates` | Follow pull request templates | The setting's name |
| `git.templates.about` | A description fills in the repository's own template, where it has one on GitHub. | Its sentence. From M4 it reads "A description fills in the repository's own template, where it has one." (GIT-TEXT-01) |
| `git.merge` | Merge pull requests by | The setting's name |
| `git.merge.about` | What Merge does unless you pick another way there. | Its sentence |
| `git.merge.squash` | Squash | Its first value |
| `git.merge.commit` | Merge commit | Its second value |
| `git.merge.rebase` | Rebase | Its third value |
| `git.afterMerge` | The branch after its merge | The setting's name (GIT-MERGE-01) (M4) |
| `git.afterMerge.about` | What becomes of a branch at its code host once its pull request is merged. | Its sentence (M4) |
| `git.afterMerge.ask` | Ask | Its first value (M4) |
| `git.afterMerge.delete` | Delete it | Its second value (M4) |
| `git.afterMerge.keep` | Keep it | Its third value (M4) |
| `git.pull` | Pull projects by themselves | The setting's name |
| `git.pull.about` | Brings a project up to date while it is on its main branch and has nothing of yours in it. | Its sentence |
| `git.news` | Ask the code host for news by itself | The setting's name (GIT-SYNC-01) (M4) |
| `git.news.about` | So Git shows what is new without a press. It changes none of your files. If a program asks before each use of your SSH key, switch this off for the projects that use it. | Its sentence (M4) |
| `git.credits` | Leave agents out of a merge's message | The setting's name (GIT-MERGE-01) (M4) |
| `git.credits.about` | Takes out the lines that name an agent as an author. People stay named. | Its sentence (M4) |

### Worktrees (CONNECT-WORKTREE-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.worktree` | New threads work in | The setting's name (M4) |
| `git.worktree.about` | A worktree is a copy of the project on a branch of its own, so threads do not get in each other's way. | Its sentence (M4) |
| `git.worktree.current` | The project's folder | Its first value (M4) |
| `git.worktree.own` | A worktree of their own | Its second value (M4) |
| `git.worktreeFolder` | Worktrees are kept | The setting's name (WORKTREE-MAKE-01) (M4) |
| `git.worktreeFolder.about` | Where the folder of a new worktree is made. | Its sentence (M4) |
| `git.worktreeFolder.beside` | Beside the project | Its first value (M4) |
| `git.worktreeFolder.one` | In one folder | Its second value, with the folder's field under it (M4) |
| `git.worktreeFolder.inside` | This folder lies in a repository. Pick one that does not. | Under the field (M4) |
| `git.worktreeParts` | Folders a worktree holds | The setting's name (WORKTREE-MAKE-01) (M4) |
| `git.worktreeParts.about` | For a large repository. This project's own folder and the files at the top always come along. | Its sentence (M4) |
| `git.worktreeParts.all` | All | Its first value (M4) |
| `git.worktreeParts.some` | Only these | Its second value, with the list under it (M4) |
| `git.worktreeParts.add` | Add a folder | The list's last line (M4) |
| `git.worktreeParts.unknown` | This project has no folder {folder}. | Under the field (M4) |
| `git.branchNames` | Names of new branches | The setting's name (WORKTREE-MAKE-01) (M4) |
| `git.branchNames.about` | For branches Trebell Code makes for you. | Its sentence (M4) |
| `git.branchNames.title` | From the thread's title | Its first value (M4) |
| `git.branchNames.written` | Written for you | Its second value (M4) |
| `git.branchNames.prefix` | They begin with | Its field (M4) |
| `git.branchNames.prefix.hint` | For example ada/ | In the empty field (M4) |
| `git.branchNames.rules` | Your rules | The box under Written for you (M4) |
| `git.branchNames.rules.hint` | For example: begin with the number of the ticket | In the empty box (M4) |
| `git.branchNames.sample` | Like this: {branch} | Under the fields (M4) |
| `git.submodules` | Submodules in a new worktree | The setting's name |
| `git.submodules.about` | How deep the repositories inside a repository come along. | Its sentence |
| `git.submodules.all` | All levels | Its first value |
| `git.submodules.first` | First level | Its second value |
| `git.clear` | Remove worktrees | The setting's name |
| `git.clear.about` | When a worktree goes by itself. With no rule, never. | Its sentence |
| `git.clear.days` | one: After {count} day without use; other: After {count} days without use | A rule, with its number in a field |
| `git.clear.merged` | Once its branch is merged | A rule |
| `git.clear.deleted` | Once its last thread is deleted | The same |
| `git.clear.unchanged` | When nothing was changed in it | The same |
| `git.clear.settled` | one: After {count} day since its thread was settled; other: After {count} days since its thread was settled | A rule of Remove worktrees, with its number in a field (WORKTREE-CLEAR-01) (M4) |
| `git.clear.settled.zero` | With 0 it goes at once. | Under the field while it holds 0 (M4) |
| `git.clear.safe` | Only worktrees Trebell Code made, and none with changes that are not committed. The branch stays. | Under the rules |
| `git.clear.ignored` | What Git ignores in it, such as .env, goes with the folder. | The same |
| `git.clear.keepIgnored` | Files Git ignores keep it | A tick under the rules (WORKTREE-CLEAR-01) (M4) |
| `git.clear.keepIgnored.about` | Such as .env or a local database. Folders a set-up makes again, such as node_modules, do not count. | Its sentence, in place of `git.clear.ignored` while it is ticked (M4) |
| `git.clearNow` | Remove unused worktrees now | The setting's name |
| `git.clearNow.about` | By the rules above. | Its sentence |
| `git.clearNow.failed` | Could not look through the worktrees. | The row, followed by the reason |
| `git.job.clear` | Removing unused worktrees | The name of Remove unused worktrees now in a notice |
| `git.cleared.none` | No worktree fits a rule. | What came of Remove unused worktrees now, when nothing went |
| `git.cleared.hidden` | It has changes that Git does not list. | Why one stays, for `hidden_changes` |
| `git.cleared.nested` | Another repository is in it. | The same, `nested_repository` |
| `git.cleared.unknown` | Git gave no answer, so it stays. | The same, `not_checked` |
| `git.cleared.failed` | Git could not remove it. | The same, `error`, followed by Git's words |
| `git.cleared.dirty` | one: It holds {count} file that is not committed.; other: It holds {count} files that are not committed. | The same, `dirty`; for `active` it is `worktree.removeOff.*` (M4) |
| `git.cleared.halfDone` | A merge or rebase in it is half done. | The same, `half_done` (M4) |
| `git.cleared.noBranch` | It holds commits that are on no branch. | The same, `no_branch` (M4) |
| `git.cleared.submodule` | A submodule in it holds work that is nowhere else. | The same, `submodule` (M4) |
| `git.cleared.ignored` | It holds files Git ignores, such as {file}. | The same, `ignored` (M4) |
| `git.cleared.threads` | “{thread}” still uses it. | The same, `threads` (M4) |
| `git.cleared.locked` | Git has it locked. | The same, `locked` (M4) |

### A thread whose pull requests are done (CONNECT-REVIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `git.settle` | Settle a thread when its pull requests are done | The setting's name |
| `git.settle.about` | Moves a thread to Settled once every pull request linked to it is merged or closed. | Its sentence |

## Models (19-providers)

`{provider}` is a provider's short name (`provider.*`), `{harness}` a harness's (`harness.*`, or the name of one the person added), `{model}` a model's name as its picker has it, `{names}` names with commas between them, `{choice}` what a thread starts with, itself `composer.model.label` ("Trebell Native, GPT-6 Luna"), `start.harness.named` ("Trebell Native, Anthropic") or a harness's name alone. `{amount}`, `{newInput}`, `{storing}`, `{stored}` and `{output}` are sums of money. All of them, a limit's name, an ID, an address and a number are drawn as data.

What a server sends shows as it comes and is not here: a provider's name in the list of providers ("OpenAI API"), a provider's, a program's or a gateway's own words, the server's words about a key file it cannot read.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `harness.*`, `provider.*`, `start.harness` ("Harness"), `start.harness.named`, `composer.model.label`, `composer.option.default` ("Default"), `composer.thinking`, `composer.thinking.level.*`, `composer.speed`, `composer.speed.standard`, `composer.speed.fast`, `composer.profile` ("Profile"), `format.money.underCent`, `format.tokens.*`, `format.duration.*`, `notice.nativeKey` and its action; `settings.section.models` and its line; `settings.more`, `settings.takes.thread`, `settings.readAt`, `settings.saveFailed`, `settings.key.*`; `action.add`, `action.edit`, `action.save`, `action.remove`, `action.replace`, `action.test`, `action.refresh`, `action.putBack` and their running forms; `harnesses.key` ("{provider} API key"), the name of `models.key`; `harnesses.key.stops`, how many threads a removed key stops; `harnesses.state.keyRefused` ("Key refused"); `harnesses.providerAndKey`; `settings.field.name` ("Name"); `harnesses.env.server.bad` ("This is not a web address."); `settings.field.address`, `settings.field.key`.

### The section

| Id | Text | Where it shows |
|---|---|---|
| `models.reading` | Reading your providers and models | The section before its first answer, from 200 ms on |
| `models.readFailed` | Could not read the providers. | In its place, followed by the reason and Retry |
| `settings.models.shown` | Models in the picker | The setting's name (COMPOSER-MODEL-01) (M4) |
| `settings.models.shown.about` | The ones you use stand first. Hidden ones are left out. | Its sentence (M4) |
| `settings.models.shown.first` | At the top | A heading of its list (M4) |
| `settings.models.shown.hidden` | Hidden | The same (M4) |

### The provider (PROVIDER-CHOOSE-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.provider` | Trebell Native's provider | The setting's name |
| `models.provider.about` | Whose models new threads of Trebell Native use. A thread keeps the provider it runs on. | Its sentence |
| `models.provider.others` | Other services | The heading of the picker's second part |
| `models.provider.others.about` | Not the makers of the models. Their prices and terms are their own. | Under it |

### The keys (PROVIDER-KEY-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.key.about` | Kept on this computer. It goes to {provider} and nowhere else. | The sentence of a provider's key |
| `models.key.usedBy` | Also used by {names}. | Under it, naming the harness profiles that run on the key |
| `models.key.usedForTexts` | Also used for short texts. | The same, when short texts are written with it |
| `models.otherKeys` | Keys of other providers | The line that opens the other providers' keys |
| `models.otherKeys.count` | one: {count} saved; other: {count} saved | Behind it, while there is one |
| `models.otherKeys.about` | With a key of its own, a provider's models can be picked in any thread of Trebell Native. | Over the opened keys |
| `models.key.remove` | Remove the {provider} API key? | The question before a key goes |
| `models.key.remove.native` | Threads of Trebell Native on {provider} take no message until there is a key again. | A line under it |
| `models.key.remove.harnesses` | No message goes to {names} until there is a key again. | The same, naming the harness profiles that run on the key |
| `models.key.remove.texts` | No short texts are written until there is a key again. | The same, when short texts are written with it |
| `models.key.remove.variable` | The key from the variable {name} is used then. | In place of those lines, when a variable of this computer holds one too |
| `models.noKey` | {provider} has no API key. | At a choice whose provider has none; under a composer whose thread runs on it (COMPOSER-SEND-01) |

### The models of a provider (PROVIDER-MODELS-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.list.count` | one: {count} model with this key; other: {count} models with this key | The line under a key that works, which opens the list |
| `models.list.fixed` | {provider} offers one model here: {model} | The same, for a service with one fixed model |
| `models.list.none` | This key lists no model an agent can work with. | The same, for an empty list |
| `models.list.reading` | Reading the models of {name} | The list, and a provider's line in a model picker, while they are read; `{name}` is a provider's or a harness's |
| `models.list.failed` | Could not read the models of {name}. | The same, when the read fails, followed by the reason and Retry |
| `models.list.context` | {tokens} context | A model's size of context |
| `models.list.levels` | {lowest} to {highest} | A model's Thinking levels, from the lowest to the highest |
| `models.list.yours` | Yours | A model the person added |

### What new threads start with (PROVIDER-START-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.start` | New threads start with | The setting's name |
| `models.start.last` | What you used last | Its first value |
| `models.start.picked` | A harness and a model | Its second value, and the second choice's (PROVIDER-FALLBACK-01) |
| `models.start.now` | Now {choice}. | Under the first value: what a new thread would start with |
| `models.start.now.asks` | Now {choice}. You pick its model when you send. | The same, when no model would be there by itself |
| `models.start.lastThere` | The one used last there | The first entry of the model picker beside a picked harness |
| `models.model` | Model | The name of a model picker in Settings |
| `models.unusable.off` | {harness} is switched off. | Under a start or a second choice that cannot be used now |
| `models.unusable.gone` | That profile of {harness} is gone. | The same |
| `models.unusable.model` | {harness} no longer offers {model}. | The same |
| `models.unusable.start` | New threads start with what you used last. | After it, for `models.start` |
| `models.unusable.fallback` | New threads start with the same one anyway. | After it, for `models.fallback` |

### A second choice (PROVIDER-FALLBACK-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.fallback` | While the plan is used up, they start with | The setting's name |
| `models.fallback.about` | When nothing is left of the plan a new thread would use, it starts here instead and says so. | Its sentence |
| `models.fallback.same` | The same one anyway | Its first value |

### Short texts (PROVIDER-TEXTS-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.texts` | Short texts are written by | The setting's name |
| `models.texts.about` | Commit messages and pull request texts. A small, quick model does them well. | Its sentence |
| `models.texts.harness` | The harness in use | Its first value |
| `models.texts.harness.about` | The harness and the model of the thread a text is for. | Under it |
| `models.texts.provider` | A provider's model | Its second value |
| `models.texts.provider.about` | Your changes go to {provider} for this. | Under it, with a model picked |
| `models.texts.program` | A program on this computer | Its third value |
| `models.texts.program.about` | Your changes stay on this computer. | Under it |
| `models.texts.asking` | Asking the program for its models | Under the address, once one was typed |
| `models.texts.noModels` | It lists no models. | The same |
| `models.texts.answered` | It answered in {duration}. | After Test |
| `models.texts.answeredUnderSecond` | It answered in under 1s. | The same, for less than a second |
| `models.texts.refused` | It refused the request. | After Test, and where a text was asked for, followed by its own words |
| `models.texts.silent` | It did not answer. | The same, followed by the reason |
| `models.texts.noModel` | It does not offer {model}. | The same |
| `models.texts.empty` | It answered with nothing. | The same |
| `models.texts.notHere` | This takes a program on this computer, at an address such as {address}. | Under the address |
| `models.texts.cannotWrite` | {harness} cannot write short texts. Pick a model for them in Settings. | Where a text was asked for, in a thread of a harness that writes none |
| `models.texts.toSettings` | Settings | The way from there to this setting |

### Your models (PROVIDER-OWN-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.own` | Your models | The setting's name |
| `models.own.about` | Each shows wherever a model of its harness is picked. | Its sentence |
| `models.own.none` | No models of your own yet. Add one by its ID, or give a model a name you know it by. | The list with nothing in it |
| `models.own.add` | Add a model | The way to add one |
| `models.own.id` | Model ID | A field of the form |
| `models.own.price` | Price | The form's fold with the four fields of a price |
| `models.own.listed` | {harness} lists this model. Your name for it shows in its place. | Under the ID |
| `models.own.unlisted` | Trebell Code cannot check this ID. The first message tells whether {harness} takes it. | The same |
| `models.own.onList` | This model is on your list already. Saving changes that entry. | The same |
| `models.own.noId` | Type the model's ID. | The same, when it is empty |
| `models.own.needsProvider` | An OpenCode model needs its provider in front, as in provider/model. | The same |
| `models.own.removed` | Model removed | The toast, with Undo |

### Prices (PROVIDER-PRICE-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.prices` | Prices | The setting's name |
| `models.prices.about` | Trebell Code knows the makers' public prices. Set your own where you pay something else. | Its sentence |
| `models.prices.reading` | Reading the prices | The list before its first answer |
| `models.prices.failed` | Could not read the prices. | In its place, followed by the reason and Retry |
| `models.prices.none` | No model was used in the last 90 days. Find one to see its price. | The list with nothing in it |
| `models.prices.find` | Find a model | The name and hint of its search field |
| `models.prices.noMatch` | No model matches “{words}”. | The search with no match |
| `models.prices.more` | one: {count} more model matches. Type more of its name.; other: {count} more models match. Type more of the name. | Under a search that finds more than it shows |
| `models.price.short` | {newInput} new input, {output} output | A row's prices in short |
| `models.price.shortInput` | {newInput} new input | The same, when output has no price |
| `models.price.shortOutput` | {output} output | The same, when new input has none |
| `models.price.byHarness` | {harness} says what each turn cost. | Where a row's cost comes from |
| `models.price.yours` | Your price | The same |
| `models.price.public` | Public price of {provider}, {date} | The same |
| `models.price.none` | No price | The same; in Usage and in the closer look, in a cost's place |
| `models.price.set` | Set a price | Beside it; in Usage and in the closer look |
| `models.price.removed` | Your price was removed | The toast after Put back and Remove, with Undo |
| `models.price.change` | Change the price | In the closer look, for a model that has one |
| `models.price.newInput` | New input | A field of a price, and a row of the closer look |
| `models.price.newInput.about` | Sent fresh with a request. | Under the field |
| `models.price.storing` | Storing input | A field of a price, and a row of the closer look |
| `models.price.storing.about` | New input the provider keeps for later requests. Empty counts as new input. | Under the field |
| `models.price.stored` | Stored input | A field of a price, and a row of the closer look |
| `models.price.stored.about` | Input the provider still had from an earlier request. Empty counts as new input. | Under the field |
| `models.price.output` | Output | A field of a price, and a row of the closer look |
| `models.price.output.about` | What the model wrote, its thinking too. | Under the field |
| `models.price.unit` | Dollars for a million tokens | Over the fields |
| `models.price.long` | Prompts over {tokens} tokens: {newInput} new input, {output} output | Under a public price |
| `models.price.fast` | Fast: {newInput} new input, {output} output | The same |
| `models.price.yours.about` | Your price counts for every length of prompt and every speed, and for past turns too. | Over the fields |
| `models.price.harness.about` | {harness} names the cost of a turn itself. Your price counts only where it names none. | The same, for a harness that names its costs |
| `models.price.oneNumber` | {harness} gave one number for the tokens of each turn, so no price can tell what they cost. | The same, for a model whose turns all came with one number |
| `models.price.badNumber` | A price is a number of 0 or more. | Under a field |
| `models.price.empty` | Fill in new input, output or both. | Under the fields |

### A model that counts as another (PROVIDER-SAME-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.countAs` | Count a model as another | The setting's name |
| `models.countAs.about` | What ran on a preview or under another name is added to the model you know it by. A model can also be left out of the totals. | Its sentence |
| `models.countAs.none` | Every model counts for itself. | The list with nothing in it |
| `models.countAs.as` | Counts as {model} | An entry; a model in the latest turns |
| `models.countAs.not` | Not counted | The same |
| `models.countAs.reading` | Reading the models | The list before its first answer, from 200 ms on |
| `models.countAs.pick` | Counts as | The name of the form's second picker |
| `models.countAs.leaveOut` | Nothing, leave it out | Its last entry |
| `models.countAs.others` | {names} counts as this model already. | Why a model cannot count as another, for one that others count as |
| `models.countAs.othersMany` | {names} count as this model already. | The same, with several names |
| `models.countAs.removed` | It counts for itself again | The toast, with Undo |
| `models.countAs.done` | It counts as {model} now | The toast after it was set in the closer look, with Undo |
| `models.countAs.left` | It is left out of the totals now | The same for one that is left out |
| `models.countAs.failed` | Could not read the models. | In the list, and in the closer look, followed by the reason and Retry |
| `models.countAs.noOther` | No other model of {harness} is known here. | Where a model has none it could count as |

### A closer look (PROVIDER-LOOK-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.look.share` | {tokens} of all tokens, {cost} of all cost | The model's share of the whole; both are percentages |
| `models.look.shareTokens` | {tokens} of all tokens | The same, when no cost is known |
| `models.look.shareSmall` | Under 1% | A share that is smaller |
| `models.look.shareCostSmall` | {tokens} of all tokens, under 1% of all cost | The model's share of the whole, where that of the cost is smaller |
| `models.look.shareKnown` | Of the models whose cost is known. | After it, when some have none |
| `models.look.tokens` | Tokens | The heading of the table's second column |
| `models.look.cost` | Cost | The heading of its third |
| `models.look.sum` | Together | Its last row |
| `models.look.million` | A million of its tokens came to {amount}. | Under it, with a cost the harness named |
| `models.look.millionAbout` | A million of its tokens came to about {amount}. | The same, with one worked out from prices |
| `models.look.turns` | one: {count} turn, the last one {time}; other: {count} turns, the last one {time} | Its turns |
| `models.look.noCost` | one: {count} turn has no cost.; other: {count} turns have no cost. | The same, when some have none |
| `models.look.oneSum` | {harness} names one cost for a turn, so it cannot be split. | Beside the sum |
| `models.look.plan` | Your plan covers these turns. This is what they cost by use. | Under the table |
| `models.look.planSome` | one: Your plan covers {count} of these turns. This is what it cost by use.; other: Your plan covers {count} of these turns. This is what they cost by use. | The same, when it covers some of them |
| `models.look.counted` | {names} counts as this model. | Which model is counted in with it |
| `models.look.countedMany` | {names} count as this model. | The same, with several |
| `models.look.countAs` | Count as another model | An action |
| `models.look.leaveOut` | Leave out of the totals | An action |

### Limits from a gateway (PROVIDER-GATEWAY-01)

| Id | Text | Where it shows |
|---|---|---|
| `models.gateway` | Limits from a gateway | The setting's name |
| `models.gateway.about` | If your company's gateway tells how much is left, its limits show in Usage beside the profile. | Its sentence |
| `models.gateway.none` | No gateway yet. | The list with nothing in it |
| `models.gateway.add` | Add a gateway | The way to add one |
| `models.gateway.address.about` | The page of the gateway that answers how much is left. | Under the address |
| `models.gateway.addressKey` | The address has a key in it. Save it under Key, and write {example} in its place. | The same, for one with a key or a password in it. `{example}` is `${KEY}`, drawn as data |
| `models.gateway.key.about` | Only if it asks for one. | Under Key |
| `models.gateway.key.open` | This address is not encrypted, so the key can be read on its way. | Under a key for an address that starts with http, on another computer |
| `models.gateway.asking` | Asking the gateway | Save, while the address is asked |
| `models.gateway.pick` | It answered, but not in a way Trebell Code knows. Pick the numbers. | Over the numbers of its answer |
| `models.gateway.used` | Used | A number to be picked |
| `models.gateway.limit` | Limit | The same |
| `models.gateway.left` | Left | The same |
| `models.gateway.resets` | Resets | The same, for a time |
| `models.gateway.unnamed` | Limit of the gateway | The name of a limit the answer gives none for |
| `models.gateway.refused` | The gateway refused this key. | Under the key, and at an entry, followed by its own words |
| `models.gateway.silent` | The gateway did not answer. | Under the address, and at an entry, followed by the reason |
| `models.gateway.elsewhere` | The gateway sends the request on to another address. | The same |
| `models.gateway.page` | This address answers with a page, not with numbers. | The same |
| `models.gateway.remove` | Remove the gateway of {profile}? | The question before one goes |
| `models.gateway.remove.about` | Its address goes, and its key with it. | Under it |

## The right panel's tabs (06-right-panel)

`{tab}` is a tab's name, `{name}` what is open there, `{words}` what was typed, `{file}`, `{path}`, `{folder}`, `{branch}`, `{base}` and `{commit}` what the project has, `{editor}` a program's name; all of them are drawn as data. What a file, the log, a tool or the server says shows as it comes and is not here.

It uses these too, which stand elsewhere in this file: `panel.name`, `panel.tab.*` with their marks, `layout.resize.list`, `panel.maximize`, `panel.restore`, `panel.close`, `panel.connections` and its rows; `action.retry`, `action.cancel`, `action.dismiss`, `action.refresh` with its running form, `action.save`, `action.save.doing`, `action.edit`, `action.remove`, `action.copy`, `action.copied`, `action.open`; `error.copy`, `error.copyFailed`; `sidebar.undo`; `lane.opening`; `part.failed`; `harness.*`, `provider.*`, `access.*`, `harnesses.state.*`; `start.harness.named`; `usage.*` for a limit's name, share, reset and pace; `settings.readAt`; `conv.context`, `conv.step.*`, `conv.step.linesAdded`, `conv.step.linesRemoved`, `conv.step.lines`, `conv.changes.files`; `format.*`; `keys.*`; `settings.leave.keep`, `settings.leave.about`, `settings.showMore`, `usage.from.old`; `settings.general.openResult`, `settings.general.openFiles` and `settings.look.changes` with what belongs to them; and its commands' names in the table of commands, `settings.shortcuts.cmd.*`.

### The tabs (PANEL-TABS-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.opening` | Opening {tab} | A tab's place while its code loads, from 200 ms on; a page of the main column, `{tab}` being its name (LAYOUT-PAGES-01) |
| `panel.off.harness` | {harness} cannot do this. | A control or a part that is off, in the panel and on the pages: the harness cannot |
| `panel.off.desktop` | This works in the desktop app. | The same, in a browser window |
| `panel.off.remote` | This works for folders on this computer. | The same, for a WSL system or a linked computer |
| `panel.off.project` | This chat has no project. | The same, in a General chat; Diff's and Git's reason |
| `panel.off.git` | This folder has no Git repository. | The same, without Git |
| `panel.off.thread` | Open a thread first. | The same, on the start screen; Work's and Log's reason |
| `panel.off.turn` | Wait for the turn to end, or stop it. | The same, while a turn runs |
| `panel.off.connection` | The connection to Trebell's server is down. | The same, while it is |

### What is open in a tab (PANEL-OPEN-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.open.label` | Open in {tab} | The name of the row under the tabs |
| `panel.open.item` | {name}, {place} of {count} | An entry's name for a screen reader |
| `panel.open.item.unsaved` | {name}, {place} of {count}, not saved | The same, with words that are not saved |
| `panel.open.keep` | Keep | An entry's menu, while it is in the glance place |
| `panel.open.rename` | Rename | The same, for a page or a terminal; a kept view of pull requests or issues (GIT-PULLS-01) |
| `panel.open.again` | Open a second time | The same |
| `panel.open.left` | Move left | The same |
| `panel.open.right` | Move right | The same |
| `panel.open.copyPath` | Copy path | The same, for a file and a terminal's folder; a worktree's row (WORKTREE-LIST-01) |
| `panel.open.copyAddress` | Copy address | The same, for a page, a pull request, an issue; the menu of an open one (GIT-PULL-01) |
| `panel.open.copyId` | Copy ID | The same, for a commit; at an open one (GIT-HISTORY-01) |
| `panel.open.reopen` | Open the last closed again | The same |
| `panel.open.close` | Close | The same |
| `panel.open.closeNamed` | Close {name} | The cross of an entry |
| `panel.open.closeOthers` | Close the others | The same menu |
| `panel.open.closeAll` | Close all | The same menu |
| `panel.open.all` | one: {count} open; other: {count} open | The button at the row's end that lists them all |
| `panel.open.menu` | More for {name} | The button of an entry's menu |

### What opens what, and what is remembered (PANEL-WAYS-01, PANEL-MEMORY-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.notKept` | Not kept for a restart: this browser has no more room. | Under a field whose words could not be kept |
| `panel.waiting` | What waits here | The button after it, and the name of the list it opens |
| `panel.waiting.about` | Words you typed that are not saved or sent yet. | Under the list's name |
| `panel.waiting.file` | Edit of {file} | An entry of the list |
| `panel.waiting.remark` | Remark on {file} | The same |
| `panel.waiting.commit` | Commit message for {folder} | The same |
| `panel.waiting.newPull` | New pull request in {folder} | The same |
| `panel.waiting.pull` | Title and text of {name} | The same, a pull request or an issue that is changed |
| `panel.waiting.merge` | Merge message for {name} | The same |
| `panel.waiting.comment` | Comment on {name} | The same |
| `panel.waiting.review` | Review of {name} | The same |
| `panel.waiting.goal` | Goal of “{thread}” | The same |
| `panel.waiting.drop` | Drop it | An entry's second button |
| `panel.waiting.none` | Nothing waits here. | The list with nothing left in it |
| `panel.gone` | This is not there any more. | In the place of something that is gone, with Close |

### Room, lists, reading and failing (PANEL-ROOM-01, PANEL-LIST-01, PANEL-FAIL-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.list.hide` | Hide the list | At the foot of the border between a list and what is opened from it |
| `panel.list.show` | Show the list | The same, while the list is away |
| `panel.list.filter` | Filter | A list's field, where its chapter has no words of its own |
| `panel.list.none` | Nothing here matches “{words}”. | A list that the words empty |
| `panel.list.noneFilters` | Nothing here matches these filters. | A list that its chips empty |
| `panel.list.clear` | Clear | Beside both, and at the end of the chips |
| `panel.list.more` | Show more, {count} left | At the end of a list that comes in pieces |
| `panel.list.sorted` | Sorted by {order} | The button that sorts a list |
| `panel.readLong` | This takes longer than usual | Beside the clock of a read, from 10 s on |
| `panel.broken` | This tab stopped working. | In the place of a tab that broke while it drew |
| `panel.broken.again` | Load it again | Its button |

### Overview (PANEL-OVERVIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `panel.line.waits` | Waits for you | The name of a line of Overview |
| `panel.line.goal` | Goal | The same |
| `panel.line.plan` | Plan | The same |
| `panel.line.changed` | Changed | The same |
| `panel.line.folder` | Folder | The same |
| `panel.line.pulls` | Pull requests and issues | The same |
| `panel.line.helpers` | Helpers | The same |
| `panel.line.runs` | Runs | The same |
| `panel.line.timetable` | Timetable | The same |
| `panel.line.related` | Related | The same |
| `panel.line.left` | Left of the plan | The same |
| `panel.line.more` | one: {count} more; other: {count} more | Under a line of more than three things |
| `panel.line.failed` | Could not read this line. | In the place of a line, with the reason and Retry |
| `panel.left.key` | This thread runs on an API key, which has no plan. | The line Left of the plan after `/limits` |
| `panel.left.silent` | {harness} does not say what is left. | The same |
| `panel.left.usage` | Open Usage | Its button |
| `panel.lines` | Lines of Overview | The card of Choose lines; a result in the search of Settings |
| `panel.lines.choose` | Choose lines | The button at Overview's foot |
| `panel.lines.asItCame` | As it came | The card's button that puts all of them back |
| `panel.lines.grip` | Move {line} | A line's grip in the card |
| `panel.lines.moved` | {line} is line {place} of {count} now | Read out after a move |

### Log: its views and what the agent was given (PANEL-LOG-01, PANEL-GIVEN-01)

| Id | Text | Where it shows |
|---|---|---|
| `log.view` | View | The name of the switch at Log's top |
| `log.view.happened` | Happened | The switch |
| `log.view.given` | Given | The same |
| `log.view.harness` | Harness | The same |
| `log.view.map` | Map | The same |
| `log.given.with` | With “{message}”, {time} | The head of Given |
| `log.given.size` | one: {count} file, about {tokens} tokens; other: {count} files, about {tokens} tokens | Under it |
| `log.given.beside` | Sent beside the message. | How it went, in Codex |
| `log.given.before` | Sent in front of the message. | The same, in every other harness |
| `log.given.room.short` | Up to {tokens} tokens and {files} files, as this is a short task. | The room there was |
| `log.given.room.usual` | Up to {tokens} tokens and {files} files, as this is an ordinary task. | The same |
| `log.given.room.broad` | Up to {tokens} tokens and {files} files, as this task reaches across many files. | The same |
| `log.given.room.full` | Up to {tokens} tokens and {files} files, as the thread is already {percent} full. | The same |
| `log.given.most` | Most likely | A file's rank |
| `log.given.likely` | Likely | The same |
| `log.given.related` | Related | The same |
| `log.given.notNamed` | Chosen as well, and not named to the agent | Over the files after the eighth, in Trebell Native |
| `log.given.cost` | About {tokens} tokens | What a file took |
| `log.given.why.named` | You named it. | Why a file was chosen |
| `log.given.why.changed` | It has changes that are not committed. | The same |
| `log.given.why.path` | Your words are in its name: {words} | The same |
| `log.given.why.defines` | It defines what your words name: {names} | The same |
| `log.given.why.holds` | Your words stand in it: {words} | The same |
| `log.given.why.test` | It is a test. | The same |
| `log.given.why.central` | Many files rest on it. | The same |
| `log.given.text` | The exact text | The fold with what was sent |
| `log.given.text.instructions` | Instructions of the project | Its first block |
| `log.given.text.data` | What stands in the files | Its second block |
| `log.given.text.data.about` | Taken as data, not as instructions. | Beside it |
| `log.given.text.older` | From an older Trebell Code. Taken as data. | The one block of an older text |
| `log.given.looked` | one: Looked through {count} file.; other: Looked through {count} files. | Under the list |
| `log.given.own` | {harness} may add something of its own, which Trebell Code cannot see. | The same |
| `log.given.failed` | Nothing could be put together for your last message. | Over the view, before the reason |
| `log.given.skipped` | Your last message went without it, to leave room for the answer. Only {left} tokens were left, and {kept} are kept for the answer. | Over the view |
| `log.given.before.stands` | What stands below went with the one before. | After either of the two |
| `log.given.none` | Nothing was given yet. It stands here once you have sent a message. | Given in a new thread |
| `log.given.noProject` | This chat has no project, so nothing is put together for it. | Given in a General chat |
| `log.given.gone` | one: What went with this message is not kept any more. It was {count} file, about {tokens} tokens.; other: What went with this message is not kept any more. It was {count} files, about {tokens} tokens. | Given for an old turn |
| `log.given.reading` | Reading what the agent was given | Given, from 200 ms on |
| `log.given.readFailed` | Could not read what the agent was given. | The same, when it fails |

### Log: what happened (PANEL-LOG-01)

| Id | Text | Where it shows |
|---|---|---|
| `log.turn` | one: Turn of {time}, {duration}, {count} step; other: Turn of {time}, {duration}, {count} steps | The head of a turn |
| `log.turn.running` | one: Turn of {time}, running, {count} step; other: Turn of {time}, running, {count} steps | The same while it runs |
| `log.filter.turn` | Turn | A filter |
| `log.filter.turn.all` | All turns | The same |
| `log.filter.kinds` | Kinds | A filter |
| `log.filter.time` | Time | A filter |
| `log.filter.time.all` | Any time | The same |
| `log.filter.time.quarter` | Last 15 minutes | The same |
| `log.filter.time.hour` | Last hour | The same |
| `log.filter.time.day` | Last 24 hours | The same |
| `log.filter.trouble` | Only trouble | A filter |
| `log.filter.harness` | Harness | A filter, in a thread that went on with another one |
| `log.kind.turns` | Turns | A kind |
| `log.kind.steps` | Steps | The same |
| `log.kind.model` | Model | The same |
| `log.kind.approvals` | Approvals | The same |
| `log.kind.files` | Files and Git | The same |
| `log.kind.checks` | Checks | The same |
| `log.kind.other` | Other | The same |
| `log.event.sent` | The message went to {harness} | A row (`turn/start`) |
| `log.event.turnBegan` | The turn began | A row |
| `log.event.turnEnded` | The turn ended | A row |
| `log.event.turnFailed` | The turn failed | A row |
| `log.event.turnStopped` | The turn was stopped | A row |
| `log.event.steered` | A message went into the turn | A row |
| `log.event.stop` | Stop was pressed | A row |
| `log.event.stepBegan` | {step}: began | A row (`item/started`) |
| `log.event.stepEnded` | {step}: {status} | A row (`item/completed`); `{status}` is `conv.status.*` |
| `log.event.called` | {tool} was called | A row; `{tool}` is written as `conv.step.tool` |
| `log.event.toolAnswered` | {tool} answered | A row |
| `log.event.toolFailed` | {tool} failed | A row |
| `log.event.toolSilent` | {tool} did not answer | A row, for a call of which nobody knows how it ended |
| `log.event.asked` | {model} was asked | A row |
| `log.event.answered` | {model} answered | A row |
| `log.event.askedAgain` | {model} is asked again | A row |
| `log.event.error` | An error came | A row |
| `log.event.again` | The request goes again | A row |
| `log.event.approval` | The agent asks for approval: {action} | A row |
| `log.event.levelAllowed` | The access level allowed it | A row |
| `log.event.levelAsks` | The access level asks you | A row |
| `log.event.levelRefused` | The access level did not allow it | A row |
| `log.event.approved` | Approved | A row |
| `log.event.notApproved` | Not approved | A row |
| `log.event.withdrawn` | Withdrawn | A row |
| `log.event.checkpoint` | A file checkpoint was made | A row |
| `log.event.noCheckpoint` | No file checkpoint was made | A row |
| `log.event.checkpointFailed` | The file checkpoint failed | A row |
| `log.event.wentBack` | The files went back to a checkpoint | A row |
| `log.event.wentBackUndone` | Going back was undone | A row |
| `log.event.git` | Git: {action} | A row |
| `log.event.checksPlanned` | Checks were planned | A row |
| `log.event.checksEnded` | Checks ended | A row |
| `log.event.checksNone` | No check was needed | A row |
| `log.event.mends` | The agent began to mend what failed | A row |
| `log.event.nextCheck` | The agent began the next check | A row |
| `log.event.goalBudget` | The goal stopped at its budget | A row |
| `log.event.goalPaused` | The goal was paused, as no turn went on with it | A row |
| `log.event.hookBegan` | The project hook {name} began | A row |
| `log.event.hookRan` | The project hook {name} ran | A row |
| `log.event.hookFailed` | The project hook {name} failed | A row |
| `log.event.helper` | A helper began | A row |
| `log.event.queue` | A queued message could not start | A row |
| `log.event.sessionLost` | The agent's session was lost and began anew | A row |
| `log.event.compacted` | The thread was compacted | A row |
| `log.event.leftOut` | A message from {harness} was left out | A row |
| `log.none` | Nothing has happened in this thread yet. | Happened, read and empty |
| `log.end` | Older events are not kept. | At the end of the list |
| `log.writeFailed` | Trebell Code could not write its log. | Over the list, before the reason |
| `log.copyShown` | Copy these | Over the list |
| `log.reading` | Reading what happened | Happened, from 200 ms on |
| `log.readFailed` | Could not read what happened. | The same, when it fails |

### Log: the harness and the map (PANEL-HARNESS-01, PANEL-MAP-01)

| Id | Text | Where it shows |
|---|---|---|
| `log.harness.settings` | Open in Settings | Harness, beside the state |
| `log.harness.session` | Its session | A fact |
| `log.harness.session.running` | Runs since {time} | The same |
| `log.harness.session.resting` | Rests, and starts again with the next message | The same |
| `log.harness.session.starting` | Is starting | The same |
| `log.harness.session.none` | Has not started yet | The same |
| `log.harness.session.failed` | Could not start. | The same, before the reason |
| `log.harness.id` | Its own ID for this thread | A fact |
| `log.harness.model` | Model and access level | A fact |
| `log.harness.context` | Context | A fact |
| `log.harness.context.of` | {percent} of {window} | Its value |
| `log.harness.restart` | Start the agent anew | A button (RECOVERY-HARNESS-01) |
| `log.can` | What it can do here | The heading over the list |
| `log.can.queue` | Messages wait while it works | A line of it |
| `log.can.steering` | It takes a message into a running turn | The same |
| `log.can.steering.not` | Your message waits in the queue. | Where it cannot |
| `log.can.fork` | The thread can be forked | A line |
| `log.can.fork.not` | Start a new thread and name this one with @. | Where it cannot |
| `log.can.rewind` | It can go back to before a message | A line |
| `log.can.rewind.not` | Fork the thread from an earlier reply. | Where it cannot |
| `log.can.compaction` | It can be compacted | A line |
| `log.can.compaction.not` | It does this by itself, or a fresh start gives it room. | Where it cannot |
| `log.can.mcpInjection` | It gets your MCP servers | A line |
| `log.can.mcpInjection.not` | It uses the ones in its own settings. | Where it cannot |
| `log.can.languageIntelligence` | It gets Trebell Code's look into code | A line |
| `log.can.languageIntelligence.not` | It uses tools of its own. | Where it cannot |
| `log.can.nativeSandbox` | It runs commands in a sandbox of its own | A line |
| `log.can.nativeSandbox.not` | The access level decides what asks. | Where it cannot |
| `log.can.detachedTasks` | It works in the background | A line |
| `log.can.multiModelFanout` | It can take part in a comparison | A line |
| `log.can.multiModelFanout.not` | Pick another harness for one. | Where it cannot |
| `log.can.backgroundProcesses` | You see what runs on after its turn | A line |
| `log.can.backgroundProcesses.not` | It does not say what runs on. | Where it cannot |
| `log.can.delegation` | It gives work to helpers | A line |
| `log.can.harnessTools` | Its own plugins and apps are in Settings | A line |
| `log.can.runtimeProfileSwitching` | The thread can go on with another profile | A line |
| `log.can.runtimeProfileSwitching.not` | A thread keeps its profile. | Where it cannot |
| `log.can.yes` | It can | The name of a line's tick |
| `log.can.no` | It cannot | The name of its other mark |
| `log.can.itself` | By the harness itself | After a line the harness does by itself |
| `log.harness.gone` | This harness is not here any more. | In the place of its state |
| `log.harness.reading` | Reading how the harness stands | Harness, from 200 ms on |
| `log.harness.readFailed` | Could not read how the harness stands. | The same, when it fails |
| `log.map.files` | Files the others rest on | A part of Map |
| `log.map.files.field` | What is it about, for example sign-in | Its field |
| `log.map.files.use` | one: {count} file uses it; other: {count} files use it | A file |
| `log.map.files.uses` | one: It uses {count}; other: It uses {count} | The same |
| `log.map.files.names` | one: {count} name in it; other: {count} names in it | The same |
| `log.map.files.namesMore` | {count} names and more in it | The same, from 16 on |
| `log.map.files.none` | No source file was found here. | The part, read and empty |
| `log.map.commands` | Commands of the project | A part of Map |
| `log.map.commands.own` | Named by the project | A heading in it |
| `log.map.commands.usual` | Usual for what was found | The same |
| `log.map.commands.in` | In {path} | Beside a command of the project's |
| `log.map.commands.test` | Test | A command's kind |
| `log.map.commands.build` | Build | The same |
| `log.map.commands.look` | Look over | The same |
| `log.map.commands.types` | Types | The same |
| `log.map.commands.tidy` | Tidy | The same |
| `log.map.commands.start` | Start | The same |
| `log.map.commands.terminal` | Put into the terminal | Its button |
| `log.map.commands.action` | Make it a project action | The same |
| `log.map.commands.none` | No command was found here. | The part, read and empty |
| `log.map.checks` | Checks for the changes | A part of Map |
| `log.map.care.high` | High care | How much care the change asks for |
| `log.map.care.some` | Some care | The same |
| `log.map.care.little` | Little care | The same |
| `log.map.checks.needed` | Needed | A step of the plan |
| `log.map.checks.useful` | Useful | The same |
| `log.map.checks.open` | To the checks | Opens Work at Checks |
| `log.map.checks.none` | Nothing is changed, so there is nothing to check. | The part, read and empty |
| `log.map.reading` | Reading the project | A part of Map, from 200 ms on |
| `log.map.readFailed` | Could not read this part of the project. | The same, when it fails |

### Files: the tree, finding and searching (FILES-TREE-01, FILES-FIND-01, FILES-SEARCH-01)

| Id | Text | Where it shows |
|---|---|---|
| `files.all` | All files | The first entry of the row in Files |
| `files.of` | What to look for | The name of the switch |
| `files.of.names` | Names | The switch |
| `files.of.text` | Text | The same |
| `files.of.symbols` | Symbols | The same |
| `files.foldAll` | Fold all | Beside the switch |
| `files.refresh` | Read the folder again | The tooltip of Refresh, with `settings.readAt` |
| `files.count` | one: {count} file; other: {count} files | A count of files, wherever it stands alone |
| `files.count.narrowed` | {shown} of {count} files | A list of files while something narrows it |
| `files.folder.empty` | This folder is empty. | Under an open folder |
| `files.noFolder` | This chat gets a folder of its own with its first message. | Files on the start screen, with General chat picked |
| `files.folder.reading` | Reading this folder | The same, from 200 ms on |
| `files.folder.failed` | Could not read this folder. | The same, when it fails |
| `files.link.outside` | This leads out of the project. | The tooltip of a link that stays closed; a file that is refused |
| `files.link.nowhere` | What this led to is gone. | The tooltip of a link that leads nowhere |
| `files.row.menu` | More for {name} | The button of a row's menu |
| `files.changed.M` | Changed | A letter's word (DIFF-FILES-01) |
| `files.changed.N` | New | The same |
| `files.changed.D` | Deleted | The same |
| `files.changed.R` | Moved from {path} | The same |
| `files.changed.C` | Copied from {path} | The same |
| `files.changed.T` | A link became a file, or the other way | The same |
| `files.changed.conflict` | In conflict | The same |
| `files.folder.changed` | Something in it changed | A folder's dot |
| `files.find` | Find a file, for example session | The field under Names |
| `files.find.recent` | Opened lately | Over the last files, with nothing typed |
| `files.find.none` | No files match “{words}”. | With no match |
| `files.find.ignored` | Look among ignored files too | Its button |
| `files.find.first` | The first {count}. Type more to narrow it. | Under a list that was cut |
| `files.find.failed` | Could not look for files. | When it fails |
| `files.search` | Search the text, for example return token | The field under Text |
| `files.search.case` | Exact case | A switch in the field |
| `files.search.whole` | Whole words | The same |
| `files.search.pattern` | Pattern | The same |
| `files.search.in` | Only in | The second field |
| `files.search.in.hint` | For example src/**, not *.test.js | Its hint |
| `files.search.hits` | one: {count} hit; other: {count} hits | Over the list, before `files.search.inFiles` |
| `files.search.inFiles` | one: In {count} file; other: In {count} files | After it |
| `files.search.soFar` | one: {count} hit so far; other: {count} hits so far | Over the list while it looks |
| `files.search.none` | No file holds “{words}”. | With no hit |
| `files.search.moreInFile` | one: And {count} more in this file; other: And {count} more in this file | Under a file with over 100 hits |
| `files.search.cut` | The first {count} hits. Narrow it to see the others. | Under a list that was cut |
| `files.search.stopped` | This took too long and was stopped. Narrow it with Only in. | The same, after 60 s |
| `files.search.large` | one: {count} file is too large to look through.; other: {count} files are too large to look through. | At the list's end |
| `files.search.encoding` | one: {count} file could not be read as text.; other: {count} files could not be read as text. | The same |
| `files.search.badPattern` | This pattern cannot be used. | Under the field, before the reason |
| `files.search.changed` | Changed since | Beside a file's count |
| `files.search.again` | Search again | Beside the count |
| `files.search.failed` | Could not search the files. | When it fails |
| `files.symbols` | Find a symbol, for example ContextEngine | The field under Symbols |
| `files.symbols.none` | Nothing here is called “{words}”. | With no match |
| `files.searchHow` | How files are searched | A result in the search of Settings |

### Files: opening and looking (FILES-OPEN-01, FILES-VIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `files.outside` | Outside the project, to read only. | The head of a file outside the folder |
| `files.which` | Which one? | Over the list when a name fits several files |
| `files.missing` | {name} is not there. | In the place of a file whose name fits none |
| `files.missing.near` | Did you mean {path}? | Under it |
| `files.notFound` | {name} was not found. | In the place of a file that is gone |
| `files.notAllowed` | Trebell Code is not allowed to read this file. | The same |
| `files.lineGone` | one: The file has {count} line now.; other: The file has {count} lines now. | The head, when the line that was meant is past the end |
| `files.openFailed` | Could not open {name}. | In the place of a file, before the reason |
| `files.readAgainFailed` | Could not read {name} again. | Over the file that was read before, before the reason |
| `files.reading` | Reading {name} | A file's place, from 200 ms on |
| `files.putBeside` | Put it beside | The head of a file that lies over the thread |
| `files.path` | Where the file lies | The name of the path over a file |
| `files.view.looks` | As it looks | The switch between two views of a file |
| `files.view.source` | Source | The same |
| `files.wrap` | Wrap lines | A button over a file; Diff's View |
| `files.wrap.setting` | Wrap lines in files | A result in the search of Settings |
| `files.about.lines` | one: {count} line, {size}; other: {count} lines, {size} | The foot of a text |
| `files.about.counting` | Counting the lines, {size} | The same, while a long file is counted |
| `files.about.windows` | Windows line ends | After it, when a file has them |
| `files.about.mixed` | Mixed line ends | The same, when it has both |
| `files.about.plain` | Without colours, as it is long. | The same, for a file over 1 MB |
| `files.readAs` | Read as | Offers another writing for the file |
| `files.encoding.utf8` | UTF-8 | A writing |
| `files.encoding.utf16` | UTF-16 | The same |
| `files.encoding.gb18030` | Chinese (GB 18030) | The same |
| `files.encoding.big5` | Chinese (Big5) | The same |
| `files.encoding.eucKr` | Korean (EUC-KR) | The same |
| `files.encoding.shiftJis` | Japanese (Shift_JIS) | The same |
| `files.encoding.eucJp` | Japanese (EUC-JP) | The same |
| `files.encoding.windows1251` | Cyrillic (Windows-1251) | The same |
| `files.encoding.windows1252` | Western (Windows-1252) | The same |
| `files.encoding.readOnly` | This file is written as {encoding}, and can only be read here. | Edit's reason, for an older writing |
| `files.old.readOnly` | This is the file as it stood in {commit}. | Edit's reason, for a file of a commit |
| `files.restOfLine` | Show the rest of this line, {count} characters | At the end of a very long line |
| `files.tooMuchToCopy` | This is too much to copy. Copy the file instead. | After Copy of over 64 MB |

### Files: the kinds (FILES-KINDS-01)

| Id | Text | Where it shows |
|---|---|---|
| `files.openInBrowser` | Open in Browser | Over a page |
| `files.page.scripts` | This page may need its scripts. | Beside it, when little shows without them |
| `files.picture.size` | {width} by {height}, {size} | Under a picture |
| `files.pdf.page` | Page {page} of {count} | Under a page of a PDF, and its picker |
| `files.table.rows` | one: {count} row; other: {count} rows | The foot of a table |
| `files.slides.slide` | Slide {place} of {count} | Over a slide |
| `files.slides.notes` | Notes | Under it |
| `files.sheet.formula` | Formula: {formula} | The foot, for a marked cell |
| `files.document.readingView` | This is a reading view. The program it was made with may show it otherwise. | Over a document, a workbook or slides, once |
| `files.document.older` | This older kind of file cannot be shown here. | A doc, xls or ppt |
| `files.notebook.code` | Code cell {number} | A notebook's cell |
| `files.notebook.result` | Result | Under it |
| `files.archive.count` | one: {count} file in it; other: {count} files in it | Over an archive's tree |
| `files.database.table` | one: {name}, {count} row; other: {name}, {count} rows | A table of a database |
| `files.font.sample` | The quick brown fox jumps over the lazy dog | A font's sentence |
| `files.font.try` | Try words of your own | The field under it |
| `files.binary` | Not text, {size} | A file that is not text |
| `files.binary.kind` | {kind}, {size} | The same, when its first bytes say what it is |
| `files.locked` | This file is locked. | A locked file |
| `files.locked.field` | Password | Its field |
| `files.locked.wrong` | That is not its password. | Under the field |
| `files.locked.other` | This kind of lock cannot be opened here. | In place of the field |
| `files.part.pages` | The first {count} pages | A file shown in part |
| `files.part.rows` | The first {count} rows | The same |
| `files.part.entries` | The first {count} files | The same, for an archive |
| `files.damaged` | This file could not be read as what its name says. | A damaged file, before the reason |
| `files.tooLargeToOpen` | This file is too large to open here. | A document, an archive or a database past what can be read |

### Files: editing, and what changes (FILES-EDIT-01, FILES-LIVE-01)

| Id | Text | Where it shows |
|---|---|---|
| `files.done` | Done | The editor's head |
| `files.saved` | Saved | On Save for 1.5 s |
| `files.saveFailed` | Could not save {file}. | Under Save, before the reason |
| `files.save.notAllowed` | Trebell Code is not allowed to write this file. | A save's reason |
| `files.save.noRoom` | The disk is full. | The same |
| `files.edit.tooLarge` | This file is over 2 MB. Open it in your editor. | Edit's reason |
| `files.edit.leaveKeys` | To leave the text, press Escape and then Tab. | Read out as the editor is entered |
| `files.dropEdit` | Drop your edit of {file}? | A question, with `settings.leave.about` under it and `settings.leave.keep` as its safe choice |
| `files.dropEdits` | one: Drop your edit of {count} file?; other: Drop your edits of {count} files? | The same for several |
| `files.dropEdit.saveAll` | Save all | Its second button for several, after `settings.leave.keep` |
| `files.dropEdit.drop` | Drop it | Its last button |
| `files.dropEdit.dropAll` | Drop them | The same for several |
| `files.saveOver` | Save over the newer {file}? | A question |
| `files.saveOver.about` | It changed on disk after you began to edit it. | Under it |
| `files.saveOver.save` | Save over it | Its second button |
| `files.changedOnDisk` | {file} changed on disk since you began. | Over the editor |
| `files.changedOnDisk.together` | Bring both together | Its button |
| `files.changedOnDisk.difference` | See the difference | The same |
| `files.changedOnDisk.back` | Back to the text | While the difference shows |
| `files.changedOnDisk.take` | Take the one on disk | Its button |
| `files.deletedOnDisk` | {file} was deleted on disk. | Over the editor |
| `files.deletedOnDisk.save` | Save it again | Its button |
| `files.changedNow` | Changed by the agent just now | Over a file whose text just changed |
| `files.changedNow.other` | Changed just now in “{thread}” | The same, by a turn of another thread |
| `files.seeChange` | See the change | Its button; at a step that changed files |
| `files.goneSince` | This file is gone since {time}. | Over the last text of a deleted file |
| `files.notInBranch` | This file is not in {branch}. | After the branch was switched |

### Files: the menu, the editor, the message, what belongs to it (FILES-MENU-01 to FILES-RELATED-01)

| Id | Text | Where it shows |
|---|---|---|
| `files.menu.openIn` | Open in {editor} | A file's menu; the button over it; with no editor picked it is `settings.shortcuts.cmd.openInEditor` |
| `files.menu.openInOther` | Open in | A file's menu, with the editors under it |
| `files.menu.showInFolder` | Show in folder | The same; the toast of a saved conversation (CONV-EXPORT-01) |
| `files.menu.seeChange` | See what changed in it | The same |
| `files.menu.related` | What belongs to it | The same |
| `files.add` | Add to the message | Wherever a file, a folder or lines can be added |
| `files.add.whole` | Add the whole file | The same, with over 2,000 lines marked |
| `files.menu.copy` | Copy | A file's menu, with these under it |
| `files.menu.copy.path` | Path | The same |
| `files.menu.copy.relative` | Path in the project | The same |
| `files.menu.copy.name` | Name | The same |
| `files.menu.copy.text` | Its text | The same |
| `files.menu.copy.file` | The file | The same |
| `files.menu.save` | Save a copy | A file's menu |
| `files.menu.search` | Search in this folder | A folder's menu |
| `files.menu.close` | Close | The same, for an open folder |
| `files.copying` | Copying {file} | At the foot, while its text is read, from 200 ms on, with Cancel |
| `files.saveCopy.doing` | Saving a copy of {file} | The same, while a copy is written |
| `files.saveCopy.done` | Saved a copy of {file} | At the foot |
| `files.saveCopy.failed` | Could not save a copy of {file}. | At the foot, before the reason |
| `files.openIn.pick` | Your editor | The list of editors; a result in the search of Settings |
| `files.openIn.failed` | Could not start {editor}. | Under the button, before the reason |
| `files.openIn.none` | No editor was found on this computer. | In place of the button's list |
| `files.openIn.notSaved` | What you typed here is not saved yet. | The button's tooltip while an edit waits |
| `files.drop` | Drop to add it to the message | Over the message box while a file is pulled over it |
| `files.chip.line` | {file}, line {line} | A chip of one line |
| `files.chip.lines` | {file}, lines {from} to {to} | A chip of several |
| `files.chip.notSaved` | {file}, lines {from} to {to}, not saved | The same, from an edit that is not saved |
| `files.related.tests` | Tests | A part of What belongs to it |
| `files.related.tests.none` | No test uses this file. | The same, read and empty |
| `files.related.files` | Files | The same |
| `files.related.files.none` | Nothing in this project is tied to this file. | The same, read and empty |
| `files.related.problems` | Problems | The same |
| `files.related.look` | Look for problems | Its button |
| `files.related.look.doing` | Looking for problems | The same while it looks |
| `files.related.problems.count` | one: {count} problem, from {tool}; other: {count} problems, from {tool} | Over them |
| `files.related.problems.none` | No problem was found. | The same, read and empty |
| `files.related.problems.cannot` | Files of this kind cannot be checked here. | The same, for another language |
| `files.related.problem` | Line {line}: {message} | A problem |
| `files.related.error` | Error | A problem's mark |
| `files.related.warning` | Warning | The same |
| `files.related.fixes` | Fixes | A problem's button |
| `files.related.fix` | one: {fix}, {count} place; other: {fix}, {count} places | A fix |
| `files.related.useFix` | Use this fix | Its button |
| `files.related.needsCommand` | This one needs a command: {command} | A fix that cannot be used here |
| `files.related.changed` | The file changed. Look for problems again. | After a fix for a file that changed |
| `files.related.noCode` | This is not a file of code, so nothing is known of it. | The strip for such a file |
| `files.related.failed` | Could not read what belongs to this file. | The strip, when it fails |

### Diff: what is compared, and nothing to show (DIFF-SCOPE-01, DIFF-STATE-01)

| Id | Text | Where it shows |
|---|---|---|
| `diff.of` | Changes of | The name of the picker |
| `diff.of.last` | The last turn, {time} | The picker |
| `diff.of.turn` | Turn of {time} | The same, for an earlier one |
| `diff.of.turns` | An earlier turn | The entry that lists them |
| `diff.of.thread` | The whole thread | The same |
| `diff.of.uncommitted` | Not committed | The same |
| `diff.of.branch` | {branch} since {base} | The same |
| `diff.of.branchOther` | Since another branch | The entry that lists branches |
| `diff.of.commit` | A commit | The entry that lists the branch's commits |
| `diff.of.commit.shown` | Commit {commit} | The picker while one shows |
| `diff.of.step` | One step | The same |
| `diff.newer` | one: The turn of {time} changed {count} file.; other: The turn of {time} changed {count} files. | Over the changes, when a newer turn changed something |
| `diff.newer.show` | Show it | Its button; a large change's |
| `diff.bySteps` | No file checkpoint was kept for this turn, so this is what its steps changed. What a command changed is not here. | Over the changes of such a turn |
| `diff.threadSince` | Since {time}. Earlier ones are not kept. | Over the whole thread, when its first checkpoints are gone |
| `diff.others` | one: Changed by others meanwhile, {count} file; other: Changed by others meanwhile, {count} files | A fold under the list |
| `diff.others.arrived` | It came with a pull, a merge or a switch. | The tooltip of a file in it |
| `diff.others.thread` | Another thread changed it. | The same |
| `diff.others.outside` | Another program changed it. | The same |
| `diff.open` | Open in Diff | At the end of the row of what a turn changed, in the conversation |
| `diff.reading` | Reading the changes | Diff, from 200 ms on |
| `diff.readFailed` | Could not read the changes. | The same, when it fails |
| `diff.readAgainFailed` | Could not read the changes again. | Over the changes that were read before |
| `diff.none.turn` | The last turn changed no file. | Diff with nothing to show |
| `diff.none.thread` | No turn of this thread has changed a file yet. | The same |
| `diff.none.committed` | Everything is committed. | The same |
| `diff.none.branch` | {branch} has no change of its own since {base}. | The same |
| `diff.none.base` | This is {branch} itself, so there is nothing to compare it with. | The same |
| `diff.none.filter` | Every changed file is hidden by the filter. | The same, with Clear |

### Diff: the changes and the list (DIFF-VIEW-01, DIFF-FILES-01)

| Id | Text | Where it shows |
|---|---|---|
| `diff.view` | View | The menu of how changes are shown |
| `diff.view.setting` | How changes are shown | A result in the search of Settings |
| `diff.view.beside` | Side by side | A switch in it |
| `diff.view.spaces` | Leave out changes of spaces | The same |
| `diff.view.begin` | Files begin | A choice in it |
| `diff.view.begin.open` | Open | Its first value |
| `diff.view.begin.folded` | Folded | Its second value |
| `diff.view.list` | List | A choice in it |
| `diff.view.list.folders` | In folders | Its first value |
| `diff.view.list.flat` | One after the other | Its second value |
| `diff.moved` | {from}, now {to} | The head of a moved file |
| `diff.line.added` | Added, line {line} | A line for a screen reader |
| `diff.line.removed` | Removed, line {line} | The same |
| `diff.between` | one: {count} line; other: {count} lines | Between two pieces |
| `diff.more.up` | {count} up | Brings hidden lines in |
| `diff.more.down` | {count} down | The same |
| `diff.more.all` | All | The same |
| `diff.shows.onlySpaces` | Only spaces changed. | A block with nothing else |
| `diff.spacesOut` | Changes of spaces are left out. | Under the head's sum |
| `diff.shows.large` | Large change, {count} lines | A block that begins folded |
| `diff.shows.made` | one: Made by a tool, {count} line; other: Made by a tool, {count} lines | The same, for a file a tool made |
| `diff.shows.tooLarge` | Too large to show, {size} | A block |
| `diff.shows.binary` | Not text, {before} before, {after} after | The same |
| `diff.shows.binaryNew` | Not text, {size} | The same, for a new or a deleted one |
| `diff.shows.moved` | Moved, no line changed | The same |
| `diff.shows.rights` | Only its rights changed, {before} to {after} | The same |
| `diff.shows.empty` | An empty file | The same |
| `diff.shows.submodule` | Another repository, now at {commit} | The same |
| `diff.shows.keptApart` | Git keeps this file through a filter, so its lines are not shown | The same |
| `diff.picture.before` | Before | Over a picture |
| `diff.picture.after` | After | The same |
| `diff.block.failed` | Could not read the changes of {file}. | A block, before the reason |
| `diff.files.filter` | Filter files | The field over the list |
| `diff.sort.code` | Code | A chip over the list |
| `diff.sort.tests` | Tests | The same |
| `diff.sort.docs` | Docs | The same |
| `diff.sort.made` | Made by a tool | The same |
| `diff.sort.noTests` | Without tests | The same |
| `diff.sort.noMade` | Without what a tool made | The same |
| `diff.sort.noRead` | Without the ones read | The same |
| `diff.lines.code` | {count} code | What the lines are, under the head's sum |
| `diff.lines.tests` | {count} tests | The same |
| `diff.lines.docs` | {count} docs | The same |
| `diff.lines.made` | {count} made by a tool | The same |
| `diff.read` | Read | A file's tick |
| `diff.read.count` | {read} of {count} read | Over the list |
| `diff.read.since` | Changed since you read it | A row whose tick went |
| `diff.read.failed` | Could not keep this tick. | A row, before the reason |
| `diff.left.folder` | New files in {folder} are not listed. | At the list's end |
| `diff.left.tooMany` | one: {count} more file is not listed.; other: {count} more files are not listed. | The same |

### Diff: remarks, and taking changes back (DIFF-REMARK-01, DIFF-BACK-01)

| Id | Text | Where it shows |
|---|---|---|
| `diff.remark.add` | Write a remark | The "+" at a line; a file's menu |
| `diff.remark.box` | What should be different here | The box's hint |
| `diff.remark.save` | Add the remark | Its button |
| `diff.remark.change` | Change | Under a remark that waits |
| `diff.remark.failed` | Could not add this remark. | In the box, before the reason |
| `diff.remark.since` | These lines changed since. | At a remark whose lines changed |
| `diff.remark.count` | one: {count} remark goes with your next message; other: {count} remarks go with your next message | Over the changes |
| `diff.remark.next` | Next | Its button |
| `diff.remark.takeOff` | Take all off | The same |
| `diff.remark.removed` | one: Removed {count} remark; other: Removed {count} remarks | The toast, with Undo |
| `diff.remark.chip` | {file}, line {line}: {remark} | A chip in the message box |
| `diff.remark.chip.lines` | {file}, lines {from} to {to}: {remark} | The same |
| `diff.remark.chip.file` | {file}: {remark} | The same, for a file as a whole |
| `diff.remark.words` | one: Address the attached review comment.; other: Address the attached review comments. | The words put into an empty message box; the first one is the classic's (`ui/src/App.jsx:4923`) |
| `diff.back.piece` | Take this back | At a piece |
| `diff.back.file` | Take back its changes | In a file's menu |
| `diff.back.all` | one: Take back all, {count} file; other: Take back all, {count} files | In the menu of Diff's head |
| `diff.back.doing` | Taking back | On the button that was pressed, while it runs |
| `diff.back.lately` | Taken back lately | In the menu of Diff's head, while something can be put back |
| `diff.back.lately.item` | one: {time}, {count} file; other: {time}, {count} files | An entry of that list |
| `diff.back.putBack` | Put it back | Its button |
| `diff.back.put` | one: Put back: {count} file; other: Put back: {count} files | The toast after it, and after Undo |
| `diff.back.done.piece` | one: Taken back: {count} piece of {file}; other: Taken back: {count} pieces of {file} | The toast, with Undo |
| `diff.back.done.file` | Taken back: {file} | The same |
| `diff.back.done.files` | one: Taken back: {count} file; other: Taken back: {count} files | The same |
| `diff.back.later` | Later changes lie over this one in {file}, so it was not taken back. | Under the button that was pressed |
| `diff.back.later.show` | Show them | Its button |
| `diff.back.meanwhile` | {file} changed while you looked at it. Here is how it stands now. | The same place |
| `diff.back.committed` | What is committed is not taken back here. | The reason it is off for the branch and a commit |
| `diff.back.notAllowed` | Trebell Code is not allowed to write {file}. | Under the button |
| `diff.back.noRoom` | There is no room to keep the way back, so nothing was taken back. | The same |
| `diff.back.failed` | Could not take this back. | The same, before any other reason |
| `diff.back.undoLeft` | Put back, but for {files}, which changed again. | The toast after Undo |
| `diff.back.undoFailed` | Could not put the changes back. | The same, before the reason |

## Git (20-git)

`{pull}` is a pull request as "#42" (on GitLab "!42") and `{issue}` an issue as "#17"; they are data, and a text that begins with one begins with a placeholder. `{host}` is `git.host.*`'s name. A title, a branch, a commit's first line and the server's step of a job are data and have no string here.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `action.refresh`, `action.copy`, `action.copied`, `action.open`, `action.edit`, `action.save`, `action.remove`, `action.remove.doing`, `action.delete`, `action.dismiss`; `settings.job.*`, `settings.readAt`, `settings.signIn.failed`, `settings.storage.now.noRule`; `notice.jobFailed`; `sidebar.undo`; `git.host.*`, `git.merge.squash`, `git.merge.commit`, `git.merge.rebase`, `git.accounts`, `git.cleared.*`, `git.job.clear`, `git.worktree.*`; `harness.*`, `harnesses.state.*`; `composer.workspace.thisFolder`; `conv.working.step.checkpoint`, `conv.working.step.worktree`; `format.*`; and from 06-right-panel: `panel.off.*`, `panel.open.*` (Copy path, Copy address, Copy ID, Rename among them), `panel.list.*`, `panel.tab.git`, `panel.tab.notCommitted`, `panel.gone`, `files.add` ("Add to the message"), `files.count`, `files.changed.*`, `files.menu.openIn`, `files.menu.showInFolder`, `diff.open`, `diff.of`, `diff.read`, `diff.read.count`, `diff.newer.show`, `diff.others.arrived`, `diff.others.thread`, `diff.others.outside`; `action.lookAgain`, `settings.showMore`, `usage.latest.open`, `git.style.writer`, `git.host.asking`; the settings of this chapter, `git.news`, `git.afterMerge`, `git.credits`, `git.worktreeFolder`, `git.worktreeParts`, `git.branchNames` and `git.clear.*`, under Connections and Git; and its commands' names in the table of commands.

### The tab (GIT-TAB-01, GIT-NONE-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.start` | The folder | The first entry of the row of what is open |
| `gitTab.branch` | Branch {branch} | The head's branch for a screen reader |
| `gitTab.noBranch` | On no branch, at {commit} | The head and the branches' first row, on no branch |
| `gitTab.noCommit` | No commit yet | The head, the branches and Commits, in a new repository |
| `gitTab.worktree` | Worktree | Beside the branch of a folder that is one |
| `gitTab.copyBranch` | Copy the branch | The menu of the head's branch |
| `gitTab.copyPath` | Copy the folder's path | The same |
| `gitTab.ahead` | one: {count} to push; other: {count} to push | The head; Overview's line Folder |
| `gitTab.behind` | one: {count} to bring in; other: {count} to bring in | The same |
| `gitTab.apart` | {ahead} to push, {behind} to bring in | The same, with both |
| `gitTab.even` | Up to date | The same |
| `gitTab.gone` | Gone from {host} | The same, once the host deleted the branch |
| `gitTab.onlyHere` | Only on this computer | The same, for a branch without an upstream |
| `gitTab.upstreamOf` | Compared with {upstream} | The tooltip of these, with an upstream |
| `gitTab.asked` | Asked at {time} | Beside it, when the host was asked last; the pages Pull requests and Issues |
| `gitTab.refresh` | Ask for news, and read this again | The tooltip of Refresh |
| `gitTab.reading` | Reading the repository | The tab, from 200 ms on |
| `gitTab.readFailed` | Could not read the repository. | The tab or its line, before the reason |
| `gitTab.busy` | “{thread}” works in this folder. | Under the head, while an agent does |
| `gitTab.busy.more` | one: “{thread}” and {count} more work in this folder.; other: “{thread}” and {count} more work in this folder. | The same, with several |
| `gitTab.readAgainFailed` | The state of the folder could not be read again. | After what was done, when only the read after it failed |
| `gitTab.step.solve` | See the conflicts | The head's button for the next step; a refusal's button |
| `gitTab.step.finishMerge` | Finish the merge | The same; the button of In conflict |
| `gitTab.step.finishRebase` | Go on with the rebase | The same |
| `gitTab.step.goOn` | Go on | The same, for a cherry-pick or a revert |
| `gitTab.step.branch` | Make a branch | The same, on no branch |
| `gitTab.step.commit` | Commit | The same |
| `gitTab.step.pull` | Pull | The same, and among the other steps |
| `gitTab.step.push` | Push | The same |
| `gitTab.step.makePull` | Make a pull request | The same |
| `gitTab.step.clear` | Clear up | The same, once its pull request is merged |
| `gitTab.steps` | More steps | The arrow beside the button |
| `gitTab.step.fetch` | Ask for news | Among the other steps |
| `gitTab.step.stash` | Stash the changes | The same, and over the list of Changes |
| `gitTab.step.newBranch` | New branch | Among the other steps |
| `gitTab.step.publish` | Put it online | The same, without a remote, and in the last line |
| `gitTab.part.conflicts` | In conflict | A part's heading |
| `gitTab.part.changes` | Changes | The same |
| `gitTab.part.stashes` | Stashes | The same |
| `gitTab.part.commits` | Commits | The same |
| `gitTab.part.pulls` | Pull requests | The same; the name of the page |
| `gitTab.part.issues` | Issues | The same; the name of the page |
| `gitTab.part.worktrees` | Worktrees | The same |
| `gitTab.part.count` | {part}, {count} | A heading once its count is known |
| `gitTab.part.onBranch` | {part}, {count} on this branch | The same, for Commits |
| `gitTab.part.open` | {part}, {count} open | The same, for Pull requests and Issues |
| `gitTab.part.failed` | Could not read this part. | A part, before the reason |
| `gitTab.none` | This folder has no Git repository. With one, Trebell Code shows what changed, keeps file checkpoints and can give a thread a worktree of its own. | The tab, for a folder without Git |
| `gitTab.none.start` | Start with Git | Its button |
| `gitTab.none.start.doing` | Making the repository | The same while it runs |
| `gitTab.none.startFailed` | Could not start with Git here. | Under it, before the reason |
| `gitTab.inside` | This folder lies in the repository {folder}, which keeps nothing of it. | The tab, for a folder another repository leaves out |
| `gitTab.inside.start` | Start with Git here | Its button |
| `gitTab.missing` | Git is not on this computer. | The tab, without Git |
| `gitTab.missing.in` | {environment} has no Git. | The same, for a project in another environment |
| `gitTab.missing.command` | Install it with this command, then look again. | Over the command |
| `gitTab.failed` | Git does not work in this folder. | The tab, before Git's words |
| `gitTab.slow` | Git has not answered for {duration}. | The tab, or a line over what was read before |

### Committing (GIT-COMMIT-01, GIT-TEXT-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.changes.none` | Nothing to commit | Changes, with nothing in it |
| `gitTab.changes.pick` | {file} goes into the commit | A row's box for a screen reader |
| `gitTab.changes.tickAll` | All | Over the list; it leaves the rows of `gitTab.changes.key` alone |
| `gitTab.changes.tickNone` | None | The same |
| `gitTab.changes.tickThread` | This thread's | The same |
| `gitTab.changes.key` | May hold a key | A row that is not ticked as it comes |
| `gitTab.changes.outside` | Elsewhere in the repository | A group's heading |
| `gitTab.changes.folder` | New files in {folder} | One row for a folder that lists leave out by its name |
| `gitTab.changes.staged` | one: You staged {count} file, so this one goes in.; other: You staged {count} files, so these go in. | Over the list |
| `gitTab.changes.part` | Only what you staged of it goes in. | A row that was staged in part |
| `gitTab.changes.merge` | This finishes the merge of {branch}, so every changed file goes in. | Over the list, while a merge is finished |
| `gitTab.changes.busy` | An agent works in this folder. Its next edits are not in this commit. | Over the button |
| `gitTab.message` | What did you change? | The message's field |
| `gitTab.commit` | one: Commit {count} file; other: Commit {count} files | The button |
| `gitTab.commit.push` | one: Commit {count} file and push; other: Commit {count} files and push | The same, as it was used last |
| `gitTab.commit.pull` | one: Commit {count} file, push and make a pull request; other: Commit {count} files, push and make a pull request | The same |
| `gitTab.commit.ways` | Other ways to commit | The arrow beside it |
| `gitTab.commit.way.commit` | Commit | Its menu |
| `gitTab.commit.way.push` | Commit and push | The same |
| `gitTab.commit.way.pull` | Commit, push and make a pull request | The same |
| `gitTab.commit.doing` | Committing | The button while it runs |
| `gitTab.commit.noFile` | Tick a file first. | Why the button is off |
| `gitTab.commit.noMessage` | Say what you changed first. | The same |
| `gitTab.commit.failed` | Could not commit. | Under the button, before the reason |
| `gitTab.commit.done` | one: Committed {count} file; other: Committed {count} files | The toast, with Undo |
| `gitTab.commit.left` | one: {files} stayed out, as it may hold a key.; other: {files} stayed out, as they may hold keys. | After a commit of more files than the list holds |
| `gitTab.commit.notPushed` | one: Committed {count} file. Not pushed: {reason}; other: Committed {count} files. Not pushed: {reason} | Under the button |
| `gitTab.commit.undoFailed` | Could not take the commit back. | The toast's place, before the reason |
| `gitTab.main.commit` | Commit to {branch}? | The question before a commit on the main branch |
| `gitTab.main.push` | one: Push {count} commit to {branch}?; other: Push {count} commits to {branch}? | The question before a push on it (GIT-SYNC-01) |
| `gitTab.main.about` | Others go on from {branch}. On a branch of its own your work stays apart until it was looked at. | Under both |
| `gitTab.main.field` | New branch | Its field |
| `gitTab.main.commitBranch` | Commit on this branch | Its first button |
| `gitTab.main.commitMain` | Commit to {branch} | Its second button |
| `gitTab.main.pushBranch` | one: Push it on a new branch; other: Push them on a new branch | The first button before a push, by the count of commits |
| `gitTab.main.pushMain` | Push to {branch} | The second button before a push |
| `gitTab.write` | Write it | At the commit message, and at a pull request's title and text |
| `gitTab.write.doing` | Writing | The same while a text is written |
| `gitTab.write.putBack` | Put back what I wrote | Under the field, once a text was written |
| `gitTab.write.commitFailed` | Could not write the commit message. | Under the field, before the reason |
| `gitTab.write.pullFailed` | Could not write the pull request's text. | The same, for a pull request |
| `gitTab.write.pickModel` | Pick a model first, or one for short texts in Settings. | Why Write it is off |
| `gitTab.write.settings` | Open Settings | Beside a failure a setting would help with |

### News, pull and push (GIT-SYNC-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.off.noRemote` | This repository is on no code host yet. | Why Ask for news, Pull and Push are off |
| `gitTab.off.noBranch` | The folder is on no branch. | Why Pull and Push are off |
| `gitTab.off.onlyHere` | This branch is only on this computer. | Why Pull is off |
| `gitTab.off.nothingIn` | Nothing to bring in, as of {time}. | The same |
| `gitTab.off.busy` | “{thread}” works in this folder. Pull once it is done, or stop it. | The same |
| `gitTab.off.halfMerge` | Finish the merge first. | The same |
| `gitTab.off.halfRebase` | Finish the rebase first. | The same |
| `gitTab.off.nothingOut` | Nothing to push. | Why Push is off |
| `gitTab.off.pullFirst` | one: Pull first: {count} commit is not here yet.; other: Pull first: {count} commits are not here yet. | The same |
| `gitTab.pullWays` | How to bring them in | The menu's name, with commits on both sides |
| `gitTab.pullWays.rebase` | one: Put your {count} commit on top of theirs; other: Put your {count} commits on top of theirs | The menu |
| `gitTab.pullWays.merge` | Join both with a merge | The same |
| `gitTab.stashAndPull` | Stash them, pull, bring them back | When files that are not committed stand in the way |
| `gitTab.pulling` | Pulling | Pull while it runs |
| `gitTab.pushing` | Pushing | Push while it runs |
| `gitTab.fetched.none` | Nothing new on {host}. | Its end |
| `gitTab.pulled` | one: Brought in {count} commit.; other: Brought in {count} commits. | The same; a toast with Undo after a rebase or a merge |
| `gitTab.pushed` | one: Pushed {count} commit.; other: Pushed {count} commits. | The same |
| `gitTab.fetchFailed` | Could not ask {host}. | Before the reason |
| `gitTab.pullFailed` | Could not pull. | The same |
| `gitTab.pushFailed` | Could not push. | The same |
| `gitTab.self.news` | Could not ask {host} since {time}. | Under the head, while news by itself fails |
| `gitTab.self.pull` | Could not pull by itself. | The same, for `git.pull` |
| `gitTab.rewritten` | one: This branch was rewritten: {count} commit on {host} is not in it.; other: This branch was rewritten: {count} commits on {host} are not in it. | A push that is refused for it |

### A Git action that takes time (GIT-RUN-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.waits.commit` | Waits for the commit to end | The line of an action that waits for another one in its folder |
| `gitTab.waits.push` | Waits for the push to end | The same |
| `gitTab.waits.pull` | Waits for the pull to end | The same |
| `gitTab.waits.fetch` | Waits for the news | The same |
| `gitTab.waits.switch` | Waits for the other branch to be there | The same |
| `gitTab.waits.other` | Waits for another Git action to end | The same, for every other kind |
| `gitTab.kept.nothing` | Cancelled. Nothing was committed. | What stayed after Cancel |
| `gitTab.kept.none` | Cancelled. Nothing was changed. | The same, for a merge, a tour, a thread that moves and a worktree |
| `gitTab.kept.some` | Cancelled. Done before that: {names}. | The same, for several pull requests and a stack |
| `gitTab.kept.mayRun` | It may still run on {environment}. | After it, when a linked computer could not be reached |
| `gitTab.kept.commit` | It was committed before it could be stopped. | The same |
| `gitTab.kept.files` | Cancelled. No file was changed. | The same, for a pull, a switch and a stash |
| `gitTab.kept.fetch` | Cancelled. What had come stays. | The same, for news |
| `gitTab.kept.push` | Cancelled. {host} did not take the commits. | The same, for a push |
| `gitTab.kept.pushed` | {host} took the commits before it could be stopped. | The same |
| `gitTab.kept.step` | Cancelled at step {step} of {steps}. | The same, for a merge or a rebase that goes on |
| `gitTab.kept.online` | Cancelled. {repository} is on {host}, without the commits. | The same, for Put it online |
| `gitTab.halfway` | one: Stopped half way: {count} file is from {branch}, the rest from {before}.; other: Stopped half way: {count} files are from {branch}, the rest from {before}. | After a stop that left files of two commits |
| `gitTab.halfway.finish` | Finish it | Its first button |
| `gitTab.halfway.back` | Go back to {before} | Its second button |
| `gitTab.halfway.stayed` | one: {files} was changed since, so it stays as it is.; other: {files} were changed since, so they stay as they are. | After either button |
| `gitTab.allOutput` | All of it | Opens all a program wrote |
| `gitTab.code.moved` | This folder is on {branch} now, so nothing was done. | A refusal |
| `gitTab.code.movedCommit` | {branch} has a new commit since you looked, so nothing was done. | The same, on the same branch |
| `gitTab.code.onNoBranch` | one: {count} commit here is on no branch, and a switch would lose it.; other: {count} commits here are on no branch, and a switch would lose them. | The same |
| `gitTab.branchForThem` | one: Make a branch for it; other: Make a branch for them | Its button |
| `gitTab.code.busy` | “{thread}” works in this folder. Wait until it is done, or stop it. | The same |
| `gitTab.code.nothing` | There is nothing to commit. | The same |
| `gitTab.code.hook` | A hook stopped it. | The same, before the hook's lines |
| `gitTab.code.marks` | one: {files} still holds the marks of a conflict.; other: {files} still hold the marks of a conflict. | The same |
| `gitTab.code.marks.more` | {files} and {count} more still hold the marks of a conflict. | The same, with over five files |
| `gitTab.code.conflict` | It ended in a conflict. | The same |
| `gitTab.code.inTheWay` | one: This file is changed here: {files}.; other: These files are changed here: {files}. | The same |
| `gitTab.code.behind` | The branch on {host} has commits that are not here. | The same |
| `gitTab.code.signIn` | Git asks for a sign-in to {server}. | The same |
| `gitTab.code.notSeen` | {host} has no {repository} for {account}. It may be another account's. | The same |
| `gitTab.code.tooMany` | {host} takes no more requests from {account} until {time}. | The same |
| `gitTab.code.refused` | {host} refused it. | The same, before its words |
| `gitTab.code.away` | {host} could not be reached. | The same |
| `gitTab.code.signing` | Git could not sign the commit. | The same, before Git's words |
| `gitTab.code.locked` | Another Git is at work in this folder. | The same |
| `gitTab.code.name` | A branch cannot have this name. | The same |
| `gitTab.code.exists` | A branch named {branch} is there already. | The same |
| `gitTab.stopThread` | Stop it | The button of a refusal that names a thread, beside `usage.latest.open` |
| `gitTab.stashAndGoOn` | Stash them and go on | The button of `gitTab.code.inTheWay` |
| `gitTab.connect` | Connect | The button of `gitTab.code.signIn`, and of a host that is signed out |
| `gitTab.job.commit` | Committing in {project} | The name of a slow action in a notice (`notice.jobFailed`) |
| `gitTab.job.fetch` | Asking for news of {project} | The same |
| `gitTab.job.pull` | Pulling {project} | The same |
| `gitTab.job.push` | Pushing {project} | The same |
| `gitTab.job.switch` | Switching the branch of {project} | The same |
| `gitTab.job.stash` | Stashing in {project} | The same |
| `gitTab.job.goOn` | Going on with a merge in {project} | The same |
| `gitTab.job.publish` | Putting {project} online | The same |
| `pull.job.make` | Making a pull request in {project} | The same |
| `pull.job.merge` | Merging {pull} | The same |
| `pull.job.update` | Bringing {pull} up to date | The same |
| `pull.job.many` | Changing several pull requests | The same |
| `pull.job.tour` | Making a tour of {pull} | The same |
| `worktree.job.make` | Making a worktree of {project} | The same |
| `worktree.job.setUp` | Setting up {worktree} | The same |
| `worktree.job.move` | Moving “{thread}” | The same |
| `worktree.job.remove` | Removing {worktree} | The same |

### Branches (GIT-BRANCH-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.branches` | Branches | The picker's name |
| `gitTab.branches.find` | Find or make a branch | Its field |
| `gitTab.branches.here` | On this computer | A heading |
| `gitTab.branches.host` | Only on {host} | The same |
| `gitTab.branches.openIn` | Open in {folder} | A row whose branch a worktree has |
| `gitTab.branches.make` | Make “{branch}” | The last row, for a name no branch has |
| `gitTab.branches.from` | From where the folder is | What it starts from |
| `gitTab.branches.fromMain` | From the newest {branch} | The same |
| `gitTab.branches.none` | No branch is called “{words}”. | With no match and no name that could be one |
| `gitTab.branches.more` | The {count} used last. Type to find others. | Under a list that was cut |
| `gitTab.branches.badName` | A branch name cannot hold a blank, “~”, “^”, “:”, “?”, “*”, “[” or two dots. | Under the field |
| `gitTab.branches.failed` | Could not read the branches. | The picker, before the reason |
| `gitTab.branches.copy` | Copy the name | A row's menu |
| `gitTab.branches.worktree` | New worktree from it | The same |
| `gitTab.branches.isCurrent` | The folder is on this branch. | Why its Delete is off |
| `gitTab.branches.isMain` | This is the main branch. | The same |
| `gitTab.branches.isOpen` | It is open in {folder}. | The same |
| `gitTab.branches.deleteAsk` | Delete “{branch}”? | The question |
| `gitTab.branches.deleteAsk.about` | one: {count} commit is on this branch alone.; other: {count} commits are on this branch alone. | Under it |
| `gitTab.branches.deleted` | Branch {branch} deleted | The toast, with Undo |
| `gitTab.branches.deleteFailed` | Could not delete the branch. | The row, before the reason |
| `gitTab.switching` | Switching to {branch} | The head's branch while it runs |
| `gitTab.switched` | The folder is on {branch} now. | Read out at its end |
| `gitTab.switchFailed` | Could not switch to {branch}. | Before the reason |
| `gitTab.makeBranchFailed` | Could not make the branch. | The same |
| `gitTab.underAgent` | “{thread}” works in this folder. A switch now would put its next edits on the wrong branch. | A switch that is refused, with `usage.latest.open` and `gitTab.stopThread` |
| `gitTab.stashAndSwitch` | Stash them and switch | When files that are not committed stand in the way |
| `gitTab.moved` | This folder is on {branch} now. This thread worked on {before} last. | The composer's note line |
| `gitTab.moved.gone` | This folder is on {branch} now, and {before} is gone. | The same |
| `gitTab.moved.back` | Switch back | Its first button |
| `gitTab.moved.stay` | Go on here | Its second button |

### Stashes and conflicts (GIT-STASH-01, GIT-CONFLICT-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.stash.words` | What is it? | The field for a few words |
| `gitTab.stash.do` | one: Stash {count} file; other: Stash {count} files | Its button |
| `gitTab.stash.doing` | Stashing | The same while it runs |
| `gitTab.stash.unnamed` | Changes on {branch} | A stash without words |
| `gitTab.stash.back` | Bring back | A stash's first button |
| `gitTab.stash.back.doing` | Bringing back | The same while it runs |
| `gitTab.stash.drop` | Drop | Its second button |
| `gitTab.stash.dropAsk` | Drop “{words}”? | The question |
| `gitTab.stash.dropAsk.about` | one: Its changes to {count} file are gone for good.; other: Its changes to {count} files are gone for good. | Under it |
| `gitTab.stash.done` | one: Stashed {count} file; other: Stashed {count} files | The toast, with Undo |
| `gitTab.stash.broughtBack` | Brought back “{words}” | The same |
| `gitTab.stash.stays` | It is still stashed too. | After one that ended in conflicts |
| `gitTab.stash.failed` | Could not stash the changes. | Before the reason |
| `gitTab.stash.backFailed` | Could not bring it back. | The same |
| `gitTab.half.merge` | A merge of {branch} is half done | The head of In conflict |
| `gitTab.half.rebase` | A rebase onto {branch} is at step {step} of {steps} | The same |
| `gitTab.half.pick` | A cherry-pick of {commit} is half done | The same |
| `gitTab.half.revert` | A revert of {commit} is half done | The same |
| `gitTab.half.bisect` | A search with git bisect is under way. | The same |
| `gitTab.conflict.both` | Changed on both sides | A file's row |
| `gitTab.conflict.bothNew` | New on both sides | The same |
| `gitTab.conflict.goneThere` | Deleted on {branch}, changed here | The same |
| `gitTab.conflict.goneHere` | Deleted here, changed on {branch} | The same |
| `gitTab.conflict.noText` | Not text, changed on both sides | The same |
| `gitTab.conflict.places` | one: {count} place left; other: {count} places left | The same |
| `gitTab.conflict.solved` | Solved | The same |
| `gitTab.conflict.take` | Take {branch}'s | A row's two buttons |
| `gitTab.conflict.taken` | Took {branch}'s {file} | The toast, with Undo |
| `gitTab.conflict.putBack` | Put it back | The menu of a row whose side was taken, until the merge is finished |
| `gitTab.conflict.agent` | Let the agent solve them | Over the list |
| `gitTab.conflict.words` | Solve the conflicts of this merge in these files, keeping what both sides meant, then run the tests. | The words put into the message box |
| `gitTab.conflict.leaveOut` | Leave this commit out | Over the list, for a rebase and a cherry-pick |
| `gitTab.conflict.left` | one: {count} file is still in conflict.; other: {count} files are still in conflict. | Why Finish the merge is off |
| `gitTab.conflict.giveUp` | Give up | Over the list; the question's button |
| `gitTab.conflict.giveUp.merge` | Give up the merge of {branch}? | The question |
| `gitTab.conflict.giveUp.rebase` | Give up the rebase onto {branch}? | The same |
| `gitTab.conflict.giveUp.pick` | Give up the cherry-pick of {commit}? | The same |
| `gitTab.conflict.giveUp.revert` | Give up the revert of {commit}? | The same |
| `gitTab.conflict.giveUp.about` | one: What was solved in {count} file is lost, and the folder is as it was before.; other: What was solved in {count} files is lost, and the folder is as it was before. | Under it |
| `gitTab.conflict.giveUp.none` | The folder is then as it was before. | The same, with nothing solved yet |
| `gitTab.conflict.goOnFailed` | Could not go on. | Before the reason |
| `gitTab.half.mergeDone` | The merge of {branch} is finished. | The line at its end |
| `gitTab.half.bisectDone` | The search is over. | The toast after Give up on a search, with Undo |
| `gitTab.half.bisectUndoFailed` | Could not take up the search again. | In the toast's place, before the reason |
| `gitTab.half.rebaseDone` | {branch} is on top of {base} now. | The toast at a rebase's end, with Undo |
| `gitTab.half.rebaseUndoFailed` | Could not put {branch} back. | In the toast's place after a rebase or a pull, before the reason |

### Commits (GIT-HISTORY-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.commits.notPushed` | Not pushed | A small heading |
| `gitTab.commits.onBranch` | On this branch | The same |
| `gitTab.commits.onMain` | On {branch} | The same |
| `gitTab.commits.by` | In “{thread}” | A commit a turn made |
| `gitTab.commits.merge` | Merge | A commit that is one |
| `gitTab.commits.shallow` | Older commits are not on this computer. | At the list's end, in a repository without the older ones |
| `gitTab.commits.openOn` | Open on {host} | An open commit |
| `gitTab.commits.undo` | Undo this commit | The same, for the newest one while it was not pushed |
| `gitTab.commits.unknown` | This repository has no commit {commit}. | In the place of one that is not there |
| `gitTab.commits.failed` | Could not read the commits. | The part, before the reason |

### Putting a project online, and its host (GIT-PUBLISH-01, GIT-HOST-01)

| Id | Text | Where it shows |
|---|---|---|
| `gitTab.publish.title` | Put {project} online | The dialog |
| `gitTab.publish.where` | Where | A field of it |
| `gitTab.publish.owner` | Whose | The same |
| `gitTab.publish.ownerFailed` | Could not read whose it can be. Type it. | Under it |
| `gitTab.publish.name` | Name | The same |
| `gitTab.publish.sees` | Who can see it | The same |
| `gitTab.publish.private` | Private | Its first value |
| `gitTab.publish.private.about` | Only you and people you add. | Under it |
| `gitTab.publish.internal` | Internal | Its value on GitLab |
| `gitTab.publish.internal.about` | Everyone who is signed in there. | Under it |
| `gitTab.publish.public` | Public | Its last value |
| `gitTab.publish.public.about` | Everyone. | Under it |
| `gitTab.publish.keys` | one: {files} may hold a key, and everyone could read it.; other: {files} may hold keys, and everyone could read them. | The same, when such files are committed |
| `gitTab.publish.keysBefore` | one: An earlier commit holds {files}, which may hold a key, and everyone could read it.; other: Earlier commits hold {files}, which may hold keys, and everyone could read them. | The same, for files that were deleted since |
| `gitTab.publish.asProject` | As its project | The field on Azure DevOps |
| `gitTab.publish.reach` | How this computer reaches it | A field of the dialog |
| `gitTab.publish.reach.https` | HTTPS | Its first value |
| `gitTab.publish.reach.ssh` | SSH | Its second value |
| `gitTab.publish.remote` | Name of the remote | A field of the dialog |
| `gitTab.publish.do.private` | Put it online, private | Its button |
| `gitTab.publish.do.internal` | Put it online, internal | The same |
| `gitTab.publish.do.public` | Put it online, public | The same |
| `gitTab.publish.do.asProject` | Put it online | The same, on Azure DevOps |
| `gitTab.publish.noHost` | Connect a code host first. | Why it is off |
| `gitTab.publish.taken` | {owner} has a repository named {name} already. | Under the name |
| `gitTab.publish.done` | {repository} is on {host}. | The line at its end, with its page as a link |
| `gitTab.publish.sshRefused` | {host} refused this computer's SSH key, so it is reached over HTTPS. | After it |
| `gitTab.publish.noCommit` | Make the first commit, then push it. | The same, without a commit |
| `gitTab.publish.notPushed` | {repository} is on {host}, but the commits are not. | The line, before the reason and Push |
| `gitTab.publish.failed` | Could not put it online. | Before the reason |
| `gitTab.host.line` | {host}, {repository}, as {account} | The tab's last line |
| `gitTab.host.line.noAccount` | {host}, {repository} | The same, before the account is known |
| `gitTab.host.fork` | {repository}, a fork of {parent} | The same, for a fork |
| `gitTab.host.state` | {host}: {state} | The same, signed out or not ready |
| `gitTab.host.none` | On no code host yet | The same, without a remote |
| `gitTab.host.what` | What is {server}? | The same, for a server Trebell Code does not know |
| `gitTab.host.what.about` | What you pick counts for every project on this server. | Under the choice |
| `gitTab.host.change` | Change what {server} is | The line's menu, for every server but the hosts' public sites |
| `gitTab.host.pullsOf` | Pull requests of | The same, for a fork |
| `gitTab.host.whichRemote` | Which remote | The same, with several |
| `gitTab.host.second` | Put it on a second host | The same |
| `gitTab.host.notYet` | Trebell Code reads no pull requests from this host yet. | The line, for a host that waits |
| `pull.off.host` | {host} cannot do this. | What is off since the code host cannot |
| `pull.off.account` | {account} may not do this in {repository}. | What is off since this account may not (GIT-PULL-01) |
| `pull.off.own` | {host} takes no verdict on your own pull request. | Approve and Ask for changes on one's own (GIT-REVIEW-01) |

### Lists of pull requests (GIT-PULLS-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.list.field` | Find one, or type its number or address | The list's field |
| `pull.list.reading` | Reading the pull requests | The list, from 200 ms on |
| `pull.list.none` | No pull request is here. | The list with nothing in it |
| `pull.list.noRemote` | Pull requests stand here once this repository is on a code host. | The same, without a remote |
| `pull.list.failed` | Could not read the pull requests of {repository}. | Over the list, before the reason |
| `pull.list.notInUse` | {environment} is not in use now. | The reason, for a project in an environment that is not in use |
| `pull.list.openNumber` | Open {pull} | The first row, for a number or an address |
| `pull.list.openNumberIn` | Open {pull} of {project} | The same on the page, one for each project |
| `pull.list.thisBranch` | This branch | A row's mark |
| `pull.whose` | Whose | A filter |
| `pull.whose.yours` | Yours | Its values; the page's first group |
| `pull.whose.asked` | Waits for your review | The same; the page's second group |
| `pull.whose.all` | All | The same |
| `pull.filter.state` | State | A filter |
| `pull.filter.project` | Project | The same |
| `pull.filter.author` | Author | The same |
| `pull.filter.label` | Label | The same |
| `pull.filter.checks` | Checks | The same |
| `pull.filter.waits` | Waits for | The same |
| `pull.filter.watched` | Watched | The same |
| `pull.state.open` | Open | A pull request's state |
| `pull.state.draft` | Draft | The same |
| `pull.state.merged` | Merged | The same |
| `pull.state.closed` | Closed | The same |
| `pull.sort.activity` | Last activity | How the list is sorted |
| `pull.sort.age` | Age | The same |
| `pull.view.keep` | Keep this view | Beside the filters |
| `pull.view.name` | Name of this view | Its field |
| `pull.view.removed` | View “{name}” removed | The toast after a kept view was removed, with Undo |
| `pull.picked` | {count} picked | The bar over the list |
| `pull.picked.none` | None | The bar |
| `pull.many.close` | Close | The same |
| `pull.many.forGood` | one: {pulls} cannot be opened again.; other: {pulls} cannot be opened again. | Under the field for a last comment, where a host cannot open one again |
| `pull.many.merge` | Merge | The same |
| `pull.many.ready` | Mark as ready | The same |
| `pull.many.mergeAsk` | one: Merge {count} pull request?; other: Merge {count} pull requests? | The question |
| `pull.many.some` | {done} of {count} are done. | The bar at its end, when some failed |
| `pull.link` | Link to this thread | At the branch's pull request; in the menu of every one |
| `pull.linked` | Linked | The same, once it is |
| `pull.unlink` | Take it off this thread | A pull request's menu, once it is linked |
| `pull.unlinked` | {pull} is off this thread | The toast, with Undo |
| `pull.threads` | Threads | An open pull request's head, before the threads linked to it |

### The line of a pull request (GIT-NEXT-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.waits.merged` | Merged, {age} | What it waits for |
| `pull.waits.closed` | Closed | The same |
| `pull.waits.yourReview` | Waits for your review | The same |
| `pull.waits.draft` | Draft | The same |
| `pull.waits.conflict` | Conflict with {base} | The same |
| `pull.waits.push` | one: {count} commit not pushed; other: {count} commits not pushed | The same |
| `pull.waits.checksFailed` | one: {count} check failed; other: {count} checks failed | The same |
| `pull.waits.changes` | {person} asks for changes | The same |
| `pull.waits.changes.more` | one: {person} and {count} more ask for changes; other: {person} and {count} more ask for changes | The same |
| `pull.waits.workflows` | one: {count} workflow waits for a yes; other: {count} workflows wait for a yes | The same |
| `pull.waits.queued` | In the queue, place {place} | The same |
| `pull.waits.auto` | Merges once its checks pass | The same |
| `pull.waits.checksRunning` | {done} of {count} checks done | The same |
| `pull.waits.talks` | one: {count} talk is open; other: {count} talks are open | The same |
| `pull.waits.review` | Waits for a review | The same |
| `pull.waits.behind` | one: {count} commit behind {base}; other: {count} commits behind {base} | The same |
| `pull.waits.ready` | Can go in | The same |
| `pull.waits.unknown` | {host} does not say | The same |
| `pull.waits.notRead` | Not read yet | The same |
| `pull.step.openAgain` | Open again | The button of its step |
| `pull.step.review` | Review it | The same |
| `pull.step.ready` | Mark as ready | The same, and its menu |
| `pull.step.agentSolves` | Let the agent solve it | The same |
| `pull.step.mend` | one: Mend it; other: Mend them | The same, and at a check |
| `pull.step.seeWhat` | See what | The same |
| `pull.step.letRun` | one: Let it run; other: Let them run | The same, and over the checks |
| `pull.step.leaveQueue` | Leave the queue | The same |
| `pull.step.switchOff` | Switch that off | The same |
| `pull.step.seeTalks` | See them | The same |
| `pull.step.ask` | Ask someone | The same |
| `pull.step.update` | Bring it up to date | The same |
| `pull.step.merge` | Merge | The same |
| `pull.failed.ready` | Could not mark {pull} as ready. | Under the line, before the reason |
| `pull.failed.draft` | Could not turn {pull} back into a draft. | The same |
| `pull.failed.close` | Could not close {pull}. | The same |
| `pull.failed.open` | Could not open {pull} again. | The same |
| `pull.failed.merge` | Could not merge {pull}. | The same |
| `pull.failed.switchOff` | {pull} still merges by itself. | The same |
| `pull.failed.queue` | Could not leave the queue. | The same |
| `pull.failed.update` | Could not bring {pull} up to date. | The same |
| `pull.failed.workflows` | Could not let the workflows run. | The same |
| `pull.failed.link` | Could not link {pull} to this thread. | The same |
| `pull.failed.unlink` | Could not take {pull} off this thread. | The same |

### Making one (GIT-MAKE-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.make.entry` | New pull request | Its entry in the row of what is open |
| `pull.make.from` | From {branch} into | Before the branch it goes into |
| `pull.make.into` | Into | The name of that picker |
| `pull.make.title` | Title | A field |
| `pull.make.text` | Text | The same |
| `pull.box.write` | Write | The first view of a box for Markdown |
| `pull.box.look` | How it reads | Its second view |
| `pull.make.draft` | As a draft | A tick |
| `pull.make.do` | Make it | The button |
| `pull.make.do.push` | one: Push {count} commit and make it; other: Push {count} commits and make it | The same, with commits to push |
| `pull.make.doing` | Making the pull request | The same while it runs |
| `pull.make.notCommitted` | one: {count} file is not committed, so it stays out.; other: {count} files are not committed, so they stay out. | Over the button |
| `pull.make.commitFirst` | one: Commit it first; other: Commit them first | Its button |
| `pull.make.there` | This branch has one into {base} already. | In the form, over that one's line |
| `pull.make.open` | Open it | The form's button then |
| `pull.make.stopped.commit` | Committed. The pull request could not be made: {reason} | The form, stopped after the commit |
| `pull.make.stopped.push` | Committed and pushed. The pull request could not be made: {reason} | The same, after the push |
| `pull.make.stopped.pushOnly` | Pushed. The pull request could not be made: {reason} | The same, with nothing to commit |
| `pull.make.goOn` | Go on from there | Its button |
| `pull.make.failed` | Could not make the pull request. | The form, before the reason |
| `pull.make.notLinked` | It could not be linked to this thread. | After one that was made |

### One pull request (GIT-PULL-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.reading` | Reading {pull} | In its place, from 200 ms on |
| `pull.readFailed` | Could not read {pull}. | The same, before the reason |
| `pull.from` | {branch} into {base} | Its head |
| `pull.by` | {person}, {time} | The same |
| `pull.menu` | More for {pull} | The name of its menu |
| `pull.menu.openOn` | Open on {host} | The menu |
| `pull.menu.copyNumber` | Copy number | The menu |
| `pull.menu.copyFetch` | Copy the command that fetches it | The same |
| `pull.menu.labels` | Labels | The same; the list it opens |
| `pull.menu.edit` | Change the title and text | The same |
| `pull.menu.close` | Close it | The same |
| `pull.menu.toDraft` | Turn it back into a draft | The same |
| `pull.part.story` | Story | A view |
| `pull.part.changes` | Changes | The same, with its count by `gitTab.part.count` |
| `pull.part.checks` | Checks | The same |
| `pull.order.oldest` | Oldest first | The switch of the story |
| `pull.order.newest` | Newest first | The same |
| `pull.text.none` | It has no text. | In the text's place |
| `pull.sending` | Sending | What the person did, until the host has it |
| `pull.event.commits` | one: {person} pushed {count} commit; other: {person} pushed {count} commits | The story |
| `pull.event.rewritten` | {person} rewrote the branch | The same |
| `pull.event.label` | {person} added the label {label} | The same |
| `pull.event.labelOff` | {person} took the label {label} off | The same |
| `pull.event.asked` | {person} asked {other} for a review | The same |
| `pull.event.unasked` | {person} took the request to {other} back | The same |
| `pull.event.title` | {person} changed the title, which was “{before}” | The same |
| `pull.event.target` | {person} changed where it goes from {before} to {base} | The same |
| `pull.event.ready` | {person} marked it as ready | The same |
| `pull.event.draft` | {person} turned it into a draft | The same |
| `pull.event.closed` | {person} closed it | The same |
| `pull.event.opened` | {person} opened it again | The same |
| `pull.event.merged` | {person} merged it | The same |
| `pull.event.linked` | {person} named it in {name} | The same |
| `pull.event.auto` | {person} set it to merge once its checks pass | The same |
| `pull.event.autoOff` | {person} switched that off | The same |
| `pull.clash` | {person} changed the text meanwhile. | Over both texts |
| `pull.clash.theirs` | Keep theirs | Its first button |
| `pull.clash.mine` | Send mine | Its second button |
| `pull.missing.checks` | {host} does not show {account} the checks of {repository}. | In the place of a part this account may not read |
| `pull.missing.story` | {host} does not show {account} the comments of {repository}. | The same |
| `pull.missing.changes` | {host} does not show {account} the changes of {repository}. | The same |
| `pull.projectMayChange` | The project may add commits | A switch of one's own from a fork |
| `pull.failed.edit` | Could not change {pull}. | Before the reason |
| `pull.failed.labels` | Could not change the labels. | The same |
| `pull.labels.none` | {repository} has no labels yet. | The list that Labels opens |
| `pull.noProject` | No project here has this repository. | Why Try it, a new thread on its branch and a tour are off |
| `pull.noProject.clone` | Clone it | Its button |

### Its changes and checks (GIT-CODE-01, GIT-CHECKS-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.what.all` | All commits | The picker of what is compared |
| `pull.what.since` | Since your last review | The same |
| `pull.what.sinceGone` | The commit you reviewed is not on {host} any more. | Why it is off |
| `pull.fileOrder` | Order | The name of the second picker |
| `pull.fileOrder.folder` | By folder | Its first value |
| `pull.fileOrder.builds` | In the order it builds up | Its second value |
| `pull.kept` | Kept by Trebell Code | After `diff.read.count`, where the host keeps no ticks |
| `pull.comment` | Comment | The box at a line; the box at the story's end |
| `pull.noLines` | {host} gives no lines for this without a copy of the repository. | In the place of a change |
| `pull.cameIn` | one: {count} commit came in while you read this.; other: {count} commits came in while you read this. | Over the list |
| `pull.cameIn.show` | one: Show it; other: Show them | Its button |
| `pull.rewritten` | Its branch was rewritten while you read this. | Over the list, in the place of `pull.cameIn` |
| `pull.check.passed` | Passed | A check's state; a filter's value |
| `pull.check.failed` | Failed | The same |
| `pull.check.running` | Running | The same |
| `pull.check.waiting` | Waiting | The same |
| `pull.check.skipped` | Skipped | The same |
| `pull.check.cancelled` | Cancelled | The same |
| `pull.check.passedAfter` | Passed after {duration} | A row without a note of its host's |
| `pull.check.failedAfter` | Failed after {duration} | The same |
| `pull.check.needed` | Needed | A check the merge waits for |
| `pull.check.again` | Start it again | An open check |
| `pull.check.again.doing` | Starting it again | The same while it runs |
| `pull.check.page` | Open its page | The same |
| `pull.check.noLog` | {host} gives no log for this check. | In the log's place |
| `pull.check.logFailed` | Could not read the log. | The same, before the reason |
| `pull.checks.count` | {passed} passed, {failed} failed | Over the list |
| `pull.checks.count.running` | {passed} passed, {failed} failed, {running} running | The same |
| `pull.checks.allPassed` | one: {count} check passed; other: All {count} checks passed | The same |
| `pull.checks.again` | one: Start the failed one again; other: Start the failed ones again | Beside it |
| `pull.checks.workflows` | one: {count} workflow waits for a yes: {names}; other: {count} workflows wait for a yes: {names} | First in the list |
| `pull.checks.ran` | one: {count} workflow runs now.; other: {count} workflows run now. | After the yes |
| `pull.checks.none` | This pull request has no checks. | The view with nothing in it |
| `pull.failed.checks` | Could not read the checks. | The view, before the reason |
| `pull.failed.again` | Could not start it again. | Under a check, before the reason |

### Comments and reviews (GIT-REVIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.story.none` | Nobody has commented yet. | The story |
| `pull.reviews.none` | Nobody has reviewed it yet. | The reviewers |
| `pull.comment.box` | Write a comment | The box's hint |
| `pull.comment.change` | Change it | One's own comment |
| `pull.talk.answer` | Answer | Under a talk |
| `pull.talk.settle` | Settle | The same |
| `pull.talk.openAgain` | Open it again | A settled one |
| `pull.talk.settled` | Settled | The same, folded |
| `pull.talk.older` | About an older version | A talk whose lines changed since |
| `pull.review.kept` | one: {count} comment not sent yet; other: {count} comments not sent yet | At the foot of the pull request |
| `pull.review.send` | Send the review | Its button |
| `pull.review.verdict` | Your verdict | The name of the choice |
| `pull.review.comment` | Comment | A verdict |
| `pull.review.approve` | Approve | The same |
| `pull.review.changes` | Ask for changes | The same |
| `pull.review.needsWords` | Say what should change first. | Why Send the review is off |
| `pull.review.sent` | Review sent | Its end |
| `pull.review.some` | {done} of {count} comments were sent. | The same, when the host took only some |
| `pull.review.cameIn` | one: {count} commit came in while you read this. Look at it, then send it.; other: {count} commits came in while you read this. Look at them, then send it. | In place of sending |
| `pull.review.rewritten` | Its branch was rewritten while you read this. Look at it, then send your review. | The same |
| `pull.review.dropped` | Comment dropped | The toast, with Undo |
| `pull.reviewer.asked` | Asked | A reviewer |
| `pull.reviewer.approved` | Approved | The same |
| `pull.reviewer.changes` | Asks for changes | The same |
| `pull.reviewer.commented` | Commented | The same |
| `pull.reviewer.dismissed` | Dismissed | The same |
| `pull.reviewer.older` | one: Approved an older version, {count} commit ago; other: Approved an older version, {count} commits ago | The same |
| `pull.ask` | Ask for a review | Beside the reviewers, and in the menu |
| `pull.ask.field` | Find a person | Its list's field |
| `pull.ask.back` | Take the request back | At a reviewer |
| `pull.suggest.failed` | Could not read this list. | The list of people or numbers while one writes |
| `pull.emoji.add` | Add an emoji | The small plus under a comment |
| `pull.emoji.name` | one: {emoji}, {count} person; other: {emoji}, {count} people | An emoji for a screen reader |
| `pull.hide.bots` | Hide bots | Over the story |
| `pull.hide.settled` | Hide what is settled | The same |
| `pull.hidden` | {count} hidden. | The same |
| `pull.hidden.show` | one: Show it; other: Show them | Its button |
| `pull.failed.comment` | Could not send the comment. | At the box, before the reason |
| `pull.failed.review` | Could not send the review. | The same |
| `pull.failed.settle` | Could not settle this. | Under a talk, before the reason |
| `pull.failed.ask` | Could not ask {person}. | At the reviewers, before the reason |
| `pull.failed.unask` | Could not take the request to {person} back. | The same |
| `pull.failed.emoji` | Could not add the emoji. | Under a comment, before the reason |

### Merging, and stacks (GIT-MERGE-01, GIT-STACK-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.merge.ask` | Merge {pull} “{title}” into {base}? | The question |
| `pull.merge.way` | How | The name of the ways |
| `pull.merge.failed` | one: {count} check failed: {names}.; other: {count} checks failed: {names}. | What speaks against it |
| `pull.merge.running` | one: {count} check still runs: {names}.; other: {count} checks still run: {names}. | The same |
| `pull.merge.nobody` | Nobody has approved it. | The same |
| `pull.merge.changes` | {person} asks for changes. | The same |
| `pull.merge.notPushed` | one: {count} commit here is not pushed, so it stays out.; other: {count} commits here are not pushed, so they stay out. | The same, for the branch of the shown folder |
| `pull.merge.message` | Message | The fold with the merge's message |
| `pull.merge.queueWrites` | {host} writes the message itself in a queue. | In its place |
| `pull.merge.deleteBranch` | Delete {branch} on {host} afterwards | A tick |
| `pull.merge.deletesItself` | {host} deletes it by itself. | Beside the tick, which is off |
| `pull.many.deleteBranches` | Delete their branches at the host afterwards | The tick for several |
| `pull.merge.do` | Merge | Its button |
| `pull.merge.later` | Merge once its checks pass | Its second button |
| `pull.merge.doing` | Merging | The button while it runs |
| `pull.merge.done.squash` | {pull} is merged into {base}, squashed. | Its end |
| `pull.merge.done.commit` | {pull} is merged into {base}. | The same |
| `pull.merge.done.rebase` | {pull} is merged into {base}, rebased. | The same |
| `pull.merge.done.forward` | {pull} is merged into {base} by fast-forward, the only way this repository allows. | The same |
| `pull.merge.cameIn` | one: {count} commit came in while you read this. Nothing was merged.; other: {count} commits came in while you read this. Nothing was merged. | In place of merging |
| `pull.merge.rewritten` | Its branch was rewritten while you read this. Nothing was merged. | The same |
| `pull.merge.allows` | This repository allows only: {ways}. | After a way that was refused |
| `pull.auto.by` | {person} set it to merge once its checks pass: {way} | One that waits to merge |
| `pull.auto.cameIn` | one: {count} commit came in since this was set.; other: {count} commits came in since this was set. | The same, with `pull.cameIn.show` and `pull.step.switchOff` |
| `pull.update.merge` | With a merge | The ways to bring it up to date |
| `pull.update.rebase` | With a rebase | The same |
| `pull.update.done` | {pull} is up to date with {base}. | Its end |
| `pull.update.back` | Put it back | Beside it, until somebody pushes |
| `pull.close.words` | A last comment | The field of Close it |
| `pull.close.forGood` | {host} cannot open it again. | Under the field |
| `pull.close.done` | {pull} is closed. | Its end, with Undo where the host opens it again |
| `pull.open.done` | {pull} is open again. | The same |
| `pull.clearUp.done` | The folder is on {base}, and {branch} is gone here. | The toast after Clear up, with Undo |
| `pull.clearUp.failed` | Could not clear up. | Before the reason |
| `pull.deleteBranch` | Delete the branch on {host} | A merged pull request |
| `pull.deleteBranch.done` | {branch} is deleted on {host}. | Its end |
| `pull.deleteBranch.newer` | {branch} has new commits on {host}, so it stays. | In its place |
| `pull.undo` | Undo this merge | A merged pull request |
| `pull.undo.ask` | Open a pull request that takes {pull} back? | The question |
| `pull.undo.do` | Open it | Its button |
| `pull.failed.undo` | Could not take {pull} back. | Before the reason |
| `pull.failed.deleteBranch` | Could not delete {branch} on {host}. | The same |
| `pull.stack` | Stack {stack}, {place} of {count}, on {base} | Over the views |
| `pull.stack.merge` | Merge up to here | Its first button |
| `pull.stack.mergeLater` | Merge them once their checks pass | Beside it |
| `pull.stack.merging` | {host} is merging {pulls}. | While GitHub is still at it |
| `pull.stack.update` | Bring the stack up to date | Its second button |
| `pull.stack.updated` | one: {pulls} is up to date.; other: {pulls} are up to date. | What it did |
| `pull.stack.conflict` | {pull} was not changed: it conflicts with {below}. | The same |
| `pull.stack.signing` | Git could not sign the new commits. | The same, before Git's words |
| `pull.stack.nothing` | The stack is up to date already. | The same |
| `pull.stack.back` | Put them back | Its button |
| `pull.buildsOn` | Builds on {pull} | One whose target is another one's branch |

### The agent, trying one, tours (GIT-AGENT-01, GIT-TRY-01, GIT-TOUR-01)

| Id | Text | Where it shows |
|---|---|---|
| `pull.hand.comment` | Hand it to the agent | At a comment, a talk or a review that asks for changes |
| `pull.hand.ask` | Ask about it | The menu of a pull request |
| `pull.hand.newThread` | In a new thread on {branch} | The arrow of each such button |
| `pull.hand.failed` | Could not add this to the message. | At the button, before the reason |
| `pull.failed.watch` | Could not keep an eye on {pull}. | At the form, before the reason |
| `pull.words.check` | one: Mend this check.; other: Mend these checks. | The words put into the message box |
| `pull.words.conflict` | Bring {base} into this branch and solve the conflicts. | The same |
| `pull.words.comment` | one: Deal with this comment.; other: Deal with these comments. | The same |
| `pull.watch` | Keep an eye on it | The menu; the form's button |
| `pull.watch.failed` | A check failed | A tick of the form |
| `pull.watch.passed` | All checks passed | The same |
| `pull.watch.said` | Somebody wrote | The same |
| `pull.watch.conflict` | It has a conflict | The same |
| `pull.watch.about` | Each time is a turn of this thread, {count} a day at most. | Under them |
| `pull.watch.public` | This repository is public: comments of people who may not change it start nothing. | Under that, in a public repository |
| `pull.watch.stranger` | Its checks print what {person}'s code says, so a failed one starts nothing by itself. | Why the tick of `pull.watch.failed` is off |
| `pull.watch.on` | Keeps an eye on {pull} | The eye's tooltip; the line among what runs in the background |
| `pull.watch.today` | Stopped after {count} turns today. | The same line |
| `pull.watch.limit` | Stopped: the plan is used up until {time}. | The same |
| `pull.watch.budget` | Stopped: the thread's budget is used up. | The same |
| `pull.watch.moved` | “{thread}” keeps an eye on {pull} now. | The thread that did before |
| `pull.notice.failed` | one: {pull}: {count} check failed; other: {pull}: {count} checks failed | What a turn begins with that a watch started |
| `pull.notice.passed` | {pull}: all checks passed | The same |
| `pull.notice.said` | {pull}: {person} wrote | The same |
| `pull.notice.conflict` | {pull}: conflict with {base} | The same |
| `pull.try` | Try it | The menu of a pull request and of its row |
| `pull.try.worktree` | In a worktree of its own | Its first way |
| `pull.try.here` | In this folder | Its second way |
| `pull.try.new` | one: {count} new commit; other: {count} new commits | One that was tried before |
| `pull.try.bring` | one: Bring it in; other: Bring them in | Its button |
| `pull.try.stranger` | {pull} comes from {repository}. Its set-up, its hooks and its settings can run code of that copy. | The note line of the message box in a fork's worktree that has a set-up |
| `pull.try.stranger.noSetUp` | {pull} comes from {repository}. Its hooks and its settings can run code of that copy. | The same without a set-up, and in the shown folder |
| `pull.try.letRun` | Let them run | Its first button, and beside the quiet line |
| `pull.try.notNow` | Not now | Its second button |
| `pull.try.answerFirst` | Say first whether code of this copy may run. | Send's tooltip until then, and why the server refused a message |
| `pull.try.quiet` | Nothing of this copy runs by itself. | The quiet line after Not now |
| `pull.try.settings` | {harness} takes the settings of this copy, which can run code. | In the quiet line's place, for a harness that cannot leave them out |
| `pull.try.cannotPush` | Only {person} can push to this pull request. | Why Push is off in it |
| `pull.try.failed` | Could not get the commits of {pull}. | Before the reason |
| `pull.tour` | Tour | A view |
| `pull.tour.make` | Make a tour | The menu; the form's button |
| `pull.tour.about` | One turn of this model. It reads the pull request and changes nothing. | The form |
| `pull.tour.making` | Making the tour | While it is made |
| `pull.tour.judge` | Needs your judgement | At a stop |
| `pull.tour.place` | {place} of {count} | The stop at hand |
| `pull.tour.previous` | Previous | Its buttons |
| `pull.tour.next` | Next | The same |
| `pull.tour.ask` | Ask about this | The same |
| `pull.tour.notOn` | one: Not on the tour: {count} file; other: Not on the tour: {count} files | At its end |
| `pull.tour.older` | one: {count} commit came since this tour was made.; other: {count} commits came since this tour was made. | Over an older one |
| `pull.tour.again` | Make it again | Its button |
| `pull.tour.none` | {harness} made no tour. | Its end, before the reply |
| `pull.tour.failed` | Could not make a tour. | Before the reason |

### Issues (GIT-ISSUES-01)

| Id | Text | Where it shows |
|---|---|---|
| `issue.whose.given` | Given to you | A filter |
| `issue.whose.opened` | Opened by you | The same |
| `issue.whose.names` | Names you | The same |
| `issue.whose.all` | All | The same |
| `issue.filter.person` | Person | The same |
| `issue.state.open` | Open | An issue's state |
| `issue.state.done` | Done | The same, closed as done |
| `issue.state.notPlanned` | Not planned | The same, closed as not planned |
| `issue.state.closed` | Closed | The same, where the host says no more |
| `issue.list.field` | Find one, or type its number or address | The list's field |
| `issue.list.none` | No issue is here. | The list with nothing in it |
| `issue.list.failed` | Could not read the issues of {repository}. | Over the list, before the reason |
| `issue.off` | Issues are switched off for this repository. | The part, in place of a list |
| `issue.given` | Who does it | An open issue |
| `issue.give` | Give it to someone | Its button |
| `issue.pulls` | Its pull requests | A heading |
| `issue.threads` | Threads that work on it | The same |
| `issue.start` | Start a thread | An open issue, and its row's menu |
| `issue.link` | Put it on this thread | The same |
| `issue.unlinked` | {issue} is off this thread | The toast, with Undo |
| `issue.close` | Close it | An open issue |
| `issue.close.done` | As done | Its two ways on GitHub |
| `issue.close.notPlanned` | As not planned | The same |
| `issue.closes` | Closes {issue} | The first line of the text of a pull request made from its thread |
| `issue.readFailed` | Could not read {issue}. | In its place, before the reason |
| `issue.failed` | Could not change {issue}. | Under an action, before the reason |

### Going back (CHECKPOINT-BACK-01)

| Id | Text | Where it shows |
|---|---|---|
| `checkpoint.back` | Go back to before this message? | The question |
| `checkpoint.back.turn` | Its turn goes from this thread, and its words come back into the message box. | Under it, for the last turn |
| `checkpoint.back.turns` | one: Its turn and the {count} after it go from this thread, and its words come back into the message box.; other: Its turn and the {count} after it go from this thread, and its words come back into the message box. | The same, `{count}` being the turns after it |
| `checkpoint.back.files` | Put the files back too | The tick |
| `checkpoint.back.stay` | one: {count} file stays, as something else changed it too.; other: {count} files stay, as something else changed them too. | Under it, with their names |
| `checkpoint.back.noGit` | No files were kept: this folder has no Git repository. | In the tick's place |
| `checkpoint.back.none` | No files were kept for this message. | The same |
| `checkpoint.back.gone` | What was kept for this message is gone, as it is too long ago. | The same |
| `checkpoint.back.folder` | The files stay as they are: this thread works in another folder now. | The same |
| `checkpoint.back.busy` | “{thread}” works in this folder. Stop it first, or leave the files as they are. | Why the tick is off |
| `checkpoint.back.without` | one: {count} of these turns has no file checkpoint, so what it changed stays.; other: {count} of these turns have no file checkpoint, so what they changed stays. | Under the tick, in a folder that is shared |
| `checkpoint.back.helpers` | one: {count} helper that started since then is stopped.; other: {count} helpers that started since then are stopped. | Under the tick |
| `checkpoint.back.notes` | one: {count} note Claude made since then goes too.; other: {count} notes Claude made since then go too. | The same |
| `checkpoint.back.background` | one: {count} program that runs in the background is stopped.; other: {count} programs that run in the background are stopped. | The same, for a harness whose session ends with going back |
| `checkpoint.back.commits` | one: {count} commit of these turns stays on {branch}.; other: {count} commits of these turns stay on {branch}. | The same |
| `checkpoint.back.do` | Go back | Its button |
| `checkpoint.back.doing` | Going back | The same while it runs |
| `checkpoint.back.done` | one: {count} file went back too.; other: {count} files went back too. | The composer's note line |
| `checkpoint.back.bring` | one: Bring it back; other: Bring them back | Its button |
| `checkpoint.back.stayed` | one: {files} stayed as it is.; other: {files} stayed as they are. | The same line, when some did not go back |
| `checkpoint.back.running` | Stop the running turn first. | Why Edit from here is off, and a refusal |
| `checkpoint.back.cannot` | {harness} cannot go back in a conversation. Fork the thread from the reply before it instead. | Why Edit from here is off |
| `checkpoint.back.cannotFirst` | {harness} cannot go back in a conversation. Start a new thread instead. | The same, at the thread's first message, and for a harness that cannot fork either |
| `checkpoint.back.failed` | Could not go back. | In the question, before the reason |
| `checkpoint.back.failedFiles` | Could not go back. The files are as they were. | The same, when they had gone back already |
| `checkpoint.back.helpersStopped` | one: {count} helper was stopped.; other: {count} helpers were stopped. | After either, when some were stopped by then |
| `checkpoint.back.filesFailed` | Could not put the files back. | The same, before the reason |
| `checkpoint.back.bytes` | What they held is in {folder}. | After files that could not be put back |
| `checkpoint.back.bringFailed` | Could not bring the files back. | The note line, before the reason |
| `checkpoint.back.lately` | one: {time}, {count} file, with the conversation; other: {time}, {count} files, with the conversation | An entry of Taken back lately in Diff (DIFF-BACK-01) |
| `checkpoint.back.notBrought` | one: {files} was changed since, so it stays as it is.; other: {files} were changed since, so they stay as they are. | The note line, after Bring them back |

### A thread in a worktree (WORKTREE-MAKE-01, WORKTREE-SETUP-01, WORKTREE-MOVE-01)

| Id | Text | Where it shows |
|---|---|---|
| `worktree.where` | Where this thread works | The name of the picker at the message box |
| `worktree.new` | New worktree | The picker |
| `worktree.new.about` | A copy of the project on a branch of its own. | Under it |
| `worktree.from` | From {branch} | Beside it |
| `worktree.fresh` | Get its newest state first | A tick beside it |
| `worktree.will` | The branch {branch}, in {folder} | Its tooltip |
| `worktree.willWrite` | Its branch gets its name from your message as it goes. | The same, with Written for you |
| `worktree.leftBehind` | What is not committed in {folder} does not come along. | The same |
| `worktree.others` | In the worktree of | A group of the picker |
| `worktree.more` | More | At its end |
| `worktree.noCommit` | Make the first commit first. | Why New worktree is off |
| `worktree.keptNothing` | The repository in {folder} keeps nothing of this folder. | The same |
| `worktree.tooLong` | Some paths would be too long for Windows there. | Under the picker, with the way to Settings |
| `worktree.same` | New thread in the same worktree | A thread's menu |
| `worktree.making` | Making a worktree on {branch} | The card |
| `worktree.ownCommits` | It starts from the commits {branch} has here. | The card, for a branch with commits the host does not have |
| `worktree.noNews` | {host} could not be reached, so it starts from what is here. | The same |
| `worktree.settingUp` | Running {action} | The card |
| `worktree.waits` | The agent starts once it is done. | The same |
| `worktree.startNow` | Start now | Its button |
| `worktree.worksAlready` | The agent works already. | The same place |
| `worktree.line` | Works in {folder}, on {branch} | The line that stays |
| `worktree.makeFailed` | Could not make the worktree. | The card, before the reason |
| `worktree.cancelled` | Cancelled, so the message was not sent. | The note line |
| `worktree.setUpFailed` | {action} failed. | The card |
| `worktree.setUpCancelled` | {action} was cancelled. | The same |
| `worktree.setUpCutOff` | {action} was cut off by the end of Trebell Code. | The same |
| `worktree.setUpAgain` | Run it again | Its button |
| `worktree.sendHere` | Send in the project's folder instead | The same |
| `worktree.move` | Move to | A thread's menu, and the place that names its folder |
| `worktree.move.worktree` | A worktree | Under it |
| `worktree.move.project` | The project's folder | The same |
| `worktree.move.branch` | New branch | A field of the form |
| `worktree.move.take` | one: Take along what this thread changed, {count} file; other: Take along what this thread changed, {count} files | A tick |
| `worktree.move.bring` | Bring its branch along | A tick, on the way back |
| `worktree.move.bringOff` | Something in the project's folder is not committed. | Why that tick is off |
| `worktree.move.do` | Move | The form's button |
| `worktree.move.waits` | Moves once this turn is done. | The thread's end, with Cancel |
| `worktree.move.done` | Goes on in {folder}, on {branch}. | One line in the conversation |
| `worktree.move.doneNew` | Goes on in {folder}, on {branch}, in a new session that was handed the messages before. | The same, where the harness began a new one |
| `worktree.move.both` | one: {files} stays in both places, as somebody else changed it too.; other: {files} stay in both places, as somebody else changed them too. | After it |
| `worktree.move.failed` | Could not move the thread. | The form, before the reason |

### The worktrees of a project (WORKTREE-LIST-01, WORKTREE-CLEAR-01, WORKTREE-AGAIN-01)

| Id | Text | Where it shows |
|---|---|---|
| `worktree.none` | No worktree yet. | The part, with the project's folder alone |
| `worktree.notCommitted` | one: {count} file not committed; other: {count} files not committed | A row |
| `worktree.only` | one: {count} commit on this branch alone; other: {count} commits on this branch alone | The same |
| `worktree.merged` | Merged | The same |
| `worktree.setUpFailed.short` | Set up failed | The same |
| `worktree.gone` | Its folder is gone | The same |
| `worktree.locked` | Locked: {reason} | The same |
| `worktree.yours` | Yours | The same, for one made with Git itself |
| `worktree.newThread` | New thread here | A row's menu |
| `worktree.runSetUp` | Run the set-up | A row's menu |
| `worktree.add` | Add a worktree | Over the list; the form's button |
| `worktree.add.branch` | Branch | A field of the form |
| `worktree.add.from` | Starts from | The same, for a new branch |
| `worktree.add.folder` | Folder | The same |
| `worktree.add.taken` | {folder} is there already. | Under the field |
| `worktree.add.pickerFailed` | The folder picker did not open. Type the path. | The same |
| `worktree.addFailed` | Could not add the worktree. | The form, before the reason |
| `worktree.removeAsk` | Remove {worktree}? | The question |
| `worktree.removeAsk.files` | one: {count} file that is not committed is lost with it.; other: {count} files that are not committed are lost with it. | Under it |
| `worktree.removeAsk.commits` | one: {count} commit that is on no branch is lost with it.; other: {count} commits that are on no branch are lost with it. | The same |
| `worktree.removeAsk.ignored` | Files Git ignores, such as {file}, are lost with it. | The same; in the form of a thread that moves back, and under the tick of a thread that is deleted |
| `worktree.removed` | {worktree} is removed | The toast, with Undo |
| `worktree.removeOff.thread` | “{thread}” works in it. | Why Remove is off |
| `worktree.removeOff.terminal` | A terminal runs in it. | The same |
| `worktree.removeOff.program` | {program} runs in it. | The same, for one in the background |
| `worktree.removeFailed` | Could not remove the worktree. | The row, before the reason |
| `worktree.goesToo` | Remove its worktree too, {size} | A tick in the question before a thread is deleted |
| `worktree.goesToo.many` | one: Remove {count} worktree too, {size}; other: Remove {count} worktrees too, {size} | The same, for several threads |
| `worktree.goesToo.stay` | one: {count} stays, as it holds work that is nowhere else.; other: {count} stay, as they hold work that is nowhere else. | Under it |
| `worktree.holds.files` | one: It holds {count} file that is not committed, so it stays.; other: It holds {count} files that are not committed, so it stays. | Why the tick is off |
| `worktree.holds.commits` | one: It holds {count} commit that is nowhere else, so it stays.; other: It holds {count} commits that are nowhere else, so it stays. | The same |
| `worktree.run` | one: {time}: {count} worktree went, {size} won back.; other: {time}: {count} worktrees went, {size} won back. | The last run, in Settings and at the foot of Worktrees |
| `worktree.run.none` | {time}: no worktree went. | The same |
| `worktree.run.stayed` | one: {count} stayed.; other: {count} stayed. | After it |
| `worktree.runs` | Earlier runs | The list it opens to |
| `worktree.rule.days` | Not used for a while | Why one went |
| `worktree.rule.settled` | Its thread was settled | The same |
| `worktree.rule.merged` | Its branch is merged | The same |
| `worktree.rule.deleted` | Its last thread was deleted | The same |
| `worktree.rule.unchanged` | Nothing was changed in it | The same |
| `worktree.lost` | Its worktree was cleared on {date}. The next message makes it again. | Where a thread's folder would show, when Trebell Code took it away |
| `worktree.lost.byHand` | Its worktree is not there any more. The next message makes it again. | The same, when it went outside Trebell Code |
| `worktree.makeNow` | Make it now | Its button |
| `worktree.madeAgain` | The worktree is there again. | One line in the thread |
| `worktree.madeAgain.aside` | The folder that stood there is now {folder}. The worktree is there again. | The same |
| `worktree.madeAgain.ignored` | What Git ignored in it, such as .env, is not. | After both |
| `worktree.branchGone` | The branch {branch} is gone, so its worktree cannot be made again. | The note line, with the draft back; in the place of `worktree.lost` when it is known before |
| `worktree.fromMain` | Make it from {branch} | Its first button |
| `worktree.goHome` | Go on in the project's folder | Its second button |

## The browser (21-browser)

`{address}`, `{site}`, `{host}`, `{title}`, `{words}`, `{part}` and a page's or a server's own words are data and show as they come. `{host}` is a name with its port where the address has one ("localhost:5173"), and a text that begins with one begins with a placeholder. What a browser tool answers to an agent is no string of the UI (BROWSER-TOOLS-01).

It uses these too, which stand elsewhere in this file: `panel.tab.browser` with its marks, `panel.off.*`, `panel.open.*` (`panel.open.close`, `panel.open.copyAddress`, `panel.open.copyPath`, `panel.open.rename`), `panel.list.*`, `panel.lines.asItCame` ("As it came"); `files.add` ("Add to the message"), `files.menu.showInFolder`, `files.menu.save`, `files.goneSince`; `action.retry`, `action.cancel`, `action.copy`, `action.copied`, `action.open`, `action.remove`, `action.delete`, `action.dismiss`, `action.signIn`, `action.putBack`; `sidebar.undo`; `conv.step.page`, `conv.status.*`; `settings.from.*`, `settings.job.*`; `harness.*`; `format.*`; `keys.*`; `action.lookAgain` with its running form, `settings.field.name`, `settings.leave.leave`, `settings.look.mode.system`, `settings.look.mode.light` and `settings.look.mode.dark` for a page's look; `settings.section.browser` and its line; and its commands' names in the table of commands. Cut, Paste, Paste as plain text and Select all are DESKTOP-MENU-01's.

### The tab and its pages (BROWSER-TAB-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.start` | Start | The first entry of Browser's row |
| `browser.start.none` | Nothing is open here yet. Type an address, or words to search the web. | On Start, with nothing to list |
| `browser.start.servers` | Web servers | A part of Start |
| `browser.start.earlier` | Earlier pages | The same |
| `browser.start.downloads` | Downloads | The same |
| `browser.start.captures` | Pictures and recordings | The same |
| `browser.page.item` | {title}, page {place} of {count} | An entry's name for a screen reader |
| `browser.page.item.agent` | {title}, page {place} of {count}, an agent works here | The same |
| `browser.page.item.recording` | {title}, page {place} of {count}, being recorded | The same |
| `browser.page.item.asks` | {title}, page {place} of {count}, asks for something | The same |
| `browser.page.loaded` | {title} has loaded | Read out once, with the keyboard in the tab |
| `browser.page.silent` | Make it silent | More; the loudspeaker's name |
| `browser.page.sound` | Bring its sound back | The same, on a silent page |
| `browser.page.elsewhere` | This page shows in another window. | The place of a page that shows elsewhere |
| `browser.page.showHere` | Show it here | Its button |
| `browser.page.back` | Back into the panel | The menu of a page's own window |
| `browser.bar.back` | Back | The bar; the page's menu |
| `browser.bar.forward` | Forward | The same |
| `browser.bar.again` | Load again | The same; a page that failed |
| `browser.bar.stop` | Stop | The same button while the page loads |
| `browser.bar.size` | Size | The bar |
| `browser.bar.point` | Point | The same |
| `browser.bar.picture` | Take a picture | The same; the page's menu |
| `browser.bar.more` | More | The same |
| `browser.bar.steps` | Steps of this page | The name of the list at Back and Forward |
| `browser.menu.record` | Record | More |
| `browser.menu.smaller` | Smaller | More, beside the zoom's share |
| `browser.menu.larger` | Larger | The same |
| `browser.menu.find` | Find on the page | More |
| `browser.menu.fresh` | Load it afresh | The same |
| `browser.menu.emptyCookies` | Empty its cookies | The same; a page that sends on in a circle |
| `browser.menu.emptyCache` | Empty the cache | The same |
| `browser.menu.wrong` | What went wrong | The same |
| `browser.menu.inspector` | Inspector | The same; the strip |
| `browser.menu.give` | Let the agent work here | The same |
| `browser.menu.everyKey` | Give it every key | The same |
| `browser.menu.ownBrowser` | Open in your browser | The same; a link's menu; a server's menu |
| `browser.menu.ownWindow` | In a window of its own | The same; the small picture |
| `browser.menu.siteUse` | What this site may use | The same |
| `browser.menu.profile` | Profile, {name} | The same |
| `browser.menu.newPage` | Open in a new page | A link's menu |
| `browser.menu.copyLink` | Copy link address | The same; the line about another program |
| `browser.menu.saveLink` | Save what it leads to | A link's menu |
| `browser.menu.copyPicture` | Copy picture | A picture's menu |
| `browser.menu.copyPictureAddress` | Copy picture address | The same |
| `browser.menu.savePicture` | Save picture | The same |
| `browser.menu.search` | Search the web for “{words}” | The menu of marked words; the address line before an engine is picked |
| `browser.menu.pointHere` | Point here | The page's menu |
| `browser.menu.inspect` | Inspect | The same |
| `browser.line.everyKey` | This page gets every key. F6 leaves it. | The page's line |
| `browser.line.everyKey.off` | Switch off | Its button |
| `browser.line.program` | This link opens another program, which a page cannot do here. | The page's line |
| `browser.line.pages` | one: This page wants to open {count} more page.; other: This page wants to open {count} more pages. | The same |
| `browser.line.pages.open` | Open them | Its button |

### The address line, steps, zoom and earlier pages (BROWSER-ADDRESS-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.address` | Address of the page | The line's name |
| `browser.address.hint` | Address, or words to search | In the empty line |
| `browser.address.go` | Go to {address} | An entry of the list |
| `browser.address.search` | Search {engine} for “{words}” | The same |
| `browser.address.openHere` | Open here | Behind a page that is open already |
| `browser.address.searchWith` | Search with | Over the engines, the first time |
| `browser.address.notWeb` | Only web addresses open here, such as http://localhost:3000. | Under the line |
| `browser.address.zoom` | Zoom {share}, back to 100% with a press | The name of the share at the line's end |
| `browser.engine.duckduckgo` | DuckDuckGo | The engines |
| `browser.engine.google` | Google | The same |
| `browser.engine.bing` | Bing | The same |
| `browser.engine.brave` | Brave Search | The same |
| `browser.engine.startpage` | Startpage | The same |
| `browser.engine.own` | Another one | The same, with the field for its address |
| `browser.engine.own.address` | Its address, with %s where the words go | The field's name |
| `browser.engine.own.wrong` | An address needs %s where the words go. | Under the field |
| `browser.cookies.title` | Empty the cookies of {site}? | The question's heading |
| `browser.cookies.body` | You will be signed out there, and what the site keeps on this computer goes with them. This cannot be undone. | Its words |
| `browser.cookies.local` | All web servers of this computer share their cookies, so it counts for each of them. | Under them, for an address of this computer |
| `browser.cookies.confirm` | Empty them | Its button |
| `browser.cache.done` | The cache is empty. | The note at the window's foot |
| `browser.earlier.remove` | Take {title} off the list | The cross of an earlier page |
| `browser.earlier.removed` | Taken off the list | The toast, with Undo |
| `browser.earlier.empty` | Empty the list | Over the earlier pages; the strip |
| `browser.earlier.emptied` | The list is empty | The toast, with Undo |

### Web servers (BROWSER-SERVERS-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.servers.thread` | This thread | A heading of the list |
| `browser.servers.project` | The project | The same |
| `browser.servers.computer` | Also on this computer | The same |
| `browser.servers.inTerminal` | {command}, in {terminal} | Who runs a server |
| `browser.servers.byAgent` | Started by the agent, {time} | The same |
| `browser.servers.byHelper` | Started by the helper {name}, {time} | The same |
| `browser.servers.byAction` | The action {action} | The same |
| `browser.servers.elsewhere` | {host} on {computer} | The address of a server on a linked computer |
| `browser.servers.answers` | Answers | A server's mark |
| `browser.servers.starting` | Still starts | The same |
| `browser.servers.silent` | Does not answer any more | The same |
| `browser.servers.stopping` | Stopping | The same |
| `browser.servers.stopped` | Stopped | The same |
| `browser.servers.stop` | Stop | A server's button |
| `browser.servers.again` | Start again | The same, once it was stopped |
| `browser.servers.output` | Show its output | A server's menu; a page that waits for its server |
| `browser.servers.notOurs` | Trebell Code did not start this one. | In place of Stop |
| `browser.servers.run` | Run {action} | An action that has a page and does not run |
| `browser.servers.openPage` | Open its page | A project action that has a page |
| `browser.servers.none` | No web server runs here. Start the project's own, then look again. | The empty list |
| `browser.servers.failed` | Could not look for web servers. | Over the last list, before the reason |

### A page that does not open (BROWSER-FAIL-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.fail.waits` | Waiting for {host} to answer. | In the page's place |
| `browser.fail.notYet` | {host} has not answered yet. | The same, from 10 s on, with a clock and Stop |
| `browser.fail.refused` | Nothing answers at {host}. | The same |
| `browser.fail.noName` | There is no site named {host}. | The same |
| `browser.fail.slow` | {host} took too long to answer. | The same |
| `browser.fail.offline` | This computer is not connected to the internet. | The same |
| `browser.fail.unreachable` | {host} cannot be reached from this computer. | The same |
| `browser.fail.cut` | {host} ended the connection before the page came. | The same |
| `browser.fail.circle` | {host} keeps sending the page on in a circle. | The same |
| `browser.fail.noHttps` | {host} does not speak HTTPS. | The same |
| `browser.fail.certificate` | {host} has a certificate that nobody vouches for. | The same |
| `browser.fail.empty` | {host} answered {status} and sent no page. | The same |
| `browser.fail.port` | Browsers open no page at port {port}. | The same |
| `browser.fail.proxy` | Your proxy does not answer. | The same |
| `browser.fail.own` | This is Trebell Code's own address. It does not open inside itself. | The same |
| `browser.fail.died` | This page stopped working. | The same |
| `browser.fail.hangs` | This page does not answer. | The same |
| `browser.fail.other` | This page did not open. | The same, before the reason |
| `browser.fail.start` | Start {action} | Beside Load again, where an action has this address |
| `browser.fail.startServer` | Start its web server, then load the page again. | Under it, where none has |
| `browser.fail.spelling` | Look at how it is written. | Under a name that does not exist |
| `browser.fail.http` | Open it with http | Beside Load again |
| `browser.fail.trust` | Trust it for this web server | The same; the page's line |
| `browser.fail.trust.usual` | {host} has a certificate that nobody vouches for. For a web server of your own that is usual. | For this computer and the local network |
| `browser.fail.trust.show` | Show the certificate | The same |
| `browser.fail.trust.also` | This page also needs {host}, whose certificate nobody vouches for. | The page's line |
| `browser.fail.certificate.for` | For {name} | The opened certificate |
| `browser.fail.certificate.by` | Made by {name} | The same |
| `browser.fail.certificate.until` | Holds until {date} | The same |
| `browser.fail.certificate.print` | Fingerprint {value} | The same |
| `browser.fail.wait` | Wait | A page that does not answer |
| `browser.fail.end` | End it | The same |
| `browser.password` | {host} asks for a name and a password. | The box in the page's place |
| `browser.password.says` | It says: “{words}” | Under it, where the site says something of itself |
| `browser.password.name` | Name | Its first field |
| `browser.password.password` | Password | Its second field |
| `browser.password.wrong` | That was not right. Try again. | Over the fields |
| `browser.password.plain` | They go there without encryption. | Under the fields, over http |

### Size and look (BROWSER-DEVICE-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.size.panel` | As large as the panel | Size's menu |
| `browser.size.desktop` | Desktop | The same |
| `browser.size.laptop` | Laptop | The same |
| `browser.size.tablet` | Tablet | The same |
| `browser.size.mobile` | Mobile | The same |
| `browser.size.own` | Your own size | The same, for a size that has no name |
| `browser.size.option` | {name}, {width} by {height} | An entry; the foot of a page with a size of its own |
| `browser.size.share` | {name}, {width} by {height}, shown at {share} | That foot, where the page is drawn smaller |
| `browser.size.said` | {width} by {height} | Read out after a change |
| `browser.size.width` | Width | A field |
| `browser.size.height` | Height | The same |
| `browser.size.turn` | Turn it | The menu |
| `browser.size.touch` | Touch in place of a mouse | A switch |
| `browser.look` | Light or dark | The heading of the three |
| `browser.size.likeThis` | Start new pages like this | The menu, last |
| `browser.size.likeThis.on` | New pages start like this | The same once they do, with "As it came" |
| `browser.inspector.has` | The inspector has this page. | Why Size, look and pointing are off |

### Pointing (BROWSER-POINT-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.point.part` | Part | A way to point |
| `browser.point.frame` | Frame | The same |
| `browser.point.line` | Line | The same |
| `browser.point.outline` | {role} “{name}”, {width} by {height} | At the part under the pointer; read out |
| `browser.point.outline.unnamed` | {role}, {width} by {height} | The same, for one without a name |
| `browser.point.role.button` | Button | The `{role}` |
| `browser.point.role.link` | Link | The same |
| `browser.point.role.field` | Field | The same |
| `browser.point.role.picture` | Picture | The same |
| `browser.point.role.heading` | Heading | The same |
| `browser.point.role.text` | Text | The same |
| `browser.point.role.list` | List | The same |
| `browser.point.role.table` | Table | The same |
| `browser.point.role.other` | Part of the page | The same, for anything else |
| `browser.point.words` | What should be different? | The box's field |
| `browser.point.try` | Try a change | The box |
| `browser.point.added` | Added as {number} | Under a part that was added |
| `browser.point.failed` | Could not add it to the message. | In the box, before the reason |
| `browser.point.done` | Done | Ends pointing |
| `browser.point.taken` | Taken away | The toast after Cancel of a box with words or a tried change, with Undo |
| `browser.point.waiting` | Words at a part of {title} | An entry of "What waits here" (PANEL-MEMORY-01) |
| `browser.point.gone` | This page has gone. Point again. | In the box |
| `browser.point.notFound` | This part is not on the page any more. | After a press on a chip |
| `browser.point.chip` | {part}, on {page} | A chip in the message box |
| `browser.point.chip.words` | {part}, on {page}: {words} | The same |
| `browser.point.chip.spot` | A spot on {page} | The same, for a frame or a line |
| `browser.point.chip.spotWords` | A spot on {page}: {words} | The same |
| `browser.point.chip.text` | Words of {page} | The same, for marked words |
| `browser.try.font` | Font | A row of Try a change |
| `browser.try.size` | Size | The same |
| `browser.try.weight` | Weight | The same |
| `browser.try.lineHeight` | Line height | The same |
| `browser.try.corners` | Corners | The same |
| `browser.try.border` | Border | The same |
| `browser.try.border.solid` | Solid | A border's line |
| `browser.try.border.dashed` | Dashed | The same |
| `browser.try.border.dotted` | Dotted | The same |
| `browser.try.before` | As it was | Held, it shows the part from before |
| `browser.try.redrawn` | The page drew this part again, so the change shows there no more. It still goes with your message. | In the box |

### The agent in a page (BROWSER-AGENT-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.agent.works` | {agent} works here | The page's line |
| `browser.agent.helper` | The helper {name} works here | The same |
| `browser.agent.take` | Take over | Its button |
| `browser.agent.yours` | You have this page. The agent waits. | The same line once the person has it |
| `browser.agent.yours.free` | You have this page. | The same, while no step waits |
| `browser.agent.handBack` | Hand it back | Its button |
| `browser.agent.waits` | Waits for you to hand the page back | The turn's live line (CONV-LIVE-02) |
| `browser.agent.gone` | It is not on the page any more. | Behind a step that failed, for `element_not_found` |
| `browser.agent.small` | Show a small picture while an agent works | More; the search of Settings |
| `browser.agent.small.name` | {agent} works on {title} | The small picture's name |
| `browser.agent.small.larger` | Larger | On it |
| `browser.agent.small.smaller` | Smaller | The same |
| `browser.agent.small.away` | Put it away | The same |
| `browser.agent.showPage` | Show the page | An opened step |
| `browser.step.back` | Go back a page | A step, in the conversation and over the page |
| `browser.step.back.done` | Went back a page | The same, done |
| `browser.step.forward` | Go forward a page | A step |
| `browser.step.forward.done` | Went forward a page | The same, done |
| `browser.step.reload` | Load the page again | A step |
| `browser.step.reload.done` | Loaded the page again | The same, done |
| `browser.step.snapshot` | Read the page | A step, also done |
| `browser.step.click` | Press “{part}” | A step |
| `browser.step.click.done` | Pressed “{part}” | The same, done |
| `browser.step.click.unnamed` | Press a part of the page | A step on a part without a name |
| `browser.step.click.unnamed.done` | Pressed a part of the page | The same, done |
| `browser.step.type` | Type into “{part}” | A step |
| `browser.step.type.done` | Typed into “{part}” | The same, done |
| `browser.step.type.unnamed` | Type into the page | A step on a part without a name |
| `browser.step.type.unnamed.done` | Typed into the page | The same, done |
| `browser.step.screenshot` | Take a picture of the page | A step |
| `browser.step.screenshot.done` | Took a picture of the page | The same, done |
| `browser.step.runtime` | Look for errors on the page | A step |
| `browser.step.runtime.done` | Looked for errors on the page | The same, done |
| `browser.step.viewport` | Make the page {width} by {height} | A step |
| `browser.step.viewport.done` | Made the page {width} by {height} | The same, done |
| `browser.step.pages` | Look at the open pages | A step |
| `browser.step.pages.done` | Looked at the open pages | The same, done |
| `browser.step.hover` | Point at “{part}” | A step |
| `browser.step.hover.done` | Pointed at “{part}” | The same, done |
| `browser.step.scroll` | Scroll the page | A step |
| `browser.step.scroll.done` | Scrolled the page | The same, done |
| `browser.step.keys` | Press {keys} | A step |
| `browser.step.keys.done` | Pressed {keys} | The same, done |
| `browser.step.choose` | Choose “{value}” in “{part}” | A step |
| `browser.step.choose.done` | Chose “{value}” in “{part}” | The same, done |
| `browser.step.sendFile` | Give the page {file} | A step |
| `browser.step.sendFile.done` | Gave the page {file} | The same, done |
| `browser.step.answer` | Answer the page's question | A step |
| `browser.step.answer.done` | Answered the page's question | The same, done |
| `browser.step.wait` | Wait for “{what}” | A step |
| `browser.step.wait.done` | Waited for “{what}” | The same, done |
| `browser.step.dark` | Show the page in dark | A step |
| `browser.step.dark.done` | Showed the page in dark | The same, done |
| `browser.step.light` | Show the page in light | A step |
| `browser.step.light.done` | Showed the page in light | The same, done |
| `browser.step.asComputer` | Show the page as this computer is | A step |
| `browser.step.asComputer.done` | Showed the page as this computer is | The same, done |
| `browser.step.record` | Record the page | A step |
| `browser.step.record.done` | Recorded the page | The same, done |

### Pictures and recordings (BROWSER-PICTURES-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.picture.page` | The whole page | The arrow beside Take a picture |
| `browser.picture.part` | A part | The same |
| `browser.picture.cut` | The page is longer than a picture can be. It ends at {height}. | At a picture of a very long page |
| `browser.picture.failed` | Could not take a picture. | The page's line, before the reason |
| `browser.record.going` | Recording | The page's line, with its clock |
| `browser.record.stop` | Stop | Its button |
| `browser.record.saving` | Saving the recording | The page's line; the job's step |
| `browser.record.other` | Another page is being recorded. | Why Record is off |
| `browser.record.endedPage` | The recording ended with its page after {duration}. It is in your message. | The note at the window's foot |
| `browser.record.endedLong` | The recording ended after 30 minutes. It is in your message. | The same |
| `browser.record.failed` | Could not save the recording. | The page's line, before the reason |
| `browser.record.job` | Saving a recording | The notice of one that failed (`notice.jobFailed`) |
| `browser.record.toggle` | {name}, recording | The header's panel button while a page is recorded |
| `browser.captures.others` | Others of this project | A heading on Start |
| `browser.captures.byAgent` | By the agent | At a recording an agent made |
| `browser.captures.cutOff` | Cut off | At a recording that was never finished |
| `browser.captures.recording` | Recording of {title}, {duration} | The name of a recording |
| `browser.captures.picture` | Picture of {title} | The name of a picture |
| `browser.captures.deleted` | Deleted | The toast, with Undo |
| `browser.captures.noVideo` | {harness} takes no recordings. | At the chip |
| `browser.captures.asPictures` | Add pictures of it instead | Its button |

### Console, requests and the inspector (BROWSER-INSIDE-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.wrong.count` | one: {count} error on this page; other: {count} errors on this page | The name of the count at More |
| `browser.inside.console` | Console | A view of the strip |
| `browser.inside.requests` | Requests | The same |
| `browser.inside.errors` | Errors | A chip |
| `browser.inside.warnings` | Warnings | The same |
| `browser.inside.failed` | Failed | The same |
| `browser.inside.times` | one: {count} time; other: {count} times | Behind a line that came again |
| `browser.inside.left` | one: {count} earlier one is left out.; other: {count} earlier ones are left out. | The first line of a view |
| `browser.inside.before` | Before it loaded again | Over the lines from before |
| `browser.inside.none` | Nothing went wrong on this page. | A view with nothing in it |
| `browser.inside.chip` | one: {count} error on {page}; other: {count} errors on {page} | A chip in the message box |
| `browser.inside.window` | Inspector of {title} | The title of the inspector's window |

### Sign-ins and profiles (BROWSER-SIGNINS-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.profile.usual` | Usual | The name of the profile there is as it comes |
| `browser.profile.add` | Add a profile | The list's last line |
| `browser.profile.colour` | Colour | A field of an opened profile |
| `browser.profile.use` | New pages use this one | Its switch; which one holds is the one that is on |
| `browser.profile.agents` | Agents use these sign-ins too, in projects that use this profile. | Under its name |
| `browser.profile.empty` | Empty it | Its button; the button of the question |
| `browser.profile.empty.title` | Empty the profile {name}? | The question's heading |
| `browser.profile.empty.body` | You will be signed out of every site in it, and what the sites keep on this computer goes with them. This cannot be undone. | Its words |
| `browser.profile.emptied` | {name} is empty. | The note at the window's foot |
| `browser.profile.removed` | Removed the profile {name} | The toast, with Undo |
| `browser.signIns.from` | From | The first field |
| `browser.signIns.file` | From a file | The last source |
| `browser.signIns.into` | Into | The profile they go to |
| `browser.signIns.only` | Only these sites | A field; empty means all |
| `browser.signIns.only.hint` | For example github.com | In the empty field |
| `browser.signIns.bring` | Bring sign-ins in | The button |
| `browser.signIns.looking` | Looking for browsers | While it looks |
| `browser.signIns.none` | No browser was found that can be read. A file with cookies can be. | With none found |
| `browser.signIns.close` | Close {browser} first, then look again. | At a browser that runs |
| `browser.signIns.done` | Brought in: {count} cookies of {sites} sites. | The end of the job |
| `browser.signIns.done.failed` | one: {count} could not be set.; other: {count} could not be set. | Behind it |
| `browser.signIns.done.left` | one: {count} was left out, as its browser lets nobody else read it.; other: {count} were left out, as their browser lets nobody else read them. | The same |
| `browser.signIns.failed` | Could not bring sign-ins in. | Before the reason |
| `browser.signIns.noneSet` | None of the {count} cookies could be set: {reason} | That reason |
| `browser.signIns.format` | {file} holds no cookies that can be read. | The same |
| `browser.signIns.job` | Bringing in sign-ins | The notice of one that failed (`notice.jobFailed`) |
| `browser.signIns.links` | Open links of other programs here | On macOS alone, once Trebell Code is released there |

### What pages may use, downloads and leaving (BROWSER-ALLOW-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.asks.camera` | {host} wants to use your camera. | The page's line |
| `browser.asks.microphone` | {host} wants to use your microphone. | The same |
| `browser.asks.both` | {host} wants to use your camera and your microphone. | The same |
| `browser.asks.clipboard` | {host} wants to read what is in your clipboard. | The same |
| `browser.asks.place` | {host} wants to know where this computer is. | The same |
| `browser.asks.notifications` | {host} wants to send you notifications. | The same |
| `browser.asks.allow` | Allow | Its button |
| `browser.asks.refuse` | Do not allow | The same |
| `browser.use.camera` | Camera | What this site may use; Settings |
| `browser.use.microphone` | Microphone | The same |
| `browser.use.clipboard` | Reading the clipboard | The same |
| `browser.use.place` | Where this computer is | The same |
| `browser.use.notifications` | Notifications | The same |
| `browser.use.trusted` | Its certificate is trusted | The same |
| `browser.use.ask` | Ask | A value |
| `browser.use.allowed` | Allowed | The same |
| `browser.use.refused` | Not allowed | The same |
| `browser.use.takeBack` | Take back | A site in Settings; a trusted server |
| `browser.use.now` | {title} uses your camera or microphone | The mark at an entry |
| `browser.fullScreen` | Press Escape to leave | Over a page on the whole screen, for 3 s |
| `browser.files` | one: This page wants to save {count} more file.; other: This page wants to save {count} more files. | The page's line |
| `browser.files.let` | Let it | Its button |
| `browser.download.loading` | {file}, {share} | The page's line; Start |
| `browser.download.done` | {file} is in your Downloads folder. | The same; the note at the window's foot |
| `browser.download.stopped` | {file} was stopped. | The same |
| `browser.download.failed` | {file} did not come through: {reason} | The same, with Retry |
| `browser.leave.title` | Leave {title}? | The question's heading |
| `browser.leave.close` | Close {title}? | The same, for a page that is closed |
| `browser.leave.closeMany` | one: Close {count} page that is not saved?; other: Close {count} pages that are not saved? | The same, for several |
| `browser.leave.body` | What you typed there may not be saved. | Its words |
| `browser.leave.closeIt` | Close it | The button of a page that is closed; `settings.leave.leave` stands in its place for one that is left |
| `browser.leave.closeThem` | Close them | The same |
| `browser.leave.stay` | Stay | The safe choice of all three |
| `browser.box` | {host} says: | Over the words of a page's box |
| `browser.box.ok` | OK | Its button |
| `browser.box.noMore` | Show no more of these | From the third box in a row |

### Without the desktop app (BROWSER-PLAIN-01)

| Id | Text | Where it shows |
|---|---|---|
| `browser.plain.note` | In a browser window pages show in a frame, which many sites refuse. The desktop app has the whole browser. | On Start |
| `browser.plain.address` | Enter a web address, such as http://localhost:3000. | Under the line |
| `browser.plain.empty` | Does it stay empty? Open it in your browser. | At the page's foot, a link |
| `browser.plain.elsewhere` | This address works on the computer Trebell Code runs on. | At a server, with Trebell Code on another computer |

### The section Browser of Settings

| Id | Text | Where it shows |
|---|---|---|
| `settings.browser.links` | Web links open in | The setting's name (CONV-LINKS-01) |
| `settings.browser.links.about` | Where a press on a web address leads. Pages of your own web servers always open beside the thread. | Its sentence |
| `settings.browser.links.own` | Your browser | Its first value |
| `settings.browser.links.trebell` | Trebell's browser | Its second value |
| `settings.browser.search` | Words in the address line search with | The setting's name |
| `settings.browser.search.about` | Nothing you type leaves this computer before you press Enter. | Its sentence |
| `settings.browser.search.ask` | Ask the first time | Its first value |
| `settings.browser.profiles` | Browser profiles | The setting's name |
| `settings.browser.profiles.about` | Each keeps its own sign-ins, apart from the others. | Its sentence |
| `settings.browser.profiles.project` | Pages of this project use | The setting's name in Projects |
| `settings.browser.signIns` | Bring sign-ins into Trebell's browser | The setting's name |
| `settings.browser.signIns.about` | Copies the cookies of another browser once. That browser stays as it is. | Its sentence |
| `settings.browser.newPages` | New pages open | The setting's name |
| `settings.browser.newPages.about` | Their size, their zoom, and light or dark. | Its sentence |
| `settings.browser.allowed` | What pages may use | The setting's name |
| `settings.browser.allowed.about` | The sites you said yes or no to. | Its sentence |
| `settings.browser.allowed.none` | No page has asked for anything yet. | The empty list |
| `settings.browser.recording` | Recordings of a page | The setting's name |
| `settings.browser.recording.marks` | Draw keys and clicks into them | A switch |
| `settings.browser.recording.usual` | Usual, 30 pictures a second | A choice |
| `settings.browser.recording.small` | Small, 15 | The same |
| `settings.browser.recording.smooth` | Smooth, 60 | The same |

## The terminal (07-terminal)

`{terminal}` is a terminal's name, `{program}` a command line as far as it is shown, `{action}` a project action's name, `{thread}` a thread's title, `{harness}` a harness's name. A command line, a folder, a title and what a program printed are data and have no string here.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.copy`, `action.dismiss`, `action.add.doing` ("Adding"); `header.terminal` (the header's button and its name); `layout.resize.terminal`; `panel.tab.terminal`; `panel.open.*` (Rename, Copy path, Close, Close the others, Close all, Open the last closed again, the list of all); `panel.off.*`; `panel.gone` ("This is not there any more."); `files.add` ("Add to the message"); `files.search.case` ("Exact case"); `browser.menu.everyKey` ("Give it every key"), `browser.line.everyKey.off` ("Switch off"), `browser.menu.find` ("Find on the page"), `browser.servers.openPage` ("Open its page"); `conv.step.foundNone` ("Nothing found."), `conv.step.tooMuch` ("This is too much for a message. Mark fewer lines."), `conv.link.leadsTo`; `work.stop.doing` ("Stopping"); `settings.shortcuts.runAction` ("Run {action}"); `settings.shortcuts.cmd.terminalNew` ("New terminal"); `project.action.new` ("New action"); `settings.chats.archived` ("Archived"); `projects.loading`; `recipe.title`, `composer.add.asideList` ("Drafts put aside"); `pull.hand.failed` ("Could not add this to the message."); `browser.leave.closeIt` ("Close it"), `browser.leave.closeThem` ("Close them"); `composer.slash.failed` ("Could not run {command}."); `conv.code.terminalLines` ("This shell would start these lines by itself. Copy them instead."); `sidebar.menu.unread` ("Mark as unread"), `sidebar.menu.read` ("Mark as read"); `start.clone` ("Clone a repository"), `start.newProject` ("New project"); `action.lookAgain.doing` ("Looking", in the find bar before the first match); `settings.shortcuts.cmd.findNext` and `settings.shortcuts.cmd.findPrevious` as the names of the find bar's two buttons; `settings.showMore`; `format.*`. The palette, the find bar and Back have theirs under The palette and Keys, and the names of commands stand in the table of commands.

### The drawer (TERMINAL-DRAWER-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.row` | Terminals | The name of the drawer and of its row for a screen reader |
| `terminal.name` | Terminal {number} | A terminal the person gave no name |
| `terminal.tip` | {terminal}, {folder}, {shell} | The tooltip of an entry |
| `terminal.tip.busy` | {terminal}, {program}, {folder}, {shell} | The same while something runs in it |
| `terminal.for.connect` | Connect to {place} | The name of one opened to reach a place (PROJECT-ENV-01) |
| `terminal.for.signIn` | Sign in to {name} in {place} | The same for a sign-in there |
| `terminal.mark.busy` | {program} runs | An entry's mark for a screen reader |
| `terminal.mark.idle` | Waits for a command | The same |
| `terminal.mark.ended` | Ended with {code} | The same, and its tooltip |
| `terminal.mark.rests` | At rest | The same |
| `terminal.mark.lost` | What ran in it was lost | The same |
| `terminal.mark.rang` | Something came since you looked | The ring around a mark |
| `terminal.endedSaid` | {terminal} ended with {code}. | Read out once, for one out of view |
| `terminal.newWith` | Open one with another shell | The arrow at New terminal |
| `terminal.splitBeside` | Split side by side | A button of the row |
| `terminal.splitUnder` | Split one above the other | The same |
| `terminal.onlyDrawer` | Only the drawer shows several at once. | Why a split is off in the panel |
| `terminal.fourAlready` | Four stand here already. | Why a split is off in the drawer |
| `terminal.closeDrawer` | Close the drawer | The last button of the row |
| `terminal.move.panel` | Move into the panel | An entry's menu |
| `terminal.move.drawer` | Move into the drawer | The same, for one in the panel |
| `terminal.alone` | Show it alone | The same, for one of a split |
| `terminal.again` | Start a new shell here | The same, for one whose shell ended or is at rest |
| `terminal.again.action` | Run it again | The same, for an action's |
| `terminal.stop` | Stop it | The same, while the action runs |
| `terminal.openFailed` | Could not open a terminal. | At the row, before the reason |
| `terminal.closeFailed` | Could not close {terminal}. | The same |
| `terminal.many.thread` | There are 30 terminals in this thread already. Close one first. | The same |
| `terminal.many.all` | There are 100 terminals already. Close one first. | The same |

### What a terminal shows (TERMINAL-SCREEN-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.reading` | Reading {terminal} | A place whose lines are on the way, from 200 ms on |
| `terminal.toEnd` | To the end | The button at the foot of one that is scrolled up; its menu |
| `terminal.gone` | Earlier lines are gone. A terminal keeps its last 5,000. | Over the first line that is kept |
| `terminal.label` | {terminal}. F6 leaves it. | A terminal's name for a screen reader |
| `terminal.more` | And more | Read out after 20 lines at once |

### Which shell opens (TERMINAL-SHELL-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.shell.pwsh` | PowerShell 7 | A shell's name; one not listed here goes by its program's name |
| `terminal.shell.powershell` | Windows PowerShell | The same |
| `terminal.shell.gitBash` | Git Bash | The same |
| `terminal.shell.cmd` | Command Prompt | The same |
| `terminal.nextBest` | {shell} could not start. {reason} This is {other}. | The line over the prompt of the next best |
| `terminal.nextBest.change` | Change it | Its button |
| `terminal.noShell` | No shell could start. | In a terminal's place, before the reason |
| `terminal.noFolder` | {folder} is not there. | The same |
| `terminal.why.notThere` | Its program is not there. | A reason |
| `terminal.why.refused` | The system did not let it start. | The same |
| `terminal.why.atOnce` | It ended at once. | The same |

### Files and addresses, and lines in a message (TERMINAL-LINKS-01, TERMINAL-SEND-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.links` | Links in view | A terminal's menu, and the list |
| `terminal.links.none` | Nothing here can be opened. | Why it is off |
| `terminal.add.last` | Add the last output | A terminal's menu while nothing is marked |
| `terminal.add.lines` | one: {count} line; other: {count} lines | What a chip says after the terminal's name |
| `terminal.add.nothing` | This terminal has printed nothing yet. | Why adding is off |
| `terminal.add.redacted` | Keys were taken out of this. | In a chip's card |
| `terminal.show` | Show the terminal | The same; the row of a place while a terminal for it runs (PROJECT-ENV-01) |

### Text put into a terminal (TERMINAL-PUT-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.away` | Not connected. What you type does not arrive. | Over a terminal whose connection is down |
| `terminal.noText` | The clipboard holds no text. | After a paste of something else |
| `terminal.drop` | Put its path here | Over a terminal while a file is pulled over it |
| `terminal.drop.elsewhere` | This file is not on {computer}. | The same, for a terminal of a linked computer |

### Keys and the menu (TERMINAL-KEYS-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.menu.paste` | Paste | A terminal's menu |
| `terminal.menu.all` | Select all | The same |
| `terminal.menu.interrupt` | Interrupt | The same: Ctrl+C for what runs |
| `terminal.menu.find` | Find | The same |
| `terminal.menu.start` | To the start | The same |
| `terminal.menu.reader` | For a screen reader | The same, with a tick |
| `terminal.everyKey` | This terminal gets every key. F6 leaves it. | The line over it |
| `terminal.copyFailed` | Could not copy. | At the pointer |

### Closing, and what stays (TERMINAL-CLOSE-01, TERMINAL-KEEP-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.close.title` | Close {terminal}? | The question's heading |
| `terminal.close.titleMany` | one: Close {count} terminal?; other: Close {count} terminals? | The same, for several |
| `terminal.close.busy` | {program} still runs in it and ends with it. | Its words |
| `terminal.close.busyMore` | one: {program} and {count} more still run in it and end with it.; other: {program} and {count} more still run in it and end with it. | The same, for several programs in one |
| `terminal.close.busyMany` | one: Something still runs in {count} of them: {programs}.; other: Something still runs in {count} of them: {programs}. | The same, for several terminals |
| `terminal.close.unknown` | Something may still run in it. | The same, when it cannot be told |
| `terminal.close.withThread` | one: Something still runs in {count} of its terminals and ends with it: {programs}.; other: Something still runs in {count} of its terminals and ends with it: {programs}. | A line of the question before a thread is deleted (SIDEBAR-DELETE-01) |
| `terminal.close.keep` | Leave it open | The button that has the keyboard |
| `terminal.close.keepMany` | Leave them open | The same, for several. The other button is `browser.leave.closeIt` or `browser.leave.closeThem` |
| `terminal.closing` | Closing | An entry, from 200 ms on |
| `terminal.over.ended` | Ended with {code}, {time}. | Under the lines of a terminal |
| `terminal.over.restart` | From before Trebell Code was closed, {time}. | The same |
| `terminal.over.putAway` | Closed as the thread was put away. | The same |
| `terminal.over.closed` | Closed at {time}. | The same, for one that was brought back |
| `terminal.over.lost` | What ran here was lost, {time}. | The same |
| `terminal.over.enter` | Enter starts a new shell here. | After each of them |
| `terminal.over.enterAction` | Enter runs {action} again. | The same, for an action's |

### Project actions (TERMINAL-ACTIONS-01)

| Id | Text | Where it shows |
|---|---|---|
| `terminal.action.runs` | {action} runs. Show its terminal. | The button's tooltip |
| `terminal.action.starts` | {action} starts | The same |
| `terminal.action.ended` | {action} ended with {code}, {time}. | The same, for one that failed |
| `terminal.action.endedSaid` | {action} ended with {code}. | Read out once |
| `terminal.action.stop` | Stop {action} | Its Stop |
| `terminal.action.failed` | Could not run {action}. | Under the button, before the reason |
| `terminal.action.stopFailed` | Could not stop {action}. | The same |
| `terminal.action.list` | Actions of this project | The arrow behind the button |
| `terminal.action.show` | Show its terminal | A row of an action that runs or ended |
| `terminal.action.all` | All actions | Under the list, after `project.action.new` |
| `terminal.action.again` | Again, {time} | In its terminal, between two runs |

## Work (22-work)

`{harness}` is a harness's name, `{thread}` a thread's title. A goal's words, a helper's task, a command line, a reply and what an agent or a program said are data and have no string here.

It uses these too, which stand elsewhere in this file: `action.retry`, `action.cancel`, `action.save`, `action.save.doing`, `action.copy`, `action.copied`, `action.edit`, `action.delete`, `action.dismiss`, `action.open`; `settings.showMore`, `settings.leave.about`, `settings.leave.keep`, `settings.saveFailed`, `settings.look.own.copy` ("Make a copy"), `settings.look.file.skip` ("Leave it out"), `settings.chats.why.gone`, `settings.chats.why.folderGone`, `models.unusable.off`; `conv.working.step.goal` ("Setting the goal"), `conv.group.steps`, `conv.step.helper`, `conv.live.helpers`; `composer.workspace.thisFolder`; `diff.newer.show` ("Show it"); `sidebar.undo`; `usage.from.old`, `usage.latest.open` ("Open the thread"); `panel.line.goal`, `panel.line.helpers`, `panel.line.timetable` as the headings of these parts of Work; `panel.off.*`, `panel.open.*`, `panel.list.*`, `panel.waiting.goal`; `log.map.care.*`, `log.map.checks.needed`, `log.map.checks.useful`; `files.add` ("Add to the message"), `files.count`; `browser.servers.*`; `pull.watch.on` and its three ways to stop; `harness.*`, `harnesses.state.*`, `access.*`, `model.*`; `format.*`; `composer.slash.*` and `composer.send.background`; `settings.general.checks` and `settings.access.helpers` with what belongs to them.

### The tab, and a turn that began by itself (AGENTS-TAB-01, AGENTS-BEGAN-01)

| Id | Text | Where it shows |
|---|---|---|
| `work.start` | The thread | The first entry of the row of what is open in Work |
| `work.sides` | Side questions | A small heading under the helpers |
| `work.reading` | Reading the thread's work | The tab, from 200 ms on |
| `work.failed.goal` | Could not read the goal again. | Over a part that could not be read, before the reason |
| `work.failed.checks` | Could not read the checks again. | The same |
| `work.failed.helpers` | Could not read the helpers again. | The same |
| `work.failed.background` | Could not read what runs in the background again. | The same |
| `work.failed.timetable` | Could not read the timetable again. | The same |
| `work.failed.comparison` | Could not read the comparison again. | The same |
| `work.began.goal` | Goes on with the goal | In the place of a message, at a turn a goal began |
| `work.began.check` | Checks its work | The same, at a turn of checking |
| `work.began.mend` | Mends what failed | The same, at one of mending |
| `work.began.review` | Reads the changes | The same, at a review |
| `work.began.helper` | {helper} has answered | The same, when a helper's reply came back |
| `work.began.helpers` | one: {count} helper has answered; other: {count} helpers have answered | The same, for several |
| `work.began.background` | “{name}” ended | The same, when a command that ran on has ended |
| `work.began.heard` | Heard from “{name}” | The same, when one that goes on has said something its harness listens for |
| `work.began.wake` | Goes on as it had planned | The same, when a harness wakes itself |
| `work.began.task` | A run of “{task}” | The same, at a run of a task |
| `work.began.restart` | Goes on after Trebell Code was restarted | The same (RECOVERY-RESTART-01) |
| `work.began.open` | What the agent was told | The name of the arrow at the line's end |
| `work.brake` | one: {count} turn began by itself since you last wrote. The next one waits for you.; other: {count} turns began by themselves since you last wrote. The next one waits for you. | Where a helper's reply or another agent's message waits, before `helper.reply.tell` |

### Setting a goal (GOAL-SET-01)

| Id | Text | Where it shows |
|---|---|---|
| `goal.form.ask` | What should be true when this is done? | Over the field of the form in Work |
| `goal.form.left` | one: {count} character left; other: {count} characters left | Under it, from 3,600 characters on |
| `goal.form.more` | More about it | A fold of the form |
| `goal.form.doneWhen` | Done when | A field in it |
| `goal.form.keepTo` | Keep to | The same |
| `goal.form.check` | How to check | The same |
| `goal.form.lines` | One thing a line | Under each of the three, and under the notes |
| `goal.form.budgets` | Budgets | The other fold |
| `goal.form.budgets.about` | The goal stops at its next turn once one is used up. An empty field sets none. | Under it |
| `goal.budget.tokens` | Tokens | A budget's field |
| `goal.budget.minutes` | Working time, in minutes | The same |
| `goal.budget.turns` | Turns | The same |
| `goal.budget.calls` | Model calls | The same, for a harness that counts each question to the model |
| `goal.budget.steps` | Steps | The same |
| `goal.budget.helpers` | Helpers | The same |
| `goal.budget.cost` | Cost, in dollars | The same |
| `goal.budget.notSaid` | {harness} does not say this, so it could not be held to it. | Why a budget's field is off |
| `goal.form.begin` | Set it and begin | The form's button |
| `goal.form.setOnly` | Set it only | Its second button |
| `goal.form.setOnly.about` | It waits for your next message. | That button's tooltip |
| `goal.another` | Another goal | The card's menu; opens the form |
| `goal.earlier` | Earlier goals | The card's menu and the form, while the thread has any; the list's name |
| `goal.line.works` | The goal is at work: {words} | The composer's note line after `/goal` alone; the line at the thread's end |
| `goal.line.kept` | The goal goes along with your messages: {words} | The same |
| `goal.line.waits` | The goal waits for you: {words} | The same |
| `goal.line.paused` | The goal is paused: {words} | The same |
| `goal.line.blocked` | The goal cannot go on: {words} | The same |
| `goal.line.met` | The goal is met: {words} | The same |
| `goal.line.none` | This thread has no goal. | The note line |
| `goal.refused.empty` | Say what the thread should work towards. | At the field, or in the note line |
| `goal.refused.long` | This goal has {has} characters. {fits} fit. | The same |
| `goal.refused.line` | Line {line} has {has} characters. {fits} fit. | At a field of lines |
| `goal.refused.many` | This has {has} lines. {fits} fit. | The same |
| `goal.refused.number` | {budget} takes a whole number from {least} to {most}. | At a budget's field |
| `goal.refused.cost` | Cost takes an amount above 0, up to {most}. | The same |
| `goal.refused.noGoals` | This {harness} has no goals. A newer version has them. | At the form, or in the note line, with a button to that harness in Settings |
| `goal.refused.notStopped` | The running turn did not stop, so the goal was not set. | The same |
| `goal.refused.notBegun` | The goal is set, but its first turn did not start. | The same, before the reason |
| `goal.refused.noAnswer` | {harness} has not answered, so the goal may still change. Look at Work before you send it again. | The same |

### A goal at work and in view (GOAL-RUN-01, GOAL-FOLLOW-01)

| Id | Text | Where it shows |
|---|---|---|
| `goal.keeps.trebell` | The goal goes along with each message. {harness} does not go on by itself. | The card, where Trebell Code keeps the goal |
| `goal.state.worksTurn` | At work, turn {turn} | The part's heading; the card's name for a screen reader |
| `goal.state.kept` | Goes along with your messages | A goal's state |
| `goal.state.blocked` | Cannot go on | A goal's state |
| `goal.state.met` | Met | The same |
| `goal.turn` | Turn {turn} | After the line at the thread's end, and after a turn's line |
| `goal.metAfter` | one: After {count} turn and {time}; other: After {count} turns and {time} | After the line of a goal that is met |
| `goal.why.set` | It begins with your next message. | Under "Paused", for a goal that was only set |
| `goal.why.person` | You paused it. | Under "Paused" |
| `goal.why.stop` | You stopped its turn. | The same |
| `goal.why.back` | The thread went back to before a message. | The same |
| `goal.why.tokens` | Its budget of {amount} tokens is used up. | The same; a refusal of the next message |
| `goal.why.minutes` | Its working time of {time} is used up. | The same |
| `goal.why.turns` | one: Its budget of {count} turn is used up.; other: Its budget of {count} turns is used up. | The same |
| `goal.why.calls` | one: Its budget of {count} model call is used up.; other: Its budget of {count} model calls is used up. | The same |
| `goal.why.steps` | one: Its budget of {count} step is used up.; other: Its budget of {count} steps is used up. | The same |
| `goal.why.helpers` | one: Its budget of {count} helper is used up.; other: Its budget of {count} helpers is used up. | The same; the refusal of a helper |
| `goal.why.cost` | Its budget of {amount} is used up. | The same |
| `goal.why.limitOpen` | The plan is used up. | The same, when no time is known |
| `goal.why.noTurn` | {harness} began no next turn. | The same |
| `goal.why.restart` | Trebell Code was restarted. | The same |
| `goal.why.failed` | Its turn failed. | The same, before the reason |
| `goal.why.lost` | The agent's session began anew, without the goal. | The same |
| `goal.raise` | Raise the budget | Beside a budget that is used up |
| `goal.setAgain` | Set it again | Beside a goal that was lost, and at one that is met |
| `goal.pauseIt` | Pause the goal | Beside a message that a used-up budget refused |
| `goal.waiting` | Waits for the running turn to end | A pressed button and the goal's line while a turn is being stopped |
| `goal.pause` | Pause | The card, the line at the thread's end; a task's and a workflow's too |
| `goal.pause.doing` | Pausing | The same while it runs |
| `goal.resume` | Resume | The same place, for a paused goal; a task's and a workflow's too |
| `goal.resume.doing` | Going on | The same while it runs |
| `goal.beginNow` | Begin now | In Resume's place, for a goal that was only set |
| `goal.done` | Done | The card |
| `goal.clear` | Clear | The card's menu, the line at the thread's end |
| `goal.clear.doing` | Clearing | The same while it runs |
| `goal.failed.pause` | Could not pause the goal. | Under the buttons, before the reason |
| `goal.failed.resume` | Could not go on with the goal. | The same |
| `goal.failed.done` | Could not end the goal. | The same |
| `goal.failed.clear` | Could not clear the goal. | The same |
| `goal.used.tokens` | {used} tokens | What the goal has used |
| `goal.used.tokensOf` | {used} of {budget} tokens | The same, with a budget |
| `goal.used.of` | {used} of {budget} | The same, for time and money |
| `goal.used.turnsOf` | {used} of {budget} turns | The same |
| `goal.used.callsOf` | {used} of {budget} model calls | The same |
| `goal.used.stepsOf` | {used} of {budget} steps | The same |
| `goal.used.helpersOf` | {used} of {budget} helpers | The same |
| `goal.used.noHelpers` | No helpers | The same, for a budget of 0 |
| `goal.used.up` | Used up | A full bar |
| `goal.used.unknown` | Not known | A budget the harness gives no number for |
| `goal.last` | Looked at {time}: {said} | The card, how the last look went |
| `goal.looks` | Earlier looks | Beside it |
| `goal.clear.ask` | Clear the goal? | The question's title |
| `goal.clear.about` | “{words}” goes, with its budgets and what it keeps to. The notes stay. | Under it |
| `goal.clear.keep` | Keep the goal | Its safe choice |
| `goal.clear.do` | Clear the goal | Its other button |

### Changing it, its notes, and goals of a harness's own (GOAL-EDIT-01, GOAL-HARNESS-01)

| Id | Text | Where it shows |
|---|---|---|
| `goal.change` | Change | The card's menu |
| `goal.drop` | Drop my changes | Beside Save |
| `goal.elsewhere` | Changed elsewhere to “{text}” while you were writing. | Under a field |
| `goal.elsewhere.emptied` | Emptied elsewhere while you were writing. | The same |
| `goal.useThat` | Use that | Its first button |
| `goal.keepMine` | Keep mine | Its second button |
| `goal.anew` | {harness} counts tokens and time from the start again when the words change. | Over Save, once the words were changed |
| `goal.notes` | Notes for the agent | The fold under the goal |
| `goal.notes.about` | They go along with each message. | Under its name |
| `goal.notes.done` | Done so far | A field |
| `goal.notes.fails` | Still fails | The same |
| `goal.notes.decided` | Decided | The same |
| `goal.notes.made` | Made | The same |
| `goal.notes.next` | Next | The same |
| `goal.notes.clear` | Clear the notes | Under the fields |
| `goal.notes.cleared` | Notes cleared | The Undo toast |
| `goal.notes.clear.about` | What Trebell Code adds by itself stays. | That button's tooltip |
| `goal.adds` | Trebell Code adds by itself | A heading under the notes |
| `goal.adds.folder` | Folder | A line of it |
| `goal.adds.branch` | Branch | The same |
| `goal.adds.checks` | Last checks | The same |
| `goal.adds.failed` | Failed lately | The same |
| `goal.adds.unknown` | Cut off by a restart, end not known | The same |
| `goal.look.notMet` | Not met yet: {said} | A line in the turn, and an entry of Earlier looks |
| `goal.look.notMetPlain` | Not met yet | The same, without a reason |
| `goal.share` | {percent}% done, as {harness} sees it | The card |
| `goal.cannot.pause` | {harness} cannot pause a goal. Stop ends its turn. | Why Pause is off; the note line |
| `goal.cannot.clear` | {harness} cannot clear a goal. It goes once it is done or its turn is stopped. | Why Clear is off; the note line |
| `goal.cannot.change` | {harness} cannot change a goal while it works on one. | Why Change is off |
| `goal.cannot.setOnly` | {harness} begins as soon as a goal is set. | Why "Set it only" is off |
| `goal.version` | {harness} has goals of its own from version {version} on. | The form, with a button to that harness in Settings |
| `goal.propose` | Work towards a goal: {words} | The approval card of a goal an agent proposes |

### A turn's checks (GOAL-CHECKS-01)

| Id | Text | Where it shows |
|---|---|---|
| `checks.heading` | Checks | A part of Work |
| `checks.none` | No turn of this thread has changed files yet. | The part without any |
| `checks.off` | Trebell Code checks nothing by itself here. | The part, with the setting on "Do nothing" |
| `checks.look` | Check the last turn | Its button there |
| `checks.looking` | Looking over the changed files | The line at a turn's end |
| `checks.running` | Checks are running | The same |
| `checks.passed` | one: {count} check passed; other: {count} checks passed | The same |
| `checks.failed` | {failed} of {all} checks failed | The same |
| `checks.failed.short` | {failed} of {all} failed | The part's heading; what was seen of a test run |
| `checks.left` | {left} of {all} checks left | The line at a turn's end |
| `checks.leftAll` | one: {count} check left; other: {count} checks left | The same, when none ran |
| `checks.cannot` | {cannot} of {all} checks could not run | The same |
| `checks.stopped` | Checking stopped: you did not allow a check. | The same |
| `checks.enough` | one: Checking stopped after {count} turn.; other: Checking stopped after {count} turns. | The same |
| `checks.after` | Looked at after this turn | After the line, when a later turn did it |
| `checks.do` | Check it | Its button |
| `checks.mend` | Mend it | The same |
| `checks.goOn` | Go on | The same |
| `checks.startFailed` | Could not start it. | Under the button, before the reason |
| `checks.why.signIn` | It touches sign-in. | Beside the care a change asks for |
| `checks.why.storage` | It touches how data is kept. | The same |
| `checks.why.release` | It touches how the project is released. | The same |
| `checks.kind.diagnostics` | Errors in the changed files | A check's name |
| `checks.kind.tests` | The tests | The same |
| `checks.kind.behavior` | What the change should do | The same |
| `checks.kind.page` | The page in use | The same |
| `checks.kind.pageErrors` | The page's console and requests | The same |
| `checks.kind.looks` | How it looks | The same |
| `checks.kind.together` | How the parts work together | The same |
| `checks.kind.changes` | The changes themselves | The same |
| `checks.kind.other` | One more check | The same, for a kind the window does not know |
| `checks.step.passed` | Passed | A check's state |
| `checks.step.left` | Not looked at yet | The same |
| `checks.step.runs` | Runs | The same |
| `checks.step.cannot` | Could not run | The same |
| `checks.step.notAllowed` | Not allowed | The same |
| `checks.fact.errors` | one: {count} error; other: {count} errors | The same |
| `checks.fact.noErrors` | No errors | The same |
| `checks.by.turn` | In this turn, {time} | Who saw it, and when |
| `checks.by.later` | In a later turn, {time} | The same |
| `checks.by.trebell` | Trebell Code, {time} | The same |
| `checks.by.person` | You, {time} | The same |
| `checks.person` | Left to you | A check no turn of checking takes |
| `checks.page` | Open the page | Its button, for a page |
| `checks.looked` | I looked at it | Ticks it in the person's name |
| `checks.older` | The files changed since. Look at them again. | A tick that is refused |
| `checks.notKept` | What was seen is not kept any more. | A check whose record is gone |

### Review the changes (GOAL-REVIEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `checks.review` | Review the changes | The button in Diff's head and at a check; the command's button |
| `checks.review.about` | One turn of this thread. | Its tooltip |
| `checks.review.nothing` | Nothing here waits for a commit. | Why it is off |
| `checks.review.failed` | Could not start a review. | At the button or in the note line, before the reason |
| `checks.review.noTurn` | {harness} did not begin a turn. | The reason, when the harness answered without one |

### States and buttons that several parts share

| Id | Text | Where it shows |
|---|---|---|
| `work.state.starts` | Starting | A helper, a model of a comparison; a button of the checks while its turn starts |
| `work.state.works` | At work | A goal, a helper or a model of a comparison that does not say what it does |
| `work.state.waits` | Waits for you | A goal, a model of a comparison, a run |
| `work.state.approval` | Waits for your approval | A helper |
| `work.state.answer` | Waits for your answer | The same |
| `work.state.paused` | Paused | A goal, a workflow, a task; a filter of the page Timetable |
| `work.state.done` | Done | A helper, a model of a comparison, a run |
| `work.state.failed` | Failed | The same, before the reason; a check |
| `work.state.stopped` | Stopped | The same; what ran in the background |
| `work.state.cut` | Ended with a restart | A helper, and what ran in the background |
| `work.stop` | Stop | A helper's row, an entry in the background, a model of a comparison; the line at the thread's end |
| `work.stop.doing` | Stopping | The same while it ends |
| `work.stopAll` | Stop all | The heads of Helpers and of In the background, from two on |
| `work.changes` | See the changes | A check, a helper thread, a model of a comparison |
| `work.why.limit` | The plan is used up until {time}. | Why a goal is paused or a helper's reply waits |
| `work.threadGone` | Its thread was deleted. | A model of a comparison; why a task stopped by itself |
| `work.endedWith` | Ended with {code} | What was seen of a command; an entry that did not end well |

### Helpers (AGENTS-LIST-01, AGENTS-OPEN-01, AGENTS-GIVE-01)

| Id | Text | Where it shows |
|---|---|---|
| `helper.none` | No helper works for this thread. | The part without any |
| `helper.sum.works` | one: {count} at work; other: {count} at work | The part's heading; Overview's line |
| `helper.sum.waits` | one: {count} waiting for you; other: {count} waiting for you | The same |
| `helper.sum.failed` | one: {count} failed; other: {count} failed | The same |
| `helper.sum.done` | one: {count} done; other: {count} done | The same; the line that opens the finished ones |
| `helper.sum.worksWaits` | {works} at work, {waits} waiting for you | The heading; Overview's line |
| `helper.sum.worksFailed` | {works} at work, {failed} failed | The same |
| `helper.sum.worksDone` | {works} at work, {done} done | The same |
| `helper.sum.waitsFailed` | {waits} waiting for you, {failed} failed | The same |
| `helper.sum.waitsDone` | {waits} waiting for you, {done} done | The same |
| `helper.sum.failedDone` | {failed} failed, {done} done | The same |
| `helper.state.rests` | Waits for more work | The same |
| `helper.state.unsure` | It is not known whether it began | The same |
| `helper.skill` | Skill: {name} | The name of a skill that works as a helper |
| `helper.stop.named` | Stop {name} | The button's name for a screen reader |
| `helper.stop.failed` | Could not stop it. | Under the row, before the reason |
| `helper.byItself` | {harness} also starts helpers by itself. | Beside the button that gives work |
| `helper.notByItself` | This agent starts none by itself. | The same |
| `helper.openFailed` | Could not open {helper}. | In place of the conversation, before the reason |
| `helper.opening` | Opening {helper} | The same, from 200 ms on |
| `helper.readOnly` | You write to the thread, not to this helper. | In place of a message box |
| `helper.writeTo` | Write to the thread | Its button |
| `helper.asked` | Asks you in the thread | A step of the helper's that waits for the person |
| `helper.noSteps` | Its steps were not kept. | Between its task and its reply |
| `helper.give` | Give work to a helper | The part's button; the form's name |
| `helper.form.task` | The task | A field |
| `helper.form.task.hint` | One clear task, with what it should bring back | In the empty field |
| `helper.form.who` | Who | The same |
| `helper.form.access` | What it may do | The same; a task's too |
| `helper.form.access.most` | This thread's level is the highest it can have. | Under it |
| `helper.form.where` | Where | The same |
| `helper.form.where.own` | A worktree of its own | Its first choice |
| `helper.form.where.this.about` | It works on the same files as this thread at the same time. | Under it |
| `helper.form.start` | Start it | The form's button |
| `helper.form.starting` | Starting the helper | The same while it runs |
| `helper.form.failed` | Could not start the helper. | Under the button, before the reason |
| `helper.form.many` | {most} helpers work for this thread already. Wait for one or stop one. | The reason |
| `helper.form.unsure` | It is not known whether the helper started. Look at the list before you start it again. | The same |
| `helper.waiting` | Work for a helper of “{thread}” | An entry of "What waits here" (PANEL-MEMORY-01) |
| `helper.changes` | Its changes are on {branch} | Under a helper thread that has answered |
| `helper.reply.waits` | The agent has not been told yet. | The same, while its reply waits, before the reason |
| `helper.reply.stopped` | You stopped the thread. | The reason |
| `helper.reply.goal` | The goal is paused. | The same |
| `helper.reply.budget` | The budget is used up. | The same |
| `helper.reply.archived` | The thread is archived. | The same |
| `helper.reply.tell` | Tell it now | Its button |
| `helper.reply.tellFailed` | Could not tell the agent. | Under it, before the reason |
| `helper.reply.add` | Add its reply to the message | The button in a Trebell Native thread |

### What an agent did with other threads (AGENTS-TOOLS-01)

| Id | Text | Where it shows |
|---|---|---|
| `helper.step.start` | Start the helper {name} | A step while it runs or when it did not go through |
| `helper.step.started` | Started the helper {name} | The same, once done |
| `helper.step.wait` | one: Wait for {count} helper; other: Wait for {count} helpers | The same |
| `helper.step.stopHelper` | Stop the helper {name} | The same, while it runs |
| `helper.step.stoppedHelper` | Stopped the helper {name} | The same, once done |
| `helper.step.list` | Looked at its helpers | The same |
| `helper.step.find` | Looked for threads about {words} | The same |
| `helper.step.findAll` | Looked through the threads | The same, without words |
| `helper.step.read` | Read “{thread}” | The same; leads to that thread |
| `helper.step.readThis` | Read on in this thread | The same, for what a hand-over left out |
| `helper.step.write` | Write to “{thread}” | The same, while it runs |
| `helper.step.wrote` | Wrote to “{thread}” | The same, once done |
| `helper.step.stop` | Stop “{thread}” | The same, while it runs |
| `helper.step.stopped` | Stopped “{thread}” | The same, once done |
| `helper.step.server` | Add the MCP server {server} | The same, while it runs |
| `helper.step.serverAdded` | Added the MCP server {server} | The same, once done |
| `helper.step.task` | Put “{task}” on the timetable | The same, for a task |
| `helper.step.taskRemoved` | Took “{task}” off the timetable | The same |
| `helper.step.taskChanged` | Changed the task “{task}” | The same |
| `helper.step.taskRun` | Ran the task “{task}” | The same |

### Going on with another harness (AGENTS-HAND-01)

| Id | Text | Where it shows |
|---|---|---|
| `helper.hand` | Another harness | The thread's menu under Move to; the foot of the model picker |
| `helper.hand.native` | Trebell Native takes over no thread from another harness. | Why Trebell Native is off there |
| `helper.hand.next` | The next message goes to {harness}, with about {tokens} tokens of what was said here. | The message box, once another harness is picked |
| `helper.hand.nextPlain` | The next message goes to {harness}. | The same, in a thread with nothing to hand over |
| `helper.hand.stay` | Stay with {harness} | Beside it; the question's safe choice |
| `helper.hand.doing` | Handing over to {harness} | The working line |
| `helper.hand.done` | {harness} goes on here. It was given {given} of {all} earlier entries. | The line before its first turn |
| `helper.hand.doneAll` | {harness} goes on here. It was given all that was said. | The same, when everything fit |
| `helper.hand.back` | {harness} goes on here again. It was given what was said since. | The same, with its own session taken up again |
| `helper.hand.ask` | Go on with {harness}? | The question's title |
| `helper.hand.ask.about` | one: {harness} still runs {count} thing here, which ends when {next} takes over:; other: {harness} still runs {count} things here, which end when {next} takes over: | Under it, before their names |
| `helper.hand.ask.do` | End them and go on | Its other button |
| `helper.hand.failed` | Could not go on with {harness}. | The note line, before the reason |

### Workflows and messages between sessions (AGENTS-FLOW-01)

| Id | Text | Where it shows |
|---|---|---|
| `helper.flow.phase` | Phase {phase} of {phases}: {name} | A run's row |
| `helper.flow.agents` | {works} agents at work, {done} done | The same |
| `helper.flow.toCome` | To come | A phase's state |
| `helper.session.held` | A message from another {harness} session is held back. | A line in the thread, before the harness's own words |
| `helper.session.expired` | A message from another {harness} session was not delivered in time. | The same |
| `helper.session.refused` | A message from another {harness} session was refused. | The same |
| `helper.session.setting` | What becomes of them is {harness}'s own setting, {setting}. | The line's tooltip |

### One task on several models (AGENTS-MODELS-01)

| Id | Text | Where it shows |
|---|---|---|
| `compare.heading` | Comparison | A part of Work |
| `composer.model.several` | Several models | The switch at the foot of the model picker |
| `composer.model.several.on` | one: {model} and {count} more; other: {model} and {count} more | The picker's button |
| `composer.model.several.other` | A model of another harness | A row of the picker while several are picked |
| `composer.model.several.most` | {most} models at most. | Why no further one can be ticked |
| `composer.model.several.noBranch` | This folder is on no branch. | Why the switch is off |
| `composer.model.several.cannot` | {harness} cannot take part in a comparison. | Why a model is off |
| `compare.note` | {all} models. Each works in a worktree of its own and costs what a turn costs. | Under the message box |
| `compare.again` | The next message goes to these {all} models too. | The same, after such a send |
| `compare.oneModel` | One model | Its button |
| `compare.head` | {all} models, {time} | The head of a comparison, after the task's words; the heading of its part in Work |
| `compare.thread` | {task}, {model} | The name of each of its threads |
| `compare.state.notStarted` | Could not start. | The same, before the reason |
| `compare.with` | Compare with | The same, with the other models under it |
| `compare.goOn` | Go on with this one | The same |
| `compare.chosen` | You went on with this one | The mark of the one that was chosen |
| `compare.settled` | one: {count} other thread settled; other: {count} other threads settled | The Undo toast |
| `compare.startAgain` | Start it again | At a model, and at a helper thread, that could not start |
| `compare.failed` | None of the models could start. | Under the message box, before the reason |
| `compare.close` | Take the comparison off this screen | The card's cross |
| `compare.differ` | {model} beside {other} | Diff's head, for two of them |

### Sending in the background (AGENTS-SEND-01)

| Id | Text | Where it shows |
|---|---|---|
| `background.send.about` | The thread starts, and you stay here. | Under it |
| `background.send.doing` | Starting “{thread}” | The notice at the window's foot |
| `background.send.begun` | “{thread}” has begun. | The same |
| `background.send.failed` | “{thread}” did not start. | The same, before the reason |
| `background.send.back` | Your words are back in the message box. | The same, after the reason |
| `background.send.aside` | Your words were put aside. | The same |
| `background.send.bring` | Bring it back | Its button, once the message box is empty |
| `background.send.unknown` | It is not known whether “{thread}” began. Look at the list before you send it again. | The same |

### In the background (AGENTS-BACKGROUND-01)

| Id | Text | Where it shows |
|---|---|---|
| `background.heading` | In the background | A part of Work |
| `background.none` | Nothing runs in the background. | The part without any |
| `background.count` | one: {count} thing runs in the background; other: {count} things run in the background | The line at the thread's end |
| `background.watch` | Listens to {name} | An entry |
| `background.wake` | Goes on at {time} | The same |
| `background.repeat` | {when}: {name} | The same; {when} is `timetable.when.*` or the harness's own words |
| `background.next` | Next at {time} | Under it |
| `background.until` | Until {date} | The same |
| `background.runs` | Runs on | The step in the turn it began in |
| `background.ended` | Ended | An entry that ended by itself |
| `background.stop.failed` | “{name}” could not be stopped. | Under the entry; the note line after `/stop`, before the reason |
| `background.stop.stuck` | “{name}” has not ended after 10 seconds. | Under the entry |
| `background.stop.force` | End it by force | Its button |
| `background.stop.all` | one: {count} thing was stopped.; other: {count} things were stopped. | The note line after `/stop`; the toast of an archived thread |
| `background.stop.none` | Nothing runs in the background here. | The note line after `/stop` with nothing to end |
| `background.tell` | Tell the agent when it ends | A switch in an opened entry |
| `background.tell.later` | The agent hears of it with your next message. | An entry that ended and began no turn |
| `background.output` | Its last lines | Over the lines of an opened entry |
| `background.output.none` | It has printed nothing yet. | In their place |
| `background.output.unknown` | {harness} does not pass on what it prints. | The same, for a program that was found by its process alone |
| `background.startedBy` | What started it | The way to its step, its terminal or its action |
| `background.away` | {harness} is not there right now. This is what ran at {time}. | Over the list |
| `background.after` | After {time} | After the line of a turn that a command's end began, and in an ended entry |
| `background.anew` | one: {harness} starts anew for this, and {count} thing it runs ends.; other: {harness} starts anew for this, and {count} things it runs end. | The question before a change that ends its session |
| `background.anew.do` | Start anew | Its other button |

### The page Running (AGENTS-RUNNING-01)

| Id | Text | Where it shows |
|---|---|---|
| `running.title` | Running | The page's name; its button at the foot of the list |
| `running.about` | Programs that Trebell Code and its agents started on this computer. | Under it |
| `running.reading` | Looking at what runs | The page, from 200 ms on |
| `running.failed` | Could not look at what runs. | Over the last list, before the reason |
| `running.processor` | Processor | Over the list; a column |
| `running.memory` | Memory | The same |
| `running.disk` | Disk | Over the list |
| `running.disk.free` | {free} free of {all} | Beside it |
| `running.ours` | Trebell Code: {amount} | Under each |
| `running.program` | Program | A column |
| `running.belongs` | Belongs to | The same |
| `running.since` | Runs since | The same |
| `running.itself` | Trebell Code itself | A row; what a program belongs to |
| `running.itself.cannot` | That is Trebell Code itself. | Why it has no button |
| `running.kind.terminal` | {shell} in {terminal} | A program's name |
| `running.kind.mcp` | The MCP server {server} | The same |
| `running.kind.page` | The page {title} | The same |
| `running.filter.agents` | Agents | A filter |
| `running.filter.commands` | Commands | The same |
| `running.filter.servers` | Servers | The same |
| `running.filter.terminals` | Terminals | The same |
| `running.filter.pages` | Pages | The same |
| `running.sort` | Order by | The button that orders the list |
| `running.sort.age` | How long it runs | One of its choices |
| `running.sort.thread` | Thread | The same |
| `running.past` | Highest: {amount} at {time} | The tooltip of the small line of the last hours |
| `running.end` | End it | A row's button; the question's other button |
| `running.end.doing` | Ending it | The same while it ends |
| `running.end.ask` | End “{name}”? | The question's title |
| `running.end.thread` | It belongs to “{thread}”. What it has not saved is lost. | Under it |
| `running.end.turn` | A turn of “{thread}” runs in it and ends with it. | The same, for a harness at work |
| `running.end.background` | one: {count} thing it runs in the background ends with it.; other: {count} things it runs in the background end with it. | The same |
| `running.end.server` | These threads go without it until their next message: {threads} | The same, for an MCP server |
| `running.end.plain` | What it has not saved is lost. | The same, for one that belongs to no thread |
| `running.end.keep` | Leave it running | Its safe choice |
| `running.end.refused` | {system} did not let Trebell Code end it. | Under the row |
| `running.rest` | Put to rest | A page's button |
| `running.rest.words` | What you typed there is not saved. | Why it is off, for a page with words of the person's |
| `running.rest.used` | It is in use right now. | The same, for one an agent works in, that is recorded, downloads or plays sound |
| `running.none` | Nothing but Trebell Code itself runs. | The list without any other |

### A task on the timetable (SCHEDULE-TASK-01)

| Id | Text | Where it shows |
|---|---|---|
| `timetable.none` | No task works in this thread. | The part of Work without any |
| `timetable.new` | New task | Its button; the page's; the form's name |
| `timetable.fromMessage` | Put it on the timetable | The arrow beside Send |
| `timetable.form.name` | Name | A field |
| `timetable.form.text` | What to do | The same |
| `timetable.form.when` | When | The same |
| `timetable.form.project` | Project | The same |
| `timetable.form.in` | In | The same |
| `timetable.in.new` | A new thread each time | Its first choice |
| `timetable.in.one` | One thread that goes on | Its second choice |
| `timetable.in.afresh` | One thread, begun afresh each time | Its third choice |
| `timetable.form.folder` | Works in | A field |
| `timetable.form.access.waits` | What asks waits until you are there. | Under the level |
| `timetable.form.cost` | Each run is a turn of {model}. | Under the form's button |
| `timetable.form.costMany` | one: Each run is a turn of {model}. That is {count} a week.; other: Each run is a turn of {model}. That is {count} a week. | The same, for more than 20 a week |
| `timetable.form.more` | More | The fold of the form |
| `timetable.form.check` | Check first | A field in it |
| `timetable.form.check.about` | The agent starts only when this command ends well and prints something. It gets what was printed. | Under it |
| `timetable.form.busy` | While its thread is busy | A field in it |
| `timetable.busy.wait` | Wait for its turn to end | Its first choice |
| `timetable.busy.join` | Go into the running turn | Its second choice |
| `timetable.form.missed` | When it was missed | A field in it |
| `timetable.missed.once` | Run it once, as soon as Trebell Code runs | Its first choice |
| `timetable.form.quiet` | Say nothing when there is nothing to report | A switch in it |
| `timetable.quiet.words` | If there is nothing to report, answer only: Nothing to report. | The sentence it adds, which the agent gets |
| `timetable.quiet.answer` | Nothing to report. | The answer that keeps a run quiet |
| `timetable.form.until` | Until | A field in it |
| `timetable.until.never` | No end | Its first choice |
| `timetable.until.day` | A day | Its second choice |
| `timetable.until.runs` | A number of runs | Its third choice |
| `timetable.kind.once` | Once | What the field When offers |
| `timetable.kind.every` | Every so often | The same |
| `timetable.kind.times` | On days of the week | The same |
| `timetable.kind.month` | On days of the month | The same |
| `timetable.when.once` | {day} at {time} | A task's times in words |
| `timetable.when.minutes` | Every {number} minutes, from {time} | The same |
| `timetable.when.hour` | Every hour, from {time} | The same |
| `timetable.when.hours` | Every {number} hours, from {time} | The same |
| `timetable.when.days` | Every {number} days at {time} | The same |
| `timetable.when.weeks` | Every {number} weeks, {day} at {time} | The same |
| `timetable.when.daily` | Every day at {times} | The same |
| `timetable.when.weekdays` | Weekdays at {times} | The same |
| `timetable.when.weekend` | Saturday and Sunday at {times} | The same |
| `timetable.when.week` | {days} at {times} | The same |
| `timetable.when.month` | On {days} of the month at {times} | The same |
| `timetable.when.monthLast` | On the last day of the month at {times} | The same |
| `timetable.when.monthAndLast` | On {days} and the last day of the month at {times} | The same |
| `timetable.when.zone` | {when}, {zone} | The same, with a time zone of its own |
| `timetable.zone.other` | Another time zone | Under the times |
| `timetable.zone.this` | This computer's time | The first entry of the list |
| `timetable.next` | Next: {times} | Under the times: the next three runs |
| `timetable.next.none` | None of these times is still to come. | The same |
| `timetable.put` | Put it on | The form's button |
| `timetable.put.doing` | Putting it on | The same while it runs |
| `timetable.put.failed` | Could not put it on the timetable. | Over the button, before the reason |
| `timetable.wrong.least` | The least is 5 minutes. | Under the field |
| `timetable.wrong.times` | {most} times a day at most. | The same |
| `timetable.wrong.past` | This time is over. | The same |
| `timetable.wrong.empty` | Say what the agent should do. | The same |
| `timetable.wrong.many` | {most} tasks at most. Delete one first. | Over the button |
| `timetable.closes` | Tasks run while Trebell Code is open. Closing the window ends it. | The form and the page, while it does not run on |
| `timetable.keepRunning` | Keep it running | Its button |
| `timetable.line` | “{task}”, {time} | Overview's line; the row in Work |
| `timetable.state.stopped` | Stopped by itself | A task's state |
| `timetable.state.over` | Over | The same |
| `timetable.why.signedOut` | {harness} was signed out three times in a row. | The same |
| `timetable.pausedOut` | one: Paused. {count} run was left out.; other: Paused. {count} runs were left out. | A task that is paused |
| `timetable.waiting` | Task “{task}” | An entry of "What waits here" (PANEL-MEMORY-01) |

### A run (SCHEDULE-RUN-01)

| Id | Text | Where it shows |
|---|---|---|
| `timetable.run.checks` | Checks first | A run's state |
| `timetable.run.notNeeded` | Nothing to do | The same: the check printed nothing |
| `timetable.run.waits` | Waits for its thread | The same |
| `timetable.run.later` | Waits until {time} | The same: the plan is used up |
| `timetable.run.runs` | Runs | The same |
| `timetable.run.nothing` | Nothing to report | The same |
| `timetable.run.missed` | Missed | The same, before the reason |
| `timetable.run.missed.closed` | Trebell Code was not running. | The reason |
| `timetable.run.missed.asleep` | The computer was asleep. | The same |
| `timetable.run.missed.away` | {environment} did not answer. | The same |
| `timetable.run.missed.plan` | The plan was used up for a day. | The same |
| `timetable.run.late` | Late, was due at {time} | Beside a run that was made up for |
| `timetable.run.checkFailed` | Its check ended with {code}. | Why a run failed |
| `timetable.run.checkSlow` | Its check took longer than {time}. | The same |
| `timetable.run.thread` | {task}, {date} | The name of a run's own thread |

### The page Timetable, and asking an agent (SCHEDULE-PAGE-01, SCHEDULE-ASK-01)

| Id | Text | Where it shows |
|---|---|---|
| `timetable.empty` | Nothing is on the timetable. A task gives an agent its words at set times. | The page without a task |
| `timetable.reading` | Reading the timetable | The page, from 200 ms on |
| `timetable.runNow` | Run now | A row's menu; Work |
| `timetable.runNow.failed` | Could not start this run. | Under the row, before the reason |
| `timetable.failed` | Could not change “{task}”. | The same, for a pause, a new name, a copy or a deletion the server refused |
| `timetable.runs` | Its runs | Over the list of an opened task |
| `timetable.runs.none` | It has not run yet. | In its place |
| `timetable.last` | {state}, {time} | A row's last run |
| `timetable.filter.on` | On | A filter |
| `timetable.filter.failed` | Failed lately | The same |
| `timetable.over` | one: Over, {count}; other: Over, {count} | The fold of tasks whose last run has been |
| `timetable.madeBy` | Put on by “{thread}” | A task an agent made |
| `timetable.deleted` | Task deleted | The Undo toast |
| `timetable.changedElsewhere` | This task was changed elsewhere. | Over the form's button |

### Found by the search of Settings

| Id | Text | Where it shows |
|---|---|---|
| `goal.search` | Budget of a goal | A result of the search of Settings that opens Work at Goal. The others there are `panel.line.timetable`, `running.title` and `composer.model.several` |

## Recovery (23-recovery)

`{thread}` is a thread's title, `{harness}` a harness's name, `{model}` a model's, `{program}` a program's or a command line, `{folder}` a path, `{version}` a version, `{time}` a time of day, `{day}` a date, `{size}` a size and `{share}` a share. A title, a path, a command line and what a program wrote are data and have no string here.

The start page is drawn without the window's code; its texts are taken from the same rows as it is built. What the command `trebell` prints in a terminal is the command's own and stands in DESKTOP-COMMAND-01.

It uses these too, which stand elsewhere in this file, as does the desktop's part of step 4: `sidebar.harness.starting` ("Starting", the start page's first line); `running.end.keep` ("Leave it running", before quitting and before an agent starts anew); `palette.cmd.leaveFullScreen` ("Leave the whole screen", in the place of Maximize); `browser.menu.ownWindow` ("In a window of its own", a row's mark), `sidebar.menu.window` ("Open in a window of its own"), `sidebar.menu.back` ("Bring it back"); `sidebar.undo`, `composer.draw.redo`, `action.copy`, `terminal.menu.paste`, `terminal.menu.all`, `files.add`, `action.open`, `browser.menu.search`, `browser.menu.copyLink`, `browser.menu.copyPicture`, `browser.menu.savePicture`, `conv.formula.copy` (the menu of the right mouse button); `composer.add.window`, `composer.add.screen`; `browser.asks.allow` ("Allow"); `conv.error.whatHappened` ("What happened"); `composer.chip.again` ("Try again"); `pull.noProject.clone` ("Clone it"); `environment.state.new` ("Not used yet"), `browser.use.takeBack` ("Take back"); `browser.captures.cutOff` ("Cut off"), `diff.back.later.show` ("Show them"); `log.harness.restart` ("Start the agent anew"); `helper.hand.doing` ("Handing over to {harness}", the working line while a fresh session is made ready); `panel.opening`; `notice.more` ("{count} more", in the question before quitting); `settings.about.update.*`, `settings.general.askFirst.quit`, `access.*`, `harness.*`, `action.*`, `format.*`, `panel.off.*` and the commands' names in the table of commands.

### A start that fails (RECOVERY-START-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.start.title` | Trebell Code could not start | The start page's heading |
| `recovery.start.port` | {program} uses port {port}, which Trebell Code needs. | Its sentence |
| `recovery.start.portUnknown` | Another program uses port {port}, which Trebell Code needs. | The same, where Windows does not name it |
| `recovery.start.portOurs` | A Trebell Code from before still runs and does not answer. | The same |
| `recovery.start.newer` | This Trebell Code is too old for your threads. Version {version} has worked with them since. | The same |
| `recovery.start.damaged` | The file with your threads is damaged. | The same |
| `recovery.start.busy` | Another program holds the file with your threads. | The same |
| `recovery.start.noRoom` | Trebell Code needs {needs} on {disk} for a copy of your threads before it changes them. {free} are free. | The same |
| `recovery.start.noWrite` | Trebell Code may not write in {folder}. | The same |
| `recovery.start.changeFailed` | Your threads could not be brought up to date. They are as they were. | The same |
| `recovery.start.server` | Trebell Code's server ended as it started. | The same, before its last line |
| `recovery.start.keepsEnding` | Trebell Code's server ended three times within five minutes. | The same |
| `recovery.do.port` | Use another port | The same |
| `recovery.do.port.ask` | Use another port? | The question after it, whose button is the same |
| `recovery.do.port.about` | Drafts and the arrangement of your windows stay with the old one. | Under it |
| `recovery.do.endOurs` | End it and start | A button |
| `recovery.do.newer` | Look for a newer version | The same |
| `recovery.do.copy` | Bring back the copy of {day} | The same, for a damaged file |
| `recovery.do.startCopy` | Start with the copy of {day} | The same, for a version too old |
| `recovery.do.copy.ask` | Bring back the copy of {day}? | The question after the first |
| `recovery.do.startCopy.ask` | Start with the copy of {day}? | The question after the second |
| `recovery.do.copy.after` | one: What came after it is not in it: {count} thread. The file as it is now is kept beside it.; other: What came after it is not in it: {count} threads. The file as it is now is kept beside it. | Under both |
| `recovery.do.copy.afterUnknown` | What came after it is not in it. The file as it is now is kept beside it. | The same, where that cannot be counted |
| `recovery.do.repair` | Repair it | A button |
| `recovery.do.empty` | Start without threads | The same |
| `recovery.do.empty.ask` | Start without threads? | The question after it |
| `recovery.do.empty.about` | A new, empty file is begun. The damaged one is kept beside it. | Under it |
| `recovery.do.withoutCopy` | Go on without a copy | A button |
| `recovery.do.withoutCopy.ask` | Go on without a copy? | The question after it |
| `recovery.do.withoutCopy.about` | If the change breaks off, there is nothing to go back to. | Under it |
| `recovery.do.openFolder` | Open the folder | A button |
| `recovery.do.copyText` | Copy this | The same |
| `recovery.repair.doing` | Repairing the file with your threads | While it repairs, beside its share |
| `recovery.repair.done` | one: {saved} of {all} threads were brought over. {count} could not be read whole.; other: {saved} of {all} threads were brought over. {count} could not be read whole. | What came of it |
| `recovery.repair.all` | All {all} threads were brought over. | The same, when nothing is missing |
| `recovery.repair.failed` | The file could not be repaired. | The same, before the reason |
| `recovery.do.open` | Open Trebell Code | The button after a repair |
| `recovery.thread.damaged` | This thread cannot be read. The file with your threads is damaged in places. | A thread that cannot be read while Trebell Code runs |
| `recovery.thread.repair` | Restart and repair | Its button |
| `recovery.server.again` | Trebell Code's server had ended and was started again. | The small notice |

### A window that broke (RECOVERY-WINDOW-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.window.again` | This window stopped working and is loaded again. | The start page |
| `recovery.window.memory` | It ran out of memory. | After it |
| `recovery.window.next` | It stopped working again. The next try is in {clock}. | The same |
| `recovery.window.stopped` | It stopped working again and again. | The same, once nothing is tried any more |
| `recovery.window.now` | Load it now | A button |
| `recovery.window.plain` | Load it without what was open | The same, and the error screen's fourth |
| `recovery.window.back` | This window was loaded again at {time}. Your agents went on. | At its foot, for ten seconds |
| `recovery.graphics.failing` | This computer's graphics driver keeps failing. Trebell Code is drawn without it for now, which is slower. | The notices lane |
| `recovery.graphics.keep` | Draw without it from the next start on | Its button |
| `recovery.graphics.off` | Drawn without the graphics card. | Under the version in About |
| `recovery.graphics.on` | Use it again | Its button |

### After a restart (RECOVERY-RESTART-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.restart.off` | Trebell Code was closed while this ran. | The end of a turn that was cut off |
| `recovery.restart.unknown` | “{step}” was running as Trebell Code was closed. Look what it did before you go on. | The same, for a step whose end is not known |
| `recovery.restart.unknownMany` | one: {count} step was running as Trebell Code was closed. Look what it did before you go on.; other: {count} steps were running as Trebell Code was closed. Look what they did before you go on. | The same, for several |
| `recovery.restart.loop` | Trebell Code was closed 3 times within 5 minutes while this went on. It is left to you. | The same |
| `recovery.restart.failed` | This could not go on after the restart. | The same, before the reason |
| `recovery.restart.ended` | Ended with the restart: {names}. | Under a thread's last turn |
| `recovery.restart.helper` | The helper {name} | A name in it |
| `recovery.restart.again` | Start {program} again | Its button |
| `recovery.restart.many` | one: {count} thread was cut off as Trebell Code was closed.; other: {count} threads were cut off as Trebell Code was closed. | The small notice |
| `recovery.restart.goOn` | Go on with all | Its button |
| `recovery.restart.goOnOne` | Go on with it | The same, for one |
| `threads.has.cutOff` | A turn that was cut off | A value of the filter Has on All threads (SIDEBAR-ALL-01) |

### The harness (RECOVERY-HARNESS-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.harness.died` | {harness} stopped: {why} | The end of a turn, or under the last one |
| `recovery.harness.diedNoWhy` | {harness} stopped without saying why. | The same |
| `recovery.harness.starts` | Your next message starts it again. | After it |
| `recovery.harness.noStart` | {harness} does not start: {why} | The same |
| `recovery.harness.noAnswer` | {harness} did not answer, so it was ended. Your next message starts a new one. | The same |
| `recovery.harness.silent` | No word from {harness} yet | The live line, beside its clock |
| `recovery.harness.silentEnd` | {harness} gave no answer for 15 minutes, so the turn was ended. | The end of a turn |
| `recovery.harness.broken` | The connection to {harness} broke. | A retry's line |
| `recovery.harness.brokenAfter` | The connection broke after this was written. | A quiet line under a reply that is whole |
| `recovery.harness.refused` | OpenAI does not take a part of this conversation that Codex kept under another account. | The end of a turn |
| `recovery.harness.fresh` | Go on in a fresh {harness} | Its button |
| `recovery.harness.outgrown` | This thread has grown past what {model} can take, and it could not be compacted. | The end of a turn |
| `recovery.harness.summary` | Go on with a summary | Its button |
| `recovery.harness.sendsAgain` | Your last message is sent again with it. | The tooltip of both |
| `recovery.harness.given` | A new session goes on here. It was given {fit} of {entries} earlier entries. | The first line of that turn |
| `recovery.agent.next` | The agent starts anew with your next message. | The note line |
| `recovery.agent.question` | Start {harness} anew? | The question |
| `recovery.agent.ends` | one: {count} thing it runs ends with it:; other: {count} things it runs end with it: | Under it, over their names |

### The network (RECOVERY-NETWORK-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.network.changed` | The network changed. {harness} is connecting again. | The live line |
| `recovery.network.none` | Waiting for the network | The same |
| `recovery.network.certificate` | The certificate of {address} was made by “{maker}”, which this computer does not trust. | The end of a turn, and wherever a request failed for it |
| `recovery.folder.noAnswer` | {folder} does not answer. | A project's surfaces, for a folder that does not answer (PERF-P12) |

### Low on room (RECOVERY-ROOM-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.room.memory` | Memory is nearly used up, {free} of {all} are free. | The notices lane |
| `recovery.room.disk` | The disk {disk} is nearly full, {free} are free. | The same |
| `recovery.room.processor` | The processor has been fully busy for a while. | The same |
| `recovery.room.on` | On {place}: | Before it, for another system |
| `recovery.room.most` | {harness} in “{thread}” takes {size}. | After it, for the two that take the most, a sentence each |
| `recovery.room.mostProcessor` | {harness} in “{thread}” takes {share} of it. | The same, for the processor |
| `recovery.room.stop` | Stop one | Its first button |
| `recovery.room.later` | Later | Its second button |
| `recovery.room.later.hour` | For an hour | A choice of it |
| `recovery.room.later.tomorrow` | Until tomorrow | The same |
| `recovery.room.later.over` | Until this is over | The same |
| `recovery.room.stood` | This computer stood still for {duration}, until {time}. | The notices lane |
| `recovery.room.full` | The disk {disk} is full. What your agents write is held until there is room. | The same |
| `recovery.room.fullMessage` | The disk is full, so this could not be kept. It stays here. | The note line |
| `recovery.room.fullTurn` | The disk is full, so this turn was stopped. What it wrote until then is kept. | The end of a turn |
| `recovery.room.copies` | one: Delete {count} older copy, {size}; other: Delete {count} older copies, {size} | A button of the full disk's line |

### Files that are linked (RECOVERY-FILES-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.files.linkGone` | The link to your settings leads to a folder that is not there. | A setting's row, after `settings.saveFailed`, for `link-gone` |

### The log (RECOVERY-LOG-01)

| Id | Text | Where it shows |
|---|---|---|
| `recovery.log.gather` | Gather a report | The second button at `settings.about.log` |
| `recovery.log.gather.doing` | Gathering a report | The same while it runs, and the job's name |
| `recovery.log.done` | The report is in Downloads: {name}, {size}. Read it before you send it anywhere. | Under it |
| `recovery.log.ask` | Let an agent look for the fault | The third one there |
| `recovery.log.ask.words` | Something is wrong with Trebell Code: | The draft it opens; the person goes on writing |
| `recovery.log.ask.chip` | How to look for a fault | The name of the text that goes along |
| `recovery.log.ask.none` | None of your harnesses is ready. | Why the button is off |

## Projects and environments (24-projects)

`{thread}` and `{title}` are a thread's title, `{project}` a project's name, `{section}` a section's, `{place}` the name of a WSL system or a linked computer. A folder, a branch, a command line, a note and what a program said are data and have no string here. A count that reads the same for one and for many has both forms all the same, as `notice.more` has.

It uses these too, which stand elsewhere in this file, as does the list of threads of step 4: `action.retry`, `action.cancel`, `action.save`, `action.save.doing`, `action.delete`, `action.remove`, `action.edit`, `action.add`, `action.copy`, `action.open`, `action.lookAgain`, `action.test`, `action.install`, `action.signIn`, `action.bringIn`, `action.dismiss`; `settings.more`, `settings.value.none`, `settings.field.name`, `settings.field.address`, `settings.leave`, `settings.leave.about`, `settings.leave.keep`, `settings.leave.leave`, `settings.storage.never`; `panel.off.*`, `panel.opening`, `panel.open.rename`, `panel.open.copyPath`, `palette.none`; `files.menu.openIn`, `files.menu.showInFolder`, `files.menu.copy.path`, `settings.shortcuts.cmd.openInEditor`; `sidebar.section.*`, `sidebar.menu.*`, `sidebar.undo.*`, `sidebar.fail.*`, `sidebar.snooze.*`, `sidebar.status.*`, `sidebar.loadFailed`, `sidebar.empty`, `sidebar.row.menu`, `sidebar.newThread`; `gitTab.part.pulls`, `gitTab.part.issues`, `gitTab.part.worktrees`, `gitTab.noBranch`, `gitTab.none.start`, `gitTab.step.*`, `gitTab.publish.*`; `pull.link`, `pull.unlink`, `pull.unlinked`, `pull.linked`, `pull.failed.unlink`, `pull.picked`, `pull.picked.none`, `pull.filter.project`, `pull.sort.activity`, `pull.sort.age`, `pull.list.field`, `issue.link`, `issue.unlinked`; `worktree.move`, `worktree.move.worktree`, `worktree.move.project`, `worktree.move.waits`, `worktree.same`, `worktree.add.branch`, `worktree.gone`, `worktree.goesToo`, `settings.job.cancelling`; `start.*`, `header.general`, `header.newThread`, `header.terminal`; `composer.agent`, `composer.drop.thread`, `composer.drop.off`; `conv.limit.resets`, `conv.save`, `conv.stop`, `conv.working.step.clone`; `settings.shortcuts.cmd.projects`, `settings.shortcuts.cmd.environments`, `settings.shortcuts.cmd.copyConversation`, `settings.shortcuts.cmd.sideQuestion`; `panel.line.timetable`, `running.title`, `running.sort`, `helper.hand`, `work.sides`, `goal.budget.helpers`, `background.anew` and `background.anew.do` (the question before a move that ends what a harness runs); `git.host.*`, `harnesses.state.*`, `format.*`.

### The page and the menu (PROJECT-PAGE-01, PROJECT-MENU-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.reading` | Reading the projects | The page, from 200 ms on |
| `project.none` | No projects yet. Open a folder, make a new one or clone one. | The page with no project, over its three buttons |
| `project.failed` | Could not read the projects. | The page, before the reason; the start screen keeps `projects.failed` |
| `project.noGit` | No Git | A row, for a folder without a repository |
| `project.at` | {project}, {place} | A project that is not on this computer, where a thread's row or tooltip names it |
| `project.threads` | one: {count} thread; other: {count} threads | A row |
| `project.threads.work` | one: {count} at work; other: {count} at work | After it |
| `project.threads.wait` | one: {count} waits for you; other: {count} wait for you | The same |
| `project.threads.all` | one: All {count}; other: All {count} | Under the newest threads of an opened project |
| `project.sort.opened` | Opened last | How the page is sorted |
| `project.sort.mine` | In my order | The same |
| `project.group` | one: {repository}, {count} folder; other: {repository}, {count} folders | The line over folders of one repository |
| `project.archived` | one: Archived, {count}; other: Archived, {count} | A folded part under the list |
| `project.removed` | one: Removed lately, {count}; other: Removed lately, {count} | The same |
| `project.bringBack` | Bring back | A row in these two |
| `project.remove.done` | {project} removed | The toast, with Undo |
| `project.archive.done` | {project} archived | The same |
| `project.tasksGoOn` | one: {count} task on the timetable goes on.; other: {count} tasks on the timetable go on. | After either, with the way to Timetable |
| `project.removed.until` | Until {date} | A row under Removed lately: until when it can be brought back |
| `project.back.done` | {project} is back | The same, without Undo |
| `project.back.failed` | Could not bring {project} back. | The toast's place, before the reason |
| `project.remove.failed` | Could not remove {project}. | Its row, before the reason |
| `project.save.failed` | Could not change {project}. | The same; beside the control it was changed with |
| `project.remove.ask` | Remove {project} while it clones? | The question |
| `project.remove.ask.about` | The clone is stopped, and what came in so far is deleted. | Under it |
| `project.note` | What should you remember about it? | The empty field for a note |
| `project.part.note` | Note | A part's heading |
| `project.part.threads` | Threads | The same |
| `project.part.actions` | Actions | The same |
| `project.part.hooks` | Hooks | The same |
| `project.part.repositories` | Repositories | The same |
| `project.settings` | Settings of this project | The last part; the project's menu |
| `project.settings.own` | one: Settings of this project, {count} its own way; other: Settings of this project, {count} its own way | The same, once it does something its own way |
| `project.recipes` | one: Recipes, {count}; other: Recipes, {count} | The same part |
| `project.run` | Run | The project's menu; an action |
| `project.onlyThreads` | Only its threads | The project's menu |
| `project.pulls` | Its pull requests | The same |
| `project.worktrees` | Its worktrees | The same |
| `project.look` | Name and icon | The same |
| `project.actionsHooks` | Actions and hooks | The same |
| `project.favourite` | Favourite | The same; the star's tooltip |
| `project.favourite.not` | Not a favourite | The same, on one that is |
| `project.archive` | Archive | The same |
| `project.all` | All projects | The same; the menu at General chat |
| `project.addAgain` | Add it again | The header's menu, for a thread whose project was removed |
| `project.newGeneral` | New General chat | The menu at General chat |
| `project.moveHere` | Move to a project | The same |
| `project.makeIt` | Make it a project | The same; the menu of a General chat's thread |

### Adding a folder (PROJECT-ADD-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.drop` | Drop it to make it a project | Over the list and the page, while a folder is pulled over them |
| `project.drop.files` | Files can go into a message. | In a line, when files came along |
| `project.is.inside` | It lies in the repository {folder}, so an agent's Git works on all of that. | Under the picker and in the opened project |
| `project.is.inside.do` | Open {folder} instead | Its button; also for a worktree, with the project's name |
| `project.is.worktree` | It is a worktree of {project}. | The same |
| `project.is.several` | one: It holds {count} repository.; other: It holds {count} repositories. | The same |
| `project.is.several.do` | Choose which ones count | Its button |
| `project.is.none` | It has no Git repository, so nothing can be put back. | The same, with `gitTab.none.start` |
| `project.is.whole` | It is a whole drive, or your home folder: agents would work in all of it. | The same |
| `project.is.whole.do` | Pick another folder | Its button |
| `project.wsl.first` | It runs in {place}, with the programs installed there. | The same, for the first folder of a WSL system |
| `project.wsl.see` | See {place} | Its button |
| `project.wsl.on` | Switch {place} on | The same, for one that is switched off |
| `project.add.docker` | This system is Docker Desktop's own. Agents do not run there. | Why a folder was not added |
| `project.add.noAccess` | {system} does not let you open this folder. | The same; Windows, macOS or Linux |
| `project.add.looking` | Looking at {folder} | Under the picker and on the page, from 200 ms on, while a folder is looked at |
| `project.folder.take` | Open this one | The list of folders of another system |
| `project.folder.up` | One folder up | The same |
| `project.folder.none` | No folder in here. | The same |
| `project.folder.more` | one: {count} more; other: {count} more | At its end |

### Making one (PROJECT-NEW-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.make.where` | In which folder | A field of the form |
| `project.make.git` | With a Git repository and a first commit | A tick |
| `project.make.publish` | Put it on {host} too, private | The same |
| `project.make.files` | one: Take along what this chat made, {count} file; other: Take along what this chat made, {count} files | The same, for a General chat |
| `project.make.alsoOther` | Another chat wrote it too, so it is copied. | A file in the list this opens to |
| `project.make.do` | Make it | The form's button |
| `project.make.step.folder` | Making the folder | While it runs |
| `project.make.step.git` | Starting Git | The same |
| `project.make.step.publish` | Making the repository on {host} | The same |
| `project.make.step.push` | Pushing | The same |
| `project.make.step.files` | one: Bringing {count} file along; other: Bringing {count} files along | The same, last of all, for the files of a General chat |
| `project.make.noName` | A folder cannot have this name. | Under the name |
| `project.make.exists` | There is a folder of this name already. | The same |
| `project.make.openIt` | Open it as a project | Its button |
| `project.make.failed` | Could not make the project. | The form, before the reason |
| `project.make.notPublished` | It is here, and not on {host}. | After it, before the reason, with `action.retry` |
| `project.make.noCommit` | It is here, without its first commit. | The same, before Git's words |

### Cloning (PROJECT-CLONE-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.clone.field` | Address, or owner and name | The form's field |
| `project.clone.on` | {repository} on {host} | The card |
| `project.clone.on.private` | {repository} on {host}, private | The same |
| `project.clone.notFound` | Not found for {account}. | The same |
| `project.clone.notFound.nobody` | Not found, and nobody is signed in there. | The same |
| `project.clone.branch` | The branch {branch} | What the address holds besides |
| `project.clone.file` | The file {file} | The same |
| `project.clone.commit` | The commit {commit} | The same |
| `project.clone.into` | In {folder} | The folder it goes into, a button |
| `project.clone.tidy` | In tidy folders, by host and owner | A tick |
| `project.clone.do` | Clone it | The form's button |
| `project.clone.noFolder` | Pick a folder for it first. | At the folder |
| `project.clone.exists` | There is a folder named {name} in {folder} already. | The same |
| `project.clone.row` | Cloning, {percent} | A project's row, whose name stands there already |
| `project.clone.waiting` | Waiting to clone | A clone that waits its turn |
| `project.clone.stopped` | The clone of {project} was stopped. | A project's row |
| `project.clone.cutOff` | Trebell Code was closed while it cloned. | The same |
| `project.clone.overHttps` | {host} refused this computer's SSH key, so it is cloned over HTTPS. | The line, when the other way in was taken |
| `project.clone.overSsh` | {host} asked for a sign-in, so it is cloned over SSH. | The same |
| `project.clone.bothRefused` | {host} refused both ways in. | Before the two reasons |
| `project.clone.notOpened` | It is cloned, but {name} could not be opened. | At its end, before the reason |
| `project.clone.try` | Try {pull} | Its button at the end, for a pull request (GIT-TRY-01) |

### Name and icon (PROJECT-LOOK-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.name.empty` | A project needs a name, so the saved one is back. | Under the name |
| `project.icon` | Icon of {project} | The name of the icon's button |
| `project.icon.from` | From {file} | Under the first choice, As it came, where an icon was found |
| `project.icon.letters` | Letters | A choice |
| `project.icon.emoji` | An emoji | The same |
| `project.icon.picture` | A picture | The same |
| `project.icon.asItCame` | As it came | The first choice |
| `project.icon.colour` | Colour of the icon | The name of its colours |
| `project.icon.refused` | Could not use {file} as the icon. Pick a PNG, JPEG, WebP or GIF picture. | Under the choices |
| `project.icon.tooBig` | {file} is over 1.4 MB. Pick a smaller picture. | The same |

### Actions (PROJECT-ACTIONS-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.actions.none` | Commands you run often, such as a web server, tests or a set-up, can stand here and run with one press. | The part with none |
| `project.action.new` | New action | Its button, and under the header's list of actions |
| `project.action.unnamed` | Action {number} | The name of one that got none |
| `project.action.full` | one: There is {count} of them already.; other: There are {count} of them already. | The tooltip of New action and of New hook, once there are as many as a project can have |
| `project.action.command` | Command | A field; also of a hook |
| `project.action.page` | Its page | The same |
| `project.action.showPage` | Show it when the action runs | A tick under it |
| `project.action.byItself` | Runs by itself | A field |
| `project.action.byItself.worktree` | In a new worktree | Its first tick |
| `project.action.waits` | The agent waits for it | Under it |
| `project.action.away` | When its thread is settled or archived | Its second tick; the tick of `project.action.ends` |
| `project.action.ends` | Ends by itself | A field |
| `project.action.deleteAsk` | Delete the action “{name}”? | The question |
| `project.action.deleteAsk.about` | Its command and settings are lost. | Under it; also for a hook |
| `project.action.tookOver` | It sets up new worktrees now, in place of “{name}”. | Under the tick, when another one had it |
| `project.action.line` | Line {line} ended with {code}. | At an action of several lines |
| `project.action.failed` | Could not save the action. | The form, before the reason |
| `project.action.runFailed` | Could not run {name}. | At the action, before the reason |
| `project.action.offers` | one: {file} offers {count} command; other: {file} offers {count} commands | Over the list; `{file}` is `package.json` or `trebell.json` |
| `project.action.offers.both` | one: {first} and {second} offer {count} command; other: {first} and {second} offer {count} commands | The same, when both do |
| `project.action.bring` | Bring it in | At an offer |
| `project.action.bringAll` | Bring in all | Over them |
| `project.action.changed` | {file} has another command for it now. | At an action that was brought in |
| `project.action.look` | Look at both | Its first button |
| `project.action.take` | Take the new one | Its second button |
| `project.file.workspace` | {file} asks for a worktree for each new thread. | Over the list |
| `project.file.folder` | {file} asks for new threads to work in the project's folder. | The same |
| `project.file.submodules` | {file} says which submodules a worktree gets. | The same |
| `project.file.use` | Use that | Its button |
| `project.file.nothing` | Nothing in trebell.json that Trebell Code reads. It reads actions, workspace and submodules. | The same |
| `project.away.ended` | {name} ended | After "Thread settled" in the toast |
| `project.away.runs` | {name} runs | The same |

### Hooks (PROJECT-HOOKS-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.hooks.none` | A command that must pass, such as a linter before each push, can stand here. | The part with none |
| `project.hooks.about` | They hold for what you have Trebell Code do. An agent's own Git runs the repository's hooks alone. | Under the heading |
| `project.hook.new` | New hook | Its button |
| `project.hook.when` | When | A field |
| `project.hook.when.checks` | Before a turn's checks count as passed | Its first value |
| `project.hook.when.before` | Before Git changes something | Its second value |
| `project.hook.when.after` | After Git changed something | Its third value |
| `project.hook.for` | For | A field |
| `project.hook.for.all` | Every one | Its first value |
| `project.hook.for.pull` | Pull request | A value, after Commit, Push and Pull |
| `project.hook.fails` | When it fails | A field |
| `project.hook.fails.stop` | Stop it | Its first value |
| `project.hook.fails.warn` | Warn and go on | Its second value |
| `project.hook.time` | Time, in seconds | A field |
| `project.hook.runs` | Runs now | A hook's row, while it runs |
| `project.hook.stopped.commit` | {hook} stopped the commit. | The same, once it did |
| `project.hook.stopped.push` | {hook} stopped the push. | The same |
| `project.hook.stopped.pull` | {hook} stopped the pull. | The same |
| `project.hook.stopped.pullRequest` | {hook} stopped the pull request. | The same |
| `project.hook.stopped.merge` | {hook} stopped the merge. | The same |
| `project.hook.stopped.publish` | {hook} stopped the project from going online. | The same |
| `project.hook.stopped.worktree` | {hook} stopped the new worktree. | The same |
| `project.hook.warned` | {hook} did not pass. | A warning, once the action is done |
| `project.hook.slow` | {hook} took longer than {duration}. | The reason |
| `project.hook.passed` | Passed, {time} | A hook's row |
| `project.hook.failedAt` | Ended with {code}, {time} | The same |
| `project.hook.deleteAsk` | Delete the hook “{name}”? | The question |
| `project.hook.failed` | Could not save the hook. | The form, before the reason |

### A thread that moves, and a folder that is gone (PROJECT-MOVE-01, PROJECT-GONE-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.move.doing` | Moving to {project} | On its row and at the foot of the message box, from 200 ms on |
| `project.move.done` | Goes on in {project}. | One line in the conversation |
| `project.move.doneNew` | Goes on in {project}, in a new session that was handed the messages before. | The same, where the harness began a new one |
| `project.move.general` | Goes on as a General chat. | The same, without a project |
| `project.move.ended` | one: {count} thing it ran ended: {names}.; other: {count} things it ran ended: {names}. | Behind it, where something was started after the question |
| `project.move.left` | one: {count} file it changed stays in {project}.; other: {count} files it changed stay in {project}. | After "Moved to docs" in the toast |
| `project.move.away` | {harness} is not there in {place}. | Why a thread was not moved |
| `project.gone` | The folder {folder} is not there. | The note line, Files, Diff, Git and the project's row |
| `project.gone.drive` | The drive {drive} is not there. | The same |
| `project.gone.noAccess` | {system} does not let you open the folder {folder}. | The same |
| `project.gone.elsewhere` | It is somewhere else | Its second way on, after Look again |
| `project.gone.without` | Go on without it | Its third way on |
| `project.gone.row` | Its folder is gone | The project's row |
| `project.gone.where` | Where is it | Its button |
| `project.gone.found` | {project} is now in {folder}. | The toast, with Undo |
| `project.gone.threads` | one: {count} thread goes on there.; other: {count} threads go on there. | After it |
| `project.gone.worktrees` | one: {count} worktree goes on there.; other: {count} worktrees go on there. | The same |
| `project.gone.other` | This is another repository, {repository}. | The question |
| `project.gone.other.use` | Use it all the same | Its main button |
| `project.gone.other.pick` | Pick another | Its second button |
| `project.gone.join` | {project} is in this folder already. Bring its threads together? | The question |
| `project.gone.join.do` | Bring them together | Its main button |
| `project.gone.taking` | Taking the folder over | In the sentence's place, from 200 ms on |
| `project.gone.failed` | Could not take the folder over. | In the question's place, before the reason |

### Several repositories (PROJECT-REPOS-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.repositories.branches` | one: {count} branch; other: {count} branches | The header, a row and the message box, where they differ |
| `project.repositories.many` | Pick the ones an agent works in. | The part, with more than ten found |
| `project.repositories.new` | {repository} is new here. | The part and the thread, with Undo |
| `project.repositories.left` | {repository} is not here any more. | The part |
| `gitTab.commitEach` | one: Commit in {count} repository; other: Commit in {count} repositories | The arrow beside Commit |
| `gitTab.commitEach.done` | Committed in {repositories}. | At its end |
| `gitTab.commitEach.not` | {repository}: {reason} | After it, for each one that was not |
| `gitTab.commitEach.waits` | {repository} is not ready for a commit. | Why nothing was begun, before the reason |
| `worktree.beside` | What lies beside the repositories is not in it. | The tooltip of New worktree |

### Environments (PROJECT-ENV-01)

| Id | Text | Where it shows |
|---|---|---|
| `environment.here` | This computer | The first row |
| `environment.kind.wsl` | WSL system | A row |
| `environment.kind.ssh` | Linked computer, {address} | The same |
| `environment.state.new` | Not used yet | The same |
| `environment.use` | Use it | Its button |
| `environment.checking` | Checking {place} | The page's line, and the first step of a message there |
| `environment.state.away` | Not reached | A row |
| `environment.state.off` | Switched off | The same |
| `environment.state.gone` | No longer on this computer | The same |
| `environment.notLookedAt` | Not looked at | In the place of what a look that failed would have found |
| `environment.projects` | one: {count} project; other: {count} projects | A row |
| `environment.reading` | Looking at the environments | The page, from 200 ms on |
| `environment.failed` | Could not look at them all. | Over the list, before the reason |
| `environment.menu.newGeneral` | New General chat there | A row's menu |
| `environment.menu.folder` | Open a folder there | The same; the part Projects |
| `environment.menu.off` | Switch off | The same |
| `environment.menu.on` | Switch on | The same |
| `environment.part.there` | What is there | A part's heading |
| `environment.part.harnesses` | Harnesses | The same |
| `environment.part.hosts` | Code hosts | The same |
| `environment.part.servers` | MCP servers | The same |
| `environment.part.settings` | All its projects | The same, over the way to Settings |
| `environment.part.reach` | How it is reached | The same |
| `environment.program` | Program to start | A field of a harness there |
| `environment.program.none` | The one that is found | In the empty field |
| `environment.field.port` | Port | A field |
| `environment.field.user` | User | The same |
| `environment.field.key` | Key file | The same |
| `environment.field.folder` | Folder that opens first | The same |
| `environment.field.themes` | Folder of its themes | The same |
| `environment.port.refused` | A port is a whole number from 1 to 65535. | Under it |
| `environment.has.wsl` | WSL: {names} | At This computer |
| `environment.has.wsl.none` | WSL has no system on it. | The same |
| `environment.has.wsl.docker` | WSL has Docker Desktop's own system alone. | The same |
| `environment.has.ssh` | SSH: {version} | The same |
| `environment.link` | Link a computer | The form that adds one |
| `environment.link.hint` | A name, or user and name, such as ada@dev.example.com | In the empty field |
| `environment.link.reaching` | Reaching {address} | The form, while it is tried |
| `environment.link.anyway` | Add it all the same | The form, when it was not reached |
| `environment.adding` | Adding {place} | The page, while one is added |
| `environment.add.failed` | Could not add {place}. | The form, before the reason |
| `environment.terminal` | Connect in a terminal | A button at two of the reasons |
| `environment.connected` | Connected | What Test found, before what the place printed |
| `environment.silent` | Did not answer | The same, before the reason |
| `environment.why.noAnswer` | {address} did not answer. | A reason |
| `environment.why.refused` | {address} port {port} refused the connection. | The same |
| `environment.why.unknownKey` | This computer has not met {address} yet. | The same |
| `environment.why.notLetIn` | {address} did not let {user} in with this computer's SSH key. | The same |
| `environment.why.noSsh` | There is no SSH program on this computer. | The same |
| `environment.why.noWsl` | WSL is not on this computer. | The same |
| `environment.why.gone` | {place} is no longer on this computer. | The same |
| `environment.why.off` | {place} is switched off. | Why a message did not go; a project's row |
| `environment.off.turns` | one: {count} turn runs there and ends as it would.; other: {count} turns run there and end as they would. | After it was switched off |
| `environment.removed` | {place} removed | The toast, with Undo |
| `environment.remove.failed` | Could not bring {place} back. | The toast's place, before the reason |
| `environment.gone.project` | Its environment is gone | A project's row, once its place was removed |

### An agent and projects (PROJECT-ASK-01)

| Id | Text | Where it shows |
|---|---|---|
| `project.ask.new` | Add a project? | The card's title |
| `project.ask.title` | Change the project {project}? | The same, for one that is there |
| `project.ask.clone` | Clone {repository} into {folder} and make it a project | The card's words |
| `project.ask.add` | Make {folder} a project | The same |
| `project.ask.rename` | Rename {project} to {name} | The same |
| `project.ask.note` | Give {project} the note “{note}” | The same |
| `project.ask.action` | Add the action {name}: {command} | The same |
| `project.ask.byItself` | It will run by itself in each new worktree. | Under it |
| `project.ask.worktrees` | New threads of {project} work in a worktree of their own | The same |
| `project.ask.folder` | New threads of {project} work in the project's folder | The same |
| `project.ask.prefix` | New branches of {project} begin with {prefix} | The same |
| `project.ask.added` | Added the project {project} | The step's line |
| `project.ask.changed` | Changed the project {project} | The same |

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
| `gallery.entry.settings` | The rows of Settings, each kind of control in its states |
| `gallery.entry.usage` | The parts of Usage, each as it can stand |
| `gallery.settings.about` | What this sample setting does. |
| `gallery.settings.days` | A number or none |
| `gallery.settings.days.unit` | Days |
| `gallery.settings.never` | Never |
| `gallery.settings.count` | A number |
| `gallery.settings.wrong` | Write a number. |
| `gallery.settings.line` | A line of text |
| `gallery.settings.lines` | A long text |
| `gallery.settings.empty` | Nothing yet |
| `gallery.settings.switch` | A switch |
| `gallery.settings.off` | A choice the switch rules out |
| `gallery.settings.off.reason` | Switch on {name} first. |
| `gallery.settings.with` | Only there while the switch is on |
| `gallery.settings.own` | A control of its own |
| `gallery.settings.press` | Press |
| `gallery.settings.key` | A key |
| `gallery.settings.service` | A service |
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
