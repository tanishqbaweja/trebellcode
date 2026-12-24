# Components

The parts the new UI is built from, each with the items it serves and the `data-tb` hooks its tests use, and the few rules every part follows: how it is named for tests, how a press acts once, its tooltip, and how its menus and dialogs take the keyboard. A part is built once and used wherever its items need it; its look comes from the tokens (PRIN-LOOK-01), and its words from `strings.md`.

This part holds the parts of M1. Later chapters add theirs.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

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
| Opened file | A file a reply names, under the reply | CONV-FILE-01 | `md.file`, `reply.file` |
| Next steps and templates | What a Codex reply offers, under it | CONV-MARK-01 | `reply.offers`, `reply.offer` |
| Choice line | Before the message that went to another model or Thinking level | CONV-CHOICE-01 | `conv.choice` |
| Step pictures | Under a step's line, small, and large in place once pressed | CONV-PICTURE-01 | `step.pictures`, `step.picture` |
| Working line and fold line | The turn's line | CONV-LIVE-01, CONV-FOLD-01 | `turn.working`, `turn.meta` |
| Live tool line and rail | What runs now; one tick a step | CONV-LIVE-02, CONV-LIVE-03 | `turn.live`, `turn.rail`, `rail.tick` |
| Stop | The composer's Stop and Force stop | CONV-STOP-01 | `turn.stop`, `turn.forceStop`, `turn.stopNote` |
| Reply actions | Copy and the time | CONV-REPLY-01 | `reply.actions`, `reply.copy`, `reply.time` |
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
