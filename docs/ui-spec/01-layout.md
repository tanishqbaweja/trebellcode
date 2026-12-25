# 01 Layout

The window's regions and their sizes, how they resize and give way in a narrow window, where the keyboard goes, what each region shows while empty or loading, the screens that are not a thread (Home, the start screen, Settings and Usage), and the screens for when something breaks.

**Changelog.**

- 2026-12-25 (M4-spec): LAYOUT-TERMINAL-01: the drawer holds the terminals of the shown thread, also those of a project on the start screen; when it is not there; what it does with the panel at full width. LAYOUT-FOCUS-01: the drawer, a page, the row of what is open, Settings and the small notices as places of the keyboard, and their order. LAYOUT-SHELL-01: the window's least size from step 4 on, the address of a window of a single thread, and one that opens nothing of what was open. LAYOUT-NARROW-01: the desktop window as small as 480 by 480 px. LAYOUT-HEADER-01: Bring it back, and Leave the whole screen. LAYOUT-NOTICES-01: a computer that runs low in its words, a graphics driver that fails and an update that did not go in. LAYOUT-ERROR-01: a fourth button once the screen came back right away. Reason: 07-terminal, 12-desktop, 13-keyboard-and-focus, 23-recovery.
- 2026-12-25 (M4-spec): New: LAYOUT-PAGES-01, the pages of the main column with their addresses, the way back and the keyboard. LAYOUT-SHELL-01: six pages in place of two, and their addresses. LAYOUT-HEADER-01: Back and Forward while the sidebar is hidden, a menu at the project's name and one at the title, the branch, the project's action, and More where they do not fit. LAYOUT-NOTICES-01: a clone the shown draft or thread waits for, and a computer that runs low. LAYOUT-START-01: the picker finds and shows favourites, icons, other environments, a new project and a clone; the card of several models; where a new thread works. Lines of what M4 adds are as of `e903109f`. Reason: 24-projects, 02-sidebar, 22-work, 20-git.
- 2026-12-25 (M4-spec): LAYOUT-PANEL-01: seven tabs in place of nine, in a new order (Overview, Diff, Files, Git, Browser, Work, Log), and Terminal while it holds one; which tab shows is kept for each thread. LAYOUT-EMPTY-01: with no thread open the panel is about the project picked on the start screen. LAYOUT-NARROW-01: under 520 px of window width the panel takes the whole width. LAYOUT-SIZE-01 and LAYOUT-RESIZE-01: a border inside the panel, between a list and what is opened from it. LAYOUT-SHELL-01: the small live picture of a page an agent works in is one more overlay. LAYOUT-HEADER-01: the panel's button says that a page is recorded. LAYOUT-FOCUS-01: the keyboard in a page of Browser. Reason: 06-right-panel (PANEL-TABS-01, PANEL-MEMORY-01, PANEL-ROOM-01), 21-browser (BROWSER-TAB-01, BROWSER-AGENT-01, BROWSER-PICTURES-01).
- 2026-12-25 (S3-4): LAYOUT-NOTICES-01: the notice of Trebell Native's key is about the provider the shown draft or thread runs on, whichever harness is the app's default, and leads to that provider's key.
- 2026-12-25 (S3-1): LAYOUT-NOTICES-01: a harness that is not ready is told of once, by the composer where one shows, and one that is switched off not at all.
- 2026-12-24 (M3-spec): LAYOUT-MODAL-01: Settings and Usage are windows of the new UI, whose insides are 09-settings' and 10-usage's; Escape takes one thing away at a time before it closes one, and the two are never open together. LAYOUT-NOTICES-01 gains a setting that could not be saved and a slow action that failed, both out of sight, says where every action leads, tells of a version as soon as it is out, says why a harness is not ready in the new UI's words, has three actions for an MCP server that needs a sign-in, and tells of Trebell Native's key by the provider the shown composer sends to; the budget's notice waits for the owner. LAYOUT-SHELL-01, LAYOUT-HEADER-01 and LAYOUT-HOME-01: Home is Welcome until the first run was finished, and Welcome has an address of its own. LAYOUT-START-01: three suggestions under an empty draft, a line when a thread starts on the second choice because a plan is used up, and a typed path is checked before it becomes a project. LAYOUT-PANEL-01 and LAYOUT-EMPTY-01: Overview holds the servers and skills of a thread, and of a draft. Reason: 09-settings, 10-usage, 11-welcome, 17-harnesses, 18-connections and 19-providers.
- 2026-12-24 (S2-codex): LAYOUT-NOTICES-01: words about the app's harness show only while the shown composer sends to it.
- 2026-12-24 (S2-sends): LAYOUT-START-01 gains the harness picker and shows the message on its way when a harness takes time to start. LAYOUT-EMPTY-01 loses the note for a harness that is not Native, since Home always offers a new thread.
- 2026-12-25 (S2-claude): LAYOUT-HEADER-01: a Claude Code thread has the same name in Claude Code's own list.
- 2026-12-24 (M1-LEDGER): LAYOUT-HEADER-01: a rename that did not go says so beside the title, with why (check e). New: LAYOUT-ERROR-03, a part whose code cannot load says so in its own place. Until now it took the whole window to the error screen. Reason: LEDGER-PERF-7.
- 2026-12-21 (M1 integration): LAYOUT-ERROR-02 distinguishes a slow harness from an unreachable server. LAYOUT-NOTICES-01 covers a later setup read failing without losing the draft.

- 2026-12-14 (R1-4): LAYOUT-START-01's project picker says it is loading the projects until they come, and that it could not load them, with the reason and Retry, when the read fails; it shows the no-projects state only for a list it has read. Reason: LEDGER-PROJ-9, which 02-sidebar's coverage table gives to this item.
- First written for `spec-M1-1`.

## The shell

### LAYOUT-SHELL-01 The window's regions

- **Milestone:** M1 (sidebar, header, notices lane, conversation lane, docked composer, right panel frame), M4 (terminal drawer; the pages of the main column).
- **What the person sees:** one window, in three columns:

  ```
  +-----------+------------------------------------------+---------------+
  | Sidebar   | Header                                   | Right panel   |
  |           +------------------------------------------+ (tabs)        |
  |           | Notices lane                             |               |
  |           | Conversation lane (centred)              |               |
  |           |                                          |               |
  |           | Composer (docked at the lane's foot)     |               |
  |           | Terminal drawer (when open)              |               |
  +-----------+------------------------------------------+---------------+
  ```

  The middle column is the main column. Settings and Usage open over it all as large modals (LAYOUT-MODAL-01); from M4, six pages can take the place of the main column's content (LAYOUT-PAGES-01); the palette and the find bar are overlays (08-palette-and-find).
- **States:** sidebar shown, hidden, or open over the page (LAYOUT-NARROW-01) / right panel closed, docked, maximized or overlay / terminal drawer closed or open (M4) / the main column showing a thread, a draft (LAYOUT-START-01), Welcome (M3, 11-welcome) or a page (M4).
- **Data:** the regions' sizes (LAYOUT-SIZE-01); the desktop window opens at 1600 by 980 and is never smaller than 1180 by 720 (`desktop/main.mjs:868-871`), with no frame of its own (`:872`). From M4 it opens as it was left and gets as small as 480 by 480 (DESKTOP-WINDOW-01).
- **Rules:**
  - Regions never overlap. Only overlays may cover another region: menus, pickers, the palette, modals, toasts, the right panel's overlay in a narrow window and, from M4, the small live picture of a page an agent works in (BROWSER-AGENT-01).
  - The conversation's last row is never under the composer.
  - The page never scrolls as a whole: each region scrolls inside itself.
  - A region that hides keeps its state (its tab, its scroll) for when it shows again.
  - The page's address names its screen: `/next/` is Home, `/next/thread/<thread id>` a thread, from M3 `/next/welcome` Welcome opened again (WELCOME-AGAIN-01) and from M4 the addresses of LAYOUT-PAGES-01 and `/next/window/<thread id>`, a window of that thread alone with no sidebar and no pages (DESKTOP-WINDOWS-01), so a reload shows the same screen. `/next/?plain=1` opens Home and nothing of what was open (RECOVERY-WINDOW-01).
- **Checks:**
  - a. Given a 1600 by 980 window and a thread open with the right panel open, then the bounding boxes of the sidebar, header, notices lane, conversation lane, composer and right panel do not overlap, and the document's scroll width and height equal its client width and height.
  - b. Given a thread longer than the lane, when it is scrolled to its end, then the last row's bottom is above the composer's top.
  - c. Given the right panel open on a tab scrolled halfway, when it is closed and opened again, then the same tab shows at the same scroll.
  - d. Given a thread open, when the page reloads, then the same thread shows.
- **Test hooks:** `data-tb="layout.shell"`, `data-tb="layout.sidebar"`, `data-tb="layout.header"`, `data-tb="layout.notices"`, `data-tb="layout.lane"`, `data-tb="layout.composer"`, `data-tb="layout.panel"` (with `data-tb-state="closed|docked|maximized|overlay"`), `data-tb="layout.terminal"`.
- **Sources:** `ui/src/App.jsx:5522-5653` (the classic's shell); `desktop/main.mjs:868-872`; LEDGER-PANEL-126.

### LAYOUT-SIZE-01 Sizes and limits

- **Milestone:** M1 (sidebar, right panel), M4 (terminal drawer, the list inside the panel).
- **What the person sees:** each region keeps the size the person last gave it, within its limits. In a window too small for that size the region shows smaller, and it gets its size back when the window grows.

  | Region | Default | Smallest | Largest |
  |---|---|---|---|
  | Sidebar, width | 264 px | 210 px | 420 px, and never more than the window's width less 620 px |
  | Right panel, docked width | 440 px | 340 px | 820 px, and never more than the window's width less the sidebar's column and 400 px, unless that is under 340 px |
  | A list inside the panel, beside what is opened from it (M4, PANEL-ROOM-01), width | 240 px | 160 px | what leaves 320 px for the opened thing |
  | Terminal drawer, height | 330 px | 190 px | 620 px, and never more than the window's height less the room the header and a composer with one line of draft need |
  | Main column, width | the rest | 400 px, or less where the docked panel's smallest width leaves less: the panel's smallest width comes first | the rest |

- **States:** the stored size / the shown size, which is smaller in a small window.
- **Data:** the classic's defaults, limits and clamping (`ui/src/layout-preferences.js:1-21`); the panel's largest width in a window, never under its smallest, so the main column gives way below 400 px (`ui/src/App.jsx:1818-1821`), the sidebar's (`:1827-1829`), the terminal's (`:1794-1795`); the new UI's own storage key (WIRE-COEXIST-01).
- **Rules:**
  - Sizes are kept in the browser under the new UI's own key (`trebell-next:layout`), never in the classic's `trebell-layout-v1` (`ui/src/App.jsx:1472`, `:1786`).
  - A stored size that is not a number takes its default; one outside its limits is brought within them.
  - The shown size is the stored size or the largest the window allows, whichever is smaller.
  - Where the docked panel at its smallest width and a 400 px main column do not both fit (a window 901 to 963 px wide, with its 224 px sidebar column, or 1121 to 1159 px wide with a 420 px sidebar), the panel keeps its 340 px and the main column takes what is left, as the classic does.
  - A key or pull that leaves a region at the size it shows keeps the stored size, so a larger window shows it again (LEDGER-PANEL-132, LEDGER-TERM-11).
- **Checks:**
  - a. Given nothing stored, when the new UI opens, then the sidebar is 264 px wide, the right panel 440 px when opened and the terminal drawer 330 px when opened (M4).
  - b. Given a stored sidebar width of 500, then the sidebar is 420 px wide.
  - c. Given a stored panel width of 820, the sidebar at 264 px and a 1280 px wide window, when the panel opens, then it is 616 px wide; when the window grows to 1600 px, it is 820 px wide.
  - d. Given a stored sidebar width of "wide", then the sidebar is 264 px wide.
  - e. Given a 940 px window, the sidebar's column at 224 px (LAYOUT-NARROW-01), when the panel opens docked, then it is 340 px wide and the main column 376 px.
- **Test hooks:** `data-tb="layout.resizer"` with `data-tb-pane="sidebar|panel|terminal|list"` and its `aria-valuenow`.
- **Sources:** `ui/src/layout-preferences.js:1-21`; `ui/src/App.jsx:1786-1831`; LEDGER-PANEL-132, LEDGER-TERM-11.

### LAYOUT-RESIZE-01 Resizing

- **Milestone:** M1 (sidebar, right panel), M4 (terminal drawer, the list inside the panel and inside a page).
- **What the person sees:** a handle on the sidebar's right edge, on the docked right panel's left edge and on the terminal drawer's top edge. Pulling a handle moves its edge, within the limits. A handle also takes the keyboard: the arrow keys move it 16 px, 64 px with Shift, and Home and End take the region to its smallest and largest. Pulling the sidebar's edge left past half its smallest width hides the sidebar; Ctrl+B, or the header's sidebar button, shows it again at its stored width.
- **States:** idle / pulled / keyboard on the handle / sidebar hidden by a pull.
- **Data:** the classic's keyboard and pointer resizing (`ui/src/App.jsx:1835-1861`); `sidebarToggle`, Ctrl+B (`ui/src/keybindings.js:6`).
- **Rules:**
  - A handle shows only where it moves something: there is none on a sidebar whose width the narrow-window rules fix, and none on the right panel when it is maximized or an overlay (LEDGER-PANEL-130).
  - While a handle is pulled, no text is selected and the conversation keeps the row being read in its place (LEDGER-CONV-134).
  - The size is stored when the pull ends, not on every move.
  - A handle is a separator with its smallest, largest and present values (`aria-valuemin`, `aria-valuemax`, `aria-valuenow`).
  - A sidebar hidden by a pull keeps the width it had before the pull.
  - From M4 the border between a list in the right panel and what is opened from it is such a handle too, wherever both stand side by side, also with the panel maximized or an overlay (PANEL-ROOM-01), and so on a page of the main column (LAYOUT-PAGES-01).
- **Checks:**
  - a. Given the sidebar at 264 px, when its handle is pulled 40 px right and let go, then it is 304 px wide and 304 is stored.
  - b. Given the keyboard on the sidebar's handle at 264 px, when the person presses ArrowRight and then Shift+ArrowRight, then the sidebar is 280 px and then 344 px wide.
  - c. Given the keyboard on the panel's handle, when the person presses End, then the panel takes the largest width the window allows.
  - d. Given the sidebar at 210 px, when its handle is pulled to 90 px from the sidebar's left edge and let go, then the sidebar hides; when the person presses Ctrl+B, it shows at 210 px.
  - e. Given a 1000 px wide window, then the sidebar has no handle.
- **Test hooks:** `data-tb="layout.resizer"` with `data-tb-pane`.
- **Sources:** `ui/src/App.jsx:1835-1861`; LEDGER-PANEL-130, LEDGER-PANEL-132, LEDGER-CONV-134.

### LAYOUT-NARROW-01 Narrow windows

- **Milestone:** M1 (the rules), M4 (the desktop window as small as 480 by 480 px), M5 (fit at every width and zoom).
- **What the person sees:** until M4 the desktop window is never narrower than 1180 px, but a browser tab can be; from M4 the desktop window goes down to 480 by 480 px as well (DESKTOP-WINDOW-01). As the window narrows:
  - at 1120 px and below, the sidebar's column is 224 px wide, with no handle;
  - at 900 px and below, the sidebar's column is 196 px wide, and the right panel opens as an overlay over the main column, as wide as 82% of the window up to 520 px, with a scrim behind it; Escape or a press on the scrim closes it. In a window under 520 px it takes the whole width (M4);
  - below 820 px (819 px and narrower), the sidebar starts hidden; opened, it covers the page, and it closes once a thread, the draft or a page is picked in it.

  A sidebar the person hid stays hidden when the window widens again; one the narrow window hid comes back once the window is 820 px wide or wider. The three widths are layout tokens with these values to start.
- **States:** wide (over 1120 px) / medium (901 to 1120 px) / narrow (820 to 900 px) / smallest (under 820 px).
- **Data:** the classic's breakpoints: the sidebar hides only below 820 px (`sidebarAutoCollapses`, `ui/src/sidebar-layout.js:6-9`), and the 1120 px and 900 px rules are `max-width` queries, which hold at their own width (`ui/src/workspace-overlay.css:355`, `:363`; `ui/src/App.jsx:1804-1824`).
- **Rules:**
  - The page never scrolls sideways.
  - The overlay panel gives the keyboard to its tab when it opens, and Escape closes the overlay only (LEDGER-PANEL-129, LEDGER-PANEL-131).
  - The breakpoints are tested as the browser lays out. The 1120 px and 900 px rules hold at their own width: a window exactly 1120 px or 900 px wide takes the narrower rule. The sidebar hides only below 820 px, so at exactly 820 px it shows.
- **Checks:**
  - a. Given a 1280 px window, then the sidebar has its stored width and a handle, and the panel opens docked.
  - b. Given a 1000 px window, then the sidebar's column is 224 px with no handle and the panel opens docked, at most 376 px wide.
  - c. Given an 880 px window, when the panel opens, then it is a 520 px overlay with a scrim, and Escape closes it.
  - d. Given a 760 px window, when the new UI opens, then the sidebar is hidden; Ctrl+B opens it over the page, and picking a thread in it closes it.
  - e. Given a 1280 px window where the person hid the sidebar, when the window goes to 760 px and back to 1280 px, then the sidebar is still hidden.
  - f. Given each of the widths above, then the document's scroll width equals its client width.
  - g. Given an 820 px window, when the new UI opens, then the sidebar shows docked in its 196 px column; given an 819 px window, it starts hidden.
  - h. Given a 900 px window, when the panel opens, then it is an overlay; given 901 px, it opens docked. Given a 1120 px window, the sidebar's column is 224 px; given 1121 px, the sidebar has its stored width.
  - i. (M4) Given the desktop window at 480 by 480 px with a thread open, then the header, the last rows of the conversation and the message box with one line show whole, and the page scrolls in no direction; given it wider again, then all is as it was.
- **Test hooks:** `data-tb="layout.sidebar"` with `data-tb-state="docked|hidden|over"`; `data-tb="layout.panel"` with `data-tb-state="overlay"`; `data-tb="layout.scrim"`.
- **Sources:** `ui/src/sidebar-layout.js:1-9`; `ui/src/App.jsx:1804-1824`; `ui/src/workspace-overlay.css:355-372`; LEDGER-THREAD-53, LEDGER-THREAD-75, LEDGER-PANEL-129, LEDGER-PANEL-131.

## The regions

### LAYOUT-HEADER-01 The header

- **Milestone:** M1 (the project and title, rename, the panel button, the window controls), M4 (Back and Forward, the two menus, the branch, the project's action, the terminal button, More).
- **What the person sees:** one row across the main column. On the left: the sidebar button while the sidebar is hidden, the project's name ("General chat" for a thread with no project), then the thread's title. Pressing the title renames it in place: Enter saves, Escape leaves it as it was. On the right: the right panel button (Mod+Alt+B), the terminal button for a thread in a project (M4), and in the desktop app the window's controls, Minimize, Maximize (Restore while the window is maximized) and Close. The header's empty space drags the frameless desktop window, and a double click on it maximizes or restores the window.

  **From M4** it holds, from the left:

  | Part | It is there | A press |
  |---|---|---|
  | Show the sidebar, Back, Forward | while the sidebar is hidden; else Back and Forward stand in its top (SIDEBAR-TOP-01) | KEYS-BACK-01 has the last two |
  | The project, its icon and its name, or "General chat" | always | opens its menu (PROJECT-MENU-01) |
  | The title | always; "New thread" for a draft | renames the thread in place |
  | A small arrow behind the title | for a thread | opens the thread's menu, the same as at its row (SIDEBAR-MENU-01) |
  | The branch, `fix-offsets`, or "On no branch" | for a folder with Git, once it is known | opens Git in the panel (GIT-TAB-01) |

  and at the right:

  | Part | It is there | A press |
  |---|---|---|
  | The project's action, with its Stop, and an arrow that lists the others | in a project that has any | TERMINAL-ACTIONS-01 |
  | The terminal | in a project | opens and closes the drawer (LAYOUT-TERMINAL-01) |
  | The panel | always, on a page only while something of it is in the panel (LAYOUT-PAGES-01) | opens and closes the panel |
  | Bring it back | in a window of a single thread (DESKTOP-WINDOWS-01) | shows the thread in the main window again and closes this one |
  | The window's controls | in the desktop app | as before; the middle one reads "Leave the whole screen" while the window fills it (DESKTOP-WINDOW-01) |

  Where they do not all fit, the title gives way first, down to 160 px. Then the branch goes into a menu of three dots, More, then the action, then the terminal; the project's name gives way to its icon last. On a page the header holds the page's name in the place of all that stands at the left but the first row.
- **States:** a thread / a draft (the title reads "New thread") / Welcome (M3: the title reads "Welcome", without a project's name, and cannot be renamed) / from M4 a page / renaming / in the desktop app or in a browser tab / window maximized or not / from M4 all in the row, or some in More.
- **Data:** from M4 the branch of the folder's watch (`git.branch`, FILES-LIVE-01) and the project's record (S4-95); the thread's title and project from the feed (WIRE-FEED-03); a rename (`thread/name/set`, `src/agent-relay.mjs:2400`); the window controls and their maximized state (`desktop/preload.cjs:10-19`, sent as the window changes, `desktop/main.mjs:912`); `rightPanelToggle`, Mod+Alt+B (`ui/src/keybindings.js:23`), `terminal`, Ctrl+Shift+T (`:15`).
- **Rules:**
  - A title that does not fit ends with an ellipsis and shows whole in its tooltip; it never wraps.
  - The window controls are named Minimize, Maximize and Close, and Maximize reads Restore while the window is maximized (LEDGER-DESK-3).
  - Buttons in the header are not part of the drag region.
  - A rename to an empty title keeps the old title.
  - From M4 leaving the title's field for something else in the window saves what was typed, as everywhere a name is changed (SIDEBAR-MENU-01); until then it counts as Escape.
  - A Claude Code thread has the same name in Claude Code's own list in a terminal, whichever of the two it was given in last (WIRE-CLAUDE-02).
  - A rename the server refuses, or one made while the connection is down, says so in one line beside the title, with the server's reason, and the title stays as it was (SIDEBAR-FAIL-01). The line goes with the next edit or a new title.
  - From M4 the panel's button has a dot while a page of Trebell's browser is recorded and the panel does not show that page. Its name then says so: "Show the right panel, recording" (`browser.record.toggle`, BROWSER-PICTURES-01).
  - From M4 the branch is that of the folder the thread works in, its worktree where it has one, and in a draft of the folder that is picked. Its tooltip has the folder and what is not committed, "H:/work/parser-offsets", "3 not committed". It keeps what it had while it is read again, and stays away while nothing is known.
  - From M4 a part in More does there what it does in the row, with its words beside it; a running action has its Stop beside it, and the menu stays open while a terminal comes up (LEDGER-THREAD-47, TERMINAL-ACTIONS-01). What is in More is worked out from the room there is, not from the window's width, and nothing jumps while the title is changed.
  - From M4 the classic header's other buttons are elsewhere: Review in Diff and the palette, the goal in Overview and Work, "Open in" in the project's menu and a file's, the pull request on the thread's row, in Overview and in Git, light and dark in Settings and the palette.
  - From M4 Tab goes through the row from the left; the title's arrow is a stop of its own, "Thread actions".
  - From M4 the header of a window of a single thread has neither the sidebar's button nor Back and Forward, and its project's name opens the project's menu as elsewhere; what that menu leads to opens in the main window (DESKTOP-WINDOWS-01).
- **Checks:**
  - a. Given a thread titled "Fix the parser" in the project "parser", then the header reads "parser" and then "Fix the parser".
  - b. Given the title pressed, when the person types "Fix offsets" and presses Enter, then `thread/name/set` is sent once with "Fix offsets", and the header reads it once the feed says so.
  - c. Given a rename under way, when the person presses Escape, then the title reads as before and nothing is sent.
  - d. Given the desktop window maximized, then the middle control reads Restore; in a browser tab there are no window controls.
  - e. Given a server that refuses `thread/name/set` with "Thread name store is read-only", when the person renames the thread, then the header says it could not rename the thread with that reason and still reads the old title; with the socket down it says the connection is down.
  - f. (M4) Given a thread of parser in a folder on `fix-offsets`, then the header reads parser, the title and `fix-offsets`; a press on the branch opens the panel on Git, one on parser the project's menu, one on the arrow the menu the row has; given a folder on no branch, then it reads "On no branch" (LEDGER-THREAD-106).
  - g. (M4) Given a main column of 420 px with an action and a branch, then the title has 160 px or more, More holds the branch, the action and the terminal, and nothing is cut off; given 1,000 px, then there is no More.
  - h. (M4) Given the sidebar hidden, then Back and Forward stand in the header; shown again, then only in the sidebar.
  - i. (M4) Given a General chat, then there is no branch, no action and no terminal.
- **Test hooks:** from M4 `data-tb="header.back"`, `data-tb="header.forward"`, `data-tb="header.titleMenu"`, `data-tb="header.branch"` with `data-tb-branch`, `data-tb="header.more"` with `data-tb-holds` (`branch`, `action`, `terminal`), `data-tb="header.moreItem"` with `data-tb-part`, `data-tb="header.page"` and those of TERMINAL-ACTIONS-01; `data-tb="header.project"`, `data-tb="header.title"`, `data-tb="header.titleEdit"`, `data-tb="header.renameFailed"`, `data-tb="header.panelToggle"` with `data-tb-recording` from M4, `data-tb="header.terminalToggle"`, `data-tb="header.window"` with `data-tb-control="minimize|maximize|close"`, from M4 also `leaveFullScreen`; from M4 `data-tb="header.bringBack"`.
- **Sources:** `ui/src/App.jsx:5533-5577` (the classic's header); `desktop/preload.cjs:10-19`; LEDGER-DESK-3, LEDGER-DESK-10.

### LAYOUT-NOTICES-01 The notices lane

- **Milestone:** M1 (connection, server version, Native's key, the harness not ready), M3 (an MCP sign-in, a setting that could not be saved, a slow action that failed, an update), M4 (a clone, a computer that runs low, a graphics driver that keeps failing, an update that did not go in).
- **What the person sees:** under the header and above the conversation, a lane of notices about the app or the open thread, one line each, with what happened and one action: the connection to Trebell's server is lost and being made again; the server speaks another version of the new UI's protocol, older or newer (WIRE-HELLO-01); Trebell Native has no usable key; the active harness is not ready; and from M3 an MCP server that needs a sign-in, a setting that could not be saved and a slow action that failed (each only while its row is out of sight), and an update that is out or ready. Two notices show at most; more fold into one line ("2 more") that opens them. The lane pushes the conversation down and never covers it; with no notices it takes no room.

  From M3 each of these leads to its place:

  | Notice | Its action | Leads to |
  |---|---|---|
  | Trebell Native has no usable key | Settings | `models.key`, at the provider it is about |
  | The harness is not ready | Settings | that harness's row, opened |
  | An MCP server needs a sign-in | Sign in, which signs in from the notice; Switch off, which switches that server off, with Undo; and Settings | that server in `connections.servers` |
  | "Could not save “Times”." | Open | that setting, with the failure under it |
  | "Not finished: Bringing in chats." | Open | the row of that action |
  | "80% of your budget for December is used." (waits for the owner with USAGE-BUDGET-01) | Open, and Dismiss | the budget in Usage |
  | "Trebell Code 2.2.0 is out." | What is new, and Dismiss | `about.update` |
  | "An update of Trebell Code is ready." | Restart to update | the question of SETTINGS-ABOUT-01 |
  | "Cloning parser, 42%", and "Could not clone parser." with why (M4) | Cancel; Retry | nowhere: the clone is stopped, or begins anew (PROJECT-CLONE-01) |
  | "Memory is nearly used up, 0.7 GB of 16 GB are free.", and the others of RECOVERY-ROOM-01 (M4) | Stop one, and Later; on a full disk "Delete 2 older copies, 4.8 GB" | the page Running (AGENTS-RUNNING-01) |
  | "This computer's graphics driver keeps failing. Trebell Code is drawn without it for now, which is slower." (M4) | Draw without it from the next start on, and Dismiss | nowhere: About says it from then on (RECOVERY-WINDOW-01) |
  | "Version 2.2.0 did not go in. You still have 2.1.6." (M4) | What happened, and Dismiss | `about.update` (DESKTOP-UPDATE-01) |
- **States:** empty / one or two notices / more than two, folded / a notice dismissed.
- **Data:** the socket's state (WIRE-SOCKET-01, WIRE-RESYNC-02); the hello's answer (WIRE-HELLO-01); `agentRuntimeReady`, `agentRuntimeStatus` and `providerReady` in `/api/bootstrap` (`src/gui-server.mjs:1501-1505`).
- **Rules:**
  - A notice goes away by itself once its cause ends (the connection is back, a key is added).
  - Only a notice with no end of its own can be dismissed, and it stays dismissed while the page is open; a new version's stays dismissed for that version, after a reload too (`trebell-next:update`).
  - Notices are ordered: the connection first, then the server's version, then setup, then a clone (M4), then what failed, from M4 the graphics and an update that did not go in among it, then a computer that runs low (M4), then the budget, then an update.
  - From M4 the notice of a clone is for the draft and the threads of its project alone: it shows while one of them does, and goes when the clone is done. On a page none shows, since the project's row there has it.
  - Native's key and a harness that is not ready are for a person who writes to that harness: they show only while the shown composer sends to it, whichever harness is the app's default, or no composer shows and that harness is the default. Native's key is that of the provider the shown draft or thread runs on, whose list of models says whether there is one (`ready`, `GET /api/models?harness=native&provider=`), and with no composer on screen that of the provider picked in Settings. Its action opens that provider's key (M3).
  - The notice of a harness that is not ready goes on with the sentence of its state (HARNESS-STATE-01), and the notice of a slow action that failed with the reason (M3). While the shown composer says the same in its note line, the notice does not say it again. There is none for a harness that is switched off (HARNESS-USE-01).
  - The notice of a failure goes once its setting or action was opened from it, once a later try worked, or when it is dismissed.
  - An MCP server that needs a sign-in is told of over the thread that went without it, once: the notice goes when the server is signed in or switched off, and with the next message sent without it (CONNECT-SIGNIN-01).
  - A failed refresh of the active harness or provider shows its own notice with Retry. It blocks a new message but leaves the loaded thread and draft in place.
  - The conversation keeps the row being read in its place when the lane changes.
  - From M4 a window of a single thread has the connection's notice and those of its own thread. What is about the app stands in the main window alone (DESKTOP-WINDOWS-01).
- **Checks:**
  - a. Given an open thread, when the socket drops, then within 1 s the lane shows the connection notice, and it goes once the socket is back.
  - b. Given three notices, then two show and a third line reads "1 more".
  - c. Given the person reading a row mid-thread, when a notice arrives, then that row stays where it was on screen.
  - d. Given a reconnected socket and no valid setup answer, then the notice offers Retry. Once a fresh setup succeeds the notice goes and the unsent draft is still there.
  - e. Given Trebell Native without a key, when the person picks Codex for a new thread, then the notice about the key goes, and it is back once they pick Native again.
  - f. (M4) Given a draft in a project that clones, then the notice has its share and Cancel; given a draft in another one, then it is not there; given the clone failed, then it says why and has Retry (LEDGER-PROJ-12).
- **Test hooks:** `data-tb="notices"`; `data-tb="notice"` with `data-tb-kind="connection|server-version|setup-unconfirmed|native-key|harness-not-ready|mcp-sign-in|save-failed|job-failed|budget|update"`, from M4 also `clone|room|graphics|update-failed`, `data-tb-what` on the room's (RECOVERY-ROOM-01), `data-tb-server` on an MCP server's and `data-tb-at="80|100"` on the budget's; `data-tb="notice.setupRetry"`, `data-tb="notice.signIn"`, `data-tb="notice.switchOff"`, `data-tb="notice.settings"`; `data-tb="notices.more"`.
- **Sources:** `src/gui-server.mjs:1486-1517`; LEDGER-REC-1, LEDGER-REC-5.

### LAYOUT-LANE-01 The conversation lane

- **Milestone:** M1 (the reading width), M3 (the width setting).
- **What the person sees:** the conversation is a column centred in the main column, a reading width wide (about 44 rem in the look of PRIN-LOOK-01), or as wide as the main column less 24 px on each side when that is less. From M3 the width setting offers Reading, Wide and Full, their values set by the tokens. The lane scrolls on its own; a wheel anywhere over the main column scrolls it, and its scrollbar sits at the main column's right edge. The composer docks at the lane's foot, as wide as the lane.
- **States:** Reading / Wide / Full.
- **Data:** the reading width token (U1-1); the width setting under the new UI's own settings key (WIRE-COEXIST-02).
- **Rules:**
  - The lane and the composer share their left and right edges.
  - A change of width keeps the row being read in its place (LEDGER-CONV-134).
  - The lane is as wide as the main column allows, less its margins. The main column is 400 px or wider except where the docked panel's smallest width leaves less (LAYOUT-SIZE-01), and the lane then narrows with it.
- **Checks:**
  - a. Given a 1600 px window, the sidebar at 264 px and the panel closed, then the lane is 44 rem wide and centred in the main column.
  - b. Given the panel opened at 440 px in that window, then the lane is still 44 rem wide and centred in the narrower main column.
  - c. Given the pointer over the main column beside the lane, when the person turns the wheel, then the lane scrolls.
- **Test hooks:** `data-tb="layout.lane"` with `data-tb-width="reading|wide|full"`.
- **Sources:** LEDGER-CONV-134, LEDGER-A11Y-7.

### LAYOUT-COMPOSER-01 The composer's place

- **Milestone:** M1.
- **What the person sees:** in a thread the composer sits at the foot of the conversation lane, docked: the conversation ends above it and never runs under it. It grows with the draft up to 40% of the main column's height, then scrolls inside itself. With the terminal drawer open (M4) it stays between the header and the drawer, 12 px above the drawer. In a new draft it sits in the middle of the main column instead (LAYOUT-START-01). What the composer holds is 04-composer's.
- **States:** docked / centred (the start screen) / grown (a draft of several lines) / at its tallest (scrolling inside).
- **Data:** the classic's composer grows from 40 px to 160 px of text and then scrolls inside itself (`ui/src/workspace-overlay.css:180`); the terminal drawer leaves the composer the room it measures (`composerRoom`, `ui/src/App.jsx:1794-1797`); the new UI's own limits (40% of the main column, the 12 px gap) are layout tokens (U1-1); the composer's content (04-composer); the terminal drawer's height (LAYOUT-SIZE-01).
- **Rules:**
  - The lane leaves room at its end for the composer's height and 12 px more, so its last row ends just above the composer.
  - When the composer grows, a view that was at the conversation's end stays at its end, and any other view keeps the row being read in its place.
- **Checks:**
  - a. Given a thread scrolled to its end, when the draft grows from 1 line to 6, then the last row stays wholly in view above the composer.
  - b. Given a 60-line draft, then the composer is 40% of the main column's height and its text scrolls inside it.
  - c. Given the terminal drawer at its tallest (M4), then the composer sits between the header and the drawer, 12 px above the drawer.
- **Test hooks:** `data-tb="layout.composer"` with `data-tb-state="docked|centred"`.
- **Sources:** LEDGER-CONV-10, LEDGER-TERM-12.

### LAYOUT-PANEL-01 The right panel

- **Milestone:** M1 (the panel's frame with its Overview tab), M4 (the other tabs and their content).
- **What the person sees:** a panel at the window's right edge with a row of tabs: Overview, Diff, Files, Git, Browser, Work and Log, and Terminal while it holds a terminal (PANEL-TABS-01). Overview comes first and shows the thread at a glance (PANEL-OVERVIEW-01); from M3 it holds the servers and skills the thread's agent gets (CONNECT-SCOPE-01). Under the tabs a second row holds what is open in the shown one, once something is (PANEL-OPEN-01). Docked, the panel sits beside the main column at its stored width. Maximized, it takes the main column's room as well, and the conversation waits behind it, as it was, until the panel is restored. In a narrow window it is an overlay (LAYOUT-NARROW-01). Mod+Alt+B shows and hides it; in the desktop app Mod+W closes it; its Maximize (Restore) and Close buttons end the tab row.
- **States:** closed / docked / maximized / overlay; the tab shown.
- **Data:** the classic's eight tabs (`ui/src/components/RightPanel.jsx:5-14`), of which Context and Runtime became Log, and Goal and Agents became Work; `rightPanelToggle`, `rightPanelClose` and `rightPanelMaximize` (`ui/src/keybindings.js:21`, `:23-24`).
- **Rules:**
  - A tab that is not built yet does not show: in M1 the row holds Overview alone.
  - A tab that cannot serve the open thread shows as off, with the reason in its tooltip.
  - Whether the panel is open, and whether it is docked or maximized, is kept per window in the new UI's own storage. Which tab it shows is kept with it, and from M4 for each thread (PANEL-MEMORY-01).
  - Opened from the keyboard, the panel gives the keyboard to its tab; closed, it gives the keyboard back to where it was.
- **Checks:**
  - a. Given the panel closed, when the person presses Mod+Alt+B, then it opens docked on Overview; pressed again, it closes.
  - b. Given the panel docked, when the person presses its Maximize, then it fills the main column's room as well and its button reads Restore; Restore brings back the conversation where it was.
  - c. Given M1, then the tab row holds Overview alone.
  - d. Given a General chat and the tabs of M4, then Diff and Git show as off, each with its reason.
  - e. Given an open thread and M3, then Overview has the part "Servers and skills" with its counts, and opening it starts no server.
- **Test hooks:** `data-tb="layout.panel"` with `data-tb-state`; `data-tb="panel.tab"` with `data-tb-tab="overview|diff|files|git|browser|work|log|terminal"` (PANEL-TABS-01); `data-tb="panel.maximize"`, `data-tb="panel.close"`; `data-tb="panel.connections"` (CONNECT-SCOPE-01).
- **Sources:** `ui/src/components/RightPanel.jsx:5-14`; `ui/src/App.jsx:5638-5642`; LEDGER-PANEL-126, LEDGER-PANEL-129, LEDGER-PANEL-131, LEDGER-PANEL-132.

### LAYOUT-TERMINAL-01 The terminal drawer

- **Milestone:** M4.
- **What the person sees:** under the composer, across the main column, a drawer with the terminals of the shown thread, on the start screen with those of the project picked there (TERMINAL-DRAWER-01). Ctrl+Shift+T, the header's terminal button and `/terminal` open and close it. Its height is the one the person gave it, the same for every thread (LAYOUT-SIZE-01), and its upper edge is pulled as the others are (LAYOUT-RESIZE-01). Whether it is open is each thread's own. Until M4 the new UI has neither the drawer nor its button.
- **States:** closed / open / being resized / not there: in a General chat, on a page of the main column, on Welcome / behind the panel at full width.
- **Data:** `terminal`, Ctrl+Shift+T (`ui/src/keybindings.js:15`); the classic's drawer (`ui/src/App.jsx:5579-5584` as of `e903109f`); what it holds and what each window shows of it, TERMINAL-DRAWER-01's; each terminal in view, a socket of its own (WIRE-TERMINAL-01).
- **Rules:**
  - The drawer never pushes the composer under the header (LAYOUT-COMPOSER-01).
  - The drawer and its button are there for a thread in a project and for a project picked on the start screen. In a General chat neither is, and the key says why: "This chat has no project."
  - Opening, closing and pulling it make the conversation lower or higher and nothing else: the row being read keeps its place, and a view that follows the end goes on doing so (CONV-SCROLL-01). It opens with the panels' motion (PRIN-MOTION-01).
  - A page of the main column has no drawer. The thread's is as it was on the way back, and what a page opens in a terminal shows in the right panel (LAYOUT-PAGES-01).
  - With the right panel at full width the drawer waits behind it with the conversation. Asked for then, by its key or by a command that shows a terminal, it brings the panel back to its docked width; in a narrow window it closes the overlay. So what was asked for is always seen.
  - Its code loads with its first opening (PERF-BUDGET-05). Until it is in, its place stands at its height with "Opening Terminal" from 200 ms on, and keys typed meanwhile wait for the terminal; code that cannot be had is LAYOUT-ERROR-03's.
  - It is the focus area `terminal` (LAYOUT-FOCUS-01), and a screen reader hears it as "Terminals".
- **Checks:**
  - a. Given M1, then there is no terminal drawer and no terminal button.
  - b. Given M4 and a thread in a project, when the person presses Ctrl+Shift+T, then the drawer opens at its stored height and the composer sits above it.
  - c. Given a General chat, then no terminal button is there and Ctrl+Shift+T opens nothing and says why; given the start screen with parser picked, then both are there.
  - d. Given a thread read halfway, when the drawer is opened, pulled to its tallest and closed, then the row being read is where it was, within 1 px; given one at its end, then its last row stays in view.
  - e. Given the right panel at full width, when Ctrl+Shift+T is pressed, then the panel is docked and the drawer shows with the keyboard in it.
  - f. Given a window of 1280 by 480, then the header, a composer with one line and the drawer at its smallest height all fit, and nothing scrolls the page.
- **Test hooks:** `data-tb="layout.terminal"` with `data-tb-state="closed|open"`; `data-tb="header.terminalToggle"` with `aria-pressed`.
- **Sources:** `ui/src/App.jsx:5579-5584`; TERMINAL-DRAWER-01; LAYOUT-PAGES-01; LEDGER-TERM-11, LEDGER-TERM-12.

### LAYOUT-FOCUS-01 Focus areas

- **Milestone:** M1 (the areas and F6), M4 (the drawer, the pages, what is open in a tab), M5 (where the keyboard lands after every action).
- **What the person sees:** the window has focus areas: the sidebar, the conversation, the composer, the terminal drawer (M4) and the right panel, in this order. On a page of the main column (M4) the page stands in the place of the conversation, the composer and the drawer. F6 moves the keyboard to the next area that shows and Shift+F6 to the one before; an area takes the keyboard back to the control it last had. Opening a thread puts the keyboard in its composer, unless the person is renaming in the sidebar or picking a project. Closing a menu, a picker, a modal or the palette gives the keyboard back to where it was before. Ctrl+` moves between the composer and the terminal (M4).
- **States:** the area with the keyboard, and inside it the control.
- **Data:** `composerFocus` and `terminalFocus`, Ctrl+` (`ui/src/keybindings.js:16-17`); the classic's placing of the keyboard after a palette command or a new task (`ui/src/App.jsx:231-274`; WW-TIME-2, WW-TIME-4).
- **Rules:**
  - F6 skips areas that do not show.
  - With the keyboard on the page and in no field, Page Up, Page Down, Home, End and Space scroll the conversation.
  - The focus ring shows when the keyboard moved the focus.
  - The full table of keys and layers is 13-keyboard-and-focus's.
  - From M4 the drawer is one area. F6 goes to the terminal in use, or to the entry or the button of its row that had the keyboard last. Tab in a terminal is the program's, so F6 and Ctrl+` lead out of it (TERMINAL-KEYS-01).
  - From M4 the right panel's stops for Tab are its tabs, Maximize and Close, the row of what is open, then the tab's content (PANEL-TABS-01, PANEL-OPEN-01). F6 comes back to whichever of them had the keyboard, and to the shown thing when that is gone.
  - From M4 a control that was in an area and has gone leaves the keyboard to what KEYS-RETURN-01 names, never to the page.
  - From M4 Settings has two areas of its own while it is open, the rail and the section (SETTINGS-WINDOW-01), and Usage is one. F6 goes to nothing behind them.
  - From M4 the small notices at the window's foot are an area of their own while one stands there, the last in the order (DESKTOP-NOTIFY-01). F6 goes to the newest; Enter opens it, Delete closes it, and the keyboard goes back to the area it came from.
  - From M4 a page of Browser takes the keyboard out of Trebell Code's own page. F6 leaves it for the next area and Shift+F6 for the bar over it, also with "Give it every key" on, and Tab from the bar's last button goes into it (BROWSER-TAB-01). Its area is the panel's.
- **Checks:**
  - a. Given the keyboard in the sidebar and the panel open, when the person presses F6 four times, then it goes to the conversation, the composer, the panel and back to the sidebar.
  - b. Given the keyboard in the composer, when the person presses Shift+F6, then it goes to the conversation.
  - c. Given the keyboard on the third row of the sidebar, when the person presses F6 and then Shift+F6, then the keyboard is back on the third row.
  - d. Given a row picked with Enter in the sidebar, then the opened thread's composer has the keyboard.
  - e. Given a menu opened from a button, when the person presses Escape, then the keyboard is on that button.
  - f. (M4) Given the drawer and the panel open and the keyboard in the composer, when F6 is pressed three times, then it goes to the terminal in use, to the panel and to the sidebar; Shift+F6 from the terminal goes back to the composer, and no key of these reached the program.
  - g. (M4) Given the page Projects with the panel closed, then F6 goes between the sidebar and the page alone.
  - h. (M4) Given Settings open, then F6 goes from the rail to the section and back, and nothing behind it gets the keyboard.
- **Test hooks:** `data-tb-area="sidebar|conversation|composer|terminal|panel"`, from M4 also `page` (LAYOUT-PAGES-01), `notices` (DESKTOP-NOTIFY-01), and `rail|section` in Settings.
- **Sources:** `ui/src/keybindings.js:16-17`; `ui/src/App.jsx:231-274`; PRIN-KEYS-01.

## Screens that are not a thread

### LAYOUT-HOME-01 Home

- **Milestone:** M1 (a draft in the project used last; the start screen with no project), M3 (Welcome on a first run).
- **What the person sees:** Home is where the new UI opens when its address names no thread. It is a new draft in the project used last, shown on the start screen (LAYOUT-START-01). With no project yet, the start screen offers to open a folder or to start a General chat. New thread (Ctrl+N) opens a draft in the shown thread's project, or in the project used last when no thread shows. From M3 Home is Welcome until the first run was finished once, by its Start or by the first message sent (WELCOME-PAGE-01).
- **States:** a draft in a project / no projects / first run (M3).
- **Data:** the projects, the one opened last first (`GET /api/projects`, `src/gui-server.mjs:2747`; ordered by `lastOpenedAt`, `src/trebell-state.mjs:392`); the active project (`activeProjectId`, `src/trebell-state.mjs:51`); a first run (`onboardingComplete`, `src/trebell-state.mjs:63`, set when projects exist, `:244`); `newChat`, Ctrl+N (`ui/src/keybindings.js:2`).
- **Rules:**
  - A draft is the new UI's alone until it is sent: an empty draft creates nothing on the server.
  - Changing a draft's project changes that draft only.
- **Checks:**
  - a. Given projects A (opened last) and B, when `/next/` opens, then the start screen shows with A picked.
  - b. Given no projects, when `/next/` opens, then the start screen offers Open a folder and General chat.
  - c. Given a thread of project B open, when the person presses Ctrl+N, then the start screen shows with B picked, and no request that creates anything is sent.
  - d. Given M3 and a fresh home, then Home is Welcome; Ctrl+N shows the start screen; Home is Welcome again until Start was pressed or a message sent, and the start screen from then on.
- **Test hooks:** `data-tb="home"`; `data-tb="start"` (LAYOUT-START-01).
- **Sources:** `src/trebell-state.mjs:392`; `ui/src/keybindings.js:2`.

### LAYOUT-START-01 The start screen

- **Milestone:** M1, M3 (the second choice, the suggestions, a typed path checked), M4 (the picker in full, where a new thread works, the card of several models).
- **What the person sees:** a new draft shows its composer in the middle of the main column, under a heading: "What do you want to build?" in a project, and "What do you want to think through?" in a General chat. Under the heading, the project picker: the projects opened most recently, "Open a folder" (the desktop's folder picker, or a path field in a browser tab), and "General chat" (no project). Beside it, the harness picker (COMPOSER-HARNESS-02). While the plan of the harness a new thread would start in is used up and Settings has a second choice, one line under the pickers says so, with the way back to the first (PROVIDER-FALLBACK-01, M3). The first send turns the draft into a thread: the composer moves to its docked place at the speed of the panel animation setting (at once by default), the person's message shows at the top of the conversation, and the working line under it. When the harness takes longer than 300 ms to start the thread, the message and its working line show here already, over the composer, in place of the heading and the pickers, as the conversation will show them (CONV-LIVE-01). From M3 three suggestions stand under the composer while the draft is empty (WELCOME-SUGGEST-01).

  **From M4 the project picker** has a field, "Find a project", from nine projects on, and the projects in the order of PROJECT-PAGE-01: favourites first, then those opened last, archived ones left out. Each has its icon, its name and what tells two of one name apart, and the name of its environment when that is not this computer. One that clones stands with how far it is and can be picked, one whose folder is gone says so. At the list's foot stand "General chat", "Open a folder", "New project", "Clone a repository" and, once there is a WSL system or a linked computer, "In another environment" (PROJECT-ADD-01, PROJECT-NEW-01, PROJECT-CLONE-01). Under the pickers one line says what matters about the picked folder, as PROJECT-ADD-01 has it.

  **At the foot of the message box** stands where the new thread will work: this folder, a new worktree or another thread's (WORKTREE-MAKE-01). Between the message box and the suggestions stand the cards of tasks that went to several models from this project (AGENTS-MODELS-01).
- **States:** a project picked / General chat / no projects / the projects loading / the projects failed to load / sending / failed before the thread existed (the draft back, with the reason) / from M4 a project that clones, or whose folder is gone, picked / the project of the draft was removed: "Pick a project".
- **Data:** the projects (`GET /api/projects`, `src/gui-server.mjs:2747`); a folder opened as a project (`POST /api/projects`, the same route; the desktop's folder picker, `pickDirectory`, `desktop/preload.cjs:21`); the General chat's folder (`POST /api/general-workspace`, `src/gui-server.mjs:2389`), which the submit asks for itself; the submit with a new-thread target (WIRE-SUBMIT-01); `panelAnimationMs` (`src/trebell-state.mjs:40`).
- **Rules:**
  - The start screen sends as a thread's composer does: one submit.
  - A submit that fails before its thread exists leaves the screen as it was, with the draft and the reason; one that fails after shows the new thread with the draft back in its composer (WIRE-SUBMIT-04).
  - The composer keeps the keyboard while it moves.
  - The project and the harness belong to the draft. A thread keeps both for good, so its composer offers neither.
  - The screen fits the room the window leaves, nothing cut (LEDGER-WELCOME-9).
  - The picker never says there are no projects when it does not know: until the projects come it reads "Loading projects", and a read that fails reads "Could not load the projects." with the reason and Retry, which reads them again. The no-projects state shows only for a list it has read.
  - From M3 a path typed in a browser tab is checked before it becomes a project (`check`, S3-81): where no folder is, the field says so and keeps the words.
  - From M4 the picker's list comes with `GET /api/projects?as=list` (S4-95) and follows `trebell/projects/changed`. It finds by the name, the folder and the environment's name, and Enter takes the first match. With no project there yet its foot stands as buttons in its place: Open a folder, New project, Clone a repository, General chat.
  - From M4 a send whose project clones waits for it, one whose folder is gone is not sent and says so (PROJECT-GONE-01), and one with no project picked puts the keyboard on the picker.
- **Checks:**
  - a. Given project "parser" picked, then the heading reads "What do you want to build?" and the picker names "parser".
  - b. Given the person picks General chat, then the heading reads "What do you want to think through?", and a send's submit names a General chat as its target.
  - c. Given a draft in "parser", when the person sends, then one `trebell/turn/submit` names that project as its target, the composer moves to its docked place and the message shows at the top of the conversation.
  - d. Given the desktop's folder picker answering a folder's path, when the person picks Open a folder, then the folder is added as a project and the picker names it.
  - e. Given `GET /api/projects` scripted to fail, then the picker reads "Could not load the projects." with the reason and Retry, and not that there are no projects; Retry reads them again and the picker lists them.
  - f. Given a harness that reports it is starting for two seconds before the thread exists, then the start screen shows the message with "Starting Claude Code" under it; a refusal then brings back the heading, the pickers and the draft, with the reason.
  - g. (M4) Given 30 projects, two of them favourites and one archived, then the picker has a field, the two stand first, the archived one is not there, and "pars" with Enter picks parser.
  - h. (M4) Given a project that clones picked and a message sent, then its working line says that it waits, and the turn begins after the clone.
  - i. (M4) Given no project at all, then four buttons stand there, and "New project" opens its form with the words of the draft kept.
- **Test hooks:** from M4 `data-tb="start.projectFind"`, `data-tb="start.newProject"`, `data-tb="start.clone"`, `data-tb="start.elsewhere"`, `data-tb="start.project"` with `data-tb-favourite`, `data-tb-state` and `data-tb-environment`; `data-tb="start"`, `data-tb="start.heading"`, `data-tb="start.projectPicker"`, `data-tb="start.project"` with `data-tb-project`, `data-tb="start.openFolder"`, `data-tb="start.general"`, `data-tb="start.projectsLoading"`, `data-tb="start.projectsFailed"` with `data-tb="start.projectsRetry"`. Also `data-tb="start.harnessPicker"`, `data-tb="start.harness"` (COMPOSER-HARNESS-02) and `data-tb="start.sending"`. From M3 `data-tb="start.usedUp"`, `data-tb="start.useFirst"`, `data-tb="start.suggest"` with `data-tb-value`, and `data-tb="start.path"`.
- **Sources:** `ui/src/App.jsx:5593-5598` (the classic's empty thread and its headings); LEDGER-WELCOME-9, LEDGER-PROJ-9.

### LAYOUT-MODAL-01 Settings and Usage

- **Milestone:** M3 (the modals), M1 (the way to the classic UI's Settings meanwhile).
- **What the person sees:** from M3, Settings and Usage open as large modals over the view the person was in, which waits behind them as it was. Escape, the close button or a press outside closes them, and the person is back where they were, with the keyboard where it was. What stands in them is SETTINGS-WINDOW-01's and USAGE-WINDOW-01's. Ctrl+, opens Settings. Until M3, Settings and Usage in the sidebar open a small dialog saying they are in the classic UI in this version, with "Open the classic UI" and "Cancel".
- **States:** closed / open (M3) / the dialog (M1 and M2).
- **Data:** `settings`, Ctrl+, (`ui/src/keybindings.js:37`); the classic's Settings and Usage pages (`ui/src/App.jsx:386-389`); the desktop's UI choice (S1-14) for "Open the classic UI".
- **Rules:**
  - A modal leaves a margin of the view around it, and its content scrolls inside it.
  - Nothing behind a modal reacts to the person, and a turn running behind it goes on streaming.
  - Escape takes away the first of these that is there: an open picker or question, a shortcut being recorded, a half-typed value, the words in a search, the window. The close button and a press outside close the window, after its question when a form in it is half filled.
  - The two are never open together: a way from one into the other closes the first.
  - The small dialog of M1 and M2 goes with its string (`dialog.classicSettings`) once both windows are built.
- **Checks:**
  - a. Given M3 and a thread open, when the person presses Ctrl+, and then Escape, then Settings opens over the thread and closes back to it, with the keyboard where it was.
  - b. Given M1, when the person picks Settings and then Cancel, then nothing else changes.
  - c. Given M1 in a browser tab, when the person picks Settings and then "Open the classic UI", then the page goes to `/`.
- **Test hooks:** `data-tb="modal.settings"`, `data-tb="modal.usage"`, `data-tb="modal.close"`, `data-tb="dialog.classicSettings"`.
- **Sources:** `ui/src/App.jsx:386-389`, `:5614-5636` (the classic's pages).

### LAYOUT-PAGES-01 Pages of the main column

- **Milestone:** M4.
- **What the person sees:** what is about more than one thread has a page, which takes the main column's place: the conversation, its composer and the drawer give way to it, the sidebar stays.

  | Page | Address under `/next/` | Command | Item |
  |---|---|---|---|
  | Projects | `projects`, and `projects/<project id>` with one opened | `projects`, Ctrl+Shift+P | PROJECT-PAGE-01 |
  | Pull requests, with Issues beside it | `pulls`, `issues` | `pulls` | GIT-PULLS-01, GIT-ISSUES-01 |
  | Timetable | `timetable`, and `timetable/<task id>` | `timetable` | SCHEDULE-PAGE-01 |
  | All threads | `threads` | `allThreads` | SIDEBAR-ALL-01 |
  | Environments | `environments`, and `environments/<environment id>` | `environments`, Ctrl+Shift+E | PROJECT-ENV-01 |
  | Running | `running` | `running` | AGENTS-RUNNING-01 |

  A page is opened by its button at the sidebar's foot (SIDEBAR-FOOTER-01), by its key, from the palette, or by a line that leads there. The header then holds its name in the place of the project and the title, and of what stands at the right only the window's controls. Pull requests and Issues are the two halves of one page, with a switch at its top; the header names the half that shows.

  **The way back.** The thread or the draft that showed goes on behind the page and comes back as it was left: by Back, by Trebell's mark at the sidebar's top, "Back to the thread" (SIDEBAR-TOP-01), or by a press on its row. Any other thread opened from the list or from the page takes the page's place as well.
- **States:** the page's name with its code on the way, "Opening Projects" from 200 ms on / shown / its code could not be had (LAYOUT-ERROR-03), under its name / with something opened in it. What a page has while it reads or cannot is its item's.
- **Data:** the pages' names are strings that are there: `settings.shortcuts.cmd.projects`, `gitTab.part.pulls`, `gitTab.part.issues`, `panel.line.timetable`, `threads.title`, `settings.shortcuts.cmd.environments` and `running.title`; the new UI's routes, which know Home and a thread (`ui-next/src/router/routes.ts:7-10`, `:23-41`); the classic's pages and their names (`PAGE_CRUMBS`, `ui/src/App.jsx:383-386`), its steps back (`ui/src/navigation-history.js:1-60`) and how it opens a thread behind a page (LEDGER-THREAD-26); each page's own requests (its item).
- **Rules:**
  - **A page shows at once,** within 100 ms of the press, whatever is on its way: asked for while a thread opens, it shows and the thread opens behind it; the thing asked for last is what shows (LEDGER-THREAD-26). The thread asked for again meanwhile is not opened twice.
  - The address names the page and what is opened in it, so a reload shows the same. A page's filters, order, words and place are kept while the window is open, and are there again on the way back to it.
  - Each page, and each thing opened in it, is one step of Back and Forward (KEYS-BACK-01). A filter, a switch between two lists' halves and what is opened in the panel are none.
  - Its code is a part of its own. When it cannot be had, the page says so under its name with Reload, and the sidebar, the header and the way back work on (LEDGER-PERF-7).
  - The right panel closes with it and is as it was with the thread again. A pull request, an issue or a terminal picked on a page opens in it, for that thing's project, and the panel's button is in the header while it does (PANEL-TABS-01).
  - Its content is as wide as the main column, 1,200 px at most, and centred. Its name, its field and its buttons stay at the top while the rows scroll.
  - A page is about no thread: the commands of a thread do nothing there and are off in the palette with "Open a thread first." New thread opens a draft in the project that is opened on the page, else in the one used last (LAYOUT-HOME-01). Files dropped on it go nowhere, but for a folder on Projects (PROJECT-ADD-01).
  - The notices lane stays over it, and so do Settings and Usage, which open over a page as over a thread and close back to it.
  - A page that is left asks for nothing more. While it shows it is told what changed and looks at nothing by itself (PERF-P6).
  - Keys: the page is an area for F6, `page`, in the place of the conversation and the composer. As it opens the keyboard goes into its field, or to the row a way led to. Its own command pressed again puts it there too. Escape takes the words out of the field and closes what is opened beside the list, and never leaves the page. In a window under 820 px the sidebar closes as a page is picked in it.
  - A screen reader has the page as its main region under its name, a heading, and hears that name as it opens.
- **Checks:**
  - a. Given a thread at work, when Ctrl+Shift+P is pressed, then Projects shows within 100 ms with the keyboard in its field, the header reads "Projects", no composer is there, and the thread's turn goes on; Back shows it at the row that was read, with its draft.
  - b. Given a thread whose opening takes 600 ms, when All threads is asked for after 100 ms, then All threads shows and stays, and Back shows the thread, opened (LEDGER-THREAD-26).
  - c. Given `/next/projects/pr-3` loaded, then the page shows with that project opened; given an ID that is not there, then the list alone.
  - d. Given a page's script that cannot be loaded, then its name stands in the header, the line with Reload under it, and the sidebar, the mark and Back lead back, by mouse and by keyboard, at 1,600 and at 480 px (LEDGER-PERF-7).
  - e. Given the panel open on Files and Timetable opened, then the panel is closed, and open on Files again with the thread.
  - f. Given a search and a scrolled place on All threads, a thread opened from it and Back, then both are there.
  - g. Given Settle's key pressed on a page, then nothing is sent.
  - h. Given Projects left for a thread for a minute, then no request of the page leaves meanwhile.
  - i. Given F6 on a page, then the keyboard goes to the sidebar and back to the page, and to nothing that does not show.
- **Test hooks:** `data-tb="page"` with `data-tb-page="projects|pulls|issues|timetable|threads|environments|running"`; `data-tb="page.opening"`; `data-tb="page.half"` with `data-tb-page="pulls|issues"` and `aria-selected`; `data-tb="header.page"`; `data-tb-area="page"`; `data-tb="part.failed"` (LAYOUT-ERROR-03).
- **Sources:** `ui-next/src/router/routes.ts:7-59`; `ui/src/App.jsx:383-386`, `:5140-5146`, `:5587-5591`; `ui/src/navigation-history.js:1-60`; PANEL-TABS-01; KEYS-BACK-01; PERF-BUDGET-05; LEDGER-THREAD-26, LEDGER-THREAD-111, LEDGER-PERF-7.

## Empty, loading and broken

### LAYOUT-EMPTY-01 Empty states

- **Milestone:** M1.
- **What the person sees:** a region with nothing to show says what it would show and how to get there, with Trebell's mascot small where a whole region is empty:
  - a thread this window cannot read: the lane names its harness and says the thread opens in the classic UI, with "Back to classic" (PRIN-NATIVE-01);
  - the right panel with no thread open, until M4: "Open a thread to see its details here"; on the start screen, from M3, the servers and skills the draft will get stand under it (CONNECT-SCOPE-01). From M4 the panel is then about the project picked on the start screen (PANEL-TABS-01), and this text goes;
  - a thread with no turn yet (a send stopped before its turn started): the start screen's heading over its centred composer, with the draft;
  - the sidebar's own empty states are 02-sidebar's.
- **States:** one per region and case above.
- **Data:** each thread's harness and turn count from the feed and its pages (WIRE-FEED-03, WIRE-HISTORY-01); what this socket can read and send to (WIRE-HELLO-01).
- **Rules:**
  - An empty state never stands for a load that failed (LAYOUT-LOADING-01, LAYOUT-ERROR-02).
  - Each empty state has one action that gets the person somewhere, or none when nothing applies.
- **Checks:**
  - a. Given no thread open, when the person opens the right panel, then until M4 it shows its empty text, and from M4 the project picked on the start screen (PANEL-TABS-01).
  - b. Given a Claude Code thread and a server that does not let this window read it, then the lane names Claude Code and shows "Back to classic", and no composer.
  - c. Given a send stopped before its turn started in a new thread, then that thread shows the start screen's heading over its composer, which holds the draft.
- **Test hooks:** `data-tb="empty"` with `data-tb-kind="other-harness|panel-no-thread|no-turns"`.
- **Sources:** PRIN-NATIVE-01; WIRE-SUBMIT-04.

### LAYOUT-LOADING-01 Loading states

- **Milestone:** M1.
- **What the person sees:**
  - At start the shell paints in the person's appearance from its first frame. The sidebar's rows show once the feed answers; until then the sidebar shows a still placeholder.
  - A thread kept in the cache (the 10 opened last) shows at once when opened. Any other shows nothing for its first 200 ms, then a still line in the lane, "Opening thread", until its first page arrives.
  - A thread that fails to open says why, with Retry, and stays in the sidebar.
  - Until the socket is ready, the composer keeps its draft and Send waits, reading "Connecting"; after 1 s without a connection the notices lane says so (LAYOUT-NOTICES-01).
- **States:** starting / feed loading / opening (under 200 ms, then shown) / open / failed to open / connecting.
- **Data:** the appearance cached in the new UI's own key and applied by a script in the page before the styles load (WIRE-COEXIST-01; the classic's way, `ui/index.html:9-18`); the feed (WIRE-FEED-01); thread pages (WIRE-HISTORY-01, WIRE-RESUME-01); the classic's 200 ms opening cover (WW-TIME-20).
- **Rules:**
  - Loading never animates on its own: at most the working mark's stepped pulse (PRIN-MOTION-01).
  - Work done in under 200 ms shows no loading state.
  - A load that failed never shows as an empty list.
- **Checks:**
  - a. Given light cached as the appearance, when `/next/` loads, then its first painted frame is light.
  - b. Given a thread whose first page takes 600 ms, when it is opened, then the lane shows nothing new at 100 ms, "Opening thread" at 300 ms and the thread at 600 ms.
  - c. Given a thread opened before and kept in the cache, when it is opened again, then its rows show in the first frame after the click.
  - d. Given a thread whose open fails, then the lane shows the reason and Retry, and Retry asks for it again.
- **Test hooks:** `data-tb="lane.opening"`, `data-tb="lane.openFailed"`, `data-tb="lane.retry"`, `data-tb="sidebar.placeholder"`.
- **Sources:** `ui/index.html:9-18`; WW-TIME-20; LEDGER-CONV-9, LEDGER-REC-3.

### LAYOUT-ERROR-01 The error screen

- **Milestone:** M1, M4 (a fourth button once it broke again right away).
- **What the person sees:** when the new UI breaks while drawing, and nothing closer to the break contains it, the whole window shows the error screen instead of a blank or half-drawn page: Trebell's mark; the heading "The new UI stopped working"; the sentence "Your threads and any running turns are safe on Trebell's server."; the error's message; three buttons, "Back to classic", "Copy error" and "Reload"; and under them the error report, which can be selected.
  - "Back to classic" makes the classic UI the desktop window's choice and loads it (S1-14); in a browser tab it goes to `/`.
  - "Copy error" copies the report. The button reads "Copied" for 1.5 s, or "Copy failed" when the clipboard refuses, and the report stays there to select.
  - "Reload" loads the new UI again.
  - From M4 a screen that is back within 10 seconds of its Reload has a fourth button, "Load it without what was open", since a thread that cannot be drawn would break it each time (RECOVERY-WINDOW-01).
  - The report holds the error's name and message, the first 40 lines of its stack, the page's address without its query, the new UI's build, the server's version, the time and the platform; never a setting's value, a draft, a message's text, a key or a token.
- **States:** shown / copied / copy refused / reloading / leaving for the classic UI.
- **Data:** the server's version (`version` in `/api/bootstrap`, `src/gui-server.mjs:1512`), kept from the start so the screen asks for nothing; the desktop's UI choice and the way back (S1-14); the error boundary around the whole app (U1-1).
- **Rules:**
  - The error screen depends on nothing that can fail: it makes no server request, loads no code later and needs no font it does not already have.
  - It works from the keyboard: the keyboard starts on "Back to classic", and Tab goes on to "Copy error", "Reload" and the report.
  - The error also goes to the console.
  - A break that a region can contain (a tab of the right panel, a row of the conversation) shows in that region only, with a Reload for that part (06-right-panel, 03-conversation); a page that never draws at all is the desktop's boot watchdog's case (S1-14, 12-desktop).
- **Checks:**
  - a. Given a test build that throws while drawing the conversation, when `/next/` opens a thread, then the error screen shows the error's message and the three buttons.
  - b. Given a draft "secret-draft-41" typed before the throw, when the person presses "Copy error", then the clipboard holds the report with the error's message and the server's version, and not "secret-draft-41".
  - c. Given a clipboard that refuses, when the person presses "Copy error", then the button reads "Copy failed" and the report is still shown.
  - d. Given a browser tab, when the person presses "Back to classic", then the page goes to `/`; when they press "Reload", then `/next/` loads again.
  - e. Given the desktop app in a hidden Electron window with the new UI chosen (S1-14), when the person presses "Back to classic", then the classic UI loads and stays the window's choice after a restart.
- **Test hooks:** `data-tb="error.screen"`, `data-tb="error.backToClassic"`, `data-tb="error.copy"` with `data-tb-state="idle|copied|refused"`, `data-tb="error.reload"`, from M4 `data-tb="error.plain"`, `data-tb="error.report"`.
- **Sources:** `ui/src/App.jsx:5491-5502` (the classic's startup failure); `src/gui-server.mjs:1512`; S1-14.

### LAYOUT-ERROR-02 Startup failure

- **Milestone:** M1.
- **What the person sees:** when Trebell's server cannot read its local state, the new UI says so instead of showing an empty workspace: "Trebell Code could not load its local state", the server's reason (which names the file and what to do), "Retry" and "Back to classic", in the error screen's look. When the server does not answer at all, it says "Trebell's server is not answering", with "Retry".
- **States:** checking / waiting for a slow harness / failed / retrying / recovered (the shell shows).
- **Data:** the new UI starts from `GET /api/bootstrap` and `GET /api/state` as the classic does; the state route answers 503 with `code:"STATE_FILE_UNREADABLE"` and the reason when the state cannot be read (`src/gui-server.mjs:2342-2345`).
- **Rules:**
  - The workspace never shows with empty or made-up data in place of what could not load (LEDGER-REC-4).
  - Retry asks again, and shows the shell once the answers come.
  - Read state and setup together. On workspace routes start independent project, settings and model reads alongside them. Only the successful attempt can publish those answers or open the socket. Discard an unused model read when the harness changes.
  - If the state is valid but setup is still pending at 8 s, show Checking the active harness with Retry and Back to classic. Check `GET /api/health` once: a healthy server can finish the original startup without a second press. If the state never answers or the server is down, show the failure instead.
- **Checks:**
  - a. Given the state route answering 503 with `STATE_FILE_UNREADABLE`, when `/next/` opens, then the startup failure shows the server's reason, and no sidebar and no composer show.
  - b. Given the same, when the state can be read again and the person presses Retry, then the shell shows.
  - c. Given no answer from the server, then the page says the server is not answering, with Retry.
  - d. Given a valid state and a slow but healthy harness, then the waiting screen counts as the first desktop frame. No blank workspace or socket opens. A late success opens the requested route once, unless Retry already replaced the attempt.
- **Test hooks:** `data-tb="startup.failure"` with `data-tb-kind="state|no-server"`, `data-tb="startup.waiting"`, `data-tb="startup.retry"`.
- **Sources:** `src/gui-server.mjs:2342-2345`; `ui/src/App.jsx:5491-5502`; LEDGER-REC-4.

### LAYOUT-ERROR-03 A part whose code cannot load

- **Milestone:** M1 (a thread's screen, the start screen, the palette's lists, the Markdown renderer), then each later part whose code comes when it is needed, with that part (Settings and Usage, M3; the panel's tabs and the pages, M4).
- **What the person sees:** some of the window's code comes only when it is needed. When it cannot be had, because Trebell was updated or stopped while the window stayed open, the part says so in its own place: "This part of Trebell could not load. Reload Trebell to get it back.", with Reload. The rest of the window goes on: the sidebar, the header and every other screen work as before, and no running turn is touched.
- **States:** loading / loaded / could not load.
- **Data:** the code that comes after the first load (PERF-BUDGET-02); the classic says the same in the same words, page by page (`loadFailed`, `ui/src/App.jsx:93`).
- **Rules:**
  - Only code that did not come is contained so. A part that breaks while it draws is LAYOUT-ERROR-01's.
  - Reload loads the window again at the same address, with its drafts (COMPOSER-DRAFT-01).
  - In the palette the lists' place says so: the field keeps the keyboard, Tab goes to Reload and back, and Escape closes the palette.
  - When the Markdown renderer cannot be had, replies and thoughts show as they were written rather than not at all. While it loads they wait for it (PERF-P7).
- **Checks:**
  - a. Given a thread's screen whose code cannot load, when the person opens a thread, then the main column says so with Reload, the header names the thread, the sidebar still searches and a new thread opens; when the code can load again, Reload shows the thread.
  - b. Given the start screen's code the same way, then Home says so, and a thread still opens.
  - c. Given the palette's lists the same way, when the person presses Ctrl+K, then the palette says so under its field, and Escape gives the keyboard back to a window that is as it was.
  - d. Given the Markdown renderer the same way, then a reply's text shows as it was written.
- **Test hooks:** `data-tb="part.failed"`, `data-tb="part.reload"`.
- **Sources:** `ui/src/App.jsx:93`; PERF-BUDGET-02; LEDGER-PERF-3, LEDGER-PERF-4, LEDGER-PERF-7, LEDGER-PERF-9, LEDGER-PERF-11.

## Carried in step 4

What this chapter carries of M4. The rows and features of the list of threads stand at the end of 02-sidebar, those of Projects and Environments at the end of 24-projects.

From earlier steps, whose milestone stays as it is in the ledger:

| Row | What waited | Item |
|---|---|---|
| LEDGER-THREAD-26 | a page asked for while a thread opens | LAYOUT-PAGES-01 (check b) |
| LEDGER-THREAD-106 | the branch in the header, and its way to Git | LAYOUT-HEADER-01 (check f), PROJECT-MENU-01 |
| LEDGER-PERF-7 | a page whose code cannot load | LAYOUT-PAGES-01 (check d), LAYOUT-ERROR-03 |

| Feature | Item |
|---|---|
| P-780 | LAYOUT-RESIZE-01 (check d, there already) |
