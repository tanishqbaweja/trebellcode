# Components

The parts the new UI is built from, each with the items it serves and the `data-tb` hooks its tests use, and the few rules every part follows: how it is named for tests, how a press acts once, its tooltip, and how its menus and dialogs take the keyboard. A part is built once and used wherever its items need it; its look comes from the tokens (PRIN-LOOK-01), and its words from `strings.md`.

This part holds the parts of M1 and of M3, and of M4 those of `06-right-panel.md`, `20-git.md` and `21-browser.md`. Later chapters add theirs.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

- 2026-12-25 (M4-spec): The catalogue of M4: the parts the right panel, the pages and the drawer share, those of Overview, Files, Diff and Log, of Git, pull requests, issues, file checkpoints and worktrees, and of the browser, with what they add to parts of M1 and M3. The tabs of the right panel are PANEL-TABS-01's. Reason: 06-right-panel, 20-git, 21-browser.
- 2026-12-24 (M3-spec): The catalogue of M3: the parts every section of Settings shares, those of 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers, and what they add to parts of M1. The dialog of LAYOUT-MODAL-01 (`dialog.classicSettings`) goes when they are built. Reason: the spec of step 3.
- 2026-12-24 (S2-flow): The conversation's table names a proposed plan.
- 2026-12-24 (S2-steps): The conversation's table names a picture from the web.
- 2026-12-24 (S2-rows): The conversation's table names the plan's hooks, a harness's retry line, an opened read's path and a reply's chart; the model picker's, a model's own description.
- 2026-12-22 (U2-consent): A permission question in a form card uses the existing Allow buttons.
- 2026-12-22 (U2-3 review): COMPONENT-PRESS-01 keeps one held press from acting on a different send or turn.
- 2026-12-22 (U2-2): Added the in-thread form card and its field, error and action hooks.
- 2026-12-22 (M1 review): COMPONENT-PRESS-01 keeps one held press from acting on a different send or turn.

- 2026-12-21 (R1-6): COMPONENT-MENU-01 records which control receives the keyboard when a picker closes. A pointer press must not be undone by a later focus restoration.

## Rules for every part

### COMPONENT-HOOKS-01 How tests find a part

- **Milestone:** M1.
- **What the person sees:** nothing: the hooks are for tests. Every part a test reaches carries `data-tb` with its name, a dotted name of its region and its part (`sidebar.row`, `composer.send`); its state in `data-tb-state`; and in other `data-tb-*` attributes what tells it apart from its kind (`data-tb-thread-id`, `data-tb-kind`). A part's words never serve as its hook.
- **States:** none.
- **Data:** the hooks each item names; the scaffold's hooks (U1-1).
- **Rules:**
  - A `data-tb` name is the one its item gives, and one name means one kind of part everywhere.
  - A state a part can be in is in `data-tb-state`, with the values its item lists, and changes with the part.
  - Words from the server (a title, a path, the model's text) sit in elements marked `data-tb-data`, which tests may read but never find a part by.
  - Every part a person can press or type in is also reachable by its role and accessible name, which come from `strings.md`.
- **Checks:**
  - a. Given the UI's source, when the hooks check runs, then every `data-tb` value used in `ui-next/src` is named in `docs/ui-spec`, and every one the M1 items name is used.
- **Test hooks:** the hooks check (a unit test over the spec and the UI's source).
- **Sources:** README (How builders use it).

### COMPONENT-PRESS-01 A press acts once

- **Milestone:** M1.
- **What the person sees:** a press on a button runs it once. The second click of a double click, also one whose pointer moved a few pixels, and the repeats of a held Enter or Space do nothing: they never run the button again, never land on what comes under the pointer or takes the keyboard once the button has gone (the next chip, the next card, a row behind a menu), and never select text on the page behind. A new press, after the key or the button was let go, runs it again.
- **States:** idle / pressed (the rest of that press ignored).
- **Data:** the classic's rule and the places it holds (`ignorePressRest` and `pressOnce`, `ui/src/components/ThreadSidebar.jsx:28-46`; `answeringClick`, `ui/src/App.jsx:715-719`).
- **Rules:**
  - It holds for every button the M1 items name: menu items, chip and follow-up buttons, request cards, the queue, Retry, Send now, Compact, dialogs and the palette's entries.
  - It never delays the first press: the first click or keydown runs at once.
  - Send and Stop share a button so focus stays put. A release over another action, another draft or another target does nothing. A new press after release works normally.
- **Checks:**
  - a. Given two chips, when the person double clicks the first one's remove button, then only the first goes.
  - b. Given a row's menu over another row, when the person double clicks Pin, then the thread is pinned once and the row under the menu does not open.
  - c. Given the keyboard on Retry, when the person holds Enter for 1 s, then one request is sent.
- **Test hooks:** the e2e suite's double click and held key helpers, on any hook above.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:28-46`; `ui/src/App.jsx:715-719`; LEDGER-THREAD-10, LEDGER-REQ-2, LEDGER-COMP-4, LEDGER-COMP-48.

### COMPONENT-TIP-01 Tooltips

- **Milestone:** M1.
- **What the person sees:** a part whose words are cut, or that is an icon, has a tooltip: its whole text or its name, and the key of its command where it has one ("New thread, Ctrl+N"). It shows after the pointer rests on the part for 500 ms, or at once when the keyboard reaches it, and goes when the pointer or the keyboard leaves, or on Escape.
- **States:** hidden / shown.
- **Data:** the command's key (KEYS-TABLE-01); the classic's titles with their keys (`UtilityButton`, `ui/src/components/ThreadSidebar.jsx:199-204`).
- **Rules:**
  - A tooltip never holds anything the part does not also name for a screen reader.
  - A tooltip is a layer of its own: Escape closes it and nothing under it.
- **Checks:**
  - a. Given the pointer resting 500 ms on New thread, then its tooltip reads "New thread" with its key.
  - b. Given a row whose title is cut, when the keyboard reaches it, then the tooltip gives the whole title.
- **Test hooks:** `data-tb="tooltip"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:199-204`; PRIN-KEYS-01.

### COMPONENT-MENU-01 Menus and pickers

- **Milestone:** M1.
- **What the person sees:** a menu (a row's menu) or a picker (the model, Thinking, Speed and access level pickers, the project picker) opens from its button, below it, or above it when there is no room below, and lies whole inside the window. One is open at a time: opening one closes another. The keyboard goes to its checked entry, else its first; ArrowUp and ArrowDown move, Home and End go to the ends, Enter or Space picks, and Escape, a press outside or Tab closes it with nothing picked. Picking an entry closes it.
- **States:** closed / open.
- **Data:** the classic's row menu (`ui/src/components/ThreadSidebar.jsx:74-90`, `:124-142`) and its model picker's keys (`ui/src/App.jsx:1148-1160`).
- **Rules:**
  - Escape, Tab, Ctrl+Shift+M on the model picker and a pick that does not move on give the keyboard back to the opener (KEYS-LAYER-01). A model pick moves to the text box (COMPOSER-MODEL-01). A press outside leaves the keyboard where the press put it.
  - A menu that grows past the window's height scrolls inside itself, the highlighted entry kept in view.
- **Checks:**
  - a. Given a row's menu open, when the person opens another row's menu, then the first closes.
  - b. Given the access picker open on Supervised, then the keyboard is on Supervised; ArrowDown and Enter pick Auto-accept edits and close it.
  - c. Given a menu open on the last row above the sidebar's footer, then the whole menu is inside the window.
  - d. Given an open picker, when the person presses the text box, the picker closes without changing the pick and the text box keeps the keyboard.
- **Test hooks:** `data-tb-layer="menu|picker"` on the open menu; `aria-expanded` on its button.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:74-90`, `:124-142`; `ui/src/App.jsx:1148-1160`; LEDGER-COMP-31.

### COMPONENT-DIALOG-01 The app's own dialogs

- **Milestone:** M1.
- **What the person sees:** a question the app asks (Delete, Snooze, the Settings dialog) is a dialog of the app's own, never the browser's: a card over the window, with a quiet backdrop, its heading, its words and its buttons. The keyboard starts on its safe choice (Cancel, or the dialog's first field), Tab and Shift+Tab stay inside it, and Escape, Cancel or its close button closes it with nothing done. Nothing behind it reacts to the person, and a turn behind it goes on streaming.
- **States:** closed / open / doing its action (its buttons quiet).
- **Data:** the classic's own dialogs (`askConfirm`, `ui/src/ask-dialog.js:61`; the snooze dialog, `ui/src/components/SnoozeDialog.jsx`).
- **Rules:**
  - A dialog is a layer (KEYS-LAYER-01): it gives the keyboard back to where it was once it closes.
  - Its main button runs once (COMPONENT-PRESS-01).
- **Checks:**
  - a. Given the Delete dialog, then the keyboard is on Cancel, and Tab from the last button goes back to the first.
  - b. Given a dialog open, when the person presses Escape, then it closes with nothing sent and the keyboard is where it was.
- **Test hooks:** `data-tb="dialog.delete"`, `data-tb="dialog.snooze"`, `data-tb="dialog.classicSettings"`, each with `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"` inside.
- **Sources:** `ui/src/ask-dialog.js:61`; `ui/src/components/SnoozeDialog.jsx`; LEDGER-THREAD-9.

## The catalogue of M1

Each part, what it is, the items that describe it and its hooks. A hook with a state lists its values in its item.

### The shell and the header

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Shell | The window's regions | LAYOUT-SHELL-01 | `layout.shell`, `layout.sidebar`, `layout.header`, `layout.notices`, `layout.lane`, `layout.composer`, `layout.panel`, `layout.terminal`, `layout.scrim` |
| Resizer | A region's handle | LAYOUT-SIZE-01, LAYOUT-RESIZE-01 | `layout.resizer` with `data-tb-pane` |
| Header | Project, title, rename, panel button, window controls | LAYOUT-HEADER-01 | `header.project`, `header.title`, `header.titleEdit`, `header.panelToggle`, `header.terminalToggle`, `header.window` |
| Notices lane | Notices about the app or the thread | LAYOUT-NOTICES-01 | `notices`, `notice`, `notices.more` |
| Right panel | Its tabs, Maximize and Close | LAYOUT-PANEL-01 | `panel.tab`, `panel.maximize`, `panel.close` |
| Home and the start screen | A new draft with its project picker | LAYOUT-HOME-01, LAYOUT-START-01 | `home`, `start`, `start.heading`, `start.projectPicker`, `start.project`, `start.openFolder`, `start.general`, `start.projectsLoading`, `start.projectsFailed`, `start.projectsRetry` |
| Empty state | A region with nothing to show | LAYOUT-EMPTY-01, PRIN-NATIVE-01 | `empty`, `harness.otherThread` |
| Loading and failed lane | A thread opening or failed to open | LAYOUT-LOADING-01 | `lane.opening`, `lane.openFailed`, `lane.retry` |
| Error screen | The whole window when the new UI breaks | LAYOUT-ERROR-01 | `error.screen`, `error.backToClassic`, `error.copy`, `error.reload`, `error.report` |
| Startup failure | The server's state cannot load | LAYOUT-ERROR-02 | `startup.failure`, `startup.retry` |
| Part that could not load | In the place of a part whose code cannot be had | LAYOUT-ERROR-03 | `part.failed`, `part.reload` |
| Settings dialog | Settings and Usage in the classic UI | LAYOUT-MODAL-01 | `dialog.classicSettings` |

### The sidebar

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Sidebar top | Hide, New thread, Search or jump to | SIDEBAR-TOP-01 | `sidebar.hide`, `sidebar.newThread`, `sidebar.jump` |
| Search field | Narrows the list | SIDEBAR-SEARCH-01 | `sidebar.search`, `sidebar.searchClear`, `sidebar.noMatch` |
| Thread list | The sections and their rows, drawn in part | SIDEBAR-LIST-01, SIDEBAR-KEYS-01 | `sidebar.list`, `sidebar.count`, `sidebar.section` |
| Thread row | One thread on one line | SIDEBAR-ROW-01, SIDEBAR-STATUS-01, SIDEBAR-OPEN-01 | `sidebar.row`, `sidebar.row.mark`, `sidebar.row.harness`, `sidebar.row.pr`, `sidebar.row.age`, `sidebar.row.menuButton` |
| Row menu | The thread's actions | SIDEBAR-MENU-01 | `sidebar.menu`, `sidebar.menu.item` |
| Snooze dialog | For or Until a time | SIDEBAR-SNOOZE-01, COMPONENT-DIALOG-01 | `dialog.snooze`, `snooze.for`, `snooze.until`, `snooze.wakes`, `dialog.confirm`, `dialog.cancel` |
| Delete dialog | Delete, asked first | SIDEBAR-DELETE-01, COMPONENT-DIALOG-01 | `dialog.delete`, `dialog.confirm`, `dialog.cancel` |
| Undo toast | What was done, with Undo | SIDEBAR-UNDO-01 | `toast.undo`, `toast.undoButton` |
| Failure line | An action that failed | SIDEBAR-FAIL-01 | `sidebar.failure` |
| Empty and failed list | Loading, empty, failed | SIDEBAR-EMPTY-01 | `sidebar.placeholder`, `sidebar.empty`, `sidebar.listFailed`, `sidebar.retry` |
| Footer | Settings, Usage and the harness button | SIDEBAR-FOOTER-01 | `sidebar.settings`, `sidebar.usage`, `sidebar.harness` |

### The conversation

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Conversation list | The rows, in a virtual list | CONV-ROWS-01, CONV-SCROLL-01 | `conv`, `conv.scroller`, `conv.toEnd` |
| Person's message | A bubble with its files | CONV-MSG-01 | `turn.item`, `message.file`, `message.steered`, `message.notSent` |
| Text | Commentary and the final reply, in Markdown | CONV-TEXT-01, CONV-TEXT-02, CONV-STREAM-01 | `turn.item`, `md.block`, `md.link`, `md.linkText`, `code.block`, `code.copy`, `text.restartCut` |
| Chart card | A chart the reply names, in a frame of its own | CONV-TEXT-03 | `reply.chart` |
| Picture from the web | Its address until the person's press, then the picture | CONV-TEXT-04 | `md.picture`, `md.picture.show`, `md.picture.always`, `md.pictureText` |
| Reasoning line | The reasoning, one line, opened on a press | CONV-REASON-01 | `reasoning.line`, `reasoning.toggle`, `reasoning.text` |
| Step | One tool step, opened on a press | CONV-STEP-01 to CONV-STEP-03 | `step.label`, `step.lines`, `step.status`, `step.clock`, `step.toggle`, `step.body`, `step.command`, `step.path`, `step.output`, `step.tail`, `step.facts`, `step.change`, `step.diff`, `step.cut`, `step.why` |
| Group | Steps grouped in an opened fold | CONV-GROUP-01 | `turn.group` |
| Plan | The plan or to-do list a harness keeps, in its turn and over the composer | CONV-PLAN-01 | `turn.plan`, `plan.toggle`, `plan.step`, `plan.strip` |
| Notices, errors, waits, limits | Lines in the turn | CONV-NOTICE-01, CONV-ERROR-01, CONV-RETRY-01, CONV-LIMIT-01 | `turn.notice`, `turn.error`, `turn.retry`, `retry.toggle`, `retry.message`, `turn.limit`, `turn.end` |
| Compaction divider, replaced attempt | Between turns; replaced text | CONV-COMPACT-01, CONV-REPLACED-01 | `conv.compaction`, `turn.replaced` |
| Working line and fold line | The turn's line | CONV-LIVE-01, CONV-FOLD-01 | `turn.working`, `turn.meta` |
| Live tool line and rail | What runs now; one tick a step | CONV-LIVE-02, CONV-LIVE-03 | `turn.live`, `turn.rail`, `rail.tick` |
| Stop | The composer's Stop and Force stop | CONV-STOP-01 | `turn.stop`, `turn.forceStop`, `turn.stopNote` |
| Reply actions | Copy and the time | CONV-REPLY-01 | `reply.actions`, `reply.copy`, `reply.time` |
| Proposed plan | A plan the agent proposes, with what to do with it | CONV-PROPOSAL-01 | `plan.proposal`, `plan.more`, `plan.save`, `plan.add`, `plan.answer`, `plan.point`, `plan.note` |
| History line | Earlier turns | CONV-HISTORY-01 | `history.more`, `history.loadEarlier`, `history.retry` |
| A row that broke | One row that could not be drawn | CONV-ROWS-01 | `row.failed`, `row.reload` |

### The composer

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Composer card | The text box, the chips, the note line and the footer | COMPOSER-PARTS-01, COMPOSER-TEXT-01, COMPOSER-KEYS-01 | `composer`, `composer.input`, `composer.note`, `composer.workspace` |
| Chip | A file on the draft, with its remove button | COMPOSER-ATTACH-01, COMPOSER-PASTE-01 | `composer.chip`, `composer.chipRemove`, `composer.attach`, `composer.drop` |
| Composer menu | The @ and / menus | COMPOSER-MENTION-01, COMPOSER-SLASH-01 | `composer.menu`, `composer.menu.item` |
| Model picker | The harness and model, and the list | COMPOSER-MODEL-01 | `composer.model`, `composer.model.option`, `composer.model.about` |
| Thinking, Speed and access pickers | The model's options and the access level | COMPOSER-EFFORT-01, COMPOSER-ACCESS-01 | `composer.thinking`, `composer.thinking.option`, `composer.speed`, `composer.access` |
| Context meter | The share of the context window, and Compact | COMPOSER-CONTEXT-01 | `composer.context` |
| Send | Send, Queue or Steer, and why it is off | COMPOSER-SEND-01, COMPOSER-FOLLOW-01 | `composer.send`, `composer.configure` |
| Queue | The queued follow-ups | COMPOSER-QUEUE-01 | `queue`, `queue.item`, `queue.sendNow`, `queue.edit`, `queue.remove`, `composer.editing` |

### Requests, the palette and the window

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Approval card | An approval in its turn | REQUEST-APPROVAL-01, REQUEST-ANSWER-01 | `turn.request`, `request.approval`, `request.command`, `request.files`, `request.option` |
| Question card | A question in its turn | REQUEST-QUESTION-01, REQUEST-ANSWER-01 | `turn.request`, `request.question`, `question.option`, `question.own`, `question.attach`, `question.file`, `question.submit`, `question.cancel` |
| Form card | A typed form in its turn, or an explicit permission question with two Allow choices instead of fields and Submit | REQUEST-FORM-01, REQUEST-ANSWER-01 | `turn.request`, `request.form`, `form.field` with `data-tb-field-id`, `form.error`, `form.submit`, `form.decline`, `form.cancel`, `request.option` with `data-tb-decision` |
| A card's notes | Where it waits, how many more, an answer not sent, a request now in another window | REQUEST-PLACE-01, REQUEST-ANSWER-01 | `request.waitingIn`, `request.more`, `request.notSent`, `request.sendAgain`, `request.moved` |
| Palette | The command palette | PALETTE-OPEN-01, PALETTE-LIST-01, PALETTE-RUN-01 | `palette`, `palette.field`, `palette.group`, `palette.item`, `palette.none`, `palette.projectsFailed`, `palette.retry` |
| Tooltip | A part's whole text or name, and its key | COMPONENT-TIP-01 | `tooltip` |

## The catalogue of M3

The parts of step 3: Settings, Usage and Welcome. The setting row, the choice, the list with its form, the key, the fold, the source line, the slow action, the covered address and the lines for reading and failing are built once, for 09-settings; the other chapters use them as they are, and their rows below name only what is their own.

### Shared by every section of Settings (09-settings)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Settings window | The modal with its rail and its open section | SETTINGS-WINDOW-01, LAYOUT-MODAL-01 | `modal.settings` with `data-tb-layer="dialog"` and `data-tb-state="opening\|failed\|open\|aside"`, `settings.section` with `data-tb-section`, `settings.back`, `modal.close` |
| Search of settings | The field and its results in the rail | SETTINGS-SEARCH-01 | `settings.search`, `settings.searchClear`, `settings.result` with `data-tb-setting`, `settings.noResult`, `data-tb-marked` on a marked row |
| Setting row | One setting: name, sentence, lines and control | SETTINGS-ROW-01, SETTINGS-SAVE-01 | `settings.row` with `data-tb-setting` and `data-tb-state="as-came\|changed\|saving\|failed\|off\|unread"`, `settings.option` with `data-tb-value`, `settings.offReason`, `settings.takesEffect`, `settings.error`, `settings.retry` |
| Slider | A number on a line, saved once it rests | SETTINGS-MOTION-01, SETTINGS-TYPE-01 | `settings.sliderValue` |
| Fold | "More" at a section's end | SETTINGS-FOLD-01 | `settings.more` with `data-tb-changed` |
| Put back and the changes | One setting, or all, as they came | SETTINGS-CHANGED-01 | `settings.putBack`, `settings.changed` with `data-tb-count`, `settings.changedItem` with `data-tb-setting`, `settings.putAllBack`, `dialog.putAllBack` |
| Source line | Where a value comes from, and who differs | SETTINGS-SOURCE-01 | `settings.source` with `data-tb-source="trebell\|computer\|place"`, `settings.differ` with `data-tb-count`, `settings.differItem` with `data-tb-project` or `data-tb-environment`, `settings.useGeneral` |
| List with entries | Entries that open in their place, with a form to add one | SETTINGS-LIST-01 | `settings.list` with `data-tb-setting`, `settings.entry` with `data-tb-entry` and `data-tb-state`, `settings.add`, `settings.form`, `settings.formSave`, `settings.formCancel`, `settings.fieldError` with `data-tb-field`, `settings.remove`, `toast.undo` |
| Leave question | Before a half filled form is lost | SETTINGS-WINDOW-01 | `dialog.leave`, `dialog.confirm`, `dialog.cancel` |
| Key | Typed, tested, kept, never shown | SETTINGS-KEY-01 | `settings.key` with `data-tb-state="none\|typed\|testing\|saved\|variable\|refused\|untested\|unreadable"`, `settings.keyField`, `settings.keySave`, `settings.keyTest`, `settings.keyReplace`, `settings.keyRemove` |
| Covered address | An account's address, with Show | SETTINGS-ADDRESS-01 | `settings.address` with `data-tb-state="covered\|shown"`, `settings.addressShow` |
| Slow action | A job's line under its button, with the page to open again, a field for a code, and a code to type on the page, with Copy | SETTINGS-JOB-01, HARNESS-SIGNIN-01 | `job` with `data-tb-job` and `data-tb-state="waiting\|running\|needs-you\|done\|failed\|cancelled"`, `job.clock`, `job.open`, `job.code`, `job.show`, `job.cancel` |
| Reading and failing | A section or a part that reads, refreshes or failed | SETTINGS-ERROR-01 | `settings.reading`, `settings.refreshing`, `settings.readFailed`, `settings.retry`, `settings.refresh`, `settings.readAt` |

### The sections of 09-settings

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Sample line | A clock time, a date or a font as it reads now | SETTINGS-TIME-01, SETTINGS-TYPE-01 | `settings.sample`, `settings.fontSample` |
| Cover | The bar over a private detail | SETTINGS-PRIVATE-01 | `cover` with `data-tb-kind="mail\|network\|key\|money"`; `data-tb-private` on the root element |
| Questions before an action | Unpin and Archive, when they ask | SETTINGS-ASK-01, COMPONENT-DIALOG-01 | `dialog.unpin`, `dialog.archive`, beside M1's `dialog.delete` |
| Theme picker | Themes with a sample of each | SETTINGS-LOOK-01 | `settings.themeSample`; `data-tb-theme` and `data-tb-theme-id` on the root element |
| Theme editor | The card a theme is made in | SETTINGS-THEMES-01 | `settings.themeEditor`, `settings.themeColour` with `data-tb-role`, `settings.themePoint` |
| Theme files and folder | What came of each file; the folder and what it could not use | SETTINGS-THEMES-01 | `settings.themeFile` with `data-tb-state="reading\|done\|asks\|refused"`, `settings.themeFolder`, `settings.themeFolderFile` with `data-tb-why` |
| Theme library | The search for themes others made | SETTINGS-LIBRARY-01 | `settings.library` with `data-tb-state`, `settings.libraryItem` with `data-tb-theme-id` and `data-tb-state="new\|added\|older"`, `settings.libraryAdd` |
| Font picker | A font with its size and sample | SETTINGS-TYPE-01 | `settings.font` with `data-tb-font="interface\|conversation\|code\|terminal"`; `data-tb-density` on the root element |
| Sound picker | A sound with Play | SETTINGS-ALERTS-01 | `settings.play` with `data-tb-value` |
| Shortcut list | Every command, its keys and when they work | SETTINGS-KEYS-01 | `shortcuts.find`, `shortcuts.findByKeys`, `shortcuts.row` with `data-tb-command` and `data-tb-state="as-came\|changed\|none\|broken\|taken"`, `shortcuts.key` with `data-tb-key`, `shortcuts.recording`, `shortcuts.add`, `shortcuts.remove`, `shortcuts.take`, `shortcuts.when`, `shortcuts.asText`, `shortcuts.problem` |
| Window pictures | Take one now, those that wait, and a key two things share | SETTINGS-DESKTOP-01 | `desktop.takeOne` with `data-tb-state="idle\|taking"`, `desktop.pending` with `data-tb-count`, `desktop.sameKey` with `data-tb-command` |
| One project's settings | The picker and its two groups | SETTINGS-PROJECTS-01 | `projects.pick` with `data-tb-project` or `data-tb-environment`, `projects.group` with `data-tb-group="own\|general"` |
| Folders and chats found | The folders of the chats other harnesses keep, ticked or here already, and what came of bringing them in; in Projects a folder opens to its chats, and in Welcome the rest shows after the first ten | SETTINGS-CHATS-01, WELCOME-PROJECTS-01 | `chats.look`, `chats.folder` with `data-tb-path`, `data-tb-ticked="true\|false\|none"`, `data-tb-state="new\|here"` and, in Projects, `aria-expanded`, `chats.all`, `chats.chat` with `data-tb-chat`, `data-tb-harness` and `data-tb-state="new\|here\|coming\|failed"`, `chats.bringIn` with `data-tb-count`, `chats.result`, `chats.failed` with `data-tb-why` |
| What is kept | One line for each kind, and the question before old steps go | SETTINGS-STORAGE-01 | `storage.held` with `data-tb-what="database\|files\|terminals\|worktrees\|usage"` and `data-tb-state="reading\|read\|failed"`, `dialog.deleteSteps` |
| Version and update | The version, what is new and where the update stands | SETTINGS-ABOUT-01 | `about.version`, `about.copyVersion`, `about.update` with `data-tb-state` and `data-tb-percent`, `about.checkNow`, `about.download`, `about.install`, `about.new`, `dialog.update` |
| Facts and health | What leaves the computer, the facts of a report, each harness's log | SETTINGS-REPORT-01 | `about.leaves`, `about.report` with `data-tb-state="idle\|copied\|refused"`, `about.reportText`, `about.healthItem` with `data-tb-harness` or `data-tb-provider`, and `data-tb-state`, `about.logLine` |
| Licences | The list, its search and one text | SETTINGS-LICENCES-01 | `licences.search`, `licences.count`, `licences.item` with `data-tb-package` and `data-tb-state="closed\|reading\|shown\|failed"`, `licences.text` |

### The Usage window (10-usage)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Usage window | The modal with its head and its four parts, each read and failing for itself | USAGE-WINDOW-01, LAYOUT-MODAL-01 | `modal.usage` with `data-tb-layer="dialog"` and `data-tb-state="opening\|failed\|open"`, `usage.part` with `data-tb-part="left\|used\|turns\|records"` and `data-tb-state="unread\|reading\|read\|refreshing\|failed"`, `modal.close`, `settings.refresh`, `settings.readAt`, `data-tb-marked` on what another place led to |
| Account card | One account: its harness and profile, plan, covered address, limits, what goes on after them, and who said it when | USAGE-LEFT-01, USAGE-CODEX-01, USAGE-PLANS-01, PROVIDER-GATEWAY-01 | `usage.account` with `data-tb-account`, `data-tb-harness` and `data-tb-state="reading\|read\|after-turn\|reset-since\|nothing\|no-limits\|too-old\|failed"`, `usage.stopped` with `data-tb-why="limit\|credits\|workspace\|other"` and `data-tb-then="extra\|credits\|none"`, `usage.from` with `data-tb-from="harness\|turn\|gateway"`, `usage.page` |
| Limit line | A limit's name, its bar with the mark of even use, its share, its reset and its pace; the budget's row is one too | USAGE-LEFT-01, USAGE-PACE-01, USAGE-BUDGET-01 | `usage.limit` with `data-tb-limit`, `data-tb-used`, `data-tb-even` and `data-tb-tone="usual\|low\|critical\|none"`, `usage.pace` with `data-tb-state="lasts\|runs-out"` |
| Line of those without a card | Harnesses that say nothing, run on a key, a service or an address, or are signed out | USAGE-LEFT-01 | `usage.without` with `data-tb-why="silent\|key\|service\|endpoint\|own-provider\|signed-out"` |
| Which way round | What is left or What is used, for every limit | USAGE-PACE-01 | `settings.row` with `data-tb-setting="usage.limitsAs"`, `settings.option` with `data-tb-value="left\|used"` |
| Codex's extras | Its credits, and the fold with its own figures and its workspace's messages | USAGE-CODEX-01 | `usage.credits` with `data-tb-kind="amount\|unlimited\|some\|none"`, `usage.codexMore` with `aria-expanded`, `usage.codexFigure` with `data-tb-figure="lifetime\|peak\|streak\|longest\|thread"`, `usage.codexMessage` |
| Earned reset | Its count, its button, its question and what came of it | USAGE-RESET-01 | `usage.reset` with `data-tb-count` and `data-tb-state="earned\|using\|done"`, `usage.resetUse`, `dialog.useReset`, `usage.resetSaid` with `data-tb-outcome` |
| Budget | The person's own amount for a month (waits for the owner) | USAGE-BUDGET-01 | `usage.budget` with `data-tb-used` and `data-tb-state="none\|set\|low\|over"` |
| Pickers of the sums | The time, the place, and cost or tokens | USAGE-USED-01 | `usage.time` and `usage.place` with `data-tb-value`, `usage.unit` with `data-tb-value="cost\|tokens"` |
| Figure | One number with the lines under it | USAGE-USED-01, USAGE-SAVED-01 | `usage.figure` with `data-tb-figure="cost\|tokens\|newInput\|stored\|output\|turns"`, `usage.figureLine` with `data-tb-says="plans\|noPrice\|oneNumber\|kept\|saved\|thinking\|outside"` and, for what was saved, `data-tb-state="saved\|none\|part\|unknown"`, `usage.none` |
| Chart | Bars by the hour, day, week or month, split by harness, with the names over it, a tooltip at each bar and the table | USAGE-CHART-01 | `usage.chart` with `data-tb-by="hour\|day\|week\|month"` and `data-tb-unit`, `usage.bar` with `data-tb-start`, `usage.barPart` with `data-tb-harness`, `usage.chartName` with `data-tb-harness` and `aria-pressed`, `tooltip`, `usage.numbers` with `aria-expanded` |
| Chart colours | One token for each harness, in both modes | USAGE-CHART-01, PRIN-LOOK-01 | `--chart-native`, `--chart-codex`, `--chart-claude`, `--chart-cursor`, `--chart-grok`, `--chart-opencode`, `--chart-antigravity`, `--chart-muse` |
| Model row | A model in one harness, with its share; opened it is the closer look of 19-providers | USAGE-MODELS-01, PROVIDER-LOOK-01 | `usage.model` with `data-tb-model`, `data-tb-share` and `aria-expanded`, `usage.modelsAll`, `models.setPrice` |
| Closer look | A model's row opened in its place: its share, its tokens and cost by kind, its price | PROVIDER-LOOK-01, USAGE-MODELS-01 | `models.look` with `data-tb-model` and `data-tb-state="split\|sum\|no-price"`, `models.lookKind` with `data-tb-kind="newInput\|storing\|stored\|output\|sum"`, `models.lookCountAs`, `models.lookLeaveOut`; the row itself is `usage.model` |
| Turn row | One of the newest 100, opened to its models | USAGE-TURNS-01 | `usage.turn` with `data-tb-turn-id`, `data-tb-kind="turn\|compaction\|text"` and `aria-expanded`, `usage.turnModel` with `data-tb-model`, `usage.turnOpen` |
| Chats outside | A switch for each harness, with what was counted | USAGE-OUTSIDE-01, WELCOME-ASK-01 | `settings.row` with `data-tb-setting="usage.outside"`, `usage.outsideSaid` with `data-tb-harness` and `data-tb-state="off\|not-allowed\|counting\|counted\|failed"`, `job` with `data-tb-job="usage.outside"` |
| Records | Since when, how long, and clearing them | USAGE-HISTORY-01 | `usage.records` with `data-tb-count` and `data-tb-since`, `usage.clear` with `data-tb-state="idle\|clearing\|failed"`, `dialog.clearUsage`; in Storage `dialog.keepUsage` |

### Welcome (11-welcome)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Welcome | The page in the main column, its three parts, Start or Done, and the line beside it | WELCOME-PAGE-01, WELCOME-AGAIN-01 | `welcome` with `data-tb-state="first\|again\|starting\|failed"`, `welcome.part` with `data-tb-part="harnesses\|projects\|access"`, `welcome.start`, `welcome.done`, `welcome.says` with `data-tb-why="setting-up\|coming-in\|none-ready"`, `welcome.failed`, `dialog.leave` |
| Harness line | A harness with its state, its tick and its main action; Trebell Native's is open, with its provider and key | WELCOME-HARNESS-01 | `welcome.harness` with `data-tb-harness`, `data-tb-state` and `data-tb-ticked="true\|false\|none"`, `harness.main`, `welcome.setUp` with `data-tb-count` and `data-tb-state="idle\|running"`, `welcome.setUpSays` |
| Question about chats | Yes or No for one harness, then its answer with Change; also in Projects and Usage | WELCOME-ASK-01 | `chats.ask` with `data-tb-harness` and `data-tb-state="unasked\|yes\|no\|saving\|failed"`, `chats.askYes`, `chats.askNo`, `chats.askChange`; in Projects `settings.row` with `data-tb-setting="projects.mayRead"` |

### Harnesses (17-harnesses)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Harness row | One harness on one line (mark, name, state, version, what it runs on, its main action), which opens in its place | HARNESS-LIST-01, HARNESS-STATE-01 | `harness.row` with `data-tb-harness`, `data-tb-state`, `data-tb-why`, `data-tb-note` and `aria-expanded`; `harness.main` with `data-tb-action="provider\|install\|page\|update\|signIn\|addKey\|replaceKey\|refresh\|cancel\|none"`; `harness.version` with `data-tb-program="own\|google\|copy"` for Antigravity; `harness.runsOn` |
| What a row says | The sentence of its state, the program's own words, a command to copy | HARNESS-LIST-01, HARNESS-STATE-01 | `harness.about`, `harness.said`, `harness.command` |
| Why it failed | An install, an update, a removal, a sign-in or an added harness that failed, with what helps | HARNESS-INSTALL-01, HARNESS-UPDATE-01, HARNESS-SIGNIN-01, HARNESS-ADD-01 | `harness.failure` with `data-tb-code`, `harness.failure.page` |
| Newer version | What is out, how it is put in place, and all at once | HARNESS-UPDATE-01, HARNESS-AUTO-01 | `harness.newer` with `data-tb-state="update\|by-hand\|held\|unmoved\|server-old"`, `harness.updateAll`, `harness.auto` with `data-tb-state="date\|work\|press\|done\|failed"` |
| Trebell Code's own copy | A downloaded program, and its removal | HARNESS-INSTALL-01, HARNESS-ANTIGRAVITY-01 | `harness.removeCopy`, `dialog.removeCopy` |
| Sign-in | The button, Codex's code way and the command for a terminal; the wait is the slow action's line | HARNESS-SIGNIN-01, SETTINGS-JOB-01 | `harness.signIn`, `harness.signIn.useCode`, `harness.signIn.terminal` |
| Account | The plan with its covered address, another account, signing out | HARNESS-SIGNIN-01, SETTINGS-ADDRESS-01 | `harness.account`, `harness.otherAccount`, `harness.signOut`, `dialog.signOut` |
| OpenCode's providers | The providers OpenCode can connect, their ways, and Disconnect | HARNESS-SIGNIN-01 | `harness.providers` with `data-tb-state="reading\|listed\|failed"`, `harness.provider` with `data-tb-provider` and `data-tb-state="connected\|open"`, `harness.provider.search`, `harness.provider.way` with `data-tb-way`, `harness.provider.disconnect` |
| Profile | An entry of Profiles, in place of `settings.entry`, and the form that adds one | HARNESS-PROFILE-01, HARNESS-STATE-01 | `harness.profile` with `data-tb-profile`, `data-tb-state`, `data-tb-why` and `data-tb-note`; `harness.profile.add`, `harness.profile.shares`, `harness.profile.terms`, `dialog.removeProfile` |
| Colour mark | The small round mark of a profile, wherever the profile is named | HARNESS-PROFILE-01, SIDEBAR-ROW-01, COMPOSER-HARNESS-02, COMPOSER-HARNESS-03 | `harness.colour` with `data-tb-colour="blue\|teal\|olive\|yellow\|orange\|brown\|pink\|grey"` |
| Variable | One entry of Variables | HARNESS-ENV-01 | `profile.variable` with `data-tb-name` and `data-tb-state="value\|computer\|secret"` |
| Google Cloud's fields | Project, region and key of an Antigravity profile | HARNESS-ANTIGRAVITY-01 | `profile.cloud` with `data-tb-field="project\|region\|key"` |
| More time | The next step of Time for checks, in a row that ran out of it | HARNESS-TIME-01 | `harness.moreTime` |
| Add a harness | The list of agents with its search, and the form for a program | HARNESS-ADD-01 | `harness.add` with `data-tb-state="closed\|reading\|read\|failed"`, `harness.add.search`, `harness.add.agent` with `data-tb-agent` and `data-tb-state="can\|added\|cannot"`, `harness.add.program` with `data-tb-state="idle\|testing\|refused"`, `dialog.addHarness`, `dialog.removeHarness` |

### Codex's own features (17-harnesses)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Codex's own features | The fold, with the profile and the project it is for | HARNESS-CODEX-01 | `codex.own` with `aria-expanded`, `codex.profile`, `codex.project` |
| Entry and its actions | A plugin, a share, a marketplace, an app, a feature, a hook, a file of the configuration | HARNESS-CODEX-01 | `codex.entry` with `data-tb-id`, `codex.action` with `data-tb-call` and `data-tb-state="idle\|running\|refused\|cut-off"`, `codex.detail`, `codex.skill`, `dialog.emptyMemory`, `dialog.deleteShare` |
| Search of plugins | The field, where to search, and more results | HARNESS-CODEX-01 | `codex.search`, `codex.searchIn`, `codex.more` |
| Windows sandbox | Its state, its two ways to set it up, and the folders it cannot protect | HARNESS-SANDBOX-01 | `codex.part` with `data-tb-state="ready\|notConfigured\|updateRequired\|running\|unknown"`, `codex.sandbox.setUp` with `data-tb-mode="unelevated\|elevated"`, `codex.sandbox.folders` |
| Settings from other harnesses | What Codex found, with its ticks, and the earlier ones | HARNESS-SETTINGS-01 | `codex.found` with `data-tb-kind`, `codex.bringIn`, `codex.broughtIn` with `data-tb-id` and `aria-expanded`, `codex.notBroughtIn` |

### MCP servers and skills (18-connections)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Server row | An entry of `settings.list` (`connections.servers`), with what it says beside the shared parts: its main action, the sentence of its state, the server's own words | CONNECT-SERVERS-01 | `settings.entry` with `data-tb-entry` and `data-tb-state="off\|unread\|starting\|works\|signed-out\|signing-in\|no-key\|failed"`; `connection.main` with `data-tb-action="signIn\|addKey\|refresh\|cancel\|none"`; `connection.about` with `data-tb-why`; `connection.said` |
| Harnesses that get it | A switch for each harness, in an opened server | CONNECT-SERVERS-01 | `connection.for` with `data-tb-harness` |
| Server form | The field that takes an address, a command or JSON, and the fields it fills in; also Edit | CONNECT-SERVER-01, SETTINGS-LIST-01 | `connection.putIn` with `data-tb-kind="web\|program\|json\|none"`, `connection.field` with `data-tb-field`, `dialog.removeServer` |
| Variable | One entry of a server's Variables, drawn as a profile's (HARNESS-ENV-01) | CONNECT-KEYS-01, CONNECT-SERVER-01 | `connection.variable` with `data-tb-name`, `data-tb-state="value\|computer\|secret"` and `data-tb-set="true\|false"` |
| Sign-in to a server | The button, signing out, and an app of the person's own; the wait is the slow action's line | CONNECT-SIGNIN-01, SETTINGS-JOB-01 | `connection.signIn`, `connection.signOut`, `connection.app` with `data-tb-field="address\|id\|secret\|scopes"` |
| What it offers | Its tools and resources, a tool's fields and what it answered | CONNECT-TOOLS-01, REQUEST-FORM-01 | `connection.offers` with `data-tb-state="unread\|asking\|read\|none\|failed"`, `connection.tool` with `data-tb-tool` and `data-tb-reads="true\|false"`, `connection.resource` with `data-tb-uri`, `connection.try` with `data-tb-state="idle\|running\|answered\|failed"`, `connection.answer`, `dialog.tryTool` |
| Servers found | What the harnesses use already, with ticks | CONNECT-BRING-01 | `connection.bringIn` with `data-tb-state="idle\|asking\|found\|none"`, `connection.found` with `data-tb-name` and `data-tb-harness`, `connection.asks` with `data-tb-count`, `connection.already` |
| A harness's own | One harness's, or one profile's, servers or skills | CONNECT-OWN-01, CONNECT-SKILLS-01 | `connection.own` with `data-tb-harness`, `data-tb-profile` and `data-tb-state="unread\|asking\|read\|none\|failed"`, `connection.from` with `data-tb-from="yours\|project\|plugin\|account\|organisation\|harness"`, `connection.ask`, `connection.shownFor` with `data-tb-project` |
| Skills | The search over them, and folders with more | CONNECT-SKILLS-01 | `connection.findSkill`, `connection.addFolder` |

### Git and code hosts (18-connections)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Host row | One code host on one line, which opens to what is missing and what to do | CONNECT-HOSTS-01, CONNECT-BITBUCKET-01 | `host.row` with `data-tb-host="github\|gitlab\|forgejo\|bitbucket\|azure-devops"` and `data-tb-state="works\|signed-out\|not-installed\|needs-part\|no-token\|token-refused\|failed\|away\|asking\|signing-in"`, `host.setUp`, `host.signIn`, `host.command`, `host.page` |
| Git's version | The head of the list | CONNECT-HOSTS-01 | `host.git` with `data-tb-state="works\|missing\|failed"` |
| Account | An account of a host; for GitHub with its owners | CONNECT-HOSTS-01, CONNECT-GITHUB-01 | `host.account` with `data-tb-id` and `data-tb-state="works\|signed-out\|signing-in"`, `host.owner` with `data-tb-owner`, `host.addAccount`, `dialog.removeAccount` |
| Bitbucket's token | The page to make one, and the address beside the key's own field | CONNECT-BITBUCKET-01, SETTINGS-KEY-01 | `host.tokenPage`, `host.tokenAddress` |
| Texts in the person's own words | The box, and who writes the texts | CONNECT-GIT-01 | `git.instructions`, `git.writer` |
| Rules for worktrees | Four ticks, one with a number, and what the button did | CONNECT-WORKTREE-01 | `git.rule` with `data-tb-rule="days\|merged\|deleted\|unchanged"`, `git.days`, `git.cleared` with `data-tb-count`, `git.kept` with `data-tb-why` |

### Models (19-providers)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Provider picker | The nine providers in two groups, each with how its key stands | PROVIDER-CHOOSE-01 | `settings.option` with `data-tb-value` (the provider's id) and `data-tb-key="saved\|variable\|refused\|none"` |
| Provider's key | The shared key, one for each provider, with who else stands on it and the question before it goes | PROVIDER-KEY-01, SETTINGS-KEY-01 | `settings.key` with `data-tb-provider`, `models.keyUsedBy`, `dialog.removeKey` with `data-tb-provider` |
| Keys of other providers | A line that opens the other eight | PROVIDER-KEY-01 | `models.otherKeys` with `aria-expanded` and `data-tb-count` |
| Provider's models | A line with their number, which opens the list | PROVIDER-MODELS-01 | `models.list` with `data-tb-provider`, `data-tb-count` and `data-tb-state="reading\|listed\|fixed\|empty\|failed"`, `models.listItem` with `data-tb-model` |
| Harness and model | The start screen's harness picker with the model picker of the harness picked, side by side in a setting | PROVIDER-START-01, PROVIDER-FALLBACK-01 | `models.pick` with `data-tb-for="start\|fallback"`, `data-tb-harness`, `data-tb-profile`, `data-tb-provider` and `data-tb-model`, `models.now`, `models.unusable` with `data-tb-why="off\|gone\|model-gone"` |
| Writer of short texts | A provider's model, or a program with its address, and Test | PROVIDER-TEXTS-01 | `settings.option` with `data-tb-value="harness\|provider\|program"`, `models.textsModel` with `data-tb-provider`, `data-tb-model` and `data-tb-state="asking\|listed\|none\|failed"`, `models.textsAddress`, `models.textsTest` with `data-tb-state="idle\|testing\|answered\|failed"` and `data-tb-code` |
| Model of the person's own | An entry and its form, with the line that says what the ID is | PROVIDER-OWN-01, SETTINGS-LIST-01 | `settings.entry` with `data-tb-entry` (`<harness>:<provider>:<id>`) and `data-tb-state="added\|named"`, `models.idSays` with `data-tb-why="listed\|unlisted\|on-list"` |
| Price | Four fields for a million tokens, where the price comes from, and the maker's other prices | PROVIDER-PRICE-01 | `settings.entry` with `data-tb-entry` and `data-tb-state="harness\|yours\|public\|none"`, `models.findPrice`, `models.priceField` with `data-tb-field="newInput\|storing\|stored\|output"`, `models.priceMore` with `data-tb-for="long\|fast"`, `models.setPrice` |
| Counts as | A model and the one it counts as, or none | PROVIDER-SAME-01 | `settings.entry` with `data-tb-state="counts-as\|left-out"`, `models.countAsPick` |
| Gateway | A profile, an address, a key, and the numbers of an answer to pick from | PROVIDER-GATEWAY-01, SETTINGS-KEY-01 | `settings.entry` with `data-tb-entry` (the profile) and `data-tb-state="read\|unread"`, `models.gatewayNumber` with `data-tb-field="used\|limit\|left\|resets"`, `dialog.removeGateway` |

### What step 3 adds to parts of M1

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Notices lane | A setting that could not be saved and a slow action that failed, each only out of sight; a server that needs a sign-in, with its three actions; the budget at 80% and at its end (waits for the owner) | LAYOUT-NOTICES-01, SETTINGS-SAVE-01, SETTINGS-JOB-01, CONNECT-SIGNIN-01, USAGE-BUDGET-01 | `notice` with `data-tb-kind="save-failed\|job-failed\|mcp-sign-in\|budget"`, `data-tb-server` on a sign-in's and `data-tb-at="80\|100"` on the budget's; `notice.signIn`, `notice.switchOff`, `notice.settings` |
| Start screen | The line under the pickers while a plan is used up; three suggestions under an empty draft; the path field | LAYOUT-START-01, PROVIDER-FALLBACK-01, WELCOME-SUGGEST-01, WELCOME-PROJECTS-01 | `start.usedUp` with `data-tb-harness`, `data-tb-limit` and `data-tb-state="moved\|stays"`, `start.useFirst`, `start.suggest` with `data-tb-value="explain\|fix\|build\|plan\|research\|spec"`, `start.path` |
| Thread row | The colour of the thread's profile, on its harness chip | SIDEBAR-ROW-01, HARNESS-PROFILE-01 | `harness.colour` |
| Right panel's Overview | The servers and skills a thread or a draft gets | LAYOUT-PANEL-01, CONNECT-SCOPE-01 | `panel.connections` with `data-tb-state="closed\|reading\|read\|none\|failed"` and `data-tb-count`, `panel.connection` with `data-tb-entry`, `data-tb-kind="server\|skill"`, `data-tb-from="came\|computer\|system\|project\|thread"` and `data-tb-state`, `panel.connectionUseProject` |
| Conversation list | The line over a chat that was brought in shortened, and the one under a message that was cut | CONV-HISTORY-01, SETTINGS-CHATS-01 | `conv.broughtIn` with `data-tb-count`, `message.cut` |
| Fold line | A turn whose steps were deleted by the rule of Storage | CONV-FOLD-01, SETTINGS-STORAGE-01 | `turn.stepsRemoved` with `data-tb-count` |
| Notice in the turn | A server the turn went without | CONV-NOTICE-01, CONNECT-REACH-01 | `turn.notice` with `data-tb-kind="server"`, `data-tb-server` and `data-tb-why` |
| Limit line in a turn | Which limit is used up, when it resets, and the way to Usage | CONV-LIMIT-01, USAGE-LEFT-01 | `turn.limit` with `data-tb-limit`, `limit.usage` |
| Model picker | A model the installed version of its harness does not know, off, with the version it needs; a closed line for each other provider with a key, whose models are read when it opens | COMPOSER-MODEL-01, HARNESS-VERSION-01, PROVIDER-MODELS-01 | `composer.model.needs` with `data-tb-model`; `composer.model.provider` with `data-tb-provider`, `data-tb-state="closed\|reading\|open\|failed"` and `aria-expanded` |
| Context meter | What the turn and the thread cost, in its tooltip | COMPOSER-CONTEXT-01, USAGE-COUNT-01 | `composer.context` with `data-tb-cost` |

## The catalogue of M4

The parts of step 4's first half: the right panel, Git and the browser. Those of the first table are built once, for 06-right-panel, and every chapter of step 4 uses them as they are: the row of what is open, a list and what is opened from it, the list with a filter, reading and failing, the file viewer, a file's menu, the diff with its list, and a remark. The rows of the other chapters name only what is their own.

### Shared by the panel, the pages and the drawer (06-right-panel)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Right panel's tabs | Eight tabs in one order, Terminal only while it holds one, each with its mark or the reason it is off | PANEL-TABS-01, LAYOUT-PANEL-01 | `panel.tab` with `data-tb-tab="overview\|diff\|files\|git\|browser\|work\|log\|terminal"`, `data-tb-state="on\|off"`, `data-tb-why="project\|thread"`, `data-tb-count` and `data-tb-mark="count\|recording\|agent\|needs-you\|none"`; `panel.opening`; `layout.panel` with `data-tb-opened="person\|itself"` |
| Reason something is off | One of eight sentences, beside or under what is off, here and on the pages | PANEL-TABS-01 | `panel.offReason` with `data-tb-why="harness\|desktop\|remote\|project\|git\|thread\|turn\|connection"` |
| Row of what is open | Under the tabs and in the terminals' drawer: the start of the tab, then each open thing, one of them at a glance | PANEL-OPEN-01 | `panel.open` with `data-tb-tab`, `panel.openItem` with `data-tb-kind="start\|file\|pull\|new-pull\|issue\|commit\|stash\|page\|terminal\|conversation"`, `data-tb-id`, `data-tb-state="shown\|idle"`, `data-tb-glance`, `data-tb-unsaved` and `data-tb-gone`, `panel.openClose`, `panel.openAll` with `data-tb-count`, `panel.openMenu` |
| List and what is opened from it | Side by side from 600 px, one at a time below, with a border to pull | PANEL-ROOM-01, LAYOUT-RESIZE-01 | `panel.split` with `data-tb-state="beside\|list\|opened"` and `data-tb-list="shown\|hidden"`, `panel.listToggle`, `layout.resizer` with `data-tb-pane="list"` |
| List with a filter | The field, chips, count, order, rows drawn in part, no match, Show more | PANEL-LIST-01 | `panel.list` with `data-tb-list` and `data-tb-state="whole\|narrowed\|none\|empty\|reading\|failed"`, `panel.listField`, `panel.listChip` with `data-tb-value` and `aria-pressed`, `panel.listCount` with `data-tb-count`, `panel.listSort`, `panel.listClear`, `panel.listMore` |
| Reading and failing | The still line with its clock and Cancel, a failed read over what was there, a failed action, a tab that broke | PANEL-FAIL-01, SETTINGS-ERROR-01 | `panel.reading` with `data-tb-clock`, `panel.cancelRead`, `panel.readFailed`, `panel.retry`, `panel.actionFailed`, `panel.broken`, `panel.loadAgain`, `settings.readAt` |
| Words that wait | A field whose words could not be kept, and the list of all that wait | PANEL-MEMORY-01 | `panel.notKept`, `panel.waiting`, `panel.waitingItem` with `data-tb-about` |
| Text viewer | Numbered lines drawn in part, coloured, wrapped or not, with marks, "+" at a line and a long file read in pieces | FILES-VIEW-01, DIFF-VIEW-01 | `files.text`, `files.line` with `data-tb-line`, `data-tb-marked` and `data-tb-new`, `files.wrap`, `files.longLine`, `files.about`, `files.readAs` |
| File viewer | A file of any kind, with its path, its two views and its buttons, in Files, over the thread, in Git and for a chip | FILES-VIEW-01, FILES-KINDS-01, FILES-OPEN-01 | `files.file` with `data-tb-path`, `data-tb-place="project\|outside"`, `data-tb-kind="text\|markdown\|diagram\|table\|page\|picture\|sound\|video\|pdf\|notebook\|document\|sheets\|slides\|archive\|database\|font\|binary"`, `data-tb-state="reading\|shown\|refreshing\|failed\|gone\|too-large"`, `data-tb-readonly`, `data-tb-encoding` and `data-tb-over`; `files.path`, `files.pathPart`, `files.view` with `data-tb-value="looks\|source"`, `files.putBeside`, `files.missing` with `data-tb-why="gone\|not-allowed\|outside\|link\|not-a-file"`, `files.near`, `files.which`, `files.whichItem` |
| Kinds of files | A box in Markdown, a page with its scripts, a PDF's page, a sheet, an entry of an archive, a table of a database, a password, what is shown in part | FILES-KINDS-01 | `files.box` with `aria-checked`, `files.openInBrowser`, `files.pageNumber`, `files.sheet` with `data-tb-name`, `files.entry` with `data-tb-path`, `files.dbTable` with `data-tb-name`, `files.password` with `data-tb-state="asks\|wrong"`, `files.part` |
| File's menu | One menu for a file or a folder wherever it is named, what was copied, and a copy that is being saved | FILES-MENU-01, COMPONENT-MENU-01 | `files.menu` with `data-tb-path` and `data-tb-kind="file\|folder"`, `files.menuItem` with `data-tb-action="open\|openIn\|openOther\|showInFolder\|seeChange\|related\|add\|remark\|copyPath\|copyRelative\|copyName\|copyText\|copyFile\|save\|takeBack\|search"`, `toast.copied`, `toast.saveCopy` with `data-tb-state="doing\|done\|failed"` |
| Open in the editor | The picked editor's button, the list to pick from, and why one did not start | FILES-OPENIN-01 | `files.openIn` with `data-tb-editor` and `data-tb-state="looking\|ready\|starting\|failed\|none\|off"`, `files.openInPick`, `files.openInEditor` with `data-tb-editor`, `files.openInFailed`, `files.openInDismiss` |
| Diff | Changed files as blocks: folded or open, one column or two, more lines, pictures | DIFF-VIEW-01 | `diff.block` with `data-tb-path`, `data-tb-shows="text\|picture\|binary\|large\|spaces\|moved\|rights\|empty\|submodule\|kept-apart\|conflict"` and `data-tb-state="open\|folded\|reading\|part\|failed"`, `diff.head` with `aria-expanded`, `diff.line` with `data-tb-sign="same\|added\|removed"`, `data-tb-before`, `data-tb-after` and `data-tb-marked`, `diff.between` with `data-tb-count`, `diff.more` with `data-tb-value="up\|down\|all"`, `diff.columns` with `data-tb-value="one\|two"`, `diff.picture` with `data-tb-side="before\|after"` |
| Changed files | The list of a diff, in folders or flat, with counts, sorts, ticks and what is left out | DIFF-FILES-01 | `diff.file` with `data-tb-path`, `data-tb-letter="M\|N\|D\|R\|C\|T\|!"`, `data-tb-sort="code\|tests\|docs\|made"` and `data-tb-read="yes\|no\|since"`, `diff.folder` with `data-tb-path` and `aria-expanded`, `diff.tick` with `aria-checked`, `diff.readCount` with `data-tb-read` and `data-tb-count`, `diff.lines`, `diff.left` with `data-tb-why="too-many\|folder"` |
| Remark | The "+" at a line, the box, a remark that waits, and their count; in a pull request the same box also comments | DIFF-REMARK-01, GIT-REVIEW-01 | `diff.remarkAdd` with `data-tb-line`, `diff.remarkBox` with `data-tb-path`, `data-tb-line`, `data-tb-to` and `data-tb-state="writing\|adding\|failed"`, `diff.remarkSave`, `diff.remark` with `data-tb-state="waiting\|changed-since"`, `diff.remarkEdit`, `diff.remarkRemove`, `diff.remarkCount` with `data-tb-count`, `diff.remarkNext`, `diff.remarkTakeOff` |

### Overview, Files and Diff (06-right-panel)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Overview | The lines that say where the thread stands, and the card to choose them | PANEL-OVERVIEW-01 | `panel.overview` with `data-tb-state="thread\|start"`, `panel.line` with `data-tb-line="waits\|goal\|plan\|changed\|folder\|pulls\|helpers\|runs\|timetable\|related\|left\|connections"` and `data-tb-state="shown\|failed"`, `panel.lineMore`, `panel.chooseLines`, `panel.lineChoice` with `data-tb-line` and `aria-checked`, `panel.linesAsItCame` |
| Left of the plan | The limits behind the shown thread, drawn as Usage draws them | PANEL-OVERVIEW-01, USAGE-LEFT-01, USAGE-PACE-01 | `panel.limit` with `data-tb-limit`, `data-tb-used` and `data-tb-tone="usual\|low\|critical\|none"` |
| Files' list | The switch Names, Text, Symbols, the field, and the tree | FILES-TREE-01, FILES-FIND-01, FILES-SEARCH-01 | `files` with `data-tb-of="names\|text\|symbols"`, `files.of` with `data-tb-value`, `files.field`, `files.foldAll`, `files.refresh`, `files.row` with `data-tb-path`, `data-tb-kind="file\|folder"`, `data-tb-ignored`, `data-tb-link="inside\|outside\|nowhere"`, `data-tb-changed` and `aria-expanded`, `files.add`, `files.rowMenu`, `files.folderNote` with `data-tb-why="empty\|failed\|more\|no-folder"` |
| Files found | What fits a part of a name, the last ones opened, and looking among ignored files | FILES-FIND-01 | `files.found` with `data-tb-path` and `data-tb-marked`, `files.recent`, `files.none`, `files.lookIgnored` |
| Hits | What a search of the text or the symbols found, file by file | FILES-SEARCH-01 | `files.search` with `data-tb-state="idle\|looking\|found\|none\|bad-pattern\|failed"` and `data-tb-count`, `files.switch` with `data-tb-value="case\|whole\|pattern"` and `aria-pressed`, `files.onlyIn`, `files.hitFile` with `data-tb-path`, `data-tb-count` and `aria-expanded`, `files.hit` with `data-tb-line`, `files.symbol` with `data-tb-path` and `data-tb-line`, `files.notLooked` with `data-tb-why="large\|encoding"`, `files.searchAgain` |
| File editor | The text as an editor, Save and Done, what changed on disk meanwhile, and its questions | FILES-EDIT-01, COMPONENT-DIALOG-01 | `files.edit`, `files.editor` with `data-tb-state="clean\|unsaved\|saving\|saved\|failed"`, `files.save`, `files.done`, `files.saveFailed` with `data-tb-code`, `files.changedOnDisk` with `data-tb-why="changed\|deleted"`, `files.bringTogether`, `files.difference`, `files.takeDisk`, `files.saveAgain`, `dialog.dropEdit` with `data-tb-count`, `dialog.saveOver` |
| What changed just now | A line over a file the agent changed, and over one that is gone | FILES-LIVE-01 | `files.changedNow` with `data-tb-by="this\|other"`, `files.seeChange`, `files.gone` |
| Into the message | The button over an open file; the row's is `files.add` | FILES-SEND-01, COMPOSER-CHIP-01 | `files.addOpen` |
| What belongs to a file | Its tests, its relations, its problems with their fixes | FILES-RELATED-01 | `files.related` with `data-tb-state`, `files.relatedItem` with `data-tb-path` and `data-tb-of="test\|file"`, `files.problems` with `data-tb-state="idle\|looking\|found\|none\|cannot\|failed"` and `data-tb-count`, `files.problem` with `data-tb-line` and `data-tb-severity="error\|warning"`, `files.fixes`, `files.useFix` |
| Diff's head | What is compared, what it comes to, how it is shown | DIFF-SCOPE-01, DIFF-VIEW-01 | `diff` with `data-tb-what="turn\|thread\|uncommitted\|branch\|commit\|step"`, `data-tb-turn-id` and `data-tb-state="reading\|read\|refreshing\|failed\|none"`, `diff.of`, `diff.ofItem` with `data-tb-value="last\|turn\|thread\|uncommitted\|branch\|commit\|step"`, `diff.sum` with `data-tb-files`, `data-tb-added` and `data-tb-removed`, `diff.newer`, `diff.showIt`, `diff.bySteps`, `diff.others`, `diff.view`, `diff.switch` with `data-tb-value="wrap\|beside\|spaces\|begin\|list"` |
| Nothing to show in Diff | Why it is empty, and what to look at instead | DIFF-STATE-01 | `diff` with `data-tb-why="turn\|thread\|committed\|branch\|base\|filter\|git\|project\|gone"`, `diff.none`, `diff.instead` with `data-tb-value` |
| Taking back | A piece, a file or all of it, why it was refused, and the list of what can be put back | DIFF-BACK-01, SIDEBAR-UNDO-01 | `diff.takeBack` with `data-tb-of="piece\|file\|all"`, `data-tb-count` and `data-tb-state="idle\|doing"`, `diff.takeBackFailed` with `data-tb-code="later-changes\|changed-meanwhile\|turn-runs\|no-git\|committed\|not-allowed\|no-room"`, `diff.showLater`, `diff.takenBack`, `diff.takenBackItem` with `data-tb-undo-id` and `data-tb-count`, `diff.putBack`, `toast.undo` |

### Log (06-right-panel)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Log's switch | Happened, Given, Harness, Map | PANEL-LOG-01 | `log.view` with `data-tb-value="happened\|given\|harness\|map"` |
| What happened | The thread's events under a head for each turn, their filters, and copying them | PANEL-LOG-01 | `log.turn` with `data-tb-turn-id`, `log.event` with `data-tb-id`, `data-tb-name`, `data-tb-kind="turns\|steps\|model\|approvals\|files\|checks\|other"`, `data-tb-status`, `data-tb-marked` and `aria-expanded`, `log.filter` with `data-tb-filter="turn\|kinds\|time\|trouble\|harness"`, `log.copyShown`, `log.end` |
| What the agent was given | The files that went with a message, why, and the exact text | PANEL-GIVEN-01 | `log.given` with `data-tb-turn-id` and `data-tb-state="reading\|read\|none\|no-project\|gone\|failed"`, `log.givenNote` with `data-tb-why="failed\|room"`, `log.givenFile` with `data-tb-path` and `data-tb-rank="most\|likely\|related"`, `log.givenSymbol`, `log.givenRest`, `log.givenText` with `data-tb-block="instructions\|data\|older"` |
| The harness behind the thread | Its state, its session, and what it can do | PANEL-HARNESS-01, HARNESS-STATE-01 | `log.harness` with `data-tb-harness`, `data-tb-profile` and `data-tb-state`, `log.fact` with `data-tb-fact="session\|id\|model\|context"`, `log.can` with `data-tb-field` and `data-tb-can="yes\|itself\|no"`, `log.restartAgent` |
| Map of the project | Files others rest on, commands, the checks for the changes | PANEL-MAP-01 | `log.map` with `data-tb-part="files\|commands\|checks"`, `data-tb-state="closed\|reading\|read\|none\|failed"` and `aria-expanded`, `log.mapFile` with `data-tb-path`, `log.mapCommand` with `data-tb-kind` and `data-tb-from="project\|usual"`, `log.mapCare` with `data-tb-value="high\|some\|little"`, `log.mapStep` with `data-tb-id` and `data-tb-needed` |

### The Git tab (20-git)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Git's head | The branch, how it stands to its upstream, when the host was asked, Refresh, the next step and the others | GIT-TAB-01, GIT-SYNC-01 | `gitTab.head` with `data-tb-branch` and `data-tb-next="solve\|finish\|branch\|commit\|pull\|push\|makePull\|clear\|none"`, `gitTab.branch`, `gitTab.upstream` with `data-tb-ahead`, `data-tb-behind` and `data-tb-state="even\|apart\|none\|gone"`, `gitTab.news` with `data-tb-at` and `data-tb-state="asked\|asking\|failed\|off"`, `gitTab.refresh`, `gitTab.step` with `data-tb-next`, `gitTab.steps`, `gitTab.stepsItem` with `data-tb-step="fetch\|pull\|push\|makePull\|stash\|newBranch\|publish"` and `aria-disabled`, `gitTab.offReason` |
| Lines under the head | An agent at work in the folder, and what Trebell Code could not do by itself | GIT-TAB-01, GIT-SYNC-01 | `gitTab.busy` with `data-tb-thread-id`, `gitTab.self` with `data-tb-kind="news\|pull"` |
| Part of the tab | A heading that folds and says its count, with what stands under it | GIT-TAB-01 | `gitTab.part` with `data-tb-part="conflicts\|changes\|stashes\|commits\|pulls\|issues\|worktrees"`, `data-tb-count`, `data-tb-state="folded\|reading\|read\|failed"` and `aria-expanded` |
| No repository, no Git | One sentence and what to do about it, in Git and in Diff | GIT-NONE-01, DIFF-STATE-01 | `gitTab.problem` with `data-tb-problem="none\|inside\|missing\|failed\|slow"`, `gitTab.start` with `data-tb-state="idle\|running\|failed"`, `gitTab.lookAgain`, `gitTab.command` |
| Commit | The files with their boxes, the message, the button with its ways, and the question before the main branch | GIT-COMMIT-01 | `gitTab.file` with `data-tb-path`, `data-tb-ticked="true\|false"`, `data-tb-as="disk\|staged"` and `data-tb-mark="key\|outside\|part\|folder"`, `gitTab.tick` with `data-tb-value="all\|none\|thread"`, `gitTab.message`, `gitTab.commit` with `data-tb-way="commit\|push\|pull"` and `data-tb-count`, `gitTab.commitWays`, `gitTab.commitRefused` with `data-tb-code`, `dialog.commitMain`, `dialog.pushMain`, `gitTab.newBranch` |
| Write it | The button that has a text written, with who writes, Cancel and the way back to one's own words | GIT-TEXT-01 | `gitTab.write` with `data-tb-text="commit\|pull"` and `data-tb-state="idle\|writing\|written\|failed\|off"`, `gitTab.writeCancel`, `gitTab.writePutBack`, `gitTab.writeFailed` with `data-tb-code` |
| Pull's ways | How commits on both sides are brought together, and stashing for a pull | GIT-SYNC-01 | `gitTab.pullWays` with `data-tb-value="rebase\|merge"`, `gitTab.stashAndPull` |
| A Git action that was refused or stopped | Its reason with its button, all a program wrote, and files between two commits | GIT-RUN-01 | `gitTab.refused` with `data-tb-code`, `gitTab.allOutput`, `gitTab.halfway` with `data-tb-files`, `gitTab.halfwayFinish`, `gitTab.halfwayBack` |
| Branches | The picker that finds, makes, switches and deletes | GIT-BRANCH-01 | `gitTab.branches` with `data-tb-layer="picker"`, `gitTab.branchField` with `data-tb-state="ok\|bad"`, `gitTab.branchItem` with `data-tb-branch`, `data-tb-where="here\|host\|worktree\|new"` and `aria-selected`, `gitTab.branchFrom`, `gitTab.branchForThem`, `dialog.deleteBranch` |
| Note of a folder that moved | The composer's note line, when the folder is on another branch than the thread's last | GIT-BRANCH-01, COMPOSER-SEND-01 | `composer.switchBack`, `composer.goOnHere` |
| Stashes | What Git has put aside | GIT-STASH-01 | `gitTab.stash` with `data-tb-id`, `gitTab.stashMake`, `gitTab.stashWords`, `gitTab.stashBack`, `gitTab.stashDrop`, `dialog.dropStash` |
| In conflict | What is half done, its files, a side to take, the ways on | GIT-CONFLICT-01 | `gitTab.operation` with `data-tb-kind="merge\|rebase\|cherry-pick\|revert\|bisect"` and `data-tb-step`, `gitTab.conflict` with `data-tb-path`, `data-tb-how="both\|both-new\|gone-there\|gone-here\|no-text"` and `data-tb-state="open\|solved"`, `gitTab.take` with `data-tb-side="ours\|theirs"`, `gitTab.takenBack`, `gitTab.agentSolves`, `gitTab.goOn`, `gitTab.leaveOut`, `gitTab.giveUp`, `dialog.giveUp` |
| Commits | The branch's commits, and one opened | GIT-HISTORY-01 | `gitTab.commitItem` with `data-tb-id` and `data-tb-where="here\|branch\|main"`, `gitTab.commitBy` with `data-tb-thread-id`, `gitTab.commitOpen` with `data-tb-id`, `gitTab.commitUndo` |
| Put it online | The dialog that asks where, whose, who sees it and how it is reached | GIT-PUBLISH-01 | `gitTab.publish`, `dialog.publish` with `data-tb-field="host\|owner\|name\|sees\|reach\|remote"` |
| The host's line | Host, repository and account, or what is missing, a server to name, a fork's original | GIT-HOST-01 | `gitTab.host` with `data-tb-host`, `data-tb-server` and `data-tb-state="none\|works\|signed-out\|not-ready\|unknown"`, `gitTab.hostConnect`, `gitTab.hostPick` with `data-tb-value="github\|gitlab\|forgejo\|bitbucket\|azure-devops"`, `gitTab.pullsOf` with `data-tb-value="original\|fork"`, `gitTab.remote` |

### Pull requests and issues (20-git)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| List of pull requests | In the tab and as a page: filters, kept views, one by its number, several at once | GIT-PULLS-01, PANEL-LIST-01 | `pull.list` with `data-tb-scope="project\|all"`, `pull.row` with `data-tb-pull` and `data-tb-picked`, `pull.openByNumber`, `pull.view` with `data-tb-name`, `pull.keepView`, `pull.picked` with `data-tb-count`, `pull.many` with `data-tb-do="close\|merge\|ready"`, `pull.listFailed` with `data-tb-repository` and `data-tb-code` |
| Line of a pull request | Mark, number, title, what it waits for, the button for that step; wherever one is named | GIT-NEXT-01 | `pull.line` with `data-tb-pull` and `data-tb-waits="merged\|closed\|your-review\|draft\|conflict\|push\|checks-failed\|changes\|workflows\|queued\|auto\|checks-running\|talks\|review\|behind\|ready\|unknown"`, `pull.step` with `data-tb-step="clear\|open\|review\|ready\|solve\|push\|mend\|changes\|workflows\|leave\|off\|talks\|ask\|update\|merge\|refresh"`, `pull.stepRefused` with `data-tb-code` |
| New pull request | The form, one that is there already, and one stopped half way | GIT-MAKE-01 | `pull.make` with `data-tb-state="form\|there\|running\|stopped\|refused"`, `pull.makeInto`, `pull.makeTitle`, `pull.makeText`, `pull.makeDraft`, `pull.makeSend` with `data-tb-does="commit\|push\|make"`, `pull.goOn` |
| A pull request | Head, the threads linked to it, menu, its views, the text with its boxes, labels, documents, what this account may not read, what needs a copy of its repository | GIT-PULL-01 | `pull.open` with `data-tb-pull` and `data-tb-state`, `pull.title`, `pull.text`, `pull.task` with `data-tb-index`, `pull.menu`, `pull.menuItem` with `data-tb-action="openOn\|copyAddress\|copyNumber\|copyFetch\|ask\|try\|tour\|watch\|link\|unlink\|askReview\|labels\|edit\|close\|draft\|undo\|deleteBranch"`, `pull.thread` with `data-tb-thread-id`, `pull.viewTab` with `data-tb-view="story\|changes\|checks\|tour"`, `pull.label` with `data-tb-label`, `pull.document`, `pull.partMissing` with `data-tb-part` and `data-tb-code`, `pull.clash`, `pull.noProject` |
| Story | All that happened to a pull request or an issue, in one line of time, with what is hidden | GIT-PULL-01, GIT-REVIEW-01 | `pull.event` with `data-tb-id` and `data-tb-kind`, `pull.order` with `data-tb-value="oldest\|newest"`, `pull.hide` with `data-tb-value="bots\|settled"`, `pull.hidden` with `data-tb-count` |
| Its changes | Diff's list and blocks over a pull request, one commit, or since the last review | GIT-CODE-01, DIFF-FILES-01, DIFF-VIEW-01 | `pull.files` with `data-tb-kept="host\|trebell"`, `pull.what` with `data-tb-value="all\|since\|<commit>"`, `pull.fileOrder` with `data-tb-value="folder\|builds"`, `pull.cameIn` with `data-tb-count` |
| Its checks | One row for each, with its log, and workflows that wait | GIT-CHECKS-01 | `pull.checksCount` with `data-tb-passed` and `data-tb-failed`, `pull.check` with `data-tb-id`, `data-tb-state="passed\|failed\|running\|waiting\|skipped\|cancelled"`, `data-tb-needed` and `aria-expanded`, `pull.checkLog`, `pull.checkAgain`, `pull.checkPage`, `pull.checkMend`, `pull.workflows` with `data-tb-count` |
| Comment and talk | The box with its look, a comment, a talk at lines, emoji, people and numbers while writing | GIT-REVIEW-01 | `pull.commentBox`, `pull.comment` with `data-tb-id`, `data-tb-yours` and `data-tb-state`, `pull.talk` with `data-tb-id`, `data-tb-settled` and `data-tb-older`, `pull.answer`, `pull.settle`, `pull.emoji` with `data-tb-sign` and `aria-pressed`, `pull.suggest` with `data-tb-kind="person\|number"` |
| Review | Comments that wait, the verdict, the reviewers and asking them | GIT-REVIEW-01 | `pull.kept` with `data-tb-count`, `pull.review`, `pull.verdict` with `data-tb-value="comment\|approve\|changes"`, `pull.reviewer` with `data-tb-login`, `data-tb-state="asked\|approved\|changes\|commented\|dismissed"` and `data-tb-behind`, `pull.ask`, `pull.askItem` |
| Merge | The question with its ways and what speaks against it, one that waits, bringing up to date, what comes after | GIT-MERGE-01, COMPONENT-DIALOG-01 | `dialog.merge`, `pull.mergeWay` with `data-tb-value="squash\|merge\|rebase"`, `pull.mergeAgainst` with `data-tb-why="failed\|running\|nobody\|changes\|talks\|behind\|not-pushed"`, `pull.mergeMessage`, `pull.mergeBranch`, `pull.mergeNow` with `data-tb-tone="usual\|danger"`, `pull.mergeLater`, `pull.waits` with `data-tb-kind="auto\|queue"` and `data-tb-came-in`, `pull.update` with `data-tb-how="merge\|rebase"`, `pull.updateBack`, `pull.close`, `pull.reopen`, `pull.ready`, `pull.clearUp`, `dialog.undoMerge` |
| Stack | The layers of a stack and what acts on them, or what one builds on | GIT-STACK-01 | `pull.stack` with `data-tb-number`, `pull.layer` with `data-tb-number`, `data-tb-position` and `aria-current`, `pull.stackMerge`, `pull.stackMergeLater`, `pull.stackUpdate`, `pull.stackBack`, `pull.stackSaid`, `pull.buildsOn` |
| Handed to the agent | The button at what holds a pull request up, its chip, and the eye an agent keeps on one | GIT-AGENT-01, COMPOSER-CHIP-01, CONV-NOTICE-01 | `pull.hand` with `data-tb-of="check\|conflict\|comment\|review\|pull"` and `data-tb-where="here\|new"`, `pull.handFailed`, `pull.watch` with `data-tb-state="off\|on\|waits\|stopped"`, `pull.watchFor` with `data-tb-value="failed\|passed\|said\|conflict"` and `aria-checked` |
| Trying one | The two ways, a worktree that is there already, a stranger's set-up | GIT-TRY-01 | `pull.try` with `data-tb-where="worktree\|here"`, `pull.tried` with `data-tb-new`, `pull.stranger` with `data-tb-state="asked\|no\|settings"`, `pull.letRun`, `pull.notNow` |
| Tour | The stops of a large change with the lines they are about | GIT-TOUR-01 | `pull.tourMake`, `pull.stop` with `data-tb-index`, `data-tb-judge` and `data-tb-read`, `pull.stopNext`, `pull.stopBack`, `pull.stopAsk`, `pull.notOnTour` with `data-tb-count` |
| Issues | The list, one issue, and the threads that work on it | GIT-ISSUES-01 | `issue.list` with `data-tb-scope="project\|all"`, `issue.row` with `data-tb-issue`, `issue.open` with `data-tb-issue` and `data-tb-state="open\|closed"`, `issue.given`, `issue.close` with `data-tb-as="done\|not-planned"`, `issue.reopen`, `issue.threads`, `issue.thread` with `data-tb-thread-id`, `issue.start`, `issue.link` |

### File checkpoints and worktrees (20-git)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Going back | The question at Edit from here, what goes with it, and the note afterwards | CHECKPOINT-BACK-01, CONV-EDIT-01 | `dialog.back` with `data-tb-turns`, `checkpoint.files` with `aria-checked`, `data-tb-count`, `data-tb-all` and `data-tb-why="no-git\|none\|gone\|folder\|busy"`, `checkpoint.names`, `checkpoint.stays` with `data-tb-path`, `checkpoint.also` with `data-tb-kind="helpers\|notes\|commits\|without"`, `checkpoint.refused` with `data-tb-reason="turn-running\|cannot\|files\|refused\|no-turn"`, `checkpoint.bringBack` |
| Where a thread works | The picker at the message box: this folder, a new worktree, another thread's | WORKTREE-MAKE-01, COMPOSER-PARTS-01 | `composer.workspace` with `data-tb-value="folder\|new\|other"` and `data-tb-path`, `worktree.option` with `data-tb-value`, `worktree.from`, `worktree.fresh`, `worktree.tooLong` |
| Card of a new worktree | How far it is, its set-up, and what to do when that failed | WORKTREE-SETUP-01 | `worktree.card` with `data-tb-state="making\|setting-up\|done\|failed\|cancelled\|cut-off"`, `data-tb-waits` and `data-tb-branch`, `worktree.startNow`, `worktree.setUpAgain`, `worktree.terminal`, `worktree.sendHere`, `worktree.line` |
| Moving a thread | The small form, and the line it leaves in the conversation | WORKTREE-MOVE-01 | `worktree.move` with `data-tb-to="worktree\|project"` and `data-tb-state="form\|waiting\|running\|refused"`, `worktree.take` with `aria-checked` and `data-tb-count`, `worktree.bring` |
| Worktrees | The list of a project, adding and removing one by hand | WORKTREE-LIST-01 | `worktree.item` with `data-tb-path`, `data-tb-branch`, `data-tb-made="trebell\|person"` and `data-tb-state="usual\|work\|merged\|gone\|locked"`, `worktree.itemThread` with `data-tb-thread-id`, `worktree.add`, `worktree.addBranch`, `worktree.addFrom`, `worktree.addFolder`, `worktree.remove`, `dialog.removeWorktree` |
| Clearing up | Two rules more in Settings, the tick at a thread's deletion, what went and what stayed | WORKTREE-CLEAR-01, CONNECT-WORKTREE-01, SIDEBAR-DELETE-01 | `git.rule` with `data-tb-rule="settled\|ignored"`, `git.settledDays`, `dialog.delete` with `worktree.goesToo` (`aria-checked`, `data-tb-bytes`, `data-tb-why`), `worktree.cleared` with `data-tb-removed`, `data-tb-stayed` and `data-tb-bytes`, `worktree.clearedItem` with `data-tb-path` and `data-tb-why` |
| A worktree that is gone | Where the thread's folder would show, with the ways on | WORKTREE-AGAIN-01 | `worktree.gone` with `data-tb-by="rule\|hand"`, `worktree.makeNow`, `worktree.fromMain`, `worktree.goHome` |

### Browser (21-browser)

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Browser | The tab: Start, or a page with its bar, its line, its place and its strip | BROWSER-TAB-01, BROWSER-PLAIN-01 | `browser` with `data-tb-state="start\|page"` and `data-tb-plain`, `browser.start`, `browser.startPart` with `data-tb-part="servers\|earlier\|downloads\|captures"`, `browser.plainNote` |
| Page's entry | A page in the row of what is open, with its icon, its title and its marks | BROWSER-TAB-01, PANEL-OPEN-01 | `panel.openItem` with `data-tb-kind="page"`, `browser.mark` with `data-tb-mark="recording\|agent\|asks\|uses\|sound\|silent"` |
| Bar | Back, Forward, Load again or Stop, the address line, Size, Point, Take a picture, More; what gives way in a narrow panel | BROWSER-TAB-01 | `browser.bar`, `browser.button` with `data-tb-action="back\|forward\|again\|stop\|size\|point\|picture\|more"`, `browser.step`, `browser.menuItem` with `data-tb-action` |
| Page's place | The room where the main process shows the page, with a picture of it while something lies over it | BROWSER-TAB-01 | `browser.place` with `data-tb-page` and `data-tb-state="page\|still\|failed\|elsewhere"`, `browser.showHere`, `browser.frame` with `data-tb-address` and `browser.staysEmpty` in a browser window |
| Page's line | One line under the bar: what the page asks, who works in it, a recording, a download, pages held back | BROWSER-TAB-01, BROWSER-AGENT-01, BROWSER-ALLOW-01 | `browser.line` with `data-tb-why="asks\|agent\|recording\|download\|pages\|keys\|program"` |
| Address line | The address with the zoom's share, and the list under it | BROWSER-ADDRESS-01 | `browser.address`, `browser.zoomShare`, `browser.suggest` with `data-tb-kind="go\|search\|open\|server\|earlier"` and `aria-selected`, `browser.engine` with `data-tb-value`, `browser.addressError` |
| Earlier pages | The list on Start, with a cross for each | BROWSER-ADDRESS-01 | `browser.earlier` with `data-tb-address`, `browser.earlierRemove`, `browser.earlierEmpty`, `dialog.emptyCookies` |
| Web server | One server that runs, whose it is, Stop and Start again; an action that has a page | BROWSER-SERVERS-01, AGENTS-BACKGROUND-01 | `browser.server` with `data-tb-of="thread\|project\|computer"`, `data-tb-address` and `data-tb-state="starting\|answers\|silent\|stopping\|stopped"`, `browser.serverStop`, `browser.serverAgain`, `browser.lookAgain` with `data-tb-state="idle\|looking"`, `browser.actionPage` with `data-tb-action` |
| Page that failed | Why, what to try, the box for a name and a password, a certificate | BROWSER-FAIL-01 | `browser.failed` with `data-tb-code="waits\|refused\|no-name\|slow\|offline\|unreachable\|cut\|circle\|no-https\|certificate\|empty\|port\|proxy\|own\|died\|hangs\|other"` and `data-tb-host`, `browser.notYet` with `data-tb-clock`, `browser.failedAction` with `data-tb-action="again\|start\|https\|cookies\|trust\|own-browser\|output\|wait\|end"`, `browser.password` with `data-tb-state="asks\|checking\|wrong"`, `browser.certificate` |
| Size and look | The menu of sizes, turning, touch, light and dark, and the sheet of a page with a size of its own | BROWSER-DEVICE-01, COMPONENT-MENU-01 | `browser.size` with `data-tb-value="panel\|desktop\|laptop\|tablet\|mobile\|own"`, `browser.sizeOption` with `data-tb-value`, `browser.width`, `browser.height`, `browser.turn`, `browser.touch` with `aria-checked`, `browser.look` with `data-tb-value="computer\|light\|dark"`, `browser.newLikeThis`, `browser.sheet` with `data-tb-width`, `data-tb-height` and `data-tb-share` |
| Pointing | The still page, the three ways, the edge at a part, the box beside it, what was added | BROWSER-POINT-01, COMPOSER-CHIP-01 | `browser.pointing` with `data-tb-way="part\|frame\|line"`, `browser.pointWay` with `data-tb-value`, `browser.outline` with `data-tb-role` and `data-tb-ref`, `browser.pointBox` with `data-tb-state="empty\|words\|adding\|added\|failed\|gone"`, `browser.pointAdd`, `browser.pointMark` with `data-tb-number`, `browser.pointDone` |
| Trying a change | Six rows of a part's look, with what it was | BROWSER-POINT-01 | `browser.try` with `data-tb-field="font\|size\|weight\|line\|corners\|border"` and `data-tb-changed`, `browser.tryBefore` |
| Agent in a page | Who works there, the step it does, Take over and Hand it back | BROWSER-AGENT-01 | `browser.agentLine` with `data-tb-has="agent\|person\|approval"`, `data-tb-harness` and `data-tb-step`, `browser.stepFailed`, `browser.take`, `browser.handBack` |
| Small picture | A page an agent works in, live over the conversation's corner | BROWSER-AGENT-01, LAYOUT-SHELL-01 | `browser.small` with `data-tb-page`, `data-tb-size="small\|large"` and `data-tb-corner="top-right\|top-left\|bottom-right\|bottom-left"`, `browser.smallAction` with `data-tb-action="show\|larger\|smaller\|window\|away"` |
| Pictures and recordings | Taking one, the recording that goes on, and the list on Start | BROWSER-PICTURES-01, SETTINGS-JOB-01 | `browser.takePicture` with `data-tb-of="view\|page\|part"`, `browser.record` with `data-tb-state="idle\|starting\|going\|saving\|failed"`, `browser.recordClock` with `data-tb-clock`, `browser.recordStop`, `browser.capture` with `data-tb-id`, `data-tb-kind="picture\|recording"`, `data-tb-by="person\|agent"` and `data-tb-state="whole\|cut-off\|gone"`, `job` with `data-tb-job="browser.recording"` |
| Strip | The page's console and its requests, and the way to the inspector | BROWSER-INSIDE-01, PANEL-LIST-01 | `browser.wrong` with `data-tb-count`, `browser.strip` with `data-tb-view="console\|requests"`, `browser.consoleLine` with `data-tb-level="error\|warning\|info\|debug"` and `data-tb-times`, `browser.request` with `data-tb-status`, `browser.stripAdd`, `browser.stripEmpty`, `browser.inspector` with `data-tb-state="closed\|open\|off"` |
| Page's question | What a page wants to use, a box of the page, leaving it, what a site may use | BROWSER-ALLOW-01, COMPONENT-DIALOG-01 | `browser.asks` with `data-tb-what="use\|password\|certificate\|leave\|box\|pages\|files\|program"`, `browser.allow`, `browser.refuse`, `browser.box` with `data-tb-kind="alert\|confirm\|prompt"`, `dialog.leavePage`, `browser.siteUse` with `data-tb-thing="camera\|microphone\|clipboard\|place\|notifications"` and `data-tb-value="ask\|allowed\|refused"` |
| Download | A file a page left in the Downloads folder | BROWSER-ALLOW-01 | `browser.download` with `data-tb-id` and `data-tb-state="loading\|done\|stopped\|failed"`, `toast.download` |
| Profiles and sign-ins | The page's profile, the profiles in Settings, bringing sign-ins in | BROWSER-SIGNINS-01, SETTINGS-LIST-01, SETTINGS-JOB-01 | `browser.profile` with `data-tb-profile`, `browser.profileOption` with `data-tb-profile`, `settings.entry` with `data-tb-entry`, `browser.source` with `data-tb-source="firefox\|zen\|helium\|file"` and `data-tb-state="ready\|running\|none"`, `browser.onlySites`, `dialog.emptyProfile`, `job` with `data-tb-job="browser.signIns"` |

### What step 4 adds to parts of M1 and M3

| Part | What it is | Items | Hooks |
|---|---|---|---|
| Right panel | Its tabs in their new order, and whether it opened by a press or by itself; its parts stand under "Shared by the panel" | LAYOUT-PANEL-01, PANEL-TABS-01, PANEL-WAYS-01 | `panel.tab` and `layout.panel`, as above |
| Header | The panel's button says that a page is recorded while the panel does not show it | LAYOUT-HEADER-01, BROWSER-PICTURES-01 | `header.panelToggle` with `data-tb-recording` |
| Chip | Whatever goes along with a message: beside files and long pastes a folder, lines, a remark, a pull request, a check, a comment, an issue, a part of a page, a picture or a recording of one | COMPOSER-CHIP-01, FILES-SEND-01, DIFF-REMARK-01, GIT-AGENT-01, GIT-ISSUES-01, BROWSER-POINT-01, BROWSER-PICTURES-01 | `composer.chip` with `data-tb-kind="file\|folder\|lines\|remark\|pull\|check\|comment\|issue\|page\|picture\|recording"`, `composer.drop` |
| Composer's note line | One note at a time: a copy from a fork that waits for a yes, a folder on another branch, files that went back | COMPOSER-PARTS-01, GIT-TRY-01, GIT-BRANCH-01, CHECKPOINT-BACK-01 | `composer.note` with `data-tb-kind="stranger\|moved\|files-back"` |
| Ways from the conversation into the panel | A turn's changes and a step's change in Diff, and the page a step was about | CONV-CHANGES-01, CONV-STEP-02, DIFF-SCOPE-01, BROWSER-AGENT-01 | `changes.openInDiff`, `step.seeChange`, `step.showPage` |
| Notice in the turn | What was not kept of a turn's files, what a watched pull request started a turn for, a thread that goes on in another folder, a worktree that was made again | CONV-NOTICE-01, CHECKPOINT-KEEP-01, GIT-AGENT-01, WORKTREE-MOVE-01, WORKTREE-AGAIN-01 | `turn.notice` with `data-tb-kind="checkpoint\|pull\|worktree"`, `turn.item` with `data-tb-kind="sessionHandoff"` |
| Slow action | The last line a program wrote, that it is quiet, what stayed after Cancel; for every job, not Git's alone | GIT-RUN-01, SETTINGS-JOB-01 | `job.said`, `job.quiet`, `job.kept` |

### Colours

| Part | What it is | Items | Tokens |
|---|---|---|---|
| Added and removed lines | Green and red, or blue and orange (`look.changes`), and a ground for each of a tenth over the code's | DIFF-VIEW-01, PRIN-LOOK-01 | `--add`, `--del`, `--add-ground`, `--del-ground` |
