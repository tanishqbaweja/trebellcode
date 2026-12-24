# 02 Sidebar

The sidebar lists every thread, in its sections, with what each one is doing, and holds what a person does to a thread from the list: open it, start a new one, pin, snooze, settle, fork, archive and delete it, and search the list. Every fact a row shows comes from the thread feed (WIRE-FEED-01 to WIRE-FEED-04): the server works out each thread's status, section and title, and the sidebar draws them (PRIN-THIN-01). Its words are in `strings.md` under `sidebar.*`.

The sidebar lists the threads of every harness, as the feed does, and opens each in its own (PRIN-NATIVE-01). The sidebar's width, its handle and its narrow-window rules are 01-layout's (LAYOUT-SIZE-01, LAYOUT-RESIZE-01, LAYOUT-NARROW-01); its keys are in 13-keyboard-and-focus's table.

Lines in this chapter's data and sources lines are as of `land-218` at `d6177073`.

**Changelog.**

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

## The sidebar's parts

### SIDEBAR-TOP-01 The sidebar's top

- **Milestone:** M1.
- **What the person sees:** at the top of the sidebar, Trebell's mark, then two buttons: Hide the sidebar (its key, Ctrl+B, in its tooltip) and New thread (Ctrl+N). Under them a wide button, "Search or jump to", with its key, Ctrl+K, which opens the command palette (08-palette-and-find). Under that, the search field of the list (SIDEBAR-SEARCH-01).
- **States:** none of its own.
- **Data:** the commands `sidebarToggle` (Ctrl+B), `newChat` (Ctrl+N) and `commandPalette` (Ctrl+K) and the person's own rules for them (`ui/src/keybindings.js:2-6`, `:53`; KEYS-TABLE-01); the classic's top (`ui/src/components/ThreadSidebar.jsx:273-283`).
- **Rules:**
  - Each button shows the key that runs its command now, as the person's rules have it: a command with no key shows none (PRIN-KEYS-01).
  - New thread does what Ctrl+N does (SIDEBAR-NEW-01); Hide the sidebar does what Ctrl+B does (LAYOUT-RESIZE-01).
  - The mark is not a button in M1: the classic's way back from a page to the chat (LEDGER-THREAD-111) comes with the pages, in M4.
- **Checks:**
  - a. Given the person's rule binding `commandPalette` to Ctrl+Shift+K, then "Search or jump to" shows Ctrl+Shift+K, and pressing the button opens the palette.
  - b. Given the sidebar shown, when the person presses Hide the sidebar, then the sidebar hides, as with Ctrl+B, and the header's sidebar button shows (LAYOUT-HEADER-01).
- **Test hooks:** `data-tb="sidebar.hide"`, `data-tb="sidebar.newThread"`, `data-tb="sidebar.jump"`, each with `data-tb-shortcut` (the command's id).
- **Sources:** `ui/src/components/ThreadSidebar.jsx:273-283`; `ui/src/keybindings.js:2-6`; LEDGER-THREAD-24, LEDGER-THREAD-111, LEDGER-THREAD-116.

### SIDEBAR-FOOTER-01 The footer and the harness button

- **Milestone:** M1 (Settings, Usage and the harness button, opening the classic UI's dialog), M3 (they open Settings and Usage), M4 (the classic's other destinations, as their surfaces are built).
- **What the person sees:** at the foot of the sidebar, Settings, with its key (Ctrl+,), and Usage. Until M3 both open the small dialog that says Settings and Usage are in the classic UI in this version (LAYOUT-MODAL-01). Under them, the harness button: the app's default harness ("Trebell Native"), where a first new thread starts and which the threads themselves never wait for, with a dot for its connection, and under the name the model provider Trebell Native calls ("OpenAI API"), or "Agent harness" for another harness. Its tooltip says the connection's state and "Configure Trebell Native"; pressing it opens the same dialog in M1 and M2, and from M3 it opens Settings: for Trebell Native at `models.key` without a usable key, else at `models.provider`; for another harness at its row in Harnesses (SETTINGS-WINDOW-01). Destinations the classic's footer has for surfaces the new UI does not have yet (Projects, History, Browser, Agents, Tools, Environments) do not show until those surfaces are built.
- **States:** connected / connecting / not connected; while Trebell has not yet said which harness runs, the button reads "Starting" and names none.
- **Data:** the active harness and whether it is ready, `agentRuntime`, `agentRuntimeReady` and `agentRuntimeStatus` in `/api/bootstrap` (`src/gui-server.mjs:1501-1505`); the socket's state (WIRE-SOCKET-01); Native's provider (`modelProvider`, `src/trebell-state.mjs:62`) by the name the providers list gives it (`GET /api/providers`, `src/gui-server.mjs:2557`); `settings`, Ctrl+, (`ui/src/keybindings.js:37`); the classic's footer and harness button (`ui/src/components/ThreadSidebar.jsx:317-334`).
- **Rules:**
  - The dot is never the only sign: the state's word is in the button's name and tooltip (PRIN-LOOK-01).
  - Connected means the socket is ready and the harness says it is ready; connecting means the socket is connecting or the harness is starting; not connected means the socket dropped or the harness is not ready, with its status in the tooltip as the server words it, and from M3 with the word and the sentence of its state (HARNESS-STATE-01).
  - A destination shows its key beside its name only when its command has a key (LEDGER-THREAD-116).
- **Checks:**
  - a. Given Native active and ready on OpenAI, then the button reads "Trebell Native" over "OpenAI API", its state is connected, and its tooltip ends "Configure Trebell Native".
  - b. Given the socket dropped, then the button's state is not connected within 1 s, and connected again once the socket is back.
  - c. Given M1, when the person presses Settings, Usage or the harness button, then LAYOUT-MODAL-01's dialog opens, and nothing else changes. Given M3, then Settings and Usage open their windows, and the harness button, with Codex the app's harness and signed out, opens Codex's row.
  - d. Given M1, then the footer shows no Projects, History, Browser, Agents, Tools or Environments.
- **Test hooks:** `data-tb="sidebar.settings"`, `data-tb="sidebar.usage"`, `data-tb="sidebar.harness"` with `data-tb-state="connected|connecting|disconnected|starting"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:317-334`; `src/gui-server.mjs:1501-1505`; LAYOUT-MODAL-01; LEDGER-THREAD-103, LEDGER-THREAD-104, LEDGER-THREAD-112, LEDGER-THREAD-113, LEDGER-THREAD-116.

## The list

### SIDEBAR-LIST-01 The thread list and its sections

- **Milestone:** M1 (every thread in its section, by activity), M4 (the order a person gives a section with Move up and Move down; archived threads on the All threads page).
- **What the person sees:** under the search field, the heading "Threads" with how many threads the list holds, then the threads in sections, each under its name and its count: Pinned; General (General chats in no other section); Active (threads of a project in no other section); a section of its own for each other section a thread is in, named as the thread's section is; then Snoozed and Settled. Every thread is in exactly one section. Within a section the threads read newest activity first, as the feed orders them: a thread whose turn starts or ends, or that is renamed, moves to the top of its section, while opening it, reading it or moving it to another section (a pin, a snooze, a settle) does not change its place by activity. Pressing a section's heading folds or opens it; Snoozed and Settled start folded. A section with no thread does not show. The list holds every thread of every harness the feed gives; it draws only the rows near its view, so a list of thousands scrolls as one of ten, and End takes the view to the last thread at once.
- **States:** loading (SIDEBAR-EMPTY-01) / listed / a section folded or open / filtered (SIDEBAR-SEARCH-01).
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
- **Checks:**
  - a. Given a feed with pinned threads, General chats, project threads, threads in a section named "Release", snoozed threads and settled threads, then the sections read Pinned, General, Active, Release, Snoozed, Settled, each with its count, and each thread shows once.
  - b. Given threads A, B and C in Active whose last turns ended in that order, when the person opens A, and pins and then unpins C, then Active still reads C, B, A; when the person then renames B, Active reads B, C, A, in the frame B's changed record comes.
  - c. Given that list, when a turn of A ends, then A moves to the top of Active in the frame its record comes.
  - d. Given 1,000 threads in Active, then at most 100 rows are drawn; with the keyboard in the list, End shows the last thread at the bottom of the list's view in one press, in dark and in light.
  - e. Given 450 threads read in pages of 200, then the list holds 450 threads, each once, and the heading reads "Threads" with 450.
  - f. Given Settled folded, when the person presses its heading, then its threads show; after a reload it is still open.
  - g. Given threads of Trebell Native, Claude Code and Codex, when Codex is the active harness, then all three show, each in its section.
  - h. Given 1,000 threads, when the person opens the 500th from its address, the 800th from a search and then clears the search, and the 200th from the palette, then each time that row is in view; when they then scroll to the end and another thread's record changes, then the list stays there.
- **Test hooks:** `data-tb="sidebar.list"`; `data-tb="sidebar.count"`; `data-tb="sidebar.section"` with `data-tb-section="pinned|general|active|named|snoozed|settled"`, `data-tb-section-name` for a named section and `aria-expanded`; `data-tb="sidebar.row"` (SIDEBAR-ROW-01).
- **Sources:** `ui/src/thread-sidebar-groups.js:1-47`; `ui/src/sidebar-virtualization.js:10-39`; `ui/src/components/ThreadSidebar.jsx:286`, `:308-315`; `src/agent-thread-store.mjs:286-288`, `:351`; WIRE-FEED-01 to WIRE-FEED-03; PRIN-DENSITY-01; LEDGER-THREAD-4, LEDGER-THREAD-14, LEDGER-THREAD-15, LEDGER-THREAD-33, LEDGER-THREAD-76, LEDGER-THREAD-81, LEDGER-THREAD-91, LEDGER-THREAD-102, LEDGER-PERF-24, LEDGER-PERF-60.

### SIDEBAR-ROW-01 A thread row

- **Milestone:** M1, M3 (the profile's colour).
- **What the person sees:** one line: the status mark (SIDEBAR-STATUS-01), the thread's title, then for a thread of another harness a chip naming its harness, with a small round mark in the colour of the thread's profile when it has one (M3), for a thread with pull requests a chip with the first one's number ("#42", or "#42 +1" when there are more), and at the end the thread's age ("now", "5m", "3h", "2d", then the date), or for a snoozed thread when it wakes ("Wakes Mon 9:00"). A title too long for the row ends with an ellipsis. The row's tooltip gives the whole title, the project's name (or "General chat"), the harness, with the thread's profile after it when that harness has several ("Codex, Work", M3), and the date and time of the thread's last activity (or of its wake). The thread shown in the main column has its row marked as the current one. While the pointer is on a row or the keyboard is in it, the row's menu button shows at its end (SIDEBAR-MENU-01).
- **States:** idle / current / hovered or focused / its menu open.
- **Data:** the record's `title`, `harness`, `project`, `section`, `snoozedUntil`, `pullRequests` and `activityAtMs` (WIRE-FEED-03); a project's name from the projects list (`GET /api/projects`, `src/gui-server.mjs:2750`), else its folder's own name (`workspaceLabel`, `ui/src/workspace-label.js:6`); the harnesses' names (`strings.md`, Names); the thread's profile, `runtimeInstanceId` (WIRE-FEED-03), with its name and colour from `known` in `GET /api/harnesses`, which holds profiles that are switched off or removed too (S3-21); ages and dates by PRIN-VOICE-02; the classic's row (`ui/src/components/ThreadSidebar.jsx:64-144`): its title, "Untitled task" for a thread with neither a name nor a message (`:17`), its chips (`:92-99`, `:120`) and the line under its title (`:121`).
- **Rules:**
  - The title is the record's `title`: the thread's name, else its first message (WIRE-FEED-03), so a new thread reads its first message as its title from its first frame. A thread with neither reads "Untitled thread". The header shows the same title for the same thread (LAYOUT-HEADER-01).
  - The row is one line and never wraps (PRIN-DENSITY-01): only the title gives way, and the chips and the age keep their room. What the classic shows under the title (the model and the age) moves to the end of the line (the age) and to the tooltip (the project); the model a turn ran shows on that turn's working and fold lines (CONV-LIVE-01).
  - A section is told by the heading the row sits under: the row has no dot of its own for it.
  - The mark's colour is said in the tooltip's words by the profile's name, never by the colour alone.
  - Ages move on once a minute while the window is visible, in one draw of the rows whose age text changed. While a turn runs in the shown thread they wait for its end, so a streaming turn draws nothing in the sidebar (PERF-P1).
  - Once a snoozed thread's wake time has passed while it is still snoozed (no window woke it, WIRE-COEXIST-04), the row reads "Due to wake" in place of the wake time.
  - From M4 the tooltip of a pull request's chip, and its name for a screen reader, are the line of that pull request (GIT-NEXT-01). The chip keeps its number alone.
- **Checks:**
  - a. Given a record with the title "Fix the parser's offsets", the harness Trebell Native, the project `H:/work/parser` named "parser", one pull request #42 and its last activity 5 minutes ago, then the row reads the title, "#42" and "5m", and its tooltip names the title, "parser", "Trebell Native" and the date and time of that activity.
  - b. Given a Claude Code thread, then its row has a chip reading "Claude Code".
  - c. Given a General chat, then its tooltip reads "General chat" for its project.
  - d. Given a thread snoozed until Monday 9:00, then its row reads "Wakes" with that time in place of its age; once that time has passed and the thread is still snoozed, it reads "Due to wake".
  - e. Given a record with neither a name nor a first message, then the row reads "Untitled thread".
  - f. Given a thread shown and a reply streaming into it for 4 s across a minute's change, then no row of the sidebar draws until the turn ends.
  - g. Given a Codex thread in the profile Work, whose colour is teal, then its chip carries the teal mark and its tooltip reads "Codex, Work"; given a change of the colour in Settings, then the row follows without a reload.
- **Test hooks:** `data-tb="sidebar.row"` with `data-tb-thread-id`, `data-tb-state` (SIDEBAR-STATUS-01) and `aria-current="page"` on the current row; `data-tb="sidebar.row.harness"`, with `data-tb="harness.colour"` and its `data-tb-colour` in it; `data-tb="sidebar.row.pr"`; `data-tb="sidebar.row.age"`; `data-tb="sidebar.row.menuButton"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:17`, `:64-144`; `ui/src/workspace-label.js:6`; WIRE-FEED-03; PRIN-VOICE-02; LEDGER-THREAD-1, LEDGER-THREAD-79, LEDGER-THREAD-94, LEDGER-THREAD-95, LEDGER-THREAD-96, LEDGER-THREAD-107.

### SIDEBAR-STATUS-01 What a row's mark says

- **Milestone:** M1.
- **What the person sees:** each row's mark says what its thread is doing, from what the server reports, highest first:
  - waiting for the person: an approval ("Waiting for your approval"), a question ("Waiting for your answer") or a form ("Waiting for you to fill in a form"), in the needs-you mark;
  - stopping ("Stopping"): the working mark at rest;
  - working ("Working"), or a send on its way ("Sending"): the working mark, pulsing;
  - failed while the person was elsewhere ("Failed", with the failure's message): the failed mark;
  - finished while the person was elsewhere ("Finished"): an ink check;
  - none of these: no mark.

  The mark's word is the first line of the row's tooltip and part of the row's name for a screen reader. A finished or failed mark goes once the person has seen the thread in the new UI (WIRE-FEED-04).
- **States:** waiting (approval, question, form) / stopping / working / sending / failed, not yet seen / finished, not yet seen / none.
- **Data:** the record's `pending`, `run`, `unseen` and `lastError` (WIRE-FEED-03), worked out by the server (S1-11); the seen mark (`trebell/thread/seen`, WIRE-FEED-04); the marks' colours and shapes by role (PRIN-LOOK-01); the classic's running dot, worked out in the window from its own state and the turn events it saw (`runningThreadIds`, `ui/src/thread-sidebar-groups.js:5-13`).
- **Rules:**
  - The mark comes from the record alone: the sidebar never works a status out from the frames it saw or from its own clock (PRIN-THIN-01). A thread whose turn runs shows working whichever window started it, and in every window.
  - The working mark pulses only while its row is drawn and the window is visible, stepped, and not at all under reduced motion (PRIN-MOTION-01).
  - Every status has its word as well as its colour and shape (PRIN-LOOK-01).
  - A snoozed or settled thread shows its status like any other; only the notification for it is left out (PRIN-ATTENTION-01).
- **Checks:**
  - a. Given a Native turn that asks for an approval, then within the feed's next changed frame the row's mark is the needs-you mark and its tooltip starts "Waiting for your approval"; once answered, the mark is working again.
  - b. Given a turn that fails while another thread shows, then the row's mark is the failed mark with the failure's message in its tooltip; when the person opens the thread in a focused window, the mark goes.
  - c. Given a turn that completes while another thread shows, then the row shows the ink check; given a turn the person stopped, no mark.
  - d. Given a turn running that a classic window sent, then the new UI's row for it shows working.
  - e. Given reduced motion and a working thread, then its mark does not move.
- **Test hooks:** `data-tb="sidebar.row"` with `data-tb-state="approval|question|form|stopping|working|sending|failed|finished|idle"`; `data-tb="sidebar.row.mark"` with `data-tb-loop` while it pulses.
- **Sources:** `ui/src/thread-sidebar-groups.js:5-22`; WIRE-FEED-03; WIRE-FEED-04; PRIN-ATTENTION-01; PRIN-LOOK-01; LEDGER-THREAD-90, LEDGER-THREAD-107.

### SIDEBAR-KEYS-01 The list from the keyboard

- **Milestone:** M1.
- **What the person sees:** the list is one stop for Tab: the keyboard lands on the current row, else on the first. ArrowDown and ArrowUp move to the next and the previous row or section heading; Home and End go to the first and the last; Page Down and Page Up move by a view. Enter or Space on a row opens its thread (SIDEBAR-OPEN-01); on a heading they fold or open its section, as do ArrowLeft (fold) and ArrowRight (open). The menu key or Shift+F10 opens the row's menu (SIDEBAR-MENU-01). Tab goes on to the footer. The row the keyboard is on scrolls into view.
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
- **Test hooks:** `data-tb="sidebar.list"` with `aria-activedescendant` or the focused row's `data-tb-thread-id`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:67-73`, `:117`; LAYOUT-FOCUS-01; PRIN-KEYS-01; LEDGER-THREAD-14.

## Opening and starting threads

### SIDEBAR-OPEN-01 Opening a thread from the list

- **Milestone:** M1 (Trebell Native's threads), M2 (every harness's).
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
- **Checks:**
  - a. Given a thread kept in the cache, when the person clicks its row, then in the first frame the address names it, its row is current and its rows show.
  - b. Given thread A, whose open answers after 800 ms, and thread B, whose open answers after 200 ms, when the person clicks A and then B, then B shows, and A's answer, when it comes, changes nothing on screen.
  - c. Given a thread whose open fails, then the lane says so with the reason and Retry, its row stays where it was, and Retry asks again once.
  - d. Given a Claude Code thread, when the person clicks its row, then the conversation shows with its composer, and no `thread/resume` is sent.
  - e. Given a thread with `unseen` `finished`, when the person opens it in a visible, focused window, then one `trebell/thread/seen` is sent.
  - f. Given the keyboard on a Native row, when the person presses Enter, then the thread shows and its composer has the keyboard.
  - g. Given a thread this window can only read, Enter opens the conversation with focus in the lane, not on a choice or a link. A pending card appears there once. Back returns to the draft. A late page or Retry for that thread cannot take focus or change the draft.
  - h. Only a visible, focused view that has read the relay thread reports it seen. A note or a failed first read leaves its mark alone.
- **Test hooks:** `data-tb="sidebar.row"` with `aria-current`; `data-tb="lane.opening"`, `data-tb="lane.openFailed"`, `data-tb="lane.retry"` (LAYOUT-LOADING-01); `data-tb="empty"` with `data-tb-kind="other-harness"` (LAYOUT-EMPTY-01).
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

- **Milestone:** M1 (Pin, Snooze, Settle, Fork, Copy ID, Archive and Delete on Trebell Native's threads), M2 (the same on every harness's threads), M4 (Move up and Move down, Copy branch and Copy path).
- **What the person sees:** the row's menu button, a right click on the row, or the menu key with the keyboard on it opens the thread's menu: Pin (Unpin on a pinned thread), Snooze (Wake thread on a snoozed one), Settle (Un-settle on a settled one), Fork thread (on a harness that can fork), Copy ID, Archive and Delete. The thread's harness makes no difference: the server does each action in the harness the thread runs in. A thread of a harness this window cannot send to offers Copy ID alone. Picking an item runs it once and closes the menu; Escape or a press outside closes it with nothing done. One row's menu is open at a time.
- **States:** closed / open.
- **Data:** the record's `section` and `harness` (WIRE-FEED-03); whether the harness can fork (`fork`, `src/runtime-capabilities.mjs:36`); the classic's menu (`ui/src/components/ThreadSidebar.jsx:124-142`), its items by section (`:129-140`).
- **Rules:**
  - The items follow the thread's section: Unpin, Wake thread and Un-settle stand in place of Pin, Snooze and Settle for a thread already there (LEDGER-THREAD-97, LEDGER-THREAD-108).
  - An item takes only a press of its own: the second click of a double click, or the repeats of a held Enter, never land on what comes under the pointer or takes the keyboard once the menu closes (COMPONENT-PRESS-01).
  - Closing the menu gives the keyboard back to the row it opened from (LAYOUT-FOCUS-01); an item that opens a dialog gives it back there once the dialog closes.
  - Copy ID puts the thread's id on the clipboard; a clipboard that refuses says so (SIDEBAR-FAIL-01).
  - The menu lies whole over the sidebar, also on the last rows above the footer.
  - From M4 the menu also has "New thread in the same worktree" (WORKTREE-MAKE-01), under "Move to" either "A worktree" or "The project's folder" (WORKTREE-MOVE-01), and under Copy the branch and the path of the folder the thread works in (`folder`, WIRE-FEED-03).
- **Checks:**
  - a. Given a pinned Native thread, then its menu reads Unpin, Snooze, Settle, Fork thread, Copy ID, Archive and Delete.
  - b. Given a snoozed thread, then its menu offers Wake thread in place of Snooze; given a settled one, Un-settle in place of Settle.
  - c. Given another thread's menu open, when the person double clicks Pin, then that thread is pinned once, and the second click opens nothing under the menu.
  - d. Given the keyboard on Settle, when the person holds Enter, then the thread is settled once and nothing that takes the keyboard after it runs.
  - e. Given a Codex or Claude Code thread and a server that takes sends for its harness, then its menu, the header's title, the palette and the keys offer what a Native thread's do; given a server that does not, Copy ID alone.
  - g. Given a Cursor thread whose session does not say it can fork, then its menu has no Fork thread.
  - f. Given the menu open, when the person presses Escape, then it closes and the keyboard is on its row.
- **Test hooks:** `data-tb="sidebar.menu"` with `data-tb-thread-id`; `data-tb="sidebar.menu.item"` with `data-tb-action="pin|unpin|snooze|wake|settle|unsettle|fork|copyId|archive|delete"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:28-46`, `:74-90`, `:124-142`; `src/runtime-capabilities.mjs:36`; LEDGER-THREAD-10, LEDGER-THREAD-97, LEDGER-THREAD-99, LEDGER-THREAD-108.

### SIDEBAR-MOVE-01 Pin, Settle and back

- **Milestone:** M1.
- **What the person sees:** Pin moves the thread to Pinned, Settle to Settled, and Unpin and Un-settle take it back to General (a General chat) or Active (a thread of a project). The row moves to its new section when the server answers, keeping its place by activity there, and the undo toast says what was done ("Thread pinned"), with Undo (SIDEBAR-UNDO-01). The same moves run for the shown thread from the keyboard: Ctrl+Shift+S settles or un-settles it, and the person's own key for Pin pins or unpins it (KEYS-TABLE-01).
- **States:** in its section / moving (the request on its way) / moved / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/section/move` with `sectionId` `Pinned`, `Settled` or null, and `beforeThreadId` null (`src/agent-relay.mjs:2451-2465`), which keeps the thread's last-update time, so it moves nothing else in the list; the classic's moves and section ids (`moveThread`, `ui/src/thread-actions.js:46-55`; the relay's sections named by their ids, `ui/src/App.jsx:2519`); the changed record (WIRE-FEED-02); `threadSettle`, Ctrl+Shift+S, and `threadPin`, which has no key by default (`ui/src/keybindings.js:8-9`).
- **Rules:**
  - A move sends one request; a second press while it is on its way sends nothing.
  - The row's section is the record's: it moves when the changed record or the request's answer comes, whichever is first, and the two never move it twice.
  - A move from the keyboard acts on the thread the header names (SIDEBAR-OPEN-01).
  - With "Unpinning a thread" on in Settings, Unpin asks first in the app's own dialog, "Unpin “Fix the parser's offsets”?", with Unpin and Cancel and the keyboard on Cancel. Pin, Settle and an Undo never ask (SETTINGS-ASK-01, M3).
- **Checks:**
  - a. Given a Native thread in Active, when the person picks Pin, then one `thread/section/move` is sent with `sectionId` `Pinned`, the row moves to Pinned, the toast reads "Thread pinned", and the other rows keep their order.
  - b. Given a pinned General chat, when the person picks Unpin, then the thread goes back to General.
  - c. Given a thread shown, when the person presses Ctrl+Shift+S twice, letting each move land, then it is settled and then back in its section, each with its toast.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action`; `data-tb="toast.undo"` (SIDEBAR-UNDO-01); `data-tb="dialog.unpin"`.
- **Sources:** `src/agent-relay.mjs:2451-2465`; `ui/src/thread-actions.js:46-91`; `ui/src/App.jsx:2519`; `ui/src/keybindings.js:8-9`; LEDGER-THREAD-10, LEDGER-THREAD-108.

### SIDEBAR-SNOOZE-01 Snooze and Wake

- **Milestone:** M1 (the dialog, its two ways and Wake), M4 (the dialog's refusals and its typed dates in full, LEDGER-THREAD-49, LEDGER-THREAD-50, and a snooze with no end).
- **What the person sees:** Snooze opens a small dialog over the window, headed "Snooze" with the thread's title, with two ways: "For" a number of minutes, hours or days (1 hour to start), and "Until" a date and time. Under them a line says when the thread will wake. Snooze moves the thread to Snoozed with that wake time, and the toast reads "Thread snoozed" with Undo. Cancel, Escape or the close button closes the dialog with nothing done. A snoozed thread's row reads when it wakes; Wake thread takes it back to its section at once and clears its wake time.
- **States:** the dialog closed / open / snoozing / snoozed / woken.
- **Data:** the wake time `snoozedUntil`, written with `POST /api/thread-meta` (`src/gui-server.mjs:2934`), then `thread/section/move` to `Snoozed`; Wake moves the thread back and clears `snoozedUntil` (`reversibleThreadAction`, `ui/src/thread-actions.js:66-76`); the classic's dialog and its two ways (`ui/src/components/SnoozeDialog.jsx`; `snoozeUntilFromDuration`, `ui/src/snooze-until.js:20-24`); the wake time as the classic reads it (`formatSnoozeUntil`, `ui/src/thread-snooze.js:1-4`).
- **Rules:**
  - Snooze writes the wake time first and then moves the thread; when the move is refused, the wake time is put back as it was (`ui/src/thread-actions.js:73-74`).
  - A wake time must be in the future: Snooze is off, with the reason beside it, for a time already past or a duration that is not a whole number of at least 1.
  - In M1 a wake time that passes while only the new UI is open does not wake the thread: the classic window wakes snoozed threads today, and the server will from S2-7 (WIRE-COEXIST-04). The row then reads "Due to wake" (SIDEBAR-ROW-01), and Wake thread wakes it.
  - Closing the dialog gives the keyboard back to where it opened from.
- **Checks:**
  - a. Given the dialog with "For" 2 hours, when the person presses Snooze, then `snoozedUntil` is written about 2 hours ahead, the thread moves to Snoozed, and its row reads "Wakes" with that time.
  - b. Given "Until" a time already past, then Snooze is off and the line beside it says why.
  - c. Given a snoozed thread, when the person picks Wake thread, then it is back in its section and its wake time is cleared.
  - d. Given the dialog open, when the person presses Escape, then nothing is sent and the keyboard is back on the row.
- **Test hooks:** `data-tb="dialog.snooze"` with `data-tb="snooze.for"`, `data-tb="snooze.until"`, `data-tb="snooze.wakes"`, and its Snooze and Cancel as `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"` (COMPONENT-DIALOG-01).
- **Sources:** `ui/src/components/SnoozeDialog.jsx`; `ui/src/snooze-until.js:20-36`; `ui/src/thread-snooze.js:1-4`; `ui/src/thread-actions.js:66-76`; WIRE-COEXIST-04; LEDGER-THREAD-97.

### SIDEBAR-ARCHIVE-01 Archive

- **Milestone:** M1.
- **What the person sees:** Archive takes the thread off the list, and the toast reads "Thread archived" with Undo, which brings it back to its section and its place. Archiving the shown thread shows a new draft in its project (LAYOUT-HOME-01). Archiving a thread while it opens ends that open for good; archiving the thread left while another opens leaves that open alone.
- **States:** listed / archiving / archived / put back.
- **Data:** `thread/archive` and `thread/unarchive` (`src/agent-relay.mjs:2689-2690`), the archived record leaving the feed (WIRE-FEED-02); the classic's archive and its Undo (`ui/src/thread-actions.js:78-90`).
- **Rules:**
  - The row goes when the server answers; an archive that is refused leaves it where it was (SIDEBAR-FAIL-01).
  - Undo puts the thread back in its section; a thread that comes back in another section is moved back to its own.
  - With "Archiving a thread" on, Archive asks the same way, "Archive “Fix the parser's offsets”?", with Archive and Cancel, and offers Undo as always (SETTINGS-ASK-01, M3).
- **Checks:**
  - a. Given a Native thread in Active, when the person archives it, then `thread/archive` is sent once, the row goes, and the toast reads "Thread archived"; Undo brings the row back at its place.
  - b. Given the shown thread archived, then the start screen shows with its project picked.
  - c. Given thread B opening after the person left thread A, when the person archives A, then B still opens; given the person archives B as it opens, then B's open ends and the start screen shows.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="archive"`; `data-tb="toast.undo"`; `data-tb="dialog.archive"`.
- **Sources:** `src/agent-relay.mjs:2689-2690`; `ui/src/thread-actions.js:78-90`; LEDGER-THREAD-27.

### SIDEBAR-DELETE-01 Delete

- **Milestone:** M1, M4 (the tick for the thread's worktree).
- **What the person sees:** Delete asks first, unless the person turned that off (SETTINGS-ASK-01, M3), when it deletes at once and a toast says "Thread deleted", with no Undo. It asks in the app's own dialog, never the browser's: "Delete “Fix the parser's offsets”? This cannot be undone.", with "Delete thread" and "Cancel", the keyboard on Cancel. Cancel, Escape or the close button keeps the thread. "Delete thread" deletes it: its row goes, and if it was shown, a new draft in its project shows. A delete cannot be undone, so it offers no Undo. From M4 the dialog has a tick more when nothing else uses the thread's worktree, "Remove its worktree too, 1.2 GB", ticked when "Once its last thread is deleted" is; when the worktree holds work that is nowhere else, the tick is off and says what, and files Git ignores that are nowhere else are named under it (WORKTREE-CLEAR-01).
- **States:** asking / deleting / deleted / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/delete` (`src/agent-relay.mjs:2441-2450`), the deleted thread in the feed's `removed` (WIRE-FEED-02); the classic asks in its own dialog (`askConfirm`, `ui/src/ask-dialog.js:61`; `ui/src/thread-actions.js:122-124`).
- **Rules:**
  - The dialog asks once however Delete was pressed: a double click on Delete opens one dialog, and its second click answers nothing.
  - The keyboard starts on Cancel, so Enter keeps the thread; "Delete thread" is reached with Tab.
  - With the connection to Trebell's server down, Delete says so and asks nothing (SIDEBAR-FAIL-01).
  - From M4, where the dialog has the tick for the worktree, it is the stop between Cancel and "Delete thread", and `thread/delete` carries `"worktree":true` when it is set. With "Deleting a thread" off in Ask before no dialog comes, and the worktree goes by the rule alone (WORKTREE-CLEAR-01).
- **Checks:**
  - a. Given the dialog, when the person presses Escape, then the thread is kept and nothing is sent; the same for Cancel.
  - b. Given the dialog, when the person presses Tab and Enter, then one `thread/delete` is sent, the row goes, and no toast offers Undo.
  - c. Given a double click on Delete, then one dialog shows, with the keyboard on Cancel.
- **Test hooks:** `data-tb="dialog.delete"` with `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"`.
- **Sources:** `src/agent-relay.mjs:2441-2450`; `ui/src/ask-dialog.js:61`; `ui/src/thread-actions.js:122-124`; LEDGER-THREAD-9.

### SIDEBAR-FORK-01 Fork thread

- **Milestone:** M1 (Trebell Native's threads), M2 (every harness that can fork).
- **What the person sees:** Fork thread makes a new thread that holds the thread's conversation so far, and opens it: its row shows at the top of its section, current, and the person goes on from there in the copy while the thread it came from stays as it was.
- **States:** forking / forked (the copy shown) / refused (SIDEBAR-FAIL-01).
- **Data:** `thread/fork` (`src/agent-relay.mjs:2691`), sent by the classic with the composer's model, provider, folder and access level (`ui/src/thread-actions.js:115`); the thread's own settings, read with the thread (WIRE-SHAPE-01: its `model`, `cwd` and its last turn's `permissionProfile`); the new thread's record (WIRE-FEED-02).
- **Rules:**
  - The copy takes the thread's own settings, never the composer's (PRIN-THIN-01): the model, Native's provider, the folder and the access level of the thread it comes from. Another harness copies the thread itself, in the profile it runs in.
  - Cursor, Grok Build and Antigravity say by the session whether they can fork, so Fork thread shows once the thread has been read and its session has said so.
  - A fork sends one request, however the item was pressed.
- **Checks:**
  - a. Given a Native thread on GPT-5.6 at Supervised while the composer shows Full access, when the person forks it, then `thread/fork` names the thread's model and Supervised, and the copy shows, current, at the top of its section.
- **Test hooks:** `data-tb="sidebar.menu.item"` with `data-tb-action="fork"`.
- **Sources:** `src/agent-relay.mjs:2691`; `ui/src/thread-actions.js:110-121`; PRIN-THIN-01; LEDGER-THREAD-97, LEDGER-THREAD-108.

### SIDEBAR-UNDO-01 The undo toast

- **Milestone:** M1.
- **What the person sees:** after Pin, Unpin, Settle, Un-settle, Snooze, Wake thread or Archive, a toast at the foot of the window reads what was done ("Thread pinned", "Thread archived") with Undo and a countdown from 5 seconds. Undo, or Ctrl+Z with the keyboard outside a text field, puts the thread back as it was: its section, its place, its wake time and whether it was archived. The toast goes after 5 seconds or once Undo has run. A new action's toast takes the place of the one showing and counts from 5 seconds again. An Undo that fails says so in the toast's place, naming the thread, with the reason.
- **States:** none / showing (counting down) / undoing / undo failed.
- **Data:** the classic's toast and its 5 s timer (`offerThreadUndo`, `ui/src/App.jsx:3748-3751`; `UndoCountdown`, `:742`; the toast, `:5622`) and its undo, which puts each thread back in its section and its place and restores its wake time (`undoThreadActions` and `restoreThreadPlacement`, `ui/src/thread-actions.js:13-40`, `:97-101`); `undoThreadAction`, Mod+Z, outside text fields (`ui/src/keybindings.js:40`).
- **Rules:**
  - Undo runs once, however it is pressed; the countdown's seconds are not read out to a screen reader each second.
  - Undo of an Archive sends `thread/unarchive`; undo of a move sends `thread/section/move` back, and the wake time is written back as it was.
  - The toast never covers the composer's Send button.
- **Checks:**
  - a. Given a thread pinned, then the toast reads "Thread pinned" with Undo and counts from 5; after 5 s it is gone.
  - b. Given the toast showing, when the person presses Ctrl+Z with the keyboard in the sidebar, then the thread is back in its section and the toast goes.
  - c. Given a toast at 2 s left, when the person archives another thread, then the toast reads "Thread archived" and counts from 5.
  - d. Given an Undo the server refuses, then the toast says it could not put the thread back, naming it, with the reason, and the thread stays where it is.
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
- **Checks:**
  - a. Given `thread/section/move` scripted to fail with "Thread not found", when the person pins a thread, then the line reads "Could not pin" with its title, then "Thread not found", and the row stays in its section.
  - b. Given the socket down, when the person picks Archive, then nothing is sent and the line says the connection is down; when the person picks Delete, the same line shows and no dialog opens.
  - c. Given a failure shown, when the person pins another thread and that works, then the line goes.
- **Test hooks:** `data-tb="sidebar.failure"` with `data-tb-action`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:214-220`, `:299`; `ui/src/thread-actions.js:102-108`; LEDGER-THREAD-11, LEDGER-THREAD-12, LEDGER-THREAD-34, LEDGER-THREAD-35.

## Searching and empty states

### SIDEBAR-SEARCH-01 Searching the list

- **Milestone:** M1 (titles and project names), M4 (the words of the conversations, in the palette, 08-palette-and-find).
- **What the person sees:** typing in "Search threads" narrows the list, as each key is typed, to the threads whose title or project name holds every word typed, case aside, in the list's order and sections; sections with no match do not show, and folded sections open while the search lasts. With no match, the list reads "No matching threads". A clear button in the field, or Escape in the field, clears the search and keeps the keyboard there. Ctrl+Shift+F puts the keyboard in the field with its text selected.
- **States:** no search / searching (matches) / no match.
- **Data:** the records the list holds (SIDEBAR-LIST-01): the title, and the project's name (SIDEBAR-ROW-01); the classic matches a thread's title and its project's name, never the folders around the project (`ui/src/thread-message-search.js`; LEDGER-THREAD-83), and keeps the list's order (LEDGER-THREAD-87); `projectSearch`, Mod+Shift+F, which focuses the sidebar's search (`ui/src/keybindings.js:32`; `ui/src/components/ThreadSidebar.jsx:245-249`); the classic's field (`:285-296`).
- **Rules:**
  - The search asks the server for nothing: the list holds every thread, so it filters those, and the first search after the window opens works as later ones do.
  - The words match the title and the project's name only, not a folder above the project.
  - A search is the window's own: it is not kept after a reload.
  - A thread whose record changes during a search stays or goes by the same words.
- **Checks:**
  - a. Given threads "Fix the parser's offsets" in project "parser" and "Release notes" in project "docs" at `H:/work/parser-docs`, when the person types "parser", then only the first shows.
  - b. Given a search with no match, then the list reads "No matching threads".
  - c. Given a search typed, when the person presses Escape in the field, then the whole list is back and the keyboard is in the field.
  - d. Given the keyboard in the conversation, when the person presses Ctrl+Shift+F, then the field has the keyboard with its text selected.
- **Test hooks:** `data-tb="sidebar.search"`, `data-tb="sidebar.searchClear"`, `data-tb="sidebar.noMatch"`.
- **Sources:** `ui/src/components/ThreadSidebar.jsx:245-249`, `:285-296`; `ui/src/thread-message-search.js`; `ui/src/keybindings.js:32`; LEDGER-THREAD-8, LEDGER-THREAD-83, LEDGER-THREAD-87, LEDGER-PERF-12.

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

- **M4:** Move up and Move down, and a section in the order a person gave it, which needs the place in the feed's record (a 15-wire change then); Copy branch and Copy path, which need the thread's own folder and branch in the record; bulk actions; dragging a thread to another section; a snooze with no end; the All threads page with archived threads (08-palette-and-find); the classic footer's other destinations as their surfaces come.

## The ledger's sidebar and project rows of M1

Every row of `ledger.md` in the sidebar and threads area (THREAD) and in the projects area (PROJ) with milestone M1, and the item or chapter that carries it. A row whose behaviour the new UI changes is marked restated, with the rule that carries it now. A row that waits for a surface of a later milestone says so: those rows go to that milestone in the ledger's upkeep. Rows marked (server) in the ledger are the server's; the sidebar shows what the server reports of them and nothing more.

| Ledger row | Carried by |
|---|---|
| LEDGER-THREAD-1 | SIDEBAR-ROW-01, SIDEBAR-NEW-01 (the record's title is the first message until the thread has a name) |
| LEDGER-THREAD-2 | SIDEBAR-EMPTY-01, restated: the feed needs no harness, so the list loads from Trebell's store whatever the harness is doing, and says it is loading only until the feed answers |
| LEDGER-THREAD-3 | SIDEBAR-NEW-01 (listed once); its approvals are REQUEST-APPROVAL-01's |
| LEDGER-THREAD-4 | SIDEBAR-LIST-01, SIDEBAR-OPEN-01 (opening is not activity) |
| LEDGER-THREAD-5 | Waits for Move up and Move down, M4 (see Later) |
| LEDGER-THREAD-6 | Waits for Move up and Move down, M4 |
| LEDGER-THREAD-7 | Waits for Move up and Move down, M4; the order a search and an Undo keep is SIDEBAR-SEARCH-01's and SIDEBAR-UNDO-01's |
| LEDGER-THREAD-8 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-9 | SIDEBAR-DELETE-01 |
| LEDGER-THREAD-10 | SIDEBAR-MENU-01, COMPONENT-PRESS-01 |
| LEDGER-THREAD-11 | SIDEBAR-FAIL-01, restated: with the connection to Trebell's server down, an action says so and sends nothing, and Delete says so before it asks |
| LEDGER-THREAD-12 | SIDEBAR-FAIL-01, SIDEBAR-UNDO-01 |
| LEDGER-THREAD-13 | SIDEBAR-UNDO-01 |
| LEDGER-THREAD-14 | SIDEBAR-LIST-01, SIDEBAR-KEYS-01 |
| LEDGER-THREAD-15 | SIDEBAR-LIST-01, restated: the list holds every stored thread from the feed, which reads Trebell's catalog whatever harness runs; the All threads page is M4's |
| LEDGER-THREAD-16 | SIDEBAR-EMPTY-01, restated: a feed read that fails says so with Retry |
| LEDGER-THREAD-17 | SIDEBAR-LIST-01, restated: the window reads every page of the feed, so there is no Load older threads; threads of another environment come with M4's environments |
| LEDGER-THREAD-18 | SIDEBAR-LIST-01, restated as LEDGER-THREAD-17 |
| LEDGER-THREAD-19 | SIDEBAR-EMPTY-01 (Retry reads once a press), COMPONENT-PRESS-01 |
| LEDGER-THREAD-20 | SIDEBAR-OPEN-01 (the open reads the whole stored thread) |
| LEDGER-THREAD-21 | SIDEBAR-OPEN-01, LAYOUT-LOADING-01 |
| LEDGER-THREAD-22 | SIDEBAR-OPEN-01, LAYOUT-LOADING-01, restated: a thread that fails to open says so in the lane with Retry, its row keeps its place, and the composer is that thread's own |
| LEDGER-THREAD-23 | SIDEBAR-OPEN-01 |
| LEDGER-THREAD-24 | SIDEBAR-NEW-01, LAYOUT-FOCUS-01 |
| LEDGER-THREAD-25 | KEYS-TABLE-01, restated: the thread commands act on the thread the header names, also while it opens, so Stop, Settle and Pin act on the thread being opened where the classic ignored them until the open ended; previous and next step from it, as before |
| LEDGER-THREAD-26 | SIDEBAR-OPEN-01 (the last thing asked for wins); pages come in M3 and M4 |
| LEDGER-THREAD-27 | SIDEBAR-ARCHIVE-01 |
| LEDGER-THREAD-28 | SIDEBAR-OPEN-01, restated: the thread left keeps its draft, its place and its requests, and nothing of it acts on the thread opened; its find bar, goal and review are M4's |
| LEDGER-THREAD-29 | CONV-SYNC-03 (a turn that starts or ends while the thread opens shows once, as it is) |
| LEDGER-THREAD-30 | LAYOUT-HEADER-01 (the project's name from the feed's record); a project removed on Projects waits for the Projects page, M4 |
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
| LEDGER-THREAD-80 | SIDEBAR-LIST-01, restated: in M1 a section reads by activity; a place a person gives waits for Move, M4 |
| LEDGER-THREAD-81 | SIDEBAR-LIST-01 (each thread once, a repeated cursor stops the read) |
| LEDGER-THREAD-82 | SIDEBAR-NEW-01; one-shot Git text threads are left out of the feed by the server (WIRE-FEED-01) |
| LEDGER-THREAD-83 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-84 | Waits for Move up and Move down, M4 |
| LEDGER-THREAD-85 | Waits for Move up and Move down, M4 |
| LEDGER-THREAD-86 | SIDEBAR-UNDO-01 (Undo puts a thread back in its section); its place among threads a person ordered waits for Move, M4 |
| LEDGER-THREAD-87 | SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-89 | Waits for Copy branch and Copy path, M4 |
| LEDGER-THREAD-90 | SIDEBAR-STATUS-01, restated: a thread's run comes from the server's record, never from the window's own state |
| LEDGER-THREAD-91 | SIDEBAR-LIST-01 |
| LEDGER-THREAD-93 | 15-wire, restated: the server keeps a submission's outcome (WIRE-SUBMIT-05) and a Stop's state (WIRE-PHASE-02), so the new UI keeps no notes of a thread to end with it |
| LEDGER-THREAD-94 | SIDEBAR-ROW-01, PRIN-VOICE-02 |
| LEDGER-THREAD-95 | SIDEBAR-ROW-01 (a project's name, else its folder's own name) |
| LEDGER-THREAD-96 | SIDEBAR-ROW-01, restated: the row is one line; its section is its heading, the age ends the line, and "General chat" and the full date are in its tooltip |
| LEDGER-THREAD-97 | SIDEBAR-MENU-01, SIDEBAR-SNOOZE-01 |
| LEDGER-THREAD-99 | SIDEBAR-MENU-01 (Copy ID); Copy branch and Copy path wait for M4 |
| LEDGER-THREAD-101 | SIDEBAR-EMPTY-01, SIDEBAR-SEARCH-01 |
| LEDGER-THREAD-102 | SIDEBAR-LIST-01 |
| LEDGER-THREAD-103 | SIDEBAR-FOOTER-01, restated: M1's footer offers Settings and Usage; Agents and Tools come with their surfaces |
| LEDGER-THREAD-104 | SIDEBAR-FOOTER-01 (in M1 the button opens LAYOUT-MODAL-01's dialog) |
| LEDGER-THREAD-106 | LAYOUT-HEADER-01, restated: the header names the project, or "General chat"; the branch button waits for the Git tab, M4 |
| LEDGER-THREAD-107 | SIDEBAR-ROW-01, SIDEBAR-STATUS-01, restated: the model a turn ran shows on its working and fold lines (CONV-LIVE-01), not on the row |
| LEDGER-THREAD-108 | SIDEBAR-MENU-01 |
| LEDGER-THREAD-110 | SIDEBAR-EMPTY-01, restated as LEDGER-THREAD-2 |
| LEDGER-THREAD-111 | SIDEBAR-TOP-01 (Search or jump to); the mark's way back from a page waits for the pages, M4 |
| LEDGER-THREAD-112 | SIDEBAR-FOOTER-01, restated: each destination comes with its surface |
| LEDGER-THREAD-113 | SIDEBAR-FOOTER-01 |
| LEDGER-THREAD-114 | LAYOUT-HEADER-01, restated: a General chat's header reads "General chat"; choosing a project for it is not offered |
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
| LEDGER-PROJ-2 | Waits for the Projects page, M4 (LAYOUT-SHELL-01) |
| LEDGER-PROJ-3 | Waits for the Projects page, M4 |
| LEDGER-PROJ-4 | Waits for the Projects page, M4 |
| LEDGER-PROJ-5 | Waits for the Projects page, M4 |
| LEDGER-PROJ-6 | Waits for the Projects page, M4 |
| LEDGER-PROJ-7 | Waits for the Projects page, M4; the palette lists the projects as the server has them (PALETTE-LIST-01) |
| LEDGER-PROJ-8 | Waits for the Projects page, M4 |
| LEDGER-PROJ-9 | LAYOUT-START-01 (its picker says it is loading or could not load the projects), PALETTE-LIST-01 |
| LEDGER-PROJ-10 | Waits for the Projects page, M4 (cloning) |
| LEDGER-PROJ-11 | Waits for the Projects page, M4 (cloning) |
| LEDGER-PROJ-12 | Waits for the Projects page, M4 (cloning) |
| LEDGER-PROJ-13 | Waits for the Projects page, M4 |
| LEDGER-PROJ-14 | Waits for the Projects page, M4 |
| LEDGER-PROJ-15 | Waits for the Projects page, M4 |
| LEDGER-PROJ-16 | Waits for the Projects page, M4 |
| LEDGER-PROJ-17 | Waits for the Projects page, M4; in M1 a General chat's folder is the submit's to start (LAYOUT-START-01) |
| LEDGER-PROJ-18 | COMPOSER-PICKS-01 (picks made while Trebell starts stay); the light and dark switch is KEYS-TABLE-01's `cycleAppearance` and PALETTE-LIST-01's |
| LEDGER-PROJ-19 | Waits for the Projects page, M4 |
| LEDGER-PROJ-20 | LAYOUT-START-01, WIRE-SUBMIT-04 (a General chat whose send fails keeps the draft and says why) |
| LEDGER-PROJ-21 | Waits for the Projects page, M4: in M1 the header's project name opens nothing |
| LEDGER-PROJ-52 | Waits for the Projects page, M4 |
| LEDGER-PROJ-53 | Waits for the Projects page, M4 |
| LEDGER-PROJ-54 | Waits for the Projects page, M4 |
| LEDGER-PROJ-55 | Waits for the Projects page, M4 |
