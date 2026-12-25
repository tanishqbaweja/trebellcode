# 16 Performance

How big the new UI may be, and how fast it must stay while a thread streams, opens, scrolls and sits idle, each with how it is measured. The classic UI's budgets (B11 to B24, `tests/bundle-budgets.test.mjs` and `ui/e2e/perf-budgets.spec.js`) are the lines these start from: the new UI holds the classic's line or a better one.

Lines in this chapter's data and sources lines are as of the commit the README names, and those of its M4 items and M4 parts as of `e903109f`.

**Changelog.**

- 2026-12-25 (M4-spec): The items of step 4: PERF-PRESS-01 (a press before the code of its part is in), PERF-REST-01 (what is quiet gives its memory back), PERF-P11 (long things are drawn in part), PERF-P12 (the server in a process of its own, and starting programs), PERF-P13 (the steps of a send beside each other). PERF-P8: pages of folded turns, S4-4. PERF-BUDGET-02 and PERF-BUDGET-05 hold the parts of every chapter of step 4, PERF-BUDGET-04 its packages. PERF-BUDGET-01 says what step 4 adds to the first load. PERF-P3 and PERF-P6 name the new screens, PERF-P9 what the frame player and the gallery hold of them. The table of rows says where those that waited for step 4 are. Reason: the second half of the spec of step 4.
- 2026-12-25 (M4-spec): PERF-BUDGET-05, new: the parts of the right panel, Git and the browser, each with its target. Reason: "What loads when, and what is measured" in 06-right-panel, 20-git and 21-browser.
- 2026-12-24 (M3-spec): PERF-P6 covers Usage and Welcome too. Reason: USAGE-WINDOW-01, WELCOME-PAGE-01.
- 2026-12-25 (S3-1): PERF-BUDGET-01: the cards of what a harness asks are a part of their own that loads as the app boots. It took 24 KB raw and 8 KB gzip off the first load. Reason: REQUEST-PLACE-01 asks that they are in before they are needed, not that they come before the first paint.
- 2026-12-24 (S2-land): PERF-BUDGET-01: the build puts every string where it is used, so the first load carries only its own words (check c). It took 32 KB raw and 8 KB gzip off it.
- 2026-12-24 (S2-steps): PERF-BUDGET-02: code colouring is in, by the library and grammars Trebell has already, as a part of its own that the first opened step loads.
- 2026-12-24 (S2-codex): PERF-BUDGET-01: of each icon the build keeps the weights the UI draws. PERF-BUDGET-02: the build people get holds no part of the gallery, as strings.md already said. Together they took 16 KB raw off the first load and 134 KB raw off what loads later, and the limit of the latter went down with them.
- 2026-12-24 (M1-LEDGER): A table of the ledger's performance, recovery and Trebell Native rows of M1. PERF-P8's rows drawn and PERF-P5's reads alone at a start are held by tests.
- 2026-12-13 (R1-3): PERF-BUDGET-02: code colouring is measured, with its own limit in B11-next, in the item that adds the library, not in U1-3 (none is installed for the new UI yet). Reason: U1-3's questions, as settled for U1-3.
- 2026-12-13 (R1-3): PERF-P8: a row's height is estimated from its kind and its length (lines of text at the lane's width, lines of code), not from its kind alone: U1-4's census measured replies of 40 to 520 px and code blocks of 84 to 797 px within one kind. Reason: U1-4.
- First written for `spec-M1-1`.

## How the checks run

- Bundle budgets run in `npm run test:budgets` (`package.json:33`), beside B11, on a production build of `ui-next` with its base `/next/`.
- The other checks run in the new UI's e2e suite (`ui-next/e2e`): Playwright, headless Chromium, a 1600 by 980 window, one worker, against Trebell's real server and relay with scripted providers and harness SDKs (the shared fixtures, for example `ui/e2e/native-stream-fixture.js` and `ui/e2e/relay-history-harness.js`). They run alone, never beside another heavy run.
- Counts (renders, parses, requests, restyled elements, memory) do not depend on the machine and are held exactly. Times (PERF-P8, PERF-P9) are taken on the test machine as the middle value of three runs.
- The checks use a build of the new UI in its perf mode, which adds one probe, `window.__tbPerf`, and nothing else; production builds leave the probe out. The probe holds:
  - `rowRenders`: how often each conversation row drew, by the row's `data-tb-row-id`;
  - `composerRenders`, `sidebarRenders`, `headerRenders`, `panelRenders`: how often each region drew;
  - `markdownParses`: the length of the text of each Markdown parse;
  - `reset()`: sets every count back to zero.

## Bundle budgets

### PERF-BUDGET-01 The first load

- **Milestone:** M1.
- **What is measured:** what `/next/index.html` loads before the app can run: its scripts and every module they import statically (the initial JS), and its stylesheets (the initial CSS), each as raw and gzip bytes.

  | Measure | Target until M1 ends | The classic's limit today (B11) |
  |---|---|---|
  | Initial JS | 520 KB raw, 160 KB gzip | 640 KB raw, 201.3 KB gzip |
  | Initial CSS | 90 KB raw, 20 KB gzip | 690 KB raw, 102 KB gzip |

- **States:** target (until M1 ends) / limit (from M1's end, PERF-BUDGET-03).
- **Data:** the bundle measurement (`buildUi` and `bundleReport`, `scripts/perf/lib/bundle.mjs:8-49`); the classic's limits (`tests/bundle-budgets.test.mjs:235`). Two changes come first (U1-3): `buildUi` takes the Vite config to build with, where today it always builds `ui/vite.config.mjs` (`scripts/perf/lib/bundle.mjs:13`), and the initial set is found under the build's own base, where today it looks under `/assets/` only (`:32`), which a `/next/` build would not match, so it would measure 0 KB and pass.
- **Rules:**
  - The test fails when the initial set is empty.
  - An icon brings only the weights the UI draws, regular and bold (`scripts/drawn-icon-weights.mjs`); the library's module holds six. A test holds the sources to these two, since a weight left out would draw nothing.
  - A string stands in the part that shows it, not in one table the app loads first (`scripts/strings-in-place.mjs`). A component still takes it by its id (PRIN-VOICE-03): the build puts the text there, and tells the string module the ids a part hands on before they are shown.
  - The Markdown renderer is not in the initial set: the app starts loading it as it boots, by a dynamic import rather than a preload link, and a reply waits for it rather than show its Markdown as plain text (PERF-P7). Neither are the cards of what a harness asks, which start loading at the same time (REQUEST-PLACE-01).
  - Font files are measured apart and count in neither measure.
  - What step 4 adds to the first load is named by its chapters: the pages' buttons, Back and Forward and what a row says more (02-sidebar, 3 KB), the notice inside the window and what a broken window says (12-desktop, 23-recovery, 2 KB), all gzip. It stays within the limit there is.
- **Checks:**
  - a. Given a production build of `ui-next`, when the B11-next test runs, then the initial JS is at most 520 KB raw and 160 KB gzip, the initial CSS at most 90 KB raw and 20 KB gzip, and the initial set holds at least one script.
  - b. Given a build whose `index.html` names no script under its base, then the test fails, naming the empty initial set.
  - c. Given a production build, then a line only the conversation shows is in the conversation's part and in no other, and no part holds its id (`tests/ui-next-strings-in-place.test.mjs` and the test "B11-next").
- **Test hooks:** the test "B11-next" in `tests/bundle-budgets.test.mjs`, reading `bundleReport`'s `initialJs` and `initialCss`.
- **Sources:** `scripts/perf/lib/bundle.mjs:8-49`; `tests/bundle-budgets.test.mjs:235-244`; LEDGER-PERF-49.

### PERF-BUDGET-02 Code loaded later

- **Milestone:** M1 (the lazy app code), M4 (the heavy parts, and the parts of PERF-BUDGET-05).
- **What is measured:** every other script of the build. The app's own lazy code (Settings, the panels, the palette, Usage, Welcome) is measured together; the heavy parts that load only when a feature needs them are each measured apart, with a limit of their own.

  | Measure | Target | The classic's limit today (B11) |
  |---|---|---|
  | Lazy app JS | 750 KB raw, 240 KB gzip | 820.8 KB raw, 274.4 KB gzip |
  | The terminal's emulator, with its parts for fitting, finding and wide signs (TERMINAL-SCREEN-01) | about 110 KB gzip | none |
  | Code colouring: Prism and the grammars of the classic's file viewer, one part (`ui-next/src/code/colours.ts`) | measured, with its own limit in B11-next | none |
  | Formulas (CONV-TEXT-05, M4) | about 80 KB gzip, and the letters they use | none |
  | Diagrams (CONV-TEXT-05, M4) | about 150 KB gzip, and 10 to 60 KB for each kind | none |

- **States:** target / limit (PERF-BUDGET-03).
- **Data:** `bundleReport`'s lazy chunks (`scripts/perf/lib/bundle.mjs:43-46`); U1-3; the code-colouring part from the item that adds the library.
- **Rules:**
  - A heavy part loads only with the feature that needs it, never as the app boots. Two chapters may need one: the editor is that of Files and of the styled message box (FILES-EDIT-01, COMPOSER-WRITE-01) and counts once.
  - The gallery is in the development and test builds alone. In the build people get its address shows Home.
  - Code colouring needs no WebAssembly file. Code shows as plain text until it has loaded, and it loads with the first step that shows code once it is opened (CONV-STEP-02), never with a thread.
- **Checks:**
  - a. Given a production build, then the lazy app JS, the heavy parts left out, is at most 750 KB raw and 240 KB gzip, and each heavy part is within its own limit.
  - b. Given `/next/` opened on a chat whose replies hold no code block, with the terminal closed, then the page loads none of the heavy parts.
- **Test hooks:** the test "B11-next"; the e2e suite records the scripts the page loads.
- **Sources:** `scripts/perf/lib/bundle.mjs:29-49`; `tests/bundle-budgets.test.mjs:235`.

### PERF-BUDGET-03 Limits only go down

- **Milestone:** M1's end, then every milestone.
- **What is measured:** each budget's limit over time. At the end of M1 every target becomes the size measured then, plus 5%. After that a limit only goes down, or up by exactly the growth measured, in a commit of its own whose subject says why, and the test file's comment records each change with the sizes, as B11's comment history does.
- **States:** target / limit set / limit lowered / limit raised by a measured growth.
- **Data:** the classic's record of each change to B11 (`tests/bundle-budgets.test.mjs:7-234`).
- **Rules:**
  - Reduce first: a change that grows a bundle first looks for its room in the code.
  - No limit is raised by more than the growth measured.
- **Checks:**
  - a. Given the M1 close, then the B11-next limits equal the sizes measured then plus 5%, and the comment names those sizes.
  - b. Given a later commit raising a limit, then it changes only the budgets test, its subject says why, and the rise equals the measured growth.
- **Test hooks:** the review of the budgets test's history at each milestone's close.
- **Sources:** `tests/bundle-budgets.test.mjs:7-235`.

### PERF-BUDGET-04 What the desktop app packs

- **Milestone:** M1, M4 (the command, the start page, the terminal's packages).
- **What is measured:** the size of what the desktop app's package takes in, the production dependencies and the listed files, worked out without building the installer, against a recorded limit. The new UI's build, `ui-next/dist`, is among the listed files. A library used only inside the new UI's bundle is a development dependency, so the package does not carry it twice.
- **States:** within the limit / over it.
- **Data:** the files the package takes in (`package.json:112-122`) and its test (`tests/desktop-packaging.test.mjs`); U1-3.
- **Rules:**
  - The limit follows PERF-BUDGET-03.
  - With step 4 the package gains three of the server's, `@xterm/headless`, `@xterm/addon-serialize` and `@xterm/addon-unicode11` (S4-81), about 2 MB as installed. Used in the bundle alone, and so development dependencies, are `@xterm/xterm`, `@xterm/addon-fit`, `@xterm/addon-search`, `pdfjs-dist`, CodeMirror 6 and what draws formulas and diagrams (CONV-TEXT-05). What else a chapter needs is named in it before it is added.
  - The command of the installed app (`bin/`), the start page and the installer's own script are among the files the package takes in (DESKTOP-COMMAND-01, DESKTOP-START-01, DESKTOP-UPDATE-01).
- **Checks:**
  - a. Given the package's file list, then it names `ui-next/dist/**/*`, from M4 also `bin/**/*`.
  - b. Given the production dependencies, then none is used only by the new UI's bundle.
  - c. Given the packed size worked out, then it is within its recorded limit.
- **Test hooks:** the packaging test (`tests/desktop-packaging.test.mjs`).
- **Sources:** `package.json:112-122`; `tests/desktop-packaging.test.mjs`.

### PERF-BUDGET-05 The parts of step 4

- **Milestone:** M4.
- **What is measured:** each of these is code of its own that loads with the first use of it and counts in none of the first load. Its scripts are measured apart, as gzip bytes. The sizes are targets until the part is built; its limit is then the size measured, by PERF-BUDGET-03. What else is measured of a part, its times and counts, stands in its chapter under "What loads when, and what is measured".

  | Part | Loads with | Target, gzip | Item |
  |---|---|---|---|
  | The panel's frame: tabs, the row of what is open, the shared list | the panel's first opening | 12 KB | PANEL-TABS-01 |
  | Overview | its first showing | 8 KB | PANEL-OVERVIEW-01 |
  | Files: the tree, finding, searching | Files' first showing | 16 KB | FILES-TREE-01 |
  | The viewer of text | the first open file | 16 KB, and the colours there are (PERF-BUDGET-02) | FILES-VIEW-01 |
  | The other kinds of files, in three parts | the first such file | 45 KB together | FILES-KINDS-01 |
  | PDF, with its worker | the first PDF | 420 KB | FILES-KINDS-01 |
  | The editor | the first Edit | 115 KB | FILES-EDIT-01 |
  | Diff: the list, the blocks, remarks | Diff's first showing | 24 KB | DIFF-VIEW-01 |
  | Log | its first showing | 16 KB | PANEL-LOG-01 |
  | Git: the tab, committing, branches, stashes, conflicts, commits, worktrees | Git's first showing | 30 KB | GIT-TAB-01 |
  | A pull request or an issue | the first one opened | 35 KB | GIT-PULL-01 |
  | The lists of pull requests and issues | the first of them | 8 KB | GIT-PULLS-01 |
  | A tour, putting a project online, moving a thread, the form of a worktree | the first press on each | 12 KB together | GIT-TOUR-01, GIT-PUBLISH-01, WORKTREE-MOVE-01, WORKTREE-LIST-01 |
  | The line of a pull request | the first place that shows one | 3 KB | GIT-NEXT-01 |
  | Going back, the picker of the folder, the card of a worktree | the first use of each | 7 KB together | CHECKPOINT-BACK-01, WORKTREE-MAKE-01, WORKTREE-SETUP-01 |
  | Browser: Start, the bar, the address line, the page's line and place | its first showing | 22 KB | BROWSER-TAB-01 |
  | Pointing at a page, and trying a change | the first Point | 12 KB | BROWSER-POINT-01 |
  | The strip with a page's console and requests | its first opening | 6 KB | BROWSER-INSIDE-01 |
  | The small picture of a page an agent works in | an agent's first step in a page out of view | 4 KB | BROWSER-AGENT-01 |
  | The section Browser of Settings | its first showing | 8 KB | BROWSER-SIGNINS-01 |
  | Work: the tab, the goal, checks, helpers, the background, the form of a helper | its first showing | 24 KB | AGENTS-TAB-01 |
  | The lines of Work at a turn's and at the thread's end | the first thread that has one | 3 KB | GOAL-FOLLOW-01 |
  | A comparison, and several models in the picker | the first use of "Several models" | 8 KB | AGENTS-MODELS-01 |
  | The page Running | its first showing | 7 KB | AGENTS-RUNNING-01 |
  | The page Timetable, with the form of a task | its first showing, or the first new task | 14 KB | SCHEDULE-PAGE-01 |
  | The terminals' drawer: its row, the places, the menus, the notes, the question | its first opening, or the first terminal in the panel | 12 KB, and the emulator (PERF-BUDGET-02) | TERMINAL-DRAWER-01 |
  | The header's action, its list and its Stop | a thread in a project that has actions | 3 KB | TERMINAL-ACTIONS-01 |
  | The palette of step 4: six groups, the ranking, the words commands are found by | the palette's first opening | 14 KB | PALETTE-LIST-01 |
  | The find bar with its marks, and the line in a gap | the first Mod+F, or the first place to go to that is not loaded | 6 KB | FIND-BAR-01 |
  | A thread's menu in full, and naming in place | the first menu, at a row or at the title | 5 KB | SIDEBAR-MENU-01 |
  | The list's View, by project, narrowed | the first press on View, or the list where one of them is on | 4 KB | SIDEBAR-VIEW-01 |
  | Sections and pulling rows | a section's menu, or the first 5 px of a pull | 6 KB | SIDEBAR-SECTIONS-01 |
  | Several threads at once | the first picked row | 3 KB | SIDEBAR-BULK-01 |
  | Snooze: the times and the dialog | the first Snooze | 4 KB | SIDEBAR-SNOOZE-01 |
  | The page All threads | its first showing | 6 KB | SIDEBAR-ALL-01 |
  | The field that links | its first opening | 3 KB | SIDEBAR-LINKS-01 |
  | The page Projects, with an opened project | its first showing | 12 KB | PROJECT-PAGE-01 |
  | A project's actions and hooks | the first project opened | 7 KB | PROJECT-ACTIONS-01 |
  | Adding, making and cloning a project | the first press on each | 8 KB together | PROJECT-CLONE-01 |
  | A project's menu, and moving a thread | the first press | 3 KB | PROJECT-MENU-01 |
  | A folder that is gone | the first one that is | 2 KB | PROJECT-GONE-01 |
  | The page Environments | its first showing | 9 KB | PROJECT-ENV-01 |
  | Links in a text: looking names up, cards, menus | the first finished text near the view | 6 KB | CONV-LINKS-01 |
  | Quoting, marking and copying | at rest after the first reply | 5 KB | CONV-QUOTE-01, CONV-EXPORT-01 |
  | The marks at the edge | after the first page of a thread of three messages | 3 KB | CONV-MAP-01 |
  | Tables' copies, boxes, folded parts, the buttons of code | the first such block | 5 KB | CONV-TEXT-05, CONV-CODE-01 |
  | The picture viewer | the first picture that is pressed | 9 KB | CONV-VIEWER-01 |
  | Pages and small apps in a reply | the first card near the view | 7 KB | CONV-EMBED-01, CONV-APP-01 |
  | All of an output, hits | the first "All of it", the first search opened | 5 KB | CONV-OUTPUT-01 |
  | The side question, the form of a file, the lines of a fork | the first use of each | 6 KB together | CONV-SIDE-01, CONV-EXPORT-01 |
  | The menu at +, drafts aside, sending the other way, the foot in a narrow window | the first press on each | 7 KB together | COMPOSER-PARTS-01, COMPOSER-ASIDE-01 |
  | What `@`, `#` and `$` find beyond files, the card of a skill | the first of these signs | 8 KB | COMPOSER-MENTION-01, COMPOSER-SKILL-01 |
  | Recipes: the list and the form | the first opening | 7 KB | COMPOSER-RECIPE-01 |
  | Making a photo fit | the first photo that needs it | 3 KB | COMPOSER-ATTACH-01 |
  | Drawing on a picture | the first "Draw on it" | 9 KB | COMPOSER-DRAW-01 |
  | Hidden keys | the first paste that may hold one, and `/secret` | 6 KB | COMPOSER-SECRET-01 |
  | Dictation and voice | the first press on the microphone | 9 KB, and the program and model outside the window | COMPOSER-DICTATE-01, COMPOSER-VOICE-01 |
  | The styled message box | the switch, once it is on | 4 KB, and the editor | COMPOSER-WRITE-01 |
  | A file's card | the first press on one | 2 KB, and what FILES-KINDS-01 has for its kind | COMPOSER-CHIP-01 |
  | The card for a password, a token or a code | the page's first rest | 3 KB | REQUEST-SECRET-01 |
  | The section Dictation of Settings | its first showing | 7 KB | COMPOSER-DICTATE-01 |
  | The menu of the right mouse button | the first press of it | 3 KB | DESKTOP-MENU-01 |
  | The header of a window of its own | the first such window | 2 KB | DESKTOP-WINDOWS-01 |
  | The question before quitting, the line over a draft of a link, the list of windows for a picture | the first use of each | 5 KB together | DESKTOP-START-01, DESKTOP-LINKS-01, DESKTOP-PICTURES-01 |
  | Programs from outside, in Settings | the first opening of the list | 3 KB | DESKTOP-OUTSIDE-01 |
  | The lines after a restart, a harness that failed, the question before it starts anew | the first thread that has one | 4 KB together | RECOVERY-RESTART-01, RECOVERY-HARNESS-01 |
  | The notice of a computer that runs low, with its two menus | the first such notice | 2 KB | RECOVERY-ROOM-01 |
- **States:** target / limit (PERF-BUDGET-03).
- **Data:** `bundleReport`'s lazy chunks (`scripts/perf/lib/bundle.mjs:43-46`), each part named by the file it begins with.
- **Rules:**
  - A part that several of these share, as the diff in a pull request, is counted once, with the one that owns it.
  - The packages that come with these parts are in PERF-BUDGET-04.
  - A part whose code is asked for by a press does what was pressed once it is in (PERF-PRESS-01).
  - Together they are the lazy app code of PERF-BUDGET-02, whose target counts those of M1 to M3. From M4 on each part is held by its own line here, and their sum is measured and written down with each release.
  - A part whose code cannot be had says so in its own place (LAYOUT-ERROR-03).
- **Checks:**
  - a. Given a production build, then each part of the table is a script of its own and within its target or limit, and none of them is in the initial set.
  - b. Given a thread opened with the panel closed, then none of them is loaded; given the panel opened on Overview, then its frame and Overview are, and nothing else.
  - c. Given a text file opened, then neither the PDF reader nor the editor is loaded.
  - d. Given each part's script that cannot be had, then its place says so with Reload, by mouse, by keyboard and from a line that leads there, and every other part works (LEDGER-PERF-34, LEDGER-PERF-35, LEDGER-PERF-36).
- **Test hooks:** the test "B11-next", which gives each part by its name; the e2e suite records the scripts the page loads.
- **Sources:** `scripts/perf/lib/bundle.mjs:29-49`; `tests/bundle-budgets.test.mjs:235`; PERF-BUDGET-02; PERF-BUDGET-03; PERF-BUDGET-04; LEDGER-PERF-34, LEDGER-PERF-35, LEDGER-PERF-36, LEDGER-PERF-49.

### PERF-PRESS-01 A press before the code of its part is in

- **Milestone:** M4.
- **What is measured:** a press whose part is not loaded yet does what it is for in the first frame in which its code is there, once, and never something the person did not ask for any more. It is measured with each part's scripts held back for 1.5 s, and once more with scripts that cannot be had.

  | Pressed | Meanwhile | Once its code is in |
  |---|---|---|
  | Edit from here, Compact, a fresh start (LEDGER-PERF-30) | the button stays pressed, and the conversation goes on | the question or the act, for that message; nothing when another thread or draft was opened since |
  | a send in the background, or to several models (LEDGER-PERF-31, LEDGER-PERF-32) | "Sending", and a second press does nothing | it goes once, with what the draft held as it was pressed; what was typed or attached since stays for the next one; nothing goes once a thread was opened, whose draft stays |
  | a picture of a window that waits as the window opens (LEDGER-PERF-31) | nothing | it is a chip of the draft that shows |
  | a new thread in a new worktree (LEDGER-PERF-37) | "Sending" | the worktree is made and the message goes; no worktree is made before |
  | a linked thread, a pull request, a file, a page, wherever its name stands (LEDGER-PERF-33) | the name stays pressed | it opens once, also when it was pressed twice; nothing when something else was opened since |
  | a tab of the panel, a page of the main column, the drawer, Settings (LEDGER-PERF-34, LEDGER-PERF-36) | its place says "Opening Diff" from 200 ms on, the keyboard on the tab | it is drawn, and from then on at once |
  | Quote, Snooze, `/goal`, `/restart` (LEDGER-PERF-40, LEDGER-PERF-44) | the button stays pressed, words stay marked | the act, for the words marked then |
  | Mod+F (LEDGER-PERF-40, LEDGER-PERF-41) | the keys typed go into the bar that comes | the bar with those words; nothing when a new thread or another one was opened since, and the keyboard is in that message box |
  | Ctrl+K, with words (LEDGER-PERF-43) | the field is there, its lists come | threads by name first, then what else was found |
- **States:** pressed and waiting / done / dropped, as what it was for no longer shows / could not be had.
- **Data:** `lazyPart` (`ui-next/src/app/lazy-part.tsx`), which loads a part once, and what a press on it was for; the classic loads such code at rest after its first drawing (`idleParts`, `loadTurnSupport`, `ui/src/App.jsx`), and its tests hold what a press before that does (`ui/e2e/idle-loaded-actions.spec.js`, `ui/e2e/idle-loaded-parts.spec.js`, `ui/e2e/lazy-chunks.spec.js`).
- **Rules:**
  - A press is kept with what it is about: the thread or the draft, the words, the marked place, the item. It is dropped when that does not show any more, and by a later press on something else.
  - Nothing is sent, made or changed before the code is in.
  - **Code that cannot be had** says so where the act would have shown, with Reload (LAYOUT-ERROR-03): in the tab's place, over the marked words, in the note line, under the palette's field. The draft, its files and the marked words stay, the keyboard stays where it was, no layer opens over the conversation, and the next press tries again. A search that could not be loaded says that messages were not searched, and threads are still found by name (LEDGER-PERF-42, LEDGER-PERF-43, LEDGER-PERF-44).
  - Of a part that has a list of its own inside, only that list says so, and the part stays (LEDGER-PERF-35).
  - What the server does by itself needs no code of the window: a turn's checks and what goes on after a restart no longer wait for a window that loaded (GOAL-CHECKS-01, RECOVERY-RESTART-01), so of LEDGER-PERF-38 and LEDGER-PERF-39 only the words that stand in the thread are left.
  - Once the first screen is drawn and the page has been at rest for a second, the small parts that are pressed most load by themselves, one after the other: the menus of a row and of a file, quoting, the find bar, snoozing. None loads while a turn streams into the open thread.
  - Nobody waits for a press twice: a part is asked for once, whoever needs it.
- **Checks:**
  - a. Given the script of Edit from here held for 1.5 s and the action pressed twice, then one question comes; given a new thread opened meanwhile, then none does (LEDGER-PERF-30).
  - b. Given a send to two models pressed before its code is in and "and tabs" typed after it, then two threads begin with the first words, and "and tabs" is in the message box (LEDGER-PERF-31, LEDGER-PERF-32).
  - c. Given a new thread in a worktree and the code of the send that cannot be had, then no worktree is made at any try, and the message stays (LEDGER-PERF-37).
  - d. Given Mod+F and "off" typed while the bar is on its way, then it comes with "off"; given Ctrl+N pressed in between, then no bar comes and the keyboard is in the new draft; given it cannot be had, then the note line says so (LEDGER-PERF-40 to LEDGER-PERF-42).
  - e. Given Log pressed for the first time by mouse, by key and by a line that leads there, then its place says "Opening Log" from 200 ms on and draws; given its script cannot be had, then its place says so with Reload and the other tabs draw (LEDGER-PERF-34, LEDGER-PERF-36).
  - f. Given a linked thread pressed twice, then it opens once (LEDGER-PERF-33).
  - g. Given the search of messages that cannot be loaded, then the palette says so in the messages' place while names are typed, and finds threads by name (LEDGER-PERF-43).
- **Test hooks:** `aria-busy` on what was pressed; `data-tb="part.failed"`, `data-tb="part.reload"`; `data-tb="panel.opening"`; the e2e suite holds back or refuses the scripts of a part by its name.
- **Sources:** `ui-next/src/app/lazy-part.tsx`; `ui/e2e/idle-loaded-actions.spec.js`; `ui/e2e/idle-loaded-parts.spec.js`; `ui/e2e/lazy-chunks.spec.js`; LAYOUT-ERROR-03; COMPONENT-PRESS-01; PERF-BUDGET-05; LEDGER-PERF-30 to LEDGER-PERF-44.

### PERF-REST-01 What is quiet gives its memory back

- **Milestone:** M4.
- **What is measured:** the memory and the number of programs with 20 threads of four harnesses open, each of which ran a command, ten minutes after the last of them did something: no program of a harness is left, and with one message sent the first word comes at most one start of that harness later than from one that never rested. And with ten MCP servers set up: how many run after ten threads were opened and one message sent to each without a call of a server: none.
- **States:** a harness: at work / with something running on / quiet / at rest / starting again. An MCP server's program: not started / starting / running / at rest / it does not start.
- **Data:** a session of an ACP harness, OpenCode or Muse Code is let go after ten quiet minutes, but one that ever ran a command is kept until its thread closes, which most are (`sessionLeftWork`, `SESSION_IDLE_MS`, `src/agent-relay.mjs:1018-1022`; `sweepIdleSessions`, `:1521-1548`); Claude Code after half an hour (`#scheduleIdle`, `src/claude-agent-session.mjs:1265-1280`); Codex after ten minutes (`src/codex-threads.mjs:22-24`, `:728-735`). One idle harness holds 140 to 500 MB (`src/agent-relay.mjs:1006-1017`). Every session starts all of its MCP servers (`src/mcp-registry.mjs:57-79`; `src/claude-agent-session.mjs:1220`).

  S4-149:
  - **Harnesses.** Whether something of a session still runs is known by AGENTS-BACKGROUND-01's list, so every harness goes by one rule: at rest ten minutes after its last sign, when no turn runs, nothing waits for the person, nothing runs on, no wake is planned, and its harness can take the conversation up again. Its program ends with what it started (RECOVERY-END-01). The next message starts it again, and the working line says so ("Starting Claude Code", CONV-LIVE-01).
  - **MCP servers.** A program is started by the first call of one of its tools. Until then Trebell Code answers for it: it is what each session is given in the server's place (S3-43's address, or the small program where a harness takes no addresses), and it answers what the server is and which tools it has from what the server itself last said (S3-42, kept with its version and a mark of its settings). The program ends 15 minutes after its last call, and with its session. The server's form has "Starts": With its first use, as it comes, or With every thread (CONNECT-SERVER-01); in `agentServers` it is `starts`, `use` or `thread`.
- **Rules:**
  - What the person allowed for the session holds over a rest; they do not see that one ended. It ends with a restart of Trebell Code, with "Start the agent anew" and with the thread put away.
  - When memory runs low quiet harnesses rest at once (RECOVERY-ROOM-01). The thread that shows rests like any other, and looking at it starts nothing.
  - A thread at rest reads "Rests, and starts again with the next message" in Log (PANEL-HARNESS-01), and nothing of it in the list.
  - A server that Trebell Code has never asked is started with its first session, asked, and may rest from then on. When its program is started and says other tools than were kept, the kept ones are renewed, and the session is told as the protocol has it (`notifications/tools/list_changed`); Trebell Native takes them with its next turn, as it takes any change today.
  - **What Trebell Native sends to its model is byte for byte the same** for the same servers: names, words and order of the tools are those the server said.
  - A first call that finds the server cannot be started fails as a call, with what the server said, and the turn has the line of CONNECT-REACH-01 (`failed`). The call waits for the start as long as it waits for an answer.
  - A server that keeps something between calls, a sign-in in a browser of its own, say, is for "With every thread"; the form's sentence says so: "One that keeps something in memory between calls should start with every thread."
  - Web servers of the protocol are asked by address and have no program; Trebell Code's own server `trebell` is always there.
- **Checks:**
  - a. Given a Cursor thread that ran `npm test`, when ten quiet minutes have passed, then its programs are gone and its next message starts it with the conversation known (P-389).
  - b. Given one that left `npm run dev` running, then it is there after an hour, and the server answers.
  - c. Given a Claude Code thread quiet for ten minutes with "Allow session" given to `npm test`, then after the rest that command runs without a question.
  - d. Given ten servers and ten threads, then no program of a server runs until an agent calls a tool; the call starts one, is answered, and 16 minutes later the program is gone (P-685).
  - e. Given a server set to With every thread, then it runs with each session.
  - f. Given a server whose new version has one tool more, then after its first start each harness knows of it, and Trebell Native's next turn has it.
  - g. Given Trebell Native and the servers of a, then its requests equal those of today (`tests/native-one-config-parity.test.mjs`).
- **Test hooks:** `data-tb="connection.field"` with `data-tb-field="starts"`; `log.fact` with `data-tb-fact="session"`; the server's tests count the programs and drive the clock (`TREBELL_AGENT_SESSION_IDLE_MS`); `scripts/perf/harness-sessions.mjs`.
- **Sources:** `src/agent-relay.mjs:1008-1046`, `:1521-1560`; `src/claude-agent-session.mjs:38`, `:1215-1280`; `src/codex-threads.mjs:22-24`, `:728-735`; `src/mcp-registry.mjs:57-79`; `src/native-mcp-broker.mjs:175-240`; `ui/e2e/harness-idle-release.spec.js`; AGENTS-BACKGROUND-01; CONNECT-REACH-01; CONNECT-TOOLS-01; PANEL-HARNESS-01.

## The checks

### PERF-P1 A streamed delta draws only the row it grows

- **Milestone:** M1.
- **What is measured:** a reply streaming into a thread of 40 turns (each a message, a command with output and a short reply), at 24 characters a delta and 32 deltas a second, for 4 s:
  - the rows that draw: only the growing row, at most once a frame; every other row 0 times, except the working line's clock, at most once a second; the sidebar, the header, the panel and the composer 0 times;
  - the elements Chrome restyles for each delta, from a trace's style recalculations (their element counts): at most 40.
- **States:** streaming.
- **Data:** the probe's `rowRenders` and region counts; the classic's B23 and its limit of 40 elements a delta (`ui/e2e/perf-budgets.spec.js:278-280`); text kept per item and drawn once a frame (PRIN-CALM-01).
- **Rules:**
  - A row reads its own item from the store, so a delta wakes only that row.
- **Checks:**
  - a. Given the stream above, then `rowRenders` grows only for the streaming row (and the working line, at most once a second), and the region counts stay at 0.
  - b. Given the trace of the same 4 s, then the elements restyled per delta are at most 40.
- **Test hooks:** `window.__tbPerf.rowRenders`, `data-tb-row-id`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:278-360`; LEDGER-PERF-20.

### PERF-P2 A streamed reply never parses its finished blocks again

- **Milestone:** M1.
- **What is measured:** a 20 KB Markdown reply streamed at 24 characters a delta and 32 deltas a second:
  - no single Markdown parse longer than 4 KB of text (each finished block and the open tail of the test reply are under 1 KB);
  - at most 200,000 characters parsed in all;
  - at most 17 commits a second: the 16 the classic's B16 holds for this stream, one for each batch the server sends, and 1 for the working line's clock, which ticks once a second and which the classic does not have;
  - the finished reply's HTML equals what the stream showed last.
- **States:** streaming / finished.
- **Data:** the probe's `markdownParses`; the classic's B16 and its limits, 16 commits a second among them (`ui/e2e/perf-budgets.spec.js:43`, `:50-80`); the server sends the first piece of a text at once and then starts a 50 ms timer at the first delta after each send (`src/agent-relay.mjs:2059-2060`, WIRE-STREAM-01), so a delta every 31.25 ms gives a send every 62.5 ms, 16 a second; the working line's clock (PRIN-VOICE-02); the classic's block splitter (`ui/src/markdown-blocks.js:1-7`), which the new UI carries over with its tests (U1-8).
- **Rules:**
  - Finished blocks are parsed once and kept; only the open tail is parsed again as it grows.
  - A batch from the server makes at most one commit; besides the batches, only the working line's clock commits, once a second.
- **Checks:**
  - a. Given the stream above, then no entry of `markdownParses` exceeds 4,096 characters and their sum is at most 200,000.
  - b. Given the same stream, then the commits counted through React's development hook average at most 17 a second, measured over the same span as B16 (from the send until the streamed text stops growing).
  - c. Given the turn's end, then the finished reply's HTML equals the streamed HTML it replaced.
- **Test hooks:** `window.__tbPerf.markdownParses`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:43-80`; `ui/src/markdown-blocks.js:1-7`; LEDGER-PERF-15.

### PERF-P3 Typing draws only the composer

- **Milestone:** M1, M4 (with the panel, a terminal or a page of Browser in view).
- **What is measured:** a 54-character sentence typed into the composer at one key every 20 ms, in a thread of 40 turns:
  - the composer draws at most once a key; the conversation's rows, the sidebar, the header and the panel 0 times;
  - the elements Chrome restyles per key, from a trace's style recalculations: at most 12.
- **States:** typing.
- **Data:** the probe's counts; the classic's B20 and its limit of 12 elements a key (`ui/e2e/perf-budgets.spec.js:239-264`); the classic's check that typing does not redraw the sidebar (LEDGER-PERF-23).
- **Rules:**
  - The shortcut table is consulted for no plain key typed in a field (PRIN-KEYS-01).
  - From M4 it holds as well with a terminal in view that prints 10 MB a second (TERMINAL-SCREEN-01), with a page of Browser that keeps its own process busy (BROWSER-TAB-01), and with the panel open on any tab.
- **Checks:**
  - a. Given the sentence typed, then `composerRenders` grew by at most 54 and every other count by 0.
  - b. Given the trace of the typing, then the elements restyled per key are at most 12.
- **Test hooks:** `window.__tbPerf.composerRenders`, `window.__tbPerf.rowRenders`.
- **Sources:** `ui/e2e/perf-budgets.spec.js:239-264`; LEDGER-PERF-19, LEDGER-PERF-23.

### PERF-P4 Memory stays flat over 30 thread opens

- **Milestone:** M1.
- **What is measured:** six threads (two short ones, one of 40 turns, one with a 24 KB reply, one of 40 long replies and one of 300 turns) are opened once each, then a new draft, and the page settles; the JavaScript heap, the DOM nodes and the event listeners are read after two garbage collections. Then 30 more opens cycle through the six, the draft again, and the same reading: the heap grows at most 1.5 MB, the nodes at most 60, the listeners at most 10.
- **States:** before / after the 30 opens.
- **Data:** the classic's B24 and its limits (`ui/e2e/perf-budgets.spec.js:371-413`); the timeline cache of the 10 threads opened last (03-conversation), which holds all six before the first reading, so both readings include it.
- **Rules:**
  - What the cache keeps is bounded by its 10 threads, not by how often they are opened.
- **Checks:**
  - a. Given the procedure above, then the heap grows at most 1.5 MB, the nodes at most 60 and the listeners at most 10.
- **Test hooks:** Chromium's performance metrics (`JSHeapUsedSize`, `Nodes`, `JSEventListeners`) read through the test's DevTools session.
- **Sources:** `ui/e2e/perf-budgets.spec.js:371-413`; LEDGER-PERF-21.

### PERF-P5 Opening a short thread asks at most 5 requests

- **Milestone:** M1.
- **What is measured:** from the click on a short thread's row, not opened before, until its history shows and 1.5 s more: the HTTP requests to `/api/*` and the requests on the sockets, together, at most 5. The opening itself is two or three of them: `thread/resume`, `thread/turns/list`, and `trebell/thread/seen` when the thread was unseen.
- **States:** opening.
- **Data:** the classic's B13 and its limit of 5 (`ui/e2e/perf-budgets.spec.js:207-233`), which counts HTTP alone, the thread itself coming over the socket; WIRE-RESUME-01, WIRE-HISTORY-01, WIRE-FEED-04.
- **Rules:**
  - Opening a thread reads nothing the feed already gives (its title, status, project, pull requests).
- **Checks:**
  - a. Given two short threads listed, one of them unseen, and the page settled, when the person clicks the unseen one, then the page sends at most 5 requests in all from the click until 1.5 s after its history shows.
- **Test hooks:** the e2e suite records HTTP requests and the socket's outgoing frames.
- **Sources:** `ui/e2e/perf-budgets.spec.js:207-233`; LEDGER-PERF-18.

### PERF-P6 Nothing animates or asks at idle

- **Milestone:** M1 (the chat, the start screen, the error screen), M3 (Settings, Usage and Welcome), M4 (the panel's tabs, the pages, the drawer, the palette, a window of its own).
- **What is measured:** on a chat after a finished turn, on the start screen, on the error screen and, from M3, with Settings or Usage open and on Welcome, and from M4 with the panel on each of its tabs, on each page of the main column, with the drawer open on a shell that waits, with the palette open and nothing typed, and in a window of a single thread: once the page has settled for 1.5 s with the pointer away, no animation with infinite iterations runs; then for 10 s, the page sends no HTTP request and no request on its sockets. What the server pushes does not count.
- **States:** idle.
- **Data:** the classic's B15 (`ui/e2e/perf-budgets.spec.js:16`, `:23-38`) and its polling budgets (`:114-155`); LEDGER-PERF-48; PRIN-MOTION-01.
- **Rules:**
  - Nothing polls while nothing runs: what the right panel shows comes as pushes while the panel is open (S4-2); until then a panel that must poll does so only while it shows.
  - From M4 no window asks for anything on a clock. Where the classic asked, the server now tells:

    | The classic asked for | From M4 |
    |---|---|
    | the state of Git, every 3.5 s with the window in front, every 30 s behind, at once when it came to the front, never while hidden or while the last answer was on its way (LEDGER-PERF-46, LEDGER-PERF-57) | the folder's watch (FILES-LIVE-01, S4-2). Only where a system does not tell of changes does the server look, by SETTINGS-BACKGROUND-01's paces, one look at a time, and at once when a window comes to the front |
    | what a thread's context and its harness are, from the start (LEDGER-PERF-48) | read as Overview or Log shows |
    | the pull requests of a branch (LEDGER-PERF-48) | GIT-SYNC-01 and GIT-PULL-01, by the server, for what shows |
    | whether a snoozed thread is due, and whether one is to be settled (LEDGER-PERF-48) | the server's one clock to the next time (WIRE-COEXIST-04) |
    | anything while the window is hidden (LEDGER-PERF-64) | nothing is drawn while it is hidden, and it takes in what came as it shows again |
  - The server's own clocks run only while there is something to look at, and rest as SETTINGS-BACKGROUND-01 says.
  - The number of what is pushed to a window at rest is 0 as well: a thread that works elsewhere sends its row and nothing else.
- **Checks:**
  - a. Given each screen above settled, then `document.getAnimations()` holds no running animation with infinite iterations.
  - b. Given each screen settled, then the page sends no request for 10 s.
  - c. (M4) Given a project's thread left open for ten minutes with Git open and nothing changed, then the window sent nothing and the server started no Git; given a file changed from outside, then Git shows it within a second (LEDGER-PERF-46, LEDGER-PERF-57).
  - d. (M4) Given the window hidden for a minute while a file changes ten times, then nothing was drawn, and shown again it has the last state after one read (LEDGER-PERF-64).
- **Test hooks:** `document.getAnimations()`; the e2e suite's request records; `data-tb-loop` (PRIN-MOTION-01).
- **Sources:** `ui/e2e/perf-budgets.spec.js:16-38`, `:114-155`; `ui/src/focus-poll.js:1-30`; `ui/src/visibility-poll.js:1-24`; FILES-LIVE-01; SETTINGS-BACKGROUND-01; LEDGER-PERF-14, LEDGER-PERF-46, LEDGER-PERF-48, LEDGER-PERF-57, LEDGER-PERF-64.

### PERF-P7 The first reply after a load reads as Markdown

- **Milestone:** M1.
- **What is measured:** after a fresh load of `/next/`, the first reply that streams shows as rendered Markdown from its first frame: an observer over the conversation records every text node added, and none holds the reply's Markdown source (a heading's `## `, a bold's `**`, a code fence) as plain text.
- **States:** the renderer loading / loaded.
- **Data:** the classic's B11 check in the browser (`ui/e2e/perf-budgets.spec.js:161-174`); the renderer loaded as the app boots (PERF-BUDGET-01).
- **Rules:**
  - Until the renderer has loaded, a reply's text is held and the working line shows; it is never drawn as plain text first.
- **Checks:**
  - a. Given a fresh load and a scripted reply beginning "## The relay" with bold text and a code block, then no text node added during the stream holds "## " or "**", and the heading and the bold show as such.
- **Test hooks:** the observer installed by the test before the page's scripts run.
- **Sources:** `ui/e2e/perf-budgets.spec.js:161-174`; LEDGER-PERF-16.

### PERF-P8 A long thread opens fast and scrolls without long tasks

- **Milestone:** M4 (it needs the server's bounded history, S4-4); from M1 the new UI's part is measured and reported, not held.
- **What is measured:** a thread of 1,000 turns, each a message, a command and a reply:
  - from the click to the first frame that shows its newest turn: at most 300 ms, and at most 100 ms when the thread is in the timeline cache;
  - a sweep from its end to its start, 40 wheel steps of 800 px, 50 ms apart: no task on the main thread over 50 ms;
  - with S4-4, what an answer weighs and takes: a page of 50 folded turns at most 200 KB and 30 ms of the server's time, whatever their steps printed.
- **States:** opening / opening from the cache / scrolling. A turn: folded, its steps not loaded / its steps on the way / whole.
- **Data:** today the store reads and parses a whole thread before it pages it (`src/agent-thread-store.mjs:145-156`), which S4-4 changes; the classic keeps only nearby rows drawn (LEDGER-PERF-13) and a bounded sidebar (LEDGER-PERF-24).

  S4-4, for a window whose hello takes the feature `foldedTurns`:

  ```
  → {"id":13,"method":"thread/turns/list","params":{"threadId":"th-41","limit":50,"sortDirection":"desc","itemsView":"folded"}}
  ← {"id":13,"result":{"data":[{"id":"tu-7","status":"completed","startedAtMs":1765350000120,"durationMs":184310,"model":"gpt-5.6","itemsView":"folded",
      "steps":{"count":9,"failed":1,"bytes":412000},"items":[{"type":"userMessage","id":"user-tu-7","content":[{"type":"text","text":"Fix the offsets"}]},{"type":"textSegment","id":"segment-tu-7-6","phase":"final","text":"Done."}]}],"nextCursor":"agent-turn-v1:dHUtNg"}}
  → {"id":14,"method":"trebell/turn/read","params":{"threadId":"th-41","turnId":"tu-7"}}
  ← {"id":14,"result":{"turn":{"id":"tu-7","itemsView":"full","items":[{"type":"commandExecution","id":"call_b2","output":"…","cut":{"bytes":240000,"shown":4096}}]}}}
  ```

  A folded turn holds the items that stay in view after the fold (CONV-FOLD-02), by one rule that the server and the window read from one module, and `steps` for its line. The thread's newest turn when it was stopped, and a turn that runs, come whole. `trebell/turn/read` gives one turn whole, each output over 4 KB cut to its first and last lines with `cut`, and `trebell/item/read` gives such an output in full (WIRE-READ-01). The store reads the rows of a page alone, by its own order (`agent_turns_thread_order_idx`, `src/sqlite-agent-thread-store.mjs:70`), and keeps a turn's folded form beside it, written as the turn ends. For turns from before it is made as they are first read, a few at a time (RECOVERY-START-01's kind of change that only adds). Codex keeps its own turns: its pages come whole (`turns`, `src/codex-threads.mjs:329-337`), the server folds them as it hands them on, and for `trebell/turn/read` it reads Codex's pages again until it has the turn. A turn that is not in the thread is refused with -32602 and `data.reason` `no-turn`.
- **Rules:**
  - Only the rows near the view are drawn; a row's height is estimated from its kind and its length (lines of text at the lane's width, lines of code) until it is measured, once (`docs/ui-spec/notes/virtual-list.md`).
  - A folded turn's line says its count of steps, its failures and its time from `steps`, exactly as when it was whole (CONV-FOLD-01). Opened, its rows come in their places; from 200 ms on the line says "Reading its steps", and steps that cannot be read say so in their place with Retry. A turn that was opened stays whole while the thread is kept.
  - What a turn did to files stays with a folded one (`changes`, WIRE-CHANGES-01), and so do its checks (GOAL-CHECKS-01). A file pressed there reads the turn's steps first, as an opened fold does (CONV-CHANGES-01).
  - Pages are of 50 turns, the first of 20, so the newest shows as soon as before.
  - What is not loaded is still found, quoted, copied, forked from and exported: those ask the server (FIND-BAR-01, CONV-EXPORT-01), and what a model is given comes from the store, as before.
  - A window without the feature gets whole turns, as does a classic one.
- **Checks:**
  - a. Given the thread, when the person clicks it, then its newest turn shows within 300 ms (middle of three runs); opened again from the cache, within 100 ms.
  - b. Given the sweep, then the long tasks the page records during it are none over 50 ms.
  - c. (S4-4) Given a thread of 200 turns whose steps printed 40 MB together, then its first page is under 200 KB, the store reads 20 rows for it, and each line reads as it did with whole turns; a press on one shows its nine steps within 100 ms of the answer (P-648).
  - d. (S4-4) Given a command that printed 240 KB, then the opened step shows its first and last lines, and "All of it" the whole (CONV-OUTPUT-01).
  - e. (S4-4) Given a page of whole turns and one of folded ones of the same thread, then the rows drawn with every turn folded are the same.
- **Test hooks:** `PerformanceObserver` entries of type `longtask` and `mark`; `data-tb-row-id`; `data-tb="turn.working"` with `data-tb-loaded="folded|loading|full"`; schemas `turnReadParams`, `turnReadResult`, `turnsListResult`.
- **Sources:** `src/agent-thread-store.mjs:145-156`; `src/agent-relay.mjs:546-553`, `:725-745`, `:3536`; `src/sqlite-agent-thread-store.mjs:55-81`; CONV-FOLD-02; CONV-HISTORY-01; WIRE-HISTORY-01; WIRE-READ-01; LEDGER-PERF-13, LEDGER-PERF-24.

### PERF-P9 A fast stream leaves the page free

- **Milestone:** M4.
- **What is measured:** 100 deltas a second for 30 s into the open thread, 50 to a reply and 50 to a command's output, played by the perf build's frame player (U1-5) so the server's batching does not slow them: the main thread is busy at most 35% of the time (the trace's task durations on the main thread over the 30 s), and no task lasts over 50 ms.
- **States:** streaming fast.
- **Data:** the frame player of the new UI (U1-5); text drawn once a frame per item (PRIN-CALM-01).
- **Rules:**
  - Deltas that arrive within one frame are drawn in that frame's one paint.
  - The frame player stays a tool of development and test builds (P-868): it plays a recorded turn into the window, faster or step by step, and the gallery shows each part in each state, without an agent and without cost. What step 4 adds has its sequences and its pages there: each tab of the panel, the drawer, each page, each failure of 23-recovery.
- **Checks:**
  - a. Given the stream above, then the main thread's busy share over the 30 s is at most 35% (middle of three runs), and no task exceeds 50 ms.
- **Test hooks:** the trace's main-thread tasks; `PerformanceObserver` `longtask` entries.
- **Sources:** PRIN-CALM-01; WIRE-STREAM-01.

### PERF-P10 The new UI stays within its bundle budgets

- **Milestone:** M1.
- **What is measured:** PERF-BUDGET-01 and PERF-BUDGET-02, by `npm run test:budgets`, which runs B11 for the classic and B11-next for the new UI.
- **States:** within / over.
- **Data:** `tests/bundle-budgets.test.mjs`; `package.json:33`.
- **Rules:**
  - Both budgets pass before any merge that changes `ui/` or `ui-next/`.
- **Checks:**
  - a. Given the merged head, when `npm run test:budgets` runs, then B11 and B11-next both pass.
- **Test hooks:** the tests "B11" and "B11-next" in `tests/bundle-budgets.test.mjs`.
- **Sources:** `tests/bundle-budgets.test.mjs:235-244`; `package.json:33`.

### PERF-P11 Long lists, long files and large diffs are drawn in part

- **Milestone:** M4 (the conversation and the sidebar, M1: PERF-P8, SIDEBAR-LIST-01).
- **What is measured:** how much of something long is in the page, and how it scrolls:

  | What | Its size in the test | In the page at once | First drawing |
  |---|---|---|---|
  | a list of the panel, of a page or of Settings (PANEL-LIST-01) | 20,000 rows | 80 rows | 300 ms |
  | the tree of files (FILES-TREE-01) | a folder of 12,000 | 80 rows | 300 ms |
  | the changed files, commits, pull requests (GIT-TAB-01, GIT-PULLS-01) | 5,000 | 80 rows | 300 ms |
  | the lines of an open file, of an output (FILES-VIEW-01, CONV-OUTPUT-01) | 80,000 lines | 200 lines | 300 ms |
  | the lines of a diff (DIFF-VIEW-01) | 200 files with 60,000 lines | 200 lines | 300 ms |
  | the palette (PALETTE-LIST-01) | 10,000 threads, 60,000 files | 120 entries | 100 ms |

  In each, while it is scrolled from its start to its end in 40 steps, no task on the main thread takes over 50 ms, no frame shows an empty view for longer than 100 ms, and End shows the last within 100 ms.
- **States:** the first part / scrolling / at its end / more to be fetched.
- **Data:** the virtual list the conversation and the sidebar have (`ui-next/src/list/VirtualList.tsx`; `docs/ui-spec/notes/virtual-list.md`); the classic draws a first part and offers more: 120 rows of a tree, 80 changed files, 120,000 characters of a diff (`ui/src/workspace-view-window.js:1-31`), 60 entries of source control (`ui/src/source-control-window.js:1-19`).
- **Rules:**
  - Rows near the view are drawn, and the scroll bar stands for all of them, so nothing has to be asked for by a press: "Show more" is for what the server has not sent yet.
  - The count over a list is that of all of it, never of what is drawn (LEDGER-PERF-65).
  - The entry that is open, marked or has the keyboard stays in the page while the rest is scrolled away, so the keyboard is never lost (LEDGER-PERF-61).
  - What is not drawn is there all the same: it is found by the find bar, marked by Mod+A, and copied whole (FIND-BAR-01, FILES-VIEW-01).
  - A height that is not known is estimated by its kind and its length, measured once, and never moves the row being read (PERF-P8).
  - A list under 100 rows is drawn whole.
  - A screen reader hears a row's place, "412 of 5,000" (`aria-posinset`, `aria-setsize`).
  - A thing of this size comes from the server in parts as well: at most 2,000 rows or 2 MB in an answer, the next with a cursor.
- **Checks:**
  - a. Given each row of the table, then what is in the page, the first drawing and the scrolling are within it (LEDGER-PERF-47, LEDGER-PERF-50).
  - b. Given 5,000 changed files with the 4,000th open and the list scrolled to its start, then its row is in the page, ArrowDown goes to the 4,001st, and the count reads 5,000 (LEDGER-PERF-61, LEDGER-PERF-65).
  - c. Given a diff of 60,000 lines, then Mod+F finds a word on its last line, and the copy of a file's change holds all of it (LEDGER-PERF-65).
  - d. Given 60 rows, then all are in the page.
- **Test hooks:** the rows' own hooks, counted; `PerformanceObserver` entries of type `longtask`; `data-tb="panel.listCount"`.
- **Sources:** `ui-next/src/list/VirtualList.tsx`; `ui/src/workspace-view-window.js:1-31`; `ui/src/source-control-window.js:1-19`; `ui/e2e/source-control-window.spec.js`; `ui/e2e/workspace-window.spec.js`; PANEL-LIST-01; LEDGER-PERF-47, LEDGER-PERF-50, LEDGER-PERF-61, LEDGER-PERF-65.

### PERF-P12 Starting programs never holds the window

- **Milestone:** M4 (the desktop app).
- **What is measured:** on the test machine, while a reply streams into the open thread, 20 programs are started within 10 s: Git ten times, two harnesses, two terminals, a project's action, an MCP server and four hooks.
  - The main process's event loop is never held for over 50 ms, so the window moves, takes the pointer and is resized without a stutter.
  - The words of the reply come with no pause over 150 ms between two batches the stand-in sent 50 ms apart.
  - The same with a project on a network drive that went away: nothing but what needs that folder waits, and each such thing says within 2 s that the folder does not answer.
- **States:** at rest / starting programs / a folder that does not answer.
- **Data:** the server runs inside the desktop app's main process (`createGuiServer(guiServerOptions())`, `desktop/main.mjs:826-843`), which also handles the window, and on Windows each start of a program holds that process, about 4 ms as it was measured in November and far longer in a folder that does not answer (`src/git-service.mjs:87-150`). The dialogs look at a folder beside the loop already and wait 1.5 s at most (`dialogFolderCheck`, `desktop/main.mjs:279-296`).

  S4-134:
  - **The server gets a process of its own,** started by the main process (`utilityProcess.fork`, with `src/server-process.mjs`), with the same `createGuiServer`, home, port and environment as today. Its output goes to the log (RECOVERY-LOG-01). The two speak over the road of DESKTOP-TOOLS-01. So the window stands before the server does (DESKTOP-START-01), a server that ends is started again (RECOVERY-START-01), and the main process does nothing but the window's and the computer's work.
  - **No folder is trusted to answer.** Before a program is started in a folder, or something in it is read, the server knows that the folder answered within 1.5 s, by a look that runs beside its loop and counts for 30 s. One that did not is "not reached": nothing is started there, what needs it says "H:/work does not answer.", with Try again, and it is looked at again only when something needs it.
- **Rules:**
  - Whoever builds this measures first how long one start holds the server's own loop now, over 50 starts of each program of the test. Where the longest is over 10 ms in a process that does nothing else, starts go through a small program that does only that, as the shells of the terminals do by their worker (TERMINAL-SCREEN-01).
  - At most eight of the short programs Trebell Code runs for itself (Git, a harness's check, a code host's program) run at a time; the ninth waits. Turns, terminals and what the person pressed never wait for them.
  - Nothing in the server's running code waits for a program or a file while it holds the loop: a test reads the sources for `spawnSync`, `execFileSync`, `statSync` and their like outside the start and the end, with the places that are allowed named beside it.
  - The processes of a harness are read by a program of their own, as today (AGENTS-RUNNING-01).
  - A server started without the desktop app (`npm run gui`) is a process of its own already, and the same code.
  - The memory of the two together is measured and stands beside today's in the report of `scripts/perf/electron.mjs`; it may be 80 MB more.
- **Checks:**
  - a. Given the 20 starts and the stream, then the main process's longest hold is 50 ms or less and no pause between batches is over 150 ms (P-477).
  - b. Given the window pulled across the screen during them, then it follows with no step over 50 ms.
  - c. Given a project whose drive went away, then Files and Git say so within 2 s, a turn in another project streams on, and nothing else waited.
  - d. Given the server's process held for 3 s by a test, then the window moves, minimizes and closes meanwhile.
  - e. Given the server's own tests, then they pass against the process as they do against the module.
- **Test hooks:** the loop's delay of both processes, read by `scripts/perf/electron.mjs` (`monitorEventLoopDelay`); a stand-in folder that does not answer; `data-tb="folder.noAnswer"`.
- **Sources:** `desktop/main.mjs:270-296`, `:826-843`; `src/git-service.mjs:60-150`; `scripts/perf/electron.mjs`; DESKTOP-TOOLS-01; DESKTOP-START-01; TERMINAL-SCREEN-01.

### PERF-P13 The steps of a send run beside each other

- **Milestone:** M1 (the checkpoint and the context), M4 (the harness's start).
- **What is measured:** the time from Send to the moment the harness has the message, with a checkpoint of 400 ms, a repository context of 300 ms and a harness that takes 900 ms to start: at most 1,050 ms, as the longest of the three counts and not their sum.
- **States:** the submission's steps (WIRE-SUBMIT-02).
- **Data:** the checkpoint and the context are asked for together, and the context is used only once the checkpoint has answered (`src/turn-submit.mjs:634-642`). The harness is started after both, by the turn's start (`turnStep`, `:413-440`; `ensureSession`, `src/agent-relay.mjs:1465-1488`). S4-149 starts it with them, where the thread's harness is known to be ready and its program rests or was never started.
- **Rules:**
  - The notices keep their order: the checkpoint's before the context's, whichever answered first (LEDGER-PERF-45).
  - Nothing is sent to the agent before both have answered or failed. A send that is cancelled meanwhile leaves the harness started and quiet, and it rests like any (PERF-REST-01).
  - What has to come first does: the clone, the check of the files, making the thread, its worktree and its set-up (WORKTREE-MAKE-01), a compaction.
  - Trebell Native has nothing to start, and its request is the same.
  - The working line names the step that is waited for, the first in the order of WIRE-SUBMIT-02 that is not done.
- **Checks:**
  - a. Given the three times above, then the harness has the message within 1,050 ms, and the line read "Saving a checkpoint", then "Starting Codex".
  - b. Given a checkpoint that fails after the context has answered, then the checkpoint's notice stands first (LEDGER-PERF-45).
  - c. Given Cancel while all three run, then no turn begins, and the harness's program is let go after its quiet time.
- **Test hooks:** the submission's phases (WIRE-SUBMIT-02) with their times; `tests/turn-submit-*.test.mjs`.
- **Sources:** `src/turn-submit.mjs:365-440`, `:634-642`; `src/agent-relay.mjs:1465-1488`; `ui/e2e/perf-budgets.spec.js` "F4(c)"; WIRE-SUBMIT-02; LEDGER-PERF-45.

## The ledger's performance and recovery rows of M1

Every row of `ledger.md` in the performance (PERF), recovery (REC) and Trebell Native (NATIVE) areas with milestone M1, and the item that carries it. A row whose behaviour the new UI changes is marked restated, with the rule that carries it now. Several of the classic's rows are about code that loads after its first load; in the new UI that code comes with the thread's screen or is the server's work, and LAYOUT-ERROR-03 says what shows when a part cannot load.

| Ledger row | Carried by |
|---|---|
| LEDGER-PERF-1 | PERF-P8, restated: the rows near the view are drawn, whatever a turn holds, so an opened turn has no pages of steps |
| LEDGER-PERF-2 | PERF-P8 |
| LEDGER-PERF-3 | CONV-HISTORY-01, restated: earlier turns load as the person scrolls, with the conversation's own code; LAYOUT-ERROR-03 |
| LEDGER-PERF-4 | COMPOSER-QUEUE-01, restated: Send now is there once its code is; LAYOUT-ERROR-03 |
| LEDGER-PERF-5 | SIDEBAR-ALL-01, SIDEBAR-BULK-01 (M4), LAYOUT-ERROR-03 |
| LEDGER-PERF-6 | REQUEST-PLACE-01, PERF-BUDGET-01 |
| LEDGER-PERF-7 | LAYOUT-ERROR-03; LAYOUT-PAGES-01 (M4) |
| LEDGER-PERF-8 | WIRE-SUBMIT-01, restated: the server gives a new thread its tools, and a start that fails says so (WIRE-SUBMIT-04) |
| LEDGER-PERF-9 | WIRE-SUBMIT-02, restated: the server makes the context, and a turn goes without it when it cannot |
| LEDGER-PERF-10 | DESKTOP-TOOLS-01 |
| LEDGER-PERF-11 | SIDEBAR-MOVE-01, SIDEBAR-FAIL-01, restated: the rows' actions are part of the first load |
| LEDGER-PERF-12 | PALETTE-OPEN-01, PALETTE-LIST-01, SIDEBAR-SEARCH-01; the first Move up is SIDEBAR-SECTIONS-01's (M4), PERF-PRESS-01 |
| LEDGER-PERF-13 | PERF-P8 |
| LEDGER-PERF-14 | PERF-P6; Settings' modal comes in M3 |
| LEDGER-PERF-15 | PERF-P2 |
| LEDGER-PERF-16 | PERF-P7 |
| LEDGER-PERF-17 | PERF-P5, PRIN-THIN-01, restated: no window posts a catalog |
| LEDGER-PERF-18 | PERF-P5 |
| LEDGER-PERF-19 | PERF-P3 |
| LEDGER-PERF-20 | PERF-P1 |
| LEDGER-PERF-21 | PERF-P4 |
| LEDGER-PERF-22 | PROJECT-PAGE-01 (M4): no list of M1 has details to fill in |
| LEDGER-PERF-23 | PERF-P3 |
| LEDGER-PERF-24 | SIDEBAR-LIST-01, SIDEBAR-SEARCH-01 |
| LEDGER-PERF-25 | LAYOUT-ERROR-02 (the independent reads start together) |
| LEDGER-PERF-53 | CONV-STEP-02 (an opened step's text is cut to a bound), PERF-P4 (what the window keeps), restated |
| LEDGER-PERF-54 | PERF-P8, CONV-SCROLL-01, restated as LEDGER-PERF-1 |
| LEDGER-PERF-55 | PERF-P1 |
| LEDGER-PERF-56 | PERF-P8 |
| LEDGER-PERF-58 | PRIN-CALM-01, PERF-P2 |
| LEDGER-PERF-59 | PROJECT-PAGE-01 (M4) |
| LEDGER-PERF-60 | SIDEBAR-LIST-01 |
| LEDGER-PERF-62 | PRIN-CALM-01, WIRE-STREAM-02 |
| LEDGER-PERF-63 | WIRE-SUBMIT-01, WIRE-FEED-02, restated as LEDGER-PERF-17 |
| LEDGER-REC-1 | WIRE-RESYNC-02, COMPOSER-SEND-01 |
| LEDGER-REC-2 | WIRE-SUBMIT-01 (client ids) |
| LEDGER-REC-3 | WIRE-RESYNC-02, SIDEBAR-OPEN-01, restated: a thread that cannot open says so in the lane, and the one before it is read again as it shows |
| LEDGER-REC-4 | LAYOUT-ERROR-02; a part of the start that fails says so in its own place (LAYOUT-START-01, COMPOSER-SEND-01) |
| LEDGER-REC-15 | WIRE-SHAPE-01, CONV-STEP-03 |
| LEDGER-REC-16 | SIDEBAR-FAIL-01, LAYOUT-HEADER-01 |
| LEDGER-REC-17 | Dropped: plumbing of the classic's Codex connection |
| LEDGER-REC-18 | WIRE-SOCKET-01 |
| LEDGER-REC-19 | PRIN-NATIVE-01, COMPOSER-HARNESS-01, restated: a thread or a draft names its own harness, whose list is the only one its composer reads |
| LEDGER-REC-22 | WIRE-SHAPE-01, the server's |
| LEDGER-REC-23 | WIRE-SHAPE-01, WIRE-SEGMENT-01, the server's |
| LEDGER-NATIVE-1 | PRIN-NATIVE-01, COMPOSER-EFFORT-01; Configure opens the classic's Settings until M3's |

## The server and desktop work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-4 | Bounded history: pages of folded turns, one turn read whole, outputs cut, a store that reads the rows of a page alone; the hello's feature `foldedTurns` | PERF-P8 |
| S4-134 | The server in a process of its own, started and watched by the main process; folders that do not answer | PERF-P12 |
| S4-149 | Harnesses at rest by one rule, MCP servers' programs started by their first call, a harness started beside the other steps of a send | PERF-REST-01, PERF-P13 |

## Carried

| Row or feature | Carried by |
|---|---|
| LEDGER-PERF-30 | PERF-PRESS-01 |
| LEDGER-PERF-31 | PERF-PRESS-01, with AGENTS-SEND-01 and DESKTOP-PICTURES-01 |
| LEDGER-PERF-32 | PERF-PRESS-01, with AGENTS-MODELS-01 |
| LEDGER-PERF-33 | PERF-PRESS-01, with SIDEBAR-LINKS-01 |
| LEDGER-PERF-34 | PERF-BUDGET-05, PERF-PRESS-01 |
| LEDGER-PERF-35 | PERF-BUDGET-05, PERF-PRESS-01 |
| LEDGER-PERF-36 | PERF-BUDGET-05, PERF-PRESS-01 |
| LEDGER-PERF-37 | PERF-PRESS-01, with WORKTREE-MAKE-01 |
| LEDGER-PERF-38 | PERF-PRESS-01: the server plans a turn's checks (GOAL-CHECKS-01), which says so where it cannot |
| LEDGER-PERF-39 | PERF-PRESS-01: the server carries on after a restart (RECOVERY-RESTART-01), and the thread says what was left |
| LEDGER-PERF-40 | PERF-PRESS-01 |
| LEDGER-PERF-41 | PERF-PRESS-01, with FIND-BAR-01 |
| LEDGER-PERF-42 | PERF-PRESS-01, with FIND-BAR-01 |
| LEDGER-PERF-43 | PERF-PRESS-01, with PALETTE-SAID-01 |
| LEDGER-PERF-44 | PERF-PRESS-01, with CONV-QUOTE-01 |
| LEDGER-PERF-45 | PERF-P13 |
| LEDGER-PERF-46 | PERF-P6, with FILES-LIVE-01 |
| LEDGER-PERF-47 | PERF-P11 |
| LEDGER-PERF-48 | PERF-P6, with SETTINGS-BACKGROUND-01 |
| LEDGER-PERF-49 | PERF-BUDGET-01, PERF-BUDGET-05 |
| LEDGER-PERF-50 | PERF-P11 |
| LEDGER-PERF-57 | PERF-P6, with FILES-LIVE-01 |
| LEDGER-PERF-61 | PERF-P11 |
| LEDGER-PERF-64 | PERF-P6 |
| LEDGER-PERF-65 | PERF-P11 |
| P-389 | PERF-REST-01 (S4-149) |
| P-477 | PERF-P12 (S4-134) |
| P-648 | PERF-P8 (S4-4) |
| P-685 | PERF-REST-01 (S4-149) |
| P-868 | PERF-P9, as it is |
