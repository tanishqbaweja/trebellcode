# 08 Palette and find

The command palette: one field from which the person runs a command, opens a thread or starts a thread in a project, from the keyboard. From M4 it holds every command, finds files, settings and what was said in any thread, and puts the best match first. The find bar finds in what shows: a thread, a file, the changes, a terminal, a page. The page All threads is SIDEBAR-ALL-01's. The words are in `strings.md` under `palette.*` and `find.*`.

In M1 the palette holds the commands of the M1 surfaces, the threads the sidebar holds and the projects. It reads nothing the window does not already hold, except the projects' list.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`, those of its M4 parts and of the items first written for M4 as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): New: PALETTE-RANK-01 (the best match first), PALETTE-SAID-01 (what was said in any thread), FIND-BAR-01 (find in what shows). PALETTE-OPEN-01: from a terminal and from a page of Browser, and what is on its way when it closes. PALETTE-LIST-01: six groups, every command, one group alone, what is off and why. PALETTE-RUN-01: where files, messages and settings open, and a command that fails. What waited for M4 is written, so "Later" keeps M5 alone. Reason: 07-terminal, the pages and the panel of step 4.
- 2026-12-25 (M4-spec): What waits for M4 names the find bar in a page of Browser. Reason: 21-browser (BROWSER-ADDRESS-01).
- 2026-12-24 (M3-spec): PALETTE-RUN-01: Settings and Usage open their windows. PALETTE-LIST-01: Cover private details, or Show private details, is a command. Reason: SETTINGS-WINDOW-01, SETTINGS-PRIVATE-01.
- First written for `spec-M1-3` (R1-4).

```
+---------------------------------------------------------+
| [ Search for a command, a thread or a project        ]  |
| Commands                                                |
| > New thread                                    Ctrl+N  |
|   Stop the turn                                         |
|   Hide the sidebar                              Ctrl+B  |
| Threads                                                 |
|   Fix the parser's offsets                   parser  5m |
| Projects                                                |
|   New thread in docs                                    |
+---------------------------------------------------------+
```

## The palette

### PALETTE-OPEN-01 Opening and closing the palette

- **Milestone:** M1, M4 (from a terminal and a page of Browser).
- **What the person sees:** Ctrl+K, the sidebar's "Search or jump to" (SIDEBAR-TOP-01) or `/palette` in the composer (COMPOSER-SLASH-01) opens the palette over the window, in the middle near its top, with the keyboard in its field. Keys typed right after Ctrl+K land in the field, also on its first opening while its code loads; the field starts empty each time. Escape, Ctrl+K again or a press outside closes it with nothing done, and the keyboard goes back to where it was before it opened (LAYOUT-FOCUS-01). While it is open, nothing behind it reacts to the keyboard, and a turn running behind it goes on streaming.
- **States:** closed / opening (its code loading, its field already taking keys) / open.
- **Data:** `commandPalette`, Ctrl+K, which runs in every context (`ui/src/keybindings.js:3`); the classic's palette (`ui/src/components/CommandPalette.jsx`) and its commands (`paletteActions`, `ui/src/palette-actions.js:7-39`); the palette is the new UI's lazy code (PERF-BUDGET-02).
- **Rules:**
  - The palette is a layer: Escape closes it and nothing under it (KEYS-LAYER-01).
  - It opens drawn at once: until its code is in, the field takes keys and the lists read "Loading"; the keys typed meanwhile narrow the lists, and an Enter typed meanwhile runs the highlighted entry, once its code is in.
  - Opening the palette never changes the composer's draft or caret.
  - From M4 its key works in a terminal, which leaves it to the palette (TERMINAL-KEYS-01), and in a page of Browser, where the keyboard is outside this page: there the desktop's main process gives it the key, and the keys typed right behind it go into the field in their order (BROWSER-TAB-01). The arrows pressed while the lists are on their way move the highlight once they are there (LEDGER-PAL-6). Over a page of Browser no part of the palette is covered (BROWSER-TAB-01).
  - From M4 closing it ends the searches it began, on the server too, and what comes late changes nothing.
- **Checks:**
  - a. Given the keyboard in the composer with a draft, when the person presses Ctrl+K and types "new", then the field reads "new" and the draft is unchanged.
  - b. Given the palette open, when the person presses Escape, then it closes and the keyboard is back in the composer at its caret.
  - c. Given the palette's code not yet loaded, when the person presses Ctrl+K, types "new" and presses Enter, then once the code is in, the New thread entry runs, once.
  - d. Given a running turn, when the palette opens, then the turn's text goes on growing behind it.
  - e. (M4) Given the keyboard in a page of Browser, and in a terminal that runs a shell, when Ctrl+K is pressed and "new" typed at once, then the field reads "new", and neither the page nor the shell got a letter (LEDGER-PAL-5).
  - f. (M4) Given the palette's code held back for a second, then what stands there looks like the palette with its field, Escape closes it, and ArrowDown and Enter typed meanwhile run the second entry once the code is in (LEDGER-PAL-6).
- **Test hooks:** `data-tb="palette"` with `data-tb-state="loading|open"`; `data-tb="palette.field"`.
- **Sources:** `ui/src/keybindings.js:3`; `ui/src/components/CommandPalette.jsx`; `ui/src/palette-actions.js:7-39`; LEDGER-THREAD-111, LEDGER-COMP-181, LEDGER-PAL-5, LEDGER-PAL-6.

### PALETTE-LIST-01 What the palette lists

- **Milestone:** M1 (commands, threads by their title and project, projects), M4 (every command, what the conversations say, and the threads past the sidebar's).
- **What the person sees:** three groups, each under its name. Commands: the commands of the M1 surfaces that apply where the person is, each with its key where it has one: New thread, New General chat, Open a folder, Stop the turn (while the shown thread's turn runs), Pin or Unpin the thread, Settle or Un-settle the thread, Rename the thread, Copy the thread's ID (each of these while a thread shows), Hide or Show the sidebar, Show or Hide the right panel, Switch to light or Switch to dark, Cover private details or Show private details (M3), Search threads, Choose a model, Settings, Usage and Back to classic. Threads: the threads the sidebar holds, each with its project and its age. Projects: each project as "New thread in" its name. Before anything is typed, the palette lists the commands, the 8 threads with the newest activity and the projects, opened last first. Typing narrows each group to the entries whose words hold every word typed, case aside: a command by its name, a thread by its title or its project's name (as SIDEBAR-SEARCH-01), a project by its name or its folder. Nothing that matches reads "Nothing matches". ArrowDown and ArrowUp move the highlight through the groups, Page Down and Page Up by a view, and the highlight starts on the first entry.

  From M4 it has six groups, always in this order, and each entry says in quiet text what it is about:

  | Group | `data-tb-group` | Holds | Before anything is typed | At most, beside others | Its second text |
  |---|---|---|---|---|---|
  | Commands | `commands` | every command that can run here (below) | all of them, the five used last first | 8 | what it acts on: the branch at Git, the command line of an action, the words of a goal |
  | Threads | `threads` | every thread, by its title, its project and its linked pull requests and issues, archived ones too, marked; once something is typed also helper threads and side questions, with whose they are | the 8 with the newest activity | 8 | its project, harness, state and age |
  | Files | `files` | files of the shown project, in a General chat of its own folder and on a page of the main column none, as FILES-FIND-01 finds them, "parser:118" too | nothing | 6 | its folder |
  | Messages | `messages` | what was said (PALETTE-SAID-01) | nothing | 5 | the thread, who and when |
  | Settings | `settings` | every single setting of Settings and Usage (SETTINGS-SEARCH-01) | nothing | 5 | its section |
  | Projects | `projects` | "New thread in" each project, favourites first, then those opened last | all of them | 5 | its folder, and the WSL system or the linked computer |

  Files, Messages and Settings come from two letters on. A group with more ends with "All 23", which shows that group alone, with its name before the words in the field; Backspace at the start of the field, or Escape, brings the others back. A `>` typed first leaves Commands alone.

  **What stands in Commands:**

  | From | Which |
  |---|---|
  | KEYS-TABLE-01, KEYS-TABLE-02 | each command that can run where the person is, by its name, with its key. One with two sides reads what it would do now, by the table under this one |
  | The menu of the shown thread (SIDEBAR-MENU-01) | each of its entries that is no command of those tables, such as Copy path, Move to, which goes on with its places, Link a pull request or an issue, Private |
  | The project's actions (TERMINAL-ACTIONS-01) | "Run Dev server", and "Stop Dev server" while it runs, with its own key |
  | The look | "Theme: Midnight", for each theme of the mode that shows; "Mode: Dark", "Mode: Light", "Mode: As this computer". They show no key, since `cycleTheme` and `cycleAppearance` step on and pick none of them (LEDGER-KEY-2) |
  | What the message box keeps | Recipes, each recipe by its name (COMPOSER-RECIPE-01), Drafts put aside with their number (COMPOSER-ASIDE-01) |
  | Places without a command of their own | What the agent was given (PANEL-GIVEN-01), Helpers of the thread (AGENTS-LIST-01), Clone a repository, New project, Back to classic |

  | Command | Reads |
  |---|---|
  | `threadPin`, `threadSettle` | "Pin the thread" or "Unpin the thread"; "Settle the thread" or "Un-settle the thread" |
  | `threadSnooze`, `threadArchive` | "Snooze the thread" or "Wake the thread"; "Archive the thread" or "Bring the thread back" |
  | `threadUnread` | "Mark as unread" or "Mark as read" |
  | `sidebarToggle`, `rightPanelToggle` | "Hide the sidebar" or "Show the sidebar"; "Show the right panel" or "Hide the right panel" |
  | `rightPanelMaximize` | "Maximize the right panel" or "Restore the right panel" |
  | `diffToggle`, `previewToggle` | "Show the changes" or "Hide the changes"; "Show the Browser tab" or "Hide the Browser tab" |
  | `terminal` | "Open the terminal" or "Close the terminal" |
  | `cycleAppearance`, `coverPrivate` | "Switch to light" or "Switch to dark"; "Cover private details" or "Show private details" |
  | `fullScreen` | "Fill the whole screen" or "Leave the whole screen" |

  A command is found by its name, also by that of its other side, and by other words people type for it: "New task" finds New thread, "source control" Git, "reasoning" Thinking (`palette.words.*`).
- **States:** before typing / narrowed / nothing matches / projects loading / projects failed to load; from M4 a group alone, and each of Files, Messages and Projects: being read, "Looking through files" from 200 ms on / there / could not be read, with why and Retry.
- **Data:** the commands and their keys (KEYS-TABLE-01); the threads, the sidebar's records (SIDEBAR-LIST-01; WIRE-FEED-03); the projects, `GET /api/projects` (`src/gui-server.mjs:2750`), opened last first (`lastOpenedAt`, `src/trebell-state.mjs:392`); the classic's palette commands and which apply where (`paletteActions`, `ui/src/palette-actions.js:7-39`). From M4: archived threads, helpers and side questions by title from S4-107 (SIDEBAR-ALL-01), files from S4-7 (`GET /api/workspace/search?for=panel`), messages from S4-87, settings from the table Settings' own search reads (SETTINGS-ROW-01), the projects' list from `GET /api/projects?as=list` and its pushes (S4-95), so that nothing is read when the palette opens.
- **Rules:**
  - A command that cannot run where the person is does not show: Stop the turn only while the shown thread's turn runs, the thread's commands only while a thread shows.
  - The threads and the commands are filtered from what the window holds, so the first search after the window opens works as later ones do; only the projects are read, once each time the palette opens.
  - The projects' list never says there are no projects when it does not know: it reads "Loading projects" until it answers, and "Could not load the projects." with the reason and Retry when the read fails.
  - Each entry shows its key from the person's own rules (PRIN-KEYS-01); a command with no key shows none.
  - At most 50 threads show in a narrowed list, in the sidebar's order (until M4, when PALETTE-RANK-01 orders every group).
  - From M4 what makes sense as a key alone is left out: the digits of threads and models, `threadRecent`, `commandPalette`, `composerFocus`, and the ones that scroll by a page.
  - From M4 a command that has nothing to act on is not there, as before. One that is off for a reason of PANEL-TABS-01, such as Commit in a folder without Git, is there once something was typed that fits it, dimmed, after those that can run, with the reason as its second text; Enter on it changes nothing and leaves the palette open.
  - From M4 a list that could not be read again keeps what it had, with the reason over it: "Could not read the projects again." and Retry (LEDGER-PAL-14).
  - From M4 a request for files leaves 100 ms after the last key, one for messages after 200 ms. Answers for older words are dropped. A group on its way keeps its place, and what comes moves the highlight from nothing it stands on.
  - From M4 at most 120 entries are in the page, whatever the number found, and each group of 100 and more comes in parts (PERF-P11).
  - From M4 the tool pages of the classic are settings here: "skills", "MCP" and "plugins" find them in Settings, and so does "licences" (LEDGER-PAL-21, restated).
  - From M4 the keyboard stays in the field for all of it: the arrows go over the entries, "All 23", Retry and a group's other buttons among them, Tab and Shift+Tab to the first entry of the next group and of the one before, and Enter presses what has the highlight. A screen reader hears a group's name with its first entry, and the second text after each name.
  - From M4, while "Cover private details" is on, titles, excerpts and paths are covered as elsewhere, and private threads are not found (SIDEBAR-PRIVATE-01).
  - From M4 in a window under 520 px the palette is as wide as the window, and an entry keeps its name and its key; its second text goes under the name.
- **Checks:**
  - a. Given an open Native thread whose turn runs, then Commands holds Stop the turn; given the start screen, it holds no Stop the turn and no thread commands.
  - b. Given threads "Fix the parser's offsets" (project "parser") and "Release notes" (project "docs"), when the person types "parser", then Threads holds the first only, and Projects holds "New thread in parser".
  - c. Given the person's rule binding `newChat` to Ctrl+Alt+N, then New thread shows Ctrl+Alt+N.
  - d. Given the projects' read scripted to fail, then Projects reads "Could not load the projects." with the reason and Retry, and Retry reads them again.
  - e. Given "zzz" typed, then the palette reads "Nothing matches".
  - f. (M4) Given nothing typed in a thread of a project with Git, then every command that can run is listed, Settings and Copy the conversation among them, and both the wheel and ArrowDown reach the last one (LEDGER-PAL-12, LEDGER-PAL-21); given a General chat, then no Diff, no Git and no terminal are among them.
  - g. (M4) Given "new task" typed, then New thread has the highlight and Enter opens a draft (LEDGER-PAL-11).
  - h. (M4) Given "parser:118" in a project with `src/parser.js`, then Files has it, and Enter shows line 118.
  - i. (M4) Given "font", then Settings lists the four fonts, and Enter on one opens Settings at it.
  - j. (M4) Given an archived thread "Old offsets", another one "New offsets" that is not, and "offsets" typed, then it stands behind that one in Threads, marked Archived, and opens.
  - k. (M4) Given "All 23" picked in Threads, then Threads alone shows with its name in the field, and Backspace in the empty field brings the groups back.
  - l. (M4) Given a folder without Git and "commit" typed, then Commit stands there dimmed with "This folder has no Git repository.", and Enter leaves everything as it was.
  - m. (M4) Given the drawer open, then the entry reads "Close the terminal" with the key that closes it, and given it closed, "Open the terminal" (LEDGER-KEY-2).
- **Test hooks:** `data-tb="palette.group"` with `data-tb-group="commands|threads|projects"`, from M4 also `files|messages|settings`, and `data-tb-state="reading|there|failed"`; `data-tb="palette.item"` with `data-tb-command`, `data-tb-thread-id` or `data-tb-project`, from M4 also `data-tb-path`, `data-tb-setting`, `data-tb-script`, `data-tb-theme-id`, `aria-disabled` and `data-tb-why`, and `aria-selected`; `data-tb="palette.about"` for the second text; `data-tb="palette.all"` with `data-tb-count`, `data-tb="palette.only"` for the group's name in the field, `data-tb="palette.failed"` with `data-tb-group`; `data-tb="palette.none"`; `data-tb="palette.projectsFailed"` with `data-tb="palette.retry"`.
- **Sources:** `ui/src/palette-actions.js:7-39`; `src/gui-server.mjs:2750`; `src/trebell-state.mjs:392`; SIDEBAR-SEARCH-01; LEDGER-PERF-12, LEDGER-PROJ-7, LEDGER-PROJ-9; from M4 also `tests/palette-actions.test.mjs`, KEYS-TABLE-02, FILES-FIND-01, LEDGER-PAL-11, LEDGER-PAL-12, LEDGER-PAL-14, LEDGER-PAL-21, LEDGER-KEY-2.

### PALETTE-RUN-01 Running an entry

- **Milestone:** M1, M4 (the further entries, a command that fails).
- **What the person sees:** Enter, or a click, runs the highlighted entry: the palette closes first, then the entry does what its command does anywhere else. A thread opens as from the sidebar (SIDEBAR-OPEN-01), with the keyboard in its composer; "New thread in" a project opens a new draft in that project (LAYOUT-HOME-01), with the keyboard in its composer; New General chat opens a new draft with General chat picked; Open a folder opens the start screen's folder picker (LAYOUT-START-01); Search threads puts the keyboard in the sidebar's search; Rename the thread starts the header's rename (LAYOUT-HEADER-01); Choose a model opens the model picker (COMPOSER-MODEL-01); Settings and Usage open LAYOUT-MODAL-01's dialog, and from M3 their windows (SETTINGS-WINDOW-01, USAGE-WINDOW-01); Back to classic does what every Back to classic does (DESKTOP-BACK-01). An entry that fails says so where its command says it (SIDEBAR-FAIL-01 for a thread's command).

  From M4 also:

  | Entry | Enter | The keyboard is then |
  |---|---|---|
  | a file | shows it in Files, at its line where one was typed; Mod+Enter keeps it (PANEL-OPEN-01) | in the file |
  | a message | opens its thread at that place (PALETTE-SAID-01) | in its message box |
  | a helper thread, a side question | opens it beside the thread it belongs to (AGENTS-OPEN-01, CONV-SIDE-01) | in it |
  | a setting | opens Settings or Usage at it (SETTINGS-WINDOW-01) | in its control |
  | a project's action | runs it, or shows its terminal while it runs (TERMINAL-ACTIONS-01) | in its terminal |
  | a command that opens a tab, a page or the drawer | that one (PANEL-WAYS-01, LAYOUT-PAGES-01, TERMINAL-DRAWER-01) | where its work starts |
  | a theme, a mode | puts it on at once | where it was |
  | "Move to", a recipe that asks for something | goes on in the palette with its choices, or opens its own small form | in it |
- **States:** none of its own.
- **Data:** each command's own item, named above; the classic places the keyboard after a palette command or a new task (`ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4).
- **Rules:**
  - An entry runs once, however Enter or the click is pressed (COMPONENT-PRESS-01).
  - The keyboard goes where the entry's work is: to the composer after a thread or a new draft opens, to the field or control the entry names otherwise, and back to where it was before the palette opened when the entry leaves it nowhere (Copy the thread's ID, Pin).
  - The palette's commands are the same commands the keys run (KEYS-TABLE-01): the palette never does a command another way.
  - From M4 a command that fails after the palette has closed is never silent: it says so in its own place, and where that is not on screen, at the window's foot, where the Undo toast stands, with the reason and Retry: "Could not run Dev server. The disk is full." (LEDGER-PAL-14, restated: the classic keeps the palette open with it).
  - From M4 a question an entry asks is a dialog of its own (COMPONENT-DIALOG-01), whose Escape closes it alone.
- **Checks:**
  - a. Given "Fix the parser's offsets" highlighted, when the person presses Enter, then the palette closes, the thread shows, and its composer has the keyboard.
  - b. Given "New thread in docs" run, then the start screen shows with "docs" picked and the composer has the keyboard.
  - c. Given Pin the thread run while the keyboard was in the composer, then the thread is pinned and the keyboard is back in the composer.
  - d. Given Search threads run, then the sidebar's search field has the keyboard.
  - e. (M4) Given an action the server refuses, when "Run Dev server" is run, then the palette is closed and the reason stands under the header's button, or at the window's foot where that is not there, with Retry.
  - f. (M4) Given Mod+Enter on a file, then it is kept in the row, and Enter on the next one puts that into the glance place.
- **Test hooks:** `data-tb="palette.item"`; from M4 `data-tb="toast.failed"` with `data-tb-command` and `data-tb="toast.retry"`; the e2e suite reads `document.activeElement` after each entry.
- **Sources:** `ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4; LEDGER-THREAD-21, LEDGER-THREAD-24, LEDGER-COMP-18; from M4 also PANEL-WAYS-01, LEDGER-PAL-14.

### PALETTE-RANK-01 The best match first

- **Milestone:** M4.
- **What the person sees:** the entry they mean stands first in its group, and the highlight is on the best one of all groups, so a few letters and Enter are enough. What they used last comes before its equals, and a slip of the finger still finds it: "parsre" finds the thread "Fix the parser's offsets".
- **States:** none of its own.
- **Data:** the classic looks for the words as one piece in a name and its second text and keeps the usual order (`ui/src/components/CommandPalette.jsx:138-142`); the new UI looks for each word and keeps it too (`containsWords`, `ui-next/src/sidebar/sections.ts:73`; `ui-next/src/palette/PaletteList.tsx:62-119`). From M4 every entry of Commands, Threads, Settings and Projects gets the first step of this list that fits it:

  | Step | The entry |
  |---|---|
  | 1 | its name is the words typed |
  | 2 | its name begins with them |
  | 3 | each word typed begins a word of its name |
  | 4 | each word stands somewhere in its name |
  | 5 | the letters typed are the first ones of its name's words: "nt" for New thread |
  | 6 | each word stands in its name, its other words or its second text; for a thread that is its project, for a setting its sentence and its section |
  | 7 | as 3, 4 or 6, with one slip in a word of four letters or more, and two in one of eight or more |

  A slip is a letter left out, one too many, another one in its place, or two that changed places. Case, accents and marks between letters do not count (SETTINGS-SEARCH-01).

  What was used is kept in `trebell-next:palette` in local storage: `{"v":1,"used":[{"id":"cmd:terminal","atMs":1766550000000},{"id":"thread:th-41","atMs":1766549000000}]}`, 100 entries at most, 90 days. Only what was run in the palette counts.
- **Rules:**
  - Within a step the entry used last stands first, then the one the group's usual order has first: the commands by their table, threads by activity, settings and projects by their lists. Archived threads stand behind the others of their step.
  - Files come in the order of FILES-FIND-01 and messages in that of PALETTE-SAID-01, as the server gives them.
  - The highlight goes to the entry with the lowest step; of several on one step to the one used last, else to the uppermost. It is brought into view.
  - What comes late (files, messages, archived threads) takes the highlight from nobody. It lands on them only while nothing else fits.
  - A name of several words wins over one that holds them scattered: "new thread" puts New thread before "New General chat" and before a thread "New parser".
  - Ranking 1,000 threads, 200 commands and 200 settings takes less than one frame, and no request.
- **Checks:**
  - a. Given "term", then "Open the terminal" stands before every entry that only holds "term", and has the highlight.
  - b. Given threads "Fix the parser's offsets" and "Parser", when "parser" is typed, then Parser stands first in Threads.
  - c. Given "parsre", then both are found, and nothing that needs three slips; given "pr", then no slip is forgiven.
  - d. Given two threads named "Tests", the older of which was opened from the palette yesterday, then it stands first.
  - e. Given a thread that is the best match and commands that hold the words too, then the highlight is on the thread and Enter opens it.
  - f. Given the highlight on a thread and messages that come 400 ms later, then it stays where it is.
- **Test hooks:** `palette.item` with `data-tb-step` and `aria-selected`; unit tests of the ranking.
- **Sources:** `ui/src/components/CommandPalette.jsx:119-143`; `ui-next/src/sidebar/sections.ts:60-95`; `ui-next/src/palette/PaletteList.tsx:62-119`; SETTINGS-SEARCH-01.

### PALETTE-SAID-01 What was said in any thread

- **Milestone:** M4.
- **What the person sees:** from two letters on, Messages lists where these words were said: in the person's own messages and in the replies of every harness, in old threads and in archived ones, whichever harness is in use. Each entry shows the words around the place with the ones typed marked, and under them the thread, who said it and when: "Fix the parser's offsets, you, 3d". Enter opens the thread with that message in view and the words marked in it, also far back, with the find bar open on them (FIND-BAR-01), so F3 goes on to the next place. "Look in what was said", under a search in the list of threads and on the page All threads, opens the palette on Messages alone with the words of that search (SIDEBAR-SEARCH-01, SIDEBAR-ALL-01).

  The words may stand anywhere in a message, in any order and as parts of longer ones. Put in quotes they must stand together: `"offsets of tabs"`. The closest match stands first.

  | State of the group | Reads |
  |---|---|
  | looking, from 200 ms on | Looking through messages |
  | found | up to 5, then "All 23", which shows Messages alone, 20 at a time |
  | none | the group is not there |
  | a part could not be looked through | under the hits: "Codex did not answer, so its threads are missing here." with Retry |
  | nothing could | "Could not look through the messages." with the reason and Retry |
- **States:** not looked for (under two letters, or `>`) / looking / hits / hits, a part missing / none / failed.
- **Data:** today the classic asks the harness in use for its own search and reads the last 150 items of 50 threads where it has none (`ui/src/thread-message-search.js:78-119`), for the words as one piece; the relay finds them in a table of the messages and last replies of its threads, three letters or more by its index (`agent_search_fts`, `src/sqlite-agent-thread-store.mjs:20-30`, `:77-78`, `:182-202`; `searchAgentThreads`, `src/agent-relay.mjs:673-692`), for one harness at a time (`:3426`).

  S4-87 is one search for all of them, whose answer comes in lines as each part is done:

  ```
  → GET /api/search/messages?words=offsets%20parser&limit=20&archived=1&after=
  ← {"from":"trebell","hits":[{"threadId":"th-41","turnId":"tu-7","itemId":"user-tu-7","by":"person","atMs":1766540000000,"archived":false,
      "text":"… the offsets the parser gives are one too low after a tab …","marks":[[6,13],[18,24]],"more":2}]}
  ← {"from":"codex","hits":[{"threadId":"019a…","turnId":"019b…","itemId":"019c…","by":"codex","atMs":1766530000000,"archived":true,"text":"…","marks":[[0,7]],"more":0}]}
  ← {"done":true,"count":23,"next":"…","missing":[{"harness":"codex","why":"not-running"}]}
  → GET /api/search/messages?pulls=1&words=%2342                       ← {"from":"trebell","threads":[{"threadId":"th-41","pull":{"key":"github.com|acme/parser|42","number":42,"title":"Fix the offsets"}}]}
  ```

  Each thread stands once, with its closest message, and `more` says how many others in it fit. `by` is `person`, the harness, or for a message that somebody wrote in the person's place (CONV-MSG-01) who that was, `{"kind":"thread","name":"Fix the parser"}`, whose name then stands where "you" would. `why` is `not-running`, `failed` or `no-yes`. `next` goes on as `after`, 20 more at a time.

  | Threads of | Looked through |
  |---|---|
  | Trebell Native and the harnesses of the relay | the table there is, for each word and phrase; words of two letters without the index |
  | Codex | a second table of the same make, as the first is read together with the turns Trebell Code stores and it stores none of Codex's: from now on the server writes the messages and replies of a Codex thread into it as each turn ends and as its pages are read, with their secrets taken out as in the first. What is not in it is asked of Codex itself while Codex runs (`thread/search` for the longest word, then `thread/searchOccurrences` for the messages, which have to hold the others too) |

  The closest: all words side by side as typed, then in one sentence, then near each other, then anywhere in it; and the newer of two alike.
- **Rules:**
  - Nothing is asked before 200 ms after the last key, and an answer for older words is dropped. One search runs at a time for a window, and new words end it on the server too.
  - Only messages of the person and final replies are looked through, not what agents wrote between their steps, thought or printed: those are found inside a thread (LEDGER-PAL-23).
  - An excerpt is up to 160 letters around the first place, cut at words, with its line ends as blanks (LEDGER-PAL-22).
  - Codex is not started for a search. While it does not run and it has threads whose messages the table does not hold, the line under the hits says "Older chats of Codex were not looked through." with "Look there too", which starts it. Without the person's yes to read its chats (WELCOME-ASK-01) they are not named at all.
  - A read that failed is not kept: the same words typed again ask again (LEDGER-PAL-14, LEDGER-PAL-25).
  - Threads whose linked pull request or issue fits by number, repository, title or address stand first in Threads, with its number and title as their second text (LEDGER-PAL-24).
  - A helper's message opens beside the thread that started it (AGENTS-OPEN-01), and so does a side question's (CONV-SIDE-01). A thread that was deleted is not found.
  - A private thread is not found while private threads are out of sight: the question then says `private=0`, and neither the hits nor `count` hold one (SIDEBAR-PRIVATE-01), and "Cover private details" covers the excerpts.
  - The words leave this computer for Codex's own program at most, never for a server elsewhere.
  - An entry reads out as "Message of yours in Fix the parser's offsets, 3 days ago", then the excerpt.
- **Checks:**
  - a. Given a Claude Code thread with "offsets of tabs" in a message and Trebell Native in use, then "tabs offsets" finds it and `"tabs offsets"` in quotes does not.
  - b. Given a match in turn 3 of 200 in a thread that no list on screen holds, when Enter is pressed, then the thread opens with that message in view, both words marked, and the bar reads "1 of 4" for the four places (LEDGER-PAL-2, LEDGER-PAL-10).
  - c. Given two messages that hold both words, one side by side and one a page apart, then the first stands before the second, though it is older.
  - d. Given Codex scripted to fail its search, then the hits of the others stand there with the line under them, and Retry brings Codex's in (LEDGER-PAL-25).
  - e. Given Codex not running and a turn of it that ended in Trebell Code yesterday, then its reply is found and Codex was not started.
  - f. Given "#42" linked to a thread, then that thread stands first in Threads with "#42 Fix the offsets" (LEDGER-PAL-24).
  - g. Given 100,000 messages in 5,000 threads and a word of three letters or more, then the first hits stand within 300 ms of the last key; given one of two letters, within a second.
  - h. Given a word that stands only in a command's output, then Messages has no entry for it.
- **Test hooks:** `palette.group` with `data-tb-group="messages"` and `data-tb-state="reading|found|part|failed"`; `palette.item` with `data-tb-thread-id`, `data-tb-turn-id` and `data-tb-item-id`; `data-tb="palette.mark"`; `data-tb="palette.missing"` with `data-tb-harness` and `data-tb-why`; `data-tb="palette.lookThere"`; schemas `searchHits`, `searchDone`.
- **Sources:** `ui/src/thread-message-search.js:1-120`; `src/agent-relay.mjs:555-600`, `:649-692`, `:3426`; `src/sqlite-agent-thread-store.mjs:12-33`, `:77-78`, `:182-202`; WIRE-CODEX-01; FIND-BAR-01; LEDGER-PAL-2, LEDGER-PAL-10, LEDGER-PAL-14, LEDGER-PAL-22 to LEDGER-PAL-25.

## Find

### FIND-BAR-01 Find in what shows

- **Milestone:** M4.
- **What the person sees:** `threadFind` (Mod+F) opens a small bar at the upper right of what has the keyboard, with the keyboard in its field. Every place that holds the words is marked, the one at hand more strongly, and the count beside the field says where the person stands: "3 of 41". The search starts from what they are reading, not from the top. Enter and F3 go to the next place, Shift+Enter and Shift+F3 to the one before, and after the last comes the first. Escape closes the bar, takes the marks away and leaves the view where it is.

  | Where the keyboard is | It finds in | The field says |
  |---|---|---|
  | the message box, the conversation, or nowhere in particular | the whole thread, also what is folded, hidden or not loaded | Find in this thread |
  | a step's box | the whole output of that step (CONV-OUTPUT-01) | Find in this output |
  | a file, a document, a file over the thread | all of it (FILES-VIEW-01), while it is edited as it stands in the editor (FILES-EDIT-01) | Find in parser.js |
  | the changes | all changed files that the filter lets through (DIFF-VIEW-01) | Find in the changes |
  | a terminal | all that is kept of it | Find in Terminal 2 |
  | a page of Browser, its bar or its strip | the page; the bar then stands between the page's bar and its place (BROWSER-ADDRESS-01) | Find on the page |
  | a list with a filter, a page of the main column, Settings | that list's own field gets the keyboard, and no bar opens (PANEL-LIST-01, SETTINGS-SEARCH-01) | |

  In the bar, from the left: the field, the count, Previous match, Next match, "Exact case", in a thread "What commands printed too", and Close; as icons CaretUp, CaretDown, TextAa, TerminalWindow and X, each with its name and its key in the tooltip. Words that are marked as it opens are its first ones; else it has the last ones, marked, so that typing takes their place.

  **In a thread** it finds in the person's messages, replies, what the agent wrote between its steps, thoughts, plans, questions with their answers, notes, and the line of each step with its command or its file. With "What commands printed too" it also looks through the outputs and the changes inside the steps. A place in something folded opens just that turn, group, step or fold, and closes it again when find goes on or ends, unless the person did something in it. What "Steps shown" hides shows as long as the place at hand is in it (CONV-VIS-01).

  **A place that is not loaded.** Its turn is read alone with the ones around it and shown, and a line stands where turns are missing: "14 turns are not loaded", with "Load them". They come by themselves too as the person scrolls towards them, 20 at a time, until both parts meet and the line is gone. The turn stands whole, with its steps in order and its fold line, as any other (LEDGER-PAL-13). Everything else that goes to a place far back takes the same way: a message found in the palette, a mark at the edge (CONV-MAP-01), a chip's quote.
- **States:** closed / open, nothing typed / looking, "3 of 41 so far" / found / nothing found / a place being read / could not look, with why and Retry / covered, while another thread opens.
- **Data:** the classic's bar for the conversation (`ui/src/components/ThreadFindBar.jsx:11-23`): places in messages and last replies alone, 50 at a time, from the oldest on (`thread/searchOccurrences`, `src/agent-relay.mjs:694-725`, `:3539-3542`), a frame around the message and its excerpt in the bar, and no way to the thread's other text; how it reads and places a turn that is not loaded, and the line in the gap (`ui/src/thread-history-paging.js:67-147`; `ui/src/App.jsx:5237-5238`); how the rows being read keep their place as the bar opens (`:1990-2011`).

  S4-88 finds in the whole of a thread on the server and gives every place at once, in the thread's order:

  ```
  → GET /api/threads/find?threadId=th-41&words=offsets&each=0&case=0&outputs=0&limit=2000
  ← {"count":41,"cut":false,"seq":88,"places":[{"turnId":"tu-1","itemId":"user-tu-1","part":"text","at":8,"to":15},{"turnId":"tu-3","itemId":"call_b7","part":"line","at":4,"to":11}, …]}
  → {"id":31,"method":"thread/turns/list","params":{"threadId":"th-41","around":"tu-12","limit":10,"itemsView":"full"}}
  ← {"id":31,"result":{"data":[…],"around":"tu-12","before":7,"after":28,"nextCursor":"agent-turn-v1:…","backwardsCursor":"agent-turn-v1:…"}}
  ```

  `part` is `text` (also a thought's and a note's), `line` (a step's own line), `output`, `diff`, `question` or `plan`; `at` and `to` count the letters of the text as it was written. The server passes over what Markdown writes around and inside words (`*`, `_`, `~`, backticks, the brackets of a link), so "the offsets" is found in "the **offsets**". The window finds a place in what it drew by its count among those of the same item, so the drawing need not know where a letter stood in the source. `around` gives that turn and the ones on both sides of it, `limit` in all, with it in the middle where there are enough; `before` and `after` say how many turns lie on each side of the page. `each=1` finds each word by itself, for a bar that the palette opened. Both work for every harness; for Codex the server reads the thread's pages itself. What a running turn adds is found by the window as it comes. Files, changes, outputs and pages have their own ways: `find` of S4-11, S4-19 and S4-115, and `pages.find` of S4-51; a terminal's is the emulator's, over the lines it holds.

  The marks are the browser's own highlights (`CSS.highlights`), which change no element and no line of the text.
- **Rules:**
  - The words are looked for as they stand, blanks among them, in any case unless "Exact case" is on. Accents count. It looks from the first letter on in what the window holds, and asks the server from the second one on, or from the first for a script without blanks between words, 150 ms after the last key.
  - **Opened with a message of the palette** the bar has the words that were typed there and finds each of them, one in quotes as a whole, in the messages and replies that hold all of them. From the first change in its field on it looks for what stands there as one piece, as always.
  - The count and the marks are of the text a person reads: formatted Markdown is looked through as it shows, a formula and a diagram by their source. A place in the source alone, such as the address behind a link, counts as well and marks what stands for it.
  - It begins with the first place at or below the top of the view, and with the first of all when none is. Going past the end says "From the start again" for a second, and is read out.
  - **Nothing moves by itself.** Opening the bar, typing, using it and closing it never move the row being read, but for going to a place (LEDGER-PAL-3). The conversation keeps a strip free for the bar, so that no place and no line lies under it.
  - A place is brought to the middle of the view when it is not in it, and the view then follows the end no more until the person goes there (CONV-SCROLL-01).
  - Both buttons keep the keyboard while a place is being read (LEDGER-PAL-4). A second press meanwhile goes on from there, and only the last one asked for is gone to.
  - Escape closes the bar from its field, from its buttons and from the message box or the conversation it belongs to, before it does anything else there, and the keyboard goes back to where it was before the bar opened. While the bar is open it does not stop a turn (KEYS-LAYER-01). In a terminal and in a page Escape is the program's and the page's, so there it closes the bar from the bar alone.
  - Opening another thread takes the bar away with its marks. When that thread cannot be opened it is back with its words (LEDGER-THREAD-28).
  - F3 and Shift+F3 work wherever the keyboard is on the same surface, and open the bar with the last words when it is closed. While a file opened from a search in files shows and no bar is open, they go through that search's hits (FILES-SEARCH-01).
  - More than 2,000 places are counted and not all marked: "2,000 of 5,312, narrow it".
  - In parts that are not loaded, several can stand in one conversation, each with its line. At most 200 turns are held so beyond those at the end; the part looked at the longest ago goes first, and its line takes its place. The scroll keeps the row being read as each comes or goes (LEDGER-CONV-217, restated: later hits join the earlier ones and do not replace them).
  - The line in the gap that could not load its turns says so under itself, "Could not load these turns.", with the reason, keeps the keyboard, and a press asks again (LEDGER-CONV-9).
  - What the window draws of a mark costs nothing while a reply streams: only the block that grew is looked through again (PERF-P1).
  - With "Cover private details" on, a place under a bar is found and marked over the bar.
  - In a window under 520 px the bar takes the surface's width, and "Exact case" and "What commands printed too" go into its menu. In the panel it stands under the head of the view.
  - A screen reader hears the count as it changes and, for each place, its message's owner and the line around it.
- **Checks:**
  - a. Given a thread of 65 turns with a word in turn 0 alone, when it is typed in the bar, then turn 0 shows with the word marked, "1 of 1", and with the last 40 loaded and ten read around it the line "15 turns are not loaded" stands behind them; "Load them" joins both parts (LEDGER-PAL-1).
  - b. Given the person reading turn 30 with places in turns 5, 33 and 50, then the first one shown is that in 33, "2 of 3", and after 50 comes 5.
  - c. Given a row in the middle of the view, then opening the bar, typing a word that is not there and Escape leave it where it was within 1 px (LEDGER-PAL-3).
  - d. Given a place in a step of a folded turn, then the turn and the step open and the word is marked; when find goes on, both are folded again.
  - e. Given a word that stands in a command's output alone, then nothing is found; with "What commands printed too" the step opens at that line, also when the output is not loaded.
  - f. Given Next match pressed while the page of a place loads, then the button keeps the keyboard, and Escape closes the bar from it (LEDGER-PAL-4).
  - g. Given a turn of 900 steps found by a word in its middle, then its steps stand in their order, before and after the turns between are loaded (LEDGER-PAL-13).
  - h. Given a gap whose turns fail to load, then the reason stands under the line with the keyboard on it, and the next press loads them (LEDGER-CONV-9).
  - i. Given the bar open and thread B pressed, whose opening fails, then the bar is there with its words and its marks; given B opened, then there is none (LEDGER-THREAD-28).
  - j. Given the keyboard in a terminal with 5,000 lines on macOS, then Cmd+F finds in all of them and Escape gives the keyboard back to the terminal.
  - k. Given a reply that streams with the bar open, then the count grows as the word comes, and the view stays at the place at hand.
  - l. Given a thread of 2,000 turns, then the count stands within 500 ms of the last key and no task of the window takes over 50 ms.
  - m. Given "tabs offsets" typed in the palette and a message that holds both words apart, when it is opened, then both words are marked in it and in the thread's other messages that hold both; once "tabs" is typed in the bar's field, every "tabs" of the thread is found.
- **Test hooks:** `data-tb="find.bar"` with `data-tb-of="thread|output|file|changes|terminal|page"` and `data-tb-state="idle|looking|found|none|reading|failed|covered"`; `data-tb="find.field"`, `data-tb="find.count"` with `data-tb-at` and `data-tb-count`, `data-tb="find.previous"`, `data-tb="find.next"`, `data-tb="find.close"`; `data-tb="find.switch"` with `data-tb-value="case|outputs"` and `aria-pressed`; `data-tb="history.gap"` with `data-tb-count` and `data-tb-state="idle|loading|failed"`, `data-tb="history.gapLoad"`; the marks are read through `CSS.highlights`, under `tb-find` and `tb-find-here`; schemas `threadPlaces`, `turnsAround`.
- **Sources:** `ui/src/components/ThreadFindBar.jsx:1-23`; `ui/src/thread-history-paging.js:67-197`; `ui/src/App.jsx:1984-2011`, `:4188-4206`, `:5237-5241`; `src/agent-relay.mjs:533-600`, `:694-745`; `ui/src/styles/shell.css:363-364`; CONV-HISTORY-01; CONV-VIS-01; LEDGER-PAL-1, LEDGER-PAL-3, LEDGER-PAL-4, LEDGER-PAL-13, LEDGER-CONV-9, LEDGER-CONV-217, LEDGER-THREAD-28.

## What loads when, and what is measured

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The palette's lists: six groups, the ranking, the words commands are found by | the first opening | 14 KB | a key's entries show in the next frame from 1,000 threads and 400 other entries; files within 150 ms and messages within 300 ms of the last key | PALETTE-LIST-01, PALETTE-RANK-01 |
| The find bar with its marks and the line in a gap | the first Mod+F, or the first place to go to that is not loaded | 6 KB | no task over 50 ms while a thread of 2,000 turns is looked through | FIND-BAR-01 |

At idle, and with the palette open and nothing typed, nothing is asked (PERF-P6).

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-87 | `GET /api/search/messages`: words and phrases in the messages and last replies of every harness, the closest first, with their places; Codex's messages in a table of their own; threads by their linked pull requests | PALETTE-SAID-01 |
| S4-88 | `GET /api/threads/find`: every place of some words in a thread, outputs and changes too when asked; `around` in `thread/turns/list`, for every harness | FIND-BAR-01 |

No new package comes with this chapter.

## Later

- **M5:** where the keyboard goes after each command and in a command's own questions (LEDGER-PAL-15, LEDGER-PAL-16).

## Carried

### The ledger's M1 rows

The palette and find area (PAL) has no row of M1. These M1 rows of other areas name the palette or find:

| Ledger row | Carried by |
|---|---|
| LEDGER-CONV-9 | CONV-HISTORY-01 (a page that fails), FIND-BAR-01 (the gap a place opens) |
| LEDGER-CONV-217 | FIND-BAR-01, restated: places far back join each other, each with a line where turns are missing, in place of one that replaces the one before |
| LEDGER-COMP-181 | PALETTE-OPEN-01 (`/palette`) |
| LEDGER-PERF-12 | PALETTE-LIST-01, SIDEBAR-SEARCH-01 |
| LEDGER-PROJ-7 | PALETTE-LIST-01 (the projects as the server lists them); a project's removal is PROJECT-PAGE-01's |
| LEDGER-PROJ-9 | PALETTE-LIST-01, LAYOUT-START-01 |
| LEDGER-THREAD-28 | FIND-BAR-01, for the find bar of a thread that is left; the rest stands with SIDEBAR-OPEN-01, GOAL-EDIT-01 and GOAL-REVIEW-01 |
| LEDGER-THREAD-111 | PALETTE-OPEN-01, SIDEBAR-TOP-01 |

### Ledger rows of M4

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-PAL-1 | FIND-BAR-01 |
| LEDGER-PAL-2 | PALETTE-SAID-01 |
| LEDGER-PAL-3 | FIND-BAR-01 |
| LEDGER-PAL-4 | FIND-BAR-01, restated: after the last place comes the first, so no button turns off |
| LEDGER-PAL-5 | PALETTE-OPEN-01 |
| LEDGER-PAL-6 | PALETTE-OPEN-01 |
| LEDGER-PAL-10 | PALETTE-SAID-01, PALETTE-LIST-01 |
| LEDGER-PAL-11 | PALETTE-LIST-01 |
| LEDGER-PAL-12 | PALETTE-LIST-01 |
| LEDGER-PAL-13 | FIND-BAR-01 |
| LEDGER-PAL-14 | PALETTE-RUN-01 (a command that failed), PALETTE-LIST-01 (a list read again), PALETTE-SAID-01 (a search in part), restated for a palette that closes before its command runs |
| LEDGER-PAL-21 | PALETTE-LIST-01, restated: the tool pages and the licences are settings, and the three looks and every theme are entries |
| LEDGER-PAL-22 | PALETTE-SAID-01 |
| LEDGER-PAL-23 | PALETTE-SAID-01 |
| LEDGER-PAL-24 | PALETTE-SAID-01, with PALETTE-LIST-01 |
| LEDGER-PAL-25 | PALETTE-SAID-01, restated: all harnesses are searched at once |

LEDGER-PAL-26 is CONV-EXPORT-01's, LEDGER-PAL-7 to LEDGER-PAL-9 and LEDGER-PAL-17 to LEDGER-PAL-20 are KEYS-BACK-01's.

### Features

| Feature | Carried by |
|---|---|
| P-434 | PALETTE-SAID-01 (S4-87) |
| P-435 | PALETTE-SAID-01 (S4-87) |
| P-436 | PALETTE-SAID-01, with FIND-BAR-01 (S4-88) |
| P-437 | PALETTE-LIST-01, with SIDEBAR-MENU-01 |
| P-438 | PALETTE-LIST-01, with FILES-FIND-01 |
| P-499 | FIND-BAR-01 |
| P-555 | PALETTE-RANK-01 |
| P-556 | PALETTE-LIST-01, with SETTINGS-SEARCH-01 |
| P-785 | PALETTE-SAID-01 |
| P-786 | PALETTE-LIST-01 |
| P-794 | FIND-BAR-01 (S4-88) |

Left out: none.
