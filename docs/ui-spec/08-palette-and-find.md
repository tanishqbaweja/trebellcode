# 08 Palette and find

The command palette: one field from which the person runs a command, opens a thread or starts a thread in a project, from the keyboard. Find in a thread and the All threads page come in M4, with the palette's search of what the conversations say. Its words are in `strings.md` under `palette.*`.

In M1 the palette holds the commands of the M1 surfaces, the threads the sidebar holds and the projects. It reads nothing the window does not already hold, except the projects' list.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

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

- **Milestone:** M1.
- **What the person sees:** Ctrl+K, the sidebar's "Search or jump to" (SIDEBAR-TOP-01) or `/palette` in the composer (COMPOSER-SLASH-01) opens the palette over the window, in the middle near its top, with the keyboard in its field. Keys typed right after Ctrl+K land in the field, also on its first opening while its code loads; the field starts empty each time. Escape, Ctrl+K again or a press outside closes it with nothing done, and the keyboard goes back to where it was before it opened (LAYOUT-FOCUS-01). While it is open, nothing behind it reacts to the keyboard, and a turn running behind it goes on streaming.
- **States:** closed / opening (its code loading, its field already taking keys) / open.
- **Data:** `commandPalette`, Ctrl+K, which runs in every context (`ui/src/keybindings.js:3`); the classic's palette (`ui/src/components/CommandPalette.jsx`) and its commands (`paletteActions`, `ui/src/palette-actions.js:7-39`); the palette is the new UI's lazy code (PERF-BUDGET-02).
- **Rules:**
  - The palette is a layer: Escape closes it and nothing under it (KEYS-LAYER-01).
  - It opens drawn at once: until its code is in, the field takes keys and the lists read "Loading"; the keys typed meanwhile narrow the lists, and an Enter typed meanwhile runs the highlighted entry, once its code is in.
  - Opening the palette never changes the composer's draft or caret.
- **Checks:**
  - a. Given the keyboard in the composer with a draft, when the person presses Ctrl+K and types "new", then the field reads "new" and the draft is unchanged.
  - b. Given the palette open, when the person presses Escape, then it closes and the keyboard is back in the composer at its caret.
  - c. Given the palette's code not yet loaded, when the person presses Ctrl+K, types "new" and presses Enter, then once the code is in, the New thread entry runs, once.
  - d. Given a running turn, when the palette opens, then the turn's text goes on growing behind it.
- **Test hooks:** `data-tb="palette"` with `data-tb-state="loading|open"`; `data-tb="palette.field"`.
- **Sources:** `ui/src/keybindings.js:3`; `ui/src/components/CommandPalette.jsx`; `ui/src/palette-actions.js:7-39`; LEDGER-THREAD-111, LEDGER-COMP-181.

### PALETTE-LIST-01 What the palette lists

- **Milestone:** M1 (commands, threads by their title and project, projects), M4 (every command, what the conversations say, and the threads past the sidebar's).
- **What the person sees:** three groups, each under its name. Commands: the commands of the M1 surfaces that apply where the person is, each with its key where it has one: New thread, New General chat, Open a folder, Stop the turn (while the shown thread's turn runs), Pin or Unpin the thread, Settle or Un-settle the thread, Rename the thread, Copy the thread's ID (each of these while a thread shows), Hide or Show the sidebar, Show or Hide the right panel, Switch to light or Switch to dark, Cover private details or Show private details (M3), Search threads, Choose a model, Settings, Usage and Back to classic. Threads: the threads the sidebar holds, each with its project and its age. Projects: each project as "New thread in" its name. Before anything is typed, the palette lists the commands, the 8 threads with the newest activity and the projects, opened last first. Typing narrows each group to the entries whose words hold every word typed, case aside: a command by its name, a thread by its title or its project's name (as SIDEBAR-SEARCH-01), a project by its name or its folder. Nothing that matches reads "Nothing matches". ArrowDown and ArrowUp move the highlight through the groups, Page Down and Page Up by a view, and the highlight starts on the first entry.
- **States:** before typing / narrowed / nothing matches / projects loading / projects failed to load.
- **Data:** the commands and their keys (KEYS-TABLE-01); the threads, the sidebar's records (SIDEBAR-LIST-01; WIRE-FEED-03); the projects, `GET /api/projects` (`src/gui-server.mjs:2750`), opened last first (`lastOpenedAt`, `src/trebell-state.mjs:392`); the classic's palette commands and which apply where (`paletteActions`, `ui/src/palette-actions.js:7-39`).
- **Rules:**
  - A command that cannot run where the person is does not show: Stop the turn only while the shown thread's turn runs, the thread's commands only while a thread shows.
  - The threads and the commands are filtered from what the window holds, so the first search after the window opens works as later ones do; only the projects are read, once each time the palette opens.
  - The projects' list never says there are no projects when it does not know: it reads "Loading projects" until it answers, and "Could not load the projects." with the reason and Retry when the read fails.
  - Each entry shows its key from the person's own rules (PRIN-KEYS-01); a command with no key shows none.
  - At most 50 threads show in a narrowed list, in the sidebar's order.
- **Checks:**
  - a. Given an open Native thread whose turn runs, then Commands holds Stop the turn; given the start screen, it holds no Stop the turn and no thread commands.
  - b. Given threads "Fix the parser's offsets" (project "parser") and "Release notes" (project "docs"), when the person types "parser", then Threads holds the first only, and Projects holds "New thread in parser".
  - c. Given the person's rule binding `newChat` to Ctrl+Alt+N, then New thread shows Ctrl+Alt+N.
  - d. Given the projects' read scripted to fail, then Projects reads "Could not load the projects." with the reason and Retry, and Retry reads them again.
  - e. Given "zzz" typed, then the palette reads "Nothing matches".
- **Test hooks:** `data-tb="palette.group"` with `data-tb-group="commands|threads|projects"`; `data-tb="palette.item"` with `data-tb-command`, `data-tb-thread-id` or `data-tb-project`, and `aria-selected`; `data-tb="palette.none"`; `data-tb="palette.projectsFailed"` with `data-tb="palette.retry"`.
- **Sources:** `ui/src/palette-actions.js:7-39`; `src/gui-server.mjs:2750`; `src/trebell-state.mjs:392`; SIDEBAR-SEARCH-01; LEDGER-PERF-12, LEDGER-PROJ-7, LEDGER-PROJ-9.

### PALETTE-RUN-01 Running an entry

- **Milestone:** M1.
- **What the person sees:** Enter, or a click, runs the highlighted entry: the palette closes first, then the entry does what its command does anywhere else. A thread opens as from the sidebar (SIDEBAR-OPEN-01), with the keyboard in its composer; "New thread in" a project opens a new draft in that project (LAYOUT-HOME-01), with the keyboard in its composer; New General chat opens a new draft with General chat picked; Open a folder opens the start screen's folder picker (LAYOUT-START-01); Search threads puts the keyboard in the sidebar's search; Rename the thread starts the header's rename (LAYOUT-HEADER-01); Choose a model opens the model picker (COMPOSER-MODEL-01); Settings and Usage open LAYOUT-MODAL-01's dialog, and from M3 their windows (SETTINGS-WINDOW-01, USAGE-WINDOW-01); Back to classic does what every Back to classic does (DESKTOP-BACK-01). An entry that fails says so where its command says it (SIDEBAR-FAIL-01 for a thread's command).
- **States:** none of its own.
- **Data:** each command's own item, named above; the classic places the keyboard after a palette command or a new task (`ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4).
- **Rules:**
  - An entry runs once, however Enter or the click is pressed (COMPONENT-PRESS-01).
  - The keyboard goes where the entry's work is: to the composer after a thread or a new draft opens, to the field or control the entry names otherwise, and back to where it was before the palette opened when the entry leaves it nowhere (Copy the thread's ID, Pin).
  - The palette's commands are the same commands the keys run (KEYS-TABLE-01): the palette never does a command another way.
- **Checks:**
  - a. Given "Fix the parser's offsets" highlighted, when the person presses Enter, then the palette closes, the thread shows, and its composer has the keyboard.
  - b. Given "New thread in docs" run, then the start screen shows with "docs" picked and the composer has the keyboard.
  - c. Given Pin the thread run while the keyboard was in the composer, then the thread is pinned and the keyboard is back in the composer.
  - d. Given Search threads run, then the sidebar's search field has the keyboard.
- **Test hooks:** `data-tb="palette.item"`; the e2e suite reads `document.activeElement` after each entry.
- **Sources:** `ui/src/App.jsx:228-271`; WW-TIME-2, WW-TIME-4; LEDGER-THREAD-21, LEDGER-THREAD-24, LEDGER-COMP-18.

## Later

- **M4:** the palette in full: every command with its key, the search of what the conversations say (`thread/search`) with its excerpts, threads past those the window holds, and the classic's other palette behaviour (LEDGER-PAL-2, LEDGER-PAL-5, LEDGER-PAL-6, LEDGER-PAL-10 to LEDGER-PAL-14, LEDGER-PAL-21 to LEDGER-PAL-26); the find bar of every surface (FIND-BAR-01), in Browser between the page's bar and its place, with the count and the marks of the page itself (BROWSER-ADDRESS-01); find in a thread (Ctrl+F) with its matches across the thread's history, and the history gap a match older than the loaded turns opens (LEDGER-PAL-1, LEDGER-PAL-3, LEDGER-PAL-4, LEDGER-PAL-13, LEDGER-CONV-217); the All threads page, archived threads included; back and forward between pages, threads and tabs (LEDGER-PAL-7 to LEDGER-PAL-9, LEDGER-PAL-17 to LEDGER-PAL-20).
- **M5:** where the keyboard goes after each command and in a command's own questions (LEDGER-PAL-15, LEDGER-PAL-16).

## The ledger's M1 rows this chapter carries

The palette and find area (PAL) has no row of M1. These M1 rows of other areas name the palette or find:

| Ledger row | Carried by |
|---|---|
| LEDGER-CONV-9 | CONV-HISTORY-01 (a page that fails); the history gap a find hit opens waits for find in a thread, M4 |
| LEDGER-CONV-217 | Waits for find in a thread, M4: in M1 no find hit can lie past the loaded turns, as there is no find |
| LEDGER-COMP-181 | PALETTE-OPEN-01 (`/palette`) |
| LEDGER-PERF-12 | PALETTE-LIST-01, SIDEBAR-SEARCH-01 |
| LEDGER-PROJ-7 | PALETTE-LIST-01 (the projects as the server lists them); a project's removal waits for the Projects page, M4 |
| LEDGER-PROJ-9 | PALETTE-LIST-01, LAYOUT-START-01 |
| LEDGER-THREAD-111 | PALETTE-OPEN-01, SIDEBAR-TOP-01 |
