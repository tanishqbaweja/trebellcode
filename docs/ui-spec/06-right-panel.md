# 06 The right panel

The panel beside the thread: its tabs, what can stay open in them, what it remembers and how much room it takes, and four of its tabs. Overview is the thread at a glance. Diff is what changed, with remarks for the agent and taking changes back. Files is finding, looking at and editing the project's files. Log is a look under the thread: what the agent was given, what happened, the harness behind it, the map of the project. Git is 20-git's, Browser 21-browser's, Work 22-work's, and the terminals are 07-terminal's.

Those chapters use several parts of this one as they are, by their item ids: the row of what is open (PANEL-OPEN-01), a list and what is opened from it (PANEL-ROOM-01), the list with a filter (PANEL-LIST-01), reading and failing (PANEL-FAIL-01), opening a file (FILES-OPEN-01), the file viewer (FILES-VIEW-01, FILES-KINDS-01), a file's menu (FILES-MENU-01), the diff (DIFF-VIEW-01, DIFF-FILES-01) and remarks (DIFF-REMARK-01).

"The panel" is the right panel. `Mod` is Ctrl, or Cmd on macOS. "The folder" is where the thread works: its worktree, its project's folder, or the folder of its General chat, on this computer, in a WSL system or on a linked computer. Every new route names it by its path (`root`) and its `environmentId`, empty for this computer; the routes there are today call that path `path`. A path inside it is written with `/` on every system. The words are in `strings.md` under `panel.*`, `files.*`, `diff.*` and `log.*`.

Lines in this chapter's data and sources lines are as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): PANEL-OPEN-01: what names a terminal and a conversation. PANEL-MEMORY-01: the further forms and words that wait, what Work and a project with several repositories keep. PANEL-HARNESS-01: what the second half of step 4 brings to every harness. DIFF-SCOPE-01: comparisons of models and of a helper, Review the changes, several repositories. DIFF-BACK-01, FILES-LIVE-01: several repositories. FILES-KINDS-01: what the agent reads of a document. PANEL-MAP-01: a command goes into the terminal by TERMINAL-PUT-01. Reason: 07-terminal, 22-work, 24-projects (PROJECT-REPOS-01), 03-conversation, 04-composer.
- First written for `spec-M4` (M4-spec). What each harness can do (PANEL-HARNESS-01) is as of `e3845c6a`, which comes with step 2's last branches.

```
+--------------------------------------------------------------------+
| Overview   Diff 5   Files   Git 7   Browser   Work   Log    [ ][x] |  the tabs
| All files | parser.js | offsets.test.js * |                        |  what is open in the shown tab
+----------------------+---------------------------------------------+
| [ Find a file      ] | parser / src / parser.js      Edit  +   ... |
|  v src               |  118  function offsets(line) {              |
|    > lib             |  119    return line.length;                 |
|      parser.js    M  |  120  }                                     |
|      tokens.js       |  121                                        |
|  README.md           |                                             |
+----------------------+---------------------------------------------+
```

## The panel

### PANEL-TABS-01 The seven tabs

- **Milestone:** M4.
- **What the person sees:** one row of tabs, always in this order: what the agent did comes first, then the work on it, then what goes on beyond the turn, then a look under it.

  | Tab | Holds | Off, and why |
  |---|---|---|
  | Overview | The thread at a glance (PANEL-OVERVIEW-01) | never |
  | Diff | What changed (DIFF-SCOPE-01) | in a General chat: "This chat has no project." |
  | Files | The folder's files (FILES-TREE-01), in a General chat those of its own folder | never |
  | Git | The state of the folder, pull requests, issues (GIT-TAB-01) | in a General chat, as Diff |
  | Browser | Pages, for the person and the agent (BROWSER-TAB-01) | never: a window without the desktop app has BROWSER-PLAIN-01 there |
  | Work | The goal, checks, helpers, what runs in the background, the timetable (AGENTS-TAB-01) | on the start screen: "Open a thread first." |
  | Log | What the agent was given, what happened, the harness, the map (PANEL-LOG-01) | on the start screen, as Work |
  | Terminal | Terminals moved here from the drawer (TERMINAL-DRAWER-01) | it is there only while it holds one |

  Their icons, in this order, are SquaresFour, GitDiff, FolderSimple, GitBranch, Globe, ListChecks, Pulse and TerminalWindow of the library the new UI has (`@phosphor-icons/react`).

  In a panel 520 px wide or more each tab shows its icon and its word. In a narrower one, and wherever not all of them fit (with Terminal there, with marks, in larger text), only the shown tab has its word, and the others have it as their name and their tooltip, with their key. Maximize and Close end the row (LAYOUT-PANEL-01). At 340 px all of it still fits with the Terminal tab there: the word of the shown tab is the last thing to give way.

  A tab carries at most one mark:

  | Tab | Its mark | It goes |
  |---|---|---|
  | Diff | how many files the last turn that changed something changed | once Diff has shown them |
  | Git | how many files are not committed | once none is |
  | Browser | a dot while it records, or while an agent works in a page | with it |
  | Work | the needs-you mark, while a helper waits for the person or a check failed | once it is answered, or the check was looked at |

  The panel is about the thread in the main column. On the start screen it is about the project picked there; with General chat picked, Diff and Git are off as in such a chat, and Files waits for its folder (FILES-TREE-01). On a page of the main column (LAYOUT-PAGES-01) it is closed: something picked there that has its place in the panel opens it for that thing's project, and closing it leaves the page as it was and the thread's own panel untouched.
- **States:** a tab: shown / not shown / off, with its reason / marked. The row: every word / the shown tab's word alone / icons alone. The panel's subject: a thread / a project, on the start screen / a thing picked on a page.
- **Data:** the classic's tabs and when they are off (`ui/src/components/RightPanel.jsx:5-14`; `ui/src/App.jsx:5436-5461`); the new UI's row, which holds Overview alone (`ui-next/src/shell/RightPanel.tsx:65-69`). Diff's mark: the thread's last turn that has `changes` (WIRE-CHANGES-01), against `seenTurn` (PANEL-MEMORY-01); a thread this browser holds no record of has the mark only when the list showed it as not yet seen (SIDEBAR-STATUS-01) as it was opened. Git's: `notCommitted` of the folder's watch (FILES-LIVE-01). Browser's: BROWSER-PICTURES-01 and BROWSER-AGENT-01. Work's: `helpers` of the thread's record (AGENTS-LIST-01) and GOAL-CHECKS-01.

  What cannot work here stays in its place, off, with one of these reasons, wherever it stands in the panel and on the pages:

  | When | The reason | String |
  |---|---|---|
  | The harness cannot | {harness} cannot do this. | `panel.off.harness` |
  | Only in the desktop app | This works in the desktop app. | `panel.off.desktop` |
  | The folder is not on this computer | This works for folders on this computer. | `panel.off.remote` |
  | A General chat | This chat has no project. | `panel.off.project` |
  | No repository | This folder has no Git repository. | `panel.off.git` |
  | No thread yet | Open a thread first. | `panel.off.thread` |
  | A turn runs | Wait for the turn to end, or stop it. | `panel.off.turn` |
  | The connection is down | The connection to Trebell's server is down. | `panel.off.connection` |
- **Rules:**
  - The tabs never scroll sideways, wrap or change places, and none but Terminal is ever left out.
  - A tab that is off stays in reach of the keyboard. It is `aria-disabled`, its reason is its description and its tooltip, and a press changes nothing.
  - A folder without Git turns no tab off: Diff and Git say there what to do (DIFF-STATE-01, GIT-NONE-01). What a harness cannot do turns no tab off either: the part that needs it says so in its place.
  - What a harness can do comes from its capabilities and its session (PANEL-HARNESS-01), never from its name.
  - While the connection is down the tabs go on showing what they had, and what would ask the server is off with that reason. Once it is back, the shown tab reads once.
  - One tab is drawn at a time. The one that was left keeps its place, and reads nothing until it shows again (PERF-P11). A closed panel reads nothing at all.
  - A thread that is opening is the panel's subject from the press on: nothing of the thread that is left stays in it, and an answer that comes late for it is dropped.
  - Each tab's code is a part of its own that loads when the tab is first opened (PERF-BUDGET-05). While it loads only the tab that was pressed looks picked, and its place says "Opening {tab}" from 200 ms on. One that cannot be had is LAYOUT-ERROR-03's.
  - The row is one stop for Tab. ArrowLeft and ArrowRight move over the tabs, Home and End go to the ends, Enter or Space shows one. The next stops are Maximize and Close, the row of what is open, then the tab's content.
  - The commands, with the keys they come with: `overview` and `log` (no key), `diffToggle` (Mod+D), `files` (Ctrl+P), `source` (Ctrl+Shift+G), `previewToggle` (Mod+Shift+J), `goal` (Ctrl+Shift+L). KEYS-TABLE-02 holds them.
  - While "Cover private details" is on (SETTINGS-PRIVATE-01), what it names is covered in all that the panel draws as text: names, files, changes, the log, and the text of a table, a document or a PDF. The editor covers it too, but for the line with the cursor. What stands in a picture, a page or a video cannot be covered.
  - A screen reader hears a tab with its mark: "Diff, 5 files changed, not looked at yet".
- **Checks:**
  - a. Given a project's thread and the panel at 560 px, then the row reads Overview, Diff, Files, Git, Browser, Work, Log with its icons; pulled to 400 px, then only the shown tab has its word, and the others have theirs as their name.
  - b. Given a General chat, then Diff and Git are off with "This chat has no project.", Files lists the chat's folder, and there is no second way to the changes in Files (LEDGER-PANEL-4).
  - c. Given the start screen with parser picked, then Files lists parser's files, Diff opens on what is not committed, and Work and Log are off with "Open a thread first."
  - d. Given a turn that changed 5 files while Files shows, then Diff carries 5; once Diff has shown that turn it carries nothing, also after a reload.
  - e. Given the panel at 340 px with a terminal in it, then all eight tabs, Maximize and Close are inside the panel and nothing scrolls sideways (LEDGER-PANEL-127).
  - f. Given the keyboard on Overview, when the person presses ArrowRight twice and Enter, then Files shows and the keyboard is on its tab.
  - g. Given thread A's panel on Files and thread B pressed, whose answer takes 600 ms, then no file of A shows once B's title is in the header.
  - h. Given the page All threads, then the panel is closed; given a pull request pressed on Pull requests, then it opens on Git for that project, and closing it leaves the page and its scroll.
  - i. Given "Cover private details" on and a file with `ada@example.com` in a changed line, then the address is covered in Files, in Diff and in a hit of a search, and Copy gives it whole.
- **Test hooks:** `data-tb="panel.tab"` with `data-tb-tab="overview|diff|files|git|browser|work|log|terminal"`, `data-tb-state="on|off"`, `data-tb-why="project|thread"`, `data-tb-count` and `data-tb-mark="count|recording|agent|needs-you|none"`; `data-tb="panel.opening"`; `data-tb="panel.offReason"` with `data-tb-why`.
- **Sources:** `ui/src/components/RightPanel.jsx:5-43`; `ui/src/App.jsx:5436-5461`; `ui-next/src/shell/RightPanel.tsx:22-91`; LAYOUT-PANEL-01; LAYOUT-PAGES-01; LEDGER-PANEL-4, LEDGER-PANEL-127, LEDGER-PANEL-22.

### PANEL-OPEN-01 What is open in a tab

- **Milestone:** M4.
- **What the person sees:** under the tabs, a second row holds what is open in the shown tab, once something is. Its first entry is the tab's own start, then each open thing in the order it was opened. It is one part for the tabs and for the terminals' drawer.

  | Tab | Can hold many | Its first entry | Named by |
  |---|---|---|---|
  | Files | open files | All files | the file's name, with as much of its folder as tells two of one name apart |
  | Git | pull requests, issues, commits, stashes, the form of a new pull request | The folder | number and title, a commit's short ID and first line, a stash's words, "New pull request" (GIT-TAB-01) |
  | Browser | pages | Start | the page's title, else its address (BROWSER-TAB-01) |
  | Work | conversations beside the thread | The thread | a helper's name, with the first words of its task where two bear one name; a side question's first words (AGENTS-TAB-01) |
  | Terminal, and the drawer | terminals | none | "Terminal 2" or the name it was given, an action's name, or what it was opened for (TERMINAL-DRAWER-01) |
  | Overview, Diff, Log | nothing: they have no such row | | |

  A thing opened by one press takes the **glance** place, the last in the row, its name in italics, and the next one takes it over. It is **kept** by a double press on it or on where it was opened from, by a change in it, by moving it, or by Keep in its menu. Pages, terminals and conversations are kept from the start.

  An entry shows its mark, its name and, under the pointer or while it is shown, its cross. A dot stands in the cross's place while it holds words that are not saved. The menu of an entry (right mouse button, Shift+F10):

  | Entry | For |
  |---|---|
  | Keep | what is in the glance place |
  | Rename | pages, terminals |
  | Open a second time | files, pages, pull requests, issues, commits |
  | Move left, Move right | all |
  | Copy path, Copy address, Copy ID | files, folders of terminals; pages, pull requests, issues; commits |
  | Open the last closed again | all, off with nothing to bring back |
  | Close, Close the others, Close all | all |
  | then the thing's own, under a line | FILES-MENU-01 and the other chapters' |

  An entry is moved by dragging it along the row, and closed with the middle mouse button too. `panelReopen` (Mod+Shift+O) brings back the one closed last, at its place in the row and with its scroll, then the ones before it. In the desktop app `openNext` and `openPrevious` (Mod+PageDown, Mod+PageUp) go through the entries, the first one among them.
- **States:** no row / the row. An entry: shown / not shown / glance / kept / with words not saved / gone (what it stood for is not there any more).
- **Data:** the entries of each thread, in `trebell-next:panel` (PANEL-MEMORY-01), those of terminals in `trebell-next:terminal` (TERMINAL-DRAWER-01); what the classic has: one file, one page, one pull request (`ui/src/components/WorkspacePanel.jsx:170`, `ui/src/components/PreviewPage.jsx:62`).
- **Rules:**
  - A thing that is open already is shown where it stands. It gets a second entry only by "Open a second time": a file open twice has two places and one edit.
  - Entries shrink down to 88 px. Past that the row scrolls sideways under the wheel, the shown entry always in view, and a button with the count at its end opens the list of them all, with a filter (PANEL-LIST-01).
  - After a close the next entry shows, else the one before, else the tab's start, and the keyboard goes with it.
  - A file with an edit that is not saved never closes without FILES-EDIT-01's question. "Close all" and "Close the others" ask once, naming all of them. Other words, a comment, a review or the form of a pull request, need no question: they wait (PANEL-MEMORY-01) and stand there when the entry opens again. A page asks by BROWSER-ALLOW-01, a terminal by TERMINAL-CLOSE-01.
  - At most 100 files are kept open for a thread, and as many things in Git. The one not shown for the longest then closes by itself, never one with words that are not saved, and `panelReopen` has it. Pages, terminals and conversations never close by themselves.
  - The last 20 closed of each thread can be brought back while the window is open. A file that was deleted since comes back saying so (FILES-OPEN-01), a page at its address (BROWSER-TAB-01), a terminal as TERMINAL-KEEP-01 has it.
  - Only the shown entry is drawn. The others keep their place alone, but for a page and a terminal, which go on (BROWSER-TAB-01, TERMINAL-KEEP-01).
  - The row is one stop for Tab, a list of tabs of its own. ArrowLeft and ArrowRight move, Enter shows, Delete closes, F2 renames a page or a terminal, Alt+ArrowLeft and Alt+ArrowRight move the entry. While the keyboard is on the row these keys go before any command they have elsewhere. A screen reader hears "offsets.test.js, 2 of 3, not saved".
  - Under 600 px of panel width the row's first entry is the way back to the list (PANEL-ROOM-01). It reads the same at 480 px of window width.
- **Checks:**
  - a. Given the tree, when the person presses `a.js` and then `b.js`, then the row holds All files and `b.js` in italics; a double press on `c.js` then keeps `c.js`, and `d.js` pressed after it stands beside it.
  - b. Given `src/index.js` and `lib/index.js` open, then their entries read "src/index.js" and "lib/index.js".
  - c. Given three files, when the middle one is closed, then the third shows and has the keyboard if the closed one had it; `panelReopen` brings it back between the two, at the line it was at.
  - d. Given two files with words not saved, when Close all is picked, then one question names both, and Escape leaves everything open.
  - e. Given 30 kept files in a panel of 440 px, then the shown entry is in view, the row's end reads 30, and the list it opens finds one by a part of its name.
  - f. Given a held Delete on an entry, then one closes (COMPONENT-PRESS-01).
  - g. Given 100 files and 30 terminals open and one file more pressed, then the file not shown for the longest is gone from the row, and no terminal has ended.
  - h. Given a half-written comment on a pull request whose entry is closed, then no question comes, and the words stand in it when it opens again.
- **Test hooks:** `data-tb="panel.open"` with `data-tb-tab`; `data-tb="panel.openItem"` with `data-tb-kind="start|file|pull|new-pull|issue|commit|stash|page|terminal|conversation"`, `data-tb-id`, `data-tb-state="shown|idle"`, `data-tb-glance`, `data-tb-unsaved` and `data-tb-gone`, and `data-tb-script` for an action's terminal; `data-tb="panel.openClose"`; `data-tb="panel.openAll"` with `data-tb-count`; `data-tb="panel.openMenu"`.
- **Sources:** `ui/src/components/RightPanel.jsx:5`; `ui/src/components/WorkspacePanel.jsx:150-153`, `:268`; COMPONENT-MENU-01; COMPONENT-PRESS-01; LEDGER-PANEL-140.

### PANEL-WAYS-01 What opens what

- **Milestone:** M4.
- **What the person sees:** a thing opens in its one place, wherever its name stands.

  | A press on | Opens |
  |---|---|
  | A file's name, in a reply, a step, the changes, an output, the terminal, the log, a pull request | Files, at its line, in the glance place (FILES-OPEN-01) |
  | "See the change" at a step that changed files | Diff on that step |
  | "3 files changed" under a reply, its "Open in Diff" | Diff on that turn |
  | "Changed" in Overview, `diffToggle` | Diff on what it was left on; the first time in a thread, the last turn that changed something (DIFF-SCOPE-01) |
  | The branch in the header, `source` | Git, at its start |
  | A pull request's number, chip or link; an issue; a commit's ID | Git, with it open |
  | A web address | the person's browser, or a new page in Browser, as `browser.links` says (CONV-LINKS-01) |
  | The address of a web server of this computer | Browser |
  | "In the background" at the thread's end, a command that runs on | Work, at In the background |
  | The goal's line, `/goal` alone, `goal` | Work, at Goal |
  | "Waiting for 2 helpers", a helper's step | Work, at that helper; its Open shows its conversation |
  | The checks' line of a turn | Work, at Checks |
  | "Trebell context, 14 files" | Log, at what the agent was given (PANEL-GIVEN-01) |
  | "What happened" at an error's line | Log, at that moment (PANEL-LOG-01) |
  | A chip in a message, sent or not | where it came from: the lines in the file, the change, the words in the reply, the page, the terminal |
  | A thread's name | that thread in the main column |
  | The tab's command, by key or palette | the tab, with the keyboard where its work starts: the field that finds a file in Files, the address line in Browser, else the tab's start |

  By itself the panel opens for two things only, which the person asked for before: the page of a project action (TERMINAL-ACTIONS-01), and what a turn did, while "Show what a turn changed when it ends" is on. That setting, `general.openResult`, is off as it comes. With it on, a turn that ended with changed files brings up Diff on that turn, and one that made a pull request brings up Git with it. What the person closes after it came up by itself stays closed for that turn.
- **States:** opened by a press / by a key or the palette / by itself / closed again after that.
- **Data:** the setting `nextUi.openResult`, `true` or `false`; a turn's `changes` (WIRE-CHANGES-01); a pull request the turn made (SIDEBAR-LINKS-01). As the 09 tables have it: `general.openResult`, "Show what a turn changed when it ends", a switch, Off, `nextUi.openResult`, Place More, found by diff, changes, result, open, automatically.
- **Rules:**
  - Opening something never moves the row being read in the conversation (LAYOUT-SHELL-01).
  - A press with the mouse leaves the keyboard where it was. Enter, a key and the palette take it into the panel, and closing gives it back (LAYOUT-PANEL-01).
  - `diffToggle` and `previewToggle` close the panel when their tab is the one shown. The other commands put the keyboard at that tab's start again.
  - The result of a turn never takes the place of something the person has open. It comes up only while the panel is closed, or shows Overview, or Diff with nothing typed in it, in the thread that is shown, in a window wide enough for the docked panel. Everywhere else the tab's mark says it (PANEL-TABS-01). It moves neither the keyboard nor the conversation.
  - Of changes and a pull request in one turn, the pull request comes up.
  - A turn that was stopped or failed brings up nothing by itself. A helper's turn and a turn in another thread never do.
- **Checks:**
  - a. Given the setting off and a turn that changes 3 files, then the panel stays as it was; given it on and the panel closed, then Diff shows that turn when it ends, with the keyboard still in the message box and the conversation where it was.
  - b. Given Diff that came up by itself and was closed, when a late word on that turn's changes comes, then it stays closed; the next turn that changes files brings it up again.
  - c. Given the setting on and a file open in Files, when a turn ends with changes, then the file stays and Diff's tab carries the count.
  - d. Given Diff shown, when the person presses Mod+D, then the panel closes and the keyboard is where it was before; pressed again, Diff is back at its place.
  - e. Given a step's file pressed with the mouse, then the file shows and the keyboard is where it was; opened with Enter, the keyboard is in the file.
  - f. Given a window 860 px wide with the setting on, then the result of a turn opens nothing over the conversation.
- **Test hooks:** `data-tb="layout.panel"` with `data-tb-opened="person|itself"`; `data-tb="settings.row"` with `data-tb-setting="general.openResult"`.
- **Sources:** `ui/src/App.jsx:5006`; `ui/src/keybindings.js:25-35`; LAYOUT-PANEL-01; CONV-CHANGES-01; SETTINGS-ROW-01.

### PANEL-MEMORY-01 What the panel remembers

- **Milestone:** M4.
- **What the person sees:** going to another thread and back finds the panel as it was left: the tab, the open files and pages, the place in the changes.

  | What | For | Kept |
  |---|---|---|
  | Open or closed, docked or full width | the window | as LAYOUT-PANEL-01 says; a new window starts from the one used last |
  | The panel's width | all threads alike | LAYOUT-SIZE-01 |
  | The tab shown; what is open in each tab, in its order, and which of it shows; the place in each; what Diff shows, its filter and its folds; the folders open in the tree; the view of Log | each thread, and each project for the start screen | for the 200 shown last, 60 days after each was shown last; gone with the thread |
  | Words typed and not saved or sent | the thing they are about | over a reload and a restart, until they are saved, sent or dropped on purpose |
  | How things are drawn: wrapped lines, side by side, spaces, tree or list, Overview's lines | all threads | until changed, in the settings (`nextUi`) |
  | What was closed last | the thread | the last 20, while the window is open |

  A thread shown for the first time keeps the tab the window shows, when that tab can serve it, else it opens on Overview. So a person goes through several threads on Diff.

  Words that wait are words about a thing: an edit of a file, a commit message, a remark, a comment, a review, the goal's fields. When there is no more room for them the field says, under it, "Not kept for a restart: this browser has no more room.", with "What waits here", a list of everything that waits, what each is about and since when, to open it or to drop it. The words themselves stay in the field.
- **States:** per thread: never shown / kept / forgotten. Words: saved in the browser / waiting to be (at most 300 ms) / not kept, for want of room.
- **Data:** what the window has today: `{state, tab}` in session storage under `trebell-next:panel` (`ui-next/src/store/store.ts:271-273`, `:342-344`). In step 4 session storage keeps this window's `{"state","tab"}`, and local storage under the same name holds the rest:

  ```
  trebell-next:panel = {"v":2,"last":{"state":"docked","tab":"diff"},
    "threads":{"th-41":{"atMs":1766550000000,"tab":"files","seenTurn":"tu-8",
      "open":{"files":[{"kind":"file","path":"src/parser.js","line":118},{"kind":"file","path":"README.md","glance":true}]},"shown":{"files":1},
      "diff":{"what":"turn","turnId":null,"at":["src/parser.js",42],"folded":["package-lock.json"],"sorts":["code","docs"]},
      "folders":["src","src/lib"],"log":"happened"}},
    "projects":{"local|H:/work/parser":{"atMs":1766540000000,"tab":"files"}}}
  ```

  A `turnId` of null is the last turn. `shown` counts the row's first entry as 0. The record of a thread and of a project may also hold `git`, `{"parts":{"changes":true,"pulls":false},"commitWay":"push","draft":false}`: which parts of Git are open, and how the last commit and the last pull request went (GIT-TAB-01, GIT-COMMIT-01, GIT-MAKE-01). In a project with several repositories `git` also has `repository`, the one Git shows (PROJECT-REPOS-01). It may also hold `work`, `{"open":{"checks":false},"seenChecks":"vr-31"}`: which parts of Work the person folded or opened, and the last failed check they looked at (AGENTS-TAB-01). Words that wait are in the browser's database (IndexedDB) of the name `trebell-next:typed`, one record for each thing:

  ```
  {"about":"file|local|H:/work/parser|src/parser.js","text":"…","from":{"version":"9b1c…","text":"…"},"atMs":1766550000000}
  {"about":"remark|th-41|src/parser.js|after|118-120","text":"Count from the start of the line","atMs":1766550000000}
  ```

  | `about` begins with | Words of | Item |
  |---|---|---|
  | `file`, then environment, folder and path | an edit, with the version and the text it began from | FILES-EDIT-01 |
  | `remark`, then thread, path, side and lines | a remark that is not added yet | DIFF-REMARK-01 |
  | `commit`, then environment and folder | a commit message | GIT-COMMIT-01 |
  | `pull`, `comment`, `review`, then the pull request or issue | title and text, a comment, a review | GIT-MAKE-01, GIT-REVIEW-01, GIT-ISSUES-01 |
  | `new-pull`, then environment, folder and branch | the form of a new pull request | GIT-MAKE-01 |
  | `merge`, then the pull request | the changed message of its merge | GIT-MERGE-01 |
  | `page`, then the page and the part | what is written at a part of a page | BROWSER-POINT-01 |
  | `project`, then the project and the field, or `new` or `clone` | a name or a note that is not saved; the form of a new project, of a clone, whose address is left out while a password stands in it | PROJECT-PAGE-01, PROJECT-LOOK-01, PROJECT-NEW-01, PROJECT-CLONE-01 |
  | `action` or `hook`, then the project and the action or the hook, or `new` | the form of one | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
  | `environment`, then the environment, or `new` | the form of a linked computer | PROJECT-ENV-01 |
  | `goal`, then the thread | the goal's fields | GOAL-EDIT-01 |
  | `helper`, then the thread | the form of a helper | AGENTS-GIVE-01 |
  | `task`, then the task, or `new` with the thread or the project | the form of a task on the timetable | SCHEDULE-TASK-01 |
  | `answer`, then the thread and the item or the request | what was picked, written and attached in a card that waits, but for a part marked `secret` | REQUEST-ANSWER-01 |
  | `drawing`, then the draft and the picture | the marks on a picture, until its message is sent | COMPOSER-DRAW-01 |
  | `queue`, then thread and message | the change of a queued message, and the draft that waits beside it | COMPOSER-QUEUE-01 |
  | `recipe`, then the recipe | the form of a recipe | COMPOSER-RECIPE-01 |

  A chapter may add a kind of its own in the same form. The draft in the message box is not one of these: it is COMPOSER-DRAFT-01's. The classic keeps an edit in the window alone, so a reload loses it (`ui/src/components/WorkspacePanel.jsx:152`).
- **Rules:**
  - Words are kept 300 ms after the last key, and at once when the window hides, reloads or closes.
  - One record holds up to 5 MB, room for an edit of the largest file with the text it began from, and all of them together 100 MB. The oldest never goes by itself to make room.
  - `trebell-next:panel` takes 512 KB of local storage at most, so that the drafts beside it always find room (WIRE-COEXIST-01): over that the thread shown the longest ago goes first. It is written half a second after the last change, and at once when the window hides. The window reads it anew before it writes and changes only the threads it showed itself, so that two windows undo nothing of each other's.
  - Nothing typed goes to the server before it is saved or sent.
  - Two windows share what waits about one thing: the window without the keyboard follows the other within a second.
  - Words about a thread go when it is deleted. Words about a file stay when the file, its folder or its worktree is gone, and the file's entry says so.
  - "What waits here" lists them newest first with the first line of each. Open goes to the thing. Drop asks first (FILES-EDIT-01's question).
  - What is gone when it shows again says so in its place and offers Close: a deleted file, a pull request that cannot be read, a page.
  - A thread keeps at most 100 open files and as many things in Git (PANEL-OPEN-01), 500 open folders and 200 folds. The oldest go first.
  - No file's contents are in `trebell-next:panel`, and no page's contents anywhere: a page keeps its address, or its path when it is a page of the folder, its profile and its size.
  - A record that cannot be read counts as none, and never stops the panel from opening.
  - Closed with the panel on Browser and opened by the header's button or by Mod+Alt+B, the panel is on Browser again (LEDGER-PANEL-125).
- **Checks:**
  - a. Given thread A with Files on `src/parser.js` at line 118 and thread B on Diff, when the person goes to B and back to A, also after a reload, then A shows `src/parser.js` at line 118 and the folders that were open.
  - b. Given the window on Diff and a thread never shown before, then it opens on Diff; given a General chat never shown before, then on Overview.
  - c. Given 40 words typed into a file and the window reloaded 400 ms later, then the file's entry has its dot and the editor holds the words.
  - d. Given a database that refuses with "quota exceeded", when the person goes on typing, then the line stands under the field, the words stay in it, and "What waits here" lists the others.
  - e. Given the panel pulled to 620 px in one thread, then it is 620 px wide in every other.
  - f. Given a thread deleted, then neither storage names it any more; given a thread not shown for 61 days, then its panel starts anew and its unsent words are still there.
  - g. Given the panel closed on Browser, when Mod+Alt+B is pressed, then it opens on Browser (LEDGER-PANEL-125).
  - h. Given 200 threads with 100 files and 500 open folders each, then `trebell-next:panel` stays under 512 KB and a draft is still kept; given two windows on two threads, then each thread's panel is as its own window left it.
  - i. Given a file of 1.9 MB edited at its end, then the edit is there after a reload.
- **Test hooks:** the e2e suite reads both storages and the database; `data-tb="panel.notKept"`, `data-tb="panel.waiting"`, `data-tb="panel.waitingItem"` with `data-tb-about`.
- **Sources:** `ui-next/src/store/store.ts:271-273`, `:342-344`; `ui/src/components/WorkspacePanel.jsx:150-153`, `:223-228`; `ui/src/App.jsx:1488`; WIRE-COEXIST-01; LAYOUT-SIZE-01; LEDGER-PANEL-125, LEDGER-PANEL-11.

### PANEL-ROOM-01 Room: width, full width, and a list with what is opened from it

- **Milestone:** M4.
- **What the person sees:** docked, the panel is 340 to 820 px wide, 440 as it comes. At full width it takes the main column's room, and the conversation waits behind it (LAYOUT-PANEL-01).

  Files, Diff, Git, Work and the pages share one way to show **a list and what is opened from it**:

  | Room | How they stand |
  |---|---|
  | 600 px and more | side by side: the list 240 px wide as it comes, 160 px at least, and never so wide that less than 320 px is left for the opened thing |
  | under 600 px | one at a time: the opened thing takes the whole place, and the row's first entry leads back to the list, where it was |

  Side by side a border between the two can be pulled, and "Hide the list" at its foot puts the list away while the person reads; "Show the list" in the same place brings it back.

  In a window 900 px wide or narrower the panel is the overlay of LAYOUT-NARROW-01, with the same tabs and rows. Under 520 px of window width it takes the whole width.
- **States:** side by side / one at a time, on the list or on the opened thing / the list put away. The border: idle / pulled / with the keyboard.
- **Data:** the docked width (LAYOUT-SIZE-01); the list's, `panelList` `{"width":240,"hidden":["diff"]}` in `trebell-next:layout`, one width for all tabs and threads, and by tab whether it is put away; the classic's fixed shares (`ui/src/styles/inspector.css:200`, `:313`).
- **Rules:**
  - The room counted is the panel's own width, not the window's: a panel pulled over 600 px changes at that moment, and the opened thing keeps the line at its top.
  - The border is LAYOUT-RESIZE-01's handle, also by keyboard: 16 px, 64 px with Shift, Home and End. It shows only where both stand.
  - A stored width that does not fit is shown smaller and kept.
  - With nothing opened the list has the whole place.
  - In the overlay Escape takes away what is open inside first (a menu, a picker, the find bar, a question), then the overlay, and the keyboard goes back to where it was.
  - The head of a view never wraps: what does not fit goes into its menu, the last button first, and its name is cut last. Chips wrap onto a second line, and a row keeps its name and its first number. This is all that changes at 480 px of window width, where the panel is 480 px wide, but where an item says more.
  - Nothing in the panel makes the page scroll sideways. What is wider than its place (a table, code that is not wrapped, a diff side by side) scrolls inside itself.
- **Checks:**
  - a. Given the panel at 700 px with a file open, then the tree is 240 px wide beside it; pulled to 560 px, then the file alone shows with the same line at its top, and All files leads back to the tree at its scroll.
  - b. Given the border pulled to 300 px in Files, then Git's list is 300 px wide too.
  - c. Given the list put away in Diff and the window reloaded, then it is away in Diff and there in Files.
  - d. Given a 480 px window, when the panel opens, then it is 480 px wide, the seven tabs, Close and the row fit, and Escape closes the find bar first and then the panel.
  - e. Given a 1280 px window with the panel at its widest, then every tab is inside the window, nothing overlaps (LEDGER-PANEL-126), and a list still stands beside what is opened from it.
- **Test hooks:** `data-tb="panel.split"` with `data-tb-state="beside|list|opened"` and `data-tb-list="shown|hidden"`; `data-tb="layout.resizer"` with `data-tb-pane="list"`; `data-tb="panel.listToggle"`.
- **Sources:** `ui/src/styles/inspector.css:200`, `:313`; `ui-next/src/shell/sizes.ts:15-42`; LAYOUT-SIZE-01; LAYOUT-RESIZE-01; LAYOUT-NARROW-01; LEDGER-PANEL-126.

### PANEL-LIST-01 A list with a filter

- **Milestone:** M4.
- **What the person sees:** every list of the panel and of the pages works the same. From the top: a field that narrows the list as the person types; chips for the filters the list has, each showing what it lets through; a line with the count ("214 files", or "12 of 214 files" while something narrows it) and, where the list can be sorted, by what; then the rows.

  What was typed stands out in each row that is left. With no match the place reads "Nothing here matches “{words}”." with "Clear", which takes away the words and the chips and puts the keyboard into the field.

  A list that comes in pieces has "Show more" at its end, with how many are left ("Show more, 380 left"). It loads the next piece too when the person scrolls there.
- **States:** empty by itself (its chapter's words) / whole / narrowed / nothing matches / reading more / could not read more, with Retry at that place.
- **Data:** none of its own: each chapter names its rows, its filters, its orders and what its field looks at. The rows are drawn by the new UI's list (`ui-next/src/list/VirtualList.tsx`).
- **Rules:**
  - A list of 8 rows or fewer that nothing narrows shows neither field nor count. Files, the pages and the lists of pull requests and issues always have their field.
  - Where the window holds the whole list it narrows it itself, within one frame. Where it holds a part, the words go to the server 150 ms after the last key, and a late answer for older words is dropped. A list never narrows a part of itself without saying so.
  - Words match a part of a name in any case, and two words both have to match, in any order.
  - A filter that is on is a filled chip. "Clear" at the end of the chips takes all of them away once one is on.
  - The rows are one stop for Tab: ArrowDown and ArrowUp move, PageDown and PageUp go by the height of the list, Home and End to its ends, Enter opens, Space ticks where the rows have ticks, Shift+F10 opens the row's menu. ArrowDown in the field goes to the first row, and ArrowUp on the first row back to it. Escape in the field empties it, and does no more than that while it holds words.
  - The row that has the keyboard keeps it while the list changes under it. Once that row is gone, the one in its place has it.
  - Rows near the view are drawn, whatever the count (PERF-P11). The list keeps its place when rows come above it.
  - A change of the count by what the person typed is read out once they rest for a second: "12 files".
  - What a list left out, because it is too long or was not looked at, stands named at its end (DIFF-FILES-01, FILES-SEARCH-01), so that a short list never looks whole when it is not.
- **Checks:**
  - a. Given 214 rows and "off par" typed, then rows with both "off" and "par" in them are left, the line reads "3 of 214 files", and the parts typed stand out.
  - b. Given words that match nothing, then the sentence names them, and Clear shows all 214 with the keyboard in the field, also when Enter is held (LEDGER-PANEL-121's rule for every list).
  - c. Given a list of 20,000 rows, then at most 80 rows are in the page, End shows the last within 100 ms, and no task on the main thread takes over 50 ms while it is scrolled.
  - d. Given the keyboard on the fifth row, when the server's push removes it, then the keyboard is on the row now in its place.
  - e. Given a list that holds 500 of 900 rows, when the person types, then one request goes with the words, and an answer to older words that comes later changes nothing.
  - f. Given 6 rows, then no field shows.
- **Test hooks:** `data-tb="panel.list"` with `data-tb-list` (its chapter's name for it) and `data-tb-state="whole|narrowed|none|empty|reading|failed"`; `data-tb="panel.listField"`, `data-tb="panel.listChip"` with `data-tb-value` and `aria-pressed`, `data-tb="panel.listCount"` with `data-tb-count`, `data-tb="panel.listSort"`, `data-tb="panel.listClear"`, `data-tb="panel.listMore"`; each row is its chapter's.
- **Sources:** `ui-next/src/list/VirtualList.tsx`; `ui/src/workspace-view-window.js:1-20`; `ui/src/components/RuntimeTrace.jsx:60-62`; SETTINGS-ERROR-01; LEDGER-PANEL-121.

### PANEL-FAIL-01 Reading and failing in the panel

- **Milestone:** M4.
- **What the person sees:** SETTINGS-ERROR-01's way holds here too. Nothing shows for the first 200 ms of a read, then one still line that names it ("Reading the changes"). From 10 s on it has a clock, "This takes longer than usual" and Cancel. What was read before stands at once and is read again behind it.

  A read that fails leaves what was there, with a line over it: what failed, why, "This is from 14:02." and Retry. With nothing there yet the same stands in the content's place. An action that fails says so under its own control, and what the person typed or picked stays.

  When a tab breaks while it draws, its place reads "This tab stopped working." with "Load it again" and "Copy error". The rest of the window goes on.
- **States:** not read / reading / reading for long / read / read again behind / failed, with or without something from before / cancelled / broken.
- **Data:** the server's reason comes with each answer (`error`), in words for the person; the classic's rules for joining them (`ui/src/inspector-labels.js:6-24`).
- **Rules:**
  - A failure says the action first and the reason after it, each a sentence: "Could not save parser.js. The disk is full." A reason that already names what failed stands alone, so nothing is said twice. A reason without an end gets its full stop, and one that ends in a quote or a bracket keeps it (LEDGER-PANEL-139).
  - The panel never shows a system's own code (`EPERM`, `ENOENT`), a full path of Trebell Code's, or an HTTP number by itself.
  - An error is announced once. It goes with the next try, with a later success, or when the thing it was about is gone.
  - A read that is behind never empties what shows: no list blinks, scrolls or loses its picked row.
  - Two answers to one question: the later question counts, whatever comes first.
  - Cancel ends the read on the server too. What was there stays, and Retry reads.
  - A refusal by one of the reasons of PANEL-TABS-01 is not an error: the control is off, with that reason.
  - After a reconnect the shown tab reads once, and nothing says so unless it fails.
  - "Copy error" copies what LAYOUT-ERROR-01's report holds. "Load it again" draws the tab from what is kept. Broken twice within 10 s it offers to reload Trebell Code instead (RECOVERY-WINDOW-01).
- **Checks:**
  - a. Given Diff with 5 files, when the next read answers 500 with "index.lock is held", then the 5 files stay, the line reads "Could not read the changes again. index.lock is held." with the time and Retry, and a screen reader hears it once.
  - b. Given a reason "Could not open notes.txt: it is gone", then that sentence stands alone.
  - c. Given a read that takes 12 s, then the still line shows at 200 ms, a clock at 10 s, and Cancel leaves what was there.
  - d. Given a tab whose drawing throws, then the other tabs and the conversation go on, and "Load it again" shows the tab with its place.
  - e. Given two reads of one list whose answers come in the other order, then the later one's stays.
- **Test hooks:** `data-tb="panel.reading"` with `data-tb-clock` from 10 s on; `data-tb="panel.readFailed"` with `data-tb="panel.retry"`; `data-tb="panel.cancelRead"`; `data-tb="panel.actionFailed"`; `data-tb="panel.broken"` with `data-tb="panel.loadAgain"`; `settings.readAt`.
- **Sources:** `ui/src/inspector-labels.js:4-24`; `ui/src/components/WorkspacePanel.jsx:212-222`, `:329`; SETTINGS-ERROR-01; LAYOUT-ERROR-01; LAYOUT-ERROR-03; LEDGER-PANEL-139, LEDGER-PANEL-2, LEDGER-PANEL-16.

## Overview

### PANEL-OVERVIEW-01 The thread at a glance

- **Milestone:** M4.
- **What the person sees:** short lines that say where the thread stands, one under the other. A line shows only while it has something to say, always in this order, and a press on it leads to its place. What a line says is defined by the item named.

  | Line | `data-tb-line` | Says | From | Leads to |
  |---|---|---|---|---|
  | Waits for you | `waits` | what waits, also in a helper | REQUEST-PLACE-01 | the card |
  | Goal | `goal` | its words and its state | GOAL-FOLLOW-01 | Work |
  | Plan | `plan` | "2 of 5 done" and the step at hand | CONV-PLAN-01 | the plan in the conversation |
  | Changed | `changed` | "5 files", "+120 −31", of the last turn that changed something | DIFF-SCOPE-01 | Diff |
  | Folder | `folder` | the project, the folder, the branch, whether it is a worktree, how far it is from its upstream | GIT-TAB-01 | Git |
  | Pull requests and issues | `pulls` | each on the line of GIT-NEXT-01, with the button for its next step | SIDEBAR-LINKS-01 | Git |
  | Helpers | `helpers` | "2 at work, 1 done" | AGENTS-LIST-01 | Work |
  | Runs | `runs` | web servers with their address, then commands | BROWSER-SERVERS-01, AGENTS-BACKGROUND-01 | Browser, Work |
  | Timetable | `timetable` | the next run | SCHEDULE-TASK-01 | Work |
  | Related | `related` | the thread it came from, its forks | CONV-FORK-01 | that thread |
  | Left of the plan | `left` | the limits behind this thread | this item | Usage |
  | Servers and skills | `connections` | what this thread's agent gets | CONNECT-SCOPE-01 | opens in its place |

  A line is a mark, its name in quiet text, its words, and at its end at most one button. A line of several things (pull requests, what runs, forks, limits) shows three of them under each other, then "2 more", which opens the rest in place.

  **Left of the plan** shows up to three limits of the account this thread runs on, each with its name, its bar, its share and when it starts anew, as USAGE-LEFT-01 and USAGE-PACE-01 draw them, and "Nothing is left until 17:20." once a limit is used up. `/limits` in the message box opens Overview at this line and marks it. For a thread on an API key it then says "This thread runs on an API key, which has no plan.", with "Open Usage"; for a harness that does not say what is left, "{harness} does not say what is left.", with its maker's page where there is one.

  **Choose lines**, at the foot, opens a small card with every line, each with a tick and a grip: a line without its tick stays away, and a pulled one takes its new place. "As it came" puts all of them back.
- **States:** on a thread / on the start screen, with Folder, Left of the plan and Servers and skills alone / nothing to say yet, which leaves Servers and skills. Each line: away / shown / could not be read, with Retry in its place. Left of the plan: reading / its numbers / its numbers from before / used up / without numbers.
- **Data:** the thread's record and the pushes its items name; this tab reads nothing they do not. Left of the plan: the account of `GET /api/usage/limits` whose `profiles` holds the thread's `runtimeInstanceId`, and its pushes (S3-70, WIRE-USAGE-02); for a thread without an account there, its entry in `without`. The lines the person chose: `nextUi.overview`, `{"order":["waits","changed","goal"],"hidden":["timetable"]}`. In the classic these facts stand in the header and in Runtime (`ui/src/components/RuntimeSurface.jsx:22-37`), and the limits on its Usage page alone.
- **Rules:**
  - No line ever reads 0, "none" or "not known": it stays away instead. Nothing here is worked out by the window.
  - "Waits for you" and a limit that is used up show even when their line was taken away, for as long as they hold.
  - A line that `order` does not name takes its usual place after the one before it, so a line that comes with a later version shows. A name that is no line is left alone.
  - While the pointer or the keyboard is on a line, no line is put in or taken out above it. It happens once they have left.
  - The grips work by keyboard: with the keyboard on a line in the card, Alt+ArrowUp and Alt+ArrowDown move it, and Space ticks it. The new place is read out.
  - Overview answers a press within 100 ms from what the window holds. Shown for a thread, it asks at most three requests, and none again until something it shows has changed.
  - The harness that is not ready is told of by the notices lane and in Log (PANEL-HARNESS-01), and the computer's memory and disk on the page Running (AGENTS-RUNNING-01).
  - At 480 px a line keeps its name and its button, and its words are cut, whole in the tooltip.
- **Checks:**
  - a. Given a thread with a goal, a plan at 2 of 5, 5 changed files, one pull request and a running web server, then those five lines, Folder and Servers and skills show in the table's order, and no other.
  - b. Given a new thread in a General chat with nothing done, then there is no line Changed, Folder or Goal, and none reads 0.
  - c. Given an approval that waits in a helper, then "Waits for you" stands first and names the helper, and a press on it brings the card into view, also with that line taken away by the person.
  - d. Given Plan pulled over Goal and Timetable without its tick, then every thread shows Plan before Goal, also in another window and after a restart; "As it came" brings the first order back, and `nextUi.overview` is gone.
  - e. Given a Codex thread of the profile Work with 35% of its 5 hours left, then the line reads "5-hour limit" with "35% left" and its reset, and not the limits of Codex's other profile.
  - f. Given Trebell Native on a key, then there is no line Left of the plan; given `/limits` sent there, then Overview shows with the sentence about the key and "Open Usage".
  - g. Given the pointer on Folder and an approval that comes, then Folder stays under the pointer until it leaves, and "Waits for you" stands then.
  - h. Given Overview open on a thread at rest, then no request leaves for 10 s (PERF-P6).
- **Test hooks:** `data-tb="panel.overview"` with `data-tb-state="thread|start"`; `data-tb="panel.line"` with `data-tb-line` and `data-tb-state="shown|failed"`; `data-tb="panel.lineMore"`; `data-tb="panel.limit"` with `data-tb-limit`, `data-tb-used` and `data-tb-tone`; `data-tb="panel.chooseLines"`, `data-tb="panel.lineChoice"` with `data-tb-line` and `aria-checked`, `data-tb="panel.linesAsItCame"`; `panel.connections`.
- **Sources:** `ui/src/components/RuntimeSurface.jsx:22-62`; `ui-next/src/shell/RightPanel.tsx:80-82`; USAGE-LEFT-01; USAGE-PACE-01; CONNECT-SCOPE-01; PERF-P6; LEDGER-PANEL-166, LEDGER-PANEL-179.

## Log

### PANEL-GIVEN-01 What the agent was given

- **Milestone:** M4.
- **What the person sees:** Log's view "Given". Before a message goes, Trebell Code looks through the project and sends the files and instructions that fit it along. This view shows what went with the last message, or with the one that was pressed ("Trebell context, 14 files" at a turn).

  Its head reads "With “Fix the offsets in the parser”, 14:02", then "14 files, about 3.2k tokens", then how it went: "Sent beside the message." for Codex, "Sent in front of the message." for the others. Under it, in one line, the room there was: "Up to 5.2k tokens and 20 files, as this is an ordinary task."

  Then the files that were chosen, the likeliest first. Each has its path, which opens it, how likely it is to matter ("Most likely", "Likely", "Related"), why it was chosen, up to six of the names it defines, each of which opens its line, and what it took ("about 240 tokens").

  "The exact text", folded, holds what was sent, word for word, in two blocks with Copy: "Instructions of the project", which the agent follows, and "What stands in the files", which it takes as data and not as instructions. A text from an older Trebell Code, which kept the two together, is one block: "From an older Trebell Code. Taken as data."

  Last, "Looked through 812 files." and, for any harness but Trebell Native, "{harness} may add something of its own, which Trebell Code cannot see."

  Two lines can stand over all of it, and stay in view while the rest scrolls:

  | When | Words |
  |---|---|
  | the project could not be looked through for the last message | Nothing could be put together for your last message. {reason} What stands below went with the one before. |
  | it was left out to keep room | Your last message went without it, to leave room for the answer. Only {left} tokens were left, and {kept} are kept for the answer. What stands below went with the one before. |
- **States:** reading / read / nothing was given yet / the thread has no project / kept no more (an old turn) / with one or both lines / could not be read.
- **Data:** the last message's is in the thread's record (`GET /api/thread-meta?threadId=`, `src/gui-server.mjs:3165-3171`): `trebellContext`, `trebellContextError` and `trebellContextPressure`, written as each message goes (`src/turn-submit.mjs:382-411`); how it is chosen and measured (`src/context-engine.mjs:1016-1027`, `:1092-1131`, `:1327-1389`); the step it leaves in its turn, with the numbers alone (`trebellContextItem`, `src/agent-relay.mjs:502-508`).

  S4-22 keeps the text of each of the last 20 messages of a thread, 256 KB each at most, in a table of its own beside the thread, gone with the thread and by Storage's rule for old steps:

  ```
  → GET /api/context/given?threadId=th-41&turnId=tu-8
  ← {"threadId":"th-41","turnId":"tu-8","atMs":1766550000000,"words":"Fix the offsets in the parser","kept":true,
     "delivery":"promptPreamble","tokenEstimate":3180,"budget":{"mode":"normal","maxTokens":5200,"maxFiles":20},
     "items":[{"path":"src/parser.js","score":212.4,"reasons":["path matches task: parser","currently changed in Git"],"symbols":[{"name":"offsets","kind":"function","line":118}],"tokenEstimate":240}],
     "instructionInjection":"…","untrustedInjection":"…","stats":{"filesIndexed":812,"graphEdges":4120},"last":{"problem":null,"skipped":null}}
  ← {"threadId":"th-41","turnId":"tu-1","kept":false,"files":14,"tokens":3180}
  ```

  Without `turnId` it answers for the last message, from the record where the table has none yet. `last` holds the two lines above: `problem`, `{"message","atMs"}`, and `skipped`, `{"remainingTokens","reserveTokens"}`.

  The words of a reason, by how the server's begins (they are part of what the agent reads, so they stay as they are there):

  | The server's | Reads |
  |---|---|
  | explicitly attached or focused | You named it. |
  | currently changed in Git | It has changes that are not committed. |
  | path matches task: … | Your words are in its name: … |
  | defines task-related symbol: … | It defines what your words name: … |
  | contains task terms: … | Your words stand in it: … |
  | test file | It is a test. |
  | structurally central in repository graph | Many files rest on it. |
  | any other | as it came |

  The room, by `budget.mode`: `focused` "as this is a short task", `normal` "as this is an ordinary task", `broad` "as this task reaches across many files", `balanced`, `tight` and `critical` "as the thread is already 40%, 70% or 85% full".
- **Rules:**
  - "Most likely" is a file at 72% of the best one's score or more, "Likely" from 38% on, "Related" the rest (`scoreLabel`, `ui/src/components/ContextInspector.jsx:11-17`).
  - Both lines can stand at once, one under the other, and neither covers the other or the first file (LEDGER-PANEL-85).
  - The reason in the first line ends as a sentence before the next one begins (PANEL-FAIL-01, LEDGER-PANEL-87).
  - The text is shown as it was sent, never drawn as Markdown, and nothing in it can be pressed.
  - Nothing here changes what is sent. Trebell Native gets the short form of it (`repositoryContextSeed`, `src/context-provenance.mjs:41-71`), which names the first 8 files at most. The others then stand under "Chosen as well, and not named to the agent". The head's numbers are those of the step in the turn.
  - With a message sent while the view shows the last one, the view moves on to the new one; one that was opened for a turn stays.
  - A General chat reads "This chat has no project, so nothing is put together for it."
- **Checks:**
  - a. Given a message that went with 14 files, then the view shows 14 rows in the order of their score, the head's numbers are the step's, and "The exact text" equals what was sent, its instructions apart from the rest.
  - b. Given a next message for which the project could not be read, with "git is not on PATH", then the first line gives that reason as a sentence and the 14 files stay under it.
  - c. Given a message that went without it with 3,200 tokens left and 16,000 kept, then the second line names both numbers; with both lines there and the list scrolled to its end, both can be read (LEDGER-PANEL-85).
  - d. Given an entry with `injection` alone, then one block reads "From an older Trebell Code. Taken as data." (LEDGER-PANEL-178).
  - e. Given "Trebell context, 9 files" pressed at a turn 3 messages back, then the view names that message and its 9 files; given one 30 messages back, then it says that the text is not kept any more, with its 9 files and its tokens as numbers.
  - f. Given a Codex thread, then the head says "Sent beside the message."
  - g. Given a Trebell Native message for which 14 files were chosen, then 8 stand first and 6 under that line, and "The exact text" names the 8 alone.
- **Test hooks:** `data-tb="log.given"` with `data-tb-turn-id` and `data-tb-state="reading|read|none|no-project|gone|failed"`; `data-tb="log.givenNote"` with `data-tb-why="failed|room"`; `data-tb="log.givenFile"` with `data-tb-path` and `data-tb-rank="most|likely|related"`; `data-tb="log.givenSymbol"`; `data-tb="log.givenRest"` (the line over the files not named to the agent); `data-tb="log.givenText"` with `data-tb-block="instructions|data|older"`; schema `contextGiven`.
- **Sources:** `ui/src/components/ContextInspector.jsx:5-17`, `:176-236`; `src/turn-submit.mjs:379-412`; `src/context-provenance.mjs:41-99`; CONV-NOTICE-01; LEDGER-PANEL-85, LEDGER-PANEL-87, LEDGER-PANEL-165, LEDGER-PANEL-178.

### PANEL-LOG-01 What happened

- **Milestone:** M4.
- **What the person sees:** Log is for finding out why something went as it did. A switch at its top has four views, and it opens on the one left last in this thread: **Happened** (this item), **Given** (PANEL-GIVEN-01), **Harness** (PANEL-HARNESS-01) and **Map** (PANEL-MAP-01).

  Happened lists what Trebell Code noted of this thread, the newest first, under a head for each turn: "Turn of 14:02, 3m 4s, 18 steps, 1 failed". A row has its time, what happened in words, and how it ended where it did not end well. A press opens it in place: its own name, its harness and provider, and its details laid out as CONV-STEP-02 lays out data, with Copy.

  Four filters stand over the list (PANEL-LIST-01): **Turn** (all, or one), **Kinds**, **Time** (all, the last 15 minutes, the last hour, the last 24 hours) and "Only trouble". A thread that went on with another harness has a fifth, **Harness**.

  | Kind | Holds | From the journal's |
  |---|---|---|
  | Turns | a turn's start and end, the error it ended on, Stop, the queue, helpers, the goal, compacting | names `turn/…`, `thread/…`, `error` that does not go again; categories `turn`, `queue`, `goal`, `budget`, `delegation`, `context` |
  | Steps | each step's start and end, MCP servers, programs | names `item/…`; categories `tool`, `mcp`, `process` |
  | Model | each question to the model, its answer, each time it was asked again | category `model`; `error` that goes again |
  | Approvals | what the agent asked for, and what was decided | category `policy`; names `shared_tool.policy`, `shared_tool.confirmation_…` |
  | Files and Git | file checkpoints, Git's actions | categories `checkpoint`, `source-control` |
  | Checks | checks and project hooks | categories `verification`, `hook` |
  | Other | the rest | any other |

  A name goes before a category. The words of a row, by the event's name:

  | Name | Reads |
  |---|---|
  | `turn/start` | The message went to {harness} |
  | `turn/started`, `native.turn.started` | The turn began |
  | `turn/completed` | The turn ended; The turn failed; The turn was stopped (by its status) |
  | `turn/steer`, `native.steering.requested` | A message went into the turn |
  | `turn/interrupt` | Stop was pressed |
  | `item/started`, `item/completed` | the step's own words (CONV-STEP-01), then "began" or how it ended |
  | `native.tool.requested`, `shared_tool.started` | {tool} was called |
  | `native.tool.completed`, `shared_tool.completed`, `repository_tool.completed`, by its status `failed`, `uncertain`, any other | {tool} failed; {tool} did not answer; {tool} answered |
  | `native.model.requested`, `.completed`, `.retrying` | {model} was asked; {model} answered; {model} is asked again |
  | `error` | An error came; with `willRetry`, The request goes again |
  | `permission.requested` | The agent asks for approval: {action} |
  | `shared_tool.confirmation_requested` | The agent asks for approval: {action}, the action being the tool |
  | `policy.decision`, `shared_tool.policy`, by its status `allow`, `confirm`, `reject` | The access level allowed it; The access level asks you; The access level did not allow it |
  | `permission.resolved`, `shared_tool.confirmation_resolved`, by its status `accept`, `acceptForSession` or `accepted`, `decline`, `declined` or `cancel`, `withdrawn` | Approved; Not approved; Withdrawn |
  | `checkpoint.created`, `.skipped`, `.create_failed` | A file checkpoint was made; No file checkpoint was made; The file checkpoint failed |
  | `checkpoint.restored`, `.restore_undone` | The files went back to a checkpoint; Going back was undone |
  | `source_control.…` | Git: {action} |
  | `verification.planned`, `.completed`, `.skipped` | Checks were planned; Checks ended; No check was needed |
  | `verification.repair_started`, `.continuation_started` | The agent began to mend what failed; The agent began the next check |
  | `goal.budget_paused`, `goal.budget_blocked` | The goal stopped at its budget |
  | `goal.continuation_expired` | The goal was paused, as no turn went on with it |
  | `hook.started`, `hook.completed`, `hook.failed` | The project hook {name} began; ran; failed |
  | `delegation.started` | A helper began |
  | `queue.auto_start_failed` | A queued message could not start |
  | `agent.session.resume_fallback` | The agent's session was lost and began anew |
  | `thread/compacted`, `native.compaction.completed` | The thread was compacted |
  | `acp.message.dropped` | A message from {harness} was left out |
  | any other | its name in words (CONV-STEP-01), without `native` in front: `native.mcp.connection_failed` reads "MCP connection failed", `diagnostics.generated` "Diagnostics generated" |

  `{tool}` is the call's `namespace` and `name`, as `conv.step.tool` writes them.

  "What happened" at an error's line in the conversation opens this view with that turn alone, at the event nearest to the error, which is marked.
- **States:** reading / read / no event yet: "Nothing has happened in this thread yet." / the filters hide everything / reading older ones / could not be read again, with what was there / a write of the log failed.
- **Data:** the journal, which holds the newest 5,000 events or 8 MB of all threads, without the text that streams and with keys and tokens taken out (`src/event-journal.mjs:11-15`, `:85-117`, `:120-136`); its route (`GET /api/traces`, `src/gui-server.mjs:2970-2980`), which answers `journal.lastError` when a write failed.

  S4-23 adds to that route `kind` (one or several of `turns`, `steps`, `model`, `approvals`, `files`, `checks`, `other`, by the table above), `trouble=1` (a `status` of `failed`, `error`, `warning`, `blocked`, `uncertain` or `unsupported`), and `cursor`, so that events of the same millisecond are neither lost nor listed twice. Its answer gains `next` (the cursor of older ones, or null), `any` (whether the thread has an event at all) and `turns`, the turns the thread has events of, newest first, each with when it began, how long it took and how it ended (`durationMs` null and `status` `running` while it runs):

  ```
  → GET /api/traces?threadId=th-41&kind=other&kind=model&trouble=1&limit=100
  ← {"items":[{"id":"ev-9","at":1766550004000,"runtime":"cursor","provider":"cursor-default","threadId":"th-41","turnId":"tu-8","category":"protocol","name":"acp.message.dropped","status":"warning","data":{"method":"session/update","reason":"unknown update"}}],
     "next":null,"any":true,"turns":[{"id":"tu-8","atMs":1766549990000,"durationMs":184000,"status":"completed"}],"journal":{"records":4112,"lastError":null}}
  ```

  The steps of a turn's head are counted as its fold line counts them (CONV-FOLD-01). The head of an older turn, whose steps the window has not read, has its time and its duration alone.
- **Rules:**
  - Nothing polls. While the view shows a running turn, it reads what is new (`after` the newest it holds) when frames of that thread come, at most every 2 seconds, and once at the turn's end. In a window behind others it waits until the window is looked at.
  - An event that is trouble has its mark and its word in the tone for it, never the colour alone. A message a harness sent that Trebell Code could not use is one of them, with its method and why (LEDGER-PANEL-116).
  - A filter keeps every value it has found: a turn or a kind does not go from the list because the answer to another filter has none of it (LEDGER-PANEL-145).
  - An answer for a thread that was left, or for filters that were changed since, is dropped (LEDGER-PANEL-120).
  - A read that fails keeps the last good list (LEDGER-PANEL-119).
  - Filters that hide everything say "Nothing here matches these filters." with Clear, while `any` is true. A double press or a held Enter on Clear runs it once, and the keyboard goes to Turn (LEDGER-PANEL-121).
  - 100 rows are read at a time and older ones as the person scrolls. Where the journal ends the list says "Older events are not kept."
  - "Copy these" copies the rows that are listed, up to 500, a line each with time, name and end, for a report. Letting an agent find out what is wrong is RECOVERY-LOG-01's.
  - Ids stand in an opened row alone, in the code face, with Copy.
- **Checks:**
  - a. Given a thread with two turns of 18 and 4 events, then two heads stand with their times and steps, newest first, and Turn set to the older one lists its 4 (LEDGER-PANEL-119, LEDGER-CONV-141).
  - b. Given an ACP harness's update that Trebell Code dropped, then its row reads "A message from Cursor was left out" with the warning mark, and opened, its method and the reason (LEDGER-PANEL-116).
  - c. Given Turn changed twice while the first answer takes 800 ms, then only the second one's rows show (LEDGER-PANEL-120).
  - d. Given a thread with events and "Last 15 minutes" that has none, then the sentence and Clear show; given a thread with none at all, then "Nothing has happened in this thread yet." and no Clear (LEDGER-PANEL-121).
  - e. Given the next read answering 500, then the rows stay and PANEL-FAIL-01's line stands over them.
  - f. Given "What happened" pressed at an error of 14:02:11, then the event nearest to that second is in view and marked, with that turn's events alone.
  - g. Given a running turn with 40 steps in 10 s, then at most 6 reads go, and none once it has ended and its last read came.
  - h. Given an event `native.progress.turn_budget_checkpoint`, then its row reads "Progress turn budget checkpoint".
  - i. Given a Trebell Native call of `search_code` that fails, then its rows read "trebell_repo / search_code was called" and "trebell_repo / search_code failed", the second with its mark, and no row reads "Completed" alone.
- **Test hooks:** `data-tb="log.view"` with `data-tb-value="happened|given|harness|map"`; `data-tb="log.turn"` with `data-tb-turn-id`; `data-tb="log.event"` with `data-tb-id`, `data-tb-name`, `data-tb-kind`, `data-tb-status`, `data-tb-marked` and `aria-expanded`; `data-tb="log.filter"` with `data-tb-filter="turn|kinds|time|trouble|harness"`; `panel.listClear`; `data-tb="log.copyShown"`, `data-tb="log.end"`; schema `tracesResult`.
- **Sources:** `ui/src/components/RuntimeTrace.jsx:12-100`; `ui/src/runtime-trace-filters.js:1-31`; `src/event-journal.mjs:1-141`; `src/gui-server.mjs:813-856`, `:2970-2980`; `src/agent-relay.mjs:1836-1855`, `:2948-2953`; LEDGER-PANEL-116, LEDGER-PANEL-119, LEDGER-PANEL-120, LEDGER-PANEL-121, LEDGER-PANEL-145, LEDGER-CONV-141, LEDGER-PANEL-179.

### PANEL-HARNESS-01 The harness behind the thread

- **Milestone:** M4.
- **What the person sees:** Log's view "Harness". At its top who does the work: the profile's colour, "Claude Code, Work", the state's word and sentence (HARNESS-STATE-01), the version, and "Open in Settings", which opens its row there. Then a few facts, each only when it is known:

  | Fact | Reads |
  |---|---|
  | Its session | Runs since 14:02 / Rests, and starts again with the next message / Is starting / Has not started yet / Could not start, with why |
  | Its own ID for this thread | the ID, with Copy, to find the thread in the harness itself |
  | Model and access level | those of the last turn |
  | Context | 62% of 200k |

  "Start the agent anew" stands under them (RECOVERY-HARNESS-01). Then **What it can do here**, a line for each, with a tick or a line through its mark, and where it cannot, what the person does instead:

  | Field | Line | Where it cannot |
  |---|---|---|
  | `queue` | Messages wait while it works | |
  | `steering` | It takes a message into a running turn | Your message waits in the queue. |
  | `fork` | The thread can be forked | Start a new thread and name this one with @. |
  | `rewind` | It can go back to before a message | Fork the thread from an earlier reply. |
  | `compaction` | It can be compacted | It does this by itself, or a fresh start gives it room. |
  | `mcpInjection` | It gets your MCP servers | It uses the ones in its own settings. |
  | `languageIntelligence` | It gets Trebell Code's look into code | It uses tools of its own. |
  | `nativeSandbox` | It runs commands in a sandbox of its own | The access level decides what asks. |
  | `detachedTasks` | It works in the background | |
  | `multiModelFanout` | It can take part in a comparison | Pick another harness for one. |
  | `backgroundProcesses` | You see what runs on after its turn | It does not say what runs on. |
  | `delegation` | It gives work to helpers | You give work to a helper thread yourself, in Work. |
  | `harnessTools` | Its own plugins and apps are in Settings | |
  | `runtimeProfileSwitching` | The thread can go on with another profile | A thread keeps its profile. |
- **States:** reading / read / the harness is not here any more / could not be read.
- **Data:** S4-24. Today a window knows this of the active harness alone (`runtimeCapabilities` in `/api/bootstrap`, `src/gui-server.mjs:1614`). The new route answers for the thread's own:

  ```
  → GET /api/harnesses/behind?threadId=th-41
  ← {"threadId":"th-41","harness":"claude","profile":{"id":"claude-work","name":"Work","colour":"teal"},
     "status":{"state":"ready","why":null,"note":null,"version":"2.1.88","checkedAtMs":1766550000000},
     "session":{"state":"resting","sinceMs":1766549000000,"id":"c1f0a7e2","why":null},
     "model":"claude-opus-5-6","access":"auto","context":{"used":124000,"window":200000},
     "can":{"queue":true,"steering":true,"fork":true,"rewind":true,"compaction":true,"mcpInjection":true,"languageIntelligence":true,"nativeSandbox":false,"detachedTasks":true,"multiModelFanout":true,"backgroundProcesses":false,"delegation":true,"harnessTools":false,"runtimeProfileSwitching":true}}
  ```

  `session.state` is `running`, `resting` (let go to give its memory back, PERF-REST-01), `starting`, `none` or `failed`. `can` is the harness's table (`sharedRuntimeCapabilities`, `src/runtime-capabilities.mjs:35-63`) with what its running session says over it. A value `"runtime"` counts as yes, and its line ends with "by the harness itself". A value `"fresh"` counts as yes too: Trebell Code does it, by a new session that is handed what the thread holds. As the table stands with `e3845c6a`, which comes with step 2's last branches:

  | | Native | Codex | Claude Code | OpenCode | Cursor | Grok Build | Antigravity | Muse Code | One the person added |
  |---|---|---|---|---|---|---|---|---|---|
  | `steering` | yes | yes | yes | yes | no | yes | yes | yes | no |
  | `fork` | yes | yes | yes | yes | itself | itself | itself | yes | no |
  | `rewind` | yes | yes | yes | yes | yes | yes | yes | yes | no |
  | `compaction` | yes | yes | yes | yes | yes | yes | yes | yes | no |
  | `mcpInjection` | yes | no | yes | no | yes | yes | yes | yes | no |
  | `languageIntelligence` | yes | yes | yes | yes | no | no | no | no | no |
  | `nativeSandbox` | no | yes | no | no | no | no | no | no | no |
  | `detachedTasks` | yes | yes | yes | yes | yes | yes | yes | yes | no |
  | `multiModelFanout` | yes | yes | yes | yes | yes | yes | yes | no | no |
  | `backgroundProcesses` | yes | no | no | no | no | no | no | no | no |
  | `delegation` | yes | yes | yes | yes | yes | yes | yes | no | no |
  | `harnessTools` | no | yes | no | no | no | no | no | no | no |
  | `runtimeProfileSwitching` | no | yes | yes | no | no | no | no | no | no |

  Steps 3 and 4 change some of these on the server (CONNECT-REACH-01, AGENTS-BACKGROUND-01, CONV-FORK-01); the view follows its answer. With S4-67, S4-71 and S4-73 `delegation`, `multiModelFanout` and `backgroundProcesses` become yes for every harness that takes a message, one the person added among them, and with S4-110 `fork` too. `delegation` stays no where a harness takes no MCP servers, or where there is no way back from the place it runs in (AGENTS-TOOLS-01), since its agent then has no way to ask.
- **Rules:**
  - Everything here is the thread's own harness and profile, whatever harness the app starts new threads in. No status is borrowed from another harness or profile: with none known it reads "Checking" (LEDGER-PANEL-144).
  - The window decides nothing by a harness's name. A field that is missing or that it does not know leaves its line out.
  - It is read when the view opens, when a turn of the thread ends, and when `trebell/harness/changed` names the profile. Looking starts no harness and no session.
  - For Trebell Native the version is Trebell Code's, and in place of the profile stands its provider.
  - On a harness that is gone or switched off the state says so, and the facts of the last session stay.
  - Shared by all: what cannot be used is off where it stands, with "{harness} cannot do this." (PANEL-TABS-01). This list is the one place that says all of it.
- **Checks:**
  - a. Given Codex as the app's harness and a Claude Code thread of the profile Work, then the view names Claude Code and Work with that profile's state; with only another Claude Code profile known, then it reads "Checking" and not that one's state (LEDGER-PANEL-144).
  - b. Given a Cursor thread, then "It takes a message into a running turn" has no tick and says that the message waits in the queue; given `steering` scripted true, then it has its tick (LEDGER-PANEL-167).
  - c. Given a session let go to rest, then the fact reads "Rests, and starts again with the next message", and the harness is not started by looking.
  - d. Given a harness the person added whose session says it can compact, then that line has its tick and the others follow the last column.
  - e. Given the harness signed out, then the state and its sentence stand first with "Open in Settings".
- **Test hooks:** `data-tb="log.harness"` with `data-tb-harness`, `data-tb-profile` and `data-tb-state`; `data-tb="log.fact"` with `data-tb-fact="session|id|model|context"`; `data-tb="log.can"` with `data-tb-field` and `data-tb-can="yes|itself|no"`; `data-tb="log.restartAgent"`; schema `harnessBehind`.
- **Sources:** `ui/src/components/RuntimeSurface.jsx:9-57`; `ui/src/runtime-status.js:1-8`; `src/runtime-capabilities.mjs:1-65`; `src/gui-server.mjs:1597-1629`; HARNESS-STATE-01; LEDGER-PANEL-144, LEDGER-PANEL-167, LEDGER-PANEL-179, LEDGER-PANEL-166.

### PANEL-MAP-01 The map of the project

- **Milestone:** M4.
- **What the person sees:** Log's view "Map": how the project hangs together, as Trebell Code sees it for its agents. It has three parts, each read when it is opened, the first one from the start.

  - **Files the others rest on.** The files most used by others, in the server's order, 24 and "Show more". Each has its path, which opens it, and "12 files use it, it uses 4, 9 names in it". A field narrows the map to a matter: "What is it about, for example sign-in".
  - **Commands of the project.** What can be run here: those the project names itself, with the file that names them, then the usual ones for what was found ("cargo test", with "Cargo.toml detected"). Each has its kind (Test, Build, Look over, Types, Tidy, Start), Copy, "Put into the terminal" (TERMINAL-PUT-01: it is typed there and not run), and "Make it a project action", which opens the form of a new one with the command in it (PROJECT-ACTIONS-01).
  - **Checks for the changes.** What Trebell Code would check for what is not committed now: how much care the change asks for ("High care", "Some care", "Little care") and why, then each step with its command, its files, and whether it is needed or only useful. This is the plan a turn's checks go by (GOAL-CHECKS-01), and "To the checks" opens Work at Checks.
- **States:** per part: closed / reading / read / nothing found / could not be read. The first read of a large project can take some seconds: "Reading the project" from 200 ms on, with PANEL-FAIL-01's clock.
- **Data:** today's routes, for the folder: `GET /api/context/map?path=&q=&limit=` (`src/gui-server.mjs:3699-3705`; `repositoryMap`, `src/context-engine.mjs:1427-1437`, at most 120 files), `GET /api/context/commands` (`src/gui-server.mjs:3706-3712`; `projectCommands`, `src/context-engine.mjs:1439-1477`), `GET /api/context/verification?semantic=1` (`src/gui-server.mjs:3713-3720`; `verificationPlan`, `src/context-engine.mjs:1479-1495`; its steps and reasons, `src/verification-planner.mjs:16-87`).

  | From the server | Reads |
  |---|---|
  | `incoming`, `outgoing`, the count of `definitions` | {in} files use it, it uses {out}, {names} names in it. The server sends 16 names at most, so from there on it reads "16 names and more in it" |
  | `declared` | its command, "in {path}" |
  | `conventional` | its command, and its `reason` |
  | a command's `kind` `test`, `build`, `lint`, `typecheck`, `format`, `start` or `dev`, `other` | Test, Build, Look over, Types, Tidy, Start, no word |
  | `risk` `high`, `medium`, `low` | High care, Some care, Little care |
  | a step's `required` | Needed, else Useful |
- **Rules:**
  - Looking changes nothing and runs nothing of the project's. A command runs by the person in the terminal, or as a check or a project action.
  - What was read is kept while the folder is the same, and read again when a part is opened after files changed (FILES-LIVE-01).
  - Reasons and commands show as the server gives them, a reason's inner spaces kept as they are written.
  - With nothing found: "No source file was found here.", "No command was found here.", "Nothing is changed, so there is nothing to check."
  - A General chat has no Map: "This chat has no project." A folder without Git has the first two parts, and the third says "This folder has no Git repository."
  - A linked computer or a WSL system has all three; reading takes longer there.
- **Checks:**
  - a. Given a project where 12 files import `src/session.js`, then it stands above a file that one file imports, with its numbers; pressed, it opens in Files (LEDGER-PANEL-164).
  - b. Given "sign-in" in the field, then the files about it stand first; emptied, the first order is back.
  - c. Given a `package.json` with a script `test` and a `Cargo.toml`, then "npm test" stands under the project's own with its file, and "cargo test" under the usual ones with why.
  - d. Given an uncommitted change in `src/auth/session.ts`, then the third part reads "High care" with the reason about sign-in, and lists the steps with Needed or Useful.
  - e. Given a part that fails, then the other two stay, and that part says so with Retry.
  - f. Given "Put into the terminal", then the terminal holds the command and nothing ran.
- **Test hooks:** `data-tb="log.map"` with `data-tb-part="files|commands|checks"`, `data-tb-state="closed|reading|read|none|failed"` and `aria-expanded`; `data-tb="log.mapFile"` with `data-tb-path`; `data-tb="log.mapCommand"` with `data-tb-kind` and `data-tb-from="project|usual"`; `data-tb="log.mapCare"` with `data-tb-value="high|some|little"`; `data-tb="log.mapStep"` with `data-tb-id` and `data-tb-needed`.
- **Sources:** `ui/src/components/ContextInspector.jsx:90-99`, `:129-145`; `src/context-engine.mjs:1427-1495`; `src/verification-planner.mjs:1-87`; GOAL-CHECKS-01; LEDGER-PANEL-164.

## Files

Files is a list and what is opened from it (PANEL-ROOM-01). The list has a switch at its top with three values: **Names**, the tree and finding a file by its name; **Text**, searching what stands in the files; **Symbols**, finding what the code defines. Under the switch stands one field, whose hint gives an example for each.

### FILES-TREE-01 The tree

- **Milestone:** M4.
- **What the person sees:** with nothing typed under Names, the folder's files as a tree. Folders come first, then files, each in the order of names, "file2" before "file10". A press on a folder opens or closes it, at any depth. A chain of folders with nothing else in them is one row, "src/main/java", and opens in one press. What Git ignores is there too, paler, and opens like the rest. "Fold all" and "Refresh" stand beside the switch.

  A file's row has the mark of its kind (those of a file's chip in the message box, `MARKS`, `ui-next/src/composer/Composer.tsx:161-168`), its name, and a letter when it has changes that are not committed (DIFF-FILES-01's letters). A folder with such a file in it has a dot. Under the pointer, or with the keyboard on it, a row shows "Add to the message" and the button of its menu (FILES-MENU-01). A file with words that are not saved has the dot of its entry (PANEL-OPEN-01).

  In a General chat the tree is the chat's own folder. On the start screen it is that of the project picked there; with General chat picked the place reads "This chat gets a folder of its own with its first message."
- **States:** a folder: closed / reading / open / empty ("This folder is empty.") / could not be read, in its place under it, with Retry. The tree: reading / read / no folder yet / the folder is gone (PROJECT-GONE-01).
- **Data:** the classic reads four levels and at most 500 entries at once and says nothing of the rest, and leaves out `node_modules`, `target`, `dist`, `build` and a few more by name (`SKIP`, `src/workspace.mjs:10`; `workspaceTree`, `:123-155`). S4-6 reads one folder at a time:

  ```
  → GET /api/workspace/folder?root=H%3A%2Fwork%2Fparser&folder=src&environmentId=
  ← {"root":"H:/work/parser","folder":"src","entries":[
      {"name":"lib","path":"src/lib","kind":"folder","opensAt":"src/lib/core","ignored":false,"changed":true},
      {"name":"shared","path":"src/shared","kind":"folder","link":"inside","ignored":false,"changed":false},
      {"name":"parser.js","path":"src/parser.js","kind":"file","size":18211,"mtimeMs":1766550000000,"ignored":false,"changed":"M"},
      {"name":"secrets","path":"src/secrets","kind":"folder","link":"outside","ignored":false,"changed":false}],
     "count":4,"next":null}
  ```

  `opensAt` is the last folder of a chain, which is not looked for in what Git ignores. `link` is there for a link: `inside` when it leads to another place in the folder, `outside` when it leads out of it, `nowhere` when what it named is gone. `changed` is a file's letter or null, for a folder whether something in it is changed. An answer holds at most 2,000 entries, in order, with `next` for the rest, asked for as `from=2000`. With `outside=1` it answers for a folder outside the root, named by its whole path, for the path over a file from there (FILES-VIEW-01). What is ignored comes from Git (`git check-ignore`), and in a folder without Git the names of `SKIP` count as ignored. An environment that is not this computer is read with one command there.
- **Rules:**
  - Nothing is left out but `.git`. A folder that was not read says so, never that it is empty.
  - A link that leads to another place in the folder opens like any other entry. One that leads out of it stays closed, on purpose, with "This leads out of the project." as its tooltip, and one that leads nowhere has "What this led to is gone."
  - A folder with more than 2,000 entries has "Show more" at its end, and reads on by itself as the person scrolls there.
  - The folders that are open are kept for each thread (PANEL-MEMORY-01). The first time, the top folder alone is open; a file that is opened from elsewhere opens the folders above it and brings its row into view, once.
  - The tree follows what the agent and other programs do (FILES-LIVE-01). Rows that come and go never move the row that has the pointer or the keyboard.
  - Refresh reads the open folders again, and the shown file too, without losing the keyboard, an edit or a place. Pressed while another file is still opening it reads that one, never the one it takes the place of (LEDGER-PANEL-11).
  - The tree makes, renames and deletes nothing: that is the agent's, the editor's and the terminal's.
  - Keys, on top of PANEL-LIST-01's: ArrowRight opens a folder, or goes to its first entry; ArrowLeft closes it, or goes to the folder above; Enter opens a file and takes the keyboard into it; Space shows it and leaves the keyboard in the tree. It is a tree for a screen reader, with levels, "open" and "closed", and the words of the letter ("changed", "new").
  - Each level is 14 px further in, down to the eighth; a name that does not fit is cut in its middle, with its end kept.
- **Checks:**
  - a. Given a project with a folder ten levels deep, then every level opens; given `src/main/java/app` with nothing beside it on the way, then one press on "src/main/java/app" shows what is in `app`.
  - b. Given `dist/` ignored and `node_modules/` with 1,400 packages, then both stand there paler, and `node_modules` opens within 300 ms on this computer.
  - c. Given `build/` that Git tracks, then it is as strong as the others, and its files are found by name (FILES-FIND-01).
  - d. Given a link `shared` to `lib` in the project, then it opens and its files open too; given a link to `H:/other`, then a press opens nothing and the tooltip says why.
  - e. Given a folder of 12,000 files, then the first rows show within 300 ms, all of them can be reached by scrolling, and at most 80 rows are in the page.
  - f. Given a General chat in which the agent wrote `notes.md`, then the file is in the tree without a press (LEDGER-PANEL-1, LEDGER-PANEL-4).
  - g. Given Refresh pressed while an edit is open, then the edit stays, and the tree has the file that was made meanwhile.
- **Test hooks:** `data-tb="files"` with `data-tb-of="names|text|symbols"`; `data-tb="files.of"` with `data-tb-value`; `data-tb="files.row"` with `data-tb-path`, `data-tb-kind="file|folder"`, `data-tb-ignored`, `data-tb-link="inside|outside|nowhere"`, `data-tb-changed` and `aria-expanded`; `data-tb="files.add"`, `data-tb="files.rowMenu"`; `data-tb="files.foldAll"`, `data-tb="files.refresh"`; `data-tb="files.folderNote"` with `data-tb-why="empty|failed|more|no-folder"`; schema `folderEntries`.
- **Sources:** `src/workspace.mjs:10`, `:105-159`; `src/gui-server.mjs:3577-3583`; `ui/src/components/WorkspacePanel.jsx:98-104`, `:204-211`, `:362-366`; LEDGER-PANEL-1, LEDGER-PANEL-4, LEDGER-PANEL-9.

### FILES-FIND-01 Finding a file by a part of its name

- **Milestone:** M4.
- **What the person sees:** Ctrl+P, from anywhere, opens Files with the keyboard in the field and its words marked. As the person types, the files that fit take the tree's place, the best first: a file's own name before its folders, the start of a name before its middle, and letters in any place that come in the right order last. Each row has the name, its folder after it in quiet text, and the letters that fit marked. ArrowDown and ArrowUp move the mark while the keyboard stays in the field, Enter opens the marked file. "parser:118" opens it at line 118.

  With nothing typed and the keyboard in the field, the last 10 files opened in this thread stand over the tree.

  Without a match the place reads "No files match “{words}”.", with "Look among ignored files too".
- **States:** nothing typed / looking / found / no match / looking among ignored files too / could not look, with the reason.
- **Data:** today's route and its order (`GET /api/workspace/search`, `src/gui-server.mjs:3685-3691`; `rankWorkspaceSearchItems`, `src/workspace.mjs:51-96`; `workspaceSearch`, `:450-470`). S4-7 adds for the new UI, asked for with `for=panel`: files in folders named `build`, `dist` or `target` that Git tracks, which `gitFileEntries` leaves out today (`:37-49`); `ignored=1`, which looks among ignored files as well; folders, with `kinds=file,folder` (for COMPOSER-MENTION-01); and in each item `marks`, the places of the letters that fit: where each run of them begins and where it has ended, counted in the path from 0. `marks` is counted so in every answer of this chapter. The server keeps the folder's list of names until its watch says that files came or went (FILES-LIVE-01), so a key asks no Git again.

  ```
  → GET /api/workspace/search?for=panel&path=H%3A%2Fwork%2Fparser&q=offpar&limit=100&environmentId=
  ← {"items":[{"name":"offsets-parser.js","relativePath":"src/offsets-parser.js","path":"H:/work/parser/src/offsets-parser.js","isFile":true,"ignored":false,"marks":[[4,7],[12,15]]}],"count":1,"cut":false,"source":"git"}
  ```
- **Rules:**
  - At most 100 files are listed, and a longer answer says "The first 100. Type more to narrow it."
  - A request goes 100 ms after the last key. An answer for older words, or for a folder that was left, is dropped. "No files match" stands only once the answer for these words is in (LEDGER-PANEL-12).
  - Words of blanks alone search for nothing, and the tree shows.
  - Escape empties the field and shows the tree at its place; pressed again it gives the keyboard back to where it was before Ctrl+P.
  - Enter opens the file and takes the keyboard into it. It opens in the glance place, and Mod+Enter keeps it.
  - The palette finds files by the same order (PALETTE-LIST-01).
- **Checks:**
  - a. Given "prs" typed, then `src/parser.js` is found, and `parser.js` stands before `docs/parser-notes.md` for "parser".
  - b. Given a word nothing fits, then "No files match “zzz”." stands once the answer is in and not before (LEDGER-PANEL-12); "Look among ignored files too" finds `dist/zzz.js`.
  - c. Given "parser:118" and Enter, then `src/parser.js` shows at line 118, marked.
  - d. Given a project of 60,000 files, then the list follows a key within 150 ms from the second key on.
  - e. Given the message box with the keyboard, when the person presses Ctrl+P and then Escape twice, then the keyboard is in the message box and the panel shows what it showed.
  - f. Given a slow answer for project A and project B opened meanwhile, then nothing of A shows.
- **Test hooks:** `data-tb="files.field"`; `data-tb="files.found"` with `data-tb-path` and `data-tb-marked`; `data-tb="files.recent"`; `data-tb="files.none"`; `data-tb="files.lookIgnored"`.
- **Sources:** `src/workspace.mjs:37-103`, `:450-470`; `ui/src/components/WorkspacePanel.jsx:248-257`, `:363-365`; `ui/src/keybindings.js:33`; PALETTE-LIST-01; LEDGER-PANEL-12, LEDGER-PANEL-162.

### FILES-SEARCH-01 Searching the text and the symbols

- **Milestone:** M4.
- **What the person sees:** `searchInFiles` (Mod+Shift+H) opens Files on **Text** with the keyboard in the field, and with what is marked in the file as its words. Three switches stand in the field: "Exact case", "Whole words", "Pattern". Under it "Only in", a field for a part of the project ("src/**, not *.test.js").

  The hits come file by file, each file's line with its count, and under it the lines, with their numbers and the words marked. A file's hits fold. A press on a line opens the file there with the words marked, in the glance place, and the list stays as it is. The line over the list says "214 hits in 31 files", while it still looks "214 hits so far", with Cancel.

  **Symbols** finds what the code defines, by a part of its name: "ContextEngine, class", with its file and line. A press opens it there.

  Each says when nothing was found, by what was looked for: "No file holds “{words}”." and "Nothing here is called “{words}”."
- **States:** nothing typed, with the example as the field's hint / looking / found / found in part (cut, or something was not looked at) / nothing found / the pattern cannot be used, with why / could not look.
- **Data:** the classic's search in Context (`ui/src/components/ContextInspector.jsx:41-64`), whose text search shows 40 hits and offers none of the switches though its route takes two of them (`GET /api/context/search`, `src/gui-server.mjs:3868-3874`; `searchCode`, `src/context-engine.mjs:1711-1800`). That search is Trebell Native's tool as well and stays as it is. S4-8 is a route of its own for the person, whose answer comes in lines as files are done:

  ```
  → GET /api/workspace/text?root=H%3A%2Fwork%2Fparser&q=offset&case=1&whole=0&pattern=0&in=src%2F**&not=*.test.js&environmentId=
  ← {"file":"src/parser.js","hits":[{"line":118,"text":"function offsets(line) {","marks":[[9,15]]}],"more":0}
  ← {"file":"src/lib/tokens.js","hits":[{"line":7,"text":"const offset = 0;","marks":[[6,12]]}],"more":3}
  ← {"done":true,"files":31,"hits":214,"cut":false,"notLookedAt":[{"why":"large","count":2},{"why":"encoding","count":1}]}
  ```

  It looks at every text file that is not ignored, as FILES-VIEW-01 reads it, in a process of its own that ends with the request, and in another environment by that environment's own `git grep` (`--untracked`; in a folder without a repository `--no-index --exclude-standard`). A pattern is a JavaScript regular expression; there it is one of Git's (`-P`, else `-E`). The parts of "Only in" are globs (`src/search-glob.mjs:1-7`). Symbols: `GET /api/context/symbols` with `limit=200` (`src/gui-server.mjs:3798-3804`; `searchSymbols`, `src/context-engine.mjs:1393-1410`).
- **Rules:**
  - It begins 300 ms after the last key, from two characters on, or on Enter. A new search, another folder and Cancel end the one that runs, on the server too, and an answer for them is dropped (LEDGER-PANEL-86).
  - At most 100 lines of a file and 5,000 in all are listed. More are counted: "and 12 more in this file", "The first 5,000 hits. Narrow it to see the others."
  - A file over 10 MB is not looked at. What was not looked at is named at the end: "2 files are too large to look through." A binary file counts as none.
  - A search that has run for 60 seconds ends with what it found: "This took too long and was stopped. Narrow it with Only in."
  - A pattern that cannot be used says why under the field, and the last hits stay.
  - A long line shows the part around its first hit.
  - The hits stay while files change, and a file that changed since has "changed since" beside its count. "Search again" stands then beside the count.
  - The words, the switches and the hits are kept while the window is open, for each thread, also while another tab shows. The switches are kept for good (`nextUi.fileSearch`).
  - Keys: ArrowDown in the field goes to the first hit; in the list the arrows go over files and lines, ArrowLeft folds a file, Enter opens and takes the keyboard into the file, Space shows and leaves it. F3 and Shift+F3 go to the next and the previous hit of the list while a file opened from it shows, into the next file too.
  - Text in a file is shown as text. A press on it only opens the file.
- **Checks:**
  - a. Given "offset" with Exact case and Whole words, then "Offset" and "offsets" are no hits; with both off, both are.
  - b. Given "off(set|er)" with Pattern, then both words are found and marked; given "off(", then the reason stands under the field, and nothing is searched.
  - c. Given "Only in" with "src/**, not *.test.js", then no hit is from `docs/` or from a test.
  - d. Given a hit pressed in a panel of 700 px, then the file stands beside the list at that line with the word marked, and F3 goes on to the next hit, also in the next file; in a panel of 440 px, All files leads back to the list with its hits and its place.
  - e. Given a search in project A and project B opened before it ends, then B's list is empty and A's search was ended on the server (LEDGER-PANEL-86).
  - f. Given the three values of the switch, then each hint gives its own example, and each says in its own words that nothing was found (LEDGER-PANEL-162, LEDGER-PANEL-177).
  - g. Given a project of 20,000 files, then the first hits show within 500 ms, and typing in the message box stays free while it runs.
  - h. Given a word that stands in a README alone, then it is found like one in the code.
- **Test hooks:** `data-tb="files.search"` with `data-tb-state="idle|looking|found|none|bad-pattern|failed"` and `data-tb-count`; `data-tb="files.switch"` with `data-tb-value="case|whole|pattern"` and `aria-pressed`; `data-tb="files.onlyIn"`; `data-tb="files.hitFile"` with `data-tb-path`, `data-tb-count` and `aria-expanded`; `data-tb="files.hit"` with `data-tb-line`; `data-tb="files.symbol"` with `data-tb-path` and `data-tb-line`; `data-tb="files.notLooked"` with `data-tb-why`; `data-tb="files.searchAgain"`; schemas `textHits`, `textDone`.
- **Sources:** `ui/src/components/ContextInspector.jsx:25-64`, `:111-128`; `src/context-engine.mjs:547-577`, `:1393-1410`, `:1711-1800`; `src/search-glob.mjs:1-7`; FIND-BAR-01; LEDGER-PANEL-86, LEDGER-PANEL-162, LEDGER-PANEL-177.

### FILES-OPEN-01 Opening a file from anywhere

- **Milestone:** M4.
- **What the person sees:** a press on a file's name, wherever it stands, opens that file at the line that was meant. The line is in the middle of the view with its ground marked, and its number stays marked until the next press. Several lines ("12-20") are marked together. The file takes the glance place of Files (PANEL-OPEN-01).

  A file outside the folder opens too, when the person asked for it by its path: its head says "Outside the project, to read only.", and it has no Edit.

  A name that fits several files asks which: a small list of them under the name. One that fits none opens the place with "{name} is not there.", what is nearest to it ("Did you mean src/lib/parser.js?"), and Close.

  A folder's name opens the tree at that folder.

  "A file from the conversation opens" (`general.openFiles`) offers **Beside the thread**, as it comes, and **Over the thread**, which suits a quick look on a small screen: the file then lies in a card over the window, the same viewer with its menu, Edit left out. Escape or its cross closes it, and "Put it beside" moves it into Files, kept.
- **States:** looking for it / open at its line / open at its top (no line was named) / several fit / not there / outside, to read only / not allowed to be read / over the thread.
- **Data:** S4-9, one reader of names for every chapter, so that a name means the same file in a reply, an output and the terminal:

  ```
  → POST /api/workspace/where {"root":"H:/work/parser","environmentId":null,"from":null,"names":["src/parser.js:118:4","tokens.js","H:/other/notes.txt","lost.js"]}
  ← {"names":[{"name":"src/parser.js:118:4","is":"file","path":"src/parser.js","line":118,"column":4,"to":null,"place":"project"},
              {"name":"tokens.js","is":"several","paths":["src/tokens.js","src/lib/tokens.js"]},
              {"name":"H:/other/notes.txt","is":"file","path":"H:/other/notes.txt","line":null,"column":null,"to":null,"place":"outside"},
              {"name":"lost.js","is":"none","near":["src/last.js"]}]}
  ```

  It takes at most 200 names. A name can end in a place: `:12`, `:12:4`, `:12-20`, `#L12`, `#L12-L20`, `(12,4)`, or `", line 12` as Python writes it. It is looked for in this order: as a whole path; from `from`, the folder of the file it stands in; from the folder; without the `a/` or `b/` a diff puts before it; and last as the end of a path in the project, which counts when one file alone has it. `file://` addresses are read as paths (`src/file-uri.mjs`). The setting, as the 09 tables have it: `general.openFiles`, "A file from the conversation opens", choice: Beside the thread, Over the thread; Beside the thread; `nextUi.openFiles`, `beside` or `over`; Place More; found by link, file, panel, window, popup.
- **Rules:**
  - A file that is open already shows where it stands, at the new line.
  - A line past the end shows the last one, and the head says "The file has {count} lines now." once.
  - What stands outside the folder is read only when the person pressed its name, gave its path, or goes on from the path over such a file (FILES-VIEW-01). It stands in no tree, find or search, is never edited or written, and an agent has no way to open one here.
  - A link in the project that leads out of it is refused, also by its path in the project (FILES-VIEW-01).
  - A file that cannot be opened takes the place of the one in view, with why, in plain words and without the system's code or the folder's full path: "notes.png was not found.", "Trebell Code is not allowed to read this file." (LEDGER-PANEL-9). Retry stands there, and "Add to the message" does not (LEDGER-PANEL-185).
  - A picture, a sound, a video or a PDF that is gone says so in the same words, never with an empty frame.
  - With "Over the thread" only what is pressed in the conversation opens so. What is pressed in the panel stays in it. In a window 900 px wide or narrower the card takes the whole window.
  - Mod and a press opens the file in the person's editor instead (FILES-OPENIN-01), and the middle mouse button opens it kept.
- **Checks:**
  - a. Given a reply with "src/parser.js:118" pressed, then Files shows that file with line 118 in the middle, marked, in the glance place; the row being read in the conversation did not move.
  - b. Given `tokens.js` in two folders, then a press on "tokens.js" asks which, and Escape opens nothing.
  - c. Given "H:/other/notes.txt" pressed, then it shows to read only with the line in its head, and FILES-FIND-01 does not find it.
  - d. Given a picture deleted on disk, then its press says "chart.png was not found." in the place of the file that was in view, and once it is there again Refresh shows it (LEDGER-PANEL-9).
  - e. Given "Over the thread" and a press on a file in a reply, then the card holds it at its line, Escape gives the keyboard back to the reply, and "Put it beside" shows it kept in Files.
  - f. Given a Python traceback with `File "src/app.py", line 12`, then its press opens line 12.
  - g. Given "src/parser.js:900" for a file of 512 lines, then line 512 shows and the head says that the file has 512 lines now.
- **Test hooks:** `data-tb="files.file"` with `data-tb-path`, `data-tb-place="project|outside"`, `data-tb-state` (FILES-VIEW-01) and `data-tb-over`; `data-tb="files.line"` with `data-tb-line` and `data-tb-marked`; `data-tb="files.which"` with `data-tb="files.whichItem"`; `data-tb="files.missing"` with `data-tb-why="gone|not-allowed|outside|link|not-a-file"`; `data-tb="files.near"`; `data-tb="files.putBeside"`; schema `whereNames`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:268-288`; `src/workspace.mjs:496-526`; `src/file-uri.mjs`; CONV-LINKS-01; TERMINAL-LINKS-01; LEDGER-PANEL-9, LEDGER-PANEL-2.

### FILES-VIEW-01 The file viewer

- **Milestone:** M4.
- **What the person sees:** over the file stands where it lies, "parser / src / parser.js": a press on a folder in that line shows what else is in it, in the tree, and for a file outside the project in a small list that can be looked through folder by folder. Beside it, by the kind of file: Edit, the switch between its two views (FILES-KINDS-01), "Add to the message" (FILES-SEND-01), the picked editor (FILES-OPENIN-01) and the menu (FILES-MENU-01).

  Text shows with its lines numbered, in the colours of its language, and prose, logs and what no language is known for in plain text. "Wrap lines", on as it comes, lets long lines wrap or run on, and the choice stays for every file. Mod+F finds in the file (FIND-BAR-01). A press on a line's number marks the line, Shift and a press marks up to there, and a line under the pointer has a "+" at its number for a remark (DIFF-REMARK-01).

  Under the text one quiet line says how much there is, "512 lines, 18 KB", and, only when it is not the usual, how it is written: "UTF-16", "Korean (EUC-KR)", "Windows line ends". A press on the writing offers "Read as", to pick another when the letters come out wrong.

  A long file opens as fast as a short one, shows every line and can be copied as a whole. One that is still being written, such as a log, is followed while its last line is in view.
- **States:** reading / shown / shown and read again behind / of an older version (a commit's) / to read only, with why (outside, an older writing, over 2 MB, a commit's) / long, its lines still being counted / binary (FILES-KINDS-01) / could not be opened (FILES-OPEN-01) / gone since (FILES-LIVE-01).
- **Data:** today `GET /api/workspace/file` answers a file of at most 512 KB whose bytes are UTF-8 without a NUL, and calls everything else binary (`src/gui-server.mjs:3670-3684`; `editorView`, `src/workspace.mjs:528-559`). S4-10, asked for with `for=panel`:

  ```
  → GET /api/workspace/file?for=panel&root=H%3A%2Fwork%2Fparser&path=src%2Fparser.js&environmentId=
  ← {"path":"src/parser.js","name":"parser.js","place":"project","kind":"text","size":18211,"mtimeMs":1766550000000,"version":"9b1c…",
     "encoding":"utf-8","lineEnds":"crlf","lines":512,"whole":true,"canEdit":true,"why":null,"content":"…"}
  ← {"path":"logs/run.log","name":"run.log","place":"project","kind":"text","size":73400320,"mtimeMs":1766550000000,"version":"at:73400320:1766550000000",
     "encoding":"utf-8","lineEnds":"lf","lines":null,"whole":false,"canEdit":false,"why":"too-long","content":null}
  ```

  `kind` is FILES-KINDS-01's. A text of up to 2 MB comes whole. `why` says why it cannot be edited: `outside`, `encoding`, `too-long`, `old` (with `at`, a commit, the file as it stood there) or `not-allowed`; for a kind that holds no text `canEdit` is false and `why` null. `encoding` is worked out from the bytes: a mark at the start, else valid UTF-8, else UTF-16 by its NULs, else the first of these the bytes are valid in and fit: GB 18030, Big5, EUC-KR, Shift_JIS, EUC-JP, Windows-1251, Windows-1252, beginning with that of this computer's language; `encoding=` in the request picks one. `outside=1` is needed for a file outside the folder, here and at the raw address, in `lines`, `document` and `inside`; without it each of them refuses such a file.

  S4-11 gives a longer text in pieces, and finds in it:

  ```
  → GET /api/workspace/lines?root=…&path=logs%2Frun.log&from=40001&count=400
  ← {"from":40001,"lines":["14:02:11 relay: connected","…"],"cut":[{"line":40007,"chars":1250000}],"total":812345,"counting":false,"version":"at:73400320:1766550000000"}
  → GET /api/workspace/lines?root=…&path=logs%2Frun.log&find=refused&case=0&after=40001&limit=200
  ← {"hits":[{"line":51200,"marks":[[17,24]]}],"count":3,"next":null}
  ```

  The colours: the grammars there are (`ui/src/syntax-language.js:28-61`), in the new UI's tones (`ui-next/src/code/colours.ts:18-52`) or those of the person's theme (CONV-CODE-01). Whether lines wrap: `nextUi.fileView`, `{"wrap":true}`.
- **Rules:**
  - The text shows at once. Its colours come as soon as they are worked out, beside the page's own work, for files of up to 1 MB. A longer one stays in plain text and says "Without colours, as it is long." in its foot line.
  - The lines near the view are drawn (PERF-P11). What is marked can run over lines that are not drawn, and Copy takes all of it; Mod+A takes the whole file. Over 64 MB Copy says "This is too much to copy. Copy the file instead." (FILES-MENU-01).
  - Numbers, the "+" and the marks in the margin are no part of what is marked or copied.
  - A line longer than 20,000 characters shows its start and "Show the rest of this line, {count} characters".
  - In a long file the scroll bar goes by a guess until the lines are counted. A jump to a line reads that place first.
  - An older writing is read, never written: Edit is off with "This file is written as {encoding}, and can only be read here."
  - Only what lies in the folder once it is placed on disk is read. A path that leads out of it, by `..` or by a link, is refused here and at its raw address: "This leads out of the project." (LEDGER-PANEL-10). A page, a picture or a document of the project never runs anything (FILES-KINDS-01).
  - What a file holds is data. It is drawn as text or as its kind shows, and nothing in it presses, loads or runs by itself.
  - The file keeps its place (its top line) for each thread, over a reload too.
  - Mod+F finds in every kind that holds text, also in what is not loaded or drawn yet: formatted Markdown, tables, PDF, documents, notebooks. In a page (`page`) it finds in its source, and shows that. Closing the find bar leaves the view at the hit that was looked at.
  - A read that fails while an earlier one stands leaves it with PANEL-FAIL-01's line, and never says that the file is empty or gone when that is not known (LEDGER-PANEL-2).
  - Every control is reached by keyboard in this order: the path, the buttons, the text. In the text one line has the keyboard, the one at the top of the view as it is entered: ArrowUp and ArrowDown move it by a line, PageUp and PageDown by a view, Mod+Home and Mod+End to the ends, and the view goes with it. Shift with them marks lines. A remark is for the marked lines, else for that one.
  - At 480 px the path gives way to the file's name with its folder in the tooltip, and the buttons but Edit and the menu go into the menu.
- **Checks:**
  - a. Given `src/parser.js`, then its lines are numbered from 1 and "function" has the tone of a word of the language; given `notes.txt` with "if this works", then no word has a tone of its own (LEDGER-PANEL-3, LEDGER-PANEL-151).
  - b. Given "src" pressed in the path, then the tree shows with `src` open and in view.
  - c. Given Wrap lines switched off in one file, then another file does not wrap either, also after a restart.
  - d. Given a log of 70 MB with 812,345 lines, then it shows within 500 ms, End shows its last line within 500 ms, a find goes from hit to hit, and no task on the main thread takes over 50 ms.
  - e. Given a file in EUC-KR and one in UTF-16, then both read as text with their writing named in the foot, and Edit is off with the reason.
  - f. Given lines 10 to 4,000 marked by a press, a scroll and Shift with a press, then Copy gives all 3,991 lines as they stand, without their numbers.
  - g. Given a link in the project to a text file outside of it, then the view and its raw address both refuse it (LEDGER-PANEL-10).
  - h. Given a refresh that answers 500, then the text stays with the failed line over it (LEDGER-PANEL-2).
  - i. Given a file named "отчёт 📊.md" and one named "資料.csv", then both open and show their names.
- **Test hooks:** `data-tb="files.file"` with `data-tb-kind`, `data-tb-state="reading|shown|refreshing|failed|gone|too-large"`, `data-tb-readonly` and `data-tb-encoding`; `data-tb="files.path"` with `data-tb="files.pathPart"`; `data-tb="files.view"` with `data-tb-value`; `data-tb="files.edit"`; `data-tb="files.wrap"` with `aria-pressed`; `data-tb="files.text"`; `data-tb="files.line"`; `data-tb="files.about"`; `data-tb="files.readAs"`; `data-tb="files.longLine"`; schemas `fileView`, `fileLines`, `fileHits`.
- **Sources:** `src/workspace.mjs:496-559`; `src/gui-server.mjs:3625-3684`; `ui/src/components/WorkspacePanel.jsx:268-288`, `:321-357`; `ui/src/syntax-language.js:1-68`; `ui-next/src/code/colours.ts:1-52`; LEDGER-PANEL-2, LEDGER-PANEL-3, LEDGER-PANEL-10, LEDGER-PANEL-151.

### FILES-KINDS-01 How each kind of file shows

- **Milestone:** M4. Documents, sheets and slides come last; until they are built such a file shows as `binary` does, with "Show in folder".
- **What the person sees:** a file shows as what it is. Where a kind has two views, a switch beside its path has both: "As it looks" and "Source". Everything can be read, marked and copied, and nothing in a file runs.

  | `kind` | Files | How it shows | Source | Read with |
  |---|---|---|---|---|
  | `text` | whatever holds text | FILES-VIEW-01 | | S4-10 |
  | `markdown` | md, markdown | as a reply does, with its tables, pictures, links, footnotes, boxes to tick and diagrams | yes | S4-10 |
  | `diagram` | mmd, mermaid | the drawing (CONV-TEXT-05) | yes | S4-10 |
  | `table` | csv, tsv | rows and columns, the first row always in view | yes | S4-14 |
  | `page` | html, htm, xhtml | the page it makes, with its own styles and pictures and without its scripts; "Open in Browser" shows it with them | yes | S4-13 |
  | `picture` | png, apng, jpg, jpeg, gif, webp, avif, bmp, ico, svg | the picture, as large as the place allows; a press opens CONV-VIEWER-01 | svg | S4-12 |
  | `picture` | tif, tiff, heic, heif, psd and the raw pictures of cameras | the same, in the desktop app, where the system can show it | | S4-17 |
  | `sound` | mp3, wav, m4a, aac, ogg, oga, opus, flac, weba | a player | | S4-12 |
  | `video` | mp4, m4v, webm, mov, ogv | a player | | S4-12 |
  | `pdf` | pdf | its pages, one under the other, with their number | | S4-12 |
  | `notebook` | ipynb | its text, its code and the results saved in it, by cells | yes | S4-14 |
  | `document` | docx, odt, rtf, epub | one long page: headings, lists, tables, pictures; a thin line where a page or a chapter ends | | S4-14 |
  | `sheets` | xlsx, ods | the cells of one sheet, the sheets' names at the foot | | S4-14 |
  | `slides` | pptx, odp | the slides one under the other, each text and picture at its place, the notes under it | | S4-14 |
  | `archive` | zip, jar, whl, vsix, nupkg, apk, tar, tgz, tar.gz, iso | what is in it, as a tree with sizes; a file in it opens in its place, to read only | | S4-15 |
  | `database` | sqlite, sqlite3, db | its tables with their number of rows; one opens as a table, to read only | | S4-15 |
  | `font` | ttf, otf, woff, woff2 | a sentence and the alphabet in three sizes, and a field to try words of one's own | | S4-12 |
  | `binary` | everything else | its name, its size and what it is, as far as its first bytes say, with "Show in folder" and "Add to the message" | | S4-10 |

  A locked PDF, document or ZIP asks for its password in its place: "This file is locked.", a field and Open. A wrong one says "That is not its password." The password is held in memory while the file is open, and kept nowhere.
- **States:** reading / shown / locked / shown in part ("The first 2,000 pages") / too large to open / damaged ("This file could not be read as what its name says." with the reason, and Source where it is text) / a kind that cannot be shown here / gone.
- **Data:** the classic knows pictures, sound, video, PDF, pages, a small Markdown and tables of 300 rows (`ui/src/components/WorkspacePanel.jsx:12-76`, `:341-357`).

  S4-12, the raw address (`GET /api/workspace/raw`, `src/gui-server.mjs:3625-3669`), which reads by pieces already: names in any script (the header takes `filename*=UTF-8''…` beside a plain name; today a name outside of Latin letters cannot be sent at all, `:3639`); the types avif, apng, aac, opus, oga, weba, m4v, ogv, xhtml and otf; `v=` with the file's version, so that a changed file has a new address (FILES-LIVE-01); `save=1`, which sends it to be saved; `inside=`, for a picture in a document or an archive.

  S4-13, the page server: a listener of its own on `127.0.0.1` with a port of its own, started with the first page and ended with the last. It answers `GET` and `HEAD` at its own address alone (it looks at `Host`), for files in one folder under a key of 128 random bits made for it, and nothing else: no lists of folders, nothing outside, nothing whose name begins with a dot (`.env`, `.git`) but for the folders the opened page itself lies in, no cookies, no cache. No other site can guess the key, and no page of the project can read the project's keys through it. Its origin is not Trebell Code's, so a page's scripts can call none of its routes (`src/local-request-guard.mjs:97-100`). A page in Files has the key of the still kind, whose answers allow the folder's own styles, pictures, fonts and media, and neither scripts nor any other address, and its frame is sandboxed besides. "Open in Browser" takes the other key.

  ```
  → POST /api/workspace/page {"root":"H:/work/site","environmentId":null,"path":"index.html","still":true}
  ← {"address":"http://127.0.0.1:51873/s-7f3c19…/index.html"}
  ```

  S4-14, documents and tables, read by the reader there is for attached documents (`src/document-reading.mjs:5-41`, `src/document-text-extract.mjs`), in its hidden process with its bounds, its small memory and its 15 seconds, now giving the parts instead of plain text:

  ```
  → POST /api/workspace/document {"root":"…","environmentId":null,"path":"rates.csv","from":0,"count":200}
  ← {"kind":"table","separator":";","columns":8,"rows":41200,"from":0,"lines":[["City","Rate"],["Köln","12,5"]],"next":200}
  → {"path":"rates.csv","find":"Köln","case":0}
  ← {"kind":"table","hits":[{"line":1,"column":0,"marks":[[0,4]]}],"count":3}
  → POST /api/workspace/document {"root":"…","environmentId":null,"path":"plan.docx","from":0,"count":200}
  ← {"kind":"document","title":"Plan","blocks":[{"is":"heading","level":1,"runs":[{"text":"Offsets"}]},{"is":"text","runs":[{"text":"Count from "},{"text":"the start","bold":true}]},
       {"is":"list","level":1,"mark":"1.","runs":[{"text":"First"}]},{"is":"table","rows":[["City","Rate"],["Köln","12.5"]]},{"is":"picture","inside":"word/media/image1.png","width":480,"height":300},{"is":"end","of":"page"}],"next":null}
  → {"path":"rates.xlsx","sheet":1,"from":0,"count":200}
  ← {"kind":"sheets","sheets":[{"name":"Rates","rows":1200,"columns":14}],"sheet":1,"lines":[[{"text":"Rate"},{"text":"12.5%","formula":"=B2/C2"}]],"next":200}
  → {"path":"talk.pptx"}
  ← {"kind":"slides","count":12,"width":960,"height":540,"slides":[{"boxes":[{"x":40,"y":30,"width":880,"height":80,"size":32,"runs":[{"text":"Offsets"}]}],"pictures":[],"notes":"Say why"}],"next":10}
  → {"path":"study.ipynb"}
  ← {"kind":"notebook","language":"python","cells":[{"is":"code","number":3,"source":"df.head()","results":[{"is":"table","rows":[["","a"],["0","1"]]},{"is":"picture","inside":"cell-3-1"},{"is":"error","text":"KeyError: 'b'"}]}],"next":null}
  ```

  S4-15, archives and databases:

  ```
  → POST /api/workspace/inside {"root":"…","environmentId":null,"path":"out.zip"}
  ← {"kind":"archive","form":"zip","locked":false,"count":214,"entries":[{"path":"src/a.js","size":812,"mtimeMs":1766550000000}],"next":null}
  → {"path":"out.zip","inside":"src/a.js"}          (answers as S4-10)
  → {"path":"app.sqlite"}
  ← {"kind":"database","tables":[{"name":"threads","rows":1204,"columns":["id","title"]}]}
  → {"path":"app.sqlite","table":"threads","from":0,"count":200}
  ← {"kind":"database","table":"threads","columns":["id","title"],"lines":[["th-41","Fix the parser"]],"next":200}
  ```

  A table (csv, tsv) is not under the reader's bounds: the server goes through the file once, notes where every thousandth row begins, and answers for any part of it, however long the file is. Archives and databases are read in the same hidden process.

  A password goes in the body of any of these (`"password"`), never in an address. The answer then has `opened`, a key that stands for this file with its lock open: every later request for it, and the raw address of a picture in it, names that key (`"opened"`, `opened=`) and not the password. The server holds what belongs to it in memory until the file is closed (`{"close":"<key>"}`), and drops it ten minutes after the last request; the file then asks for its password again. What is opened with one: a PDF, by its reader; a ZIP, in both its ways (ZipCrypto, AES); Word, Excel and PowerPoint, in Office's published way (MS-OFFCRYPTO, agile); OpenDocument. Any other lock says "This kind of lock cannot be opened here."

  The pages of a PDF are drawn by pdf.js (`pdfjs-dist`, Mozilla, Apache-2.0), a new development dependency, since the desktop window has no PDF viewer (`desktop/main.mjs:899-904`) and the find bar could not look into one. ZIP files are read with `yauzl`, which Trebell Code has; TAR, ISO 9660 and what `yauzl` cannot open by a reader of its own; SQLite by `node:sqlite`, opened to read only.

  S4-17: `trebellDesktop.files.picture(path, {width})` answers with a picture the system draws of a file (Windows and macOS, `nativeImage.createThumbnailFromPath`), or `{ok:false}` where it cannot. The file then shows as `binary`, as it does in a browser window and in another environment.
- **Rules:**
  - What a file is comes from its name and is checked against its first bytes. A file whose name says picture and that holds text shows as text, and one with a wrong name shows as what its bytes are where that can be told.
  - **A document that went with a message** has a third view while it is opened from its chip, "What the agent reads" (COMPOSER-DOCUMENT-01).
  - **Markdown** is drawn as a reply is (CONV-TEXT-01, CONV-TEXT-05, CONV-CODE-01), whatever its length, by its blocks near the view. Markup in it shows as text, but for the few marks of CONV-TEXT-05 (LEDGER-PANEL-13). Links and pictures are looked for from the file's own folder and open by FILES-OPEN-01; a picture from the web waits for a press (CONV-TEXT-04). A link to a heading goes there. Lines of settings at its top (`---`) show as a small table.
  - **Boxes to tick:** a press on one changes that line in the file at once, by the save of FILES-EDIT-01 with its version, and a press on it again changes it back. While the file is being edited it changes the edit. Where the file cannot be edited the boxes are still.
  - **Tables:** the parting sign is worked out from the first lines: comma, semicolon, tab or bar, outside of quotes. Every row can be reached to the last one, and the count of rows stands in the foot. A column is as wide as what the read rows hold, 320 px at most, and is pulled by its border, or with Alt+Shift and an arrow in one of its cells. The cells are one stop for Tab: the arrows go from cell to cell, PageUp and PageDown by a view, Mod+Home and Mod+End to the first and the last, Shift with them marks. Marked cells copy parted by tabs. The cells of a sheet and of a database's table go the same way.
  - **Pages:** a press in the still page goes nowhere outside its folder. One that shows little without scripts says "This page may need its scripts.", beside "Open in Browser" (BROWSER-TAB-01).
  - **Pictures** stand on a ground that shows what is see-through. Under them: "1600 by 980, 640 KB".
  - **Sound and video** never start by themselves, and stop when another entry shows.
  - **PDF:** the pages near the view are drawn, with their text to mark and to find. Links in it are links (CONV-LINKS-01). Scripts, forms and attached files in it do nothing. A picker goes to a page.
  - **Documents, sheets, slides** are a reading view, not a copy of the page: fonts are the reading font, and effects, comments and what was struck out are left out. A sheet shows what each cell shows, its formula in the foot while the cell is marked, dates and numbers as the sheet writes them. The first line says "This is a reading view. The program it was made with may show it otherwise." once for each file. An old doc, xls or ppt says "This older kind of file cannot be shown here."
  - **Notebooks:** nothing in them runs. A result that is a page shows as its table or its text.
  - **Archives:** what is in one is never unpacked to disk. A file in it opens up to 10 MB. An archive in an archive opens too, three deep. The other kinds (7z, rar, dmg, vhd) are `binary`, named as what they are.
  - **Databases** are opened so that no file comes to stand beside them. In another environment a database, an archive and a document are read from a copy of at most 50 MB, which is gone once the file is closed.
  - The bounds of the reader hold for documents, sheets, slides and notebooks (`BOUNDS`, `src/document-reading.mjs:5-23`): what goes past them is shown in part, and says so. An archive lists up to 20,000 entries. A document over 50 MB, a notebook over 20 MB, and in another environment an archive or a database over 50 MB are not opened: "This file is too large to open here.", with "Show in folder" and "Add to the message".
  - Each heavy kind is a part of its own, loaded with the first such file (PERF-BUDGET-05): the PDF reader about 420 KB gzip with its worker, all other views of this item together about 45 KB gzip.
- **Checks:**
  - a. Given a README with a table, a picture from the project, a footnote, a box to tick and `**bold**`, then each shows as such, `<b>x</b>` shows as those characters, and Source shows the file's lines (LEDGER-PANEL-13).
  - b. Given the box pressed, then the file on disk has `[x]` in that line alone, its line ends as they were; pressed again it has `[ ]`.
  - c. Given a CSV with semicolons, 8 columns and 41,200 rows, then it has 8 columns, its last row can be reached, and three marked cells copy parted by tabs.
  - d. Given `index.html` with a style sheet, a picture beside it and a script that writes a word, then the style and the picture show and the word does not; "Open in Browser" shows the word too. Given the same page after a PDF in the same place, then its script still does not run (LEDGER-PANEL-10).
  - e. Given that page with a picture from `https://example.com`, then no request leaves for it in Files.
  - f. Given a script in it that calls `/api/settings` of Trebell Code, opened in Browser, then the call is refused; given one that fetches `.env` beside it, then it gets a 404; given a page of another site that asks the page server for `index.html` without its key, then it gets one too.
  - g. Given a PDF of 300 pages in the desktop app and in a browser tab, then its first page shows within 1 s, "offset" is found on page 212, and that page is drawn then.
  - h. Given a locked PDF, a wrong password and then the right one, then it opens the second time, and no address, log or storage holds the password; given a locked Word file of 600 paragraphs with pictures, then its last paragraph and its pictures show without a second question.
  - i. Given a workbook with two sheets and a date cell, then both are at the foot, and the date reads as in the sheet.
  - j. Given a ZIP with `src/a.js` and a picture, then both open from its list, and nothing was written to disk.
  - k. Given a SQLite file, then its tables show with their rows, and no `-wal` file stands beside it.
  - l. Given `отчёт.png` and `図.pdf`, then both show (their raw address answers 200).
  - m. Given an AVIF picture and an Opus sound, then the picture shows and the sound plays.
  - n. Given a file named `notes.png` that holds text, then it shows as text.
  - o. Given a deleted video, then its place says that it was not found.
- **Test hooks:** `data-tb="files.file"` with `data-tb-kind="text|markdown|diagram|table|page|picture|sound|video|pdf|notebook|document|sheets|slides|archive|database|font|binary"`; `data-tb="files.view"` with `data-tb-value="looks|source|agent"`; `data-tb="files.box"` with `aria-checked`; `data-tb="files.openInBrowser"`; `data-tb="files.pageNumber"`; `data-tb="files.sheet"` with `data-tb-name`; `data-tb="files.entry"` with `data-tb-path`; `data-tb="files.dbTable"` with `data-tb-name`; `data-tb="files.password"` with `data-tb-state="asks|wrong"`; `data-tb="files.part"` (what is shown in part); schemas `fileView`, `documentView`, `insideView`, `pageAddress`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:12-84`, `:338-357`; `src/gui-server.mjs:128-160`, `:3625-3669`; `src/document-reading.mjs:1-48`; `src/document-text.mjs:1-48`; `src/local-request-guard.mjs:1-103`; `desktop/main.mjs:889-922`; CONV-TEXT-01; CONV-TEXT-04; LEDGER-PANEL-10, LEDGER-PANEL-13, LEDGER-PANEL-8.

### FILES-EDIT-01 Editing and saving a file

- **Milestone:** M4.
- **What the person sees:** Edit turns the text into an editor in the same place: the same lines, numbers and colours, the cursor at the marked line or at the top one in view. Enter with the keyboard in the text does the same. "Save" (Mod+S) and "Done" then stand in the head. The file is kept in the row (PANEL-OPEN-01), with its dot while there are words that are not saved.

  It is an editor for small changes: Tab and Shift+Tab move the marked lines in and out by the file's own way, Enter keeps the indent of the line before, Mod+Z and Mod+Shift+Z go back and forth through the edit, Mod+F finds. Nothing saves by itself.

  Save says "Saving" when it takes longer than 200 ms, then "Saved" for 1.5 s, and the editor stays. Done goes back to looking. With words that are not saved, Done and closing the entry ask first:

  | Question | Words | Buttons, the first with the keyboard |
  |---|---|---|
  | Before an edit is dropped | Drop your edit of {file}? What you typed is not saved yet. | Keep editing, Save, Drop it |
  | Before several are dropped | Drop your edits of {count} files? (with their names) | Keep editing, Save all, Drop them |
  | Before a save over a newer file | Save over the newer {file}? It changed on disk after you began to edit it. | Keep editing, Save over it |

  When the file changes on disk while it is edited, by the agent or another program, a line stands over the text at once: "{file} changed on disk since you began.", with "Bring both together", when no line was changed on both sides; "See the difference"; and "Take the one on disk", which asks the first question without its Save. One that was deleted reads "{file} was deleted on disk.", with "Save it again".
- **States:** looking / editing, nothing typed / with words not saved / saving / saved / could not save, with why / changed on disk meanwhile / deleted on disk meanwhile / to read only (FILES-VIEW-01).
- **Data:** the classic's editor, a plain box with the same rules on saving (`ui/src/components/WorkspacePanel.jsx:259-306`, `:344`); its save (`PUT /api/workspace/file`, `src/gui-server.mjs:3670-3678`; `environmentWorkspaceEditorSave`, `src/workspace.mjs:561-577`), which names the version it began from, refuses with 409 and `conflict` `changed` or `deleted` when another is there now, and takes up to 2 MB.

  S4-16 adds to it, with `"for":"panel"`: the line ends are the server's to keep, not the window's; a code with each refusal; and the answer in the form of S4-10.

  ```
  → PUT /api/workspace/file {"for":"panel","root":"H:/work/parser","environmentId":null,"path":"src/parser.js","content":"…","version":"9b1c…"}
  ← {"path":"src/parser.js","version":"41aa…","size":18240,"lineEnds":"crlf","lines":513,"canEdit":true}
  ← 409 {"conflict":"changed","version":"77d0…","error":"parser.js changed on disk after you opened it."}
  ← 400 {"code":"not-allowed","error":"Trebell Code is not allowed to write this file."}
  ```

  `code` is `not-allowed`, `no-room`, `too-large`, `outside`, `binary` or null. "Save over it" sends the same save with the `version` the refusal named, and "Save it again" sends it with null, as no file is there. "Bring both together" is worked out in the window, line by line, from the text the edit began from, the edit, and the file as it is now. The words that are not saved wait in `trebell-next:typed` with the version and the text they began from (PANEL-MEMORY-01). The editor is CodeMirror 6 (`@codemirror/state`, `view`, `commands`, `language`, `search`, MIT), new development dependencies, with the colours of FILES-VIEW-01: a part of its own, about 115 KB gzip.
- **Rules:**
  - What was typed is never lost by going elsewhere: another file, another tab, another thread, a closed panel, a reload or a restart keep it, and the editor is there again with it (LEDGER-PANEL-11). Only the questions above drop it, and only after them.
  - A save names the version the edit began from, and is never written over another one without the third question. One save at a time: a second press while it runs does nothing (LEDGER-PANEL-5).
  - What is typed while a save is on its way stays, not saved, over the version that was saved, and the next save writes it without a question (LEDGER-PANEL-6).
  - A save that is answered after the person went to another project changes nothing on screen there. Back in its own project the file reads as saved (LEDGER-PANEL-6).
  - Mod+S in the editor saves the file. In every other field of the panel it does nothing, and it never puts a draft of the message box aside from here (LEDGER-PANEL-7).
  - Line ends: every line that was not touched keeps its own, and a new line takes those of most lines (LEDGER-PANEL-8). The end of the file stays with or without a last line end, as it is typed.
  - The file is written in place, so its rights, its links and its owner stay.
  - "Bring both together" puts the changes from disk into the edit, which is then not saved over the version there now. "See the difference" shows the file on disk against the edit in DIFF-VIEW-01's way, with "Back to the text".
  - A read that lands while the person edits never replaces a word: a refresh, an agent's change and a late answer among them (LEDGER-PANEL-11).
  - A failed save says "Could not save {file}." with the reason, and the words stay. Of several that "Save all" was pressed for, those that could not be saved stay open with their reasons, and the others close.
  - Escape and then Tab leaves the editor for the next control, and the editor says so to a screen reader when it is entered.
  - A file that is not text has no Edit, and nothing here ever writes its bytes (LEDGER-PANEL-8). Editing works for a text of up to 2 MB, in every environment. A longer one says "This file is over 2 MB. Open it in your editor."
  - After a save the changes, the tree and the file's row follow (FILES-LIVE-01). The agent is told nothing.
- **Checks:**
  - a. Given words typed into `parser.js`, when another file is pressed in the tree, then no question comes, both stand in the row, and `parser.js` has its dot; its cross asks, and Keep editing leaves everything (LEDGER-PANEL-5).
  - b. Given the file changed on disk by the agent at a line the person did not touch, then the line over the text shows within 1 s, "Bring both together" holds both changes, and Save writes them with no question.
  - c. Given both changed the same line, then that button is not there, and Save asks the third question; Save over it writes the person's text.
  - d. Given a save that takes 2 s, when the person types "x" meanwhile and saves again after it, then the file has the "x" and no question came; Mod+S pressed three times meanwhile sent one request (LEDGER-PANEL-6).
  - e. Given a file with Windows line ends and one line changed, then every other line keeps its own; given a file with both kinds, then too (LEDGER-PANEL-8).
  - f. Given Mod+S in the field that finds a file with a draft in the message box, then the draft stays as it is (LEDGER-PANEL-7).
  - g. Given words typed and the window reloaded, then the editor is there with them, and Save works over the version they began from.
  - h. Given a file deleted on disk while it is edited, then the line says so, and "Save it again" writes it.
  - i. Given a disk that is full, then the save says so with its reason, and the words stay.
  - j. Given an input method composing in the editor, then Tab, Enter and Escape are its own until it ends.
- **Test hooks:** `data-tb="files.editor"` with `data-tb-state="clean|unsaved|saving|saved|failed"`; `data-tb="files.save"`, `data-tb="files.done"`; `data-tb="files.changedOnDisk"` with `data-tb-why="changed|deleted"`, `data-tb="files.bringTogether"`, `data-tb="files.difference"`, `data-tb="files.takeDisk"`, `data-tb="files.saveAgain"`; `data-tb="files.saveFailed"` with `data-tb-code`; `data-tb="dialog.dropEdit"` with `data-tb-count`, `data-tb="dialog.saveOver"`; schema `fileSaved`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:150-156`, `:259-306`, `:342-344`; `src/workspace.mjs:528-577`; `src/gui-server.mjs:3670-3684`; COMPONENT-DIALOG-01; SETTINGS-ASK-01; LEDGER-PANEL-5, LEDGER-PANEL-6, LEDGER-PANEL-7, LEDGER-PANEL-8, LEDGER-PANEL-11.

### FILES-LIVE-01 What changes under the person

- **Milestone:** M4.
- **What the person sees:** the panel keeps up by itself, whoever changed something: the agent, the person's editor, a command, Git. The tree gains and loses rows, the shown file shows its new text, a picture, a page, a PDF, a sound or a chart shows anew, the changes are read again, and Git's branch and counts follow.

  When the shown text changes, the line being read stays where it is, and the lines that are new have a mark in the margin until the next press or scroll. Where an agent's step did it, one line says so: "Changed by the agent just now", or for a turn of another thread in this folder "Changed just now in “Fix the lexer”", with "See the change", which leads to Diff.

  A file that was deleted keeps its last text, paler, under "This file is gone since 14:02.", with Close. One that the agent moved goes on under its new name, and its entry reads so.
- **States:** of a folder's watch: told by the system / looked at from time to time / not watched, with why. Of an open file: as it is on disk / changed just now / gone / moved / edited by the person (FILES-EDIT-01).
- **Data:** the classic follows the open thread's agent alone, by the frames of its turn (`workspaceChanged`, `ui/src/inspector-labels.js:78-84`; `ui/src/components/WorkspacePanel.jsx:233-246`), and its Git tab asks every few seconds.

  S4-2: with the feature `folders` in its hello (WIRE-HELLO-01) a window says which folders it shows, and the server tells it what changes there. Each request replaces the one before it; an empty list, a closed socket and a new hello end them.

  ```
  → {"id":31,"method":"trebell/folder/watch","params":{"folders":[{"path":"H:/work/parser","environmentId":null,"what":["files","changes","git"],"files":["src/parser.js","dist/chart.png"],"folders":["src","node_modules"]}]}}
  ← {"id":31,"result":{"folders":[{"path":"H:/work/parser","environmentId":null,"by":"system","why":null,"seq":118,"git":{"branch":"fix-offsets","commit":"9f2c41d0","notCommitted":7,"doing":null}}]}}
  ← {"method":"trebell/folder/changed","params":{"path":"H:/work/parser","environmentId":null,"seq":119,"atMs":1766550000000,
       "files":[{"path":"src/parser.js","is":"changed","version":"41aa…","by":{"threadId":"th-41","turnId":"tu-8"}},{"path":"src/lib/new.js","is":"new","by":null}],"all":false,"changes":true,"git":null}}
  ← {"method":"trebell/folder/changed","params":{"path":"H:/work/parser","environmentId":null,"seq":120,"atMs":1766550002000,
       "files":[],"all":true,"changes":true,"git":{"branch":"main","commit":"11ab03ce","notCommitted":0,"doing":"merge"}}}
  ```

  | Field | Says |
  |---|---|
  | `what` | what the window needs: `files` (names and contents), `changes` (whether anything Diff compares changed), `git` (branch, commit, what is not committed, a merge or rebase that is under way) |
  | `files`, `folders` in the request | open files and open folders that are watched though Git ignores them |
  | `by` | `system`: the system tells at once; `look`: the server looks from time to time; `none`: neither can be had, with `why` (`gone`, `not-allowed`, `no-connection`) |
  | `seq` | one more with each frame of that folder. A window that misses one reads what it shows again |
  | `files` in a frame | at most 200, each `changed`, `new`, `gone` or `moved` with `to`; more than that is `all`: true and no names |
  | `by` of a file | the turn whose step wrote it, or null where the server does not know (a command, another program, the person) |
  | `git` | null when nothing in the repository's own data changed. It is there after news from the host, a push, a new branch, a stash or a worktree too, though its four fields may read as before; `doing` is null, `merge`, `rebase`, `cherry-pick`, `revert` or `bisect` |
  | `git` with `several` | in a project with several repositories, those four for each that counts, with `in`, its path from the project's folder (PROJECT-REPOS-01) |

- **Rules:**
  - What changes within 150 ms goes in one frame, and at most four frames a second go for one folder.
  - One watch serves all windows that show the folder. A folder nobody shows is not watched, and nothing runs at idle (PERF-P6).
  - A window watches the shown thread's folder for `git` while it shows its branch anywhere, and for `files` and `changes` while a tab that needs them shows.
  - The system tells of changes on this computer, for the folder, its Git data and, for a worktree, that of its repository (`fs.watch`, `recursive`). Where it cannot (a network drive, a folder with more entries than the system watches), and in every other environment, the server looks, with one command each time, at the pace SETTINGS-BACKGROUND-01 has for the shown folder: every 3.5 seconds as it comes, every 30 with the window behind others. It rests with the other checks.
  - What `.git` holds counts only as `git`. Ignored files count when they are named in the request.
  - The window reads again only what it shows: the open folders that are named, the shown file when it is named, Diff's list when `changes` is true. A tab that does not show is marked as old and reads when it shows next.
  - A changed picture, page, PDF, sound or video gets its new address with its version (`v=`, S4-12), so that nothing old is shown. A page keeps its scroll, a PDF its page.
  - Nothing of another folder or thread changes what shows (LEDGER-PANEL-142).
  - An edit is never touched: FILES-EDIT-01 says what stands over it.
  - A file from outside the folder is not watched. It is read again when it is shown anew, when the window gets the focus, and by Refresh.
  - A switch of the branch reads everything the panel shows again, and an open file that is not in the new branch reads "This file is not in {branch}."
  - Refresh (FILES-TREE-01) is for a folder the system does not tell of. Its tooltip says when the folder was read last.
- **Checks:**
  - a. Given a file in view and the agent changing its line 300 while line 40 is at the top, then line 40 stays at the top, the new text is there within 1 s, and one line says that the agent changed it (LEDGER-PANEL-1).
  - b. Given a chart `out.png` in view that a command draws again, then the new picture shows without a press.
  - c. Given a file saved in another program and a commit made in a terminal of the system, then the file, Diff and Git follow within 1 s and without a press, also in a window behind others.
  - d. Given 1,000 files written within a second, then at most 5 frames come, the last with `all` true, and the tree is right at the end.
  - e. Given a change in another project's folder, or a turn in another thread, then nothing is read (LEDGER-PANEL-142).
  - f. Given the panel closed and the header without a branch, then no folder is watched on the server; given two windows on one folder, then one watch.
  - g. Given a WSL project, then a change made there shows within the pace's time, and with the window behind others the server looks at the slower one.
  - h. Given a frame with `seq` 121 after 119, then the window reads what it shows once.
  - i. Given the shown file deleted, then its text stays paler with the time, and Close closes it.
- **Test hooks:** `data-tb="files.changedNow"` with `data-tb-by="this|other"`; `data-tb="files.seeChange"`; `data-tb="files.gone"`; `data-tb-new` on a line that is new; the e2e suite records `trebell/folder/watch`; schemas `folderWatchParams`, `folderWatchResult`, `folderChangedParams`.
- **Sources:** `ui/src/inspector-labels.js:78-84`; `ui/src/components/WorkspacePanel.jsx:229-246`; SETTINGS-BACKGROUND-01; WIRE-HELLO-01; PERF-P6; LEDGER-PANEL-1, LEDGER-PANEL-142.

### FILES-MENU-01 A file's menu, and copying what shows

- **Milestone:** M4.
- **What the person sees:** the right mouse button, Shift+F10 or the menu's button opens one menu for a file wherever its name stands: in the tree, in the row of open files, over the open file, in Diff, in a reply, a step, an output, the log, a pull request. Its entries, in this order:

  | Entry | There when | Does |
  |---|---|---|
  | Open | the file does not show here already | FILES-OPEN-01 |
  | Open in {editor}, with its key | always | FILES-OPENIN-01 |
  | Open in | always, with the other editors under it | the same, with one of them |
  | Show in folder | always | the system's file manager with the file picked |
  | See what changed in it | the file has changes in what Diff shows, else ones that are not committed | Diff at that file |
  | What belongs to it | a file of code (FILES-RELATED-01) | its tests, its relations, its problems |
  | Add to the message | always | FILES-SEND-01 |
  | Write a remark, with its key | lines are marked in the open file or in the changes; in Diff's list for the file as a whole | DIFF-REMARK-01 |
  | Copy | always, with these under it: Path, Path in the project, Name, Its text, The file | the clipboard |
  | Save a copy | always | asks where, and saves it there |
  | Take back its changes | in Diff | DIFF-BACK-01 |

  A folder's menu has Open or Close, "Search in this folder" (Text with "Only in" filled), "Open in {editor}", "Show in folder", "Add to the message", and Copy with Path, Path in the project and Name.

  One key copies what the panel shows, `copyReference` (Mod+Shift+C):

  | Shown | Copies |
  |---|---|
  | a file; Diff | the path in the project of the file, in Diff of the one at the top of the view; with lines marked, "src/parser.js:118-120" |
  | a pull request, an issue, a page | its address |
  | a commit | its ID |
  | a terminal | its folder |
  | a conversation beside the thread | its link |
  | anything else, or the panel closed | the address of the thread's linked pull request, else the thread's ID, as today |

  Buttons for the rest stand where the thing is: the branch and the worktree's folder in Git and in the thread's menu (GIT-TAB-01, SIDEBAR-MENU-01), the command that fetches a pull request at that pull request (GIT-PULL-01).
- **States:** closed / open. An entry: on / off, with its reason. At the foot of the window, where the Undo toast stands: after a copy "Copied" for 1.5 s / "Copy failed" / from 200 ms on "Copying parser.js" or "Saving a copy of parser.js", with Cancel / "Saved a copy of parser.js" / could not save it, with why.
- **Data:** the menu needs nothing read but whether the file is among the changes (`GET /api/workspace/changes`, S4-18, as it was read last). Today nothing copies a path (`ui/src/components/WorkspacePanel.jsx:365-366`); the classic's key copies a pull request's address or the thread's ID (`ui/src/App.jsx:3050-3054`, `ui/src/keybindings.js:41`). "The file" and "Save a copy" need the desktop app (S4-17):

  ```
  trebellDesktop.files.copy(path)                  → {ok:true}      the file itself, to paste into a folder or a mail
  trebellDesktop.files.save({id, name, address})   → {ok:true, path} or {ok:false, cancelled:true}
  trebellDesktop.files.cancel(id)                  ends that save, and what was written of it goes
  ```

  `address` is the file's raw address with `save=1` (S4-12), so a file of another environment is saved here too. In a browser window "Save a copy" is that address, which the browser saves by itself.
- **Rules:**
  - The entries keep their order and stay in the menu when they cannot be used, with one of these reasons: "Open in", "Show in folder" and "The file" need the desktop app ("This works in the desktop app.") and a file on this computer ("This works for folders on this computer.").
  - "Its text" is there for a file that holds text. It takes the whole file, up to 64 MB, also when only a part of it is loaded.
  - "Path" is the whole path as the system writes it, in another environment as that one does. "Path in the project" has `/` between its parts.
  - For a file outside the project "Path in the project" is not there, and "Add to the message" adds it by its path.
  - The menu of a name in a reply has the same entries, and then those of the text around it (DESKTOP-MENU-01).
  - Nothing here changes the file. There is no Rename and no Delete.
- **Checks:**
  - a. Given `src/parser.js` in a reply, then its menu has the same entries in the same order as in the tree, but for Open, which the tree's shown file has not.
  - b. Given "Path" on Windows, then the clipboard holds `H:\work\parser\src\parser.js`; given "Path in the project", then `src/parser.js`.
  - c. Given lines 118 to 120 marked and Mod+Shift+C, then the clipboard holds "src/parser.js:118-120"; with the panel closed, the address of the thread's linked pull request, and in a thread without one its ID.
  - d. Given a linked computer, then "Show in folder" is off with "This works for folders on this computer." and "Save a copy" saves the file here, says that it does while it takes long, and Cancel leaves no half file.
  - e. Given "The file" on Windows and Ctrl+V in a folder of the file manager, then the file is there.
  - f. Given a clipboard that refuses, then "Copy failed" stands at the foot.
  - g. Given "Search in this folder" on `src/lib`, then Text shows with "src/lib/**" under "Only in" and the keyboard in the field.
- **Test hooks:** `data-tb="files.menu"` with `data-tb-path` and `data-tb-kind="file|folder"`; `data-tb="files.menuItem"` with `data-tb-action="open|openIn|openOther|showInFolder|seeChange|related|add|remark|copyPath|copyRelative|copyName|copyText|copyFile|save|takeBack|search"`; `data-tb="toast.copied"`; `data-tb="toast.saveCopy"` with `data-tb-state="doing|done|failed"`; the e2e bridge stub records `files.copy`, `files.save` and `files.cancel`.
- **Sources:** `ui/src/App.jsx:3050-3054`; `ui/src/keybindings.js:41-42`; `ui/src/components/ThreadSidebar.jsx:138-139`; `desktop/preload.cjs:26-31`; COMPONENT-MENU-01.

### FILES-OPENIN-01 In the person's editor

- **Milestone:** M4.
- **What the person sees:** a button with the picked editor's mark stands over every open file, and "Open in {editor}" in a file's, a folder's and a project's menu (PROJECT-MENU-01). A press, or `openInEditor` (Mod+O), opens the file there at the line that is marked, else at the one in the middle of the view, in the editor's window of this project. The arrow beside the button lists the editors found on this computer, then the file manager; the one picked there is the one everywhere.

  An editor that does not start says so under the button: "Could not start Visual Studio Code: it is no longer at `C:\Programs\Code.exe`.", with Dismiss.
- **States:** looking for editors / the picked one / starting / could not start / no editor found: "No editor was found on this computer.", with "Show in folder" alone / off, with its reason.
- **Data:** the editors found (`openIn.list`, `desktop/preload.cjs:28-31`; `EDITOR_SPECS`, `desktop/editor-discovery.mjs:15-41`; kept ten minutes, `:327-342`); opening, which hands an editor the path alone today (`openWorkspaceIn`, `desktop/main.mjs:219-235`; `startEditor`, `desktop/editor-discovery.mjs:351-363`). The pick is `nextUi.editor`, the editor's id; until one is made here it is the classic's, read once from `trebell.preferredEditor`, else the first found that is not the file manager.

  S4-17: `openIn.open(path, editorId, {line, column, project})`. With them each editor is started as its maker's command takes them:

  | Editors | Started with |
  |---|---|
  | Visual Studio Code and those made from it (`layout` `vscode-build`) | `--new-window <project> --goto <file>:<line>:<column>`; one that has the project open comes to the front with it |
  | Zed | `<project> <file>:<line>:<column>` |
  | Sublime Text | `<project> <file>:<line>:<column>`, which takes the window that has the project, else a new one |
  | JetBrains' | `<project> --line <line> --column <column> <file>` |
  | the file manager | the file picked in its folder |

  Whoever builds this starts each of them once, with its project open and with another one, and looks that the table holds.
- **Rules:**
  - A project the person opens never pushes out another one that is open in the same editor.
  - One choice serves the header's menu, the project's, a file's and the key (LEDGER-DESK-6).
  - A failure stands until it is dismissed, another file, editor or project is chosen, or a later try works. One that comes after such a change is not shown (LEDGER-PANEL-14, LEDGER-DESK-6).
  - An edit that is not saved here is not in the editor. The button's tooltip then says "What you typed here is not saved yet."
  - It is off in a browser window ("This works in the desktop app.") and for a folder that is not on this computer.
  - A file outside the project opens without a project.
- **Checks:**
  - a. Given Visual Studio Code picked and line 118 marked in `src/parser.js`, then the desktop starts it with the project's folder and `--goto` with that file, line and column.
  - b. Given Cursor picked at a file, then the project's menu and the palette open Cursor too, also after a restart (LEDGER-DESK-6).
  - c. Given an editor that was removed, then the button says why with Dismiss; another file opened takes the line away; "Could not start" that lands after that shows nowhere (LEDGER-PANEL-14).
  - d. Given no editor, then the sentence and "Show in folder" stand there.
  - e. Given a browser window, then the entries are off with their reason, and the button does not show.
- **Test hooks:** `data-tb="files.openIn"` with `data-tb-editor` and `data-tb-state="looking|ready|starting|failed|none|off"`; `data-tb="files.openInPick"`, `data-tb="files.openInEditor"` with `data-tb-editor`; `data-tb="files.openInFailed"`, `data-tb="files.openInDismiss"`; the e2e bridge stub records `openIn.open` with its place.
- **Sources:** `ui/src/components/OpenInPicker.jsx:1-53`; `ui/src/components/OpenInControl.jsx:15-59`; `desktop/editor-discovery.mjs:1-41`, `:327-363`; `desktop/main.mjs:213-235`; LEDGER-PANEL-14, LEDGER-DESK-6.

### FILES-SEND-01 A file, a folder or some lines into the message

- **Milestone:** M4.
- **What the person sees:** "Add to the message" stands at every file and folder of the tree, over the open file and in their menus. It puts a chip into the message box of the thread the panel is about, with the keyboard behind it (COMPOSER-CHIP-01). With lines marked in a file, the button and `addToMessage` (Mod+Shift+A) add those lines, and the chip reads "parser.js, lines 118 to 120". A press on it, before or after the message was sent, shows them again in the file.

  A file or a folder can also be pulled from the tree, from the row of open files or from a list of changes and dropped on the message box, which shows "Drop to add it to the message".
- **States:** idle / pulled over the message box / added / could not be added, with why under the button.
- **Data:** a file goes by its path, as the classic's Attach does (`onAttachPath`, `ui/src/App.jsx:5437`; `ui/src/components/WorkspacePanel.jsx:355`, `:365-366`), checked for its environment (`POST /api/attachments/import`, `src/gui-server.mjs:3940-3949`), as a chip of the kind `file`; a folder is one of the kind `folder` (COMPOSER-ATTACH-01). Lines are a text file of the same make as today's chips (`POST /api/attachments/text`, `:3912-3922`), a chip of the kind `lines`, whose `from` is `{"path","side","line","to","version"}`, `side` being `after` but for lines of a change that were removed. Its name is `lines-parser.js.txt` and its text:

  ```
  Lines of a file
  File: src/parser.js
  Lines: 118-120

  function offsets(line) {
    return line.length;
  }
  ```

- **Rules:**
  - A file that is too large to show, and one that is no text, can be added all the same: it goes by its path (LEDGER-PANEL-183). One that is not there cannot (LEDGER-PANEL-185).
  - A file added twice stands once. Lines that touch or overlap others of the same file stay two chips.
  - Up to 2,000 lines go as lines. With more marked the button reads "Add the whole file".
  - Lines of an edit that is not saved go as they stand in the editor, and the chip says "not saved" after its lines.
  - Lines of a file outside the project name its whole path.
  - Lines marked in a change go the same way, by `addToMessage` and the menu of the text. Removed ones read "Lines: 118-120, before the change", and side by side only those of the side they were marked in go.
  - In a message to a running turn chips go as any do (COMPOSER-FOLLOW-01). On a page of the main column, where no message box shows, it asks which thread first (COMPOSER-CHIP-01).
  - What pulling with the mouse does, the button and the key do as well.
- **Checks:**
  - a. Given `src/parser.js` in the tree, then its button adds one chip for it, and the submit's `draft.attachments` holds its path (LEDGER-PANEL-185).
  - b. Given a 40 MB log open, then "Add to the message" adds it by its path (LEDGER-PANEL-183); given a file that is gone, then the button is not there.
  - c. Given lines 118 to 120 marked and Mod+Shift+A, then a chip reads "parser.js, lines 118 to 120", the keyboard is in the message box, and the text that goes is the one above.
  - d. Given that message sent, when its chip is pressed, then Files shows lines 118 to 120 marked.
  - e. Given `src/lib` pulled onto the message box, then one chip of the kind `folder` stands there, and nothing of the conversation moved.
  - f. Given two removed lines marked in Diff and Mod+Shift+A, then one chip of the kind `lines` stands in the message box, and its text says "before the change".
- **Test hooks:** `data-tb="files.addOpen"`; `data-tb="files.add"`; `data-tb="composer.chip"` with `data-tb-kind="file|folder|lines"`; `data-tb="composer.drop"`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:355`, `:365-366`; `ui/src/App.jsx:4786-4828`, `:5437`; `src/gui-server.mjs:3912-3949`; COMPOSER-CHIP-01; LEDGER-PANEL-183, LEDGER-PANEL-185.

### FILES-RELATED-01 What belongs to a file

- **Milestone:** M4.
- **What the person sees:** "What belongs to it", in the menu of a file of code, opens a strip under the file with three parts:

  - **Tests.** The tests that use it, each opening with a press.
  - **Files.** Those it uses and those that use it, up to 16, then "Show more".
  - **Problems.** "Look for problems" reads the file with the project's own tools. Each problem has its line, which a press shows, what is wrong, and its mark: an error or a warning. Its line in the text is marked too. Where a fix is known, "Fixes" lists them: "Add the missing import, 2 places". "Use this fix" puts it into the editor as an edit that is not saved, for the person to look at and to save.

  With nothing: "No test uses this file.", "Nothing in this project is tied to this file.", "No problem was found."
- **States:** closed / reading / read / nothing found. Problems: not looked for / looking / found / none / this kind of file cannot be checked, with why / could not look.
- **Data:** today's routes: relations and tests (`GET /api/context/relations`, `src/gui-server.mjs:3805-3811`; `fileRelations`, `src/context-engine.mjs:1626-1659`), problems (`GET /api/context/diagnostics?semantic=1&limit=100`, `src/gui-server.mjs:3826-3832`; `src/context-engine.mjs:1550-1578`), fixes (`GET /api/context/code-actions`, `src/gui-server.mjs:3840-3846`; `src/context-engine.mjs:1592-1601`), whose `changes` name each file with its `textChanges` (`TYPESCRIPT_CODE_ACTIONS_SCRIPT`, `src/context-engine.mjs:93-106`).

  | Files | Checked with | Fixes |
  |---|---|---|
  | js, jsx, ts, tsx, mjs, cjs | a reader of Trebell Code's own, and the project's TypeScript where it has one with a `tsconfig.json` | from the project's TypeScript |
  | py, pyi | this computer's Python, and the project's Pyright where it has one | none |
  | go | `gofmt` | none |
  | the others | nothing | none |
- **Rules:**
  - Problems are looked for by a press alone, since the project's own TypeScript or Pyright runs for it. While it runs the part has PANEL-FAIL-01's line with its clock and Cancel, which ends that program too. Tests and files are read when the strip opens.
  - After a save the problems are looked for again, while the strip is open and they were asked for once.
  - A fix changes nothing on disk. One over several files puts an edit into each, all of them open in the row with their dots. A fix that needs a command first is listed with "This one needs a command: {command}", and cannot be used here.
  - A fix for a file that changed since is not used: "The file changed. Look for problems again."
  - A file with no code says "This is not a file of code, so nothing is known of it." Text files are read by the viewer itself, so nothing else shows for them.
  - Words of a tool show as they come, with the tool's name after the count ("3 problems, from TypeScript 5.9").
  - The strip is up to a third of the viewer's height, scrolls inside itself, and closes with its cross or Escape. It works in every environment that has the tools.
- **Checks:**
  - a. Given `src/session.js`, which `tests/session.test.js` imports, then the test and the files that use it are listed and open with a press (LEDGER-PANEL-163).
  - b. Given a TypeScript file with an unknown name, then "Look for problems" lists it at its line, and "Fixes" offers the import; used, the editor holds the line, not saved, and the file on disk is as it was.
  - c. Given the strip opened, then no program of the project's has run; given the press, then it has.
  - d. Given a `.rs` file, then Problems reads "Files of this kind cannot be checked here."
  - e. Given a fix for two files, then both stand in the row with their dots.
- **Test hooks:** `data-tb="files.related"` with `data-tb-state`; `data-tb="files.relatedItem"` with `data-tb-path` and `data-tb-of="test|file"`; `data-tb="files.problems"` with `data-tb-state="idle|looking|found|none|cannot|failed"` and `data-tb-count`; `data-tb="files.problem"` with `data-tb-line` and `data-tb-severity`; `data-tb="files.fixes"`, `data-tb="files.useFix"`.
- **Sources:** `ui/src/components/ContextInspector.jsx:65-108`, `:146-172`; `src/context-engine.mjs:28-106`, `:1550-1659`; LEDGER-PANEL-163.

## Diff

```
+--------------------------------------------------------------------+
| The last turn, 14:02  v     5 files  +120 -31        View   ...     |
| [ Filter files  ]  Code 3  Tests 1  Docs 1               1 of 5 read |
+----------------------+---------------------------------------------+
|  v src               | v  M  src/parser.js          +12 -3  [ ] ... |
|      parser.js  M ✓  |   118 118    function offsets(line) {        |
|    > lib             |   119      -   return line.length;           |
|  README.md      M    |       119  +   return line.length - start;   |
|                      |   ... 84 lines ...   20 up   20 down   all   |
+----------------------+---------------------------------------------+
```

Diff is a list and what is opened from it (PANEL-ROOM-01): the changed files (DIFF-FILES-01), and beside them, or after a press on one, all their changes one under the other (DIFF-VIEW-01).

### DIFF-SCOPE-01 What is compared

- **Milestone:** M4.
- **What the person sees:** the head of Diff names what is shown, and a press on it offers the others:

  | In the picker | `what` | From | To |
  |---|---|---|---|
  | The last turn, with its time and the first words of its message | `turn` | the files as they were when its message went | as they were when it ended, or now while it runs |
  | An earlier turn: a list of the turns that changed something, with words, time and counts | `turn` with `turnId` | the same, of that turn | the same |
  | The whole thread | `thread` | the files as they were at its first message | now, for the files its turns changed |
  | Not committed | `uncommitted` | the last commit | now, with what is staged and what is not, and new files |
  | The branch, "fix-offsets since main", and "Since another branch" with the list of them | `branch` | where the branch left the other one | now, committed or not |
  | A commit, from the branch's commits (GIT-HISTORY-01) | `commit` with `commit` | the commit before it, of a merge the first of them | it |
  | One step, only from the conversation ("See the change") | `step` with `itemId` | what stood there before the step | after it |

  Other chapters give these routes a comparison of their own, which this picker does not offer: a pull request's (`pull`, GIT-CODE-01), what a model of a comparison did and how two of them differ (`model`, `models`, AGENTS-MODELS-01), and all that a helper changed in its own folder (`thread` with the helper's thread, AGENTS-GIVE-01). The head then names whose changes they are.

  Beside it stands what it comes to: "5 files", "+120 −31". At the head's end "Review the changes" has the thread's agent read what is not committed, whichever comparison shows (GOAL-REVIEW-01); in a narrow panel it is the first entry of the head's menu. The first time in a thread, Diff opens on the last turn that changed something, or with none of those on what is not committed; after that on what it was left on. On the start screen there is no thread, so the turns and the thread are off with "Open a thread first.", and it opens on what is not committed.

  Two buttons lead here from the conversation: "Open in Diff" at the end of the row of what a turn changed (CONV-CHANGES-01), and "See the change" at an opened step that changed files (CONV-STEP-02). In a General chat, where Diff is off, neither is there: the row and the step show their changes themselves.

  While a turn runs, its changes come in as it makes them. A turn that changes something while another one is shown does not take its place: a line says "The turn of 14:20 changed 3 files.", with "Show it".
- **States:** a comparison is shown / is off, with why (no thread, no Git, no turn that changed something, no other branch) / its beginning is not kept any more / DIFF-STATE-01's.
- **Data:** the classic compares with the last commit alone (`workspaceDiff`, `src/workspace.mjs:266-286`) and sends the whole text, 4 MB at most. S4-18 answers for each comparison with the list, and the text of a file comes when it is needed (S4-19):

  ```
  → GET /api/workspace/changes?root=H%3A%2Fwork%2Fparser&environmentId=&threadId=th-41&what=turn&turnId=tu-8&spaces=1
  ← {"what":"turn","turnId":"tu-8","from":{"is":"before","id":"cp-31","atMs":1766549990000},"to":{"is":"after","id":"cp-31","atMs":1766550200000},
     "root":"H:/work/parser","branch":"fix-offsets","base":null,"seq":119,"by":"checkpoints",
     "files":[
       {"path":"src/parser.js","was":null,"is":"changed","letter":"M","added":12,"removed":3,"sort":"code","shows":"text","id":"9f2c41","by":"agent","read":true},
       {"path":"src/lib/tokens.js","was":"src/tokens.js","is":"moved","letter":"R","added":0,"removed":0,"sort":"code","shows":"moved","id":"77aa02","by":"agent","read":false},
       {"path":"package-lock.json","was":null,"is":"changed","letter":"M","added":88,"removed":20,"sort":"made","shows":"text","id":"c01d9e","by":"agent","read":false}],
     "sums":{"files":3,"added":100,"removed":23,"sorts":{"code":[12,3],"tests":[0,0],"docs":[0,0],"made":[88,20]}},
     "left":[{"why":"folder","path":"node_modules/"}],"turns":[{"id":"tu-8","atMs":1766549990000,"words":"Fix the offsets in the parser","files":3}],"problem":null}
  → GET /api/workspace/changes?root=…&what=branch&since=main
  ← {"what":"branch","from":{"is":"commit","id":"11ab03ce","of":"main"},"to":{"is":"now"},"base":"main","commits":4,"by":"git", …}
  ```

  | Field | Says |
  |---|---|
  | `is` of `from` and `to` | `before` and `after` (the two states of a turn, by the ID of its checkpoint), `commit`, `step`, or `now` (the files as they are) |
  | `is` of a file | `new`, `changed`, `deleted`, `moved`, `copied`, `kind` (a file that became a link, or the other way) or `conflict` |
  | `sort` | `code`, `tests`, `docs` or `made` (DIFF-FILES-01) |
  | `shows` | how its block draws it (DIFF-VIEW-01) |
  | `id` | the state of both sides. It changes when the file does, and a tick, a remark and taking back go by it |
  | `read` | whether the person ticked the file in the state it has here: `true`, `false`, or `"since"` when they ticked an earlier one (DIFF-FILES-01) |
  | `by` of a file | `agent`, or `other` for one that somebody else changed while the turn ran, and in the whole thread and in Not committed for one that none of the thread's turns changed, then with `why`: `arrived`, `thread` or `outside` (CHECKPOINT-KEEP-01) |
  | `by` of the answer | `checkpoints`, `steps` (no checkpoint, so from what the turn's steps did) or `git` |
  | `turns` | for the picker: the turns that changed something, newest first, at most 200 |
  | `left` | what is not in the list: a `folder` with its `path`, or `too-many` with their `count` |
  | `repository` of a file, `sums.repositories` | in a project with several repositories the one it is in, as its path from the project's folder (`web`), and how many of them changed; not there in any other (PROJECT-REPOS-01, S4-101) |
  | `problem` | null, or why a comparison that needs Git cannot be made, by the names of GIT-NONE-01 (`none`, `inside`, `missing`, `failed`, `slow`), with Git's words in `said` |

  `threadId` goes with every one of them, for the ticks. `spaces=0` leaves out changes of spaces (DIFF-VIEW-01). `what=turn` without a `turnId` is the newest turn that changed something. The two states of a turn, and which files count as the agent's, are CHECKPOINT-KEEP-01's; a step's come from its own record (WIRE-SHAPE-02). The base of a branch: the one of its open pull request (GIT-PULL-01), else `origin/HEAD`, else `main` or `master` (`defaultBaseBranch`, `src/source-control-service.mjs:586-591`), and from then on the one the person picked in this thread.
- **Rules:**
  - The window works out none of it: names, counts, sorts and what is left out come from the server.
  - Files are read there with `-z` and never by their quoted names, so any script and any sign reads right.
  - Up to 5,000 files are listed. A moved file is one entry with where it was.
  - In a project that is one folder of a larger repository the whole repository is compared. A path is written from the folder; one elsewhere in the repository begins with `../`, and such files stand in a group of their own, "Elsewhere in the repository" (GIT-COMMIT-01).
  - A turn whose checkpoint is not kept (a folder without Git, one of long ago: the 200 newest of all threads are kept) is shown from its steps, and says so: "No file checkpoint was kept for this turn, so this is what its steps changed. What a command changed is not here."
  - The whole thread begins at its oldest checkpoint that is kept: "Since 3 Dec, 14:02. Earlier ones are not kept."
  - Files that others changed while a turn ran are not in its count, and in the whole thread neither are those that none of its turns changed: another thread's, the person's own, what came with a pull. They stand under the list, folded: "Changed by others meanwhile, 2 files". The tooltip of each says how: "It came with a pull, a merge or a switch.", "Another thread changed it." or "Another program changed it."
  - In a repository without a commit everything is new (`diffAgainstHead`, `src/workspace.mjs:161-173`).
  - What is shown stays what it is while the person reads. "The last turn" moves on by itself only while Diff does not show, or while it stands at its top with nothing opened, marked or typed.
  - A turn that changed nothing never takes the place of one that did: Diff goes on showing that one, which the head then names by its time alone ("Turn of 14:02"). Only a person who picks "The last turn" themselves is told that it changed no file.
  - The same comparison asked again while nothing changed in the folder is answered from memory (`seq`, FILES-LIVE-01).
  - A turn's row in the conversation (WIRE-CHANGES-01) is cut at 400 lines of a file. "Open in Diff" shows all of it here (LEDGER-CONV-22).
  - In another environment everything is worked out there.
  - In a project with several repositories the comparison is made in each that counts and shown as one list, a heading for each, with paths from the project's folder. The branch is held against each one's own main branch, and a commit is one repository's (PROJECT-REPOS-01).
- **Checks:**
  - a. Given a turn that changed 5 files and committed them, then "The last turn" shows the 5, and "Not committed" says that everything is committed.
  - b. Given `diffToggle` for the first time in a thread, then the last turn that changed something shows; left on The branch and opened again, also after another thread and a reload, The branch shows.
  - c. Given a branch two commits and one uncommitted file ahead of main, then The branch shows all three changes; "Since another branch" with `next` shows them from where it left `next`.
  - d. Given "See the change" at a step that edited one of the turn's 5 files, then Diff shows that file with this step's lines alone, and the picker reads "One step".
  - e. Given a new turn that changes 3 files while line 80 of an earlier one is at the top, then the line with "Show it" stands over the changes and nothing moved.
  - f. Given a thread in a folder without Git whose turn edited two files, then the last turn shows both with the sentence about the steps, and the comparisons that need Git are off with "This folder has no Git repository."
  - g. Given a file another program changed during the turn, then it stands under "Changed by others meanwhile", with "Another program changed it." as its tooltip; given a thread of last week in the project's folder and 40 files that other threads changed since, then The whole thread counts the files of its own turns alone.
  - h. Given `"наброски.md"` and `my file.txt` changed, then both names read as they are.
  - i. Given 6,240 changed files, then 5,000 are listed and "1,240 more files are not listed." stands at the end.
- **Test hooks:** `data-tb="diff"` with `data-tb-what`, `data-tb-turn-id` and `data-tb-state` (DIFF-STATE-01); `data-tb="diff.of"` (the picker), `data-tb="diff.ofItem"` with `data-tb-value="last|turn|thread|uncommitted|branch|commit|step"`; `data-tb="diff.sum"` with `data-tb-files`, `data-tb-added` and `data-tb-removed`; `data-tb="diff.newer"`, `data-tb="diff.showIt"`; `data-tb="diff.bySteps"`; `data-tb="diff.others"`; `data-tb="changes.openInDiff"` and `data-tb="step.seeChange"` in the conversation; `data-tb="checks.review"` (GOAL-REVIEW-01); `data-tb="diff.repository"` with `data-tb-in`; schema `changesResult`.
- **Sources:** `src/workspace.mjs:161-286`; `src/checkpoint-service.mjs:796-826`; `src/source-control-service.mjs:166-193`, `:586-591`; `src/turn-changes.mjs:1-84`; CHECKPOINT-KEEP-01; CONV-CHANGES-01; LEDGER-CONV-22.

### DIFF-VIEW-01 The diff

- **Milestone:** M4. Every chapter that shows a change uses this part: Diff, a pull request, a commit, a comparison of models, an edit against the disk, a step's change.
- **What the person sees:** each changed file is a block of its own, one under the other in the order of the list. Its head has the letter of what happened, the path ("src/tokens.js, now src/lib/tokens.js" for a moved one), "+12 −3", its tick (DIFF-FILES-01), "+" for a remark on the file, and its menu. The head stays at the top of the view while its block is read, and a press on it folds or opens the block.

  In a block stand the lines around each change, with their numbers before and after, a "+" or "−" at each changed one on a ground of its own colour, in the colours of the file's language. Within a changed line the words that changed stand out more. Between two pieces a thin line says "84 lines" with the name of the function that follows, and "20 up", "20 down" and "All" bring the hidden ones in.

  **View** offers, for all threads and kept until changed: Wrap lines (on as it comes), Side by side, Leave out changes of spaces, Files begin (open, or folded), and the list in folders or one after the other.

  **Side by side** puts the old text left and the new one right, each with its own number and its own marking. It shows from 760 px of the view's width on; in less room there is one column, though it stays picked.

  A block that is not lines says what it is:

  | `shows` | Reads |
  |---|---|
  | `text` | the lines |
  | `picture` | the picture before and after, each with its size: "1600 by 980, 640 KB". A new one alone, a deleted one alone and paler. An SVG shows as a picture, with "Source" for its lines |
  | `binary` | Not text, 24 KB before, 31 KB after |
  | `large` | Too large to show, 12 MB |
  | `spaces` | Only spaces changed. (while changes of spaces are left out) |
  | `moved` | Moved, no line changed |
  | `rights` | Only its rights changed, 100644 to 100755 |
  | `empty` | An empty file |
  | `submodule` | Another repository, now at 41aa22f |
  | `kept-apart` | Git keeps this file through a filter, so its lines are not shown |
  | `conflict` | the lines with both sides marked (GIT-CONFLICT-01) |

  **Added and removed lines** (`look.changes`) are green and red as they come, or blue and orange, for those who cannot tell green from red. It counts for every diff and every count of lines in the app.
- **States:** a block: open / folded / reading its lines / shown in part / could not be read, with Retry. The view: one column / side by side / side by side picked without the room for it.
- **Data:** the classic draws one text of 120,000 characters at a time, without numbers (`ui/src/components/WorkspacePanel.jsx:335-337`, `:373`). S4-19 gives a file's lines, more lines between, and hits:

  ```
  → GET /api/workspace/changes/file?root=…&threadId=th-41&what=turn&turnId=tu-8&path=src%2Fparser.js&id=9f2c41&spaces=1
  ← {"path":"src/parser.js","id":"9f2c41","shows":"text","encoding":"utf-8","before":511,"after":512,
     "pieces":[{"before":118,"after":118,"in":"function offsets(line) {","lines":[[" ","function offsets(line) {"],["-","  return line.length;"],["+","  return line.length - start;"],[" ","}"]]}],"next":null}
  → GET /api/workspace/changes/lines?…&path=src%2Fparser.js&id=9f2c41&side=after&from=60&to=80
  ← {"from":60,"lines":["…"]}
  → GET /api/workspace/changes/find?…&what=turn&turnId=tu-8&words=offset&case=0
  ← {"hits":[{"path":"src/parser.js","side":"after","line":118,"marks":[[9,15]]}],"files":3,"count":12,"cut":false}
  ```

  `before` and `after` at the top say how many lines each side has, and in a piece the number of its first line on each. `in` is the line of the function a piece stands in, as Git finds it. A hit in a line that did not change has the side `after`. A block holds up to 5,000 lines an answer, with `next` for the rest. The server reads both sides as FILES-VIEW-01 reads a file, so that an older writing shows as text. A picture's sides are raw addresses (S4-12) with `side=before` or `side=after` and the comparison. The switches are `nextUi.diffView`, `{"wrap":true,"beside":false,"spaces":true,"begin":"open","list":"folders"}`, with these values as they come; `spaces` false leaves out changes of spaces. The setting, as the table of Appearance has it: `look.changes`, "Added and removed lines", choice: Green and red, Blue and orange; Green and red; `nextUi.changeColours`, `green` or `blue`; Place More; found by diff, colour blind, colour vision, red, green. It sets `--add` and `--del`: in dark `#6CA6E8` and `#E39A4C`, in light `#1F5FA8` and `#9A4A00`, and the two grounds, `--add-ground` and `--del-ground`, a tenth of each over the code's.
- **Rules:**
  - A change is never told by colour alone: the sign stands at each line, and a screen reader hears "added, line 119".
  - The lines are drawn near the view alone (PERF-P11). A block that is not drawn yet has the height its counts give it, so nothing jumps when its lines come.
  - A file whose change has over 1,500 lines, and one that a tool made (DIFF-FILES-01), begins folded: "Large change, 12,400 lines", or "Made by a tool, 108 lines", with "Show it".
  - What is marked copies as it stands in the file: no numbers, no signs, and side by side only the side it was marked in.
  - Numbers are the file's own, before and after. A press on one marks the line, Shift and a press marks up to there, within one side.
  - More lines come where they belong, and stay for as long as the comparison is shown.
  - With "Leave out changes of spaces" lines that differ in spaces and line ends alone read as unchanged, a file with nothing else says "Only spaces changed." and counts no line, and the head says "Changes of spaces are left out."
  - Where a comparison goes by steps (`by` is `steps`, or `what` is `step`), only the lines the steps kept are there: the thin line between two pieces has no buttons and no count.
  - A file Git keeps through a filter is shown through it: a Git LFS file from the copy Git has on this computer, with nothing loaded from the web for it, any other by `git cat-file --filters`. Where that gives nothing it reads as `kept-apart`.
  - Lines are compared as Git would store them, its rules on line ends among them, so a file that only stands on disk with Windows line ends shows no change.
  - Colours are worked out for each piece by itself.
  - Mod+F finds in all changed files, folded ones and those not read yet too (FIND-BAR-01). A hit opens its block. A filter of the list holds for the find as well.
  - The window looks for the words that differ within a line, in lines of up to 400 characters. They stand out only where most of the line stayed the same.
  - Keys: the changes are one stop for Tab. ArrowDown and ArrowUp go from line to line through heads, lines and the thin lines between pieces, Shift with them marks lines, Alt+ArrowDown and Alt+ArrowUp go from file to file, and side by side ArrowLeft and ArrowRight change the side. On a head Enter folds and Space ticks; on a thin line Enter brings all of its lines in; from a line Tab goes to its "+" and to the piece's "Take this back". The view follows, and what has the keyboard is never folded away under it.
  - Mod and a press on the path in a head opens the file in the editor (FILES-OPENIN-01), a press alone opens it in Files at its first change.
  - A person's theme gives `--add` and `--del` of its own. Blue and orange take their place while they are picked, and hold 4.5:1 on every ground (PRIN-LOOK-01). The colours a program gave its own output stay (`--term-red` and its like).
  - Lines that a harness's step or an earlier build cut say how many are missing, as CONV-STEP-02 does.
- **Checks:**
  - a. Given 5 changed files, then five blocks stand in the list's order with their counts, and a press on `README.md` in the list brings its head to the top of the view, open.
  - b. Given a file the agent created and a staged change beside an unstaged one, then the new file's lines read as added and both changes show under "Not committed" (LEDGER-PANEL-20).
  - c. Given "20 up" pressed, then lines 98 to 117 stand over the piece with their numbers, the block did not jump, and "All" then brings the rest.
  - d. Given Wrap lines switched off, then long lines run on and the block scrolls sideways inside itself, also after a restart and in every thread (LEDGER-PANEL-17).
  - e. Given Side by side at 900 px, then an old and a new line stand on one height; at 600 px there is one column; at 900 px again both.
  - f. Given a file whose indent alone moved, then with the switch it reads "Only spaces changed." and the sum counts none of its lines.
  - g. Given `chart.png` changed, then both pictures show with their sizes; given one that is new, then it alone.
  - h. Given "offset" in a folded and in an unread block, then the find counts all hits and goes into both.
  - i. Given lines marked over a removed and an added one, then Copy gives both without signs and numbers; side by side, one side's lines.
  - j. Given a change of 200 files with 60,000 lines, then the first block shows within 300 ms, at most 200 lines are in the page, and no task takes over 50 ms while it is scrolled.
  - k. Given Blue and orange picked, then the counts under a reply, in Overview and in Diff are blue and orange at once.
- **Test hooks:** `data-tb="diff.block"` with `data-tb-path`, `data-tb-shows`, `data-tb-state="open|folded|reading|part|failed"`; `data-tb="diff.head"` with `aria-expanded`; `data-tb="diff.line"` with `data-tb-sign="same|added|removed"`, `data-tb-before`, `data-tb-after` and `data-tb-marked`; `data-tb="diff.between"` with `data-tb-count`, `data-tb="diff.more"` with `data-tb-value="up|down|all"`; `data-tb="diff.view"` and `data-tb="diff.switch"` with `data-tb-value="wrap|beside|spaces|begin|list"`; `data-tb="diff.columns"` with `data-tb-value="one|two"`; `data-tb="diff.picture"` with `data-tb-side`; `data-tb="settings.row"` with `data-tb-setting="look.changes"`; schemas `changedFile`, `changedLines`, `changesHits`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:16-18`, `:85-97`, `:333-337`, `:361`, `:370-377`; `src/workspace.mjs:187-286`; `ui-next/src/conversation/StepBody.tsx:23-60`; `ui-next/src/theme/tokens.css:96-150`; FIND-BAR-01; LEDGER-PANEL-17, LEDGER-PANEL-20.

### DIFF-FILES-01 The changed files

- **Milestone:** M4.
- **What the person sees:** the list beside the changes has the changed files in their folders, each folder with its sums, or, by View, one after the other with the path. A row has the letter of what happened, the name, "+12 −3", and the tick.

  | Letter | Says |
  |---|---|
  | M | Changed |
  | N | New, also one that Git does not know yet |
  | D | Deleted |
  | R | Moved, with where it was |
  | C | Copied |
  | T | A link became a file, or the other way |
  | ! | In conflict |

  Over the list stand chips for four sorts, each with its number of files, and under the sum of the head what the lines are, added and removed together: "15 code, 10 tests, 2 docs, 108 made by a tool". A press on a chip leaves that sort alone in the list and in the changes; "Without tests" and "Without what a tool made" take one away.

  | Sort | What counts |
  |---|---|
  | Tests | a path with a folder `test`, `tests`, `spec`, `specs`, `__tests__` or `e2e`, a name whose last word before its ending is `test` or `spec`, after a point, a hyphen or a low line ("parser.test.js", "lexer_test.go", never "latest.js"; `TEST_FILE`, `src/routine-command.mjs:213`), or one that begins with `test_` |
  | Made by a tool | lock files (`package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml`, `packages.lock.json`, `go.sum`, `bun.lockb` and `*.lock`), `*.min.js`, `*.min.css`, `*.map`, `*.snap`, what `.gitattributes` marks `linguist-generated`, and a file whose first five lines say "generated" and "do not edit", in any case |
  | Docs | md, mdx, rst, txt, adoc |
  | Code | everything else |

  A file that fits two of them is Made by a tool before Tests, and Tests before Docs.

  **A tick says that the file was read.** It folds the block, brings the next one that is not ticked to the top, and counts in "3 of 12 read". When the agent changes that file again, the tick goes and the row says "changed since you read it". "Without the ones read" is a chip too.
- **States:** per row: not read / read / changed since / being saved / could not be saved, with the tick as it was. The list: in folders / one after the other / narrowed / put away (PANEL-ROOM-01).
- **Data:** S4-18's `files`, `sums` and `left`. Ticks: today a thread keeps a list of paths (`reviewedFiles`, `ui/src/App.jsx:4949-4957`), which stay ticked whatever happens to the file. S4-20 keeps for each path the `id` that was read, in the thread's record under `readChanges`, and writes `reviewedFiles` as well, for the classic UI:

  ```
  → POST /api/workspace/changes/read {"threadId":"th-41","files":[{"path":"src/parser.js","id":"9f2c41","read":true}]}
  ← {"readChanges":{"src/parser.js":{"id":"9f2c41","atMs":1766550000000}}}
  ```

  A path that only `reviewedFiles` names counts as read in the state it has when the server lists it first.
- **Rules:**
  - The letters stand with their word in the tooltip and for a screen reader, and their colour says nothing more. A file Git does not know yet is N, and never the letter Git has for a conflict (LEDGER-PANEL-18, LEDGER-PANEL-141).
  - A whole new folder that Git names as one entry is listed by its files. One that is left out for its name (`node_modules` and its like, when Git does not ignore it) is named at the end: "New files in node_modules/ are not listed."
  - What is not listed always stands at the end, by kind: the files past 5,000, and such a folder. A file that is too large or is no text is listed like any other, and its block says so.
  - A name that does not fit keeps its end and the part where it differs from the others in the list, and names that are the same keep the folder that tells them apart in view, "index.js" as "…/lib/index.js" (`changedPathPlans`, `ui/src/changed-name-fit.js:55-120`; LEDGER-PANEL-18, LEDGER-PANEL-140).
  - A tick is the person's own and for this thread, whatever comparison shows it; in a pull request it is for that one (GIT-CODE-01). A comparison that shows another state of the file shows it without the tick.
  - A tick that cannot be saved goes back, and the row says why with Retry (LEDGER-PANEL-16).
  - A folder's box ticks all its files at once. With some of them ticked it shows a line.
  - A press on a row brings its block to the top of the view and opens it; in a narrow panel it shows the changes at that place.
  - The chips narrow the find and "Take back all" too, and both say so.
  - Keys: PANEL-LIST-01's, Space ticks, ArrowLeft and ArrowRight fold and open folders. Shift+F10 opens FILES-MENU-01.
- **Checks:**
  - a. Given a new folder `docs/new/` with two files that Git does not know, then both are listed with N, and a file in conflict beside them has "!" (LEDGER-PANEL-18, LEDGER-PANEL-141).
  - b. Given changes in `src/latest.js`, `tests/parser.test.js`, `README.md` and `package-lock.json`, then the chips read one each, "Without tests" leaves three files, and the sum under the head names the four counts.
  - c. Given `src/parser.js` ticked, then its block folds, the next one is at the top and the count reads "1 of 4 read"; when the agent edits it, then it is not ticked and says "changed since you read it".
  - d. Given a server that refuses the tick with "database is locked", then the box is as it was, with that reason and Retry (LEDGER-PANEL-16).
  - e. Given `src/index.js` and `lib/index.js` in a list of 160 px, then both rows show enough of the folder to be told apart.
  - f. Given a thread ticked in the classic UI, then its files are ticked here until they change.
  - g. Given 5,000 files, then the list opens within 200 ms and finds "parser" as the person types.
- **Test hooks:** `data-tb="diff.file"` with `data-tb-path`, `data-tb-letter="M|N|D|R|C|T|!"`, `data-tb-sort="code|tests|docs|made"`, `data-tb-read="yes|no|since"`; `data-tb="diff.folder"` with `data-tb-path` and `aria-expanded`; `data-tb="diff.tick"` with `aria-checked`; `data-tb="diff.readCount"` with `data-tb-read` and `data-tb-count`; `data-tb="diff.lines"` (what the lines are); `data-tb="diff.left"` with `data-tb-why="too-many|folder"`; `panel.listChip`; schema `readChanges`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:105-148`, `:307-333`, `:372`; `ui/src/changed-name-fit.js:1-120`; `ui/src/inspector-labels.js:26-90`; `src/workspace.mjs:173-256`; `src/pr-viewed-state.mjs:5-18`; LEDGER-PANEL-16, LEDGER-PANEL-18, LEDGER-PANEL-140, LEDGER-PANEL-141.

### DIFF-REMARK-01 Remarks on lines

- **Milestone:** M4.
- **What the person sees:** a line under the pointer or with the keyboard has a "+" at its number, in the changes and in a file. A press on it opens a small box under the line; with several lines marked it is for all of them. `remark` (Mod+Alt+C) and "Write a remark" in the menu of the text do the same for the marked lines. The person writes what should be different and presses "Add the remark" (Mod+Enter). The next place can follow. A remark for a file as a whole starts at the "+" in the block's head.

  A remark that was added stands under its line, paler, with Change and Remove, and as a chip in the message box: "parser.js, line 119: count from the start". All of them go with the next message. With the first one, an empty message box gets the words "Address the attached review comment.", which the person can change; with several, "Address the attached review comments."

  Over the changes one line counts them: "3 remarks go with your next message", with "Next", which goes from one to the next, and "Take all off".
- **States:** no box / writing (kept, PANEL-MEMORY-01) / being added / added, waiting for the message / sent / could not be added, with the words still in the box / its lines changed since.
- **Data:** the classic takes one comment for a whole file (`ui/src/components/WorkspacePanel.jsx:314-320`; `attachReviewComment`, `ui/src/App.jsx:4919-4925`). A remark is a text file (`POST /api/attachments/text`, `src/gui-server.mjs:3912-3922`) and a chip of the kind `remark` (COMPOSER-CHIP-01), named `review-parser.js.txt`, whose `from` is `{"path","side","line","to","id","of"}`, `of` being the comparison. For a file as a whole the text is the classic's, byte for byte:

  ```
  Code review comment
  File: src/parser.js

  Count from the start of the line, not from its end.
  ```

  For lines it says which, and holds them as they stood:

  ```
  Code review comment
  File: src/parser.js
  Lines: 119-120

  Count from the start of the line, not from its end.

  > 119    return line.length;
  > 120  }
  ```

  A quoted line is `> `, its number as wide as the longest one, two blanks and the line as it stands. One line alone reads "Line: 119". Removed lines read "Lines: 119-120, before the change".
- **Rules:**
  - A remark is for the agent. In a pull request the same box offers "Comment", for the host, beside "Add to the message" (GIT-REVIEW-01).
  - Words that are half written stay when the person goes elsewhere, and the "+" of that line is filled.
  - A remark that could not be added stays in its box with the reason (LEDGER-PANEL-16).
  - Removing the chip removes the remark, and the other way round. The sentence that was put into the message box goes with the last remark, if the person did not touch it.
  - Remove, "Take all off" and the cross of a chip act at once and offer Undo, since the person's words go with them (SIDEBAR-UNDO-01): it brings the remarks back at their lines, with their chips.
  - When the file changes, a remark goes with its lines as far as they can be found, and else says "These lines changed since." What the agent gets is the lines as they stood when it was written.
  - Up to 40 lines are quoted. More are named by their numbers alone.
  - After the message was sent the remarks go from the lines. Its chips lead back to them.
  - Every file takes one: a new one, a deleted one, a picture, one that is not text (LEDGER-PANEL-20).
  - Escape closes an empty box, and leaves one with words as it is. The box is reached by Tab from its line, and Mod+Enter adds.
  - On the start screen remarks go to the new draft.
- **Checks:**
  - a. Given a remark on lines 119 and 120 and one on `README.md` as a whole, when the message is sent, then it goes with two files of the two forms above, each once.
  - b. Given the first remark and an empty message box, then the box reads "Address the attached review comment."; with the second, "Address the attached review comments."; both removed, it is empty again. Given words of the person's in the box, then they stay as they are.
  - c. Given a remark half written on line 40, another thread, a reload and back, then its words are in the box at line 40.
  - d. Given a server that cannot keep the file, then the words stay in the box with the reason, and Add tries again (LEDGER-PANEL-16).
  - e. Given lines marked in an open file, then "+" there makes the same kind of remark, without "before the change".
  - f. Given the agent moving the function 20 lines down, then the remark stands at its line there, and its text still names line 119.
  - g. Given three remarks and "Take all off", then the lines and the message box are without them, the toast reads "Removed 3 remarks", and Undo brings all three back with their words.
  - h. Given the keyboard alone, then ArrowDown reaches line 119 of a change, Shift and ArrowDown mark 120 too, Mod+Alt+C opens the box, and Mod+Enter adds the remark.
- **Test hooks:** `data-tb="diff.remarkAdd"` with `data-tb-line`; `data-tb="diff.remarkBox"` with `data-tb-path`, `data-tb-line`, `data-tb-to` and `data-tb-state="writing|adding|failed"`; `data-tb="diff.remarkSave"`; `data-tb="diff.remark"` with `data-tb-state="waiting|changed-since"`, `data-tb="diff.remarkEdit"`, `data-tb="diff.remarkRemove"`; `data-tb="diff.remarkCount"` with `data-tb-count`, `data-tb="diff.remarkNext"`, `data-tb="diff.remarkTakeOff"`; `data-tb="composer.chip"` with `data-tb-kind="remark"`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:314-320`, `:372`; `ui/src/App.jsx:4786-4838`, `:4919-4925`; `src/gui-server.mjs:3912-3922`; COMPOSER-CHIP-01; LEDGER-PANEL-16, LEDGER-PANEL-20.

### DIFF-BACK-01 Taking changes back

- **Milestone:** M4.
- **What the person sees:** what the agent changed can be taken back where it is shown: one piece ("Take this back" at the piece, under the pointer or with the keyboard on it), one file (in its menu), or everything that is listed ("Take back all" in the menu of Diff's head). It happens at once, and a toast says "Taken back: 1 piece of parser.js" with Undo (SIDEBAR-UNDO-01).

  | Shown | What goes back |
  |---|---|
  | One step, a turn | what that step or turn did, and nothing that came later |
  | The whole thread | what its own turns did, each file as it was before the first of them that changed it; what others changed stays |
  | Not committed | the files as they are in the last commit, whoever changed them; a new file goes |
  | The branch, a commit | nothing: "What is committed is not taken back here." |

  When a later change lies over it, nothing is changed: "Later changes lie over this one in parser.js, so it was not taken back.", with "Show them", which shows the file as it is not committed.

  The way back stays once the toast has gone: the menu of Diff's head has "Taken back lately", the newest first, each with its time and its files ("14:02, 4 files", their names in the tooltip) and "Put it back". Files that went back with the conversation stand there too, "14:02, 5 files, with the conversation" (CHECKPOINT-BACK-01).
- **States:** possible / under way / taken back, with Undo / taken back in part, naming what stayed / refused, with why / put back, by Undo or later from the list / put back in part, naming what changed again.
- **Data:** S4-21. Before anything changes the server writes the bytes of each file it will touch, and of the index, into a folder of their own beside the checkpoints, as going back to a checkpoint does (`src/checkpoint-service.mjs:896-929`), for a folder of another environment too. A record goes with them that outlives a restart: the last 20 of a folder stand there, each for 14 days or until it was put back. `what` of one is the comparison it was taken back from, or `back` for files that went back with the conversation; putting those back leaves the conversation as it is. In a thread the server also makes a file checkpoint (CHECKPOINT-KEEP-01) named "Before changes were taken back". On the start screen `threadId` is null and no checkpoint is made.

  ```
  → POST /api/workspace/changes/back {"root":"H:/work/parser","environmentId":null,"threadId":"th-41","what":"turn","turnId":"tu-8","files":[{"path":"src/parser.js","id":"9f2c41","pieces":[0]}]}
  ← {"done":[{"path":"src/parser.js","pieces":[0]}],"stayed":[],"undoId":"back-7c1","checkpointId":"cp-44"}
  ← 409 {"code":"later-changes","files":["src/parser.js"],"error":"Later changes lie over this one."}
  → POST /api/workspace/changes/back {"threadId":"th-41","undoId":"back-7c1"}
  ← {"done":[{"path":"src/parser.js"}],"stayed":[]}
  → GET /api/workspace/changes/back?root=H%3A%2Fwork%2Fparser&environmentId=
  ← {"back":[{"undoId":"back-7c1","atMs":1766550400000,"threadId":"th-41","what":"uncommitted","files":4,"paths":["src/parser.js","…"]}]}
  ```

  `pieces` counts the pieces of that file as S4-19 gave them for this `id`, from 0; without it the whole file is meant. A file that is still as the turn left it goes back to the bytes it had before; in the whole thread that is the last of its turns that changed the file, and the bytes from before the first. Any other piece goes back by its lines: the server looks for the new lines where they stand now, puts the old ones in their place, and refuses with `later-changes` where they are not there as they were.

  | `code` | Reads |
  |---|---|
  | `later-changes` | Later changes lie over this one in {file}, so it was not taken back. |
  | `changed-meanwhile` | {file} changed while you looked at it. Here is how it stands now. (Diff has read it again) |
  | `turn-runs` | Wait for the turn to end, or stop it. |
  | `no-git` | This folder has no Git repository. |
  | `committed` | What is committed is not taken back here. |
  | `not-allowed` | Trebell Code is not allowed to write {file}. |
  | `no-room` | There is no room to keep the way back, so nothing was taken back. |
- **Rules:**
  - It is off while a turn runs in this folder, in this thread or another (GIT-BRANCH-01's rule), and in a folder without Git. So is putting it back.
  - No question comes first, since Undo brings all of it back, from the toast and later from the list: the files as they were, new ones and what was staged too. Where the way back cannot be kept, nothing is changed.
  - What others changed is never taken back from a turn or from the whole thread, and "Take back all" does not count it. Only Not committed takes every change of the folder.
  - A file that a turn of another thread changed in the same time is never taken back whole, though it still reads as this turn left it: only the pieces this turn's own steps wrote go back, and the rest is named.
  - While it runs, the button that was pressed reads "Taking back" and takes no second press, with a clock from 10 s on. It runs to its end.
  - Undo leaves alone a file that was changed again since, and names it: "Put back, but for parser.js, which changed again."
  - Of several files each is done for itself. What could not be taken back stays and is named; nothing is left half done in one file.
  - What is staged stays staged, but for the staged part of what goes back, which goes with it. The commits, the branch and the conversation stay as they are, and the agent is not told: it reads the files again when it works on them.
  - A piece of a picture or of a file that is not text is the whole file.
  - An edit of the person's that waits for that file stays, with FILES-EDIT-01's line over it.
  - "Take back all" goes by the filter that is on, and its entry says how many: "Take back all, 4 files".
  - With remarks at a piece that is taken back, the remarks stay in the message.
  - In a project with several repositories taking back a turn goes to each that has a checkpoint of it, as one act with one Undo; one without is named (PROJECT-REPOS-01).
- **Checks:**
  - a. Given a turn with two pieces in `src/parser.js`, when the first is taken back, then the file has the second alone, the list reads the new counts, and Undo within 5 s brings the first back.
  - b. Given a later turn that changed the same lines, then nothing is changed, the sentence stands there, and "Show them" shows the file under Not committed.
  - c. Given a new file taken back under Not committed, then it is gone from the folder, and Undo brings it back byte for byte.
  - d. Given a turn that runs in the folder, then every "Take this back" is off with "Wait for the turn to end, or stop it."
  - e. Given 4 files of which one cannot be written, then 3 are taken back, the fourth is named with why, and Undo puts back the 3.
  - f. Given the file changed between the read and the press, then nothing is changed and Diff shows it as it stands.
  - g. Given one line staged in a file whose other piece is taken back, then that line is still staged.
  - h. Given 4 files taken back under Not committed and Trebell Code started again an hour later, then "Taken back lately" has them with their time, and "Put it back" brings the four back byte for byte, one of them staged as it was.
  - i. Given a thread in the project's folder and a file that another thread changed since its first turn, when all of The whole thread is taken back, then that file is as it was.
  - j. Given a disk without room for the way back, then no file is changed and the sentence says so.
  - k. Given the start screen with parser picked and "Take back all" under Not committed, then it works, with Undo and in the list, and no thread has a checkpoint of it.
- **Test hooks:** `data-tb="diff.takeBack"` with `data-tb-of="piece|file|all"`, `data-tb-count` and `data-tb-state="idle|doing"`; `data-tb="diff.takenBack"` (the list), `data-tb="diff.takenBackItem"` with `data-tb-undo-id` and `data-tb-count`, `data-tb="diff.putBack"`; `data-tb="diff.takeBackFailed"` with `data-tb-code`; `data-tb="diff.showLater"`; `data-tb="toast.undo"`; schemas `changesBack`, `changesBackResult`.
- **Sources:** `src/checkpoint-service.mjs:847-976`; `src/gui-server.mjs:3485-3521`; SIDEBAR-UNDO-01; CHECKPOINT-KEEP-01.

### DIFF-STATE-01 What Diff shows when there is nothing to show, and where it stays

- **Milestone:** M4.
- **What the person sees:** Diff says which of these it is, and what to do:

  | When | Words | With |
  |---|---|---|
  | reading, from 200 ms on | Reading the changes | |
  | "The last turn" was picked, and it changed nothing | The last turn changed no file. | An earlier turn, when there is one; Not committed, when there is something |
  | no turn changed anything yet | No turn of this thread has changed a file yet. | Not committed, when there is something |
  | nothing is uncommitted | Everything is committed. | The branch, when it has something |
  | the branch has nothing of its own | {branch} has no change of its own since {base}. | Since another branch |
  | the branch is the one it is compared with | This is {branch} itself, so there is nothing to compare it with. | Since another branch |
  | the filter hides everything | Every changed file is hidden by the filter. | Clear |
  | no Git, or one that does not work | GIT-NONE-01's sentence for it, "This folder has no Git repository." and what follows, or why Git cannot be asked | what GIT-NONE-01 offers |
  | no project any more | This chat has no project. | |
  | a turn or a commit that is not there any more | This is not there any more. | The last turn |
  | could not be read | PANEL-FAIL-01 | Retry |

  Diff is again as it was left: what it compared, the file and the line at its top, the folds, the filter. Whether files begin open or folded is View's "Files begin".
- **States:** those of the table; reading for the first time / read / read again behind / an earlier answer kept beside a failure.
- **Data:** today the reads of the working tree are numbered, and one that is older than what shows is dropped (`refreshDiff`, `ui/src/components/WorkspacePanel.jsx:179-184`, `:212-222`); the folder's word that it is no repository (`src/workspace.mjs:280-285`); what is kept (PANEL-MEMORY-01).
- **Rules:**
  - Until the first answer Diff says that it reads, never that nothing changed (LEDGER-PANEL-19).
  - Every read has a number. One that comes after a later one has landed is dropped; one that comes while later ones are still on their way shows, so that a long turn with many changes is never without a view (LEDGER-PANEL-21). An answer for another comparison, folder or thread is dropped.
  - A long reason stays in its place, wraps and scrolls inside itself, and pushes nothing out of the panel (LEDGER-PANEL-19).
  - A General chat has Diff off (PANEL-TABS-01). When it comes to show while its tab was Diff, as Back from a project's thread can do, the tab stays picked and its place reads "This chat has no project."; it is never changed to Files by itself, so Back goes on leading out of the chat (LEDGER-PANEL-22).
  - The place is kept by file and line, not by pixels. When that file is no longer in the comparison, Diff stands at its top.
  - A fold the person made counts over "Files begin", for this comparison and until the file changes.
- **Checks:**
  - a. Given a first read of 2 s, then "Reading the changes" stands from 200 ms on and no sentence of the table before the answer; the panel's tabs and the picker can be used meanwhile (LEDGER-PANEL-19).
  - b. Given three reads started 100 ms apart that answer in the order 1, 3, 2, then 1 shows, then 3, and 2 changes nothing (LEDGER-PANEL-21).
  - c. Given a folder that is no repository with a reason of 40 lines, then the sentence stands in one line, the reason scrolls in its box, and the head stays in view.
  - d. Given a General chat opened by Back while Diff showed, then its place says that the chat has no project, and another Back leads on (LEDGER-PANEL-22).
  - e. Given `src/lib/tokens.js` at line 40 at the top, two folded blocks and the filter Code, when the person goes to another thread and back, then all of it is as it was; after a reload too.
  - f. Given a turn that changed 3 files, then one that changed none, and 2 files not committed, then Diff still shows the 3; when the person picks "The last turn", then "The last turn changed no file." shows with "An earlier turn" and "Not committed", and a press on the second shows the two.
- **Test hooks:** `data-tb="diff"` with `data-tb-state="reading|read|refreshing|failed|none"` and, for none, `data-tb-why="turn|thread|committed|branch|base|filter|git|project|gone"`; `data-tb="diff.none"` with `data-tb="diff.instead"` and `data-tb-value`.
- **Sources:** `ui/src/components/WorkspacePanel.jsx:158-163`, `:179-184`, `:212-231`, `:369-377`; `src/workspace.mjs:280-285`; PANEL-FAIL-01; LEDGER-PANEL-19, LEDGER-PANEL-21, LEDGER-PANEL-22.

## What loads when, and what is measured

Each part is code of its own that loads with the first use of it (PERF-BUDGET-02, PERF-BUDGET-05). The sizes are targets until the part is built; its limit is then the size measured, as PERF-BUDGET-03 says.

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The frame: tabs, the row of what is open, the shared list | the panel's first opening | 12 KB | a press on a tab whose code is there shows it within 100 ms | PANEL-TABS-01 |
| Overview | its first showing | 8 KB | 100 ms from what the window holds, at most 3 requests | PANEL-OVERVIEW-01 |
| Files: the tree, finding, searching | Files' first showing | 16 KB | a folder of 12,000 files within 300 ms; a find in 60,000 names within 150 ms of a key; the first hits of 20,000 files within 500 ms | FILES-TREE-01, FILES-FIND-01, FILES-SEARCH-01 |
| The viewer of text | the first open file | 16 KB, and the colours there are (`ui-next/src/code/colours.ts`) | a file of 2 MB within 300 ms, a log of 70 MB within 500 ms, no task over 50 ms while it is scrolled | FILES-VIEW-01 |
| The other kinds, but for PDF | the first such file | 45 KB together, in three parts: tables and databases; documents, sheets, slides and notebooks; the rest | the first part of a 5 MB workbook within 2 s | FILES-KINDS-01 |
| PDF | the first PDF | 420 KB with its worker | the first page of a 20 MB file within 1 s | FILES-KINDS-01 |
| The editor | the first Edit | 115 KB | a key shows within one frame in a file of 2 MB | FILES-EDIT-01 |
| Diff: the list, the blocks, remarks | Diff's first showing | 24 KB | 200 files with 60,000 lines: the first block within 300 ms, at most 200 lines in the page | DIFF-VIEW-01 |
| Log, its four views | Log's first showing | 16 KB | 100 events within 100 ms of their answer | PANEL-LOG-01 |

At idle, with the panel open on any tab of this chapter and no turn running, nothing is asked for 10 s and nothing moves (PERF-P6). While a turn runs, a tab that does not show reads and draws nothing (PERF-P1's counts hold with the panel open).

## What the search of Settings finds here

These are set where they are used and have no row in Settings. Its search finds them all the same, and opens the panel at them (SETTINGS-SEARCH-01).

| Found by | Name | Kept in | Opens |
|---|---|---|---|
| overview, lines, summary, card | Lines of Overview | `nextUi.overview` | Overview, with "Choose lines" |
| diff, wrap, side by side, split, whitespace, spaces, folded, tree | How changes are shown | `nextUi.diffView` | Diff, with View |
| wrap, long lines, files | Wrap lines in files | `nextUi.fileView` | Files |
| editor, open in, Visual Studio Code, Cursor, JetBrains, Zed | Your editor | `nextUi.editor` | the list of editors (FILES-OPENIN-01) |
| search, case, whole words, pattern | How files are searched | `nextUi.fileSearch` | Files on Text |

## The server and desktop work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-2 | The folder watch: `trebell/folder/watch`, `trebell/folder/changed`, the hello's feature `folders` | FILES-LIVE-01 |
| S4-6 | `GET /api/workspace/folder`: one folder of the tree, with what Git ignores, links and chains | FILES-TREE-01 |
| S4-7 | `GET /api/workspace/search?for=panel`: folders, ignored files, tracked `build` and `dist`, the letters that fit | FILES-FIND-01 |
| S4-8 | `GET /api/workspace/text`: searching the text for the person, answered file by file | FILES-SEARCH-01 |
| S4-9 | `POST /api/workspace/where`: one reader of file names and their lines for every chapter | FILES-OPEN-01 |
| S4-10 | `GET /api/workspace/file?for=panel`: kinds, older writings, 2 MB in one piece, a file outside to read only, one as it stood in a commit | FILES-VIEW-01 |
| S4-11 | `GET /api/workspace/lines`: a long file in pieces, and finding in it | FILES-VIEW-01 |
| S4-12 | The raw address: names in any script, more kinds, a version, saving, a picture inside a document, a side of a comparison | FILES-KINDS-01, FILES-LIVE-01, DIFF-VIEW-01 |
| S4-13 | The page server, on an origin of its own, and `POST /api/workspace/page` | FILES-KINDS-01 |
| S4-14 | `POST /api/workspace/document`: tables, documents, sheets, slides and notebooks by their parts, and a key that stands for a file whose lock was opened | FILES-KINDS-01 |
| S4-15 | `POST /api/workspace/inside`: archives and databases | FILES-KINDS-01 |
| S4-16 | `PUT /api/workspace/file` for the new UI: every line keeps its end, a code with each refusal | FILES-EDIT-01 |
| S4-17 | The desktop: an editor at the line in its project's window, the file itself on the clipboard, saving a copy, a picture the system can draw | FILES-OPENIN-01, FILES-MENU-01, FILES-KINDS-01 |
| S4-18 | `GET /api/workspace/changes`: the files of any comparison, with counts, sorts, states and what is left out | DIFF-SCOPE-01 |
| S4-19 | A changed file's lines, the lines between, and finding in all of them | DIFF-VIEW-01 |
| S4-20 | `POST /api/workspace/changes/read` and `readChanges`: ticks that go when the file changes | DIFF-FILES-01 |
| S4-21 | `POST` and `GET /api/workspace/changes/back`: a piece, a file or all taken back, and the way back from it, kept for 14 days and over a restart | DIFF-BACK-01 |
| S4-22 | `GET /api/context/given`: what went with each of the last 20 messages of a thread | PANEL-GIVEN-01 |
| S4-23 | `GET /api/traces` with kinds, trouble, a cursor and the turns it holds | PANEL-LOG-01 |
| S4-24 | `GET /api/harnesses/behind`: the harness, the session and what it can do, for one thread | PANEL-HARNESS-01 |

S4-25 to S4-29 were not needed.

Two new development dependencies come with this chapter, both under free licences and both used in the new UI's bundle alone: `pdfjs-dist` (Apache-2.0) and the packages of CodeMirror 6 (MIT).

## Later

- **M5:** the look of every tab at every size, zoom and theme; where the keyboard goes after every action; LEDGER-PANEL-15, LEDGER-PANEL-23, LEDGER-PANEL-128 to LEDGER-PANEL-132, LEDGER-PANEL-134 and LEDGER-PANEL-135, whose rules stand here already where they shape a part (FILES-SEND-01, DIFF-FILES-01, PANEL-TABS-01, LAYOUT-NARROW-01).

## Carried

### Ledger rows

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-DESK-6 | FILES-OPENIN-01, restated: one pick for every place that opens an editor, and a failure under the button that was pressed |
| LEDGER-PANEL-1 | FILES-LIVE-01, FILES-TREE-01, restated: by the folder's watch, not by the frames of a turn |
| LEDGER-PANEL-2 | FILES-VIEW-01, FILES-OPEN-01, PANEL-FAIL-01 |
| LEDGER-PANEL-3 | FILES-VIEW-01 |
| LEDGER-PANEL-4 | PANEL-TABS-01, FILES-TREE-01 |
| LEDGER-PANEL-5 | FILES-EDIT-01, restated: opening another file loses nothing, so only closing and Done ask |
| LEDGER-PANEL-6 | FILES-EDIT-01 |
| LEDGER-PANEL-7 | FILES-EDIT-01 |
| LEDGER-PANEL-8 | FILES-EDIT-01, FILES-KINDS-01 (`binary`) |
| LEDGER-PANEL-9 | FILES-OPEN-01, FILES-TREE-01 (Refresh) |
| LEDGER-PANEL-10 | FILES-VIEW-01, FILES-KINDS-01 (S4-13) |
| LEDGER-PANEL-11 | FILES-EDIT-01, PANEL-MEMORY-01 |
| LEDGER-PANEL-12 | FILES-FIND-01 |
| LEDGER-PANEL-13 | FILES-KINDS-01, with CONV-TEXT-01 |
| LEDGER-PANEL-14 | FILES-OPENIN-01 |
| LEDGER-PANEL-16 | PANEL-FAIL-01, DIFF-FILES-01, DIFF-REMARK-01 |
| LEDGER-PANEL-17 | DIFF-VIEW-01 |
| LEDGER-PANEL-18 | DIFF-FILES-01, restated: a new folder is listed by its files |
| LEDGER-PANEL-19 | DIFF-STATE-01, restated: Files and Diff are two tabs, so there is no second switch to agree with |
| LEDGER-PANEL-20 | DIFF-VIEW-01, DIFF-REMARK-01 |
| LEDGER-PANEL-21 | DIFF-STATE-01 |
| LEDGER-PANEL-22 | DIFF-STATE-01, PANEL-TABS-01 |
| LEDGER-PANEL-85 | PANEL-GIVEN-01 |
| LEDGER-PANEL-86 | FILES-SEARCH-01 |
| LEDGER-PANEL-87 | PANEL-GIVEN-01; that each send carries it is WIRE-SUBMIT-02's |
| LEDGER-PANEL-116 | PANEL-LOG-01 |
| LEDGER-PANEL-119 | PANEL-LOG-01 |
| LEDGER-PANEL-120 | PANEL-LOG-01 |
| LEDGER-PANEL-121 | PANEL-LOG-01, PANEL-LIST-01 |
| LEDGER-PANEL-125 | PANEL-MEMORY-01, with LAYOUT-PANEL-01 |
| LEDGER-PANEL-126 | PANEL-ROOM-01, with LAYOUT-SHELL-01 and LAYOUT-RESIZE-01 |
| LEDGER-PANEL-127 | PANEL-TABS-01 |
| LEDGER-PANEL-139 | PANEL-FAIL-01, restated: the action and the reason are two sentences |
| LEDGER-PANEL-140 | DIFF-FILES-01, PANEL-OPEN-01 |
| LEDGER-PANEL-141 | DIFF-FILES-01, restated: names come from the server unquoted |
| LEDGER-PANEL-142 | FILES-LIVE-01, restated: by the folder a change is in, whoever made it |
| LEDGER-PANEL-144 | PANEL-HARNESS-01 |
| LEDGER-PANEL-145 | PANEL-LOG-01, restated: kinds in plain words, and a harness filter only where a thread had several |
| LEDGER-PANEL-151 | FILES-VIEW-01 |
| LEDGER-PANEL-162 | FILES-SEARCH-01, FILES-FIND-01 |
| LEDGER-PANEL-163 | FILES-RELATED-01 |
| LEDGER-PANEL-164 | PANEL-MAP-01 |
| LEDGER-PANEL-165 | PANEL-GIVEN-01 |
| LEDGER-PANEL-166 | PANEL-HARNESS-01 (ready or not), PANEL-OVERVIEW-01 (the approval that waits), restated |
| LEDGER-PANEL-167 | PANEL-HARNESS-01 |
| LEDGER-PANEL-177 | FILES-SEARCH-01, restated: every text file is looked through alike, and what was not is named |
| LEDGER-PANEL-178 | PANEL-GIVEN-01 |
| LEDGER-PANEL-179 | PANEL-HARNESS-01 (its connection, the harness, the context used), PANEL-LOG-01 (the steps), AGENTS-RUNNING-01 (the computer's load), restated |
| LEDGER-PANEL-183 | FILES-SEND-01 |
| LEDGER-PANEL-185 | FILES-SEND-01, FILES-OPEN-01 |

From earlier steps:

| Row | Carried by |
|---|---|
| LEDGER-CONV-22 | DIFF-SCOPE-01, with CONV-CHANGES-01 |
| LEDGER-CONV-141 | PANEL-LOG-01, with CONV-FOLD-01 |

### Features

| Feature | Carried by |
|---|---|
| P-347 | DIFF-VIEW-01, DIFF-FILES-01 |
| P-352 | DIFF-REMARK-01 |
| P-353 | DIFF-SCOPE-01 (S4-18), with CHECKPOINT-KEEP-01 |
| P-354 | PANEL-OPEN-01 |
| P-355 | FILES-TREE-01 (S4-6), FILES-FIND-01 (S4-7) |
| P-375 | DIFF-SCOPE-01 (S4-18) |
| P-395 | PANEL-OVERVIEW-01; in the list of models COMPOSER-MODEL-01 |
| P-404 | FILES-LIVE-01 (S4-2, S4-12) |
| P-405 | FILES-KINDS-01 (S4-12), DIFF-SCOPE-01 (S4-18) |
| P-422 | FILES-SEND-01 |
| P-439 | FILES-SEARCH-01 (S4-8) |
| P-440 | FILES-OPEN-01, FILES-VIEW-01 |
| P-441 | FILES-EDIT-01 |
| P-442 | FILES-KINDS-01, with CONV-TEXT-05 for the diagrams |
| P-443 | FILES-KINDS-01, FILES-OPEN-01 |
| P-444 | FILES-VIEW-01, with FIND-BAR-01 |
| P-446 | DIFF-VIEW-01 (S4-19) |
| P-447 | DIFF-VIEW-01 (S4-18, S4-19) |
| P-448 | DIFF-FILES-01, PANEL-ROOM-01 |
| P-487 | DIFF-SCOPE-01, PANEL-WAYS-01, FILES-OPEN-01 |
| P-513 | FILES-LIVE-01 (S4-2) |
| P-572 | PANEL-OVERVIEW-01 |
| P-573 | PANEL-OVERVIEW-01 |
| P-574 | PANEL-MEMORY-01 |
| P-575 | PANEL-WAYS-01 |
| P-576 | DIFF-VIEW-01 |
| P-577 | DIFF-VIEW-01 (S4-19), with FIND-BAR-01 |
| P-578 | DIFF-FILES-01 (S4-18) |
| P-579 | DIFF-STATE-01, PANEL-MEMORY-01 |
| P-580 | DIFF-VIEW-01, FILES-MENU-01 |
| P-581 | FILES-MENU-01 (S4-17) |
| P-582 | FILES-OPENIN-01 (S4-17) |
| P-583 | FILES-VIEW-01 |
| P-584 | FILES-KINDS-01 (S4-13) |
| P-585 | FILES-KINDS-01 (S4-14) |
| P-586 | FILES-VIEW-01 (S4-11) |
| P-587 | FILES-VIEW-01 (S4-10), DIFF-VIEW-01 (S4-19) |
| P-588 | FILES-VIEW-01 |
| P-589 | PANEL-ROOM-01 |
| P-590 | FILES-SEND-01 |
| P-591 | FILES-TREE-01 (S4-6) |
| P-592 | PANEL-OPEN-01 |
| P-593 | DIFF-VIEW-01 (S4-12, S4-19) |
| P-594 | FILES-KINDS-01 (S4-14) |
| P-595 | FILES-KINDS-01 (S4-14) |
| P-612 | FILES-MENU-01; the branch, the worktree's folder and the command that fetches a pull request: GIT-TAB-01, SIDEBAR-MENU-01, GIT-PULL-01 |
| P-668 | FILES-MENU-01, with CONV-LINKS-01 |
| P-669 | FILES-OPEN-01 |
| P-702 | DIFF-VIEW-01 (`look.changes`) |
| P-704 | FILES-KINDS-01 (S4-15) |
| P-705 | FILES-KINDS-01 (S4-14, S4-15, S4-17); of disk images ISO opens, the others are named as what they are |
| P-719 | FILES-KINDS-01 (S4-12) |
| P-765 | FILES-SEND-01 |
| P-787 | FILES-SEARCH-01 |
| P-796 | PANEL-TABS-01, PANEL-ROOM-01, PANEL-MEMORY-01 |
| P-797 | FILES-TREE-01, FILES-LIVE-01 |
| P-798 | FILES-FIND-01 |
| P-799 | FILES-VIEW-01 |
| P-800 | FILES-EDIT-01 |
| P-801 | FILES-KINDS-01 |
| P-802 | FILES-OPENIN-01, FILES-MENU-01 |
| P-803 | FILES-LIVE-01 |
| P-804 | DIFF-SCOPE-01 |
| P-805 | DIFF-VIEW-01 |
| P-806 | DIFF-FILES-01 (S4-20) |
| P-807 | DIFF-FILES-01, DIFF-SCOPE-01 |
| P-853 | PANEL-MEMORY-01, with LAYOUT-SIZE-01 |

Left out: none.

What the classic has and this chapter does not, by decision: the switch between Files and Changes inside one tab, since each has its own; "Search" as a button beside a field, which searches by itself; the harness, provider and ids in every row of the trace, which stand in an opened row; processor, memory and disk in the panel, which the page Running has; "Reused" and "Reparsed" of the project's index, which tell the person nothing they can act on.
