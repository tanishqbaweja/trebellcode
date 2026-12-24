# 13 Keyboard and focus

The keys of the new UI: the table of commands and their keys, how a key press finds its command, the layers that take Escape, typing that goes to the composer, and where the keyboard goes after an action. The focus areas and F6 are 01-layout's (LAYOUT-FOCUS-01); the composer's own keys are COMPOSER-KEYS-01's, the sidebar list's SIDEBAR-KEYS-01's. Its words are in `strings.md` under `keys.*`.

In M1 the table holds the commands of the M1 surfaces, with the classic's default keys and the person's own rules, read the same way the classic reads them; editing the rules is Settings' (M3). Every key works the same in both UIs (PRIN-KEYS-01).

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

- 2026-12-25 (M4-spec): KEYS-TABLE-02, new: the commands of the right panel, Git and the browser with their keys. Reason: 06-right-panel, 20-git, 21-browser. Its lines are as of `e903109f`.
- 2026-12-24 (M3-spec): KEYS-TABLE-01: a command can have several keys, and Settings writes them. KEYS-MATCH-01 and KEYS-LAYER-01: Ctrl+F in Settings is its search, no command runs while a key is recorded, and Settings and Usage are layers whose Escape takes one thing away at a time. Reason: SETTINGS-KEYS-01, SETTINGS-WINDOW-01.
- 2026-12-21 (R1-6): KEYS-TABLE-01 makes an early Stop specific to a live turn. KEYS-LAYER-01 distinguishes a click outside a picker from returning to its opener, so focus does not jump away from the next task.

## The table

### KEYS-TABLE-01 The commands of M1 and their keys

- **Milestone:** M1 (the commands below), M3 (the Shortcuts page of Settings), M4 (the commands of the M4 surfaces).
- **What the person sees:** these commands have keys in M1, with the classic's defaults ("Mod" is Ctrl, and Cmd on macOS), each running only where its condition holds:

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `newChat` | Ctrl+N | no dialog is open | Opens a new draft | SIDEBAR-NEW-01 |
  | `commandPalette` | Ctrl+K | always | Opens the palette, or closes it | PALETTE-OPEN-01 |
  | `sidebarToggle` | Ctrl+B | no dialog is open | Hides or shows the sidebar | LAYOUT-RESIZE-01 |
  | `threadStop` | none | a thread shows, its turn runs, no dialog | Stops the turn | CONV-STOP-01 |
  | `threadSettle` | Ctrl+Shift+S | a thread shows, no dialog | Settles or un-settles it | SIDEBAR-MOVE-01 |
  | `threadPin` | none | a thread shows, no dialog | Pins or unpins it | SIDEBAR-MOVE-01 |
  | `threadPrevious` | Mod+Shift+[ | a thread shows, the keyboard is not in a text field, no dialog | Opens the thread before it in the list | SIDEBAR-KEYS-01 |
  | `threadNext` | Mod+Shift+] | the same | Opens the thread after it in the list | SIDEBAR-KEYS-01 |
  | `rightPanelToggle` | Mod+Alt+B | no dialog | Shows or hides the right panel | LAYOUT-PANEL-01 |
  | `rightPanelClose` | Mod+W | the desktop app, the panel open, no dialog | Closes the right panel | LAYOUT-PANEL-01 |
  | `rightPanelMaximize` | none | the panel open, no dialog | Maximizes or restores the panel | LAYOUT-PANEL-01 |
  | `projectSearch` | Mod+Shift+F | no dialog | Puts the keyboard in the sidebar's search | SIDEBAR-SEARCH-01 |
  | `settings` | Ctrl+, | no dialog | Opens Settings (LAYOUT-MODAL-01's dialog in M1 and M2) | LAYOUT-MODAL-01, SETTINGS-WINDOW-01 |
  | `steerQueued` | Ctrl+Shift+Enter | a thread shows whose turn runs or whose queue waits, no dialog | Sends the oldest queued follow-up now | COMPOSER-QUEUE-01 |
  | `undoThreadAction` | Mod+Z | an Undo is offered, the keyboard is not in a text field, no dialog | Undoes the last thread action | SIDEBAR-UNDO-01 |
  | `modelPicker` | Mod+Shift+M | no dialog | Opens or closes the model picker | COMPOSER-MODEL-01 |
  | `cycleAppearance` | Ctrl+Alt+Shift+A | no dialog | Switches between dark and light | PRIN-LOOK-01 |

  A command's key shows in its tooltip, its palette entry and its menu entry, as the person's rules have it (PRIN-KEYS-01). The table's other commands (the terminal's, the preview's, find, back and forward, stash, the number keys for threads and models, the copy keys, the theme and the pages of M4) run nothing in the new UI until their surfaces are built.
- **States:** none of its own.
- **Data:** the commands, their defaults and their conditions (`KEYBINDING_COMMANDS`, `ui/src/keybindings.js:1-47`); the person's rules, `keybindingRules`, and the older `keyboardShortcuts` (`src/trebell-state.mjs:48-49`), read together (`normalizeKeybindingRules`, `ui/src/keybindings.js:53-73`); the classic runs each command (`ui/src/App.jsx:3058-3156`), and while a thread opens it skips Stop, Settle and Pin (`openingPending`, `:3097-3101`) and steps previous and next from the thread being opened (`:3102-3103`).
- **Rules:**
  - The new UI reads the person's rules as the classic does, but every rule of a command and not the last alone, and from M3 Settings writes them, one command at a time (`POST /api/shortcuts`, S3-14). A command runs on every key its rules give, and where one key shows it is the first that works.
  - A command whose surface is not built in the new UI yet does nothing, and its key passes on as if it had no rule.
  - A thread command acts on the thread the header names: the one asked for last, also while it opens (SIDEBAR-OPEN-01). Settle and Pin act at once from its feed record. An early Stop during an explicit Native open uses the working record's `activeTurnId` once. A hover, a stale record during reconnect or a record without that id cannot authorise an interrupt: wait for a confirmed target, never guess or stop by thread alone (LEDGER-THREAD-25, restated). Previous and next step from the shown thread.
  - A held key runs its command once; only `threadPrevious` and `threadNext` go on while held.
  - The key names read as the platform has them: Ctrl, Shift, Alt, and ⌘ for Mod on macOS.
- **Checks:**
  - a. Given no rules of the person's, when the person presses Ctrl+Shift+S with a thread shown, then it is settled.
  - b. Given the person's rule binding `threadStop` to Ctrl+Alt+X, when a turn runs and they press Ctrl+Alt+X, then one `turn/interrupt` is sent.
  - c. Given thread B being opened from A, when the person presses Ctrl+Shift+S, then B is settled, not A.
  - d. Given Ctrl+N held for 1 s, then one new draft opens.
  - e. Given M1, when the person presses Ctrl+Shift+T (the terminal's key), then nothing happens.
  - f. Given B opening from A with B's working turn named, pressing Stop twice before B's resume answers sends one interrupt naming B and its turn. If B has moved to a later turn, that turn is not stopped.
- **Test hooks:** `data-tb-shortcut` on each control that shows a key, holding its command's id (PRIN-KEYS-01).
- **Sources:** `ui/src/keybindings.js:1-73`; `ui/src/App.jsx:3058-3156`; `src/trebell-state.mjs:48-49`; PRIN-KEYS-01; LEDGER-THREAD-25, LEDGER-THREAD-116, LEDGER-CONV-32.

### KEYS-TABLE-02 The commands of M4 and their keys

- **Milestone:** M4. The commands of the right panel, Git and the browser stand here. Those of the terminal, find, the palette, the thread, the message box and the pages join the same table with their chapters.
- **What the person sees:** each of these has its name in the table of commands in `strings.md` (`settings.shortcuts.cmd.<id>`), and from there it stands in the palette, in Shortcuts (SETTINGS-KEYS-01), in menus and in tooltips. "No dialog" means that `modalOpen` does not hold (KEYS-MATCH-01).

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `overview`, `log` (new) | none | no dialog | Overview; Log | PANEL-TABS-01 |
  | `files` | Ctrl+P | no dialog; also in a General chat, whose Files has the chat's own folder | Files, with the keyboard in the field that finds a file | FILES-FIND-01 |
  | `searchInFiles` (new) | Mod+Shift+H | no dialog | Files on Text, with the keyboard in the field | FILES-SEARCH-01 |
  | `diffToggle` | Mod+D | the keyboard not in the terminal, no dialog | Diff on what it was left on; closes the panel when Diff shows | PANEL-WAYS-01 |
  | `source` | Ctrl+Shift+G | a project, no dialog | Git, at its start | GIT-TAB-01 |
  | `goal` | Ctrl+Shift+L | a thread shows, no dialog | Work, at Goal | PANEL-WAYS-01 |
  | `openNext`, `openPrevious` (new) | Mod+PageDown, Mod+PageUp | the desktop app, the keyboard in the panel, no dialog | The next, the previous of what is open in the tab | PANEL-OPEN-01 |
  | `panelReopen` (new) | Mod+Shift+O | no dialog | Brings back what was closed last | PANEL-OPEN-01 |
  | `openInEditor` (new) | Mod+O | the desktop app, the keyboard not in the terminal, no dialog | The shown file at its line, else the project, in the picked editor | FILES-OPENIN-01 |
  | `remark` (new) | Mod+Alt+C | lines are marked in an open file or in the changes, no dialog | The box for a remark | DIFF-REMARK-01 |
  | `addToMessage` (new) | Mod+Shift+A | something is marked that can go along, no dialog | A chip of it in the message box: marked lines of a file or of a change go as `lines` | COMPOSER-CHIP-01, FILES-SEND-01 |
  | `copyReference` | Mod+Shift+C | a thread or something in the panel shows, the keyboard not in the terminal, no dialog | Copies by the table of FILES-MENU-01 | FILES-MENU-01 |
  | `copyPullRequestNumber` | Mod+Shift+K | a pull request shows, the keyboard not in the terminal, no dialog | Copies its number | GIT-PULL-01 |
  | `gitCommit`, `gitPull`, `gitPush`, `gitFetch`, `gitBranches`, `pullMake` (new) | none | the shown folder has a repository | Commit, Pull, Push, Ask for news, Switch the branch, Make a pull request. Pull, Push and Ask for news run at once, the others bring Git to that place. One that is off says GIT-SYNC-01's reason | GIT-TAB-01 |
  | `workspacePicker` (new) | none | a message box in a project, no dialog | Opens the picker of where the thread works | WORKTREE-MAKE-01 |
  | `previewToggle` | Mod+Shift+J | the keyboard not in the terminal, no dialog | Browser with the keyboard in the address line; closes the panel when Browser shows | BROWSER-TAB-01 |
  | `previewFocusUrl` | Mod+L | the keyboard in the Browser tab, no dialog | The address line, marked | BROWSER-ADDRESS-01 |
  | `previewRefresh` | Mod+R, and F5, which wins over `windowReload` there | the same | Loads the page again | BROWSER-ADDRESS-01 |
  | `previewZoomIn`, `previewZoomOut`, `previewResetZoom` | Mod+=, Mod+-, Mod+0 | the same | The page's zoom | BROWSER-ADDRESS-01 |
  | `pageNew` (new) | Mod+T | the desktop app, and the same | Shows Start | BROWSER-TAB-01 |
  | `pageClose` (new) | Mod+W, which wins over `rightPanelClose` there | the desktop app, a page shows, and the same | Closes the page | BROWSER-TAB-01 |
  | `pageBack`, `pageForward` (new) | Mod+[ and Mod+]; on Windows and Linux also Alt+ArrowLeft and Alt+ArrowRight; they win over `navigationBack` and `navigationForward` there | the same | The page's own steps | BROWSER-ADDRESS-01 |
  | `pageFresh` (new) | Mod+Shift+R | the same | Loads the page afresh | BROWSER-ADDRESS-01 |
  | `pagePoint` (new) | Mod+Alt+P | a page shows in the panel, no dialog | Point | BROWSER-POINT-01 |
  | `pagePicture` (new) | none | the same | Takes a picture of the page | BROWSER-PICTURES-01 |
  | `pageInspector` (new) | F12 | the desktop app, the keyboard in the Browser tab | The page's inspector | BROWSER-INSIDE-01 |
- **States:** none of its own.
- **Data:** the commands the classic has keep their ids and keys (`KEYBINDING_COMMANDS`, `ui/src/keybindings.js:1-47` as of `e903109f`); the new ones join that table with their defaults and conditions, and so `POST /api/shortcuts` takes them (S3-14).
- **Rules:**
  - `previewFocus` holds while the keyboard is in the Browser tab: its bar, its page, its strip or Start. In the classic it holds while the tab shows (`ui/src/App.jsx:3067`).
  - The keys of a page come from the main process (`pages.onKey`), which gets the list of keys that are commands (`pages.keys`) again whenever a rule or a condition changes (BROWSER-TAB-01).
  - In the row of what is open F2 renames the entry and Alt+ArrowLeft and Alt+ArrowRight move it, so `threadRename`, `pageBack` and `pageForward` do not run there (PANEL-OPEN-01). In Diff, Alt+ArrowDown and Alt+ArrowUp go from file to file, only while the keyboard is in it (DIFF-VIEW-01).
  - F3 and Shift+F3 go through the hits of a search in files while a file opened from it shows and no find bar is open (FILES-SEARCH-01).
  - A key that a browser keeps for itself is bound in the desktop app alone; in a browser window the command stays in the palette and at its button.
- **Checks:**
  - a. Given a General chat, when Ctrl+P is pressed, then Files shows the chat's own folder with the keyboard in its field.
  - b. Given the keyboard in a page of Browser, when Mod+W is pressed, then the page closes and the panel stays; given it in Files, then the panel closes.
  - c. Given lines marked in an open file, when Mod+Shift+A is pressed, then one chip of the kind `lines` stands in the message box; given nothing marked, then the key does nothing.
  - d. Given a folder without a repository, then the palette has Commit with the reason "This folder has no Git repository.", and running it changes nothing.
  - e. Given a person's rule that gives `remark` another key, then the "+" at a line, the menu and the palette all show that key.
- **Test hooks:** `data-tb-shortcut` (KEYS-TABLE-01); `data-tb="shortcuts.row"` with `data-tb-command`.
- **Sources:** `ui/src/keybindings.js:1-47`; `ui/src/App.jsx:3058-3156`; KEYS-TABLE-01; KEYS-MATCH-01; SETTINGS-KEYS-01.

### KEYS-MATCH-01 How a key press finds its command

- **Milestone:** M1.
- **What the person sees:** a key press runs the command whose key it is, exactly: its modifiers must be the key's, no more and no fewer, and Mod is Ctrl or Cmd (the Windows key on Windows), one of the two and never both, on every platform; it reads as Ctrl, and as ⌘ on macOS (KEYS-TABLE-01). Among the rules on one key, the last one whose condition holds runs. A rule whose key or condition cannot be read runs nothing. Plain keys with no Ctrl, Cmd or Alt never run a command while the keyboard is in a text field, and no key runs a command while an input method composes.
- **States:** none of its own.
- **Data:** the matching (`shortcutMatches`, `ui/src/keybindings.js:160-186`), the conditions and the window's state they read (`evaluateWhen`, `:93-112`; `KEYBINDING_CONTEXTS`, `:114`), which rule runs (`resolveKeybinding`, `:284-291`, which reads the rules from the last), a rule that cannot be read (`ruleRuns`, `:281`).
- **Rules:**
  - The conditions the new UI sets are the classic's names: `threadOpen`, `running`, `queueHeld`, `modalOpen`, `textInputFocus`, `chatFocus`, `rightPanelOpen`, `sidebarOpen`, `undoAvailable`, `modelPickerOpen`, `projectOpen` and `desktop`; in M1 `terminalFocus`, `terminalOpen`, `previewFocus`, `threadSearch`, `pullRequestOpen` and `codexRuntime` are false.
  - `modalOpen` holds while a dialog, the palette or a card's own question takes the keyboard (KEYS-LAYER-01).
  - A key that runs a command does nothing else: the browser's own use of it is stopped.
  - While Settings is open, Ctrl+F (Mod+F) puts the keyboard in its search with the words selected, and the browser's own find does not open (SETTINGS-SEARCH-01, M3).
  - While a shortcut is recorded no command runs and every key goes to the recording (SETTINGS-KEYS-01, M3).
- **Checks:**
  - a. Given the default rules, when the person presses Ctrl+Alt+B, or Cmd+Alt+B, then `rightPanelToggle` runs (its key is Mod+Alt+B); when they press Ctrl+Shift+Alt+B, a modifier more, or Ctrl+Cmd+Alt+B, Ctrl and Cmd both, then nothing runs.
  - b. Given the keyboard in the composer, when the person presses "[", then the letter is typed and no command runs.
  - c. Given two rules on Ctrl+Shift+S whose conditions both hold, then the later one runs.
- **Test hooks:** unit tests of the matching, run against the classic's cases (`tests/keybindings.test.mjs`).
- **Sources:** `ui/src/keybindings.js:93-186`, `:281-291`; PRIN-KEYS-01.

## Layers and Escape

### KEYS-LAYER-01 Layers, and what Escape closes

- **Milestone:** M1.
- **What the person sees:** what opens over the window is a layer: a menu, a picker, the @ and / menus, the palette, a dialog (Delete, Snooze, the Settings dialog, from M3 Settings and Usage), the header's rename field while it is open, and the editing of a queued follow-up. Escape closes the top layer and nothing under it, and the keyboard goes back to where it was before that layer opened. While a dialog, the palette or the rename field has the keyboard, the window's commands wait, except the palette's own key; a turn behind goes on. With no layer open, Escape does nothing of the window's own.
- **States:** no layer / one or more layers open, the top one taking the keyboard.
- **Data:** `modalOpen` and `textInputFocus` in the conditions (`ui/src/keybindings.js:114`); the classic closes a menu on Escape and gives the keyboard back to its button (`ui/src/components/ThreadSidebar.jsx:74-90`), keeps a question's Escape to itself (`ui/src/components/QuestionModal.jsx:8-11`), and keeps the palette's key from opening it over a question (`ui/src/App.jsx:3091-3093`).
- **Rules:**
  - One Escape closes one layer: a held Escape, or a second one already on its way, never closes the layer under it.
  - Escape that a layer uses does nothing else: no command bound to Escape runs, and an Escape that answers a request does nothing more (REQUEST-ANSWER-01).
  - A layer that closes gives the keyboard back to the control that opened it, or to where the keyboard was when it opened by a key (LAYOUT-FOCUS-01).
  - A press outside a picker instead leaves the keyboard where the press put it. Opening a new menu or navigating to a panel dismisses the superseded menu. Cancelling the palette without choosing an action restores the underlying control.
  - A rename names the thread it started on: while the rename field has the keyboard, no command changes which thread shows.
  - Settings and Usage hold what Escape takes away first (LAYOUT-MODAL-01), and while one is open the palette's key waits too (M3).
- **Checks:**
  - a. Given the model picker open over the composer, when the person presses Escape, then the picker closes, the composer keeps its draft, and the keyboard is on the picker.
  - b. Given the Delete dialog open over a row's menu, when the person presses Escape twice quickly, then the dialog closes first, and the second Escape closes nothing it was not aimed at.
  - c. Given the rename field open in the header, when the person presses Ctrl+N, then no new draft opens; once the rename ends, Ctrl+N works.
  - d. Given the palette open, when the person presses Ctrl+K, then it closes.
- **Test hooks:** `data-tb-layer` on each open layer, with its kind (`menu|picker|palette|dialog|rename|edit`).
- **Sources:** `ui/src/components/ThreadSidebar.jsx:74-90`; `ui/src/components/QuestionModal.jsx:8-11`; `ui/src/App.jsx:3091-3093`; PRIN-KEYS-01; LEDGER-THREAD-37, LEDGER-REQ-6.

## Focus

### KEYS-TYPE-01 Typing outside a field goes to the composer

- **Milestone:** M1.
- **What the person sees:** with the keyboard on the page or on a control that takes no text (a button, a row, a step), and no layer open, typing a letter, a digit or a sign puts the keyboard in the shown thread's composer, at the draft's end, with that character typed. Keys the control uses itself (Enter and Space on a button or a row, the arrow keys in a list, Tab) keep their use; a key with Ctrl, Cmd or Alt is a command's (KEYS-MATCH-01). Where no composer shows (another harness's thread in M1), typing does nothing.
- **States:** none of its own.
- **Data:** the composer of the thread shown (COMPOSER-PARTS-01); the classic has no such rule: it is the new UI's (PRIN-KEYS-01).
- **Rules:**
  - The first character typed is never lost: it lands in the draft.
  - An input method's composition that starts outside a field starts in the composer.
- **Checks:**
  - a. Given the keyboard on a step of the conversation and a draft "Fix", when the person types "e", then the composer has the keyboard and reads "Fixe".
  - b. Given the keyboard on a sidebar row, when the person presses Enter, then the row's thread opens; when they type "a", the composer has the keyboard with "a" typed.
  - c. Given a dialog open, when the person types "a", then the composer's draft is unchanged.
- **Test hooks:** `data-tb="composer.input"`.
- **Sources:** PRIN-KEYS-01; COMPOSER-KEYS-01.

### KEYS-RETURN-01 Where the keyboard goes after an action

- **Milestone:** M1 (the actions of M1), M5 (every action of every surface).
- **What the person sees:** the keyboard goes where the person's next step is:
  - a thread opened (from the sidebar, the palette or the keys) or a new draft: its composer (LAYOUT-FOCUS-01);
  - a send gone: back in the composer, unless the person put it elsewhere meanwhile (COMPOSER-SENT-01);
  - a layer closed: where it was before the layer opened (KEYS-LAYER-01);
  - a row taken out of the list (archived, deleted): the row after it, else the one before (SIDEBAR-KEYS-01);
  - a chip or a queued follow-up removed: the next one, else the previous, else the text box (COMPOSER-ATTACH-01, COMPOSER-QUEUE-01);
  - a card answered: the composer, when the keyboard was in the card.
- **States:** none of its own.
- **Data:** the classic places the keyboard after a palette command or a new task (`focusShownView`, `ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4) and hands it on from a row taken away (`ui/src/components/ThreadSidebar.jsx:67-73`).
- **Rules:**
  - The keyboard never falls to the page because its control went away.
  - The focus ring shows when the keyboard moved the focus (LAYOUT-FOCUS-01).
- **Checks:**
  - a. Given the keyboard on Allow once of a card, when the person presses Enter, then the card is answered and the composer has the keyboard.
  - b. Given the keyboard on a chip's remove button, when the chip goes, then the keyboard is on the next chip's remove button.
  - c. Given the keyboard on a row the person deletes from its menu, then the keyboard is on the row that followed it.
- **Test hooks:** the e2e suite reads `document.activeElement` after each action.
- **Sources:** `ui/src/App.jsx:228-271`; `ui/src/components/ThreadSidebar.jsx:67-73`; LAYOUT-FOCUS-01; LEDGER-COMP-4, LEDGER-COMP-18.

## Later

- **M3:** Shortcuts in Settings, which edits the rules, with its search and the key a person's keyboard layout gives: LEDGER-KEY-6, LEDGER-KEY-8 and LEDGER-KEY-9 are carried by SETTINGS-KEYS-01.
- **M4:** the other commands of the M4 surfaces and their keys, which join KEYS-TABLE-02 (the terminal, find, back and forward, stash, the number keys for threads and models, the pages, the theme); the mouse's back and forward buttons, which are the page's while the pointer is over a page of Browser (KEYS-BACK-01); the project actions' own keys (LEDGER-KEY-1 to LEDGER-KEY-5, LEDGER-KEY-7, LEDGER-KEY-10, LEDGER-KEY-11).
- **M5:** where the keyboard goes after every action of every surface.

## The ledger's M1 rows this chapter carries

The keyboard area (KEY) has no row of M1: its rows are M4's. These M1 rows of other areas name keys or the keyboard's place:

| Ledger row | Carried by |
|---|---|
| LEDGER-THREAD-25 | KEYS-TABLE-01, restated: while a thread opens, Stop, Settle and Pin act on the thread being opened, which the header names, where the classic ignored them until the open ended; previous and next step from it, as before |
| LEDGER-THREAD-37 | KEYS-LAYER-01 |
| LEDGER-REQ-6 | KEYS-LAYER-01, REQUEST-ANSWER-01 |
| LEDGER-CONV-32 | CONV-STOP-01, KEYS-TABLE-01 (`threadStop`) |
| LEDGER-COMP-18 | KEYS-RETURN-01, COMPOSER-SENT-01 |
