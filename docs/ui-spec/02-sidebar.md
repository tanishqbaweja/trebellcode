# 02 Sidebar

The sidebar lists every thread, in its sections, with what each one is doing, and holds what a person does to a thread from the list: open it, start a new one, pin, snooze, settle, fork, archive and delete it, and search the list. Every fact a row shows comes from the thread feed (WIRE-FEED-01 to WIRE-FEED-04): the server works out each thread's status, section and title, and the sidebar draws them (PRIN-THIN-01). Its words are in `strings.md` under `sidebar.*`.

From M4 it also has the list by project, narrowed or with threads at work apart, sections and an order of the person's own, several threads at once, threads that are put away and the page of all of them, the pull requests and issues of a thread, private threads, and what an agent may tidy. Their words are under `sidebar.*`, `threads.*`, `away.*`, `link.*`, `title.*`, `private.*` and `tidy.*`.

The sidebar lists the threads of every harness, as the feed does, and opens each in its own (PRIN-NATIVE-01). The sidebar's width, its handle and its narrow-window rules are 01-layout's (LAYOUT-SIZE-01, LAYOUT-RESIZE-01, LAYOUT-NARROW-01); its keys are in 13-keyboard-and-focus's table.

What holds for every item of M4 here:

- **By keyboard** all that a pointer does at a row, a heading or a line is in its menu (Shift+F10) or on a key of SIDEBAR-KEYS-01. A field or a form that opens has the keyboard, Escape closes it, and the keyboard is back where it was.
- **In a narrow window** the list lies over the page (LAYOUT-NARROW-01). It closes once a thread, a draft or a page is opened from it, and stays for a menu, a name, a pull and a pick of several. The fields of a form stand one under the other there, and a line's buttons under its words.
- **A screen reader** hears a row as its title, then its marks in words, and what changed behind the person's back once, quietly.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`; those of the items of M4, and of what M4 adds to an item, as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): SIDEBAR-DELETE-01: the question names what the thread runs in the background and in its terminals. SIDEBAR-ROW-01 and SIDEBAR-MENU-01: a thread that shows in a window of its own. SIDEBAR-ALL-01: threads whose last turn a restart cut off. Reason: 07-terminal (TERMINAL-CLOSE-01), 12-desktop (DESKTOP-WINDOWS-01), 23-recovery (RECOVERY-RESTART-01).
- 2026-12-25 (M4-spec): The list in step 4. New: SIDEBAR-VIEW-01, SIDEBAR-SECTIONS-01, SIDEBAR-BULK-01, SIDEBAR-NAME-01, SIDEBAR-AWAY-01, SIDEBAR-ALL-01, SIDEBAR-LINKS-01, SIDEBAR-PRIVATE-01 and SIDEBAR-TIDY-01. SIDEBAR-TOP-01: Back and Forward, and the mark leads back from a page. SIDEBAR-FOOTER-01: the pages, and hiding the ones never used. SIDEBAR-LIST-01: the person's own sections, their order, and messages begun and not sent. SIDEBAR-ROW-01, SIDEBAR-STATUS-01: a draft, what a thread waits for and since when it runs, a used-up limit, a thread back from a snooze, Settle and Snooze on the row, files dropped on it. SIDEBAR-KEYS-01: F2, moving and picking. SIDEBAR-OPEN-01: a press never opens the row that slid under it. SIDEBAR-MENU-01: the menu in full, at the row, at the title and by keys. SIDEBAR-SNOOZE-01: ready-made times, no end, typed dates, waking when the thread needs the person. SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01: the next thread opens, an archived one is found on All threads, and what ends or goes with a thread is said: a turn that runs, its queue, a draft. SIDEBAR-FORK-01: forks from any harness, also while a turn runs. SIDEBAR-UNDO-01: kept by the server, and never for a thread that is gone. SIDEBAR-SEARCH-01: pull requests, and earlier searches. The table of M1 rows names what carries the ones that waited. The head says how every item of M4 goes by keyboard, in a narrow window and read out. Reason: the second half of the spec of step 4.
- 2026-12-25 (M4-spec): SIDEBAR-DELETE-01: deleting the last thread of a worktree can take the worktree with it. SIDEBAR-MENU-01: a new thread in the same worktree, moving a thread into one and back, and copying its branch and path. SIDEBAR-ROW-01: a pull request's chip says in its tooltip what the pull request waits for. Reason: 20-git (WORKTREE-CLEAR-01, WORKTREE-MAKE-01, WORKTREE-MOVE-01, GIT-NEXT-01).
- 2026-12-24 (M3-spec): SIDEBAR-ROW-01: a thread that runs in a profile with a colour carries it on its harness chip, and the tooltip names the profile. SIDEBAR-FOOTER-01: Settings and Usage open their windows, and the harness button opens the row it is about and says a harness's state in HARNESS-STATE-01's words. SIDEBAR-MOVE-01, SIDEBAR-ARCHIVE-01 and SIDEBAR-DELETE-01 ask first, or do not, as "Ask before" in Settings says. Reason: SETTINGS-WINDOW-01, SETTINGS-ASK-01, HARNESS-PROFILE-01, HARNESS-STATE-01.
- 2026-12-24 (S2-codex): SIDEBAR-MENU-01, SIDEBAR-FORK-01: a thread of any harness this window can send to takes the same actions as a Native one, from its menu, the header's title, the palette and the keys. The classic's "Open in" its harness has nothing to do here, since no thread waits for a switch.
- 2026-12-24 (M1-LEDGER): SIDEBAR-LIST-01: the current thread's row comes into view as it is opened from elsewhere and as a search is cleared (check h). Reason: LEDGER-PERF-24.
- 2026-12-24 (S2-sends): SIDEBAR-OPEN-01: a thread of any harness this window can send to opens with its composer, as a Native one does. SIDEBAR-FOOTER-01 names the app's default harness.
- 2026-12-22 (U2-3): SIDEBAR-OPEN-01 keeps a Cursor thread passive until the person chooses Reply in Cursor.

- 2026-12-21 (U2-1): SIDEBAR-OPEN-01 opens supported relay conversations without starting a session. The note alone is still right for an unsupported owner.
- First written for `spec-M1-3` (R1-4).

```
+----------------------------------+
| [mark]               [<]  [+]    |  Hide the sidebar (Ctrl+B), New thread (Ctrl+N)
| [ Search or jump to     Ctrl+K ] |  opens the palette (08-palette-and-find)
| [ Search threads             ]   |  filters the list (SIDEBAR-SEARCH-01)
| Threads  214                     |
| Pinned  2                        |
|  (o) Fix the parser's offse.. 5m |  working: the working mark
|      Release notes        #42 2d |  a linked pull request's chip
| General  3                       |
|  (!) Plan the move           1m  |  waiting for the person
| Active  201                      |
|  (v) Add the export test     1h  |  finished while the person was elsewhere
|  (more rows)                     |
| > Snoozed  4                     |  folded until opened
| > Settled  4                     |
+----------------------------------+
| Settings  Ctrl+,      Usage      |  LAYOUT-MODAL-01's dialog in M1
| (.) Trebell Native     OpenAI    |  the harness button
+----------------------------------+
```

From M4:

```
+----------------------------------+
| [mark]    [<-] [->]  [<]  [+]    |  Back and Forward; the mark leads back from a page
| [ Search or jump to     Ctrl+K ] |
| [ Search threads             ]   |  the last searches while it is empty
| Only parser, 14 of 214       [x] |  while the list is narrowed (SIDEBAR-VIEW-01)
| Threads  214               [ v ] |  View
| Not sent  1                      |
|  (/) Add a test for the off..  x |  a new thread begun and never sent
| Pinned  2                        |
| # Login work  4                  |  a section of the person's own, kept at the top
| Active  201                      |
|  (o) Fix the parser's off..  12m |  at work for 12 minutes
|  (!) Plan the move   [zz][ok][..]|  under the pointer: Snooze, Settle, the menu
| > Snoozed  4                     |
| > Settled  4                     |
+----------------------------------+
| [P] [G] [T] [A]                  |  the pages: Projects, Pull requests, Timetable, All threads
| Settings  Ctrl+,      Usage      |
| (.) Trebell Native     OpenAI    |
+----------------------------------+
```

## The sidebar's parts

### SIDEBAR-TOP-01 The sidebar's top

- **Milestone:** M1, M4 (Back and Forward, and the mark as the way back from a page).
- **What the person sees:** at the top of the sidebar, Trebell's mark, then two buttons: Hide the sidebar (its key, Ctrl+B, in its tooltip) and New thread (Ctrl+N). Under them a wide button, "Search or jump to", with its key, Ctrl+K, which opens the command palette (08-palette-and-find). Under that, the search field of the list (SIDEBAR-SEARCH-01).

  From M4 Back and Forward stand between the mark and those two, and go through what was shown (KEYS-BACK-01); each is off while there is nothing that way, and its tooltip names where it leads, "Back to “Fix the parser”". On a page the mark is a button, "Back to the thread": it shows the thread that showed before the page, or the draft (LAYOUT-PAGES-01). While a thread or a draft shows it is a mark alone.
- **States:** none of its own; from M4 the mark: a mark / a button, on a page.
- **Data:** the commands `sidebarToggle` (Ctrl+B), `newChat` (Ctrl+N) and `commandPalette` (Ctrl+K) and the person's own rules for them (`ui/src/keybindings.js:2-6`, `:53`; KEYS-TABLE-01); the classic's top (`ui/src/components/ThreadSidebar.jsx:273-283`).
- **Rules:**
  - Each button shows the key that runs its command now, as the person's rules have it: a command with no key shows none (PRIN-KEYS-01).
  - New thread does what Ctrl+N does (SIDEBAR-NEW-01); Hide the sidebar does what Ctrl+B does (LAYOUT-RESIZE-01).
  - The mark is not a button in M1: the classic's way back from a page to the chat (LEDGER-THREAD-111) comes with the pages, in M4.
  - From M4, with the sidebar hidden, Back and Forward stand in the header (LAYOUT-HEADER-01), and never in both. A sidebar under 240 px keeps all four buttons and drops nothing but the space between.
- **Checks:**
  - a. Given the person's rule binding `commandPalette` to Ctrl+Shift+K, then "Search or jump to" shows Ctrl+Shift+K, and pressing the button opens the palette.
  - b. Given the sidebar shown, when the person presses Hide the sidebar, then the sidebar hides, as with Ctrl+B, and the header's sidebar button shows (LAYOUT-HEADER-01).
  - c. (M4) Given the page Projects opened from a thread, when the mark is pressed, then the thread shows at its place and the mark is no button any more.
  - d. (M4) Given a new window, then Back is off; given two threads opened after each other, then Back names the first.
- **Test hooks:** `data-tb="sidebar.hide"`, `data-tb="sidebar.newThread"`, `data-tb="sidebar.jump"`, from M4 also `data-tb="sidebar.back"` and `data-tb="sidebar.forward"`, each with `data-tb-shortcut` (the command's id); from M4 `data-tb="sidebar.mark"` with `data-tb-state="mark|back"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:273-283`; `ui/src/keybindings.js:2-6`; LEDGER-THREAD-24, LEDGER-THREAD-111, LEDGER-THREAD-116.

### SIDEBAR-FOOTER-01 The footer and the harness button

- **Milestone:** M1 (Settings, Usage and the harness button, opening the classic UI's dialog), M3 (they open Settings and Usage), M4 (the classic's other destinations, as their surfaces are built).
- **What the person sees:** at the foot of the sidebar, Settings, with its key (Ctrl+,), and Usage. Until M3 both open the small dialog that says Settings and Usage are in the classic UI in this version (LAYOUT-MODAL-01). Under them, the harness button: the app's default harness ("Trebell Native"), where a first new thread starts and which the threads themselves never wait for, with a dot for its connection, and under the name the model provider Trebell Native calls ("OpenAI API"), or "Agent harness" for another harness. Its tooltip says the connection's state and "Configure Trebell Native"; pressing it opens the same dialog in M1 and M2, and from M3 it opens Settings: for Trebell Native at `models.key` without a usable key, else at `models.provider`; for another harness at its row in Harnesses (SETTINGS-WINDOW-01). Destinations the classic's footer has for surfaces the new UI does not have yet (Projects, History, Browser, Agents, Tools, Environments) do not show until those surfaces are built.

  From M4 one row of buttons stands over Settings and Usage, an icon each with its name and its key in the tooltip, in this order: Projects, Pull requests, Timetable, All threads, Environments, Running (LAYOUT-PAGES-01), as Folders, GitPullRequest, CalendarBlank, ListMagnifyingGlass, HardDrives and Gauge of the library the new UI has (`@phosphor-icons/react`). The one whose page shows is the current one. Environments and Running are hidden as it comes. Each can be hidden and shown again under "Places at the foot" in the list's View menu, or by the right mouse button on it, "Hide this". Pull requests carries how many wait for the person's review, as the hosts said when they were asked last, Timetable the needs-you mark when a task stopped.
- **States:** connected / connecting / not connected; while Trebell has not yet said which harness runs, the button reads "Starting" and names none. From M4 a page's button: shown / current / hidden.
- **Data:** the active harness and whether it is ready, `agentRuntime`, `agentRuntimeReady` and `agentRuntimeStatus` in `/api/bootstrap` (`src/gui-server.mjs:1501-1505`); the socket's state (WIRE-SOCKET-01); Native's provider (`modelProvider`, `src/trebell-state.mjs:62`) by the name the providers list gives it (`GET /api/providers`, `src/gui-server.mjs:2557`); `settings`, Ctrl+, (`ui/src/keybindings.js:37`); the classic's footer and harness button (`ui/src/components/ThreadSidebar.jsx:317-334`).
- **Rules:**
  - The dot is never the only sign: the state's word is in the button's name and tooltip (PRIN-LOOK-01).
  - Connected means the socket is ready and the harness says it is ready; connecting means the socket is connecting or the harness is starting; not connected means the socket dropped or the harness is not ready, with its status in the tooltip as the server words it, and from M3 with the word and the sentence of its state (HARNESS-STATE-01).
  - A destination shows its key beside its name only when its command has a key (LEDGER-THREAD-116).
  - From M4 what is hidden is kept in `nextUi.threadList` as `foot`, the hidden ones by name, `["environments","running"]` as it comes, so a page that comes with a later version shows. A page that is hidden is reached by its key and the palette, and shows its button as long as it is the shown page. With all six hidden the row is not there. Settings, Usage and the harness button cannot be hidden.
  - From M4 the count at Pull requests is `asked`, over what the server keeps of the lists (GIT-PULLS-01): in the answer to `trebell/pull/watch`, which the window sends once with no keys after its first drawing, and in `trebell/pull/changed` when it changed (S4-36). No host is asked for it. Timetable's mark goes by the tasks that stopped by themselves (`why`, SCHEDULE-TASK-01), read once in the same moment and told by `trebell/timetable/changed` from then on. A button that is hidden asks for neither.
  - From M4 the classic's other places are where their work is: Browser and Agents in the right panel, Tools in Settings (HARNESS-CODEX-01), History as All threads.
- **Checks:**
  - a. Given Native active and ready on OpenAI, then the button reads "Trebell Native" over "OpenAI API", its state is connected, and its tooltip ends "Configure Trebell Native".
  - b. Given the socket dropped, then the button's state is not connected within 1 s, and connected again once the socket is back.
  - c. Given M1, when the person presses Settings, Usage or the harness button, then LAYOUT-MODAL-01's dialog opens, and nothing else changes. Given M3, then Settings and Usage open their windows, and the harness button, with Codex the app's harness and signed out, opens Codex's row.
  - d. Given M1, then the footer shows no Projects, History, Browser, Agents, Tools or Environments.
  - e. (M4) Given nothing changed, then the foot has Projects, Pull requests, Timetable and All threads; given Timetable hidden and Environments shown, then the same holds in a second window and after a restart, and the palette still opens Timetable, whose button is there while it shows.
- **Test hooks:** `data-tb="sidebar.settings"`, `data-tb="sidebar.usage"`, `data-tb="sidebar.harness"` with `data-tb-state="connected|connecting|disconnected|starting"`; from M4 `data-tb="sidebar.place"` with `data-tb-page="projects|pulls|timetable|threads|environments|running"`, `aria-current`, `data-tb-count` and `data-tb-mark`, and `data-tb="sidebar.placeHide"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:317-334`; `src/gui-server.mjs:1501-1505`; LAYOUT-MODAL-01; LEDGER-THREAD-103, LEDGER-THREAD-104, LEDGER-THREAD-112, LEDGER-THREAD-113, LEDGER-THREAD-116.

## The list

### SIDEBAR-LIST-01 The thread list and its sections

- **Milestone:** M1 (every thread in its section, by activity), M4 (the order a person gives a section with Move up and Move down; archived threads on the All threads page).
- **What the person sees:** under the search field, the heading "Threads" with how many threads the list holds, then the threads in sections, each under its name and its count: Pinned; General (General chats in no other section); Active (threads of a project in no other section); a section of its own for each other section a thread is in, named as the thread's section is; then Snoozed and Settled. Every thread is in exactly one section. Within a section the threads read newest activity first, as the feed orders them: a thread whose turn starts or ends, or that is renamed, moves to the top of its section, while opening it, reading it or moving it to another section (a pin, a snooze, a settle) does not change its place by activity. Pressing a section's heading folds or opens it; Snoozed and Settled start folded. A section with no thread does not show. The list holds every thread of every harness the feed gives; it draws only the rows near its view, so a list of thousands scrolls as one of ten, and End takes the view to the last thread at once.

  From M4 the order from the top is: Not sent, Pinned, the person's sections they keep at the top, At work where that is on (SIDEBAR-VIEW-01), General, Active, the person's other sections in the order they gave them, Snoozed, Settled. **Not sent** has a line for each new thread that was begun and never sent, with its first words and a cross: a press goes on with it, the cross throws it away, with Undo. In a section the threads the person placed stand at their places, the others by activity (SIDEBAR-SECTIONS-01). Helper threads and side questions are no rows: they stand in their thread's Work tab (AGENTS-TAB-01), and All threads and the search find them.
- **States:** loading (SIDEBAR-EMPTY-01) / listed / a section folded or open / filtered (SIDEBAR-SEARCH-01) / from M4 narrowed or by project (SIDEBAR-VIEW-01).
- **Data:** the feed: every page of `trebell/threads/list`, read in turn until `nextCursor` is null, then kept up by `trebell/threads/changed` (WIRE-FEED-01, WIRE-FEED-02; S1-11); each record's `section` `{kind, name}` and `activityAtMs`, which orders the feed (WIRE-FEED-03): the thread's stored last-update time, which a rename moves as its turns do (`rename`, `src/agent-thread-store.mjs:351`, through `update`, `:286-288`) and a section move does not (`src/agent-relay.mjs:2451-2465`); archived threads are not in the feed unless asked for; the classic's groups and their order (`THREAD_GROUP_NAMES` and `sidebarThreadGroups`, `ui/src/thread-sidebar-groups.js:1`, `:38-47`); the classic's bounded drawing of long groups (`ui/src/sidebar-virtualization.js:10-39`); which sections are folded, kept in the new UI's own key `trebell-next:sidebar` (WIRE-COEXIST-01).
- **Rules:**
  - The sections and their order are the classic's. A `named` section shows its `name`, between Active and Snoozed, in the order the sections first appear in the feed.
  - Within a section the order is the feed's. The sidebar never sorts by anything else: a write that leaves `activityAtMs` as it was (a pin, a snooze, a settle, a seen mark) never moves a thread among the others (WIRE-FEED-01), and one that moves it (a turn's start, item or end, a rename) takes the thread to the top of its section (WIRE-FEED-03).
  - In M1, a section a person arranged with Move up and Move down in the classic shows by activity: the feed carries no place a person gave, and the new UI offers no Move until M4.
  - The list reads every page of the feed once at start and again after each reconnect (WIRE-RESYNC-02), keeps each thread once by its id, keeps for each the record with the highest `seq`, and stops at a cursor it has already read.
  - A record that comes in a changed frame takes its place in the frame it comes in: a new section, a new title, a new status. A thread in `removed` leaves the list.
  - Only the rows within a view's height of the visible part are drawn. Rows are 32 px (PRIN-DENSITY-01) and headings have a height of their own, so the list knows its height before it draws, its scrollbar is true, and End reaches the last row.
  - The current thread's row comes into view as its thread becomes the current one, wherever it was opened from (the palette, a key, an address), and as a search is cleared. The list moves no further than that takes and only then: a person who scrolls away stays there, and a folded section stays folded.
  - Which sections are folded is kept per window in `trebell-next:sidebar`; a section the person has not touched starts as the rule above says.
  - From M4 the lines of Not sent are the new drafts of this browser that hold words, files or chips and do not show, newest first: those New thread kept aside for another project, and the start screen's own while a thread or a page shows (`trebell-next:drafts`, COMPOSER-DRAFT-01). New thread goes on as it says there: for the draft's own project it brings that draft back, for another one it opens an empty one.
  - From M4 the window sorts a section by the record's `place`, else its `activityAtMs`, and works out neither. A record with `from` `helper` or `side` is kept and not listed; one that waits for the person counts for its thread (SIDEBAR-STATUS-01).
- **Checks:**
  - a. Given a feed with pinned threads, General chats, project threads, threads in a section named "Release", snoozed threads and settled threads, then the sections read Pinned, General, Active, Release, Snoozed, Settled, each with its count, and each thread shows once.
  - b. Given threads A, B and C in Active whose last turns ended in that order, when the person opens A, and pins and then unpins C, then Active still reads C, B, A; when the person then renames B, Active reads B, C, A, in the frame B's changed record comes.
  - c. Given that list, when a turn of A ends, then A moves to the top of Active in the frame its record comes.
  - d. Given 1,000 threads in Active, then at most 100 rows are drawn; with the keyboard in the list, End shows the last thread at the bottom of the list's view in one press, in dark and in light.
  - e. Given 450 threads read in pages of 200, then the list holds 450 threads, each once, and the heading reads "Threads" with 450.
  - f. Given Settled folded, when the person presses its heading, then its threads show; after a reload it is still open.
  - g. Given threads of Trebell Native, Claude Code and Codex, when Codex is the active harness, then all three show, each in its section.
  - h. Given 1,000 threads, when the person opens the 500th from its address, the 800th from a search and then clears the search, and the 200th from the palette, then each time that row is in view; when they then scroll to the end and another thread's record changes, then the list stays there.
  - i. (M4) Given "Add a test" typed in a new draft of parser and a thread of docs opened, then Not sent has a line "Add a test"; Ctrl+N opens an empty draft in docs, and the line stays; pressed, it shows with its words and its project; its cross takes it away, and Undo brings it back; sent, its line is gone.
  - j. (M4) Given a thread with two helper threads, then the list and its count have the thread alone.
- **Test hooks:** `data-tb="sidebar.list"`; `data-tb="sidebar.count"`; `data-tb="sidebar.section"` with `data-tb-section="pinned|general|active|named|snoozed|settled"`, from M4 also `drafts` and `work`, `data-tb-section-name` for a named section and `aria-expanded`; `data-tb="sidebar.row"` (SIDEBAR-ROW-01); from M4 `data-tb="sidebar.draft"` with `data-tb-draft-id` and `data-tb="sidebar.draftDrop"`.
- **Sources:** `ui/src/thread-sidebar-groups.js:1-47`; `ui/src/sidebar-virtualization.js:10-39`; `ui/src/components/ThreadSidebar.jsx:286`, `:308-315`; `src/agent-thread-store.mjs:286-288`, `:351`; WIRE-FEED-01 to WIRE-FEED-03; PRIN-DENSITY-01; LEDGER-THREAD-4, LEDGER-THREAD-14, LEDGER-THREAD-15, LEDGER-THREAD-33, LEDGER-THREAD-76, LEDGER-THREAD-81, LEDGER-THREAD-91, LEDGER-THREAD-102, LEDGER-PERF-24, LEDGER-PERF-60.

### SIDEBAR-ROW-01 A thread row

- **Milestone:** M1, M3 (the profile's colour), M4 (a draft, since when it runs, what it waits for, Snooze and Settle on the row, what is dropped on it).
- **What the person sees:** one line: the status mark (SIDEBAR-STATUS-01), the thread's title, then for a thread of another harness a chip naming its harness, with a small round mark in the colour of the thread's profile when it has one (M3), for a thread with pull requests a chip with the first one's number ("#42", or "#42 +1" when there are more), and at the end the thread's age ("now", "5m", "3h", "2d", then the date), or for a snoozed thread when it wakes ("Wakes Mon 9:00"). A title too long for the row ends with an ellipsis. The row's tooltip gives the whole title, the project's name (or "General chat"), the harness, with the thread's profile after it when that harness has several ("Codex, Work", M3), and the date and time of the thread's last activity (or of its wake). The thread shown in the main column has its row marked as the current one. While the pointer is on a row or the keyboard is in it, the row's menu button shows at its end (SIDEBAR-MENU-01).

  From M4:
  - **Since when it runs:** while its turn runs the row's end reads how long, "12m", in place of the age, and "Under 1m" at first.
  - **What it waits for** stands there while no turn runs and it will go on or needs the person's yes: "Goes on at 17:20" after a usage limit, "Plan ready", "Goes on later" while something it left running ends first. The tooltip has the whole sentence.
  - **A draft:** a thread with something written and not sent has a small pen (PencilSimpleLine) before its title, with "Not sent: Add a test for the offsets" in the tooltip.
  - **A window of its own:** a thread that shows in one has the mark of a window (AppWindow) before its title, "In a window of its own" in the tooltip and for a screen reader. A press on the row brings that window to the front (DESKTOP-WINDOWS-01).
  - **Two steps in one press:** while the pointer is on the row, Snooze and Settle stand before the menu button (Alarm and CheckCircle, each with its word in the tooltip), over the row's end; on a snoozed or settled one Wake and Un-settle. Snooze opens its times (SIDEBAR-SNOOZE-01).
  - **Files dropped on it** go into that thread's message, which opens with them (COMPOSER-ATTACH-01); while they are over the row it says so.
  - What else the row shows is the person's choice (SIDEBAR-VIEW-01), and the tooltip has the rest: the title, what it waits for, the project with its place and branch, the section, the harness, its pull requests on their lines, and the last activity.
- **States:** idle / current / hovered or focused / its menu open / from M4 picked (SIDEBAR-BULK-01) / being named (SIDEBAR-MENU-01) / pulled (SIDEBAR-SECTIONS-01) / with files over it.
- **Data:** the record's `title`, `harness`, `project`, `section`, `snoozedUntil`, `pullRequests` and `activityAtMs` (WIRE-FEED-03); a project's name from the projects list (`GET /api/projects`, `src/gui-server.mjs:2750`), else its folder's own name (`workspaceLabel`, `ui/src/workspace-label.js:6`); the harnesses' names (`strings.md`, Names); the thread's profile, `runtimeInstanceId` (WIRE-FEED-03), with its name and colour from `known` in `GET /api/harnesses`, which holds profiles that are switched off or removed too (S3-21); ages and dates by PRIN-VOICE-02; the classic's row (`ui/src/components/ThreadSidebar.jsx:64-144`): its title, "Untitled task" for a thread with neither a name nor a message (`:17`), its chips (`:92-99`, `:120`) and the line under its title (`:121`).
- **Rules:**
  - The title is the record's `title`: the thread's name, else its first message (WIRE-FEED-03), so a new thread reads its first message as its title from its first frame. A thread with neither reads "Untitled thread". The header shows the same title for the same thread (LAYOUT-HEADER-01).
  - The row is one line and never wraps (PRIN-DENSITY-01): only the title gives way, and the chips and the age keep their room. What the classic shows under the title (the model and the age) moves to the end of the line (the age) and to the tooltip (the project); the model a turn ran shows on that turn's working and fold lines (CONV-LIVE-01).
  - A section is told by the heading the row sits under: the row has no dot of its own for it.
  - The mark's colour is said in the tooltip's words by the profile's name, never by the colour alone.
  - Ages move on once a minute while the window is visible, in one draw of the rows whose age text changed. While a turn runs in the shown thread they wait for its end, so a streaming turn draws nothing in the sidebar (PERF-P1).
  - Once a snoozed thread's wake time has passed while it is still snoozed (no window woke it, WIRE-COEXIST-04), the row reads "Due to wake" in place of the wake time.
  - From M4 the tooltip of a pull request's chip, and its name for a screen reader, are the line of that pull request (GIT-NEXT-01). The chip keeps its number alone.
  - From M4 the row's end shows the first of these that holds: how long its turn runs, from the record's `runSinceMs`; what it waits for, from `waits`, whose `for` is `limit` (with `untilMs` and `do`), `plan` or `background`; when it wakes, or "Until you wake it"; its age. S4-104 adds `runSinceMs` to the record, and `plan` to `waits` when the last turn proposed one nobody has answered (CONV-PROPOSAL-01).
  - From M4 a time of running moves on with the ages, once a minute, and goes with the turn's end. The rows are drawn in one step for all.
  - From M4 the pen comes from this browser's drafts alone, and stands for words, files and chips alike. An issue linked to the thread stands with its pull requests ("#17"), after them.
  - From M4 Snooze and Settle on the row take no stop of the keyboard, since the menu has both and the thread's own keys do. They cover the end of the row, never the title, and no row changes its height.
  - From M4, while Mod is held for half a second in the desktop app, the first nine rows show the digit that opens them in the place of what stands at their end, and no row moves (KEYS-SWITCH-01).
  - From M4 files over a row of a thread that takes no message say why (`composer.drop.off`). A row itself can be pulled onto the message box (COMPOSER-MENTION-01).
- **Checks:**
  - a. Given a record with the title "Fix the parser's offsets", the harness Trebell Native, the project `H:/work/parser` named "parser", one pull request #42 and its last activity 5 minutes ago, then the row reads the title, "#42" and "5m", and its tooltip names the title, "parser", "Trebell Native" and the date and time of that activity.
  - b. Given a Claude Code thread, then its row has a chip reading "Claude Code".
  - c. Given a General chat, then its tooltip reads "General chat" for its project.
  - d. Given a thread snoozed until Monday 9:00, then its row reads "Wakes" with that time in place of its age; once that time has passed and the thread is still snoozed, it reads "Due to wake".
  - e. Given a record with neither a name nor a first message, then the row reads "Untitled thread".
  - f. Given a thread shown and a reply streaming into it for 4 s across a minute's change, then no row of the sidebar draws until the turn ends.
  - g. Given a Codex thread in the profile Work, whose colour is teal, then its chip carries the teal mark and its tooltip reads "Codex, Work"; given a change of the colour in Settings, then the row follows without a reload.
  - h. (M4) Given a turn that began 12 minutes ago in another window, then the row's end reads "12m", and the age again once it has ended.
  - i. (M4) Given a thread a usage limit ended with "Go on at 17:20" picked, then its row reads "Goes on at 17:20"; given a plan nobody has answered, "Plan ready".
  - j. (M4) Given words typed in thread A and thread B opened, then A's row has the pen, also after a restart, and it goes as they are sent or taken away.
  - k. (M4) Given the pointer on a row, when Settle is pressed there, then one request leaves, the thread is settled, and the row that slid into its place takes no press of that click (COMPONENT-PRESS-01).
  - l. (M4) Given a file dropped on a row, then that thread shows with the file in its message, and the thread that showed has its own draft as it was.
- **Test hooks:** `data-tb="sidebar.row"` with `data-tb-thread-id`, `data-tb-state` (SIDEBAR-STATUS-01) and `aria-current="page"` on the current row; `data-tb="sidebar.row.harness"`, with `data-tb="harness.colour"` and its `data-tb-colour` in it; `data-tb="sidebar.row.pr"`; `data-tb="sidebar.row.age"`, from M4 with `data-tb-says="age|runs|waits|wakes"`; `data-tb-digit` on `sidebar.row` while the digits show; `data-tb="sidebar.row.menuButton"`; from M4 `data-tb="sidebar.row.draft"`, `data-tb="sidebar.row.issue"`, `data-tb="sidebar.row.snooze"`, `data-tb="sidebar.row.settle"`, and `data-tb="composer.drop"` with `data-tb-into="thread"`; from M4 `data-tb-window="own"` on the row of a thread that shows in a window of its own.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:17`, `:64-144`; `ui/src/workspace-label.js:6`; WIRE-FEED-03; PRIN-VOICE-02; LEDGER-THREAD-1, LEDGER-THREAD-79, LEDGER-THREAD-94, LEDGER-THREAD-95, LEDGER-THREAD-96, LEDGER-THREAD-107.

### SIDEBAR-STATUS-01 What a row's mark says

- **Milestone:** M1, M4 (helpers and goals at work, a plan that is ready, a used-up limit, a thread that waits, came back or was marked unread).
- **What the person sees:** each row's mark says what its thread is doing, from what the server reports, highest first:
  - waiting for the person: an approval ("Waiting for your approval"), a question ("Waiting for your answer") or a form ("Waiting for you to fill in a form"), in the needs-you mark;
  - stopping ("Stopping"): the working mark at rest;
  - working ("Working"), or a send on its way ("Sending"): the working mark, pulsing;
  - failed while the person was elsewhere ("Failed", with the failure's message): the failed mark;
  - finished while the person was elsewhere ("Finished"): an ink check;
  - none of these: no mark.

  The mark's word is the first line of the row's tooltip and part of the row's name for a screen reader. A finished or failed mark goes once the person has seen the thread in the new UI (WIRE-FEED-04).

  From M4 the list is this, the first that holds counts:

  | `data-tb-state` | Says | Its mark |
  |---|---|---|
  | `approval`, `question`, `form` | as before; also for a helper of the thread that waits: a helper thread by the title of its own record, "Tests for tabs waits for your approval", a helper of the harness's own in the thread's words | needs you |
  | `plan` | "Its plan waits for your yes" | needs you |
  | `stopping`, `working`, `sending` | as before; a thread whose helpers go on, or whose goal is between two turns, is at work too: "2 helpers at work", "Working on its goal" | working |
  | `limit` | "Its usage limit is used up", with "Resets at 17:20" where that is known, not yet seen | a clock |
  | `failed`, `finished` | as before | as before |
  | `woke` | "Back from its snooze", not yet seen | an ink ring |
  | `unread` | "Marked as unread" | the ink check |
  | `waits` | what it goes on with, "Goes on when what it runs has ended" or "Goes on at 17:20" | a quiet clock |
  | `idle` | nothing | none |
- **States:** waiting (approval, question, form) / stopping / working / sending / failed, not yet seen / finished, not yet seen / none; from M4 those of the table.
- **Data:** the record's `pending`, `run`, `unseen` and `lastError` (WIRE-FEED-03), worked out by the server (S1-11); the seen mark (`trebell/thread/seen`, WIRE-FEED-04); the marks' colours and shapes by role (PRIN-LOOK-01); the classic's running dot, worked out in the window from its own state and the turn events it saw (`runningThreadIds`, `ui/src/thread-sidebar-groups.js:5-13`).
- **Rules:**
  - The mark comes from the record alone: the sidebar never works a status out from the frames it saw or from its own clock (PRIN-THIN-01). A thread whose turn runs shows working whichever window started it, and in every window.
  - The working mark pulses only while its row is drawn and the window is visible, stepped, and not at all under reduced motion (PRIN-MOTION-01).
  - Every status has its word as well as its colour and shape (PRIN-LOOK-01).
  - A snoozed or settled thread shows its status like any other; only the notification for it is left out (PRIN-ATTENTION-01).
  - From M4 `limit` is a failure whose `lastError` has a `limit` (S3-2), so a used-up plan reads apart from what went wrong. `woke` is there from `wokeAtMs` on until the thread was seen; when it woke for an approval or a question that mark counts. `unread` is what the person put there: `unseen` is then `unread` in the record (SIDEBAR-MENU-01, S4-104). `plan`, `waits`, `wokeAtMs`, `helpers` and `goal` are the record's (WIRE-FEED-03, S4-104).
  - From M4 `limit`, `woke` and `unread` go as `finished` does, once the thread was seen in a focused window; `plan` and `waits` go with what they stand for.
  - From M4 `waits` alone calls nobody: it has no alert and does not count in the window's title.
- **Checks:**
  - a. Given a Native turn that asks for an approval, then within the feed's next changed frame the row's mark is the needs-you mark and its tooltip starts "Waiting for your approval"; once answered, the mark is working again.
  - b. Given a turn that fails while another thread shows, then the row's mark is the failed mark with the failure's message in its tooltip; when the person opens the thread in a focused window, the mark goes.
  - c. Given a turn that completes while another thread shows, then the row shows the ink check; given a turn the person stopped, no mark.
  - d. Given a turn running that a classic window sent, then the new UI's row for it shows working.
  - e. Given reduced motion and a working thread, then its mark does not move.
  - f. (M4) Given a turn a usage limit ended while another thread shows, then the mark is the clock and the tooltip says which limit and when it resets, not "Failed".
  - g. (M4) Given a turn that has ended while two of its helpers work, then the mark goes on working; given one of them asks for an approval, then it needs the person, and the tooltip names the helper.
  - h. (M4) Given a snoozed thread whose time has come, then its mark is the ring until the thread was opened.
  - i. (M4) Given a thread that waits for `npm test`, then the title of the window counts nothing for it.
- **Test hooks:** `data-tb="sidebar.row"` with `data-tb-state="approval|question|form|stopping|working|sending|failed|finished|idle"`, from M4 also `plan|limit|woke|unread|waits`; `data-tb="sidebar.row.mark"` with `data-tb-loop` while it pulses.
- **Sources:** `ui/src/thread-sidebar-groups.js:5-22`; WIRE-FEED-03; WIRE-FEED-04; PRIN-ATTENTION-01; PRIN-LOOK-01; LEDGER-THREAD-90, LEDGER-THREAD-107.

### SIDEBAR-VIEW-01 What the list shows, and how

- **Milestone:** M4.
- **What the person sees:** at the end of the line "Threads 214" stands a button, View. Its menu holds how the list is drawn:

  | Entry | Its choices | As it comes |
  |---|---|---|
  | Grouped | By section; By project | By section |
  | Only | the projects, each with a tick, and "General chats" | all of them |
  | Threads at work | Among the others; In a part of their own | Among the others |
  | Rows show | ticks: Project, Branch, Agent, Pull request, Terminal, Age | Agent, Pull request, Age |
  | Places at the foot | a tick for each (SIDEBAR-FOOTER-01) | as there |
  | New section | SIDEBAR-SECTIONS-01 | |

  **By project** each project is a head with its icon, its name and its count, and its threads under it: favourites first, then the one with the newest activity, General chats last. A head folds, has "New thread" at its end and the menu of PROJECT-MENU-01. Pinned stays over them, Snoozed and Settled under them, as in the other view, and a thread in a section of the person's own names it in its tooltip.

  **Only** some projects: a line under the search field says so for as long as it holds, "Only parser, 14 of 214", with a cross that takes it away. New thread then starts in that project, with several in the one of them used last. When a thread that is left out waits for the person, the line goes on: "1 more waits for you", a press on which shows that one.

  **Threads at work in a part of their own:** At work stands under Pinned and the sections kept at the top, with its count, folded as it comes, and holds every thread whose turn runs. A thread that finishes, fails or needs the person leaves it for the top of its own section, and nothing else in the list moves while agents work.
- **States:** by section / by project; all / narrowed; at work apart or not; per tick on / off.
- **Data:** the records' `project`, `run`, `pending`, `folder` and `background` (WIRE-FEED-03); the projects with their order and icons (S4-95). Kept in the settings, so all windows agree: `nextUi.threadList`, `{"group":"section","apart":false,"row":["agent","pull","age"]}`, `group` `section` or `project`, `row` any of `project`, `branch`, `agent`, `pull`, `terminal`, `age`; with them `foot`, the places that are hidden (SIDEBAR-FOOTER-01). What the list is narrowed to is the window's own, in `trebell-next:sidebar`, and stays over a reload. The classic groups by section alone (`ui/src/thread-sidebar-groups.js:38-47`).
- **Rules:**
  - The search looks in what the list is narrowed to, and says under its hits "3 more in other projects", which takes the narrowing away for this search.
  - Every view holds every thread once, and the counts are of threads, never of rows drawn.
  - A row keeps half of its width for the title. What does not fit goes, from the right end of the list Project, Branch, Agent, Pull request, Terminal backwards; the tooltip has all of it (SIDEBAR-ROW-01). In the view by project a row never names its project.
  - A project that is not on this computer is named with its place, "app, Ubuntu" (PROJECT-ENV-01).
  - "Terminal" is a small mark while a terminal of the thread is busy or an action of it runs.
  - The view changes at once and moves neither the keyboard nor the current row out of view.
  - The search of Settings finds "The list of threads" and opens this menu.
  - By keyboard the button is the stop after the search field. In the menu a tick is turned with Space and the menu stays open (COMPONENT-MENU-01).
  - It reads the same in the sidebar over the page, in a narrow window.
- **Checks:**
  - a. Given 40 threads of three projects and four General chats, when By project is picked, then three heads and General chats stand with their counts, each thread once, and Pinned over them; a second window shows the same.
  - b. Given the list narrowed to parser, when Ctrl+N is pressed, then the draft is in parser; given a thread of docs that asks for an approval, then the line says that one more waits, and a press on it shows it.
  - c. Given At work apart and five threads that end one after the other, then each goes to the top of its section as it ends, and no other row changes its place while they work.
  - d. Given Project and Branch ticked and a sidebar 264 px wide, then the title has at least half the row, and what did not fit is in the tooltip.
  - e. Given "docs" typed while the list is narrowed to parser, then the line says how many more there are elsewhere, and a press shows them.
- **Test hooks:** `data-tb="sidebar.view"`; `data-tb="sidebar.viewItem"` with `data-tb-part="group|only|apart|row|foot|newSection"`, `data-tb-value` and `aria-checked`; `data-tb="sidebar.project"` with `data-tb-project`, `data-tb-count` and `aria-expanded`; `data-tb="sidebar.only"` with `data-tb-count`, `data-tb="sidebar.onlyClear"`, `data-tb="sidebar.onlyWaits"`; `data-tb="sidebar.section"` with `data-tb-section="work"`; `data-tb="sidebar.row.project"`, `data-tb="sidebar.row.branch"`, `data-tb="sidebar.row.terminal"`.
- **Sources:** `ui/src/thread-sidebar-groups.js:38-47`; `ui-next/src/sidebar/sections.ts:1-70`; `ui/src/components/ThreadSidebar.jsx:120-121`; PROJECT-MENU-01; SETTINGS-SEARCH-01; LEDGER-THREAD-17.

### SIDEBAR-SECTIONS-01 Sections of the person's own, and the order of threads

- **Milestone:** M4.
- **What the person sees:** threads that belong together can stand under a name of their own, also across projects and harnesses. "New section" asks for a name, an icon and a colour, in the place where it will stand. A section stands between Active and Snoozed; "Keep it at the top" in its menu puts it under Pinned. Its head has its icon, its name, its count, and a menu: Rename, Icon and colour, Keep it at the top, Move up, Move down, New thread here, then for all in it Snooze, Settle and Archive, and last "Take the section away", which leaves its threads where they belong without it, with Undo.

  A thread is in one section of the person's own at most. Pinned, snoozed or settled it stands there, and goes back to its own section when it is unpinned, wakes or is un-settled. A fork, the threads of a comparison and a thread an agent starts from another one begin in the section of the thread they come from.

  **An order of the person's own.** A thread is pulled to another place in its section, or into another one: a line shows where it will land, a folded section opens when it is held over for half a second, the list scrolls at its edges, and Escape calls it off. Where it was put it stays, whatever it does; threads nobody placed go by their activity as before, so new work still rises to the top. "By activity again" in the section's menu lets go of all places in it.

  **By keyboard and by menu** the same is done with Move up and Move down (Alt+ArrowUp, Alt+ArrowDown on a row) and "Move to".
- **States:** a section: shown / folded / being named / empty: its head stays, "Nothing in it yet." under it while it is open. A row: at rest / pulled / over a place it can go to / over one it cannot, with why / moved, its answer on the way / refused, back where it was, with why.
- **Data:** what is there: the section and the place each harness's threads have (`src/thread-section-order.mjs:1-72`; `moveToSection`, `src/agent-relay.mjs:3240-3252`), one order for each harness; the classic's moves (`ui/src/thread-moves.js:1-100`; `ui/src/thread-order.js:43-52`); Codex's own sections, by name, and its own order (`src/codex-threads.mjs:661-682`; `orderCodexSection`, `ui/src/thread-actions.js:162-177`).

  S4-103. Sections are Trebell Code's own, one list for every harness, `threadSections` in its state: `{"id":"sec-3","name":"Login work","icon":"key","colour":"teal","top":false}`, in their order. A window with `threadFacts` gets them with the list and with each change of them (`sections` in `trebell/threads/list` and `trebell/threads/changed`), and each thread's record has:

  | Field | Says |
  |---|---|
  | `section` | as before, with `id` for a section of the person's own, and `sinceMs`, since when the thread is in it (`sectionEnteredAt`, `src/agent-relay.mjs:3247`) |
  | `own` | the ID of the person's own section it belongs to, also while it is pinned, snoozed or settled; null for none |
  | `place` | null, or the number that is its place, in the scale of `activityAtMs`. In a section the thread with the higher one stands first, a thread without one by its `activityAtMs`. The server gives numbers no two threads of a section share, and spaces them anew when there is no room between two |

  ```
  → {"id":88,"method":"trebell/threads/do","params":{"do":"place","threadIds":["th-41"],"section":"sec-3","before":"th-52"}}
  ← {"id":88,"result":{"done":["th-41"],"failed":[],"undoId":"un-7"}}
  → {"id":89,"method":"trebell/sections/do","params":{"do":"make","name":"Login work","icon":"key","colour":"teal","threadIds":["th-41","th-52"]}}
  ← {"id":89,"result":{"section":{"id":"sec-3","name":"Login work","icon":"key","colour":"teal","top":false},"undoId":"un-8"}}
  ```

  `trebell/sections/do` takes `make`, `set` with `fields`, `move` with `before`, `activity` (lets go of the places) and `remove`. `trebell/threads/do` is SIDEBAR-BULK-01's. A name has 40 letters at most, the colour is one of the eight of HARNESS-PROFILE-01, and the icon one of these 24 of the library, by its name in small letters: Folder, Star, Heart, Flag, Bug, Wrench, Rocket, Lightning, Key, Lock, Globe, Cloud, Database, Terminal, Book, PencilSimple, PaintBrush, ChartBar, ChatCircle, Users, CalendarBlank, Package, TestTube, Lightbulb.
- **Rules:**
  - **One order for all harnesses.** The place is Trebell Code's own, so a section can hold threads of several harnesses in one order, and none is missing the moves. A relay harness's threads keep it where the classic reads it, so both UIs agree there. Codex is told of a thread's section by its name, so that its other apps show it, and not of the place; a section made there comes in as one of the person's own, with that name. What a person has ordered before is taken over once, as S4-103 first runs: the places the relay keeps, and in a section of Codex's that was ordered in the classic (`orderedThreadSections` in the settings) the order Codex has.
  - A place survives a reload, a restart of the server and Undo. A thread that is pinned or settled and put back has the place it had before; one nobody placed rises with its activity (LEDGER-THREAD-7, LEDGER-THREAD-86).
  - Pulled, moved and undone, it shows at once and is put back with why when the server refuses it: "Could not move “Fix the parser” in Login work." with the reason. A move made while an earlier one is on its way builds on that one, also the second of two quick Move up presses, and one made before the code of the actions is in waits for it (LEDGER-THREAD-43, LEDGER-PERF-12).
  - Move up and Move down step past the neighbour that shows, so a search's hidden rows keep their places (LEDGER-THREAD-6, LEDGER-THREAD-85). They are off for the first and the last, and for a thread alone in its section (LEDGER-THREAD-84).
  - General holds General chats and Active the threads of projects: a row is not pulled from one into the other, and the line does not show there (LEDGER-THREAD-5). By project, a row pulled onto another project's head moves the thread there, as "Another project" in its menu does, with Undo (PROJECT-MOVE-01).
  - A row pulled onto Pinned is pinned, onto Settled settled, onto Snoozed it asks until when (SIDEBAR-SNOOZE-01), with the times at the pointer. Pulled onto the message box it goes into the message as a chip (COMPOSER-MENTION-01).
  - A pull begins after 5 px, so a press never moves a row. While one is pulled no other row changes its place by itself. Several picked rows go together in their order (SIDEBAR-BULK-01).
  - A held Alt+ArrowDown moves on step by step and sends one request once it rests. Each place is read out: "2 of 9 in Login work".
  - No two sections have one name, nor one of Trebell Code's own: "There is a section of this name already."
  - A section with no thread stays until it is taken away. One whose threads were all put away keeps its head, with "4 put away" at its end.
- **Checks:**
  - a. Given a Trebell Native, a Codex and a Claude Code thread put into "Login work", then one section holds the three in the order they were put, in every window and after a restart, and Codex's thread is in Codex's section of that name.
  - b. Given a thread pulled to the third place, when its turn ends, then it is third still, and a thread nobody placed whose turn ends stands first.
  - c. Given a thread of "Login work" settled and taken back, then it is in "Login work" at its place; the same after Undo.
  - d. Given a search that shows rows 2, 5 and 9 of a section, when the last is moved up, then it stands right before row 5 in the full list.
  - e. Given Move up pressed twice quickly, then the thread is two places higher, and a reload shows the same.
  - f. Given a move scripted to fail, then the row is back where it was and the line names the thread, the section and why.
  - g. Given a General chat pulled over Active, then no line shows and nothing is sent.
  - h. Given "Take the section away" with four threads, then they stand under Active and General, and Undo brings the section back with its order.
  - i. Given a fork of a thread in "Login work", then it stands there too.
- **Test hooks:** `data-tb="sidebar.section"` with `data-tb-section="named"`, `data-tb-section-id`, `data-tb-section-name`, `data-tb-top` and `data-tb-colour`; `data-tb="sidebar.sectionMenu"` with `data-tb="sidebar.sectionItem"` and `data-tb-action="rename|look|top|up|down|new|snooze|settle|archive|activity|remove"`; `data-tb="sidebar.sectionForm"` with `data-tb-field="name|icon|colour"`; `data-tb="sidebar.landing"` with `data-tb-before` and `data-tb-can="yes|no"`; `data-tb="sidebar.row"` with `data-tb-placed` and `data-tb-pulled`; schemas `threadsDoParams`, `threadsDoResult`, `sectionsDoParams`, `threadSection`.
- **Sources:** `src/thread-section-order.mjs:1-72`; `src/agent-relay.mjs:3240-3252`; `src/codex-threads.mjs:661-682`; `ui/src/thread-moves.js:1-100`; `ui/src/thread-order.js:9-52`; `ui/src/thread-actions.js:135-177`; `ui/src/components/ThreadSidebar.jsx:134-135`; LEDGER-THREAD-5 to LEDGER-THREAD-7, LEDGER-THREAD-42, LEDGER-THREAD-43, LEDGER-THREAD-80, LEDGER-THREAD-84 to LEDGER-THREAD-86, LEDGER-PERF-12.

### SIDEBAR-KEYS-01 The list from the keyboard

- **Milestone:** M1, M4 (naming, moving and picking).
- **What the person sees:** the list is one stop for Tab: the keyboard lands on the current row, else on the first. ArrowDown and ArrowUp move to the next and the previous row or section heading; Home and End go to the first and the last; Page Down and Page Up move by a view. Enter or Space on a row opens its thread (SIDEBAR-OPEN-01); on a heading they fold or open its section, as do ArrowLeft (fold) and ArrowRight (open). The menu key or Shift+F10 opens the row's menu (SIDEBAR-MENU-01). Tab goes on to the footer. The row the keyboard is on scrolls into view.

  From M4 F2 names the thread where it stands (SIDEBAR-MENU-01), or the person's section whose heading has the keyboard; Alt+ArrowUp and Alt+ArrowDown move it one place (SIDEBAR-SECTIONS-01); Shift with an arrow and Ctrl+Space pick (SIDEBAR-BULK-01); Delete asks and then deletes, also with "Deleting a thread" off in Ask before, since a key is soon pressed by a slip. On a line of Not sent Enter goes on with it and Delete throws it away, with Undo.
- **States:** the keyboard on a row / on a heading / outside the list.
- **Data:** the classic's rows are buttons in Tab order (`ui/src/components/ThreadSidebar.jsx:117`), and a row taken away hands the keyboard on (`:67-73`); `threadPrevious` and `threadNext` (KEYS-TABLE-01) open the thread before or after the shown one in the list's order.
- **Rules:**
  - The keyboard moves only among the rows the list shows: a folded section's rows and those a search hides are skipped.
  - A row taken away while the keyboard is on it (archived, deleted, moved out of a search's matches) gives the keyboard to the row after it, else the row before, else the search field.
  - The keyboard on a row that is not drawn yet draws it first: End on a list of 1,000 threads lands on the last row, drawn.
- **Checks:**
  - a. Given the keyboard on the third row, when the person presses ArrowDown twice and Enter, then the fifth row's thread opens and the composer has the keyboard (LAYOUT-FOCUS-01).
  - b. Given the keyboard on the Settled heading, folded, when the person presses ArrowRight, then Settled opens and the keyboard stays on its heading.
  - c. Given the keyboard on a row, when the person presses Shift+F10, then its menu opens with the keyboard on its first item.
  - d. Given the keyboard on a row the person archives from its menu, then the keyboard is on the row that followed it.
  - e. (M4) Given the keyboard on the third row, when F2 is pressed, a name typed and Enter pressed, then that thread has the name, the thread on screen is still the one it was, and the keyboard is on the row.
  - f. (M4) Given "Deleting a thread" off in Ask before, when Delete is pressed on a row, then the question comes all the same, with the keyboard on Cancel.
- **Test hooks:** `data-tb="sidebar.list"` with `aria-activedescendant` or the focused row's `data-tb-thread-id`; from M4 `data-tb="sidebar.row.edit"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:67-73`, `:117`; LAYOUT-FOCUS-01; PRIN-KEYS-01; LEDGER-THREAD-14.

## Opening and starting threads

### SIDEBAR-OPEN-01 Opening a thread from the list

- **Milestone:** M1 (Trebell Native's threads), M2 (every harness's), M4 (a press never opens the row that slid under it).
- **What the person sees:** a press on a row (a click, or Enter or Space with the keyboard on it) shows that thread: the address becomes `/next/thread/<thread id>`, the row is the current one at once, the header names the thread, and the lane shows it at once from the cache or as LAYOUT-LOADING-01 says, with the keyboard in its composer (LAYOUT-FOCUS-01). A press on another row while a thread opens shows that one instead: the thread asked for last is the one shown, whichever answer comes first. A press on the row of the thread already opening or shown reads nothing again. A thread that fails to open says so in the lane with Retry, and its row keeps its place. A thread this window can only read shows its live conversation with a small strip naming the harness and offering "Back to classic" in the composer's place. An unsupported owner shows only the classic note and any waiting cards (PRIN-NATIVE-01). The pointer resting on a row reads its thread ahead (CONV-HISTORY-02).
- **States:** shown / opening / failed to open / another harness's.
- **Data:** the open: Native's `thread/resume` or the relay's `trebell/thread/view`, and the first page (WIRE-RESUME-01, WIRE-HISTORY-01), the cache of recent timelines (CONV-HISTORY-02); the record's `harness` (WIRE-FEED-03); the seen mark, sent when a thread with an `unseen` mark shows in a visible, focused window (WIRE-FEED-04); the classic's open, which makes the thread the selected one at once and lets the last open asked for win (`openThread`, `ui/src/App.jsx:3917-3939`; LEDGER-THREAD-21, LEDGER-THREAD-23).
- **Rules:**
  - One open at a time in a window: a newer open drops the older one's answer, so the lane never shows a thread the person left.
  - Opening a thread is not activity: its row keeps its place (SIDEBAR-LIST-01).
  - For a harness in this socket's `relayThreads`, the lane reads the live conversation without a session start (WIRE-RESUME-01). Its cards, folds, clocks, scroll position, paging and Retry work as in a Native conversation. With the harness in `harnessSends` too, its composer is there from the first frame and has the keyboard (COMPOSER-HARNESS-01). Only a Native thread is read ahead on hover.
  - The thread left keeps its draft (COMPOSER-DRAFT-01), its place and its folds (CONV-SCROLL-04) and its waiting requests (REQUEST-PLACE-01) for when it shows again; nothing of it acts on the thread opened.
  - The thread commands act on the thread the header names, which is the one asked for last, also while it opens (KEYS-TABLE-01).
  - A thread listed only from Trebell's catalog opens with its whole stored record: the lane reads the thread itself, never only its feed record.
  - From M4 **a press belongs to the row the person aimed at.** While the pointer moves over the list no row changes its place: marks, titles and times change at once, places once the pointer has rested for a second or has left, all in one step. A press for which the row under the pointer came there less than 300 ms before opens the thread that stood there until then. The keyboard keeps its thread, not its place, when rows move. A row the person puts away or moves themselves goes at once.
- **Checks:**
  - a. Given a thread kept in the cache, when the person clicks its row, then in the first frame the address names it, its row is current and its rows show.
  - b. Given thread A, whose open answers after 800 ms, and thread B, whose open answers after 200 ms, when the person clicks A and then B, then B shows, and A's answer, when it comes, changes nothing on screen.
  - c. Given a thread whose open fails, then the lane says so with the reason and Retry, its row stays where it was, and Retry asks again once.
  - d. Given a Claude Code thread, when the person clicks its row, then the conversation shows with its composer, and no `thread/resume` is sent.
  - e. Given a thread with `unseen` `finished`, when the person opens it in a visible, focused window, then one `trebell/thread/seen` is sent.
  - f. Given the keyboard on a Native row, when the person presses Enter, then the thread shows and its composer has the keyboard.
  - g. Given a thread this window can only read, Enter opens the conversation with focus in the lane, not on a choice or a link. A pending card appears there once. Back returns to the draft. A late page or Retry for that thread cannot take focus or change the draft.
  - h. Only a visible, focused view that has read the relay thread reports it seen. A note or a failed first read leaves its mark alone.
  - i. (M4) Given the pointer moving to the fourth row while the turn of the sixth ends, then the sixth stays where it is until the pointer has rested for a second, and the click opens the fourth.
  - j. (M4) Given rows that moved 100 ms before a click, as after the pointer had rested, then the thread that stood under the pointer before opens.
- **Test hooks:** `data-tb="sidebar.row"` with `aria-current`; `data-tb="lane.opening"`, `data-tb="lane.openFailed"`, `data-tb="lane.retry"` (LAYOUT-LOADING-01); `data-tb="empty"` with `data-tb-kind="other-harness"` (LAYOUT-EMPTY-01); from M4 `data-tb="sidebar.list"` with `data-tb-held` while places wait.
- **Sources:** `ui/src/App.jsx:3917-3939`; LAYOUT-LOADING-01; CONV-HISTORY-02; WIRE-RESUME-01; WIRE-FEED-04; PRIN-NATIVE-01; LEDGER-THREAD-4, LEDGER-THREAD-20, LEDGER-THREAD-21, LEDGER-THREAD-22, LEDGER-THREAD-23, LEDGER-THREAD-26, LEDGER-THREAD-28.

### SIDEBAR-NEW-01 New thread, and a new thread in the list

- **Milestone:** M1.
- **What the person sees:** New thread at the sidebar's top, Ctrl+N, the palette's New thread and `/new` each open a new draft on the start screen, in the shown thread's project, or the project used last when no thread shows (LAYOUT-HOME-01), with the keyboard in its composer. A draft has no row. When the person sends it, its thread shows at the top of its section in the frame its record comes, once, its title the message just sent and its mark "Sending" and then "Working"; the row is the current one and the address names the thread from then on. New thread pressed while an earlier draft's send is on its way opens a new draft at once; the earlier send goes on, and its thread is listed when it comes.
- **States:** a draft (no row) / sent (its row, sending, then working).
- **Data:** the draft (LAYOUT-HOME-01, LAYOUT-START-01; COMPOSER-DRAFT-01); the submission's `thread` step, which names the new thread (WIRE-SUBMIT-02); the new thread's record, with `run` `starting` while the submission runs (WIRE-FEED-02, WIRE-FEED-03); `newChat`, Ctrl+N (`ui/src/keybindings.js:2`); the classic lists a new thread once at the top even when its start notice comes before the answer (`ui/src/thread-list-state.js`; LEDGER-THREAD-82).
- **Rules:**
  - A draft creates nothing on the server (LAYOUT-HOME-01): New thread sends nothing.
  - The new thread is listed once, by its id, whether its record or the submission's `thread` step comes first.
  - A new draft never takes the place of a thread the person opened meanwhile: once the person opens a thread, a draft asked for earlier does not show over it.
  - The first message is the title until the thread has a name (WIRE-FEED-03).
- **Checks:**
  - a. Given a thread of project "parser" shown, when the person presses Ctrl+N, then the start screen shows with "parser" picked, the composer has the keyboard, and no request that creates anything is sent.
  - b. Given that draft sent with "Add a test for the offsets", then one row for the new thread shows at the top of Active, reading "Add a test for the offsets", current, its mark "Sending" and then "Working", and the address names the thread.
  - c. Given a send on its way from a draft, when the person presses New thread, then a new, empty draft shows at once; when the first send's thread is created, its row shows in the list and the new draft stays shown.
- **Test hooks:** `data-tb="sidebar.newThread"`; `data-tb="start"` (LAYOUT-START-01); `data-tb="sidebar.row"` with `data-tb-state="sending|working"`.
- **Sources:** `ui/src/keybindings.js:2`; `ui/src/thread-list-state.js`; LAYOUT-HOME-01; LAYOUT-START-01; WIRE-SUBMIT-02; LEDGER-THREAD-1, LEDGER-THREAD-3, LEDGER-THREAD-24, LEDGER-THREAD-82, LEDGER-PROJ-1, LEDGER-COMP-23, LEDGER-COMP-38.

## Actions on a thread

### SIDEBAR-MENU-01 The row's menu

- **Milestone:** M1 (Pin, Snooze, Settle, Fork, Copy ID, Archive and Delete on Trebell Native's threads), M2 (the same on every harness's threads), M4 (the menu in full, also at the title and by keys).
- **What the person sees:** the row's menu button, a right click on the row, or the menu key with the keyboard on it opens the thread's menu: Pin (Unpin on a pinned thread), Snooze (Wake thread on a snoozed one), Settle (Un-settle on a settled one), Fork thread (on a harness that can fork), Copy ID, Archive and Delete. The thread's harness makes no difference: the server does each action in the harness the thread runs in. A thread of a harness this window cannot send to offers Copy ID alone. Picking an item runs it once and closes the menu; Escape or a press outside closes it with nothing done. One row's menu is open at a time.

  **From M4 it is one menu in three places:** at the row, at the small arrow beside the title in the header (LAYOUT-HEADER-01), and by its entries in the palette. In this order, with a line between the groups:

  | Entry | `data-tb-action` | Does |
  |---|---|---|
  | Rename (F2) | `rename` | the title becomes a field where it stands, in the row or in the header |
  | Pin, or Unpin | `pin`, `unpin` | SIDEBAR-MOVE-01 |
  | Snooze, with its times; or Wake thread | `snooze`, `wake` | SIDEBAR-SNOOZE-01 |
  | Settle, or Un-settle | `settle`, `unsettle` | SIDEBAR-MOVE-01 |
  | Mark as unread, or Mark as read | `unread`, `read` | puts the mark back, or takes it away, without opening the thread |
  | Move to | `moveTo` | opens to: Move up, Move down (`up`, `down`); the person's sections, None of them, New section (`section`, `newSection`; SIDEBAR-SECTIONS-01); Another project (`project`, PROJECT-MOVE-01); A worktree, or The project's folder (`worktree`, `folder`, WORKTREE-MOVE-01); Another harness (`handOver`, AGENTS-HAND-01) |
  | Fork thread | `fork` | SIDEBAR-FORK-01 |
  | Ask on the side | `side` | CONV-SIDE-01 |
  | New thread in the same worktree | `newBeside` | WORKTREE-MAKE-01; in a worktree alone |
  | Open in a window of its own; or Bring it back, while it is in one | `window`, `bringBack` | DESKTOP-WINDOWS-01 |
  | Link a pull request or an issue | `link` | SIDEBAR-LINKS-01 |
  | Copy | `copy` | opens to: Link, ID, Branch, Path (`copyLink`, `copyId`, `copyBranch`, `copyPath`) and The conversation (`copyConversation`, CONV-EXPORT-01) |
  | Save as a file | `save` | CONV-EXPORT-01 |
  | Make it a project | `makeProject` | PROJECT-NEW-01; for a General chat alone |
  | Keep it among the active | `stays` | SIDEBAR-AWAY-01; with a tick, while quiet threads settle by themselves |
  | Private | `private` | SIDEBAR-PRIVATE-01; with a tick |
  | Archive, or Bring it back | `archive`, `unarchive` | SIDEBAR-ARCHIVE-01, SIDEBAR-ALL-01 |
  | Delete | `delete` | SIDEBAR-DELETE-01 |
- **States:** closed / open; from M4 also one of its two inner menus open, and the row being named: typing / saving / refused, with why.
- **Data:** the record's `section` and `harness` (WIRE-FEED-03); whether the harness can fork (`fork`, `src/runtime-capabilities.mjs:36`); the classic's menu (`ui/src/components/ThreadSidebar.jsx:124-142`), its items by section (`:129-140`). From M4 a mark the person puts there, and what else a row says, are S4-104's.
- **Rules:**
  - The items follow the thread's section: Unpin, Wake thread and Un-settle stand in place of Pin, Snooze and Settle for a thread already there (LEDGER-THREAD-97, LEDGER-THREAD-108).
  - An item takes only a press of its own: the second click of a double click, or the repeats of a held Enter, never land on what comes under the pointer or takes the keyboard once the menu closes (COMPONENT-PRESS-01).
  - Closing the menu gives the keyboard back to the row it opened from (LAYOUT-FOCUS-01); an item that opens a dialog gives it back there once the dialog closes.
  - Copy ID puts the thread's id on the clipboard; a clipboard that refuses says so (SIDEBAR-FAIL-01).
  - The menu lies whole over the sidebar, also on the last rows above the footer.
  - From M4 the menu also has "New thread in the same worktree" (WORKTREE-MAKE-01), under "Move to" either "A worktree" or "The project's folder" (WORKTREE-MOVE-01), and under Copy the branch and the path of the folder the thread works in (`folder`, WIRE-FEED-03).
  - From M4 what a thread cannot do now stands there off with why, by the reasons of PANEL-TABS-01: "Wait for the turn to end, or stop it.", "This chat has no project.", "Codex cannot do this." An entry the table gives to some threads alone is not there for the others. Branch and Path show only where there is one: the thread's own folder and branch, and not in a General chat (LEDGER-THREAD-89, LEDGER-THREAD-99).
  - From M4 the inner menus open to the side, or in the menu's place under 480 px of window width; ArrowRight and Enter go in, ArrowLeft and Escape back out.
  - From M4 a name is changed where it stands, by one rule in the row and in the header, as a project's is (PROJECT-LOOK-01): Enter saves it, and so does leaving the field for something else in the window; Escape puts the old one back, and an empty one counts as none. While another program is in front the field stays open with its words. Beside it stands "Write one" (SIDEBAR-NAME-01), a press on which does not leave it. The thread is not opened by it. A refusal is said in SIDEBAR-FAIL-01's line, and the field then opens with the name that was typed.
  - From M4 **Link** copies `trebell://thread/<thread id>`, which opens the thread in Trebell Code from anywhere on this computer (DESKTOP-LINKS-01) and reads as its title when it is pasted into a message (COMPOSER-MENTION-01).
  - From M4 a thread that is marked unread has the mark until it is opened again in a focused window. Marked while it shows, it keeps it for as long as the person stays in it, and has it when they have left.
  - From M4 each entry that is a command has its key beside it, and works by it on the shown thread without the menu: `threadRename` F2, `threadUnread` Mod+Shift+U, `threadPin`, `threadSettle`, `threadSnooze`, `threadFork`, `threadArchive`, `threadDelete`, and `threadLink`, which copies its link (KEYS-TABLE-02). The palette has the others too. The menu's length never makes it leave the window: it scrolls inside itself.
  - From M4 "Open in a window of its own" stands off in a browser window with "This works in the desktop app.", and a thread that shows in one has "Bring it back" in its place. An archived thread has no window, so its own "Bring it back" never stands beside that one (DESKTOP-WINDOWS-01).
- **Checks:**
  - a. Given a pinned Native thread, then its menu reads Unpin, Snooze, Settle, Fork thread, Copy ID, Archive and Delete.
  - b. Given a snoozed thread, then its menu offers Wake thread in place of Snooze; given a settled one, Un-settle in place of Settle.
  - c. Given another thread's menu open, when the person double clicks Pin, then that thread is pinned once, and the second click opens nothing under the menu.
  - d. Given the keyboard on Settle, when the person holds Enter, then the thread is settled once and nothing that takes the keyboard after it runs.
  - e. Given a Codex or Claude Code thread and a server that takes sends for its harness, then its menu, the header's title, the palette and the keys offer what a Native thread's do; given a server that does not, Copy ID alone.
  - g. Given a Cursor thread whose session does not say it can fork, then its menu has no Fork thread.
  - f. Given the menu open, when the person presses Escape, then it closes and the keyboard is on its row.
  - h. (M4) Given a thread of parser in a worktree, then its menu has the entries of the table in that order at the row and at the title alike; given a General chat, then New thread in the same worktree is not there, and Make it a project is.
  - i. (M4) Given Rename picked at a row, then the field stands in the row with the title marked; Enter sends one `thread/name/set`, and the thread on screen does not change; given a press on another row in place of Enter, then the name is saved too and that row's thread opens; given Escape, then nothing is sent.
  - j. (M4) Given a finished thread that was seen, when Mark as unread is picked, then its row has the mark, in every window and after a restart, and it goes once the thread is opened.
  - k. (M4) Given Copy, Link, then the clipboard holds `trebell://thread/th-41`, and pasted into a message it reads as the thread's title.
  - l. (M4) Given a thread whose record has a branch and one without, then Branch is there for the first alone; a worktree's thread copies the worktree's path.
- **Test hooks:** `data-tb="sidebar.menu"` with `data-tb-thread-id`, from M4 also `data-tb-from="row|title"`; `data-tb="sidebar.menu.item"` with `data-tb-action="pin|unpin|snooze|wake|settle|unsettle|fork|copyId|archive|delete"`, from M4 every value of the table, `data-tb-section-id` for a section and `data-tb-why` for one that is off; from M4 `data-tb="sidebar.row.edit"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:28-46`, `:74-90`, `:124-142`; `src/runtime-capabilities.mjs:36`; LEDGER-THREAD-10, LEDGER-THREAD-97, LEDGER-THREAD-99, LEDGER-THREAD-108.

### SIDEBAR-NAME-01 Names that say what a thread is about

- **Milestone:** M4.
- **What the person sees:** a thread is called by its first message until it has a name. With "Name threads by what they are about" on in Settings it gets a short one by itself, some seconds after its first message went: "Offsets for tabs", not "hey can you have a look at why the". One that begins with a picture alone is named after what the picture shows. Under the switch stands a field, "How names should read", for the person's own words: "In German, five words at most".

  Asked for by hand it works with the switch off too: while a title is being changed, in the header or in the list, "Write one" stands beside the field and puts a new one into it, for the person to take with Enter or to change.
- **States:** off / on. A name: the first message / being written: the title stays as it is, with no sign / written / the person's own. By hand: "Writing" on the button / written / not written, with why under the field.
- **Data:** a thread's title today is the first 80 letters of its first message (`threadTitleFromText`, `src/agent-thread-store.mjs:160-165`), or the name of a file that came with it (`fileInputs`, `src/agent-relay.mjs:152`); some harnesses give a name of their own, which counts as before.

  S4-105. The setting `threadNames`, null or `{"on":true,"rules":"In German, five words at most"}`, `rules` up to 500 letters, for all projects or one. The writer is the one of PROVIDER-TEXTS-01. It gets the first message, 4,000 letters of it, with secrets taken out (`redactSecretText`), the first reply's first 1,000 once there is one, the project's name, and the person's rules; a picture alone when its model takes pictures. It is asked for one title of two to six words that says what the thread is about, in the language of the message, and told not to answer the message itself. Its answer counts as text only: one line, without quotes or a full stop at its end, cut at 60 letters. By hand it is `trebell/threads/do` with `"do":"writeName"`, whose answer has `names`, `{"th-41":"Offsets for tabs"}`, and changes nothing by itself.
- **Rules:**
  - It costs one small request to the model picked for short texts, and the setting says so: "One small request for each new thread, to the writer of short texts.", with the way to it (`models.shortTexts`).
  - The thread's own work never waits for it and never learns of it: nothing of it is in what a harness gets, Trebell Native's requests among them.
  - Only the first message's words are ever replaced. A name the person gave, or one that was there when the writer answered, stays.
  - When it cannot be written by itself, the first words stay and nothing is said; asked for by hand, it says why, in PROVIDER-TEXTS-01's words. A picture the model refuses leaves the name of the file.
  - A name moves nothing in the list: it is written without a change of the thread's activity (a rename of the person's does move it, as before).
  - A worktree's branch goes by the title as it is when the worktree is made (WORKTREE-MAKE-01), and is not renamed later.
  - A side question, a helper thread and a run of the timetable have names of their own and are not asked for.
- **Checks:**
  - a. Given the switch on and "hey can you have a look at why the offsets are wrong for tabs", then the row reads its first words at once, and "Offsets for tabs" within the time of the scripted writer; the header, the palette and an alert read the same.
  - b. Given a rename to "Parser" before the writer answers, then "Parser" stays.
  - c. Given a first message that is `IMG_2041.png` alone and a writer that takes pictures, then the name says what it shows; given one that does not, then the name is the file's.
  - d. Given a writer that is not there, then the thread keeps its first words, no notice comes, and "Write one" says why.
  - e. Given a message that begins with an API key, then the writer gets none of it.
  - f. Given the goldens of a Trebell Native turn, then they are the same with the switch on and off.
  - g. Given the switch on for one project alone, then a thread of another one is not named.
- **Test hooks:** `settings.row` with `data-tb-setting="general.names"`; `data-tb="title.write"` with `data-tb-state="idle|writing|failed"`; `data-tb="header.titleEdit"`, `data-tb="sidebar.row.edit"`; schemas `threadsDoParams`, `threadsDoResult`.
- **Sources:** `src/agent-thread-store.mjs:155-165`; `src/agent-relay.mjs:152`; `ui/src/thread-catalog.js:59`; PROVIDER-TEXTS-01; WIRE-FEED-03; LEDGER-THREAD-1, LEDGER-THREAD-79.

### SIDEBAR-MOVE-01 Pin, Settle and back

- **Milestone:** M1, M4 (a section of the person's own to go back to).
- **What the person sees:** Pin moves the thread to Pinned, Settle to Settled, and Unpin and Un-settle take it back to General (a General chat) or Active (a thread of a project). The row moves to its new section when the server answers, keeping its place by activity there, and the undo toast says what was done ("Thread pinned"), with Undo (SIDEBAR-UNDO-01). The same moves run for the shown thread from the keyboard: Ctrl+Shift+S settles or un-settles it, and the person's own key for Pin pins or unpins it (KEYS-TABLE-01).
- **States:** in its section / moving (the request on its way) / moved / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/section/move` with `sectionId` `Pinned`, `Settled` or null, and `beforeThreadId` null (`src/agent-relay.mjs:2451-2465`), which keeps the thread's last-update time, so it moves nothing else in the list; the classic's moves and section ids (`moveThread`, `ui/src/thread-actions.js:46-55`; the relay's sections named by their ids, `ui/src/App.jsx:2519`); the changed record (WIRE-FEED-02); `threadSettle`, Ctrl+Shift+S, and `threadPin`, which has no key by default (`ui/src/keybindings.js:8-9`).
- **Rules:**
  - A move sends one request; a second press while it is on its way sends nothing.
  - The row's section is the record's: it moves when the changed record or the request's answer comes, whichever is first, and the two never move it twice.
  - A move from the keyboard acts on the thread the header names (SIDEBAR-OPEN-01).
  - With "Unpinning a thread" on in Settings, Unpin asks first in the app's own dialog, "Unpin “Fix the parser's offsets”?", with Unpin and Cancel and the keyboard on Cancel. Pin, Settle and an Undo never ask (SETTINGS-ASK-01, M3).
  - From M4 Unpin, Un-settle and Wake take a thread back to the section of the person's own it belongs to, else to General or Active (`own`, SIDEBAR-SECTIONS-01), at the place it had. The window sends one `trebell/threads/do` (SIDEBAR-BULK-01), and settling the shown thread opens the next one (SIDEBAR-AWAY-01).
- **Checks:**
  - a. Given a Native thread in Active, when the person picks Pin, then one `thread/section/move` is sent with `sectionId` `Pinned`, the row moves to Pinned, the toast reads "Thread pinned", and the other rows keep their order.
  - b. Given a pinned General chat, when the person picks Unpin, then the thread goes back to General.
  - c. Given a thread shown, when the person presses Ctrl+Shift+S twice, letting each move land, then it is settled and then back in its section, each with its toast.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action`; `data-tb="toast.undo"` (SIDEBAR-UNDO-01); `data-tb="dialog.unpin"`.
- **Sources:** `src/agent-relay.mjs:2451-2465`; `ui/src/thread-actions.js:46-91`; `ui/src/App.jsx:2519`; `ui/src/keybindings.js:8-9`; LEDGER-THREAD-10, LEDGER-THREAD-108.

### SIDEBAR-SNOOZE-01 Snooze and Wake

- **Milestone:** M1 (the dialog, its two ways and Wake), M4 (ready-made times, a snooze with no end, waking when the thread needs the person, and the dialog's refusals and typed dates in full, LEDGER-THREAD-49, LEDGER-THREAD-50).
- **What the person sees:** Snooze opens a small dialog over the window, headed "Snooze" with the thread's title, with two ways: "For" a number of minutes, hours or days (1 hour to start), and "Until" a date and time. Under them a line says when the thread will wake. Snooze moves the thread to Snoozed with that wake time, and the toast reads "Thread snoozed" with Undo. Cancel, Escape or the close button closes the dialog with nothing done. A snoozed thread's row reads when it wakes; Wake thread takes it back to its section at once and clears its wake time.

  From M4 Snooze opens a short list first, at the row, at the title and by key, each entry with its time of day behind it: "In an hour", "This evening", "Tomorrow morning", "Monday", then "Until I wake it" and "Another time", which opens the dialog. The list is the person's to change, "Ready-made times to snooze" in Settings.

  **A snoozed thread that needs the person comes back before its time:** when it asks for an approval, asks a question, shows a form or fails, it leaves Snoozed with its mark and its alert, as any thread, and says so at its end, "It was snoozed until Mon 9:00.", in a line that goes with its next message. A thread that finishes well stays asleep, with its mark.
- **States:** the dialog closed / open / snoozing / snoozed / woken; from M4 snoozed with a time or without an end, and woken by its time, by a need, by a message (SIDEBAR-AWAY-01) or by hand.
- **Data:** the wake time `snoozedUntil`, written with `POST /api/thread-meta` (`src/gui-server.mjs:2934`), then `thread/section/move` to `Snoozed`; Wake moves the thread back and clears `snoozedUntil` (`reversibleThreadAction`, `ui/src/thread-actions.js:66-76`); the classic's dialog and its two ways (`ui/src/components/SnoozeDialog.jsx`; `snoozeUntilFromDuration`, `ui/src/snooze-until.js:20-24`); the wake time as the classic reads it (`formatSnoozeUntil`, `ui/src/thread-snooze.js:1-4`).
- **Rules:**
  - Snooze writes the wake time first and then moves the thread; when the move is refused, the wake time is put back as it was (`ui/src/thread-actions.js:73-74`).
  - A wake time must be in the future: Snooze is off, with the reason beside it, for a time already past or a duration that is not a whole number of at least 1.
  - In M1 a wake time that passes while only the new UI is open does not wake the thread: the classic window wakes snoozed threads today, and the server will from S2-7 (WIRE-COEXIST-04). The row then reads "Due to wake" (SIDEBAR-ROW-01), and Wake thread wakes it.
  - Closing the dialog gives the keyboard back to where it opened from.
  - From M4 the ready-made times are kept as `nextUi.snoozeTimes`, up to eight, `[{"in":60},{"day":"today","at":"18:00"},{"day":"tomorrow","at":"09:00"},{"day":"monday","at":"09:00"}]` as it comes; `in` is minutes, `day` `today`, `tomorrow` or a weekday, whose next one is meant. One that is less than ten minutes away or past is left out of the list that day. One of today reads This evening from 17:00 on and Today before, one of tomorrow Tomorrow morning before noon and Tomorrow after, a weekday by its name. They go by the clock of this computer, also across a change of summer time: a day has 24 hours, a clock time its hands (LEDGER-THREAD-92).
  - From M4 **without an end** `snoozedUntil` is null: nothing wakes the thread by itself but a need or a message, and its row reads "Until you wake it".
  - From M4 the server wakes a thread at its time as before (WIRE-COEXIST-04), and at once for a need or a message, whichever window is open (S4-106). A woken thread has `wokeAtMs` until it was seen, and one that woke before its time, as a window reads it, `woke` with `wasMs`, the time it was snoozed until or null, until its next message (WIRE-SHAPE-01).
  - From M4 **typed dates** are taken as they are meant (LEDGER-THREAD-50): the year has four digits, so what is typed after it goes on to the next part; a day the month does not have is named, "That month has no day 31.", and so is a part left empty, "The date is not complete."; what was typed stays while a minute turns or a part is empty; a time that passes while the dialog is open is refused at Snooze, "Pick a time in the future.", and Snooze goes to the time the line names. Under the field stands how it was read: "Wakes Monday, 4 Jan 2027, 9:00", with the year when it is another one. A time past the year 9999 is refused as too far.
  - From M4 a snooze the harness or the server refuses says why in the dialog, or in the list's place, leaves the thread as it was, and writes nothing into the thread on screen (LEDGER-THREAD-49). Several threads share the dialog (SIDEBAR-BULK-01).
- **Checks:**
  - a. Given the dialog with "For" 2 hours, when the person presses Snooze, then `snoozedUntil` is written about 2 hours ahead, the thread moves to Snoozed, and its row reads "Wakes" with that time.
  - b. Given "Until" a time already past, then Snooze is off and the line beside it says why.
  - c. Given a snoozed thread, when the person picks Wake thread, then it is back in its section and its wake time is cleared.
  - d. Given the dialog open, when the person presses Escape, then nothing is sent and the keyboard is back on the row.
  - e. (M4) Given 14:05, then the list has an hour later, 18:00, tomorrow 9:00 and the next Monday; given 18:30, then "This evening" is not there; one press snoozes until the time it names.
  - f. (M4) Given "Until I wake it", then the thread is still asleep a year later by the test's clock, and a message to it wakes it.
  - g. (M4) Given a snoozed thread that asks for an approval, then it is under Active with its mark, one alert comes, and its end says until when it was snoozed, also after a reload, until a message is sent there; given one that finishes well, then it stays under Snoozed.
  - h. (M4) Given 31 typed as the day of November, then the line says so and Snooze is off; given 20261 typed in the year, then the year is 2026 and the 1 stands in the next part; given 9:00 typed at 8:59:50 and Snooze pressed at 9:00:05, then it is refused as past.
  - i. (M4) Given a snooze over the change to summer time, "Tomorrow morning", then it wakes at 9:00 by the clock on the wall.
  - j. (M4) Given a snooze scripted to be refused, then the reason stands in the dialog, the thread is where it was, and the thread on screen shows nothing of it.
- **Test hooks:** `data-tb="dialog.snooze"` with `data-tb="snooze.for"`, `data-tb="snooze.until"`, `data-tb="snooze.wakes"`, and its Snooze and Cancel as `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"` (COMPONENT-DIALOG-01); from M4 `data-tb="snooze.list"`, `data-tb="snooze.time"` with `data-tb-value="in|today|tomorrow|weekday|none|other"` and `data-tb-until`, `data-tb="snooze.problem"` with `data-tb-code="past|no-day|incomplete|too-far|refused"`; `settings.row` with `data-tb-setting="general.snoozeTimes"`.
- **Sources:** `ui/src/components/SnoozeDialog.jsx`; `ui/src/snooze-until.js:20-36`; `ui/src/thread-snooze.js:1-4`; `ui/src/thread-actions.js:66-76`; WIRE-COEXIST-04; LEDGER-THREAD-97.

### SIDEBAR-ARCHIVE-01 Archive

- **Milestone:** M1, M4 (the next thread opens, and an archived one is found again).
- **What the person sees:** Archive takes the thread off the list, and the toast reads "Thread archived" with Undo, which brings it back to its section and its place. Archiving the shown thread shows a new draft in its project (LAYOUT-HOME-01). Archiving a thread while it opens ends that open for good; archiving the thread left while another opens leaves that open alone.
- **States:** listed / archiving / archived / put back.
- **Data:** `thread/archive` and `thread/unarchive` (`src/agent-relay.mjs:2689-2690`), the archived record leaving the feed (WIRE-FEED-02); the classic's archive and its Undo (`ui/src/thread-actions.js:78-90`).
- **Rules:**
  - The row goes when the server answers; an archive that is refused leaves it where it was (SIDEBAR-FAIL-01).
  - Undo puts the thread back in its section; a thread that comes back in another section is moved back to its own.
  - With "Archiving a thread" on, Archive asks the same way, "Archive “Fix the parser's offsets”?", with Archive and Cancel, and offers Undo as always (SETTINGS-ASK-01, M3).
  - From M4 archiving the shown thread opens the next one of the list, and a new draft only where there is none (SIDEBAR-AWAY-01). An archived thread stands on All threads for good, and its toast has a second way beside Undo, "See the archived ones" (SIDEBAR-ALL-01). Its helper threads are archived with it.
  - From M4 archiving a thread at work stops its turn, as today (`src/agent-relay.mjs:3834` as of `e903109f`), and the toast says it: "Thread archived. Its turn was stopped." Undo brings the thread back, and Continue goes on with the turn from where it stopped (COMPOSER-CONTINUE-01). What waits in its queue stays with it and waits for the person.
- **Checks:**
  - a. Given a Native thread in Active, when the person archives it, then `thread/archive` is sent once, the row goes, and the toast reads "Thread archived"; Undo brings the row back at its place.
  - b. Given the shown thread archived, then the start screen shows with its project picked.
  - c. Given thread B opening after the person left thread A, when the person archives A, then B still opens; given the person archives B as it opens, then B's open ends and the start screen shows.
  - d. (M4) Given a thread at work with one queued message, when it is archived, then the toast says that its turn was stopped; after Undo the thread offers Continue, its queue has the message, and nothing started by itself.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="archive"`; `data-tb="toast.undo"`; `data-tb="dialog.archive"`.
- **Sources:** `src/agent-relay.mjs:2689-2690`; `ui/src/thread-actions.js:78-90`; LEDGER-THREAD-27.

### SIDEBAR-AWAY-01 Threads that are put away

- **Milestone:** M4.
- **What the person sees:** a settled, a snoozed and an archived thread are put away: out of the active ones, and never out of reach.

  - **The next one opens.** Settle, Snooze, Archive or Delete for the thread on screen, and the next of the list takes its place, with the keyboard in its message box: the row under it as the list stood, else the one over it, else a new draft in its project. So a stack of finished work is gone through quickly. Undo brings the thread back, and back on screen.
  - **It comes back with a message.** A message to a thread that was put away brings it back to its section as it goes, and so does carrying a stopped turn on.
  - **It says so at its end.** Opened from a search or a link, a thread that is put away has one line under its last row (CONV-END-01): "Settled on 3 Dec" with "Un-settle", "Snoozed until Mon 9:00" or "Snoozed until you wake it" with "Wake it", "Archived on 3 Dec" with "Bring it back". In the same place, without a button, stands what a thread that woke before its time says (SIDEBAR-SNOOZE-01).
  - **Quiet threads settle by themselves,** when the person wants that: "Settle quiet threads", Never as it comes, or "After {count} days", with "Not while a pull request is open", ticked. "Keep it among the active" in a thread's menu holds that one there.
- **States:** active / put away: settled, by the person, by its pull requests (CONNECT-REVIEW-01) or as quiet; snoozed; archived / coming back. The line: there while the thread is put away.
- **Data:** today settling leaves the thread on screen and archiving it shows an empty draft (`leaveRemovedThread`, `ui/src/App.jsx:3875-3885`; `ui-next/src/sidebar/actions.ts:115-125`); a message leaves a thread where it is; the server settles threads whose pull requests are done (`pullRequestSettlements`, `src/gui-server.mjs:1073-1085`; `createAutomations`, `src/automations.mjs:21-34`).

  S4-106. The setting `settleQuietThreads`, null or `{"days":7,"sparePulls":true}`, `days` from 1 to 365. The server looks once an hour, whichever window is open, at `activityAtMs` (WIRE-COEXIST-04). The record's `stays` is true for a thread that is kept, and its `section.sinceMs` (SIDEBAR-SECTIONS-01) and `archivedAtMs` say since when it is put away. The server brings a thread back as it takes a message for it, before the turn starts.

- **Rules:**
  - The next one opens only for what the person does to the shown thread, by whatever way. A thread that settles by itself while it is read stays on screen with its line, and one that is put away from the list while another shows changes nothing there.
  - "Next" goes by what the list shows: its view, what it is narrowed to and a search count. Rows under Snoozed and Settled are not offered, unless the thread itself stood there.
  - Words that were typed stay in the draft of the thread that is left (COMPOSER-DRAFT-01).
  - A quiet thread is left alone while its turn runs or a queued message waits, while it waits for the person, while something of it runs in the background, while its goal goes on, while a task of the timetable names it, while it is pinned or kept, and with the tick while one of its pull requests is open. It carries no mark as it settles, and no alert comes. Taken back by the person it is quiet anew only after as many days again.
  - Settling by pull requests looks only at threads that have some, and only while one may settle (LEDGER-THREAD-68, LEDGER-SET-48; CONNECT-REVIEW-01).
  - What goes with putting away: terminals that wait for a command close and keep their lines (TERMINAL-KEEP-01), actions that say so run or end (PROJECT-ACTIONS-01), and archiving ends what runs in the background (AGENTS-BACKGROUND-01). The toast names it, and Undo starts again what can be.
  - An archived thread keeps its message box. Writing there brings it back, where until M4 it can only be read.
  - A thread's helper threads and side questions go and come back with it.
  - The days a worktree is kept after its thread was settled count from `sinceMs` (WORKTREE-CLEAR-01).
- **Checks:**
  - a. Given the third of five threads on screen, when Ctrl+Shift+S is pressed, then it is settled, the fourth shows with the keyboard in its message box, and Undo shows the third again in its place.
  - b. Given the last thread of the list archived on screen, then the one over it shows; given the only one, then a draft in its project.
  - c. Given a settled thread opened from the palette, then its line says since when, and a message sent there has it under Active, at work, before its first word.
  - d. Given "After 7 days" and four threads quiet for eight days, one with an open pull request, one kept and one with a running web server, then one settles; given the fourth taken back, then it is still there an hour later.
  - e. Given the server settling the shown thread since its pull request was merged, then it stays on screen with "Settled today" and its line, and no row is opened.
  - f. Given a snoozed thread whose stopped turn is carried on, then it is back in its section.
  - g. Given an archived thread's line and a server that refuses, then it stays archived and the line says why.
- **Test hooks:** `data-tb="conv.endLine"` with `data-tb-line="away"` and `data-tb-away="settled|snoozed|archived|woke"`; `data-tb="away.back"`; `data-tb="sidebar.menu.item"` with `data-tb-action="stays"` and `aria-checked`; `settings.row` with `data-tb-setting="general.settleQuiet"`; `data-tb="settings.quietDays"`; schema `threadRecord`.
- **Sources:** `ui/src/App.jsx:3875-3885`; `ui-next/src/sidebar/actions.ts:98-140`; `src/automations.mjs:1-46`; `src/gui-server.mjs:1073-1085`; `ui/src/auto-settle.js:1-15`; CONV-END-01; CONNECT-REVIEW-01; WIRE-COEXIST-04; LEDGER-THREAD-68, LEDGER-SET-48.

### SIDEBAR-DELETE-01 Delete

- **Milestone:** M1, M4 (the tick for the thread's worktree, the next thread, what goes with it).
- **What the person sees:** Delete asks first, unless the person turned that off (SETTINGS-ASK-01, M3), when it deletes at once and a toast says "Thread deleted", with no Undo. It asks in the app's own dialog, never the browser's: "Delete “Fix the parser's offsets”? This cannot be undone.", with "Delete thread" and "Cancel", the keyboard on Cancel. Cancel, Escape or the close button keeps the thread. "Delete thread" deletes it: its row goes, and if it was shown, a new draft in its project shows. A delete cannot be undone, so it offers no Undo. From M4 the dialog has a tick more when nothing else uses the thread's worktree, "Remove its worktree too, 1.2 GB", ticked when "Once its last thread is deleted" is; when the worktree holds work that is nowhere else, the tick is off and says what, and files Git ignores that are nowhere else are named under it (WORKTREE-CLEAR-01).
- **States:** asking, from M4 with what goes with it on its way / deleting / deleted / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/delete` (`src/agent-relay.mjs:2441-2450`), the deleted thread in the feed's `removed` (WIRE-FEED-02); the classic asks in its own dialog (`askConfirm`, `ui/src/ask-dialog.js:61`; `ui/src/thread-actions.js:122-124`). From M4 the server says what goes with it: `trebell/threads/do` with `delete` and `"look":true`, which changes nothing (SIDEBAR-BULK-01, S4-103).
- **Rules:**
  - The dialog asks once however Delete was pressed: a double click on Delete opens one dialog, and its second click answers nothing.
  - The keyboard starts on Cancel, so Enter keeps the thread; "Delete thread" is reached with Tab.
  - With the connection to Trebell's server down, Delete says so and asks nothing (SIDEBAR-FAIL-01).
  - From M4, where the dialog has the tick for the worktree, it is the stop between Cancel and "Delete thread", and the request, `trebell/threads/do` with `delete` (SIDEBAR-BULK-01), carries `"worktrees":true` when it is set. With "Deleting a thread" off in Ask before no dialog comes, but for the key Delete (SIDEBAR-KEYS-01), and the worktree goes by the rule alone (WORKTREE-CLEAR-01).
  - From M4 the dialog says in a line each what goes with the thread, where there is any: "1 turn runs and is stopped.", "1 message waits and is not sent.", "What you typed and did not send goes too.", "2 helper threads go with it.", "1 side question goes with it.", "1 task on the timetable works in it and stops.", "2 things it runs in the background end with it.", "Something still runs in 1 of its terminals and ends with it: npm run dev." With "Deleting a thread" off in Ask before no dialog comes, but TERMINAL-CLOSE-01's does, once, while something runs in one of its terminals and that switch is on. The next thread of the list opens in its place (SIDEBAR-AWAY-01). An Undo that was offered for it before is gone with it (SIDEBAR-UNDO-01).
  - From M4 the dialog stands at once and its lines come with the look's answer. Until then "Delete thread" is off, with "Looking at what goes with it" from 200 ms on; after 3 seconds without an answer, or when the look fails, it is on, and the dialog says "Could not see what goes with it."
- **Checks:**
  - a. Given the dialog, when the person presses Escape, then the thread is kept and nothing is sent; the same for Cancel.
  - b. Given the dialog, when the person presses Tab and Enter, then one `thread/delete` is sent, the row goes, and no toast offers Undo.
  - c. Given a double click on Delete, then one dialog shows, with the keyboard on Cancel.
  - d. (M4) Given a thread at work with a queued message, words in its message box and `npm run dev` in a terminal, when Delete is picked, then the dialog names all four, and Cancel leaves them as they are.
  - e. (M4) Given a look that takes 2 s, then the dialog stands at once and "Delete thread" is off until its lines are there; given one that never answers, then it is on after 3 s, under "Could not see what goes with it."
- **Test hooks:** `data-tb="dialog.delete"` with `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"`.
- **Sources:** `src/agent-relay.mjs:2441-2450`; `ui/src/ask-dialog.js:61`; `ui/src/thread-actions.js:122-124`; LEDGER-THREAD-9.

### SIDEBAR-LINKS-01 The pull requests and issues of a thread

- **Milestone:** M4.
- **What the person sees:** a thread knows the pull requests and issues it is about. They stand on its row as a chip (SIDEBAR-ROW-01), in Overview and at the head of the Git tab, each on its line (GIT-NEXT-01), those of one stack together in its order. A pull request names its threads in turn, each the way there (GIT-PULL-01).

  **Most of it happens by itself.** A pull request that is opened while the thread works, by whichever harness and in whatever way, is linked to it, and one made in the Git tab is too. With "Settle a thread when its pull requests are done" on, the thread is then put away once all of them are merged or closed (CONNECT-REVIEW-01).

  **By hand:** "Link a pull request or an issue" in the thread's menu and in the palette opens a small field over the row or the title: a number, `#42`, a part of a title, or an address. It lists those of the thread's repository that match, the newest first, the ones this thread has with a tick, and Enter links the one that is marked. While the thread has none it says so under the field: "Nothing is linked to this thread yet." "Link to this thread" and "Take it off this thread" stand in the menu of an open pull request or issue, and at its line in Overview. Taking one off has Undo, and changes nothing at the host.
- **States:** none / linked, with its state / read before and being read again / could not be read again, with the time it is from. The field: empty, with the newest / matching / nothing matches / an address that is none / linking / linked / refused, with why.
- **Data:** the links as they are kept today, in the thread's record under `attachments` and, for older windows, `linkedPullRequests` (`storePullRequestLink`, `removePullRequestLink`, `src/gui-server.mjs:1004-1020`), what was taken off (`dismissedPullRequestKeys`), the threads of one (`reversePullRequestLinks`, `:1021-1031`), reading them again with the layers of their stack (`syncThreadPullRequestLinks`, `:1032-1071`), each minute (`:4441-4454`, `:4485-4486`), and the pull request of a thread's branch, which counts for the row alone (`src/branch-pull-request-sweep.mjs:32-74`). Trebell Native and Codex link one by a tool (`link_pull_request`, `src/shared-tool-catalog.mjs:84`), and the classic's panel links the one it made (`ui/src/components/SourceControlPanel.jsx:284`).

  S4-108, on today's route:

  ```
  → POST /api/source-control/thread-link {"action":"link","threadId":"th-41","key":"github.com|acme/parser|42"}
  → POST /api/source-control/thread-link {"action":"link","threadId":"th-41","text":"https://github.com/acme/parser/issues/17"}
  ← {"link":{"key":"github.com|acme/parser|issue|17","by":"person"},"undo":{"action":"unlink","threadId":"th-41","key":"github.com|acme/parser|issue|17"}}
  ← 400 {"code":"not-a-link","error":"This is not the address of a pull request or an issue."}
  → GET /api/source-control/thread-link?threadId=th-41&q=offsets
  ← {"found":[{"key":"github.com|acme/parser|42","number":42,"title":"Fix the parser's offsets","state":"open","linked":true}]}
  ```

  `by` is `person`, `agent` (its tool), `git` (made in the Git tab), `itself` or `stack`. In the thread's record each of `pullRequests` has its `key`, `title` and `by` for a window with `threadFacts`. What is known of each comes from the one record GIT-NEXT-01 defines, so a link never holds a state of its own; `trebell/pull/changed` tells of it.

  **By itself** the server links a pull request that began while a turn of the thread ran, on either of two signs: a step of that turn made it, since its command is one of the hosts' programs (`gh pr create`, `glab mr create`, `tea pulls create`, `az repos pr create`), Git's own push that opens one, or a tool of an MCP server whose answer has its address; or the host has a new one from the branch that thread worked on last, by the account of this computer, opened between that turn's begin and its end, or two minutes after. The server looks once as a turn ends that pushed or made one, and with the sweep.
- **Rules:**
  - One that is only named, in a reply, an output or a page, is not linked. Nor is one a person took off: only their own press links it again.
  - The agent that links one links it to its own thread, whichever thread or window is shown (LEDGER-PANEL-171, LEDGER-PANEL-149); a link that is answered after the person went to another thread stays with the first.
  - An address that is no pull request and no issue is refused in the field, plainly, with the words still there to change (LEDGER-PANEL-30). One of a repository that is no project here is linked all the same (GIT-PULL-01).
  - Without a thread on screen the ways to link are off with "Open a thread first." (LEDGER-PANEL-56).
  - A press on a linked one opens it in Git; "Open on GitHub" in its menu opens its page, and an address that is not `http` or `https` opens nothing (LEDGER-PANEL-33).
  - When they cannot be read again the thread keeps them, with what was known and its time (LEDGER-PANEL-58). They are read again with the head's Refresh in Git, by the paces of SETTINGS-BACKGROUND-01, and as the thread opens when their state is over a minute old.
  - The layers of a stack join and leave with it; one of them taken off stays off (LEDGER-PANEL-154).
  - A thread named at a pull request opens as any thread. An archived one opens to read and stays archived until it is brought back; when that is refused, or the thread cannot be read, the reason stands at its name, in the harness's words, and never that there is no such thread (LEDGER-PANEL-63).
  - A fork begins without the links of its source (CONV-FORK-01).
  - Up to 50 links for a thread.
- **Checks:**
  - a. Given a Claude Code, a Codex, a Cursor and an OpenCode thread that each run `gh pr create`, then each thread has its pull request by the turn's end, with no tool called; given a reply that only names #7, then #7 is not linked.
  - b. Given a pull request opened on the host's page from the thread's branch while it works, then it is linked with the next look; given one opened there a week later, then it stands on the row as the branch's and is not linked.
  - c. Given "#4" typed in the field, then #42 and #41 are offered, and Enter links the first; given `https://example.com`, then the field says that this is no pull request, and nothing was sent to a host.
  - d. Given one taken off, then neither the sweep nor its stack brings it back, and Undo does.
  - e. Given a thread switched while a link is answered, then the first thread has it.
  - f. Given a failed look, then the chip and the lines stay, with the time.
  - g. Given two linked ones of one stack, then they stand together in its order, and the third layer joined them by itself.
  - h. Given an archived thread pressed at #42 whose way back is refused, then #42 stays open in the panel, the thread stays archived, and the reason stands at its name.
  - i. Given the tool of Trebell Native, then its request and its answer are byte for byte as before.
  - j. Given a thread with two pull requests and an issue, then its row reads "#42 +1" and "#17", and Overview and the head of the Git tab have a line for each (LEDGER-PANEL-173); given a thread with none, then neither has a line for it, and the field says that nothing is linked yet (LEDGER-PANEL-154).
- **Test hooks:** `data-tb="link.field"` with `data-tb-state="newest|matching|none|refused|linking"`; `data-tb="link.item"` with `data-tb-key` and `data-tb-linked`; `data-tb="link.refused"` with `data-tb-code`; `data-tb="pull.line"` with `data-tb-by`; `data-tb="pull.menuItem"` with `data-tb-action="link|unlink"`; `data-tb="sidebar.menu.item"` with `data-tb-action="link"`; `data-tb="toast.undo"`; schemas `threadLinkResult`, `linksFound`.
- **Sources:** `src/gui-server.mjs:979-1090`, `:3345-3385`, `:4441-4454`; `src/branch-pull-request-sweep.mjs`; `src/pr-link-utils.mjs:6-45`, `:78-98`; `ui/src/components/SourceControlPanel.jsx:284`, `:535`, `:539`; `ui/src/palette-actions.js:16`; `ui/src/turn-support.js:84-89`; `ui/src/thread-actions.js:206-235`; GIT-NEXT-01; GIT-ISSUES-01; CONNECT-REVIEW-01; LEDGER-PANEL-30, LEDGER-PANEL-33, LEDGER-PANEL-56, LEDGER-PANEL-58, LEDGER-PANEL-63, LEDGER-PANEL-149, LEDGER-PANEL-154, LEDGER-PANEL-171, LEDGER-PANEL-173.

### SIDEBAR-FORK-01 Fork thread

- **Milestone:** M1 (Trebell Native's threads), M2 (every harness that can fork), M4 (every harness, also while a turn runs).
- **What the person sees:** Fork thread makes a new thread that holds the thread's conversation so far, and opens it: its row shows at the top of its section, current, and the person goes on from there in the copy while the thread it came from stays as it was.
- **States:** forking / forked (the copy shown) / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/fork` (`src/agent-relay.mjs:2691`), sent by the classic with the composer's model, provider, folder and access level (`ui/src/thread-actions.js:115`); the thread's own settings, read with the thread (WIRE-SHAPE-01: its `model`, `cwd` and its last turn's `permissionProfile`); the new thread's record (WIRE-FEED-02).
- **Rules:**
  - The copy takes the thread's own settings, never the composer's (PRIN-THIN-01): the model, Native's provider, the folder and the access level of the thread it comes from. Another harness copies the thread itself, in the profile it runs in.
  - Cursor, Grok Build and Antigravity say by the session whether they can fork, so Fork thread shows once the thread has been read and its session has said so. From M4 the entry is always there: a thread its harness cannot copy is handed over to a new session (CONV-FORK-01, S4-110).
  - From M4 the window sends `trebell/thread/fork` with `turnId` null, which copies up to the last turn that has ended, also while one runs. The copy stands in the section of the thread it comes from (SIDEBAR-SECTIONS-01).
  - A fork sends one request, however the item was pressed.
- **Checks:**
  - a. Given a Native thread on GPT-5.6 at Supervised while the composer shows Full access, when the person forks it, then `thread/fork` names the thread's model and Supervised, and the copy shows, current, at the top of its section.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="fork"`.
- **Sources:** `src/agent-relay.mjs:2691`; `ui/src/thread-actions.js:110-121`; PRIN-THIN-01; LEDGER-THREAD-97, LEDGER-THREAD-108.

### SIDEBAR-BULK-01 Several threads at once

- **Milestone:** M4.
- **What the person sees:** a press with Ctrl held (Cmd on macOS) picks a row, or lets it go; with Shift held it picks all from the last one picked to this one; Ctrl+A with the keyboard in the list picks all that show. A picked row has a tick in the place of its mark. A bar over the list then says "3 picked", with Pin, Snooze, Settle, Move to, Archive and Delete, and a cross that ends it, as Escape does. A right click on a picked row, or Shift+F10, opens a menu with the same.

  The action goes to every picked thread. One toast says what was done, "3 threads settled", with one Undo for all. A thread that could not be changed is named with why, and stays picked: "Could not archive “Write the docs”.", "Codex did not answer." When the same reason holds for all of them it is said once: "Could not archive 3 threads."

  **A run of finished work** goes in one pull: pressed on a row's Settle button and pulled down, every row passed is marked, and all of them are settled when the button is let go.
- **States:** none picked / one or more picked / the action on its way, the bar's button saying so / done, the pick gone / done in part, the rest still picked with why / refused for all.
- **Data:** the classic's boxes, which it shows once "Thread actions" was pressed, its bar and its loop over the threads (`ui/src/components/ThreadSidebar.jsx:116`, `:293-306`; `eachThreadAction`, `bulkAction`, `ui/src/thread-actions.js:178-203`; `bulkActionFailure`, `ui/src/thread-moves.js:59-66`); each action is two requests of the window's there, and so in M1 (`ui-next/src/sidebar/actions.ts:62-96`).

  S4-103. One request on the agent socket for one act of the person's, with one thread or many. From M4 the window sends it for every action on a thread, and the server does all of it, the thread's record for the classic included. It then stands in the place of `thread/section/move`, `thread/archive`, `thread/unarchive` and `thread/delete` in the checks of the items above:

  ```
  → {"id":90,"method":"trebell/threads/do","params":{"do":"settle","threadIds":["th-41","th-52","th-60"]}}
  ← {"id":90,"result":{"done":["th-41","th-52"],"failed":[{"threadId":"th-60","code":"refused","error":"Codex did not answer."}],"undoId":"un-9","also":{"stopped":1,"runs":["Clear the build"]}}}
  → {"id":91,"method":"trebell/threads/do","params":{"do":"undo","undoId":"un-9"}}
  ← {"id":91,"result":{"done":["th-41","th-52"],"failed":[],"undoId":null}}
  ```

  | `do` | With | Item |
  |---|---|---|
  | `pin`, `unpin`, `settle`, `unsettle` | | SIDEBAR-MOVE-01 |
  | `snooze` | `untilMs`, a time or null for no end | SIDEBAR-SNOOZE-01 |
  | `wake` | | the same |
  | `section`, `place` | `section`, an ID or null; `before`, a thread or null for the end | SIDEBAR-SECTIONS-01 |
  | `archive`, `unarchive` | | SIDEBAR-ARCHIVE-01, SIDEBAR-ALL-01 |
  | `delete` | `worktrees`, true or false | SIDEBAR-DELETE-01, WORKTREE-CLEAR-01 |
  | `unread`, `read` | | SIDEBAR-MENU-01 |
  | `stays`, `private` | `on` | SIDEBAR-AWAY-01, SIDEBAR-PRIVATE-01 |
  | `writeName` | one thread; it answers with `names` and changes nothing | SIDEBAR-NAME-01 |
  | `undo` | `undoId` | SIDEBAR-UNDO-01 |

  Up to 500 threads go in one request. `code` is `no-thread`, `refused` (the harness's own words in `error`), `not-connected`, `running`, for a thread at work that an agent would put away (SIDEBAR-TIDY-01), or `moved`, for an Undo of a thread that was changed since. `also` says what went along, each only where there is any: `turns` that were stopped, `stopped`, how many programs were ended (AGENTS-BACKGROUND-01), `runs` and `ended`, the actions that run and that ended (PROJECT-ACTIONS-01). An `undoId` can be used once, for an hour; the last 50 are kept. A deletion has none.

  Before Delete asks, the same request with `look` says what would go along, and changes nothing:

  ```
  → {"id":92,"method":"trebell/threads/do","params":{"do":"delete","threadIds":["th-41","th-52","th-60"],"look":true}}
  ← {"id":92,"result":{"count":3,"goes":{"turns":1,"queued":2,"helpers":2,"sides":1,"tasks":1,"background":2,"terminals":["npm run dev"],"worktrees":{"go":1,"stay":1}}}}
  ```

  `terminals` names what is busy in them, and `worktrees` says how many of the threads' own would go with the tick and how many would stay. Words that were not sent are the window's own to count.
- **Rules:**
  - Every thread is tried, whichever harness it runs in and whichever one is the default (LEDGER-THREAD-48, restated: the classic takes those of the running harness alone, and LEDGER-THREAD-100: a pick begins with a press on the row that is meant, not with the first thread of the list).
  - With the connection down nothing is sent, the bar says so, the pick stays and no Undo is offered (LEDGER-THREAD-51). An action pressed before its code is in waits for it and goes to the threads that were picked at the press (LEDGER-THREAD-52).
  - Delete asks once for all: "Delete 3 threads? This cannot be undone.", with the tick for their worktrees and how many of those go and stay (WORKTREE-CLEAR-01), and SIDEBAR-DELETE-01's lines, each with its number over all of them. Unpin and Archive ask once, where Settings says so.
  - Snooze opens its times or its dialog for all of them, "Snooze 3 threads"; one that could not be snoozed keeps the dialog open on itself, with why (LEDGER-THREAD-48, LEDGER-THREAD-49).
  - Undo puts each back where it was, one that goes before another put back first (`undoOrder`, `ui/src/thread-moves.js:45-55`; LEDGER-THREAD-86).
  - A press without Ctrl or Shift ends the pick and opens the row. A row that leaves the list, or that a search hides, leaves the pick.
  - After the action the keyboard is on the row that stands where the first picked one stood. The shown thread among them gives way to the next (SIDEBAR-AWAY-01).
  - By keyboard: Shift+ArrowDown and Shift+ArrowUp pick on, Ctrl+Space picks or lets go of the row, Escape ends it. A pick is read out, "3 picked", once it has rested for a second.
- **Checks:**
  - a. Given ten rows, when the third is pressed with Ctrl and the seventh with Shift, then five are picked; Ctrl and a press on the fifth leaves four, and no thread opened.
  - b. Given three picked, one of which its harness refuses to archive, then two go, the toast reads "2 threads archived" with one Undo that brings back both, the third is named with the reason and is still picked (LEDGER-THREAD-88).
  - c. Given all three refused for one reason, then the line says the count and the reason once, the rows are in view, and no Undo is there.
  - d. Given one of three that could be pinned, then the toast reads "Thread pinned" (LEDGER-THREAD-51).
  - e. Given threads of Trebell Native, Codex and Claude Code picked, then Settle settles all three.
  - f. Given Settle pressed on the second row and pulled down over four more, then five are settled by one request, with one Undo; given Escape during the pull, then none is.
  - g. Given Delete for three threads, two of them in worktrees of their own, one of which holds unsaved work, then one dialog says that one worktree goes and one stays.
  - h. Given the answer lost with the connection, when it is back, then the list says what was done, from the records.
- **Test hooks:** `data-tb="sidebar.row"` with `aria-selected` and `data-tb-picked`; `data-tb="sidebar.picked"` with `data-tb-count`; `data-tb="sidebar.pickedItem"` with `data-tb-action="pin|snooze|settle|section|archive|delete|none"` and `data-tb-state="idle|running"`; `data-tb="sidebar.settleRun"` with `data-tb-count`; `data-tb="sidebar.failure"` with `data-tb-count`; `data-tb="dialog.delete"` with `data-tb-count`; `data-tb="toast.undo"`; schemas `threadsDoParams`, `threadsDoResult`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:116`, `:293-306`; `ui/src/thread-actions.js:97-101`, `:178-203`; `ui/src/thread-moves.js:45-66`; COMPONENT-PRESS-01; LEDGER-THREAD-48, LEDGER-THREAD-49, LEDGER-THREAD-51, LEDGER-THREAD-52, LEDGER-THREAD-88, LEDGER-THREAD-100, LEDGER-THREAD-109.

### SIDEBAR-UNDO-01 The undo toast

- **Milestone:** M1, M4 (kept by the server, for several threads and for everything else that can be undone).
- **What the person sees:** after Pin, Unpin, Settle, Un-settle, Snooze, Wake thread or Archive, a toast at the foot of the window reads what was done ("Thread pinned", "Thread archived") with Undo and a countdown from 5 seconds. Undo, or Ctrl+Z with the keyboard outside a text field, puts the thread back as it was: its section, its place, its wake time and whether it was archived. The toast goes after 5 seconds or once Undo has run. A new action's toast takes the place of the one showing and counts from 5 seconds again. An Undo that fails says so in the toast's place, naming the thread, with the reason.
- **States:** none / showing (counting down) / undoing / undo failed.
- **Data:** the classic's toast and its 5 s timer (`offerThreadUndo`, `ui/src/App.jsx:3748-3751`; `UndoCountdown`, `:742`; the toast, `:5622`) and its undo, which puts each thread back in its section and its place and restores its wake time (`undoThreadActions` and `restoreThreadPlacement`, `ui/src/thread-actions.js:13-40`, `:97-101`); `undoThreadAction`, Mod+Z, outside text fields (`ui/src/keybindings.js:40`).
- **Rules:**
  - Undo runs once, however it is pressed; the countdown's seconds are not read out to a screen reader each second.
  - Undo of an Archive sends `thread/unarchive`; undo of a move sends `thread/section/move` back, and the wake time is written back as it was.
  - The toast never covers the composer's Send button.
  - An Undo ends with the thread it was for: once that one is deleted the toast goes, and Ctrl+Z does nothing for it.
  - From M4 Undo is one request, `trebell/threads/do` with the `undoId` of the action, whatever it changed and for however many threads (S4-103). An action of another chapter that offers Undo shows the same toast, one at a time, and sends the request its answer named. While the pointer or the keyboard is on the toast its time stands still.
  - From M4 a thread that was changed again meanwhile is left as it is, and named: "“Fix the parser” was changed since, so it stays as it is."
- **Checks:**
  - a. Given a thread pinned, then the toast reads "Thread pinned" with Undo and counts from 5; after 5 s it is gone.
  - b. Given the toast showing, when the person presses Ctrl+Z with the keyboard in the sidebar, then the thread is back in its section and the toast goes.
  - c. Given a toast at 2 s left, when the person archives another thread, then the toast reads "Thread archived" and counts from 5.
  - d. Given an Undo the server refuses, then the toast says it could not put the thread back, naming it, with the reason, and the thread stays where it is.
  - e. Given a thread pinned and then deleted within 5 s, then no Undo is offered.
  - f. (M4) Given three threads settled together, when Ctrl+Z is pressed, then one request leaves and all three are back at their places.
- **Test hooks:** `data-tb="toast.undo"` with `data-tb="toast.undoButton"` and `data-tb-remaining` (whole seconds).
- **Sources:** `ui/src/App.jsx:742`, `:3748-3751`, `:5622`; `ui/src/thread-actions.js:13-40`, `:93-101`; `ui/src/keybindings.js:40`; LEDGER-THREAD-12, LEDGER-THREAD-13.

### SIDEBAR-FAIL-01 An action that fails

- **Milestone:** M1.
- **What the person sees:** an action on a thread that the server refuses (a Pin, Snooze, Settle, Archive, Delete, Fork, an Undo, or a Copy ID the clipboard refuses) says so in one line under the search field, naming the action and the thread, with the server's reason: "Could not pin “Fix the parser's offsets”." and the reason under it. The thread keeps its section and its place, and nothing is written in the shown thread. The line stays until the person's next action in the sidebar. While the connection to Trebell's server is down, an action is not sent at all: the line says the connection is down and nothing was changed, and Delete says so before it asks.
- **States:** none / a failure shown.
- **Data:** the request's error (`{code, message}`, WIRE-SOCKET-01); the socket's state (WIRE-SOCKET-01); the classic's line for a failed action (`ui/src/components/ThreadSidebar.jsx:214-220`, `:299`) and its refusals named by action (`ui/src/thread-actions.js:102-108`).
- **Rules:**
  - The line names the action and the thread in one string per action; the server's reason follows as it comes (PRIN-VOICE-01).
  - A failed action leaves the row as the record has it: nothing moves until a record says so.
  - From M4 it also stands for Rename, Mark as unread, a move between places and sections and what several threads were refused (SIDEBAR-BULK-01, whose words for many it takes). An action started at the title or by a key while the sidebar is hidden says so in the same words under the header, in the notices lane's place for the open thread, until the next action.
- **Checks:**
  - a. Given `thread/section/move` scripted to fail with "Thread not found", when the person pins a thread, then the line reads "Could not pin" with its title, then "Thread not found", and the row stays in its section.
  - b. Given the socket down, when the person picks Archive, then nothing is sent and the line says the connection is down; when the person picks Delete, the same line shows and no dialog opens.
  - c. Given a failure shown, when the person pins another thread and that works, then the line goes.
- **Test hooks:** `data-tb="sidebar.failure"` with `data-tb-action`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:214-220`, `:299`; `ui/src/thread-actions.js:102-108`; LEDGER-THREAD-11, LEDGER-THREAD-12, LEDGER-THREAD-34, LEDGER-THREAD-35.

### SIDEBAR-PRIVATE-01 Private threads while the screen is shared

- **Milestone:** M4.
- **What the person sees:** "Private" in a thread's menu marks it. While "Cover private details" is on (SETTINGS-PRIVATE-01), private threads are not there: not in the list and its counts, not in the search, the palette, All threads, Projects' numbers, the timetable or the @ menu, and no alert, no sound and no notice names one. With the switch off they stand as any other, with a small mark that says "Private" in its tooltip.

  Turned on while a private thread is on screen, its conversation gives way at once to "This thread is private.", with "Show it here", which shows it until another one is opened, and the header says "Private thread".
- **States:** not private / private and shown / private and hidden / shown for now by the person's press.
- **Data:** the thread's record has `private` (WIRE-FEED-03), kept with the thread (S4-104), set with `trebell/threads/do` (`"do":"private","on":true`). The switch is `nextUi.coverPrivate`. The window leaves them out by itself: every record still comes to it, as the switch turns without a word to the server. Only a question about threads that are not in the list says `private=0`, so that its answer and its count hold none (SIDEBAR-ALL-01, PALETTE-LIST-01, PALETTE-SAID-01).
- **Rules:**
  - Nothing says how many are hidden where others look: a count that the server gives, as a project's threads on Projects, stands without them, which the window takes off by the records it holds. The View menu, which the person opens themselves, has the line "2 private threads are hidden", and, when one waits for them, "1 of them waits for you".
  - A private thread works on as any other. What it asks waits, and once the switch is off its mark and its alert are there.
  - With the switch on, the window's title does not count the private ones that wait (PRIN-ATTENTION-01).
  - A fork, a helper thread and a side question of a private thread are private; a comparison's threads as the first.
  - Agents of other threads neither find nor read a private thread, with the switch on or off, unless the person named it (AGENTS-TOOLS-01).
  - It covers and does not lock: whoever has the computer has the thread. The entry's tooltip says "Hidden while private details are covered."
  - The classic shows them.
- **Checks:**
  - a. Given two private threads and the switch turned on, then in the next frame the list, its count, a search for their names, the palette and All threads have neither; turned off, both are back at their places.
  - b. Given a private thread that asks for an approval while the switch is on, then no alert and no sound comes, the title counts it not, and the View menu says that one waits; given the switch off, then its row has the mark.
  - c. Given a private thread on screen as the switch is turned on with its key, then no word of it is drawn in the next frame, and "Show it here" brings it back.
  - d. Given an agent's `find_threads` with its title, then it is not in the answer.
  - e. Given a fork of it, then the fork is private too.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="private"` and `aria-checked`; `data-tb="sidebar.row.private"`; `data-tb="sidebar.hiddenCount"` with `data-tb-count` and `data-tb-waits`; `data-tb="empty"` with `data-tb-kind="private"`; `data-tb="lane.showPrivate"`; schema `threadRecord`.
- **Sources:** none in the classic; SETTINGS-PRIVATE-01; PRIN-ATTENTION-01; SIDEBAR-LIST-01; DESKTOP-NOTIFY-01.

### SIDEBAR-TIDY-01 Asking an agent to tidy the list

- **Milestone:** M4.
- **What the person sees:** "Settle everything that is merged and put the login work together." The agent looks through the list and proposes one change of all of it, in one card that says in words what would happen: "Settle 6 threads", "Make the section Login work with 4 threads", "Rename “fix it” to “Offsets for tabs”", each opening to its threads. After a yes it is done as one act. The step reads "Tidied 11 threads", names what it did, and has "Put it back", for as long as nothing of it was changed since.
- **States:** the approval, and what an agent's call has (AGENTS-TOOLS-01). The step: done / done in part, with what was not and why / put back.
- **Data:** S4-109, two tools of the server `trebell` (AGENTS-TOOLS-01), for every harness but Trebell Native, whose tools stay as they are:

  | Tool | Takes | Asks |
  |---|---|---|
  | `list_threads` | `project`: `this` or `all`; `section`; `from`; `limit`, 200 at most | as `find_threads` |
  | `tidy_threads` | `changes`, 50 at most, each with `threads` and `do`: `rename` with `name`, `pin`, `unpin`, `settle`, `unsettle`, `snooze` with `until` or none, `wake`, `section` with a name or none | at every level but Full access; Read only refuses it |

  ```
  list_threads {"project":"all"}
  → {"threads":[{"id":"th-41","title":"fix it","project":"parser","section":"Active","harness":"codex","state":"idle","last":"2026-12-18T09:02:00Z","pull_requests":[{"number":42,"state":"merged"}]}],"next":null}
  tidy_threads {"changes":[{"do":"settle","threads":["th-41","th-52"]},{"do":"section","section":"Login work","threads":["th-60","th-61"]}]}
  → {"done":4,"failed":[]}
  ```

  The card has its lines from `trebellChanges` (REQUEST-APPROVAL-01). It is carried out as one `trebell/threads/do` after the other under one `undoId` (SIDEBAR-BULK-01), which the step keeps.
- **Rules:**
  - An agent archives and deletes no thread, and marks none private: the answer says that this is the person's. It never sees private ones.
  - A thread that works or waits for the person is not settled or snoozed by it: that one is in `failed`, "It is at work."
  - A name the person gave is changed only when the card named it, and the card shows the old one.
  - The thread that asks can be among them. What goes with settling goes here too, and the card says so when something ends: "Dev server of “Fix the parser” ends."
  - At Full access it runs without a card, and the step is the place where it is read and put back.
- **Checks:**
  - a. Given Claude Code and the sentence above with six merged threads, then one card stands with both changes and their threads, and after "Allow once" six are settled, the section is there, and "Put it back" undoes all of it.
  - b. Given a refusal, then nothing changed.
  - c. Given one of the six at work, then five are settled and the step says which was not and why.
  - d. Given `do` with `delete`, then the call is refused in words, and nothing of it was done.
  - e. Given a thread of the list renamed by the person after it, then "Put it back" leaves that one and says so.
  - f. Given Trebell Native, then it has neither tool.
- **Test hooks:** `data-tb="request.approval"`; `data-tb="request.changes"` with `data-tb-count`; `data-tb="step.tidied"` with `data-tb-count`; `data-tb="step.putBack"`; schema `trebellTool`.
- **Sources:** `src/shared-tool-catalog.mjs:37-102`; AGENTS-TOOLS-01; REQUEST-APPROVAL-01; SIDEBAR-BULK-01.

## Searching and empty states

### SIDEBAR-SEARCH-01 Searching the list

- **Milestone:** M1 (titles and project names), M4 (pull requests and branches, the last searches; the words of the conversations in the palette, PALETTE-SAID-01).
- **What the person sees:** typing in "Search threads" narrows the list, as each key is typed, to the threads whose title or project name holds every word typed, case aside, in the list's order and sections; sections with no match do not show, and folded sections open while the search lasts. With no match, the list reads "No matching threads". A clear button in the field, or Escape in the field, clears the search and keeps the keyboard there. Ctrl+Shift+F puts the keyboard in the field with its text selected.

  From M4 the words also find a thread by its branch, by the number, `#42`, or the title of a pull request or an issue linked to it, by its section and by the words of its helpers and side questions, whose thread then stands with "Helper: Tests for tabs" in its tooltip. Under the hits stand two ways on: "Look in what was said" (PALETTE-SAID-01) and "Look in all threads", archived ones too (SIDEBAR-ALL-01), each with the words. With the keyboard in the empty field the last eight searches stand under it: a press or Enter takes one, its cross forgets it, and "Forget them all" ends the list, both with Undo.
- **States:** no search / searching (matches) / no match / from M4 the last searches shown.
- **Data:** the records the list holds (SIDEBAR-LIST-01): the title, and the project's name (SIDEBAR-ROW-01); the classic matches a thread's title and its project's name, never the folders around the project (`ui/src/thread-message-search.js`; LEDGER-THREAD-83), and keeps the list's order (LEDGER-THREAD-87); `projectSearch`, Mod+Shift+F, which focuses the sidebar's search (`ui/src/keybindings.js:32`; `ui/src/components/ThreadSidebar.jsx:245-249`); the classic's field (`:285-296`).
- **Rules:**
  - The search asks the server for nothing: the list holds every thread, so it filters those, and the first search after the window opens works as later ones do.
  - The words match the title and the project's name only, not a folder above the project.
  - A search is the window's own: it is not kept after a reload.
  - A thread whose record changes during a search stays or goes by the same words.
  - From M4 a search is kept as one of the last once a thread was opened from it, or after it stood for two seconds; the same words stand once, the newest first. They are this browser's, in `trebell-next:searches`, `[{"words":"parser","atMs":1766550000000}]`, 20 at most, and never a server's. While "Cover private details" is on the list does not come up.
- **Checks:**
  - a. Given threads "Fix the parser's offsets" in project "parser" and "Release notes" in project "docs" at `H:/work/parser-docs`, when the person types "parser", then only the first shows.
  - b. Given a search with no match, then the list reads "No matching threads".
  - c. Given a search typed, when the person presses Escape in the field, then the whole list is back and the keyboard is in the field.
  - d. Given the keyboard in the conversation, when the person presses Ctrl+Shift+F, then the field has the keyboard with its text selected.
  - e. (M4) Given a thread linked to #42 "Fix the parser's offsets", when "#42" or "offsets" is typed, then it shows, whatever its own title.
  - f. (M4) Given "parser" searched and a thread opened from it, when the field is emptied and has the keyboard, then "parser" stands under it, and Enter on it shows the same hits; its cross takes it away, also after a reload.
  - g. (M4) Given no match in the list and one among the archived threads, then "Look in all threads" leads to it with the words typed.
- **Test hooks:** `data-tb="sidebar.search"`, `data-tb="sidebar.searchClear"`, `data-tb="sidebar.noMatch"`; from M4 `data-tb="sidebar.lastSearch"` with `data-tb="sidebar.lastSearchDrop"`, `data-tb="sidebar.forgetSearches"`, `data-tb="sidebar.searchSaid"`, `data-tb="sidebar.searchAll"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:245-249`, `:285-296`; `ui/src/thread-message-search.js`; `ui/src/keybindings.js:32`; LEDGER-THREAD-8, LEDGER-THREAD-83, LEDGER-THREAD-87, LEDGER-PERF-12.

### SIDEBAR-ALL-01 The page All threads

- **Milestone:** M4.
- **What the person sees:** a page of the main column (`threads`, `allThreads`; LAYOUT-PAGES-01) with every thread there is: those of the list, the archived ones, helper threads and side questions, of every harness, whether that is there now or not. It is the list of PANEL-LIST-01. A row has the mark, the title, the project, the harness, where it stands ("Active", "Login work", "Snoozed until Mon 9:00", "Settled", "Archived"), its pull requests and its last activity; a helper thread and a side question say whose they are, "Helper of “Fix the parser”".

  | Filter | Its values |
  |---|---|
  | Where | In the list; Settled; Snoozed; Archived |
  | Project | the projects, "General chats", and folders that are no project any more |
  | Harness | those that have threads |
  | Section | the person's own |
  | Kind | Threads; Helpers; Side questions; Runs of tasks |
  | Has | a pull request; an issue; a worktree; a turn that was cut off (RECOVERY-RESTART-01) |

  It is ordered by last activity, or by when it began, by name, or by when it was archived. The field finds by title, project, branch, pull request and issue, by number or by words; under the hits stands "Look in what was said", which takes the words into the palette's Messages (PALETTE-SAID-01).

  A press opens the thread. An archived one opens to read, with the line that brings it back at its end (SIDEBAR-AWAY-01). Each row has the thread's menu, an archived one with "Bring it back" in place of what puts away, and several can be picked: Bring back, Archive, Move to, Delete (SIDEBAR-BULK-01). With Archived on alone, "Delete all 34" stands beside the count, and asks whatever Ask before says.
- **States:** reading / listed, more at its end / nothing matches / no thread yet: "No threads yet. Send a message to start one." / could not be read, or not again, with why and Retry. A row: as in the list / archived / coming back / its harness is not there, which changes nothing. "Delete all": asking / on its way, the count going down / done, or done in part with why.
- **Data:** the classic's History, the newest threads of the running harness and older ones of Trebell Code's own catalog, page by page, without a search, a filter or the archived ones (`ui/src/components/ThreadHistoryPage.jsx:15-22`; `ui/src/thread-history-paging.js`); the feed, which can answer the archived ones apart (`trebell/threads/list` with `archived`, `src/thread-feed.mjs:246-275`).

  S4-107. One question over all records, answered from what the server keeps, with no harness started for it:

  ```
  → GET /api/threads?q=pars&where=archived,settled&project=local%7CH%3A%2Fwork%2Fparser&harness=&section=&kind=thread&has=pull&sort=activity&cursor=&limit=100
  ← {"threads":[{"id":"th-12","title":"Fix the parser","harness":"codex","project":{"path":"H:/work/parser","environmentId":null},"section":{"kind":"active","name":null},"archived":true,"archivedAtMs":1764700000000,
      "createdAtMs":1764600000000,"activityAtMs":1764690000000,"from":null,"pullRequests":[{"key":"github.com|acme/parser|42","number":42,"state":"merged"}]}],"cursor":"t-100","all":134,"seq":4420}
  ```

  A record has the feed's fields (WIRE-FEED-03) and `createdAtMs` and `archivedAtMs`. `project` is `local|<path>` or `<environment>|<path>`, `none` for General chats. `where` takes any of `list`, `settled`, `snoozed` and `archived`, `kind` any of `thread`, `helper`, `side` and `task`, `has` any of `pull`, `issue`, `worktree` and `cutOff`, a last turn that Trebell Code's end cut off and nobody has gone on with, several of one joined by commas; `section` is the ID of one of the person's own; `sort` is `activity`, `began`, `name` or `archived`. What is left out narrows nothing. With `private=0`, which the window sends while private threads are hidden, they are in neither the rows nor the count (SIDEBAR-PRIVATE-01). "Delete all" goes by this question, since not every row is loaded: `trebell/threads/do` with `delete` (S4-103) takes `all`, the question without its `sort`, `cursor` and `limit`, in the place of `threadIds`, and `count`, the number the person saw. When another number fits by then nothing is deleted, the answer is the error `changed` with the new `count`, and the dialog asks anew. `from` has `title` here, the name of the thread it belongs to, also when that one is archived. The window asks for the next page as the end comes near, and takes changes of the threads it shows from `trebell/threads/changed`; an archived one in it stays till the page is read again.
- **Rules:**
  - The page shows at once and reads behind its heading (LAYOUT-PAGES-01): "Reading the threads" from 200 ms on; code that cannot be had says so there with Reload, and the way back stays (LEDGER-PERF-5).
  - The words go to the server 150 ms after the last key, since the page holds a part; a later answer to older words is dropped.
  - Reading again never moves the row that has the keyboard, and pages that were shown stay (LEDGER-THREAD-17). Coming back to the page finds it as it was left.
  - A thread opened from here is the same as one opened from the list; its row there comes into view when it has one (SIDEBAR-LIST-01). One that is being opened when it is pressed again is opened once (LEDGER-THREAD-26).
  - Bringing back returns a thread to its section and its place, and says "Thread brought back" with Undo. One that a harness refuses stays archived, with why at its row.
  - A deleted thread is nowhere. Deleting an archived one asks as any other, and says so for its worktree.
  - "Delete all" has its lines and its tick as for several threads (SIDEBAR-BULK-01). While they go its button reads "Deleting", the rows leave the page and its count goes down. One that could not be deleted stays, with why at its row.
  - Private threads are left out while they are hidden (SIDEBAR-PRIVATE-01).
  - It takes 100 at a time and draws the rows near the view. Measured: the first page within 200 ms of the press with 5,000 threads, a search within 300 ms of the last key.
  - At 480 px a row has two lines, title and age, then project, harness and where it stands.
- **Checks:**
  - a. Given 5,000 threads of four harnesses, none of which runs, then the first hundred stand within 200 ms, the next come while scrolling, and End shows the last.
  - b. Given a thread archived last month, when a part of its name is typed, then it is found, opens to read, and "Bring it back" has it in its section and at its place in the list.
  - c. Given "#42" typed, then the threads linked to it stand first, archived ones too.
  - d. Given Kind on Helpers, then each names the thread it works for, and opens on its own.
  - e. Given the server away, then the rows stay with the time they are from, and Retry reads them.
  - f. Given a thread being opened from the list when the page is asked for, then the page shows at once and the thread opens behind it; Back shows it.
  - g. Given three archived threads picked and Delete, then one question names the count, and nothing goes before the answer.
  - h. Given 1,200 archived threads of which 100 are loaded, when "Delete all 1,200" is confirmed, then all of them go; given one brought back in another window while the question stood, then nothing goes and the question reads 1,199.
- **Test hooks:** `data-tb="page"` with `data-tb-page="threads"`; `data-tb="threads.row"` with `data-tb-thread-id`, `data-tb-where="list|settled|snoozed|archived"`, `data-tb-kind="thread|helper|side|task"` and `data-tb-picked`; `data-tb="threads.back"`; `data-tb="threads.said"`; `data-tb="threads.deleteAll"` with `data-tb-count` and `data-tb-state="idle|running"`; `data-tb="panel.list"` with `data-tb-list="threads"`; `data-tb="panel.listChip"`; schema `allThreadsResult`.
- **Sources:** `ui/src/components/ThreadHistoryPage.jsx:15-22`; `ui/src/thread-history-paging.js`; `src/thread-feed.mjs:246-275`; `src/sqlite-state-collections.mjs:148-157`; PANEL-LIST-01; SIDEBAR-MENU-01; LEDGER-THREAD-15, LEDGER-THREAD-26, LEDGER-PERF-5.

### SIDEBAR-EMPTY-01 Loading, empty and failed lists

- **Milestone:** M1.
- **What the person sees:** until the feed's first page answers, the list shows its still placeholder, named "Loading threads" (LAYOUT-LOADING-01). A feed with no thread reads "No threads yet. Send a message to start one." A first read that fails reads "Could not load threads." with the reason and Retry, which reads "Retrying" while it runs; a later read that fails over a list already shown reads "Could not refresh threads." with the reason and Retry, and the list stays as it was. The list never says there are no threads when it does not know.
- **States:** loading / empty / listed / first read failed / refresh failed / retrying.
- **Data:** the feed's answers and errors (WIRE-FEED-01); the classic's empty, waiting and failed states (`ui/src/components/ThreadSidebar.jsx:265-271`, `:314`).
- **Rules:**
  - The feed comes from Trebell's own store and needs no harness: a harness that is starting, away or not set up never empties the list or keeps it loading (unlike the classic, whose list waits for its harness).
  - An empty state never stands for a read that failed (LAYOUT-EMPTY-01).
  - Retry reads the feed again from its first page, once for each press.
- **Checks:**
  - a. Given a feed whose first page takes 2 s, then the placeholder shows until it answers.
  - b. Given an empty feed, then the list reads "No threads yet. Send a message to start one."
  - c. Given a first read that fails with "database is locked", then the list reads "Could not load threads." and "database is locked" with Retry; a double click on Retry reads the feed once.
  - d. Given 30 threads listed, when a read after a reconnect fails, then the 30 threads stay and the line reads "Could not refresh threads." with Retry.
  - e. Given Native's harness not ready, then the list still shows every thread of the feed.
- **Test hooks:** `data-tb="sidebar.placeholder"` (LAYOUT-LOADING-01); `data-tb="sidebar.empty"`; `data-tb="sidebar.listFailed"` with `data-tb-kind="load|refresh"` and `data-tb="sidebar.retry"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:265-271`, `:314`; WIRE-FEED-01; LAYOUT-LOADING-01; LEDGER-THREAD-2, LEDGER-THREAD-16, LEDGER-THREAD-19, LEDGER-THREAD-32, LEDGER-THREAD-101, LEDGER-THREAD-110, LEDGER-THREAD-115.

## Later

- **M5:** the look of the list at every size, zoom and theme; where the keyboard goes after every action.

## The ledger's sidebar and project rows of M1

Every row of `ledger.md` in the sidebar and threads area (THREAD) and in the projects area (PROJ) with milestone M1, and the item or chapter that carries it. A row whose behaviour the new UI changes is marked restated, with the rule that carries it now. A row that waits for a surface of a later milestone says so: those rows go to that milestone in the ledger's upkeep. Rows marked (server) in the ledger are the server's; the sidebar shows what the server reports of them and nothing more.

| Ledger row | Carried by |
|---|---|
| LEDGER-THREAD-1 | SIDEBAR-ROW-01, SIDEBAR-NEW-01 (the record's title is the first message until the thread has a name) |
| LEDGER-THREAD-2 | SIDEBAR-EMPTY-01, restated: the feed needs no harness, so the list loads from Trebell's store whatever the harness is doing, and says it is loading only until the feed answers |
| LEDGER-THREAD-3 | SIDEBAR-NEW-01 (listed once); its approvals are REQUEST-APPROVAL-01's |
| LEDGER-THREAD-4 | SIDEBAR-LIST-01, SIDEBAR-OPEN-01 (opening is not activity) |
| LEDGER-THREAD-5 | SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-6 | SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-7 | SIDEBAR-SECTIONS-01 (M4); the order a search and an Undo keep is SIDEBAR-SEARCH-01's and SIDEBAR-UNDO-01's |
| LEDGER-THREAD-8 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-9 | SIDEBAR-DELETE-01 |
| LEDGER-THREAD-10 | SIDEBAR-MENU-01, COMPONENT-PRESS-01 |
| LEDGER-THREAD-11 | SIDEBAR-FAIL-01, restated: with the connection to Trebell's server down, an action says so and sends nothing, and Delete says so before it asks |
| LEDGER-THREAD-12 | SIDEBAR-FAIL-01, SIDEBAR-UNDO-01 |
| LEDGER-THREAD-13 | SIDEBAR-UNDO-01 |
| LEDGER-THREAD-14 | SIDEBAR-LIST-01, SIDEBAR-KEYS-01 |
| LEDGER-THREAD-15 | SIDEBAR-LIST-01, restated: the list holds every stored thread from the feed, which reads Trebell's catalog whatever harness runs; the All threads page is SIDEBAR-ALL-01's (M4) |
| LEDGER-THREAD-16 | SIDEBAR-EMPTY-01, restated: a feed read that fails says so with Retry |
| LEDGER-THREAD-17 | SIDEBAR-LIST-01, restated: the window reads every page of the feed, so there is no Load older threads; threads of another environment stand in the same list (PROJECT-ENV-01, M4) |
| LEDGER-THREAD-18 | SIDEBAR-LIST-01, restated as LEDGER-THREAD-17 |
| LEDGER-THREAD-19 | SIDEBAR-EMPTY-01 (Retry reads once a press), COMPONENT-PRESS-01 |
| LEDGER-THREAD-20 | SIDEBAR-OPEN-01 (the open reads the whole stored thread) |
| LEDGER-THREAD-21 | SIDEBAR-OPEN-01, LAYOUT-LOADING-01 |
| LEDGER-THREAD-22 | SIDEBAR-OPEN-01, LAYOUT-LOADING-01, restated: a thread that fails to open says so in the lane with Retry, its row keeps its place, and the composer is that thread's own |
| LEDGER-THREAD-23 | SIDEBAR-OPEN-01 |
| LEDGER-THREAD-24 | SIDEBAR-NEW-01, LAYOUT-FOCUS-01 |
| LEDGER-THREAD-25 | KEYS-TABLE-01, restated: the thread commands act on the thread the header names, also while it opens, so Stop, Settle and Pin act on the thread being opened where the classic ignored them until the open ended; previous and next step from it, as before |
| LEDGER-THREAD-26 | SIDEBAR-OPEN-01 (the last thing asked for wins), LAYOUT-PAGES-01 (M4, a page asked for while a thread opens) |
| LEDGER-THREAD-27 | SIDEBAR-ARCHIVE-01 |
| LEDGER-THREAD-28 | SIDEBAR-OPEN-01, restated: the thread left keeps its draft, its place and its requests, and nothing of it acts on the thread opened; its find bar is FIND-BAR-01's, its goal and its review GOAL-EDIT-01's and GOAL-REVIEW-01's (M4) |
| LEDGER-THREAD-29 | CONV-SYNC-03 (a turn that starts or ends while the thread opens shows once, as it is) |
| LEDGER-THREAD-30 | LAYOUT-HEADER-01 (the project's name from the feed's record); a project removed on Projects: PROJECT-PAGE-01 (M4) |
| LEDGER-THREAD-31 | 15-wire (WIRE-SUBMIT-01: the server keeps the thread's record), restated: the new UI saves nothing of a thread's workspace, so there is nothing of its own to fail |
| LEDGER-THREAD-32 | SIDEBAR-EMPTY-01 (a failed refresh says so and keeps the list); the thread's own reads are LAYOUT-LOADING-01's |
| LEDGER-THREAD-33 | SIDEBAR-LIST-01, restated: the list draws a bounded set of rows however many threads it holds |
| LEDGER-THREAD-34 | SIDEBAR-FAIL-01 |
| LEDGER-THREAD-35 | LAYOUT-HEADER-01 (rename in place), SIDEBAR-FAIL-01 (a refused rename says why), restated: renaming is the header's, in place |
| LEDGER-THREAD-36 | LAYOUT-HEADER-01, restated: the title renames in place in the header, Enter saving and Escape leaving it as it was; Enter held starts one rename |
| LEDGER-THREAD-37 | KEYS-LAYER-01 (app commands wait while the rename field has the keyboard) |
| LEDGER-THREAD-70 | COMPOSER-MODEL-01 (an open thread's model is its own) |
| LEDGER-THREAD-74 | LAYOUT-SIZE-01 |
| LEDGER-THREAD-76 | SIDEBAR-LIST-01 (the feed holds every harness's threads); WIRE-FEED-01 |
| LEDGER-THREAD-77 | 15-wire (WIRE-FEED-01, WIRE-FEED-03: the server builds the records and leaves archived and deleted threads out) |
| LEDGER-THREAD-79 | SIDEBAR-ROW-01, LAYOUT-HEADER-01 |
| LEDGER-THREAD-80 | SIDEBAR-LIST-01, restated: in M1 a section reads by activity; a place a person gives is kept by SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-81 | SIDEBAR-LIST-01 (each thread once, a repeated cursor stops the read) |
| LEDGER-THREAD-82 | SIDEBAR-NEW-01; one-shot Git text threads are left out of the feed by the server (WIRE-FEED-01) |
| LEDGER-THREAD-83 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-84 | SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-85 | SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-86 | SIDEBAR-UNDO-01 (Undo puts a thread back in its section); its place among threads a person ordered: SIDEBAR-SECTIONS-01 (M4) |
| LEDGER-THREAD-87 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-89 | SIDEBAR-MENU-01 (M4) |
| LEDGER-THREAD-90 | SIDEBAR-STATUS-01, restated: a thread's run comes from the server's record, never from the window's own state |
| LEDGER-THREAD-91 | SIDEBAR-LIST-01 |
| LEDGER-THREAD-93 | 15-wire, restated: the server keeps a submission's outcome (WIRE-SUBMIT-05) and a Stop's state (WIRE-PHASE-02), so the new UI keeps no notes of a thread to end with it |
| LEDGER-THREAD-94 | SIDEBAR-ROW-01, PRIN-VOICE-02 |
| LEDGER-THREAD-95 | SIDEBAR-ROW-01 (a project's name, else its folder's own name) |
| LEDGER-THREAD-96 | SIDEBAR-ROW-01, restated: the row is one line; its section is its heading, the age ends the line, and "General chat" and the full date are in its tooltip |
| LEDGER-THREAD-97 | SIDEBAR-MENU-01, SIDEBAR-SNOOZE-01 |
| LEDGER-THREAD-99 | SIDEBAR-MENU-01 (Copy ID; Copy branch and Copy path from M4) |
| LEDGER-THREAD-101 | SIDEBAR-EMPTY-01, SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-102 | SIDEBAR-LIST-01 |
| LEDGER-THREAD-103 | SIDEBAR-FOOTER-01, restated: M1's footer offers Settings and Usage; from M4 Agents is the panel's tab Work and Tools is in Settings (HARNESS-CODEX-01) |
| LEDGER-THREAD-104 | SIDEBAR-FOOTER-01 (in M1 the button opens LAYOUT-MODAL-01's dialog) |
| LEDGER-THREAD-106 | LAYOUT-HEADER-01, restated: the header names the project, or "General chat"; the branch button comes with the Git tab (M4) |
| LEDGER-THREAD-107 | SIDEBAR-ROW-01, SIDEBAR-STATUS-01, restated: the model a turn ran shows on its working and fold lines (CONV-LIVE-01), not on the row |
| LEDGER-THREAD-108 | SIDEBAR-MENU-01 |
| LEDGER-THREAD-110 | SIDEBAR-EMPTY-01, restated as LEDGER-THREAD-2 |
| LEDGER-THREAD-111 | SIDEBAR-TOP-01 (Search or jump to; from M4 the mark as the way back from a page) |
| LEDGER-THREAD-112 | SIDEBAR-FOOTER-01, restated: each destination comes with its surface; the pages' buttons in M4 |
| LEDGER-THREAD-113 | SIDEBAR-FOOTER-01 |
| LEDGER-THREAD-114 | LAYOUT-HEADER-01, restated: a General chat's header reads "General chat"; choosing a project for it is not offered until M4, when the menu there has "Move to a project" and "Make it a project" (PROJECT-MOVE-01, PROJECT-NEW-01) |
| LEDGER-THREAD-115 | SIDEBAR-EMPTY-01, restated: the empty list says how to start a thread, and New thread is at the sidebar's top |
| LEDGER-THREAD-116 | SIDEBAR-TOP-01, SIDEBAR-FOOTER-01 |
| LEDGER-THREAD-117 | LAYOUT-SIZE-01 |
| LEDGER-THREAD-118 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-THREAD-120 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-THREAD-123 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-THREAD-125 | The server, unchanged by the new UI (WIRE-COEXIST-05) |
| LEDGER-THREAD-127 | 15-wire (WIRE-COEXIST-05, WIRE-SHAPE-01: a timeline window's reads) |
| LEDGER-THREAD-129 | 15-wire (WIRE-COEXIST-05, WIRE-SEGMENT-01: a window that takes the segments) |
| LEDGER-THREAD-131 | 15-wire (WIRE-SUBMIT-01: the server keeps the thread's record) |
| LEDGER-THREAD-132 | 15-wire (WIRE-SUBMIT-01) |
| LEDGER-THREAD-133 | 15-wire (WIRE-SUBMIT-01) |
| LEDGER-PROJ-1 | SIDEBAR-NEW-01 (a new draft never takes the place of a thread opened meanwhile) |
| LEDGER-PROJ-2 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-3 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-4 | PROJECT-PAGE-01, PROJECT-CLONE-01 (M4) |
| LEDGER-PROJ-5 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-6 | PROJECT-CLONE-01, PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-7 | PROJECT-PAGE-01 (M4); the palette lists the projects as the server has them (PALETTE-LIST-01) |
| LEDGER-PROJ-8 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-9 | LAYOUT-START-01 (its picker says it is loading or could not load the projects), PALETTE-LIST-01 |
| LEDGER-PROJ-10 | PROJECT-CLONE-01 (M4) |
| LEDGER-PROJ-11 | PROJECT-CLONE-01 (M4) |
| LEDGER-PROJ-12 | PROJECT-CLONE-01 (M4) |
| LEDGER-PROJ-13 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-14 | PROJECT-LOOK-01 (M4) |
| LEDGER-PROJ-15 | PROJECT-LOOK-01 (M4) |
| LEDGER-PROJ-16 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-17 | PROJECT-NEW-01 (M4); in M1 a General chat's folder is the submit's to start (LAYOUT-START-01) |
| LEDGER-PROJ-18 | COMPOSER-PICKS-01 (picks made while Trebell starts stay); the light and dark switch is KEYS-TABLE-01's `cycleAppearance` and PALETTE-LIST-01's |
| LEDGER-PROJ-19 | PROJECT-CLONE-01, PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-20 | LAYOUT-START-01, WIRE-SUBMIT-04 (a General chat whose send fails keeps the draft and says why) |
| LEDGER-PROJ-21 | PROJECT-MENU-01, LAYOUT-HEADER-01 (M4): in M1 the header's project name opens nothing |
| LEDGER-PROJ-52 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-53 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-54 | PROJECT-PAGE-01 (M4) |
| LEDGER-PROJ-55 | PROJECT-PAGE-01 (M4) |

## The settings of M4 in this chapter

Each stands in the section General of 09-settings, in the form of SETTINGS-ROW-01. The item says what it does.

| Setting | Name | Control | As it comes | Kept in | Place | Project | Found by | Item |
|---|---|---|---|---|---|---|---|---|
| `general.names` | Name threads by what they are about | switch; while it is on, a field, "How names should read" | Off | `threadNames` | More | yes | title, rename, auto name, summary, language | SIDEBAR-NAME-01 |
| `general.settleQuiet` | Settle quiet threads | choice: Never, After a number of days; with it the tick "Not while a pull request is open" | Never | `settleQuietThreads` | More | | idle, old, clean up, inactive, days | SIDEBAR-AWAY-01 |
| `general.snoozeTimes` | Ready-made times to snooze | list, eight at most, each a time from now or a day with a clock time | four: an hour, 18:00, tomorrow 9:00, Monday 9:00 | `nextUi.snoozeTimes` | More | | snooze, remind, later, tomorrow, evening | SIDEBAR-SNOOZE-01 |

`threadNames` and `settleQuietThreads` are new keys of the settings' top level, each with its check in `updateSettings` (SETTINGS-SAVE-01), and the first is kept with a project as well. `nextUi.threadList` and `nextUi.snoozeTimes` are the new UI's own.

## What the search of Settings finds here

These are set where they are used and have no row in Settings (SETTINGS-SEARCH-01).

| Found by | Name | Kept in | Opens |
|---|---|---|---|
| list, sidebar, by project, density, badges, columns, group | The list of threads | `nextUi.threadList` | the list's View menu (SIDEBAR-VIEW-01) |
| hide buttons, footer, places, pages | Places at the foot | the same | the same, at Places at the foot |
| section, folder, group, colour | Sections of the list | `threadSections` | the list, with the menu of its first section, or New section |
| private, hide thread | Private threads | with the thread | the list's View menu |

## What loads when, and what is measured

Each part is code of its own that loads with its first use (PERF-BUDGET-02, PERF-BUDGET-05). The sizes are targets until the part is built; its limit is then the size measured (PERF-BUDGET-03). The first load gains the pages' buttons, Back and Forward, Not sent, and what a row and its mark say more, 3 KB of gzip together, within the limit it has (PERF-BUDGET-01).

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The thread's menu in full, and naming in place | the first menu, at a row or at the title | 5 KB | the menu within 100 ms | SIDEBAR-MENU-01 |
| View, the list by project, narrowing it | the first press on View, or the list where one of them is on | 4 KB | the list drawn anew within 100 ms with 5,000 threads | SIDEBAR-VIEW-01 |
| Sections: their menu and form; pulling rows | a section's menu, or the first 5 px of a pull | 6 KB | a pulled row follows the pointer within one frame, with 5,000 threads | SIDEBAR-SECTIONS-01 |
| Several at once | the first picked row | 3 KB | one request for 500 threads | SIDEBAR-BULK-01 |
| Snooze: the times and the dialog | the first Snooze | 4 KB | the times within 100 ms | SIDEBAR-SNOOZE-01 |
| The page All threads | its first showing | 6 KB, with the shared list (PANEL-LIST-01) | its first page within 200 ms, a search within 300 ms, with 5,000 threads | SIDEBAR-ALL-01 |
| The field that links | its first opening | 3 KB | what is known within 100 ms | SIDEBAR-LINKS-01 |

At idle nothing of this asks for anything: marks, places and names come with the feed (PERF-P6).

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-103 | Sections of the person's own and places in one order for every harness: `threadSections`, `sections` with the list, `own` and `place` in a thread's record, `trebell/sections/do`; `trebell/threads/do`, one request for every action on one thread or 500, with what failed, what went along and one `undoId`; `look`, what a deletion would take along, and `all`, for every archived one | SIDEBAR-SECTIONS-01, SIDEBAR-BULK-01, SIDEBAR-MOVE-01, SIDEBAR-DELETE-01, SIDEBAR-ALL-01, SIDEBAR-UNDO-01 |
| S4-104 | More of a thread's record for its row: `runSinceMs`, `wokeAtMs`, `private`, `stays`, a plan nobody has answered in `waits`; a thread marked unread | SIDEBAR-ROW-01, SIDEBAR-STATUS-01, SIDEBAR-MENU-01, SIDEBAR-PRIVATE-01 |
| S4-105 | `threadNames`: a name written after the first message, or when asked for | SIDEBAR-NAME-01 |
| S4-106 | A snooze without an end; waking at its time, for a need and for a message, whichever window is open; `woke`; `settleQuietThreads`; a message that brings a thread back, from the archive too | SIDEBAR-SNOOZE-01, SIDEBAR-AWAY-01 |
| S4-107 | `GET /api/threads`: every thread there is, with the archived ones, helpers and side questions, by words and filters, with no harness started | SIDEBAR-ALL-01 |
| S4-108 | Links of a thread by the one key of a pull request or an issue, by itself whoever opened it; finding what can be linked; refused plainly | SIDEBAR-LINKS-01 |

S4-109, the tools of agents for the list and for projects, stands in 24-projects with S4-95 to S4-102. The classic UI's requests carry none of the new fields and get today's answers. Every new method, route and field has a schema in `src/ui-protocol/` under the name its item gives.

## Carried

What this chapter carries of M4. The rows and features of Projects and Environments stand at the end of 24-projects, those of the pages, the header and the notices at the end of 01-layout.

### Ledger rows

| Row | Item |
|---|---|
| LEDGER-PANEL-30 | SIDEBAR-LINKS-01 (check c) |
| LEDGER-PANEL-33 | SIDEBAR-LINKS-01, with CONV-LINKS-01 for the addresses that open, restated: a press opens it in Git, and "Open on GitHub" in its menu its page |
| LEDGER-PANEL-56 | SIDEBAR-LINKS-01 |
| LEDGER-PANEL-58 | SIDEBAR-LINKS-01 (check f) |
| LEDGER-PANEL-63 | SIDEBAR-LINKS-01 (check h), restated: an archived thread opens to read first, and is brought back by its line |
| LEDGER-PANEL-149 | SIDEBAR-LINKS-01 (check e) |
| LEDGER-PANEL-154 | SIDEBAR-LINKS-01 (checks d, g, j), restated: reading them again is Refresh in the head of the Git tab |
| LEDGER-PANEL-171 | SIDEBAR-LINKS-01 |
| LEDGER-PANEL-173 | SIDEBAR-LINKS-01 (check j) |
| LEDGER-SET-48 | SIDEBAR-AWAY-01, with CONNECT-REVIEW-01 |
| LEDGER-THREAD-42 | SIDEBAR-SECTIONS-01 (check a), restated: the order is Trebell Code's own for every harness, and Codex is told of the section |
| LEDGER-THREAD-43 | SIDEBAR-SECTIONS-01 (checks e, f), restated: with an order of Trebell Code's own there is none of Codex's that could fail to be read |
| LEDGER-THREAD-48 | SIDEBAR-BULK-01 (checks b, e), restated: all picked threads are taken, whichever harness runs |
| LEDGER-THREAD-49 | SIDEBAR-SNOOZE-01 (check j) |
| LEDGER-THREAD-50 | SIDEBAR-SNOOZE-01 (check h) |
| LEDGER-THREAD-51 | SIDEBAR-BULK-01 (checks c, d) |
| LEDGER-THREAD-52 | SIDEBAR-BULK-01 |
| LEDGER-THREAD-68 | SIDEBAR-AWAY-01, with CONNECT-REVIEW-01 |
| LEDGER-THREAD-88 | SIDEBAR-BULK-01 (checks b, c) |
| LEDGER-THREAD-92 | SIDEBAR-SNOOZE-01 (check i) |
| LEDGER-THREAD-100 | SIDEBAR-BULK-01 (checks a, e), restated: a pick begins with a press on a row, and no thread is picked for the person |
| LEDGER-THREAD-109 | SIDEBAR-BULK-01 (check a) |

From earlier steps, whose milestone stays as it is in the ledger:

| Row | What waited | Item |
|---|---|---|
| LEDGER-THREAD-5 | an order of the person's own | SIDEBAR-SECTIONS-01 (check g) |
| LEDGER-THREAD-6 | the same | SIDEBAR-SECTIONS-01 (check d) |
| LEDGER-THREAD-7 | the same | SIDEBAR-SECTIONS-01 (check b) |
| LEDGER-THREAD-15 | the page All threads | SIDEBAR-ALL-01 |
| LEDGER-THREAD-80 | an order of the person's own | SIDEBAR-SECTIONS-01 |
| LEDGER-THREAD-84 | the same | SIDEBAR-SECTIONS-01 |
| LEDGER-THREAD-85 | the same | SIDEBAR-SECTIONS-01 (check d) |
| LEDGER-THREAD-86 | the same | SIDEBAR-SECTIONS-01 (check c), SIDEBAR-UNDO-01 |
| LEDGER-THREAD-89 | Copy branch, Copy path | SIDEBAR-MENU-01 (check l) |
| LEDGER-THREAD-99 | the same | SIDEBAR-MENU-01 (check l) |
| LEDGER-THREAD-111 | the mark as the way back | SIDEBAR-TOP-01 (check c), LAYOUT-PAGES-01 |
| LEDGER-PERF-5 | the page All threads when its code or its rows fail | SIDEBAR-ALL-01 |
| LEDGER-PERF-12 | moves pressed before their code is in | SIDEBAR-SECTIONS-01 |

### Features

| Feature | Item |
|---|---|
| P-338 | SIDEBAR-OPEN-01 (checks i, j) |
| P-366 | SIDEBAR-NAME-01 (S4-105) |
| P-367 | SIDEBAR-VIEW-01 |
| P-381 | SIDEBAR-SNOOZE-01 (check g, S4-106) |
| P-382 | SIDEBAR-AWAY-01 (check c, S4-106) |
| P-428 | SIDEBAR-ROW-01 (checks h, i), SIDEBAR-STATUS-01 (checks f to i), S4-104 |
| P-429 | SIDEBAR-AWAY-01 (check d, S4-106) |
| P-430 | SIDEBAR-AWAY-01 (checks a, b) |
| P-431 | SIDEBAR-ALL-01 (S4-107) |
| P-432 | SIDEBAR-MENU-01 (check i), SIDEBAR-KEYS-01 (check e) |
| P-433 | SIDEBAR-MENU-01 (check h), LAYOUT-HEADER-01 (check f) |
| P-469 | SIDEBAR-LINKS-01 (S4-108) |
| P-519 | SIDEBAR-SNOOZE-01 (check e) |
| P-520 | SIDEBAR-SNOOZE-01 (check f, S4-106) |
| P-521 | SIDEBAR-MENU-01 (check j, S4-104), SIDEBAR-STATUS-01 |
| P-522 | SIDEBAR-ROW-01 (check k) |
| P-523 | SIDEBAR-BULK-01 (S4-103) |
| P-524 | SIDEBAR-SECTIONS-01 (S4-103), SIDEBAR-BULK-01 (check f, the pull down from Settle) |
| P-538 | SIDEBAR-ROW-01 (check j), SIDEBAR-LIST-01 (check i, Not sent) |
| P-547 | SIDEBAR-SECTIONS-01 (S4-103) |
| P-548 | SIDEBAR-VIEW-01 |
| P-549 | SIDEBAR-VIEW-01 |
| P-562 | SIDEBAR-MENU-01 (check k), with DESKTOP-LINKS-01 and COMPOSER-MENTION-01 |
| P-568 | SIDEBAR-FOOTER-01 |
| P-569 | SIDEBAR-SEARCH-01 |
| P-664 | SIDEBAR-AWAY-01 (S4-106) |
| P-701 | SIDEBAR-PRIVATE-01 (S4-104), with SETTINGS-PRIVATE-01 |
| P-724 | SIDEBAR-TIDY-01 (S4-109) |
| P-776 | SIDEBAR-UNDO-01 (check e, there already), SIDEBAR-DELETE-01 |
| P-777 | SIDEBAR-ALL-01 (check a), SIDEBAR-LIST-01 |
| P-778 | SIDEBAR-BULK-01 |
| P-779 | SIDEBAR-ROW-01 (there already, with what step 4 adds) |
| P-784 | SIDEBAR-SEARCH-01 |
| P-838 | SIDEBAR-LINKS-01, with GIT-PULL-01 for the threads of a pull request |
| P-865 | SIDEBAR-KEYS-01 (there already, with F2) |

Left out: none.
