# 13 Keyboard and focus

The keys of the new UI: the table of commands and their keys, how a key press finds its command, the layers that take Escape, typing that goes to the composer, where the keyboard goes after an action, Back and Forward, and switching threads with a held key. The focus areas and F6 are 01-layout's (LAYOUT-FOCUS-01); the composer's own keys are COMPOSER-KEYS-01's, the sidebar list's SIDEBAR-KEYS-01's. A terminal's own keys are TERMINAL-KEYS-01's. The words are in `strings.md` under `keys.*`, the commands' names under `settings.shortcuts.cmd.*`.

In M1 the table holds the commands of the M1 surfaces, with the classic's default keys and the person's own rules, read the same way the classic reads them; editing the rules is Settings' (M3). Every key works the same in both UIs (PRIN-KEYS-01); what step 4 adds to them is the new UI's alone (KEYS-TABLE-02).

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`, those of its M4 parts and of the items first written for M4 as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): KEYS-TABLE-02 holds all of step 4's commands, in groups, with their conditions and the keys of each system. New: KEYS-BACK-01 (Back and Forward) and KEYS-SWITCH-01 (switching threads with a held key, the digits). KEYS-TABLE-01: what it leaves to step 4 stands there. KEYS-MATCH-01: signs on every keyboard, AltGr, a terminal, the names of conditions of step 4, a key that is off says why. KEYS-LAYER-01: the layers of step 4 and the order in which Escape takes things away, with the turn it stops last. KEYS-TYPE-01: on a page typing goes to its field. KEYS-RETURN-01: the panel, the terminal, the pages. What waited for M4 is written, so "Later" keeps M5 alone. Reason: 07-terminal, 08-palette-and-find and the other chapters of step 4.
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

  A command's key shows in its tooltip, its palette entry and its menu entry, as the person's rules have it (PRIN-KEYS-01). The table's other commands (the terminal's, the preview's, find, back and forward, stash, the number keys for threads and models, the copy keys, the theme and the pages of M4) run nothing in the new UI until their surfaces are built. KEYS-TABLE-02 holds them, and what step 4 adds to those above.
- **States:** none of its own.
- **Data:** the commands, their defaults and their conditions (`KEYBINDING_COMMANDS`, `ui/src/keybindings.js:1-47`); the person's rules, `keybindingRules`, and the older `keyboardShortcuts` (`src/trebell-state.mjs:48-49`), read together (`normalizeKeybindingRules`, `ui/src/keybindings.js:53-73`); the classic runs each command (`ui/src/App.jsx:3058-3156`), and while a thread opens it skips Stop, Settle and Pin (`openingPending`, `:3097-3101`) and steps previous and next from the thread being opened (`:3102-3103`).
- **Rules:**
  - The new UI reads the person's rules as the classic does, but every rule of a command and not the last alone, and from M3 Settings writes them, one command at a time (`POST /api/shortcuts`, S3-14). A command runs on every key its rules give, and where one key shows it is the first that works.
  - A command whose surface is not built in the new UI yet does nothing, and its key passes on as if it had no rule.
  - A thread command acts on the thread the header names: the one asked for last, also while it opens (SIDEBAR-OPEN-01). Settle and Pin act at once from its feed record. An early Stop during an explicit Native open uses the working record's `activeTurnId` once. A hover, a stale record during reconnect or a record without that id cannot authorise an interrupt: wait for a confirmed target, never guess or stop by thread alone (LEDGER-THREAD-25, restated). Previous and next step from the shown thread.
  - A held key runs its command once; only `threadPrevious` and `threadNext` go on while held, from M4 also those KEYS-TABLE-02 names.
  - The key names read as the platform has them: Ctrl, Shift, Alt, and ⌘ for Mod on macOS.
- **Checks:**
  - a. Given no rules of the person's, when the person presses Ctrl+Shift+S with a thread shown, then it is settled.
  - b. Given the person's rule binding `threadStop` to Ctrl+Alt+X, when a turn runs and they press Ctrl+Alt+X, then one `turn/interrupt` is sent.
  - c. Given thread B being opened from A, when the person presses Ctrl+Shift+S, then B is settled, not A.
  - d. Given Ctrl+N held for 1 s, then one new draft opens.
  - e. Given M1, when the person presses Ctrl+Shift+T (the terminal's key), then nothing happens (until M4, TERMINAL-DRAWER-01).
  - f. Given B opening from A with B's working turn named, pressing Stop twice before B's resume answers sends one interrupt naming B and its turn. If B has moved to a later turn, that turn is not stopped.
- **Test hooks:** `data-tb-shortcut` on each control that shows a key, holding its command's id (PRIN-KEYS-01).
- **Sources:** `ui/src/keybindings.js:1-73`; `ui/src/App.jsx:3058-3156`; `src/trebell-state.mjs:48-49`; PRIN-KEYS-01; LEDGER-THREAD-25, LEDGER-THREAD-116, LEDGER-CONV-32.

### KEYS-TABLE-02 The commands of M4 and their keys

- **Milestone:** M4.
- **What the person sees:** each of these has its name in the table of commands in `strings.md` (`settings.shortcuts.cmd.<id>`), and from there it stands in the palette (but for the few PALETTE-LIST-01 leaves out), in Shortcuts (SETTINGS-KEYS-01), in menus and in tooltips. "No dialog" means that `modalOpen` does not hold (KEYS-MATCH-01). "(new)" is a command the classic does not have; the others keep its ids and its keys. A key without a word on the system is the same on all.

  **Threads**

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `threadNext`, `threadPrevious` | as KEYS-TABLE-01 has them; in the desktop app also Ctrl+Tab and Ctrl+Shift+Tab, which work while the person writes too | a thread shows, no dialog | The next, the previous thread of the list | KEYS-SWITCH-01 |
  | `threadJump1` to `threadJump9` | Mod+1 to Mod+9 | the desktop app, the model picker closed, the keyboard in the message box or in no field, no dialog | The first to the ninth thread of the list | KEYS-SWITCH-01 |
  | `threadRecent` (new) | none | no dialog | The threads you were in last, while it is held | KEYS-SWITCH-01 |
  | `threadRename` (new) | F2 | a thread shows, the keyboard not in a terminal, no dialog | Its title as a field; with the keyboard on a row of the list, that row's | SIDEBAR-MENU-01 |
  | `threadUnread` (new) | Mod+Shift+U | a thread shows, the keyboard not in a terminal, no dialog | Marks it as unread, or as read | SIDEBAR-MENU-01 |
  | `threadSnooze`, `threadFork`, `threadArchive`, `threadDelete` (new) | none | a thread shows, no dialog; for a fork one with a finished reply | As its menu does: Snooze shows its times, Delete asks | SIDEBAR-MENU-01, CONV-FORK-01 |
  | `threadLink` (new) | none | a thread shows, no dialog | Copies the address that opens it, `trebell://thread/<thread id>` | SIDEBAR-MENU-01 |
  | `goal` | Ctrl+Shift+L | a thread shows, no dialog | Work, at Goal: the keyboard in the goal's field while there is none, else on its first button | AGENTS-TAB-01 |
  | `review` (new) | none | a thread of a project shows, no dialog | Review the changes. Off, it says GOAL-REVIEW-01's reason | GOAL-REVIEW-01 |
  | `sideQuestion` (new) | none | a thread with a finished reply shows, no dialog | An empty side question with the keyboard in it | CONV-SIDE-01 |
  | `copyConversation`, `saveConversation` (new) | none | a thread shows, no dialog | Copies all of it; opens the form of the file | CONV-EXPORT-01 |
  | `restartAgent` (new) | none | a thread shows, no dialog | Starts the agent anew, the conversation stays | RECOVERY-HARNESS-01 |

  **Messages**

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `messagePrevious`, `messageNext` (new) | none | a thread shows, no dialog | The person's message before, after, 16 px under the lane's top, also on pages that are not loaded | CONV-MAP-01 |
  | `convStart`, `convEnd`, `convPageUp`, `convPageDown` (new) | Alt+Home, Alt+End, Alt+PageUp, Alt+PageDown | a thread shows, the keyboard not in a terminal, no dialog | The conversation goes to its first message, to its end, up or down by nine tenths of a view, and the keyboard stays where it is, in the message box too | CONV-SCROLL-01 |
  | `modelJump1` to `modelJump9` | Mod+1 to Mod+9 | the desktop app, the model picker open | The first to the ninth model of the list as it stands | COMPOSER-MODEL-01 |
  | `thinkingPicker` (new) | Mod+Shift+I | a message box shows whose model has levels, the keyboard not in a terminal, no dialog | Opens or closes Thinking | COMPOSER-EFFORT-01 |
  | `thinkingUp`, `thinkingDown` (new) | Mod+Shift+. and Mod+Shift+, | the same | One level more, one less, at once and without the list; the button shows it, and it is read out | COMPOSER-EFFORT-01 |
  | `accessPicker` (new) | Mod+Shift+Y | a message box shows, the keyboard not in a terminal, no dialog | Opens or closes the access level | COMPOSER-ACCESS-01 |
  | `workspacePicker` (new) | Mod+Shift+B | a message box in a project, the keyboard not in a terminal, no dialog | Opens the picker of where the thread works | WORKTREE-MAKE-01 |
  | `stash` | Ctrl+S | the keyboard in the message box or in no field, no dialog | Puts the draft aside; in an empty box brings the last one back | COMPOSER-ASIDE-01 |
  | `dictate` (new) | Mod+Shift+Space, pressed or held | a field for words is there, no dialog but its own | Starts and stops listening, into the field that has the keyboard, else the message box | COMPOSER-DICTATE-01 |
  | `sendNext`, `sendNew` (new) | none | a message that can be sent, no dialog | Sends and opens the next thread; sends and begins a new one | COMPOSER-KEYS-01 |
  | `queueLast` (new) | Alt+ArrowUp | the keyboard in the message box, something is queued | Opens the message queued last; again, the one before | COMPOSER-QUEUE-01 |
  | `composerFocus` | Ctrl+` | the keyboard in a terminal, no dialog | Back to the message box | TERMINAL-DRAWER-01 |
  | `addToMessage` (new) | Mod+Shift+A | something is marked that can go along, or the keyboard is in a terminal; no dialog | A chip of it in the message box: marked lines of a file or of a change go as `lines`, words of a reply or a plan as `quote`, lines of a step or a terminal as `output` | COMPOSER-CHIP-01, FILES-SEND-01, CONV-QUOTE-01, CONV-OUTPUT-01, TERMINAL-SEND-01 |

  **Find**

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `threadFind` | Mod+F; in a terminal on Windows and Linux Ctrl+Shift+F | no dialog but Settings, whose search it is | The find bar of what has the keyboard, or the field of the list that has it | FIND-BAR-01 |
  | `findNext`, `findPrevious` (new) | F3 and Shift+F3; on macOS also Cmd+G and Cmd+Shift+G | the keyboard not in a program that runs in a terminal, no dialog | The next, the previous place; without a bar and with a file opened from a search in files, its next hit | FIND-BAR-01, FILES-SEARCH-01 |

  **The right panel, Git and Browser**

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `overview`, `log` (new) | none | no dialog | Overview; Log | PANEL-TABS-01 |
  | `files` | Ctrl+P | no dialog; also in a General chat, whose Files has the chat's own folder | Files, with the keyboard in the field that finds a file | FILES-FIND-01 |
  | `searchInFiles` (new) | Mod+Shift+H | no dialog | Files on Text, with the keyboard in the field | FILES-SEARCH-01 |
  | `diffToggle` | Mod+D | the keyboard not in the terminal, no dialog | Diff on what it was left on; closes the panel when Diff shows | PANEL-WAYS-01 |
  | `source` | Ctrl+Shift+G | no dialog; off in a General chat, with why | Git, at its start | GIT-TAB-01 |
  | `openNext`, `openPrevious` (new) | Mod+PageDown, Mod+PageUp | the desktop app, the keyboard in the panel or in the terminals' drawer, no dialog | The next, the previous of what is open in the tab, or the next terminal | PANEL-OPEN-01, TERMINAL-KEYS-01 |
  | `panelReopen` (new) | Mod+Shift+O | no dialog | Brings back what was closed last; with the keyboard in the drawer, a terminal | PANEL-OPEN-01, TERMINAL-KEEP-01 |
  | `openInEditor` (new) | Mod+O | the desktop app, the keyboard not in the terminal, no dialog | The shown file at its line, else the project, in the picked editor | FILES-OPENIN-01 |
  | `remark` (new) | Mod+Alt+C | lines are marked in an open file or in the changes, no dialog | The box for a remark | DIFF-REMARK-01 |
  | `copyReference` | Mod+Shift+C | a thread or something in the panel shows, the keyboard not in the terminal, no dialog | Copies by the table of FILES-MENU-01 | FILES-MENU-01 |
  | `copyPullRequestNumber` | Mod+Shift+K | a pull request shows, the keyboard not in the terminal, no dialog | Copies its number | GIT-PULL-01 |
  | `gitCommit`, `gitPull`, `gitPush`, `gitFetch`, `gitBranches`, `pullMake` (new) | none | the shown folder has a repository | Commit, Pull, Push, Ask for news, Switch the branch, Make a pull request. Pull, Push and Ask for news run at once, the others bring Git to that place. One that is off says GIT-SYNC-01's reason | GIT-TAB-01 |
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

  **The terminal.** The second keys are those of TERMINAL-KEYS-01, for Windows and Linux while a terminal has the keyboard.

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `terminal` | Ctrl+Shift+T | no dialog; off in a General chat and on a page, with why | Opens the drawer with the keyboard in it, or closes it | TERMINAL-DRAWER-01 |
  | `terminalFocus` | Ctrl+` | the same, the keyboard not in a terminal | Goes to the terminal in use, opening the drawer | TERMINAL-DRAWER-01 |
  | `terminalNew` | Mod+N; Ctrl+Shift+N | the keyboard in a terminal or in the drawer, no dialog | New terminal | TERMINAL-DRAWER-01 |
  | `terminalSplit`, `terminalSplitVertical` | Mod+D and Mod+Shift+D; Alt+Shift+D and Ctrl+Shift+D | the same | Split side by side; one above the other | TERMINAL-DRAWER-01 |
  | `terminalClose` | Mod+W; Ctrl+Shift+W | the desktop app, and the same | Closes the one in use | TERMINAL-CLOSE-01 |
  | `terminalPageUp`, `terminalPageDown` (new) | Shift+PageUp, Shift+PageDown | the keyboard in a terminal | A view up, a view down | TERMINAL-KEYS-01 |
  | `terminalStart`, `terminalEnd` (new) | Mod+Shift+Home, Mod+Shift+End | the same | The first line that is kept; the end | TERMINAL-KEYS-01 |
  | `terminalSelectAll` (new) | Cmd+A on macOS, none elsewhere, where Ctrl+Shift+A adds to the message | the same | Marks all of the output | TERMINAL-KEYS-01 |

  **Window, pages and look**

  | Command | Default key | Runs when | What it does | Item |
  |---|---|---|---|---|
  | `navigationBack`, `navigationForward` | Mod+[ and Mod+]; on Windows and Linux also Alt+ArrowLeft and Alt+ArrowRight | the keyboard in the message box or in no field, not in a terminal, no dialog | A step back, a step forward through what was shown | KEYS-BACK-01 |
  | `projects`, `environments` | Ctrl+Shift+P, Ctrl+Shift+E | no dialog | The page Projects; the page Environments | PROJECT-PAGE-01, PROJECT-ENV-01 |
  | `pulls`, `timetable`, `allThreads`, `running` (new) | none | no dialog | The pages Pull requests, Timetable, All threads, Running | GIT-PULLS-01, SCHEDULE-PAGE-01, SIDEBAR-ALL-01, AGENTS-RUNNING-01 |
  | `usage` (new) | none | no dialog but Usage itself | Opens Usage, or closes it | USAGE-WINDOW-01 |
  | `usageUnit` (new) | none | Usage is open | Between cost and tokens | USAGE-USED-01 |
  | `newGeneral`, `openFolder` (new) | none | no dialog | A new General chat; a folder to work in | SIDEBAR-NEW-01, PROJECT-ADD-01 |
  | `coverPrivate` (new) | none | always | Covers private details, or shows them | SETTINGS-PRIVATE-01 |
  | `fullScreen` (new) | F11; Ctrl+Cmd+F on macOS | the desktop app | Fills the whole screen, or goes back | DESKTOP-WINDOW-01 |
  | `windowReload` (new) | F5 | the desktop app, the keyboard neither in a terminal nor in the Browser tab | Loads the window again | RECOVERY-WINDOW-01 |
  | `cycleTheme` | Ctrl+Alt+A | no dialog | The next theme of the mode that shows, in the order of Appearance | SETTINGS-LOOK-01 |

  A project's action is a command too, `script.<id>.run`, in its own project alone: it runs the action, or shows its terminal while it runs (TERMINAL-ACTIONS-01). It comes without a key.
- **States:** none of its own.
- **Data:** the commands the classic has keep their ids and keys (`KEYBINDING_COMMANDS`, `ui/src/keybindings.js:1-47` as of `e903109f`); how the classic runs each (`ui/src/App.jsx:3058-3156`), which of them go on while held (`REPEATING_SHORTCUTS`, `:1263`), and how it goes to the next theme (`cycleTheme`, `:5189`). S4-90 puts the new ones, and what differs here for the others, into a module of their own beside that table. The new UI and the server read both, so `POST /api/shortcuts` (S3-14) takes all of them; the classic's bundle, whose first load is at its limit, does not hold it, and its Shortcuts go on with their 61:

  ```
  {"id":"threadFind","keys":[{"key":"Mod+F","on":null,"when":"!modalOpen"},{"key":"Ctrl+Shift+F","on":"other","when":"terminalFocus && !modalOpen"}]}
  {"id":"threadRename","group":"threads","keys":[{"key":"F2","on":null,"when":"threadOpen && !terminalFocus && !modalOpen"}],"alone":true}
  ```

  `keys` is what holds in the new UI: up to four, each with its condition and `on`, `mac`, `other` or null for every system. A command of the classic's that is not in the module keeps its `defaultKey` and `defaultWhen`. `alone` marks one the classic does not have. The order of the two tables, the classic's first, is the order KEYS-MATCH-01 goes by, but for a command that stands in both, which keeps its place in the classic's. A rule of the person's takes the place of all keys a command comes with, in both UIs.
- **Rules:**
  - `previewFocus` holds while the keyboard is in the Browser tab: its bar, its page, its strip or Start. In the classic it holds while the tab shows (`ui/src/App.jsx:3067`).
  - The keys of a page come from the main process (`pages.onKey`), which gets the list of keys that are commands (`pages.keys`) again whenever a rule or a condition changes (BROWSER-TAB-01).
  - In a terminal the program's keys come first, by the table of TERMINAL-KEYS-01. Of the commands of KEYS-TABLE-01, `threadStop`, `threadSettle`, `threadPin`, `rightPanelToggle`, `rightPanelClose`, `rightPanelMaximize`, `projectSearch` and `modelPicker` do not run while the keyboard is in a terminal or on the drawer, as in the classic, nor do `threadPrevious` and `threadNext` by the keys they have there (LEDGER-KEY-4); Ctrl+Tab does.
  - In the row of what is open F2 renames the entry and Alt+ArrowLeft and Alt+ArrowRight move it, so `threadRename`, `pageBack`, `pageForward`, `navigationBack` and `navigationForward` do not run there (PANEL-OPEN-01). In Diff, Alt+ArrowDown and Alt+ArrowUp go from file to file, only while the keyboard is in it (DIFF-VIEW-01).
  - F3 and Shift+F3 go through the hits of a search in files while a file opened from it shows and no find bar is open (FILES-SEARCH-01).
  - A key that a browser keeps for itself is bound in the desktop app alone; in a browser window the command stays in the palette and at its button.
  - A command that is off for a reason of PANEL-TABS-01 or its own says that reason for 4 seconds at the window's foot when its key is pressed: "This folder has no Git repository." On a page of the main column a thread's command says "Open a thread first." (LAYOUT-PAGES-01). One whose condition does not hold does nothing, and its key passes on.
  - `threadNext`, `threadPrevious`, `navigationBack`, `navigationForward`, `openNext`, `openPrevious`, `findNext`, `findPrevious`, `messagePrevious`, `messageNext`, `convPageUp`, `convPageDown`, `terminalPageUp`, `terminalPageDown`, `thinkingUp`, `thinkingDown` and the page's zoom go on while their key is held. Every other command runs once for a press.
  - `thinkingUp` at the last level and `thinkingDown` at the first change nothing. A model that offers Default first counts it as the lowest.
  - Beside every entry of a menu, in every tooltip of a button and in the palette stands the key that does the same now (LEDGER-KEY-2).
  - The keys that are no commands stand with their surface: the message box's (COMPOSER-KEYS-01, Escape that stops the turn among them), a list's (PANEL-LIST-01), a terminal's copying and pasting (TERMINAL-KEYS-01), the viewer's (CONV-VIEWER-01), the editor's (FILES-EDIT-01), F6 (LAYOUT-FOCUS-01). In the desktop app Mod+=, Mod+- and Mod+0 that no page of Browser takes are the window's zoom (DESKTOP-ZOOM-01), as today, and stand in no list of commands.
  - The keys as they come have no two commands that could both run on one key where the later one is not meant to win (LEDGER-KEY-1, LEDGER-KEY-9).
- **Checks:**
  - a. Given a General chat, when Ctrl+P is pressed, then Files shows the chat's own folder with the keyboard in its field.
  - b. Given the keyboard in a page of Browser, when Mod+W is pressed, then the page closes and the panel stays; given it in Files, then the panel closes.
  - c. Given lines marked in an open file, when Mod+Shift+A is pressed, then one chip of the kind `lines` stands in the message box; given nothing marked, then the key does nothing.
  - d. Given a folder without a repository, then the palette has Commit with the reason "This folder has no Git repository.", and running it changes nothing; given a key of the person's for it, then the press says that reason at the window's foot.
  - e. Given a person's rule that gives `remark` another key, then the "+" at a line, the menu and the palette all show that key.
  - f. Given the message box with "Fix" typed in it, then Alt+PageUp, Alt+Home and Alt+End move the conversation, and the text and the caret stay.
  - g. Given a key of the person's for `messagePrevious` and a thread of 61 messages of which 20 are loaded, then 60 presses reach the first one.
  - h. Given a model with Low, Medium and High on Medium, when Mod+Shift+. is pressed twice, then Thinking reads High, no list opened, and the next message goes with it.
  - i. Given the shipped table on each of the three systems, then the check for commands that never run finds none (`shadowedKeybindings`).
  - j. Given the classic's Shortcuts after S4-90, then it lists 61 commands with their keys, its tests pass unchanged and its first load has not grown (LEDGER-KEY-3 to LEDGER-KEY-7).
  - k. Given an action "Dev server" with the key Ctrl+Alt+D and another project without it, then the key runs it in the first and does nothing in the second (LEDGER-KEY-7).
  - l. Given Ctrl+Alt+A pressed in dark mode with Midnight picked, then Black shows and is the pick for dark, and light keeps its own (LEDGER-KEY-11).
- **Test hooks:** `data-tb-shortcut` (KEYS-TABLE-01); `data-tb="shortcuts.row"` with `data-tb-command`; `data-tb="toast.off"` with `data-tb-command` and `data-tb-why`.
- **Sources:** `ui/src/keybindings.js:1-47`, `:245-291`; `ui/src/App.jsx:1263`, `:3058-3156`, `:5189-5190`; `ui-next/src/keys/commands.ts:4-7`; KEYS-TABLE-01; KEYS-MATCH-01; SETTINGS-KEYS-01; LEDGER-KEY-1, LEDGER-KEY-2, LEDGER-KEY-4 to LEDGER-KEY-7, LEDGER-KEY-10, LEDGER-KEY-11.

### KEYS-MATCH-01 How a key press finds its command

- **Milestone:** M1, M4 (signs on every keyboard, a terminal, the further conditions).
- **What the person sees:** a key press runs the command whose key it is, exactly: its modifiers must be the key's, no more and no fewer, and Mod is Ctrl or Cmd (the Windows key on Windows), one of the two and never both, on every platform; it reads as Ctrl, and as ⌘ on macOS (KEYS-TABLE-01). Among the rules on one key, the last one whose condition holds runs. A rule whose key or condition cannot be read runs nothing. Plain keys with no Ctrl, Cmd or Alt never run a command while the keyboard is in a text field, and no key runs a command while an input method composes.

  From M4 a key with a sign works on every keyboard, also where that sign sits elsewhere, needs Shift or AltGr, or is not there. A press is a rule's key by the first of these that holds, its modifiers being the rule's:

  1. it types the rule's letter or sign, or, with Shift held, the sign that the same key types with Shift ("Ctrl+Shift+[" is pressed on the key that has [ and {);
  2. for a letter, on a keyboard that types no Latin letter there: the key in the place that letter has on a US keyboard;
  3. for a sign, on a keyboard where no key types it by itself: the key in the place it has on a US keyboard. So Ctrl+[ is Ctrl+Ü on a German keyboard and the key right of P on a Russian one.

  Every rule is held against the first before any against the next, so a sign that a key does type always wins over a place. Where a key shows it is named by what is printed on this keyboard: "Ctrl+Ü".
- **States:** none of its own.
- **Data:** the matching (`shortcutMatches`, `ui/src/keybindings.js:160-186`), the conditions and the window's state they read (`evaluateWhen`, `:93-112`; `KEYBINDING_CONTEXTS`, `:114`), which rule runs (`resolveKeybinding`, `:284-291`, which reads the rules from the last), a rule that cannot be read (`ruleRuns`, `:281`). From M4 what each key of this keyboard types comes from the browser (`navigator.keyboard.getLayoutMap`, read as the window gets the keyboard and again after a press that does not fit it); where it does not tell, a sign goes by its place when what was typed is no key of any rule. Today signs go by what they type alone, but for the pairs [ { and ] } (`shortcutMatches`, `ui/src/keybindings.js:180-185`), and a letter by its place on such keyboards in the new UI alone (`keyPlaced`, `ui-next/src/keys/commands.ts:64-70`). The further names of conditions, and several keys for a command, are S4-90's.
- **Rules:**
  - The conditions the new UI sets are the classic's names: `threadOpen`, `running`, `queueHeld`, `modalOpen`, `textInputFocus`, `chatFocus`, `rightPanelOpen`, `sidebarOpen`, `undoAvailable`, `modelPickerOpen`, `projectOpen` and `desktop`; in M1 `terminalFocus`, `terminalOpen`, `previewFocus`, `threadSearch`, `pullRequestOpen` and `codexRuntime` are false. From M4 all of them are set, `threadSearch` for every harness, and these come with them:

    | Name | Holds while |
    |---|---|
    | `panelFocus` | the keyboard is in the right panel |
    | `pageShown` | a page of Browser shows in the panel |
    | `marked` | something is marked that can go along with a message |
    | `linesMarked` | lines of an open file or of the changes are marked |
    | `findOpen` | a find bar is open |
    | `hitsOpen` | a file opened from a search in files shows |
    | `repository` | the shown folder has a Git repository |
    | `replyDone` | the shown thread has a finished reply |
    | `queued` | a message waits in the queue of the shown thread |
    | `usageOpen` | Usage is open |

    `terminalFocus` is the keyboard in a terminal or on the drawer, `terminalOpen` the drawer open, `chatFocus` the keyboard in the message box. The classic knows none of the new names: a rule of the person's that has one does not run there, and its Settings says so.
  - `modalOpen` holds while a dialog, the palette or a card's own question takes the keyboard (KEYS-LAYER-01).
  - A key that runs a command does nothing else: the browser's own use of it is stopped.
  - While Settings is open, Ctrl+F (Mod+F) puts the keyboard in its search with the words selected, and the browser's own find does not open (SETTINGS-SEARCH-01, M3).
  - While a shortcut is recorded no command runs and every key goes to the recording (SETTINGS-KEYS-01, M3).
  - From M4, in a terminal a press is held against the program's keys first (TERMINAL-KEYS-01), and in a page of Browser against the page's (BROWSER-TAB-01).
  - From M4 a key pressed with AltGr types and runs no command, wherever the keyboard is. On Windows, where Ctrl and Alt together are AltGr to a program, such a press runs its command unless the keyboard is in a field and the press types a sign there.
  - From M4 a command can come with several keys, some for one system alone (KEYS-TABLE-02). Among all of them, as among the person's rules, the later command of the table wins where two hold.
- **Checks:**
  - a. Given the default rules, when the person presses Ctrl+Alt+B, or Cmd+Alt+B, then `rightPanelToggle` runs (its key is Mod+Alt+B); when they press Ctrl+Shift+Alt+B, a modifier more, or Ctrl+Cmd+Alt+B, Ctrl and Cmd both, then nothing runs.
  - b. Given the keyboard in the composer, when the person presses "[", then the letter is typed and no command runs.
  - c. Given two rules on Ctrl+Shift+S whose conditions both hold, then the later one runs.
  - d. (M4) Given a Russian keyboard, then Ctrl+K, Ctrl+Shift+[ and Ctrl+, run their commands on the keys that have these signs on a US one (LEDGER-KEY-3); given a German one, then Ctrl+Ü goes back, and the tooltip of Back reads "Ctrl+Ü".
  - e. (M4) Given a French keyboard, whose comma is a key of its own in another place, then Ctrl with that comma opens Settings, and the key that has the comma on a US keyboard does not.
  - f. (M4) Given a Polish keyboard, the keyboard in the message box and lines marked in a file, when AltGr+C is pressed, then "ć" is typed and no remark opens.
  - g. (M4) Given a rule with `pageShown && !textInputFocus`, then it runs with a page in Browser and not without one, and one with `pageShwn` is refused with pageShown named (LEDGER-KEY-8).
- **Test hooks:** unit tests of the matching, run against the classic's cases (`tests/keybindings.test.mjs`), from M4 also with the maps of a US, German, French, Russian, Japanese, Brazilian and Polish keyboard.
- **Sources:** `ui/src/keybindings.js:93-186`, `:281-291`; `ui-next/src/keys/commands.ts:40-70`; PRIN-KEYS-01; SETTINGS-KEYS-01; LEDGER-KEY-3, LEDGER-KEY-8, LEDGER-KEY-9.

## Layers and Escape

### KEYS-LAYER-01 Layers, and what Escape closes

- **Milestone:** M1, M4 (the layers of step 4, and Escape that stops the turn).
- **What the person sees:** what opens over the window is a layer: a menu, a picker, the @ and / menus, the palette, a dialog (Delete, Snooze, the Settings dialog, from M3 Settings and Usage), the header's rename field while it is open, and the editing of a queued follow-up. Escape closes the top layer and nothing under it, and the keyboard goes back to where it was before that layer opened. While a dialog, the palette or the rename field has the keyboard, the window's commands wait, except the palette's own key; a turn behind goes on. With no layer open, Escape does nothing of the window's own.

  From M4 more opens over the window: the find bar, the picture viewer (CONV-VIEWER-01), a file or a chip's card over the thread (FILES-OPEN-01, COMPOSER-CHIP-01), a card that a button brings up, the threads shown while a key is held (KEYS-SWITCH-01), and in a narrow window the sidebar and the panel. A press of Escape takes away the first of these that is there, and no more:

  1. what an input method composes, or a shortcut that is being recorded: it is theirs;
  2. the top layer: a menu, a picker, the palette, a dialog, a card, the viewer, a rename;
  3. in a list's field, the words in it;
  4. a row that is being pulled, which goes back to its place, then the pick of several rows, in the list of threads and in a page's list (SIDEBAR-SECTIONS-01, SIDEBAR-BULK-01);
  5. on a page of the main column, what is opened beside its list, while the keyboard is on the page (LAYOUT-PAGES-01);
  6. the find bar of the surface the keyboard is in, from the message box that of the conversation;
  7. pointing at a page, a drawing or marked lines, where the keyboard is in them;
  8. the panel or the sidebar that lies over the page;
  9. in the message box, a suggestion, a message that waits for its files (COMPOSER-SEND-01) or the line of dictation;
  10. in the empty message box, without words, files or chips in it, the running turn, which stops (COMPOSER-KEYS-01).

  In a terminal and in a page of Browser Escape is the program's and the page's.
- **States:** no layer / one or more layers open, the top one taking the keyboard.
- **Data:** `modalOpen` and `textInputFocus` in the conditions (`ui/src/keybindings.js:114`); the classic closes a menu on Escape and gives the keyboard back to its button (`ui/src/components/ThreadSidebar.jsx:74-90`), keeps a question's Escape to itself (`ui/src/components/QuestionModal.jsx:8-11`), and keeps the palette's key from opening it over a question (`ui/src/App.jsx:3091-3093`).
- **Rules:**
  - One Escape closes one layer: a held Escape, or a second one already on its way, never closes the layer under it.
  - Escape that a layer uses does nothing else: no command bound to Escape runs, and an Escape that answers a request does nothing more (REQUEST-ANSWER-01).
  - A layer that closes gives the keyboard back to the control that opened it, or to where the keyboard was when it opened by a key (LAYOUT-FOCUS-01).
  - A press outside a picker instead leaves the keyboard where the press put it. Opening a new menu or navigating to a panel dismisses the superseded menu. Cancelling the palette without choosing an action restores the underlying control.
  - A rename names the thread it started on: while the rename field has the keyboard, no command changes which thread shows.
  - Settings and Usage hold what Escape takes away first (LAYOUT-MODAL-01), and while one is open the palette's key waits too (M3).
  - From M4 a held Escape does one step of the list, so it never closes a menu and then stops the turn behind it. The turn stops only on a press of its own, 300 ms or more after the one that took something away.
  - From M4 the viewer lets one command of the window through, `addToMessage`, and the find bar and the overlay panel let all of them.
- **Checks:**
  - a. Given the model picker open over the composer, when the person presses Escape, then the picker closes, the composer keeps its draft, and the keyboard is on the picker.
  - b. Given the Delete dialog open over a row's menu, when the person presses Escape twice quickly, then the dialog closes first, and the second Escape closes nothing it was not aimed at.
  - c. Given the rename field open in the header, when the person presses Ctrl+N, then no new draft opens; once the rename ends, Ctrl+N works.
  - d. Given the palette open, when the person presses Ctrl+K, then it closes.
  - e. (M4) Given a running turn, the find bar open and the keyboard in the empty message box, when Escape is pressed, then the bar closes and the turn runs on; pressed again, the turn stops (P-424).
  - f. (M4) Given a running turn and words in the message box, then Escape stops nothing; given the model picker open over the empty box, then Escape held for a second closes it alone.
  - g. (M4) Given a terminal that runs `vim`, then Escape reaches it, and neither the drawer nor a turn hears of it.
  - h. (M4) Given three threads picked in the list and a turn that runs, then Escape lets the three go and stops nothing; given a task opened beside the list of the page Timetable, then Escape closes it, and a second one leaves the page as it is.
- **Test hooks:** `data-tb-layer` on each open layer, with its kind (`menu|picker|palette|dialog|rename|edit`, from M4 also `find|viewer|card|switch|overlay`).
- **Sources:** `ui/src/components/ThreadSidebar.jsx:74-90`; `ui/src/components/QuestionModal.jsx:8-11`; `ui/src/App.jsx:3091-3093`; PRIN-KEYS-01; LEDGER-THREAD-37, LEDGER-REQ-6; from M4 also COMPOSER-KEYS-01, FIND-BAR-01, PANEL-ROOM-01.

## Focus

### KEYS-TYPE-01 Typing outside a field goes to the composer

- **Milestone:** M1, M4 (the pages, the panel and the terminal).
- **What the person sees:** with the keyboard on the page or on a control that takes no text (a button, a row, a step), and no layer open, typing a letter, a digit or a sign puts the keyboard in the shown thread's composer, at the draft's end, with that character typed. Keys the control uses itself (Enter and Space on a button or a row, the arrow keys in a list, Tab) keep their use; a key with Ctrl, Cmd or Alt is a command's (KEYS-MATCH-01). Where no composer shows (another harness's thread in M1), typing does nothing.
- **States:** none of its own.
- **Data:** the composer of the thread shown (COMPOSER-PARTS-01); the classic has no such rule: it is the new UI's (PRIN-KEYS-01).
- **Rules:**
  - The first character typed is never lost: it lands in the draft.
  - An input method's composition that starts outside a field starts in the composer.
  - From M4, on a page of the main column, where no message box shows, it goes into the page's field that finds, where there is one. A terminal, a page of Browser and an editor are fields. A control of the panel that uses a letter itself, as the picture viewer does, keeps it.
- **Checks:**
  - a. Given the keyboard on a step of the conversation and a draft "Fix", when the person types "e", then the composer has the keyboard and reads "Fixe".
  - b. Given the keyboard on a sidebar row, when the person presses Enter, then the row's thread opens; when they type "a", the composer has the keyboard with "a" typed.
  - c. Given a dialog open, when the person types "a", then the composer's draft is unchanged.
  - d. (M4) Given the keyboard on a row of the changes, when "a" is typed, then the message box has it; given the page Projects with the keyboard on a row, then its field has the "a".
- **Test hooks:** `data-tb="composer.input"`.
- **Sources:** PRIN-KEYS-01; COMPOSER-KEYS-01.

### KEYS-RETURN-01 Where the keyboard goes after an action

- **Milestone:** M1 (the actions of M1), M4 (the panel, the terminal, the pages), M5 (every action of every surface).
- **What the person sees:** the keyboard goes where the person's next step is:
  - a thread opened (from the sidebar, the palette or the keys) or a new draft: its composer (LAYOUT-FOCUS-01);
  - a send gone: back in the composer, unless the person put it elsewhere meanwhile (COMPOSER-SENT-01);
  - a layer closed: where it was before the layer opened (KEYS-LAYER-01);
  - a row taken out of the list (archived, deleted): the row after it, else the one before (SIDEBAR-KEYS-01);
  - a chip or a queued follow-up removed: the next one, else the previous, else the text box (COMPOSER-ATTACH-01, COMPOSER-QUEUE-01);
  - a card answered: the composer, when the keyboard was in the card.

  From M4 also:
  - something opened in the panel or on a page by Enter, a key or the palette: in what opened; by the mouse: where it was (PANEL-WAYS-01);
  - something open that was closed: the next one of its row, else the one before, else the tab's start (PANEL-OPEN-01);
  - the panel, the drawer or a page closed: where it was before it opened, else the message box;
  - a terminal opened: in it, also while it starts; the last one closed: the message box (TERMINAL-CLOSE-01);
  - "Add to the message": in the message box, behind the chip (COMPOSER-CHIP-01);
  - an action's button that went away because its work is done: the button that took its place, else the row it stood in.
- **States:** none of its own.
- **Data:** the classic places the keyboard after a palette command or a new task (`focusShownView`, `ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4) and hands it on from a row taken away (`ui/src/components/ThreadSidebar.jsx:67-73`).
- **Rules:**
  - The keyboard never falls to the page because its control went away.
  - The focus ring shows when the keyboard moved the focus (LAYOUT-FOCUS-01).
- **Checks:**
  - a. Given the keyboard on Allow once of a card, when the person presses Enter, then the card is answered and the composer has the keyboard.
  - b. Given the keyboard on a chip's remove button, when the chip goes, then the keyboard is on the next chip's remove button.
  - c. Given the keyboard on a row the person deletes from its menu, then the keyboard is on the row that followed it.
  - d. (M4) Given Stop pressed by Enter at a running action in the header, then the keyboard is on the action's button; given the drawer closed by its key, then it is in the message box at its caret.
- **Test hooks:** the e2e suite reads `document.activeElement` after each action.
- **Sources:** `ui/src/App.jsx:228-271`; `ui/src/components/ThreadSidebar.jsx:67-73`; LAYOUT-FOCUS-01; LEDGER-COMP-4, LEDGER-COMP-18.

## Going from thread to thread, and back

### KEYS-BACK-01 Back and Forward

- **Milestone:** M4.
- **What the person sees:** Back leads to what was shown before, step by step, and Forward the other way: threads, pages, and in the right panel its tab and what was open in it. Two buttons with an arrow (ArrowLeft, ArrowRight) stand at the top of the sidebar, and in the header while the sidebar is hidden (SIDEBAR-TOP-01, LAYOUT-HEADER-01). The tooltip names where one leads, with its key: "Back to “Fix the parser”, Ctrl+[", "Back to Projects", "Back to Files, parser.js". Held, with the right mouse button or with ArrowDown on them, each lists up to 15 steps by their names: "Files, parser.js", "Pull requests", "Fix the parser".

  | By | Does |
  |---|---|
  | `navigationBack`, `navigationForward`: Mod+[ and Mod+], on Windows and Linux also Alt+ArrowLeft and Alt+ArrowRight | a step; held, one after the other |
  | The two buttons beside the wheel of a mouse | the same; over a page of Browser they are the page's own (BROWSER-ADDRESS-01) |
  | A swipe sideways with two fingers on a trackpad, in the desktop app | the same, where nothing under the pointer scrolls that way any further. An arrow comes in at the edge and turns strong once letting go will take the step |
  | The browser's own Back and Forward, in a browser window | the same steps, one at a time |

- **States:** nothing to go back or forward to, the button off / a step on its way (its thread opens) / at the oldest or the newest.
- **Data:** the classic's steps, a page, a thread and the panel's tab while it is open, 80 of them, and how they stay in line with the browser's own (`ui/src/navigation-history.js:1-98`; `ui/src/App.jsx:1656-1776`); in the desktop app only keys take them (`desktop/main.mjs:110`). The new UI has an address for each thread and page and none for the panel (`ui-next/src/router/router.ts:26-68`). From M4 each step is an entry of the browser's history with its own ID in its state, and the window's list of them is in session storage:

  ```
  trebell-next:back = {"v":1,"at":2,"steps":[
    {"id":"b-1","address":"thread/th-41","panel":null},
    {"id":"b-2","address":"thread/th-41","panel":{"tab":"files","open":{"kind":"file","id":"src/parser.js","line":118}}},
    {"id":"b-3","address":"projects","panel":null}],
   "recent":["th-41","th-7"]}
  ```

  `recent` is KEYS-SWITCH-01's. S4-89, in the desktop's main process: the two buttons of a mouse and the swipe reach the window as such, also over a page of Browser and a terminal, and turn no page of theirs by themselves: `trebellDesktop.window.onBack(handler)` with `{"by":"mouse"|"swipe","to":-1,"share":0.4,"over":null|"page"}`. The two buttons come as `app-command` (`browser-backward`, `browser-forward`) on Windows and Linux, on macOS as the page's own buttons 3 and 4. A swipe is the wheel's sideways movement in the window, on every system; when the fingers went down and came up is told by the main process (`input-event`, `gestureScrollBegin` and `gestureScrollEnd`), else the swipe is over when nothing moved for 150 ms. On macOS a swipe with three fingers is a step too, where the system is set to it (`swipe`).
- **Rules:**
  - A step is made when the person goes somewhere: another thread or page, something opened in a page, and in a thread another tab of the panel, something opened in it, the panel opened or closed. What came up by itself makes none (PANEL-WAYS-01), nor does a glance that is gone in under a second, a menu, a dialog, a filter, Settings, Usage, a scroll, the drawer, or the panel while a page shows (LEDGER-PAL-17, LAYOUT-PAGES-01).
  - Going to a thread brings back the panel as the step had it, for that thread and that step alone, and the conversation at the place where it was left (CONV-SCROLL-04). A file shows at its line, a list at its row.
  - A step taken after going back drops the ones ahead. The last 80 are kept. Back stops at the first and never leaves Trebell Code (LEDGER-PAL-18).
  - A step goes where it can: a thread that opens slowly shows as opening (LAYOUT-LOADING-01), and the next press goes on from there without waiting. What the person opens meanwhile wins, and the step's thread opens nothing any more (LEDGER-PAL-9, LEDGER-PAL-20).
  - What is gone since, a deleted thread or project, is passed over in the same press and leaves the list; an archived thread opens, as archived ones do. When nothing is left on that side the button is off (LEDGER-PAL-9, restated: the classic lands on a page without the thread).
  - After a reload the list is there: the window shows what its address says, the step it stands on becomes that one, and Back and Forward still lead to those around it. A list that is damaged or not this tab's begins anew with what shows (LEDGER-PAL-7, LEDGER-PAL-19). A new window begins with none.
  - In a browser window the browser's buttons and Trebell Code's go through the same entries, also when a press on them came while the window was still loading. Entries that frames made (a page in Browser's frame, a document) are passed over in one go (LEDGER-PAL-8). What else a state of the browser's history holds stays in it.
  - From Browser, Back goes to what showed before it, however many addresses its pages went through since (LEDGER-PAL-8).
  - The keyboard goes where the step's own opening would put it: into the message box of a thread, into the page, into the panel when the keyboard was in it. So the keys work from the message box too, one after the other; in an editor and in other fields they are the field's (LEDGER-KEY-5, restated).
  - A swipe that does not reach a quarter of the width, or goes back, does nothing. One that began by scrolling something sideways never turns into a step.
  - A step is read out by its name once it shows.
- **Checks:**
  - a. Given thread A, then Files with `parser.js`, then `tokens.js`, then the page Projects, when Back is pressed three times, then `tokens.js`, `parser.js` at its line and the closed panel of A show in turn, and Forward three times leads back to Projects (LEDGER-PAL-7).
  - b. Given Back twice and thread C opened then, then Forward is off and Back leads to where the person was.
  - c. Given a slow thread B followed by Projects before it had opened, then Projects shows, B opens nothing, and the list reads A, B, Projects (LEDGER-PAL-9).
  - d. Given a reload on Projects, then Back shows A at once, also before the list of threads has come (LEDGER-PAL-9, LEDGER-PAL-19).
  - e. Given a thread deleted since between A and C, when Back is pressed in C, then A shows after one press.
  - f. Given a page in Browser that went through three addresses, when Mod+[ is pressed with the keyboard in the conversation, then the panel shows what it showed before Browser; given the pointer over the page and the mouse's back button, then the page goes back one address (LEDGER-PAL-8).
  - g. Given a browser window, then its Back button and Mod+[ take one step each through the same list (LEDGER-PAL-7).
  - h. Given a table that can still scroll sideways under two fingers, then it scrolls and no step is taken; given its end reached and the fingers put down anew, then the arrow comes in, and letting go past a quarter of the width takes the step.
  - i. Given 100 steps, then the list holds 80 and Back stops at its first (LEDGER-PAL-17).
  - j. Given the keyboard in the message box and Mod+[ held, then steps follow each other and the draft of each thread is as it was.
- **Test hooks:** `data-tb="sidebar.back"` and `data-tb="sidebar.forward"`, in the header `data-tb="header.back"` and `data-tb="header.forward"`, each with `aria-disabled` and `data-tb-shortcut`; `data-tb="back.steps"` with `data-tb="back.step"` and `data-tb-step`; `data-tb="back.swipe"` with `data-tb-share` and `data-tb-state="coming|ready"`; the e2e suite reads `trebell-next:back` and `history.length`.
- **Sources:** `ui/src/navigation-history.js:1-98`; `ui/src/App.jsx:271-277`, `:1656-1776`; `ui/src/keybindings.js:4-5`; `ui-next/src/router/router.ts:1-68`; `desktop/main.mjs:104-129`; SIDEBAR-TOP-01; LAYOUT-HEADER-01; LAYOUT-PAGES-01; LEDGER-PAL-7 to LEDGER-PAL-9, LEDGER-PAL-17 to LEDGER-PAL-20.

### KEYS-SWITCH-01 Switching threads with a held key, and the digits

- **Milestone:** M4.
- **What the person sees:** three ways from thread to thread without a list to look through first.

  **Down the list.** In the desktop app Ctrl+Tab shows the next thread of the list and Ctrl+Shift+Tab the one before, also while the person writes. Mod+Shift+] and Mod+Shift+[ do the same outside of fields, as before.

  **The ones you were in last.** With a key for `threadRecent`, a press shows a card over the window with the threads this window showed last, the newest first, and the one before the shown one is picked: its title, project, harness, state and age. While what is held of the key stays down, each further press goes one on, with Shift one back, and the arrows too; letting go opens the picked one. So a quick press goes back and forth between two threads. Escape closes the card and leaves everything as it was.

  **The digits.** Mod+1 to Mod+9 open the first nine threads of the list in the desktop app. While Mod is held for half a second, the rows that would open show their digit in the place of their age, and while the model picker is open its first nine models do, which the digits then pick.
- **States:** the card: closed / open, with one picked / with nothing to go to: "This window has shown no other thread yet." The digits: away / shown.
- **Data:** the classic's keys and digits (`ui/src/keybindings.js:10-13`, `:44`; `ui/src/App.jsx:3102-3111`); the list as it stands, its sections in their order, without what is folded or hidden by a search (SIDEBAR-LIST-01, SIDEBAR-VIEW-01); `recent` of `trebell-next:back`, the last 30 threads this window showed, each once; their words from the feed (WIRE-FEED-03).
- **Rules:**
  - The next thread is counted from the one asked for last, also while it opens (KEYS-TABLE-01). At the end of the list Ctrl+Tab stays there. Held, it goes on, and only the one it rests on is opened: a thread that was only passed for less than 150 ms is read by nobody and counts neither as shown nor as seen.
  - The card lists up to 12, archived and deleted ones left out, and the page All threads has the rest. The threads that wait for the person have their mark there too.
  - A key for `threadRecent` that has nothing held, such as F8, opens the card, and Enter opens the picked one.
  - The digits go away as Mod is let go, as another key goes down and as the window loses the keyboard, and never come while a text is being marked or pasted with Mod held: any key with it ends the half second.
  - The digits are drawn beside the list and move no row. With the sidebar hidden they show nowhere, and the keys work all the same.
  - The digits work while the keyboard is in the message box, where it is after every opening, and in no other field (LEDGER-KEY-5, restated: in the classic they work outside of fields alone).
  - In a browser window Ctrl+Tab and the digits are the browser's. The commands take any other key.
  - A screen reader hears the picked title as the card opens and as it moves, and a digit with its row.
- **Checks:**
  - a. Given the desktop app, the list A, B, C and words in A's message box, when Ctrl+Tab is pressed, then B shows with the keyboard in its message box, and A's words are kept.
  - b. Given a key Ctrl+Q for `threadRecent` and threads shown in the order A, B, C, when it is pressed once and let go, then B shows, and again C; given Ctrl held and Q pressed twice, then A is picked and opens as Ctrl is let go.
  - c. Given the same and Escape before Ctrl is let go, then C still shows.
  - d. Given Ctrl+Tab held over 40 threads, then the last one shows and at most those it rested on were asked for.
  - e. Given Ctrl held for half a second in the desktop app, then the first nine rows read 1 to 9, Ctrl+3 opens the third, and a quick Ctrl+C shows no digit.
  - f. Given the model picker open and Ctrl held, then its models have the digits and the threads do not; Ctrl+2 picks the second (LEDGER-KEY-5).
  - g. Given a browser window, then no digits show.
- **Test hooks:** `data-tb="switch.card"`; `data-tb="switch.item"` with `data-tb-thread-id` and `aria-selected`; `sidebar.row` and `composer.model.option` with `data-tb-digit`.
- **Sources:** `ui/src/keybindings.js:10-13`, `:44`; `ui/src/App.jsx:3102-3111`; `ui-next/src/keys/commands.ts:141-185`; `ui-next/src/keys/window-keys.ts:43-57`; SIDEBAR-LIST-01; COMPOSER-MODEL-01; LEDGER-KEY-5.

## What is measured

A key press is held against the table within a millisecond with 200 rules, and plain typing in a field never reads the table (`ui-next/src/keys/commands.ts:4-5`). The card of the last threads and the digits are part of the shell and draw nothing while no key is held. At idle nothing of this chapter asks (PERF-P6).

## The server and desktop work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-89 | The desktop: the two buttons of a mouse beside its wheel and a swipe sideways, over the window, a terminal and a page of Browser | KEYS-BACK-01 |
| S4-90 | The table of step 4's commands, beside the classic's: the new ones, what differs in the new UI, several keys and keys for one system, the further names of conditions; `POST /api/shortcuts` takes them, and the classic goes on with its 61 | KEYS-TABLE-02, KEYS-MATCH-01 |

S4-91 to S4-94 are not used. No new package comes with this chapter.

## Later

- **M3:** Shortcuts in Settings, which edits the rules, with its search and the key a person's keyboard layout gives: LEDGER-KEY-6, LEDGER-KEY-8 and LEDGER-KEY-9 are carried by SETTINGS-KEYS-01.
- **M5:** where the keyboard goes after every action of every surface.

## Carried

### The ledger's M1 rows

The keyboard area (KEY) has no row of M1: its rows are M4's. These M1 rows of other areas name keys or the keyboard's place:

| Ledger row | Carried by |
|---|---|
| LEDGER-THREAD-25 | KEYS-TABLE-01, restated: while a thread opens, Stop, Settle and Pin act on the thread being opened, which the header names, where the classic ignored them until the open ended; previous and next step from it, as before |
| LEDGER-THREAD-37 | KEYS-LAYER-01 |
| LEDGER-REQ-6 | KEYS-LAYER-01, REQUEST-ANSWER-01 |
| LEDGER-CONV-32 | CONV-STOP-01, KEYS-TABLE-01 (`threadStop`) |
| LEDGER-COMP-18 | KEYS-RETURN-01, COMPOSER-SENT-01 |

### Ledger rows of M4

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-KEY-1 | SETTINGS-KEYS-01, KEYS-TABLE-02 (none of the keys as they come clash) |
| LEDGER-KEY-2 | KEYS-TABLE-02, with PALETTE-LIST-01, restated: the palette's entry for the terminal opens or closes it, so its key is right for both |
| LEDGER-KEY-3 | KEYS-MATCH-01 |
| LEDGER-KEY-4 | KEYS-TABLE-02, TERMINAL-KEYS-01, restated: in a terminal on Windows and Linux Ctrl with a letter is the program's, and New terminal has a second key there |
| LEDGER-KEY-5 | KEYS-TABLE-02, KEYS-SWITCH-01, KEYS-BACK-01, TERMINAL-KEYS-01, restated as LEDGER-KEY-4 for the splits and for closing; the digits and Back work from the message box too |
| LEDGER-KEY-6 | SETTINGS-KEYS-01, KEYS-TABLE-02 (commands that come without a key) |
| LEDGER-KEY-7 | KEYS-TABLE-02, with SETTINGS-KEYS-01 and TERMINAL-ACTIONS-01 |
| LEDGER-KEY-8 | SETTINGS-KEYS-01, KEYS-MATCH-01 (the names of step 4) |
| LEDGER-KEY-9 | SETTINGS-KEYS-01, KEYS-MATCH-01 |
| LEDGER-KEY-10 | KEYS-TABLE-02, with the table of commands in `strings.md` |
| LEDGER-KEY-11 | KEYS-TABLE-02 (`cycleTheme`), KEYS-TABLE-01 with SETTINGS-LOOK-01 (`cycleAppearance`), restated: a step through the themes of the mode that shows |
| LEDGER-PAL-7 | KEYS-BACK-01 |
| LEDGER-PAL-8 | KEYS-BACK-01 |
| LEDGER-PAL-9 | KEYS-BACK-01, restated: a deleted thread is passed over, an archived one opens |
| LEDGER-PAL-17 | KEYS-BACK-01, restated: what is open in a tab counts as well |
| LEDGER-PAL-18 | KEYS-BACK-01 |
| LEDGER-PAL-19 | KEYS-BACK-01 |
| LEDGER-PAL-20 | KEYS-BACK-01 |

### Features

| Feature | Carried by |
|---|---|
| P-424 | KEYS-LAYER-01, with COMPOSER-KEYS-01 |
| P-518 | KEYS-TABLE-02, with COMPOSER-EFFORT-01, COMPOSER-ACCESS-01 and WORKTREE-MAKE-01 |
| P-557 | KEYS-SWITCH-01 |
| P-558 | KEYS-SWITCH-01 |
| P-559 | KEYS-BACK-01 (S4-89) |
| P-560 | KEYS-MATCH-01 (S4-90) |
| P-561 | KEYS-TABLE-02 (S4-90) |
| P-662 | KEYS-TABLE-02, with CONV-MAP-01 |
| P-663 | KEYS-TABLE-02 |
| P-788 | KEYS-BACK-01 |
| P-789 | KEYS-MATCH-01 |
| P-864 | LAYOUT-FOCUS-01, with TERMINAL-DRAWER-01 and LAYOUT-PAGES-01 |
| P-870 | KEYS-TABLE-02 |

Left out: none.
