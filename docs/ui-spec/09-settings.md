# 09 Settings

The Settings window, the parts every section of it shares, and ten of its sections: Access, General, Appearance, Notifications, Shortcuts, Desktop, Projects, Storage, Labs and About. Harnesses are 17-harnesses', Connections and Git 18-connections', Models 19-providers', limits and use 10-usage's, the first run 11-welcome's. Those chapters use the shared parts of this one by their item ids. The words are in `strings.md` under `settings.*` and `action.*`.

Settings sets up this computer. Nothing in it switches the harness, the profile or the model of a thread that exists, and nothing in it changes what Trebell Native sends to a model.

A setting is named by its id, for example `general.clock`. The id is the setting's test hook, what the search and every way into Settings open, and the name other chapters use for it.

Lines in this chapter's data and sources lines are as of `aa57768b`.

**Changelog.**

- 2026-12-25 (S3-18): SETTINGS-KEY-01: what is typed into a field for a secret stands in that field alone.
- 2026-12-25 (M4-spec): SETTINGS-WINDOW-01: a section Dictation after Shortcuts. SETTINGS-GENERAL-01: what happens after a turn that changed files, which key sends, which shell terminals open with, what happens when a usage limit ends a turn, long threads that were quiet, a summary prepared ahead, a suggestion, large photos, skills apart, names of threads, quiet threads that settle, ready-made times to snooze. SETTINGS-ACCESS-01: agents that hand work to other agents. Appearance: long lines of code. SETTINGS-ROW-01: one more line for when a change takes effect. SETTINGS-ASK-01: the Delete key and Delete all always ask. SETTINGS-KEYS-01: the commands of step 4, several keys, keys that programs in a terminal use. SETTINGS-ALERTS-01: alerts inside the window, that stay, a number on the icon, alerts from a browser tab, and a computer that runs low. SETTINGS-DESKTOP-01: a computer that stays awake, and the command. SETTINGS-ABOUT-01: updates that load by themselves, let go and say when they did not go in, early versions, and the log files. SETTINGS-REPORT-01: where the word lists come from, and what Codex printed. SETTINGS-STORAGE-01: copies of the threads' file and damaged ones, what is spared and what goes, what the days of closed terminals count from. SETTINGS-PROJECTS-01: what else a project has its own way, which projects stand first, archived ones. SETTINGS-PRIVATE-01: terminals, pages and private threads. SETTINGS-SEARCH-01: what is set in the list of threads and on the pages Projects and Environments. SETTINGS-JOB-01: six kinds more. SETTINGS-BACKGROUND-01: how often the programs of agents, the memory and the disks are looked at. SETTINGS-SAVE-01: a settings file that is a link. What waited for M4 stands in its items. Reason: 02-sidebar, 03-conversation, 04-composer, 07-terminal, 12-desktop, 13-keyboard-and-focus, 22-work, 23-recovery, 24-projects.
- 2026-12-25 (M4-spec): SETTINGS-WINDOW-01: a section Browser after Desktop, in the desktop app alone. SETTINGS-GENERAL-01 gains what comes up by itself when a turn ends and where a file from the conversation opens; Appearance gains the colours of added and removed lines. SETTINGS-ASK-01: the main branch and quitting while agents work are asked about too, and all but unpinning and archiving ask as they come. SETTINGS-BACKGROUND-01: the shown folder is looked at only where the system does not tell of changes, and news from the code host and an open pull request have paces of their own. SETTINGS-JOB-01: a job has the last line its program wrote, `facts` all of it, and the kinds of 20-git and 21-browser. SETTINGS-PROJECTS-01: what else a project can have of its own for Git and the browser. SETTINGS-DESKTOP-01: `desktop.signIns` became `browser.signIns` in 21-browser. SETTINGS-ACCESS-01: Trebell's browser is for the agents of every harness. SETTINGS-STORAGE-01: pictures and recordings of pages count with the attached files. SETTINGS-PRIVATE-01 covers the right panel too. SETTINGS-SEARCH-01 finds what is set where it is used. Reason: 06-right-panel, 20-git, 21-browser.
- 2026-12-25 (S3-12): SETTINGS-ADDRESS-01 is built, in a harness's row first.
- 2026-12-25 (S3-12): SETTINGS-JOB-01: `needs` has `opened` and `address`, and an answer the program could not take is refused while the job goes on waiting.
- 2026-12-25 (S3-1): SETTINGS-ACCESS-01: "Pictures from the web", new, since a site whose pictures show by themselves could not be taken back. SETTINGS-WINDOW-01: a section opens at its top.
- 2026-12-25 (S3-1): SETTINGS-PRIVATE-01 is built. The browser itself lays the bars over the text that is there, so no part of the window draws one and nothing in the page changes: the hook `cover` is gone, a screen reader reads the text as it is, and a selection shows on the bar. New are the tooltip, a chart in its frame, what shows while the cover loads and when it cannot (check e). SETTINGS-REPORT-01: the answer with the facts holds no `app`, since the window knows whether it is the desktop app or a browser tab, and a list of harnesses that could not be read says so (`settings.about.health.failed`). SETTINGS-LICENCES-01 is built on the two reads the classic UI has.
- 2026-12-25 (S3-1): SETTINGS-ACCESS-01's switches, SETTINGS-DESKTOP-01, SETTINGS-ALERTS-01, SETTINGS-BACKGROUND-01, SETTINGS-ABOUT-01 and the region of SETTINGS-TIME-01 are built. A worktree Trebell made goes by its project's switches, not by the copy it holds. Windows keeps the region's name beside its short time, and both are read from there, since what Electron reads does not follow a change. The state of an update says which step failed. What the desktop app cannot read stands in the place of the section's rows.
- 2026-12-25 (S3-1): SETTINGS-KEYS-01 is built, the key of window pictures left to SETTINGS-DESKTOP-01. SETTINGS-SEARCH-01: the 61 commands come after the other settings unless their name is what was typed or starts with it, and project actions are found from M4 on, where they run in the new UI.
- 2026-12-25 (S3-1): Appearance is built: SETTINGS-LOOK-01, SETTINGS-THEMES-01, SETTINGS-LIBRARY-01, SETTINGS-TYPE-01 and SETTINGS-MOTION-01. The fold Code colours comes with M4, where code shows in them: before that a change there would show nowhere. A copy of Trebell names three colours, so a new background takes the others along. A deleted theme that was in use leaves its mode's pick as it is, which is all that Undo needs to show it again. Contrast says how far it stands from the middle (`settings.look.contrast.softerBy` and its pair). The library's sets of icons are told from its themes by each package's own `package.json`. Keep both makes an edited theme the person's own.
- 2026-12-25 (S3-4): SETTINGS-KEY-01 and the question of SETTINGS-WINDOW-01 before a half filled form is lost are built. SETTINGS-KEY-01 says how a person leaves Replace again (Cancel, `settings.keyCancel`), what Test says when the service cannot answer now, that `untested` is also the state of a key that was kept without a test, and what becomes of a key that is tested as Settings closes. "Keep editing" goes back to the form, whichever section shows. SETTINGS-ERROR-01: `ReadState` and `ReadFailed` (`ui-next/src/settings/read.tsx`) are its parts for every section. A setting's name can hold what another setting says ("Anthropic API key").
- 2026-12-25 (S3-3): SETTINGS-STORAGE-01: a database is never written anew as a whole. Every version made it able to give back space in parts, and a trial with 2 GB showed why that is the only way: all at once took 44 seconds in which nothing could be written, in parts 28 seconds in which no write waited longer than 70 ms. So the job waits for no turn, holds no message and needs no room on the disk, and `no-space` and its words are gone. What a rule for old steps would take is asked for as threads alone, which is all the question says. Delete in that question starts a cleaning at once, so what was agreed to does not wait for the next hour. The figures say whether any rule is set and whether the one for old steps waits, as the server alone knows the rules of every project. SETTINGS-JOB-01: a job's button reads as its setting's name. SETTINGS-ERROR-01: Refresh reads "Refreshing" only after 200 ms, so a section's head does not flicker each time it opens. A read that fails again reads "Still could not read this." in every section, and Retry leaves the keyboard to Refresh. SETTINGS-WINDOW-01: where the keyboard goes when a way leads to a whole section.
- 2026-12-25 (S3-1): SETTINGS-CHANGED-01, SETTINGS-SOURCE-01, SETTINGS-PROJECTS-01 and the access level of SETTINGS-ACCESS-01 are built. `GET /api/settings/sources` names every system too, as `systems`, so that Projects does not start the look for WSL and SSH that `/api/environments` does. "All as for all projects" has the words of its question. A project or a system is named in `openSettings` by its place, so a notice of a save that failed there leads to it.
- 2026-12-24 (S3-1): the window and General are built. SETTINGS-WINDOW-01 says what stands there until step 3 has built every section. SETTINGS-ROW-01 says how a typed number is brought within its limits, and that a setting's control can be its own. SETTINGS-GENERAL-01: the server continues threads after a restart by itself (WIRE-COEXIST-04), so the line for a server that does not, its check and its string are gone.
- First written for `spec-M3` (M3-spec).

```
+----------------------+------------------------------------------------------------+
| [ Search settings  ] | General                                                [x] |
|                      | How threads behave, and what runs in the background        |
| Agents               |                                                            |
|   Harnesses          | A message sent while a turn runs                           |
|   Models             | It waits in the queue, or goes [ Goes into the turn     v] |
|   Connections        | straight into the turn.                           Put back |
|   Git                |                                                            |
|   Access             | Steps shown                                                |
| The app              | How much of the agent's work   [ All steps              v] |
| > General            | a thread shows.                                            |
|   Appearance         |                                                            |
|   Notifications      | Times                          [ This computer | 12 | 24 ] |
|   Shortcuts          | How clock times read.                                      |
|   Desktop            |                                                            |
| Your work            |                                                            |
|   Projects           |                                                            |
|   Storage            | > More, 1 changed                                          |
|                      |                                                            |
|   About              |                                                            |
| What you changed   2 |                                                            |
+----------------------+------------------------------------------------------------+
```

## The window

### SETTINGS-WINDOW-01 The window, its sections and the ways into it

- **Milestone:** M3; a setting whose surface comes later is marked with its milestone and does not show before it.
- **What the person sees:** Settings lies over the view as a large modal (LAYOUT-MODAL-01), at most 1080 px wide and 820 px high, with at least 32 px of the view around it. On the left, a rail 232 px wide holds the search field (SETTINGS-SEARCH-01), the sections under three small headings, and at its foot "What you changed" with its count (SETTINGS-CHANGED-01). On the right stands the open section: its name, one line that says what it holds, then its settings, one row each (SETTINGS-ROW-01), in a column at most 44 rem wide that scrolls on its own. The close button is in the corner. In a window 900 px wide or narrower the modal fills the window: the rail stands alone first, and a section takes its place, with Back above its name.

  | Section | Id | Heading | The line under its name | Chapter |
  |---|---|---|---|---|
  | Harnesses | `harnesses` | Agents | The programs that do the work | 17-harnesses |
  | Models | `models` | Agents | Trebell Native's provider and key, your models and prices | 19-providers |
  | Connections | `connections` | Agents | MCP servers and skills your agents can use | 18-connections |
  | Git | `git` | Agents | Code hosts, commit texts, pull requests and worktrees | 18-connections |
  | Access | `access` | Agents | What agents may use, and when they ask | this one |
  | General | `general` | The app | How threads behave, and what runs in the background | this one |
  | Appearance | `appearance` | The app | Colours, fonts and sizes | this one |
  | Notifications | `notifications` | The app | Alerts and sounds | this one |
  | Shortcuts | `shortcuts` | The app | Every command and its keys | this one |
  | Dictation (M4) | `dictation` | The app | Speech that becomes text | 04-composer |
  | Desktop | `desktop` | The app | The closed window, and pictures of other windows | this one |
  | Browser (M4) | `browser` | The app | Pages beside the thread, and what they may use | 21-browser |
  | Projects | `projects` | Your work | What one project does its own way, and projects to bring in | this one |
  | Storage | `storage` | Your work | What Trebell Code keeps on this computer | this one |
  | Labs | `labs` | none | Things that are still being tested | this one |
  | About | `about` | none | Version, updates, licences and help | this one |

  `Ctrl+,`, the sidebar's Settings and the palette's Settings open it with the keyboard in the search field, so typing finds a setting at once. It shows the section that was open last in this window, and the first time Harnesses, where Trebell Native stands first (PRIN-NATIVE-01). Every other way in names one setting. It opens that setting's section, and its fold when it is in one (SETTINGS-FOLD-01), brings the setting into view, marks it for 1.6 s and puts the keyboard in its control:

  | From | Goes to |
  |---|---|
  | The sidebar's harness button, Configure and `/model`, for Trebell Native; the notice that it has no key | `models.key` without a usable key, else `models.provider` |
  | The sidebar's harness button and Configure, for another harness; `/model` there when it lists no model; the notice that a harness is not ready | that harness's row, opened |
  | "Settings" on an MCP server's sign-in notice | that server in `connections.servers` |
  | The update notice | `about.update` |
  | "Set a price" in Usage | that model in `models.prices` |
  | "Connect" in the Git tab (M4) | that host in `git.hosts` |
  | A result of the search; a setting picked in the palette (M4) | that setting |
  | A notice of a save or a slow action that failed (SETTINGS-SAVE-01, SETTINGS-JOB-01) | the setting it is about |

  A way in one section that leads to another as a whole, such as Git's from the worktrees in Storage, puts the keyboard on that section's name in the rail, or in a narrow window on Back.

- **States:** closed / opening / its code could not be loaded / open on a section / open on the list of changes (SETTINGS-CHANGED-01) / narrow: the rail alone, or a section alone / aside, while a theme is made (SETTINGS-THEMES-01).
- **Data:** the section open last, in the window's session storage as `trebell-next:settings` `{"section":"general"}` (WIRE-COEXIST-01); the classic remembers it for the life of its window (`ui/src/components/SettingsPage.jsx:28`, `:260-261`); `settings`, `Ctrl+,` (`ui/src/keybindings.js:37`); the modal is the new UI's lazy code (PERF-BUDGET-02); what the window can offer: the desktop bridge (`desktop/preload.cjs:9`), without which it is a browser tab.
- **Rules:**
  - A section opens at its top, however far down the one before was read, unless a way led to one setting in it (SETTINGS-SEARCH-01).
  - Until step 3 has built every section, the rail holds those that are there, the first of them opens the first time, and the rail's foot says that the other settings are still in the classic UI, with the button that opens it. A way into a setting whose section is not there yet opens the small dialog that leads to the classic UI, as Usage does until its window is there.
  - The arrows, Home and End move among the sections in the rail and open the one they rest on for 120 ms, so a section only passed reads nothing. ArrowDown in the empty search field goes to the first of them. The rail's sections are one stop for Tab, and the next Tab goes to the first control of the section.
  - In a browser tab Notifications, Desktop and Browser are not there, and the search finds nothing of them (LEDGER-SET-52). Labs is there only while it holds something.
  - The modal shows at once, also while its code loads: the rail and the section's name, with the search field already taking keys. When that code cannot be had, because Trebell Code was updated or stopped meanwhile, the window says so in its place, with Reload, and everything behind it goes on. The page's address does not change, and a reload closes the modal.
  - Escape takes one thing away at a time (KEYS-LAYER-01), the first of these that is there: an open picker or question; a shortcut being recorded; a half-typed value, which goes back to the saved one; the words in the search field; Settings itself. The close button and a press outside close Settings with every open picker in it.
  - Leaving a field saves what is in it when that can be used, and drops it when it cannot (SETTINGS-SAVE-01), so closing Settings loses no finished value.
  - What was typed into a form with a Save button stays while Settings is open, also when another section shows. Closing Settings with such a form half filled asks "Leave without saving?", with "Keep editing", where the keyboard starts, and "Leave". "Keep editing" goes back to the form with the keyboard in it, whichever section shows.
  - Settings and Usage are never open together: a way from one into the other closes the first, after its question when a form in it is half filled.
  - A section reads only what it shows, when it opens: the harnesses' and the providers' lists are read in Harnesses and Models alone (LEDGER-PERF-27).
  - Settings is about this computer, whichever environment the classic UI has active. A request that would follow the active environment names this computer: `GET /api/scoped-settings?environmentId=` (`src/gui-server.mjs:3022`) and `GET /api/environment/themes?id=` (`:2903-2904`), each with the value left empty.
  - The window's commands wait while Settings is open, the palette's key among them (`modalOpen`, KEYS-MATCH-01), and turns behind it go on.
  - From M4 the rows of Dictation are those of the table "The settings of M4 in this chapter" in 04-composer (COMPOSER-DICTATE-01). The section's code is a part of its own (PERF-BUDGET-02).
- **Checks:**
  - a. Given Settings opened for the first time in a window with `Ctrl+,`, then the rail lists the sections in the order above, Harnesses shows, and the search field has the keyboard.
  - b. Given General opened and Settings closed, when the person presses `Ctrl+,` again, also after a reload of the page, then General shows.
  - c. Given a browser tab, then the rail holds no Notifications, no Desktop and no Browser, and "sound" finds no setting of theirs.
  - d. Given Storage's days field holding "3x" and the search field empty, when the person presses Escape twice, then the first press brings the saved value back, the second closes Settings, and the keyboard is in the composer where it was.
  - e. Given a key typed and not saved, when the person presses outside, then the question shows; "Keep editing" brings the key field back with what was typed, and "Leave" closes Settings.
  - f. Given General open, then no request goes to `/api/agent-runtimes`, `/api/providers` or `/api/models`.
  - g. Given Trebell Native without a key, when the person presses the notice's Settings, then Models shows with `models.key` marked and the keyboard in its field.
  - h. Given an 860 px window, then the rail fills the modal; Appearance picked shows the section alone, and Back shows the rail with the keyboard on Appearance.
  - i. Given any section open and settled, then for 10 s no request goes out and nothing animates (PERF-P6).
- **Test hooks:** `data-tb="modal.settings"` with `data-tb-layer="dialog"` and `data-tb-state="opening|failed|open|aside"`; `data-tb="settings.section"` with `data-tb-section` and `aria-current`; `data-tb="settings.back"`; `data-tb="modal.close"`; `data-tb="dialog.leave"` with `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:28`, `:260-261`, `:1041-1048`, `:1122-1130`, `:1141-1152`; `ui/src/keybindings.js:37`; LAYOUT-MODAL-01; KEYS-LAYER-01; LEDGER-SET-26, LEDGER-SET-52, LEDGER-PERF-27.

### SETTINGS-SEARCH-01 The search finds every single setting

- **Milestone:** M3.
- **What the person sees:** from two letters on, the settings that match take the place of the sections in the rail, the best match first: each with its name and, under it, its section, its harness when it stands in a harness's row, and a command's keys. The first is highlighted. ArrowDown and ArrowUp move the highlight; once it rests for 120 ms, that setting shows on the right, in view and marked for 1.6 s, while the keyboard and the words stay in the field, so the next result is one key away. Enter, or a click on a result, goes into the setting: its control has the keyboard. Ctrl+F, from anywhere in Settings, comes back to the field with its words selected and the results as they were. Escape empties the field and brings the sections back. With no match the rail reads "No setting matches “…”." with the words typed.

  It finds each setting by its name, its sentence, its section and by other words people type for it, which each chapter lists beside its settings under "Found by". It also finds the settings in a fold; each command of Shortcuts by name, by its keys and by the word shortcut, and from M4, where they run here, each project action; each harness and each of its profiles by name; each provider by its name and its id; and the settings that stand in the Usage window, which it opens with Enter or a click (10-usage); while the highlight only rests on one, the section on the right stays as it is. From M4 it also finds what is set where it is used and has no row here, such as the lines of Overview and how changes are shown, and opens the panel at it ("What the search of Settings finds here", 02-sidebar, 06-right-panel, 20-git, 21-browser, 24-projects).
- **States:** empty (the sections show) / results / no match.
- **Data:** the table of settings (SETTINGS-ROW-01); the classic's ranking: a name equal to the words, one that starts with them, one that holds them, other words that hold them, the sentence, the section, then every word found somewhere, ties in the table's order (`ui/src/settings-search.js:31-42`), and nothing under two letters (`:64`). The commands of Shortcuts come after the other settings, unless a command's name is the words or starts with them.
- **Rules:**
  - It offers only what this window can open (LEDGER-SET-15): in a browser tab nothing of the desktop app's.
  - Case and accents do not matter, and a mark between letters counts as a space.
  - A setting taller than the view opens with its name and first rows at the top, a shorter one in the middle. It keeps its place in view while something above it loads, until the person scrolls, presses or types there, or 10 s have passed (LEDGER-SET-14).
  - The second click of a double click on a result presses nothing (COMPONENT-PRESS-01).
  - The section behind a highlighted result reads as if it was opened, once the highlight rests on it; results the highlight only passes read nothing.
- **Checks:**
  - a. Given "compact" typed, then the first result is "Compact long threads" in General, and it shows with General's fold open; given "price" and given "cost", then Prices is among the first three; given each provider's name and id, then `models.provider` is found.
  - b. Given "c" alone, then the sections show.
  - c. Given three results, when the person presses ArrowDown twice and waits, then the third setting shows marked, and the field still holds the words and the keyboard; Enter puts the keyboard in its control, and Ctrl+F brings back the words, selected, with the third result highlighted.
  - d. Given a result in a section whose first rows come 800 ms later, when they come, then the setting stays where it was on screen; given the person scrolled before that, their view stays.
  - e. Given a double click on a result, then that setting opens and nothing under the second click is pressed.
  - f. Given "zzz", then the rail reads "No setting matches “zzz”."
  - g. Given the name of any setting typed whole, then the first result has that name.
- **Test hooks:** `data-tb="settings.search"`, `data-tb="settings.searchClear"`; `data-tb="settings.result"` with `data-tb-setting` and `aria-selected`; `data-tb="settings.noResult"`; `data-tb-marked="true"` on a marked row.
- **Sources:** `ui/src/settings-search.js:27-72`; `ui/src/components/SettingsPage.jsx:221-255`, `:1153`, `:1174-1201`; LEDGER-SET-14, LEDGER-SET-15, LEDGER-SET-43.

## The parts every section shares

### SETTINGS-ROW-01 One setting, one row

- **Milestone:** M3.
- **What the person sees:** on the left the setting's name, and under it one sentence that says what the setting does. On the right its control: a switch, a choice, a number, a text field, a key (SETTINGS-KEY-01), a list (SETTINGS-LIST-01) or an action's button. A choice of two or three short values shows them side by side; any other opens a picker (COMPONENT-MENU-01). A list, a key and a long text take the line below, in the row's whole width.

  Under the sentence stand, each only when there is something to say and in this order: where the value comes from (SETTINGS-SOURCE-01); when a change takes effect; why the setting is off; how its save stands (SETTINGS-SAVE-01). Put back stands at the row's end while the value is not as it came (SETTINGS-CHANGED-01).

  When a change takes effect is said only where that is not at once, in one of these lines: "From the next message", "From the next thread", "From the next terminal" (M4), "After Trebell Code restarts", "After {harness} starts again".

  A setting that something else rules out stays in its place, dimmed, with the reason under it: which harness, program, setting or system rules it out, and what would change that. The keyboard reaches it, and a press on it changes nothing.
- **States:** as it came / changed / saving / not saved / off, with the reason / not read yet (its control shows still and dimmed until the first read).
- **Data:** each setting's place, control, start value and key are in the tables of the chapters that own it; what a harness can do (`src/runtime-capabilities.mjs:35-59`); the desktop bridge and its `platform` (`desktop/preload.cjs:20`).
- **Rules:**
  - The UI's code holds one table of all settings: id, section, place, control, where the value is kept, how it came, whether a project can have its own, its other words. The sections, the search, What you changed and Projects all read that table, so a setting added there is in all four.
  - A typed number is whole and within its limits: one over the most is the most, and one under the least is the least, or none where the field may be empty.
  - A setting that is no single value, such as a list, a key or an action, brings its own control and is a row of the table all the same.
  - A name is a noun or a short phrase, never a question. A switch's name is true while the switch is on.
  - A setting is left out only where it can never apply: the desktop app's in a browser tab, Windows' own on another system. One that could apply after a change elsewhere is off with its reason.
  - Whether a setting applies is decided by what a harness or the desktop can do, never by a harness's name.
  - A turn that runs ends as it began, whatever changes in Settings meanwhile.
  - In a choice, side by side or in a picker, the arrows move the keyboard alone, and Space or Enter picks: a value that is only passed is never saved.
  - An off control is `aria-disabled`, not `disabled`, and its reason is its description.
- **Checks:**
  - a. Given Sounds off, then "When a turn is done" stands off with "Switch on Sounds first."; the keyboard reaches it, and Enter on it opens nothing and sends nothing.
  - b. Given Access and then General open, then "New threads start at" reads "From the next thread" and "Compact long threads" reads "From the next message", while Times, Steps shown and Ask before, which work at once, read no such line.
  - c. Given the table of settings, then every id in it is a row of exactly one section, and every row drawn has its id in the table.
  - d. Given the keyboard on Supervised in "New threads start at", when the person presses ArrowDown three times, which puts it on Full access, and then Escape, then nothing was saved and Supervised still holds.
- **Test hooks:** `data-tb="settings.row"` with `data-tb-setting` (the id) and `data-tb-state="as-came|changed|saving|failed|off|unread"`; `data-tb="settings.offReason"`; `data-tb="settings.takesEffect"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:1141-1152`, `:1258`; `src/runtime-capabilities.mjs:35-66`; COMPONENT-MENU-01; LEDGER-SET-8, LEDGER-SET-9.

### SETTINGS-SAVE-01 A change saves by itself

- **Milestone:** M3.
- **What the person sees:** a switch and a choice save on the press; a number and a text on Enter or when the field is left, never at each key; a slider once it has rested for 300 ms, or when it is left. The new value shows at once, and the thing it sets changes at once. "Saving" shows at the row's end when the answer takes longer than 200 ms.

  A save that fails puts the saved value back and says so under the row: "Could not save this.", the reason, and Retry, which sends the value the person had picked. The line goes with the row's next change. When Settings was closed before the answer, or another section shows, the failure is a notice that names the setting and opens it (LAYOUT-NOTICES-01).

  A value that cannot be used yet stays in its field with what is wrong under it, and the saved value goes on working. Escape brings the saved value back into the field.

  A Save button stands only where a half-typed value would do harm: a key, a new or changed entry of a list (a server, a model, a gateway, a harness), variables and start options, and a theme while it is made.
- **States:** saved / changed and on its way / saving, after 200 ms / not saved, with the reason and Retry / unfinished in its field.
- **Data:** the settings (`GET` and `POST /api/settings`, `src/gui-server.mjs:2540-2572`; `updateSettings`, `src/trebell-state.mjs:384-416`); a project's or a system's own values (`POST /api/scoped-settings`, `src/gui-server.mjs:3033-3045`); the desktop's own, through the bridge, in `desktop-prefs.json` (`desktop/desktop-prefs.mjs:18-22`); the classic's field that saves when it is left (`useDraftField`, `ui/src/components/SettingsPage.jsx:83-116`) and its slider (`:797-802`). Where a value is kept:
  1. A key that exists keeps its name and its shape, as the classic UI reads the same settings (WIRE-COEXIST-02).
  2. A value only the new UI's window acts on is a key of `nextUi`.
  3. A value the server acts on is a key of its own at the settings' top level, with its default beside the others (`src/trebell-state.mjs:23-65`) and its check in `updateSettings`.
  4. A project's own value is in its `settingsOverrides`, and its key is one of `PROJECT_SCOPED_SETTING_KEYS` (`src/trebell-state.mjs:138-150`).
  5. A secret is in a key store of Trebell Code's own, in a file only the person can read (`src/provider-manager.mjs:181`, `:840-843`). The settings hold at most the name of a variable, and no route gives a secret back.
  6. What only this browser needs to remember is a `trebell-next:` key (WIRE-COEXIST-01).

  S3-10 changes the two routes in four ways:
  - `POST /api/settings` merges `nextUi` one key deep: each key it names is replaced, `null` takes a key away, and every other key stays. A key that holds several values (`fonts`, `askFirst`) goes whole.
  - A new top-level key given a value it cannot take is refused with status 400 and `{"error":"…","code":"setting-refused","setting":"backgroundChecks"}`, and nothing of that request is saved.
  - A save the server cannot write to its file changes nothing: the values the server works with are the saved ones again, and the answer is status 500 with `"code":"setting-not-saved"` and the reason. Today the values in memory keep the change (`src/trebell-state.mjs:413-414`).
  - A project's own value saved from Settings does not count as opening the project: its `lastOpenedAt` stays. Today every write moves it (`src/trebell-state.mjs:465`), which would change what Home opens.
- **Rules:**
  - One request for each change, naming that setting alone. Changes of one setting made while its request is on its way go after the answer, the last one only.
  - The value the server answers is the one shown: a number the server brings within its limits shows as saved.
  - A read that was sent before a change, the app's start-up among them, never puts an older value over it (LEDGER-SET-19).
  - The window reads the settings again when it gets the focus with its last read over a minute old, so a change made in another window shows. Of two windows changing one setting the later save counts.
  - A failure is said once, in the row, and never as an unhandled error (LEDGER-SET-16).
  - From M4 a settings file that is a link stays one, a save survives a power cut, and what another program changed in the file meanwhile is kept (RECOVERY-FILES-01).
  - A settings file or a key file that cannot be read is never written over: the app then does not open a workspace on made-up settings (LAYOUT-ERROR-02), a key says the file cannot be read (SETTINGS-KEY-01), and a desktop setting says its file cannot be saved (SETTINGS-DESKTOP-01).
- **Example:**

  ```
  → POST /api/settings {"nextUi":{"clock":"24h"}}
  → POST /api/settings {"nextUi":{"clock":null}}
  → POST /api/settings {"followUpMode":"steer"}
  ← 400 {"error":"backgroundChecks.pace takes sparing, normal or full.","code":"setting-refused","setting":"backgroundChecks"}
  ```

- **Checks:**
  - a. Given `nextUi` `{"clock":"24h","density":"compact"}`, when a window posts `{"nextUi":{"clock":null}}`, then `nextUi` reads `{"density":"compact"}`.
  - b. Given a save scripted to answer 500 with "disk is full", when the person turns a switch on, then it goes back off, the row reads "Could not save this." with that reason and Retry; Retry sends the switch on again, and a later `GET /api/settings` still has the old value until it works.
  - c. Given a server that takes 600 ms, then the switch shows its new value at once and "Saving" after 200 ms; two more presses meanwhile send one request more, with the last value.
  - d. Given Settings closed 100 ms after a change whose save fails, then a notice names the setting, and pressing it opens the setting with the failure under it.
  - e. Given a setting changed while the app's first read of the settings is still on its way, when that read lands with the old value, then the change stays shown and saved.
  - f. Given a project's access level changed in Settings, then the project's `lastOpenedAt` is as before, and Ctrl+N with no thread shown still opens the project used last.
- **Test hooks:** `data-tb="settings.row"` with its state; `data-tb="settings.error"` with `data-tb="settings.retry"`; `data-tb="notice"` with `data-tb-kind="save-failed"`; the e2e suite records `POST /api/settings` and `POST /api/scoped-settings` bodies.
- **Sources:** `src/trebell-state.mjs:268-273`, `:384-416`, `:450-466`; `src/json-file.mjs:1-28`; `ui/src/components/SettingsPage.jsx:79-116`, `:678-722`; WIRE-COEXIST-02; LEDGER-SET-16, LEDGER-SET-19.

### SETTINGS-FOLD-01 What most people need stands first

- **Milestone:** M3.
- **What the person sees:** a section begins with the few choices most people make. The rest is in one fold at its end, "More", closed each time the section opens. While settings in it are not as they came, its line says how many: "More, 2 changed". The fold opens on a press, and by itself when the search or another way in leads to a setting inside it.
- **States:** closed / open.
- **Data:** each setting's Place in its chapter's table: First, With another setting (it shows once that one calls for it), or More.
- **Rules:**
  - A section has at most one fold of this kind, and none when nothing is in it.
  - A setting whose save failed opens the fold it is in when its section shows again.
  - A fold the person opened stays open until its section is left.
- **Checks:**
  - a. Given General opened, then "Compact long threads" does not show and the fold reads "More"; given it changed, the fold reads "More, 1 changed".
  - b. Given "compact" picked in the search, then General's fold is open with that setting in view.
- **Test hooks:** `data-tb="settings.more"` with `aria-expanded` and `data-tb-changed` (the count).
- **Sources:** `ui/src/components/SettingsPage.jsx:1229` (everything stands open at once today).

### SETTINGS-CHANGED-01 What you changed, and putting it back

- **Milestone:** M3.
- **What the person sees:** a setting that is not as it came has Put back at its row's end. Its tooltip names what comes back ("Put back: As this computer"), and a press brings it back at once.

  "What you changed" at the rail's foot counts these settings, and shows no count while there is none. It opens a list in the section's place: every setting that is not as it came, under its section's name (the two of the Usage window under "Usage"), each with its value now, how it came, and Put back; a press on the name opens the setting. "Put everything back" stands at the top and asks first: "Put {count} settings back?", and that keys, sign-ins, profiles, servers, models, themes and your projects' own values stay. With nothing changed the list reads "Everything is as it came."
- **States:** nothing changed / {count} changed / asking / putting back / some could not be put back, each saying so in its row.
- **Data:** the new UI's own settings come from its table (SETTINGS-ROW-01); the desktop's from its defaults (`desktop/snapshot-config.mjs:2-10`; background off); the server's from S3-11, a new route:

  `GET /api/settings/sources` answers `defaults`, the value each of the server's settings came with; `systems`, every WSL system and linked computer in use, by id and name; `environments`, each of them that has values of its own; and `projects`, each project that has. A key that is no setting (`activeEnvironmentId`, `activeProjectId`, `agentRuntime`, `agentRuntimeInstanceId`, `environmentDefaults`, `onboardingComplete`) and the person's own answers (`chatAccess`) are not among them.
- **Rules:**
  - A setting is changed when its value differs from how it came, not when it was once touched.
  - What the person filled is not a change and is never emptied by it: keys, sign-ins, profiles, servers, models, prices, themes, a budget, the answers about other harnesses' chats (WELCOME-ASK-01), the keys of project actions, and a project's own values, whose list is in Projects.
  - A setting that is a list of switches or of fonts counts as one. Each command whose keys were changed counts as one (SETTINGS-KEYS-01).
  - Put back sends the value it came with, or `null` for a key of `nextUi`; for a command, SETTINGS-KEYS-01's request.
  - "Put everything back" sends the server's settings in one request, the desktop's in one and each command's keys in one, and leaves in the list, with the reason, what could not be put back.
  - Of a setting that a project can have for itself, this list is about the value for this computer.
- **Example:**

  ```
  → GET /api/settings/sources
  ← {"defaults":{"followUpMode":"queue","defaultPermissionMode":"supervised"},
     "systems":[{"id":"wsl-ubuntu","name":"Ubuntu"}],
     "environments":[{"id":"wsl-ubuntu","name":"Ubuntu","overrides":{"autoPull":true}}],
     "projects":[{"id":"p-7","name":"parser","environmentId":null,"overrides":{"defaultPermissionMode":"full"}}]}
  ```

- **Checks:**
  - a. Given Times set to 24 hours and Steps shown to Replies only, then the rail reads "What you changed" with 2, and the list names both with their values and how they came.
  - b. Given Put back pressed on Times, then the clock reads as this computer at once, `nextUi` has no `clock`, and the count is 1.
  - c. Given "Put everything back" confirmed with a saved key, two themes and a project's own access level, then the count goes and the key, the themes and the project's value are still there.
  - d. Given a setting changed and then set by hand to how it came, then it has no Put back and is not in the list.
- **Test hooks:** `data-tb="settings.putBack"`; `data-tb="settings.changed"` with `data-tb-count`; `data-tb="settings.changedItem"` with `data-tb-setting`; `data-tb="settings.putAllBack"`; `data-tb="dialog.putAllBack"`.
- **Sources:** `src/trebell-state.mjs:23-65`, `:285-325`; `desktop/snapshot-config.mjs:2-10`.

### SETTINGS-SOURCE-01 Where a value comes from

- **Milestone:** M3.
- **What the person sees:** a setting a project can have for itself says where its value comes from, in one of three lines: "As Trebell Code comes", "Set for this computer", or "Set for parser", which names the project, or the WSL system or linked computer whose defaults count there.

  In its own section, the row adds how many places differ: "2 projects have their own", and in a line of its own "1 system has its own" for WSL systems and linked computers. A press opens them under the row: each project or system with its value, a press on its name to go to it in Projects, and "As for all projects", which takes its own value away. "All as for all projects" does so for every one and asks first: "Let every project follow “{setting}” again?", with how many lose their own value. In Projects the same setting stands with the project's value and the same line (SETTINGS-PROJECTS-01).
- **States:** as it came / set for this computer / set for a project or a system / places that differ: none, one or more, opened.
- **Data:** `GET /api/settings/sources` (S3-11, SETTINGS-CHANGED-01); the order in which values count: the project's own, else its system's defaults, else this computer's (`projectSettings`, `src/trebell-state.mjs:302-312`; `environmentDefaults`, `:285-301`); taking one away, `POST /api/scoped-settings` with `resetKeys` (`:329`).
- **Rules:**
  - A setting no project can have says nothing of this kind.
  - A project's value that equals the general one still counts as its own until it is taken away.
  - A value taken away in one place shows at once in every place of Settings.
- **Checks:**
  - a. Given `defaultPermissionMode` untouched, then Access reads "As Trebell Code comes"; given it set to Auto, "Set for this computer"; given the project parser at Full access as well, the row adds "1 project has its own", which opens to parser with "Full access".
  - b. Given "As for all projects" pressed there, then one request goes with `resetKeys` `["defaultPermissionMode"]` and parser's id, and the line goes.
  - c. Given two projects that differ and "All as for all projects" confirmed, then both follow the general value.
- **Test hooks:** `data-tb="settings.source"` with `data-tb-source="trebell|computer|place"`; `data-tb="settings.differ"` with `data-tb-count`; `data-tb="settings.differItem"` with `data-tb-project` or `data-tb-environment`; `data-tb="settings.useGeneral"`, `data-tb="settings.useGeneralAll"` with `data-tb="dialog.useGeneralAll"`.
- **Sources:** `src/trebell-state.mjs:285-338`; `src/gui-server.mjs:3019-3046`; `ui/src/components/ScopedSettingsCard.jsx:71-96`; LEDGER-SET-6, LEDGER-SET-50.

### SETTINGS-LIST-01 A list and its entries

- **Milestone:** M3.
- **What the person sees:** each entry is one row: its name, one line about it, its state as a mark and a word, and its switch or its main action. A press opens the entry in its place, one at a time; the opened entry shows its settings as rows of their own, and Remove last. The list ends with its way to add one ("Add a harness"), which opens a form in the list with Save and Cancel. What is wrong with a field stands beside that field, and the words typed stay until they are saved or left on purpose.

  Remove asks first when the entry cannot be brought back, and says what is lost. Any other entry goes at once, and a toast offers Undo for 5 seconds (SIDEBAR-UNDO-01).
- **States:** not read yet / empty / listed / an entry opened / adding / an entry saving, failed or removed.
- **Data:** each list's own chapter.
- **Rules:**
  - An empty list says what would stand there and how to add it, and says so only after it was read (SETTINGS-ERROR-01).
  - The list is one stop for Tab: the arrows, Home and End move among its entries, and Enter opens or closes one. The next Tab goes to the switch or the main action in that entry's line, so Install or Sign in needs no opened row, and from there into the opened entry's controls. Once an entry is removed the keyboard is on the next one, else the one before, else the way to add one.
  - A removal takes away that entry alone: a change to another entry that landed meanwhile stays.
  - An Undo puts the entry back in its place with everything it had. An Undo that fails says so in the list, or in a notice when Settings is closed.
- **Checks:**
  - a. Given a list with one entry opened, when the person opens another, then the first closes.
  - b. Given a form half filled with a wrong address, then the field says what is wrong, Save is off with that reason, and the words stay when the person looks at another section and comes back.
  - c. Given the second of three entries removed from the keyboard, then the third has the keyboard, and Undo puts the second back between the others.
  - d. Given the keyboard on a closed entry whose main action is Install, when the person presses Tab and Enter, then its job starts and the entry stays closed.
- **Test hooks:** `data-tb="settings.list"` with `data-tb-setting`; `data-tb="settings.entry"` with `data-tb-entry` and `data-tb-state`; `data-tb="settings.add"`; `data-tb="settings.form"` with `data-tb="settings.formSave"` and `data-tb="settings.formCancel"`; `data-tb="settings.fieldError"` with `data-tb-field`; `data-tb="settings.remove"`; `data-tb="toast.undo"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:749-756`, `:814-825`; SIDEBAR-UNDO-01; COMPONENT-DIALOG-01; LEDGER-THREAD-13.

### SETTINGS-KEY-01 A key

- **Milestone:** M3.
- **What the person sees:** without a key the row shows a field, which hides what is typed, and Save. Save, or Enter, tests the key with the service ("Testing"), and keeps it only when the service takes it; the row then reads "A key is saved" with Test, Replace and Remove. Replace shows the field again, in the place of the three, while the saved key goes on working; Cancel, or Escape, brings them back. A key a service refuses is not kept: the row says why in the service's words, the typed key stays in the field to be corrected, and a key saved before goes on working. A service that cannot answer now is not a refusal: the row says it could not test the key and offers Retry, and nothing is kept. Test asks the service again with the saved key and says "It works.", why the service refuses it, or, when it cannot answer now, "Could not test this key now." with the reason and Retry; a saved key that a service no longer takes stays saved until the person replaces or removes it. A key found in a variable of this computer reads "From the variable OPENAI_API_KEY", with Test and Replace and no Remove; one saved here takes its place. Remove says what stops with the key, and asks.
- **States:** none / typed / testing / saved / from a variable / refused / could not be tested / the key file cannot be read, with its path and what to do.
- **Data:** a provider's key and its test (`checkKey`, `src/provider-manager.mjs:954-979`); where the key in use comes from (`#keySource`, `:875-879`); an unreadable key file (`#keysUnwritable`, `:835-838`), whose words show as they come. Which services have a key, and what Remove stops: PROVIDER-KEY-01, HARNESS-KEY-01, CONNECT-KEYS-01, CONNECT-BITBUCKET-01.
- **Rules:**
  - What is typed stands in its field alone, never in the page's markup, which holds the value of every other field. This goes for each field for a secret, a question's too (REQUEST-QUESTION-01).
  - A key is written, tested and removed. It is never read back, not in part and not as dots of its length, and no route, log or report holds it.
  - One press is one request (COMPONENT-PRESS-01). A key typed and sent while another is being tested goes once that one has answered, and the last key sent is the one that counts.
  - A service with no way to test a key keeps it untested, and the row says that the first use tells.
  - What a refusal says stands until another key is sent, with no key in use also after Settings was closed. The line of the key before goes with the press that sends the next.
  - A key that is on its way as Settings closes is tested all the same, and nobody is asked about it. When it is not kept then, a notice names it and leads back to its row, where the key stands to be corrected (SETTINGS-SAVE-01). The notice holds no part of it.
  - Escape in the field drops what was typed. With nothing typed and no key in use it closes Settings, as anywhere.
  - The field takes a paste with line breaks or spaces at its ends and drops them. Closing Settings with a typed key asks first (SETTINGS-WINDOW-01).
- **Checks:**
  - a. Given a saved key that works, when a new one is refused with "Incorrect API key provided", then the row says so, the new key is still in the field, and the saved one is in use.
  - b. Given Save pressed twice quickly, then one test goes out; given another key sent while the first is tested, then the second is tested after it and is the one kept.
  - c. Given a key file that is not JSON, then the row names the file and what to do, and Save sends nothing.
  - d. Given any key saved, then no answer of the server and no text on the page holds it.
- **Test hooks:** `data-tb="settings.key"` with `data-tb-state="none|typed|testing|saved|variable|refused|untested|unreadable"`; `data-tb="settings.keyField"`, `data-tb="settings.keySave"`, `data-tb="settings.keyTest"`, `data-tb="settings.keyReplace"`, `data-tb="settings.keyRemove"`, `data-tb="settings.keyCancel"`; `untested` is the state of a key that could not be tested, kept or not.
- **Sources:** `src/provider-manager.mjs:822-989`; `ui/src/components/SettingsPage.jsx:863-908`, `:1295-1303`; COMPONENT-PRESS-01.

### SETTINGS-ADDRESS-01 The address of an account stays covered

- **Milestone:** M3.
- **What the person sees:** wherever Trebell Code names an account (a harness's row, a code host, Usage, Welcome), it shows the plan and, in place of the mail address, "Address covered" with Show. Show uncovers that one address, and Hide covers it again.
- **States:** covered / shown.
- **Data:** the account a harness or host reports (HARNESS-STATE-01, CONNECT-HOSTS-01, USAGE-LEFT-01); the classic shows the address openly (`ui/src/components/UsagePage.jsx:256`, `:280`).
- **Rules:**
  - What Show uncovers is covered again when the place it was shown in closes (Settings, Usage, Welcome) and at each start; nothing of it is stored.
  - A covered address is not in the page's text, its tooltip or its name for a screen reader.
  - An account with no address shows its plan alone. A name that is no address, such as a user name on GitHub, shows as it is.
- **Checks:**
  - a. Given Codex signed in as ada@example.com on Plus, then Harnesses and Usage read "Plus" and "Address covered", and the page's text holds no "ada@example.com" until Show is pressed there.
  - b. Given the address shown in Usage, when Usage is closed and opened again, then it is covered.
- **Test hooks:** `data-tb="settings.address"` with `data-tb-state="covered|shown"`; `data-tb="settings.addressShow"`.
- **Sources:** `ui/src/components/UsagePage.jsx:256`, `:280`; SETTINGS-PRIVATE-01.

### SETTINGS-JOB-01 A slow action

- **Milestone:** M3.
- **What the person sees:** an action that takes a while (an install, an update, a sign-in, bringing in chats, giving back space) runs as a job. Its button reads as the setting's name, says what it does now ("Installing") while it runs, keeps the keyboard and takes no second press. Under it one line gives the step in words, where they are not the button's own, the share when it is known, from M4 the last line its program wrote, and from 10 s on a clock. When a program wrote nothing for a minute the line says so: "Nothing heard for 1m 10s" (GIT-RUN-01). A job goes on when Settings or the window is closed, and any window opened later shows it in the same place with its true start.

  A job that waits for the person says for what ("Finish signing in in your browser"), with the page to open again and, where the program takes one, a field for the code. Cancel shows where the program can be stopped. A job that has to wait for another one, because both touch the same program, says for which.

  The end is said once, in the row: what was done, or what failed and why. When that row is not on screen, a failure is a notice that opens it (LAYOUT-NOTICES-01).
- **States:** waiting for another job / running / waiting for the person / done / failed / cancelled.
- **Data:** S3-12: a route of the action's own chapter starts the job when it is called with `"job":true`, and answers at once with status 202 and the job. `GET /api/jobs` lists the jobs that run and the last one that ended for each kind and target. `POST /api/jobs` answers or cancels one. On the agent socket a window whose hello takes the new feature `jobs` gets `trebell/job/changed` at each change of a job, at most once a second for each, and always its end.

  | Field | What it says |
  |---|---|
  | `id`, `kind` | The job, and which action it is |
  | `target` | What it is about: `{"harness","profile"}`, for an action of Codex's with its `call` and `item` (HARNESS-CODEX-01); a server or a host by its id; from M4 also a folder, a pull request, a thread or a page, as the chapter of its kind says (GIT-RUN-01, 21-browser), `{"thread"}` for a conversation that is saved, `{"path","environmentId"}` for a project that is cloned or made, `{"environmentId"}` for a place that is tested; or null |
  | `state` | `waiting`, `running`, `needs-you`, `done`, `failed` or `cancelled` |
  | `step` | The step in the server's words, shown as it comes |
  | `percent` | The share from 0 to 100, or null when it is not known |
  | `said` | From M4: the last line the program wrote, for every kind that runs one; at most 200 characters, colours and secrets taken out; null without one (GIT-RUN-01) |
  | `startedAtMs`, `endedAtMs` | The server's times |
  | `canCancel` | Whether Cancel shows |
  | `needs` | While `needs-you`: `{"open","paste","show"}`: the page to open, or null; whether the program takes a pasted code; a code the person types on that page, or null; `"opened":true` when the program opened the page itself, so that no window does; and `"address":true` when what it takes is the address the browser ended on. Null in every other state, so a sign-in's page is gone from the job with its end, and it is never logged |
  | `batch` | For one of several that one press started: `{"id","number","all"}`, which of how many it is (HARNESS-UPDATE-01). Left out for any other |
  | `self` | `true` for one that Trebell Code started by itself (HARNESS-AUTO-01). Its failure stands in its row alone, with no notice |
  | `result`, `error` | At the end: what the action's chapter says of it; or `{"code","message","facts"}`, `code` null when Trebell Code has no words of its own for it, `facts` what its words name (the sizes of "not enough room", for example), left out when they name nothing; from M4 also `lines`, the last 40 a program wrote, and `output`, an id under which `GET /api/jobs?output=<id>` gives all of it for a day (GIT-RUN-01) |

  A route that starts several at once (Update all, HARNESS-UPDATE-01) answers with `{"jobs":[…]}`, in the order they run.

  Kinds: `harness.install`, `harness.update`, `harness.remove`, `harness.signIn`, and Codex's own `codex.action`, `codex.sandbox` and `codex.bringIn` (17-harnesses; using an earned reset, USAGE-RESET-01, is a `codex.action`); `mcp.signIn`, `host.signIn`, `worktrees.clean` (18-connections); `chats.scan`, `chats.bringIn`, `storage.clean`, `storage.shrink` (this chapter); `usage.outside` (10-usage); from M4 `git.commit`, `git.fetch`, `git.pull`, `git.push`, `git.switch`, `git.stash`, `git.goOn`, `git.publish`, `pull.make`, `pull.merge`, `pull.update`, `pull.many`, `pull.tour`, `worktree.make`, `worktree.setUp`, `worktree.move` and `worktree.remove` (20-git), `browser.signIns` and `browser.recording` (21-browser), `thread.save` (CONV-EXPORT-01), `dictation.get` (COMPOSER-DICTATE-01), `project.clone` and `project.make` (PROJECT-CLONE-01, PROJECT-NEW-01), `environment.test` (PROJECT-ENV-01) and `log.gather` (RECOVERY-LOG-01). The update of Trebell Code itself is the desktop's (SETTINGS-ABOUT-01) and is drawn by the same part.
- **Rules:**
  - The server runs a job to its end whatever windows do. It keeps ended jobs until it stops; a job cut off by a restart is gone, and its row says nothing of it.
  - Starting a kind that already runs for that target answers with the running job. Of the kinds of 20-git only the very same request does; any other waits for its turn (GIT-RUN-01).
  - A code the person pastes goes to the program and nowhere else: it is not kept, logged or in any answer.
  - Cancel, and the field for a code, hand the keyboard to the job's button as they go.
  - A pasted code is sent on Enter or by its button, never by leaving its field.
  - The page is not scrolled or moved to a job's end once the person has gone on (a scroll, a press or a key since they started it).
  - A clock counts from `startedAtMs` through the server's clock (PRIN-THIN-01).
  - After a reconnect the window reads `GET /api/jobs` once, so an end it missed is said then.
  - `POST /api/jobs` answers with the job. An id the server does not know is refused with 404 and `"code":"no-job"`; an answer for a job that waits for none, with 409 and `"code":"not-waiting"`; one the job cannot take, with 400 and a code of its chapter, while it goes on waiting (`wrong-address`, HARNESS-SIGNIN-01); a cancel of one that cannot be stopped, with 409 and `"code":"cannot-cancel"`. A cancel of one that has ended changes nothing.
- **Example:**

  ```
  → POST /api/storage-cleanup {"job":true,"do":"shrink"}
  ← 202 {"job":{"id":"job-81","kind":"storage.shrink","target":null,"state":"running","step":"Giving back empty space","percent":0,"startedAtMs":1766550000000,"endedAtMs":null,"canCancel":true,"needs":null,"result":null,"error":null}}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-82","kind":"harness.signIn","target":{"harness":"claude","profile":"claude-work"},"state":"needs-you","step":"Waiting for the browser","percent":null,"startedAtMs":1766550010000,"endedAtMs":null,"canCancel":true,"needs":{"open":"https://example.com/sign-in","paste":true,"show":null},"result":null,"error":null}}}
  → POST /api/jobs {"action":"answer","id":"job-82","value":"the pasted code"}
  → POST /api/jobs {"action":"cancel","id":"job-82"}
  ```

- **Checks:**
  - a. Given a scripted job of 12 s, then its line shows the step at once and a clock from the tenth second, and a double click on its button starts one job.
  - b. Given a job running, when the page reloads and Settings opens again, then the same line shows with a clock from its true start.
  - c. Given a job that fails while a thread shows, then one notice names it and opens its row, which says why.
  - d. Given two installs of the same harness asked for in two windows, then one job runs and both windows show it.
  - e. Given a window that did not take `jobs`, then it gets no `trebell/job/changed`.
- **Test hooks:** `data-tb="job"` with `data-tb-job` (the kind) and `data-tb-state="waiting|running|needs-you|done|failed|cancelled"`; `data-tb="job.clock"` with `data-tb-clock`; `data-tb="job.percent"`; `data-tb="job.cancel"`, `data-tb="job.open"`, `data-tb="job.code"`, `data-tb="job.show"` with `data-tb="job.copy"`, `data-tb="job.said"`, `data-tb="job.quiet"`, `data-tb="job.kept"`; `data-tb="notice"` with `data-tb-kind="job-failed"`; schemas `job`, `jobChangedParams`, `jobsResult`.
- **Sources:** `src/gui-server.mjs:2622-2657` (today's install and its wait); `ui/src/components/SettingsPage.jsx:36-72`, `:584-629`; `src/window-hello.mjs:21`; WIRE-HELLO-01; LEDGER-HARN-38.

### SETTINGS-ERROR-01 An error stands beside its cause, and a list says when it was not read

- **Milestone:** M3.
- **What the person sees:** what went wrong stands under the control that caused it: what could not be done, then why, then the next step. While something is read, nothing shows for the first 200 ms, then one still line ("Reading the harnesses"). What was read before stands at once and is read again behind it; the section's head says when it was read and has Refresh, which reads "Refreshing" while it reads, after the same 200 ms. A read that fails says so with the reason and Retry, and what was read before stays, with when it was read.
- **States:** not read yet / reading / read / refreshing / could not be read, with or without an earlier answer.
- **Data:** each section's own reads.
- **Rules:**
  - An error is announced once and never said in two places. It never replaces what still holds: the last list read, the saved value, a figure from before.
  - Only a read that answered empty says that a list is empty. Until then nothing reads 0.
  - A read that fails again says "Still could not read this.", and is announced again.
  - Nothing polls (PERF-P6). A section reads when it opens, on Refresh, after its own changes, when a job of its kind ends, and when the window gets the focus with the last read over a minute old.
  - Refresh and Retry keep the keyboard, also while they read, when a press does nothing. Retry goes with the answer that comes, and hands the keyboard to Refresh.
  - While the connection is gone, what was read stays, and it is read again once the connection is back.
- **Checks:**
  - a. Given Storage whose first read takes 2 s, then "Reading what is kept" shows after 200 ms and no size reads 0; given it fails, then the reason and Retry show in its place.
  - b. Given a list read once, when Refresh fails, then the list stays with "Read at 14:02" and the reason under Refresh.
  - c. Given Enter on Retry, then the keyboard is on Retry while it reads and after.
- **Test hooks:** `data-tb="settings.reading"`; `data-tb="settings.refreshing"`; `data-tb="settings.readFailed"` with `data-tb="settings.retry"`; `data-tb="settings.refresh"`; `data-tb="settings.readAt"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:378-385`, `:955-965`; LAYOUT-LOADING-01; LAYOUT-EMPTY-01; LEDGER-SET-28, LEDGER-SET-31.

## Access

### SETTINGS-ACCESS-01 What agents may do, and what they may use

- **Milestone:** M3.
- **What the person sees:**

  | Setting | Name | Control | As it comes | Kept in | Place | Project | Found by |
  |---|---|---|---|---|---|---|---|
  | `access.level` | New threads start at | choice | Supervised | `defaultPermissionMode` | First | yes | permissions, approval, ask, allow, trust, safe, sandbox, and the five levels' names |
  | `access.browser` | Agents may use Trebell's browser | switch | On | `agentBrowser` (S3-13) | First; desktop app | yes | web, website, page, internet, click, screenshot |
  | `access.computer` | Agents may use this computer's screen, mouse and keyboard | switch | On | `agentComputer` (S3-13) | First; desktop app on Windows | yes | computer use, desktop, control, screenshot, click, type |
  | `access.helpers` | Agents may hand work to other agents (M4) | switch | On | `agentHelpers` (S4-68) | First | yes | delegate, subagent, thread, tools |
  | `access.pictures` | Pictures from the web | list | No sites | `trebell-next:pictures` | More | no | images, web, sites, trust, load, block, tracking |

  The access level's picker says under each name what it allows:

  | Level | What its line says |
  |---|---|
  | Supervised | Reads the project by itself. Asks before every change and every command. |
  | Auto-accept edits | Changes files in the project by itself. Asks before commands. |
  | Auto | Works by itself. Asks before what is risky or cannot be undone. |
  | Full access | Does everything without asking, also outside the project. |
  | Read only | Reads and answers. Changes nothing and runs no command. |

  Under it stands "From the next thread": a thread that exists keeps its own level (COMPOSER-ACCESS-01). The two switches work "From the next message". Their sentences name the harnesses whose agents can use these tools (Trebell Native and Codex today; from M4 the browser is for the agents of every harness, so the first names none), and the second says that agents can look at the screen in any access level and use the mouse and keyboard only at Full access.
  "Pictures from the web" lists the sites whose pictures the person let show by themselves (CONV-TEXT-04), each with Remove, which takes one away at once and offers Undo. The list is this browser's, or this app's.
- **States:** per setting, SETTINGS-ROW-01's.
- **Data:** the level and its five values (`src/trebell-state.mjs:28`, `:153`); what each level lets through (`evaluatePolicy`, `src/policy-engine.mjs:138-168`; reads inside the project that ask nothing, `src/native-read-approval.mjs:7-14`); which harnesses take the app's own tools, `dynamicTools` (`src/runtime-capabilities.mjs:37`, `:40`); where the computer's tools exist (`ui/src/desktop-tool-availability.js:1-6`); what a submit says the window can answer, `desktopTools` (`src/ui-protocol/submit.mjs:39`), read where the server chooses a turn's tools (`src/turn-submit.mjs:189`).

  S3-13 adds the settings `agentBrowser` and `agentComputer`, `true` unless set, for the computer and for a project or a system (both join `PROJECT_SCOPED_SETTING_KEYS`). As a turn starts, the server takes the values that count in the thread's project and treats a group that is off as one the window cannot answer: it is left out as `desktopTools` false leaves it out today. That alone only keeps a group from being added, as a thread of Trebell Native keeps every one it was ever given (`dynamicToolNamespaces`, `src/agent-relay.mjs:1554`, `:2978-2992`). So its session starts without one that is off, with neither its tools (`:1605-1611`) nor the sentence on it in the thread's instructions (`src/native-configuration.mjs:216`), and a session at rest that still has them starts anew, as one does today when a group is added. The thread goes on keeping the group, which is back with the switch. A call of a group that is off, from a thread whose harness was given the tools earlier (Codex keeps those of a thread's start), never reaches a window: the server answers it with the refusal a window without the desktop app gives today (DESKTOP-TOOLS-01).
- **Rules:**
  - Nothing new is sent to a model: with both on, every request is as before, and with one off it is that of a thread that was never given those tools.
  - One of Trebell's worktrees goes by the values of the project it was made from, as they are now.
  - The value a turn started with holds to its end, also when the switch changes meanwhile. It holds whichever window sent the message, a classic one too, and for a queued message as it starts.
  - The switches are for the tools of Trebell Code. A browser that a harness or an MCP server brings along has its own switch (CONNECT-OWN-01, HARNESS-CLAUDE-01), and the row says so.
  - A draft whose access level nobody picked takes a changed default at once, and "As for all projects" gives it the general one back (LEDGER-SET-6).
  - From M4 a browser that is off is also taken out of Trebell Code's own MCP server, by which the other harnesses get its tools, for that thread (AGENTS-TOOLS-01, BROWSER-TOOLS-01).
  - `agentHelpers` (M4) takes the tools that start helpers and reach other threads out of the same server. Trebell Native's own `delegate` is left out of a session as `agentBrowser` leaves out its browser, so with it on nothing changes in what is sent (AGENTS-TOOLS-01).
- **Checks:**
  - a. Given Trebell Native in the desktop app with `agentBrowser` false, when a message asks to open a website, then the turn's parameters equal those of the same message from a browser tab (the goldens of `tests/goldens/turn-start/`), and with it true they equal today's. Given a Native thread that has used the browser and the switch turned off, then its next request has no `trebell_browser` tool and no sentence on it; switched on again, it has both.
  - b. Given a Codex thread started with the browser's tools and the switch turned off, when its agent calls `trebell_browser` `open`, then the call is answered `success:false` with "Agent browser is only available in the desktop app." and no window gets it.
  - c. Given the switch off for this computer and on for the project parser, then a thread of parser has the browser and a General chat has not.
  - d. Given the start screen on parser with no level picked, when parser's level is set to Auto in Projects, then the composer reads Auto; given Read only picked in the composer first, it stays Read only.
  - e. Given a browser tab, then Access shows the level, and under More the sites, and neither switch.
  - f. Given two sites whose pictures show by themselves, when one is removed, then its pictures wait again in every thread, the other's go on showing, the keyboard is on the other's Remove, and Undo puts it back in its place.
- **Test hooks:** `data-tb="settings.row"` with the ids above; `data-tb="settings.option"` with `data-tb-value`; `settings.list` with `data-tb-setting="access.pictures"`, `settings.entry` with `data-tb-entry` (the site as its address begins).
- **Sources:** `src/turn-submit.mjs:186-189`; `src/policy-engine.mjs:138-168`; `ui/src/components/SettingsPage.jsx:1363`; COMPOSER-ACCESS-01; DESKTOP-TOOLS-01; LEDGER-SET-6, LEDGER-SET-9, LEDGER-DESK-12, LEDGER-DESK-13.

## General

### SETTINGS-GENERAL-01 How threads behave

- **Milestone:** M3.
- **What the person sees:** the section holds these, in this order:

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `general.followUps` | A message sent while a turn runs | choice: Waits for the turn to end, Goes into the turn | Waits for the turn to end | `followUpMode`, `queue` or `steer` | First | queue, steer, interrupt, follow up |
  | `general.steps` | Steps shown | choice: All steps, Hide finished steps, Replies only | All steps | `nextUi.stepVisibility`, `all`, `hideFinished` or `repliesOnly` | First | tools, details, quiet, verbose, activity |
  | `general.openAt` | A thread opens | choice: Where you left it, At your last message | Where you left it | `nextUi.openAt`, `left` or `lastMessage` | First | scroll, position, start, end |
  | `general.askFirst` | Ask before | list of switches (SETTINGS-ASK-01) | unpinning and archiving off, the others on | `nextUi.askFirst` | First | confirm, warning, delete, archive, unpin |
  | `general.sendKey` | Enter (M4) | choice: Sends, Starts a new line (COMPOSER-KEYS-01) | Sends | `nextUi.sendKey`, `send` or `line` | First | return, send, new line, ctrl+enter |
  | `general.shell` | Terminals open with (M4) | choice: This computer's usual shell, each shell that was found, Another one (TERMINAL-SHELL-01) | This computer's usual shell | `terminalShell`: null, `{"id":"git-bash"}` or `{"id":"own","program":"…","args":["…"]}` | First | shell, PowerShell, bash, zsh, fish, cmd, command prompt, WSL |
  | `general.clock` | Times | choice (SETTINGS-TIME-01) | As this computer | `nextUi.clock`, `computer`, `12h` or `24h` | First | clock, 12 hours, 24 hours, AM, PM, date, region |
  | `general.private` | Cover private details | switch (SETTINGS-PRIVATE-01) | Off | `nextUi.coverPrivate` | First | privacy, stream, record, share screen, hide, mail |
  | `general.continue` | Continue threads after a restart | switch | Off | `continueThreadsAfterRestart` | First | resume, recover, crash, reboot |
  | `general.checks` | After a turn that changed files (M4) | choice: Check it, Check and mend it, Do nothing (GOAL-CHECKS-01) | Check it | `turnChecks`, `check`, `mend` or `none` | First | verify, tests, repair, lint |
  | `general.compact` | Compact long threads | choice: Off, At 80%, At 85%, At 90%, At 95% | At 85% | `autoCompactContext` with `autoCompactThresholdPercent` | More | context, window, shorten, summarise, tokens |
  | `general.background` | Checks in the background | choice (SETTINGS-BACKGROUND-01) | Normal | `backgroundChecks.pace` | More | battery, polling, refresh, power |
  | `general.rest` | Rest | list of switches (SETTINGS-BACKGROUND-01) | both off | `backgroundChecks.rest` | More | battery, lock, sleep, laptop |
  | `general.versions` | Look for new versions of harnesses | switch (SETTINGS-BACKGROUND-01) | On | `backgroundChecks.harnessVersions` | More | update, upgrade, new version |
  | `general.names` | Name threads by what they are about (M4) | switch; while it is on, a field, "How names should read" (SIDEBAR-NAME-01) | Off | `threadNames`, null or `{"on":true,"rules":""}` | More | title, rename, auto name, summary, language |
  | `general.settleQuiet` | Settle quiet threads (M4) | choice: Never, After a number of days; with it the tick "Not while a pull request is open" (SIDEBAR-AWAY-01) | Never | `settleQuietThreads`, null or `{"days":7,"sparePulls":true}` | More | idle, old, clean up, inactive, days |
  | `general.snoozeTimes` | Ready-made times to snooze (M4) | list, eight at most, each a time from now or a day with a clock time (SIDEBAR-SNOOZE-01) | an hour, 18:00, tomorrow 9:00, Monday 9:00 | `nextUi.snoozeTimes` | More | snooze, remind, later, tomorrow, evening |
  | `general.welcome` | Open Welcome again | action (WELCOME-AGAIN-01) | | none | More | first run, start, set up, onboarding |
  | `general.openResult` | Show what a turn changed when it ends (M4) | switch (PANEL-WAYS-01) | Off | `nextUi.openResult` | More | diff, changes, result, open, automatically |
  | `general.openFiles` | A file from the conversation opens (M4) | choice: Beside the thread, Over the thread (FILES-OPEN-01) | Beside the thread | `nextUi.openFiles`, `beside` or `over` | More | link, file, panel, window, popup |
  | `general.afterLimit` | When a usage limit ends a turn (M4) | choice: Ask, Go on when it resets, Put the thread away until then (CONV-LIMIT-01) | Ask | `afterLimit`, `ask`, `goOn` or `putAway` | More | limit, reset, resume, wait, quota |
  | `general.quietLong` | A long thread that was quiet for a while (M4) | choice: Say what the next message costs, Compact first, Say nothing (CONV-LONG-01) | Say what the next message costs | `longQuietThreads`, `say`, `compact` or `nothing` | More | cache, cost, idle, expensive, resume |
  | `general.compactAhead` | Prepare the summary while the work goes on (M4) | switch (CONV-LONG-01) | Off | `compactAhead` | More | summary, background, pause, compact |
  | `general.suggest` | Suggest the next message (M4) | switch (COMPOSER-SUGGEST-01) | Off | `suggestNext` | More | suggestion, next, prompt |
  | `general.photos` | Make large photos fit (M4) | switch (COMPOSER-ATTACH-01) | On | `nextUi.photos` | More | picture, size, HEIC, iPhone, scale |
  | `general.skillsApart` | Keep skills out of the / menu (M4) | switch (COMPOSER-SKILL-01) | Off | `nextUi.skillsApart` | More | skill, slash, commands |

  - **A message sent while a turn runs:** it waits in the queue and starts as a turn of its own, or it goes into the running turn (COMPOSER-FOLLOW-01). A line under the sentence names the harnesses that cannot take one in and always make it wait: "Always waits in Cursor, Grok Build, Antigravity".
  - **Steps shown:** CONV-VIS-01's three values. The conversation behind Settings changes at once.
  - **A thread opens:** where you left it (CONV-SCROLL-04), or with your last message at the top of the conversation, 16 px below it, so the answer to it can be read from its start.
  - **Continue threads after a restart:** a turn that Trebell Code's end cut off goes on by itself when Trebell Code runs again.
  - **Compact long threads:** before a message goes, a thread that fills this share of its model's context is compacted first (CONV-COMPACT-01). One choice stands for the classic's switch and its share. A line under the sentence names the harnesses in which Trebell Code cannot do it: "Not in Cursor, Antigravity".
- **States:** per setting, SETTINGS-ROW-01's.
- **Data:** the defaults (`src/trebell-state.mjs:24-26`, `:47`); which harnesses take a message into a turn, `steering`, and which compact, `compaction` (`src/runtime-capabilities.mjs:35-59`); the share the server uses, kept between 70 and 95 (`src/turn-submit.mjs:287-291`); the server continues threads after a restart (WIRE-COEXIST-04); the server's part of it (`src/gui-server.mjs:771`, `:2200`).
- **Rules:**
  - The names in "Always waits in" and "Not in" come from what each harness can do, and only harnesses that are switched on are named; with none, the line does not show (LEDGER-SET-8).
  - A share saved elsewhere that is none of the four shows as it is ("At 75%") beside them until another is picked. Compact saves both of its keys in one request, and takes effect "From the next message".
  - With "At your last message" a thread opens there every time, also when it was left elsewhere. The view follows the end only when the end is in view (CONV-SCROLL-01), and a thread with no message of the person's opens at its end.
- **Checks:**
  - a. Given Cursor and Claude Code switched on, then the line reads "Always waits in Cursor"; given `steering` scripted true for Cursor, no line shows.
  - b. Given "Goes into the turn" picked while a Native turn runs behind Settings, then `followUpMode` `steer` is saved, and the composer's button reads "Steer" once Settings closes.
  - c. Given "At your last message", when a thread whose last answer is three views long opens, then the person's last message is 16 px below the lane's top in the first frame, and rows that come later do not move it.
  - d. Given Compact at 85% changed to Off and then to At 90%, then the two requests hold `{"autoCompactContext":false}` with its share as it was, and `{"autoCompactContext":true,"autoCompactThresholdPercent":90}`.
  - e. Given Cursor and Grok Build switched on, then "Compact long threads" reads "Not in Cursor".
- **Test hooks:** `data-tb="settings.row"`; `data-tb="settings.option"` with `data-tb-value`; `data-tb="conv.scroller"` with `data-tb-follow`.
- **Sources:** `ui/src/components/SettingsPage.jsx:1333-1343`, `:1380`; `src/runtime-capabilities.mjs:35-59`; `src/turn-submit.mjs:287-291`; CONV-VIS-01; CONV-SCROLL-04; COMPOSER-FOLLOW-01; LEDGER-SET-8, LEDGER-SET-49, LEDGER-CONV-185.

### SETTINGS-ASK-01 What asks before it happens

- **Milestone:** M3 (unpinning, archiving, deleting), M4 (closing a busy terminal, the main branch, quitting).
- **What the person sees:** "Ask before" holds a switch for each: Unpinning a thread, Archiving a thread, Deleting a thread, and from M4 Closing a terminal that is still busy (TERMINAL-CLOSE-01), Committing or pushing on the main branch (GIT-COMMIT-01, GIT-SYNC-01) and Quitting while agents work (DESKTOP-START-01). With one on, that action asks in a dialog of the app's own first (COMPONENT-DIALOG-01), wherever it is started: the row's menu, a key, the palette. As it comes, unpinning and archiving do not ask and the others do.
- **States:** per switch, on / off.
- **Data:** `nextUi.askFirst`, for example `{"unpin":false,"archive":false,"delete":true,"closeTerminal":true,"commitMain":true,"quit":true}`; a name that is missing counts as it came; today's fixed question (`ui/src/thread-actions.js:119-124`).
- **Rules:**
  - Unpin and Archive keep their Undo also when they asked (SIDEBAR-UNDO-01).
  - With "Deleting a thread" off, Delete deletes at once, and a toast says "Thread deleted" with no Undo. Under that switch stands "A deleted thread cannot be brought back."
  - An Undo never asks.
  - From M4 the Delete key on a row of the list, and "Delete all" on All threads, ask whatever stands here, since a key is soon pressed by a slip (SIDEBAR-KEYS-01, SIDEBAR-ALL-01).
  - The question before the main branch is for the person alone. An agent's commit goes by its access level.
- **Checks:**
  - a. Given Archiving on, when the person archives a thread from its menu, then a dialog asks "Archive “Fix the parser”?" with the keyboard on Cancel, nothing is sent until Archive is pressed, and Undo is offered after.
  - b. Given Deleting off, when the person picks Delete, then one `thread/delete` goes out with no dialog.
  - c. Given Unpinning on and a key bound to `threadPin`, then the key pins without a question and asks before it unpins.
- **Test hooks:** `data-tb="settings.option"` with `data-tb-value="unpin|archive|delete|closeTerminal|commitMain|quit"`; `data-tb="dialog.unpin"`, `data-tb="dialog.archive"`, `data-tb="dialog.delete"`; the other three are in their items.
- **Sources:** `ui/src/thread-actions.js:56-91`, `:119-124`; SIDEBAR-MOVE-01, SIDEBAR-ARCHIVE-01, SIDEBAR-DELETE-01, SIDEBAR-UNDO-01.

### SETTINGS-PRIVATE-01 Private details covered while the screen is shared

- **Milestone:** M3.
- **What the person sees:** while "Cover private details" is on, a solid bar lies over what others should not read, wherever Trebell Code draws text: addresses of mail and network, keys, and sums of money. It covers replies, the person's own messages, steps with their commands and output, thread titles, Settings, Usage and the alerts, and from M4 what the right panel, the terminals and the pages of the main column draw as text (PANEL-TABS-01, TERMINAL-SCREEN-01). What stands in a picture, a video or a page of Trebell's browser it cannot cover (BROWSER-TAB-01). The palette has the same switch as "Cover private details" and "Show private details". It is a cover and nothing more: what is copied, sent, saved or given to an agent is unchanged, and what the person is typing stays as typed.
- **States:** off / starting, while the search for these pieces loads / on / failed, when it cannot be had.
- **Data:** `nextUi.coverPrivate`, `true` while it is on. The browser keeps a copy of it (`trebell-next:private`), so that a window that opens again knows before the settings are read. What is found in a text, by the window alone:

  | Kind | What counts |
  |---|---|
  | Mail address | A name, @ and a domain with a dot |
  | Network address | An IPv4 address, an IPv6 address, a hardware address; not this computer's own `127.0.0.1`, `0.0.0.0` and `::1`, and not a version number |
  | Key | What has the shape of a key or a token in text for people (`PEOPLE_SHAPES`). Those shapes stand in `src/people-secrets.mjs`, without Node's parts, which the window loads too |
  | Money | A number with a currency sign or a currency's three letters beside it |

- **Rules:**
  - A bar is as wide as the text under it and as plain as the look's strong line: nothing of the text shows through, unlike a blur.
  - The text under a bar is still the page's text: it can be selected, and copies as it is. While it is selected its bar stays, a shade darker. A screen reader reads it, since the cover is for those who watch the screen.
  - The browser's own tooltip has five blocks in the place of a piece while the pointer rests on what it names.
  - What draws itself in a frame of its own, as a chart of a reply does, is covered whole, since no bar can lie on a piece of it.
  - While a reply or an output streams, its last word is not drawn until it is whole, and a number not until the word after it is, as "USD" makes it a sum. So nothing shows before its bar.
  - In an alert, which cannot hold a bar, five full blocks (█████) stand in the place of the piece.
  - The search for these pieces runs only while the switch is on, over each block of text as it comes or changes, before that is painted. Its code loads with the switch.
  - A window that opens with the switch on shows no words until that code is there. When it cannot be had, everything is hidden but a question: Reload, its safe answer, tries again, and "Show everything" turns the switch off.
  - An account's address stays covered with the switch off too (SETTINGS-ADDRESS-01), and with the switch on it has no Show.
  - From M4 a thread the person marked as private is not covered but gone while the switch is on: from the list, the search, the palette, every page and the alerts (SIDEBAR-PRIVATE-01). The addresses of linked computers count as private details too (PROJECT-ENV-01).
- **Checks:**
  - a. Given a reply "Write to ada@example.com or 10.0.0.5, it costs $12.40 (v1.2.3.4 runs)" with the switch on, then the address, the network address and the sum are covered and the version is not; the reply's Copy gives the whole text.
  - b. Given that reply streaming a character at a time, then no frame shows a part of the address.
  - c. Given the switch turned on in the palette while a thread shows, then its rows are covered in the next frame, and Settings shows it on.
  - d. Given a turn sent with the switch on, then the submit's text is what was typed.
  - e. Given the switch on and its code gone, then nothing shows but the question; "Show everything" shows the window and turns the switch off, and Reload, once the code is back, covers what is private.
- **Test hooks:** `data-tb-private="starting|true|failed"` on the root element; `data-tb="dialog.uncovered"`. The bars are no elements: the browser lays them over the text as its highlight `tb-cover`, and hides the last word of a growing text by `tb-wait`.
- **Sources:** `src/secret-redactor.mjs:584`; `ui/src/components/UsagePage.jsx:256`; PRIN-CALM-01; PALETTE-LIST-01.

### SETTINGS-TIME-01 Times, dates and sizes

- **Milestone:** M3.
- **What the person sees:** every clock time and date reads the way the region set on this computer writes it, with its 12 or 24 hours. "Times" overrules the clock alone: As this computer, 12 hours, 24 hours. Under it stands how it reads now ("17:46, Thu 24 Dec"). A change of the computer's region or time zone shows as soon as the person is back in the window, and within a minute when they never left it, also in the times already on screen.

  Quantities read by PRIN-VOICE-02, and never in a form a person would not say:

  | Quantity | Reads |
  |---|---|
  | A size | `0 KB` for nothing, `1 KB` for anything up to it, `640 KB`, `2.4 MB`, and from a gigabyte `2.3 GB`; never 1024 KB or 0.0 MB |
  | A size that is missing or negative | Unavailable |
  | A duration | `1s` for 1,000 ms, `1m` for 60 s |

- **States:** as this computer / 12 hours / 24 hours.
- **Data:** `nextUi.clock`; the region, from the desktop's bridge (S3-19, SETTINGS-DESKTOP-01): `region.get()` answers `{"locale":"en-GB","hour12":false}`, and `region.onChanged()` tells of a change; in a browser tab the browser's own first language; today's formats, which follow the language of Windows (`ui/src/time-format.js:30`, `ui-next/src/sidebar/rows.ts:46-70`); sizes (`ui-next/src/format/sizes.ts`), which gain the gigabyte and "Unavailable".
- **Rules:**
  - The words of a date (Mon, Dec) are the UI's language; the region gives the order, the signs and the clock. So on a German region the UI reads "Thu, 24 Dec" and 17:46: the formats are made for English in that region (`en-DE`). A region without an English of its own (`en-BR` answers as plain `en`) takes `en-GB`, or `en-US` where the region's own short date puts the month first.
  - One place in the UI's code makes every time, date, size and duration. A time never names seconds, but in Health and log.
  - Formats are made anew when the setting, the region or the time zone changes: on `region.onChanged()`, when the window gets the focus, and with the sidebar's minute.
- **Checks:**
  - a. Given English Windows with the region Germany, then a turn that ended at quarter to six in the evening reads 17:45; given "12 hours", 5:45 pm; given "As this computer" again, 17:45.
  - b. Given a region changed from 24 to 12 hours while a thread shows, then its times change without a reload.
  - c. Given 0, 1, 1,048,575, 1,048,576 and 2,469,606,195 bytes, then they read 0 KB, 1 KB, 1.0 MB, 1.0 MB and 2.3 GB; given -1 or none, "Unavailable".
- **Test hooks:** unit tests of the formats; the e2e bridge stub's `region`; `data-tb="settings.sample"`.
- **Sources:** `ui/src/time-format.js:26-40`; `ui/src/format-bytes.js:1-8`; `ui-next/src/format/sizes.ts:1-16`; PRIN-VOICE-02; LEDGER-SET-42.

### SETTINGS-BACKGROUND-01 How busy Trebell Code is by itself

- **Milestone:** M3.
- **What the person sees:** "Checks in the background" offers Sparing, Normal and Full speed. "Rest" holds two switches, On battery and While the screen is locked. "Look for new versions of harnesses" is a switch.

  | What Trebell Code looks at by itself | Sparing | Normal | Full speed |
  |---|---|---|---|
  | Pull requests of threads that are open, or not read yet | every 10 minutes | every minute | every 30 seconds |
  | Pull requests that are closed (a merged one is not read again) | every hour | every 10 minutes | every 10 minutes |
  | Projects that pull by themselves (`git.pull`) | every 30 minutes | every 5 minutes | every 2 minutes |
  | New versions of harnesses | once a week | once a day | every 6 hours |
  | New versions of Trebell Code | once a day | every 4 hours | every 4 hours |
  | The shown folder and its Git, only where the system does not tell of changes by itself: a WSL system, a linked computer, a network drive (M4, FILES-LIVE-01): window in front, behind | 30 s, never | 3.5 s, 30 s | 2 s, 10 s |
  | News from the code host for the shown projects and those used in the last three days (`git.news`, GIT-SYNC-01, M4), and a list of pull requests or issues that shows (GIT-PULLS-01): window in front, behind or closed | every 30 minutes, never | every 5 minutes, every 30 minutes | every 2 minutes, every 10 minutes |
  | A pull request or an issue that is open in front of the person or that an agent keeps an eye on (GIT-PULL-01, GIT-AGENT-01, M4): as a rule, while its checks run | every 2 minutes, every minute | every 30 seconds, every 15 seconds | every 15 seconds, every 10 seconds |
  | What the programs of agents take, for the last hours on the page Running, only while one of them runs (AGENTS-RUNNING-01, M4) | every 15 minutes | every 5 minutes | every minute |
  | Whether memory, a disk or the processor is nearly used up, only while an agent works (RECOVERY-ROOM-01, M4) | every 2 minutes | every 30 seconds | every 10 seconds |

- **States:** one of three paces; resting, on battery or locked; not resting.
- **Data:** today's paces (`src/gui-server.mjs:4391`, `:4409-4413`; `ui/src/App.jsx:2920`); new versions of harnesses, read today only when the harnesses' list is asked for (`src/agent-runtime-manager.mjs:1860-1883`).

  S3-13 adds the setting `backgroundChecks`, `{"pace":"normal","rest":{"battery":false,"locked":false},"harnessVersions":true}`, whose `pace` is `sparing`, `normal` or `full`. A patch may name only the fields it changes. The server reads it before each check. The desktop's main process, which runs the server, tells it when the computer goes on and off battery, locks, unlocks and wakes (S3-19).
- **Rules:**
  - While Trebell Code rests, no check of the table starts. Once it no longer does, each check whose time has passed runs once, not all in the same second.
  - A turn, a queued message, a job and whatever the person or an agent asks for never wait for a pace or a rest.
  - With "Look for new versions of harnesses" off, only Refresh in Harnesses looks for them. Trebell Code's own new versions are not part of this switch.
  - Rest needs the desktop app: in a browser tab both switches are off with "Only the desktop app knows when this computer is on battery or locked."
  - Another chapter that adds a check gives its three paces there, and it rests with these.
  - From M4 the look at the memory, the disks and the processor goes on while Trebell Code rests, on battery or locked, as long as an agent works: it takes under a millisecond and stands for that agent's work (RECOVERY-ROOM-01).
- **Checks:**
  - a. Given Sparing and a thread with an open pull request, then the server asks its code host once in 10 minutes; given Full speed, every 30 seconds.
  - b. Given "On battery" on, when the desktop says the computer went on battery, then no pull request is read for 15 minutes; once it is on mains again, one read starts.
  - c. Given `harnessVersions` false, then nothing is asked of a release channel until Refresh is pressed in Harnesses.
  - d. Given `{"backgroundChecks":{"pace":"full"}}` posted, then the rest and the switch stay as saved.
- **Test hooks:** `data-tb="settings.row"`; the server's tests drive its clock and `power` (S3-19).
- **Sources:** `src/gui-server.mjs:4380-4413`; `src/auto-pull-service.mjs:7-43`; `ui/src/focus-poll.js:4`; LEDGER-PERF-48, LEDGER-PERF-64.

## Appearance

The settings of this section, in this order:

| Setting | Name | Control | As it comes | Kept in | Place | Found by |
|---|---|---|---|---|---|---|
| `look.mode` | Mode | choice: Dark, Light, As this computer | Dark | `appearanceMode`, `dark`, `light` or `system` | First | dark mode, light mode, night, day, system, appearance |
| `look.dark` | Dark theme | choice with samples | Trebell | `nextUi.themes.dark` | First | theme, colours, palette, midnight, black |
| `look.light` | Light theme | the same | Trebell | `nextUi.themes.light` | First | theme, colours, palette, white, cool grey |
| `look.own` | Your themes | list (SETTINGS-THEMES-01) | none | `customThemes` | First | custom theme, VS Code, import, export, background, accent |
| `look.library` | Find themes | action (SETTINGS-LIBRARY-01) | | none | First, in Your themes | library, download, Open VSX |
| `look.fonts` | Fonts | list of four (SETTINGS-TYPE-01) | the look's own | `nextUi.fonts` | First | font, typeface, text size, larger, smaller, zoom |
| `look.width` | Conversation width | choice: Reading, Wide, Full | Reading | `nextUi.conversationWidth`, `reading`, `wide` or `full` | First | column, lane, narrow, wide tables |
| `look.spacing` | Spacing | choice: Comfortable, Tight | Comfortable | `nextUi.density`, `comfortable` or `compact` | First | density, compact, dense, rows |
| `look.contrast` | Contrast | slider, softer to stronger | the middle | `nextUi.contrast`, 0 to 100 in steps of 10, 50 unless set | First | lines, borders, focus, readable |
| `look.embeds` | Pages and charts in a reply | choice: As wide as the text, Wide, Full | As wide as the text | `nextUi.embedWidth`, `text`, `wide` or `full` | More | chart, graph, page, picture |
| `look.changes` | Added and removed lines (M4) | choice: Green and red, Blue and orange (DIFF-VIEW-01) | Green and red | `nextUi.changeColours`, `green` or `blue` | More | diff, colour blind, colour vision, red, green |
| `look.wrapCode` | Long lines of code in replies (M4) | choice: Scroll, Wrap (CONV-CODE-01) | Scroll | `nextUi.wrapCode`, `false` or `true` | More | wrap, long lines, code, scroll |
| `look.panels` | Time panels take to open | slider, 0 to 400 ms | At once | `panelAnimationMs` | More | animation, motion, slide, speed |
| `look.folder` | Themes folder | action (SETTINGS-THEMES-01) | this computer's folder | none | More | theme files, JSON, published themes |

### SETTINGS-LOOK-01 Dark or light, and a theme for each

- **Milestone:** M3.
- **What the person sees:** Mode picks dark, light, or whichever this computer has now, and changes with it. Dark theme and Light theme each hold their own pick: Trebell Code shows the one for the mode it is in, and the row of the other says "Shows in light mode." or "Shows in dark mode.". Each picker lists, with a small sample of its background, text, lines and accent: Trebell Code's own (dark: Trebell, Midnight, Black; light: Trebell, Cool grey, White), then "Your themes", then "From the themes folder". Themes made for the other mode stand last, under "Made for light" or "Made for dark", and show with colours worked out for this one. The pick in use is checked and says "In use". A pick shows at once in the whole window.
- **States:** dark / light / as this computer; per mode, a theme picked / a theme that is gone.
- **Data:** the mode, shared with the classic UI (`src/trebell-state.mjs:40`); the picks, `nextUi.themes` `{"dark":"trebell","light":"trebell"}`, each `trebell`, `midnight`, `black` (in light, `midnight` is Cool grey and `black` is White), the id of one of `customThemes`, or `folder:<id>` for one of the themes folder; until the person picks one, what the classic UI shows on this computer: its followed theme (`environmentThemeSelections.local`, `src/trebell-state.mjs:43`), else `appearance` (`:39`, whose `dark` is Trebell), in both modes; the classic's working out of a theme's colours (`themeCssVariables`, `ui/src/theme-utils.js:54-90`), whose limits on a background the first rule keeps; the tokens (`ui-next/src/theme/tokens.css:96-147`); the first frame's cache, `trebell-next:appearance` (WIRE-COEXIST-01).

  A theme names a background and an accent, and may name more. Every colour of the look (PRIN-LOOK-01) that it does not name is worked out from the background (canvas) and the text, as this much text mixed into the canvas:

  | Colour | Token | Read from a VS Code theme's | Worked out, dark | Light |
  |---|---|---|---|---|
  | Background | `--canvas` | `editor.background`, else `sideBar.background` | always named | always named |
  | Text | `--text` | `editor.foreground`, `foreground` | `#ECEBE6` | `#1B1A17` |
  | Secondary text, focus ring | `--text-2`, `--focus-ring` | none | 75% | 79% |
  | Quiet text | `--text-3` | `descriptionForeground` | 55% | 66% |
  | Sidebar | `--sidebar` | `sideBar.background` | 2% | 3% |
  | Cards | `--card` | `editorWidget.background` | 4% | white |
  | Raised rows, your messages | `--raised`, `--user-bg` | `list.hoverBackground` | 8% | 8% |
  | Code background | `--code-bg` | `textCodeBlock.background` | 6% | 4% |
  | Lines | `--border` | `panel.border`, `editorGroup.border` | 11% | 12% |
  | Strong lines | `--border-strong` | `input.border` | 18% | 22% |
  | Accent | `--accent` | `focusBorder`, `button.background`, `activityBarBadge.background`, `editorCursor.foreground` | the look's | the look's |
  | Needs you | `--needs` | `editorWarning.foreground`, `notificationsWarningIcon.foreground` | the look's | the look's |
  | Failed | `--fail` | `errorForeground`, `editorError.foreground` | the look's | the look's |
  | Added | `--add` | `testing.iconPassed`, `gitDecoration.addedResourceForeground` | the look's | the look's |
  | Removed | `--del` | `gitDecoration.deletedResourceForeground` | Failed | Failed |

  The primary button is the text colour with the background's colour on it; the soft accent and the soft needs-you are those colours at the look's own strength. Midnight is `#06070D` with the text `#E9EAF0`; Black is `#000000`; Cool grey is `#F3F5FA` with `#16181F`; White is `#FFFFFF` with `#0B0B0E`; all four take the look's accent and states.
- **Rules:**
  - A theme shown in the mode it was not made for gets a background of that mode: in dark mode one no lighter than a luminance of 0.02 (0.04 for a dark theme's own); in light mode one under 0.45 is mixed with 90% white.
  - Text stays readable in every theme and mode (LEDGER-SET-45): text reaches 7:1 on the canvas, the sidebar and cards; every other text role, the accent and the four states 4.5:1 there; the focus ring 3:1. A colour that falls short moves toward white in dark mode, or black in light mode, only as far as it takes.
  - Text on a fill the person picked (a project's tile, a profile's colour) is white, or black where white falls under 4.5:1.
  - A change of mode or theme swaps every colour in one frame, with no transition (PRIN-LOOK-01). `Ctrl+Alt+Shift+A` and the palette switch between dark and light and save the mode.
  - The first frame after a start is in the person's look: the worked out colours of both modes, the fonts, sizes and spacing are kept in `trebell-next:appearance` whenever they change, and the page's first script sets them.
  - A picked theme that is not there any more (deleted in another window, its file gone from the folder) shows as Trebell, and the row says "The theme “Evening” is not there any more, so Trebell shows." It counts again if it comes back.
  - The new UI does not write the classic's `appearance` and `environmentThemeSelections`: a theme picked here is the new UI's own. Put back takes the pick away, so what the classic UI has counts again, Trebell on a fresh home, and its tooltip names that theme.
  - PRIN-LOOK-01's limits on colour are for Trebell Code's own themes. A person's theme takes any colour.
- **Example:** the cached look, whose `tokens` hold only what differs from the tokens file, by their names without the dashes. `gone` names a picked theme that is not there, and `of` what of the settings it was worked out from:

  ```
  trebell-next:appearance = {"mode":"system","dark":{"theme":"midnight","tokens":{"canvas":"#06070d","text":"#e9eaf0","border":"#1f2026"}},"light":{"theme":"trebell","tokens":{}},"type":{"font-mono":"\"Cascadia Mono\", monospace","fs-code":"14px"},"density":"comfortable","width":"reading"}
  ```

- **Checks:**
  - a. Given Mode "As this computer", Dark theme Midnight and Light theme White, when the computer goes from dark to light, then the window shows White at once with no transition, and Light theme's row no longer says "Shows in light mode."
  - b. Given a folder theme followed in the classic UI and nothing picked here, then both pickers show it as in use, and Trebell Code's own are not checked; given Trebell picked for dark, light still shows the folder's.
  - c. Given a light theme with the text `#5A6B7C` picked for dark, then its canvas is dark, and every text role reaches its contrast on canvas, sidebar and card.
  - d. Given each of 40 pairs of background and accent across the colour wheel, in both modes, then the contrast script finds no text role under its number.
  - e. Given White picked, when the page reloads, then its first painted frame has a white canvas.
  - f. Given a picked theme deleted in another window, then Trebell shows and the row names the missing one.
- **Test hooks:** `data-tb="settings.option"` with `data-tb-value` and `aria-checked`; `data-tb="settings.themeSample"`; `data-tb-theme="dark|light"` and `data-tb-theme-id` on the root element; the contrast script.
- **Sources:** `ui/src/theme-utils.js:7-90`; `ui/src/App.jsx:2014-2036`; `ui/src/theme.css:55-65`, `:98-107`; `ui/index.html:9-18`; `ui/src/components/SettingsPage.jsx:1115-1121`, `:1364-1377`; PRIN-LOOK-01; LEDGER-SET-27, LEDGER-SET-37, LEDGER-SET-39, LEDGER-SET-45, LEDGER-KEY-11.

### SETTINGS-THEMES-01 Your themes, and the themes folder

- **Milestone:** M3 (M4: code in the theme's colours, with the colouring of code itself).
- **What the person sees:** "Your themes" lists the themes the person made or brought in, each with its sample, the mode it was made for and "In use" where it is. Opened, one offers Edit, Make a copy, Save as a file and Delete. At the list's end stand Make a theme, Bring in files and Find themes.

  **Making one.** Make a theme starts from a copy of a theme the person picks, the one in use picked already; Edit starts from the theme itself. A copy of Trebell names its background, its text and its accent alone, so that the rest follows a new background. While a theme is made Settings steps aside: it becomes a card 360 px wide at the window's right edge, the shade over the view goes, and the view shows every colour as it is picked. The card holds the name, the mode it is made for, Background and Accent, then the fold More colours (the other rows of SETTINGS-LOOK-01's table), and from M4, where they show, the fold Code colours (Text, Comment, Keyword, String, Number, Function, Variable, Sign, Link). Each colour is a swatch that opens a colour picker and a field that takes `#1B1A17` or `#fff`; one left empty reads "Worked out". Where a colour was moved to stay readable, its line says so. "Point at a colour" lets the person press any part of the window behind: the part under the pointer is outlined and named, and the press puts the keyboard in that colour's field. Save keeps the theme and shows it for its mode; Cancel brings back the look from before.

  **Bringing in files.** One or several theme files, picked or dropped on the list: Trebell Code's own, and colour themes made for VS Code. Each file gets its own line on how it went: "Brought in “Evening”.", or its name with the reason. A theme of the same name asks once: Renew it, Keep both, or Leave it out, with "Do the same for the rest". A theme brought in is not picked by itself; its line offers "Use it".

  **The themes folder** (under More) names the folder whose theme files show as choices, with Open and Refresh, lists what it holds, and names each file it could not use with the reason. A theme from it takes on changes of its file at the next Refresh or the next time Appearance opens, and Make a copy turns it into one of the person's own.
- **States:** the list empty / listed; a theme being made, unsaved, saving, not saved; files being read, brought in, some refused; the folder read / refreshing / could not be read.
- **Data:** the person's themes, `customThemes` (`src/trebell-state.mjs:42`), in the shape the classic reads (`{id, name, appearance, canvas, accent, colors}`, `colors` with `foreground`, `error`, `warning`, `success`, `terminalSelection`, `ui/src/theme-utils.js:33-52`), with three fields more: `roles` (the colours of SETTINGS-LOOK-01's table by their token's name, such as `sidebar`, `border`), `code`, and `from` (SETTINGS-LIBRARY-01); reading a file with comments and trailing commas (`parseThemeJson`, `ui/src/theme-json.js:6-21`); the folder (`GET /api/environment/themes?id=`, `src/gui-server.mjs:2901-2907`; `src/environment-themes.mjs`), `~/.trebell-code/themes` on this computer (`src/environment-manager.mjs:336`).

  The nine code colours are read from a VS Code theme's `tokenColors`, the last rule for the scope counting: `comment`; `keyword`, `storage`; `string`; `constant.numeric`, `constant`; `entity.name.function`, `support.function`; `variable.parameter`, `variable`; `punctuation`, `keyword.operator`; `markup.underline.link`; and `editor.foreground` for the text. The rest of the file is not kept.

  S3-15 changes the server in three places:
  - A `customThemes` patch from a window that does not know `roles`, `code` and `from` (the classic's) keeps those fields of a theme saved under the same id.
  - The folder's reader takes a file with a byte order mark, with comments and trailing commas, and with colours of four or eight digits, whose transparency it mixes into the background. Files brought in and those of the library are read by the same rules. It answers beside `themes` the files it could not use, `unusable`, `[{"file":"Night.json","why":"too-large","bytes":120331}]`, `why` being `name` (also that of one of Trebell Code's own themes, `src/environment-themes.mjs:15`), `not-a-file`, `too-large`, `too-many`, `no-room` (the files before it fill the limit for all), `not-json`, `no-background` or `unreadable`. A file that does not end in `.json` is no theme file and is passed over. `themes` keeps each file's own fields but `tokenColors`, given as `code`.
  - `POST /api/environment/themes` `{"make":true}` makes this computer's folder when it is not there and answers `{"directory":"…"}`, which Open then hands to the desktop's bridge (`openIn.open`, `desktop/preload.cjs:30`). In a browser tab the folder's path stands with Copy instead.
- **Rules:**
  - Nothing of a theme being made is saved before Save, and only this window shows it. A value that is no colour is refused in its field ("Write it like #1B1A17."), and the last good colour goes on showing.
  - While Settings stands aside the view behind reacts to nothing, but in "Point at a colour", and a press on it closes nothing. Escape ends the pointing first, then asks as every form does (SETTINGS-WINDOW-01).
  - A theme with no background colour, a file over 1 MB and one that is not JSON are refused, by name. A file that names another file it builds on is brought in with what it holds itself, and its line says that the rest is missing.
  - What a theme action did stands once, by the theme or the file it is about, and goes with the next one there (LEDGER-SET-21).
  - Delete goes at once with Undo. Deleting the theme in use shows Trebell, whose row names the theme that is gone: the pick is left as it is. So Undo, which puts the theme back in its place, shows it again too, unless another was picked meanwhile. An Undo that fails says so in the list, or in a notice when Settings is closed (LEDGER-SET-20).
  - Save as a file writes one JSON file named after the theme, without its id: what one person saves, another can bring in, with the same colours.
  - The page's words on what the folder takes come from the server's own limits (`limits`: 24 files, 96 KB each, 512 KB in all), never from a number written in the UI.
  - A Refresh of the folder that fails keeps the last list and says why (LEDGER-SET-31). An Open that fails says "Could not open the themes folder." under it, with the reason.
- **Example:**

  ```
  ← GET /api/environment/themes?id=
    {"environmentId":null,"environmentKey":"local","directory":"C:\\Users\\ada\\.trebell-code\\themes",
     "themes":[{"id":"evening","name":"Evening","canvas":"#1d2021","accent":"#83a598","published":true,"code":{"keyword":"#fb4934","string":"#b8bb26"}}],
     "unusable":[{"file":"draft.json","why":"no-background","bytes":812}],
     "limits":{"files":24,"bytesPerFile":98304,"bytesInAll":524288}}
  ```

- **Checks:**
  - a. Given Make a theme from Midnight, when the background is set to `#102030`, then the window's canvas is that colour at once, nothing is posted, and Cancel brings back the look from before; Save posts `customThemes` once and the dark theme's pick names the new theme.
  - b. Given "blue-ish" typed as the accent, then the field says how to write a colour, and the window keeps the last good accent.
  - c. Given "Point at a colour" and a press on the sidebar, then the keyboard is in Sidebar's field, and the thread under the pointer did not open.
  - d. Given three files picked, a VS Code theme with comments, one of 2 MB and a text file, then the first is listed with its window and code colours, and the other two are named each with its reason.
  - e. Given "Evening" brought in twice and Keep both, then both are listed, the second as "Evening 2"; given Renew it, then one is listed with the new colours, still in use if it was.
  - f. Given a theme of the person's edited in the classic UI, then its `roles` and `code` are as before.
  - g. Given a folder file saved with a byte order mark, then it is listed; given one of 97 KB, it is named with "It is larger than 96 KB."; given `midnight.json`, it is named with what its name may not be; given six files of 95 KB, the sixth is named as the ones before it fill the 512 KB; given `notes.txt`, nothing is said of it.
  - h. Given the theme in use deleted, Black picked, and then Undo, then the theme is back in its place and Black stays picked.
- **Test hooks:** `data-tb="settings.list"`, `data-tb="settings.entry"` with `data-tb-entry` and `data-tb-state="used|kept"`, `data-tb="settings.themeUse"`, `data-tb="settings.themeCopy"`, `data-tb="settings.themeSave"`; `data-tb="settings.themeEditor"`, with `data-tb="settings.themeName"`, `data-tb="settings.themeFrom"` and `data-tb="settings.themeFor"`; `data-tb="settings.themeSeen"` with `data-tb-role`, the part that is pointed at; `data-tb="settings.themeColour"` with `data-tb-role`; `data-tb="settings.themePoint"` with `aria-pressed`; `data-tb="settings.themeFile"` with `data-tb-state="reading|done|asks|refused"`; `data-tb="settings.themeFolder"`; `data-tb="settings.themeFolderFile"` with `data-tb-why`.
- **Sources:** `ui/src/theme-utils.js:33-52`; `ui/src/theme-json.js:6-21`; `src/environment-themes.mjs:11-120`; `src/environment-manager.mjs:333-348`; `ui/src/components/SettingsPage.jsx:769-836`, `:1364-1377`; LEDGER-SET-17, LEDGER-SET-20, LEDGER-SET-21, LEDGER-SET-31, LEDGER-SET-44, LEDGER-SET-51.

### SETTINGS-LIBRARY-01 Themes others made

- **Milestone:** M3.
- **What the person sees:** Find themes opens a search in the section's place: a field and the results, each with its name, who made it, how often it was downloaded, its licence and what it says of itself. With the field empty the most downloaded stand first, under "Most popular"; with words typed, the best matches. One line at the top says where they come from: "From Open VSX, a public library of free extensions. What you type here is sent there." Add brings a theme in; one that holds several opens to a tick for each and "Add {count}". A theme that is here already reads "Added", with "Renew it" when the library has a newer version. "Use it" shows an added one for its mode. Back returns to Your themes.
- **States:** the most popular / results / no result / reading more / not answering, with Retry / adding / added / could not be added, with the reason.
- **Data:** S3-15: `GET /api/themes/library?q=&from=0` answers up to 24 results from the library's own search (`https://open-vsx.org/api/-/search`, its category Themes, sorted by downloads when `q` is empty and by relevance when not). That category holds sets of icons too, which the search does not tell apart: each result's own `package.json` (`https://open-vsx.org/api/<maker>/<name>/<version>/file/package.json`), kept while the server runs, says whether it holds a colour theme, and names the licence, `{"themes":[{"id":"example.evening","name":"Evening","by":"example","about":"A calm dark theme","downloads":120455,"licence":"MIT","version":"1.4.0"}],"total":812,"next":24}`. `POST /api/themes/library` `{"id":"example.evening"}` fetches that extension's package, takes only its list of themes (`contributes.themes` of `extension/package.json`) and their files out of it, unpacked as documents are (`Archive`, `src/document-zip.mjs:86`), and answers them in the shape of `customThemes` with `from` `{"library":"open-vsx","id":"example.evening","version":"1.4.0","licence":"MIT"}`. Nothing is saved until the window posts `customThemes`.
- **Rules:**
  - The library is asked only while this search is open: never at a start, for a check, or for a theme already here.
  - Nothing of a package is run or kept but the colours of its themes. A package over 20 MB, or with more than 30 themes, is refused with that reason.
  - A theme without a licence says "No licence named", and can be added.
  - "Renew it" takes the place of the theme with the same `from.id` and name, and keeps its id, so it stays picked where it was. A theme the person has edited since asks first: Renew it, or Keep both, after which the edited one is the person's own and no longer the library's.
- **Checks:**
  - a. Given Find themes opened, then one request goes out for the most popular, and none before it was opened.
  - b. Given a package with a dark and a light theme, when both ticks stay and Add is pressed, then both are in Your themes, and the pickers of dark and light offer each first.
  - c. Given the library scripted to be away, then the search says it does not answer, with Retry, and Your themes works as before.
  - d. Given a theme added at 1.3.0 and the library at 1.4.0, when "Renew it" is pressed, then its colours are the new ones, its id is the same and it is still in use.
- **Test hooks:** `data-tb="settings.libraryOpen"`, the button; `data-tb="settings.library"` with `data-tb-state="reading|popular|results|none|failed"`; `data-tb="settings.libraryItem"` with `data-tb-theme-id` and `data-tb-state="new|added|older"`; `data-tb="settings.libraryAdd"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:826-833` (one file at a time today); SETTINGS-THEMES-01.

### SETTINGS-TYPE-01 Fonts, sizes, width, spacing and contrast

- **Milestone:** M3.
- **What the person sees:** Fonts lists four, each with its font, its size and a sample line in it:

  | Font | Where it shows | As it comes | Sizes offered |
  |---|---|---|---|
  | Interface | The sidebar, buttons, Settings | Inter, 13.5 px | 11 to 20 px |
  | Conversation | Replies and what you write | Inter, 15 px | 12 to 24 px |
  | Code | Code in replies, files, changes, commands and their output | JetBrains Mono, 13 px | 10 to 22 px |
  | Terminal | The terminal (M4) | JetBrains Mono, 13 px | 10 to 22 px |

  The font's picker lists the look's own first and then the fonts of this computer, each name in its font, with a field to narrow the list or write a name. Code and Terminal offer only fonts whose letters are all equally wide. A size steps by half a pixel. The sample of Code is a line of code and that of Terminal a command, both drawn as data. The line under Fonts says that `Ctrl++` and `Ctrl+-` make the whole window larger or smaller (desktop app).

  Conversation width offers Reading, Wide and Full (LAYOUT-LANE-01, CONV-WIDTH-01), and Pages and charts in a reply the same for those alone. Spacing offers Comfortable and Tight. Contrast is a slider from softer to stronger, which says how far it stands from the middle, that makes lines, the selected and hovered rows and the mark of the keyboard's place weaker or stronger, in every theme. Each change shows at once behind Settings.
- **States:** per setting, SETTINGS-ROW-01's; the fonts being listed / listed / not listed, where a name can still be written.
- **Data:** `nextUi.fonts`, for example `{"code":{"family":"Cascadia Mono","size":14}}`, a font or a field that is missing being the look's; the tokens for faces and sizes (`ui-next/src/theme/tokens.css:9-24`), rows and lane (`:46-63`); this computer's fonts, from the browser's own list of local fonts (`queryLocalFonts`), read as a font's picker opens, which a browser tab asks the person for; a font is there when a line of text set in it measures the same whatever stands behind it, and is of equal width when `i`, `W` and `0` measure the same. Widths: Reading 44 rem, Wide 60 rem, Full the main column less its margins.
- **Rules:**
  - Two tokens are new: the conversation's font (`--font-conv`, which is `--font-ui`'s in the look) and the code's size (`--fs-code`, 13 px in the look), where today code follows the size of the text around it. The look's small, brand and title sizes, and the lines' heights, go along with the interface's size in proportion. A row is never lower than its line of text.
  - Tight gives rows of 28 px, section headings of 24 px, three quarters of the spaces between things, and a conversation line height of 1.5. A size the person set stays as set.
  - A font that is not on this computer is refused where it was written: "The font “Fira Codee” is not on this computer." One with letters of different widths is refused for Code and Terminal: "The letters of “Georgia” are not equally wide."
  - A font that goes away later shows the look's own, and the row says so.
  - Contrast mixes, at its strongest, 35% of the text into lines and rows, and at its softest takes 60% of their difference from the canvas away. Text keeps its contrast on them (SETTINGS-LOOK-01), and the focus ring never falls under 3:1.
  - A change of width, size or spacing keeps the row being read in its place (CONV-WIDTH-01), and the composer's draft and caret as they were.
- **Checks:**
  - a. Given Code set to a font of equal width at 14 px, then a code block and an opened step's output are drawn in it at 14 px, and prose is not.
  - b. Given "Georgia" written for Code, then it is refused with the reason and nothing is posted.
  - c. Given Tight, then a sidebar row is 28 px high and End still shows the last of 1,000 threads.
  - d. Given Contrast at its softest in light and in dark, then the focus ring reaches 3:1 on canvas, sidebar and card.
  - e. Given a thread read halfway and the width changed from Reading to Full, then the row being read keeps its place within 2 px, and a table that scrolled sideways shows whole if it fits.
  - f. Given fonts, sizes and spacing set, when the page reloads, then its first painted frame has them.
- **Test hooks:** `data-tb="settings.font"` with `data-tb-font="interface|conversation|code|terminal"`; `data-tb="settings.fontSample"`; `data-tb-density` on the root element; `data-tb="layout.lane"` with `data-tb-width`.
- **Sources:** `ui-next/src/theme/tokens.css:9-63`; `ui-next/src/markdown/Markdown.module.css:107`; LAYOUT-LANE-01; CONV-WIDTH-01; PRIN-DENSITY-01.

### SETTINGS-MOTION-01 How long panels take to open

- **Milestone:** M3.
- **What the person sees:** a slider from 0 to 400 ms in steps of 25 beside the time it stands at, "At once" at 0. It moves with the hand and saves once, when it rests or is let go. While the computer asks for less motion, the row says that panels open at once whatever stands here.
- **States:** at once / a time / overruled by the computer's wish for less motion.
- **Data:** `panelAnimationMs` (`src/trebell-state.mjs:41`, kept between 0 and 400, `:412`); the regions that follow it (PRIN-MOTION-01).
- **Rules:**
  - From the keyboard ArrowLeft and ArrowRight step by 25, and Home and End go to 0 and 400; the save goes 300 ms after the last step.
- **Checks:**
  - a. Given the slider dragged from 0 to 200 through 8 steps, then one request goes, with 200, and the right panel opens in 200 ms after it.
  - b. Given Settings closed 100 ms after the drag, then that request still goes.
  - c. Given reduced motion, then the row says so and panels open at once.
- **Test hooks:** `data-tb="settings.row"` with `data-tb-setting="look.panels"`; `data-tb="settings.sliderValue"`.
- **Sources:** `ui/src/components/SettingsPage.jsx:796-802`; PRIN-MOTION-01; LEDGER-SET-18.

## Notifications

### SETTINGS-ALERTS-01 Alerts and sounds

- **Milestone:** M3 (the desktop app), M4 (`alerts.inside`, `alerts.stay`, `alerts.badge`, `alerts.room`, and a browser tab).
- **What the person sees:**

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `alerts.show` | Alerts | switch | On | `notifications` | First | notification, message, pop up |
  | `alerts.finished` | Also when a turn finishes well | switch | On | `nextUi.alertFinished` | First | done, finished, quiet |
  | `alerts.sounds` | Sounds | switch | Off | `notificationSound` | First | sound, noise, mute, silent |
  | `alerts.soundDone` | When a turn is done | choice, with Play | Chime | `nextUi.sounds.done` | More | sound, finished |
  | `alerts.soundWaits` | When a thread waits for you | choice, with Play | Two notes | `nextUi.sounds.waits` | More | sound, approval, question |
  | `alerts.inside` | Tell me inside the window too (M4) | switch | On | `nextUi.alertInside` | First | notice, banner, another thread, pop up |
  | `alerts.stay` | An alert stays until I have seen it (M4) | switch | On | `nextUi.alertStays` | First | stay, timeout, disappear, close |
  | `alerts.badge` | Count on the taskbar icon; on macOS "Count on the Dock icon" (M4) | switch | On | `nextUi.alertBadge` | First | number, count, taskbar, Dock, icon |
  | `alerts.room` | Say when this computer runs low (M4) | switch | On | `lowRoom` | First | memory, disk, space, processor, slow, full |
  | `alerts.tab` | Alerts from this tab (M4, in a browser tab alone, on top) | action: Allow | not asked | `trebell-next:alerts` of that browser | First | browser, permission, allow, tab |

  With Alerts on, the desktop shows one for each event that calls the person while the window is not in front (DESKTOP-NOTIFY-01). With "Also when a turn finishes well" off, a turn that ended well calls nobody; a failure, an approval, a question and a form still do. Sounds work with alerts or without them, for the same events. Each of the two is one of Trebell Code's own, Chime, Two notes, Knock, Bell and Pop, or None, and Play beside the picker plays it.

  From M4 what the five new ones do, and when an alert, a notice inside or neither comes, is DESKTOP-NOTIFY-01's and RECOVERY-ROOM-01's. "Tell me inside the window too" and "An alert stays until I have seen it" are off while Alerts is, with "Switch on Alerts first."
- **States:** alerts on or off; sounds on or off; the two pickers off while Sounds is off ("Switch on Sounds first."); "Also when a turn finishes well" off while both are ("Switch on Alerts or Sounds first.").
- **Data:** the shared settings (`src/trebell-state.mjs:44-45`), so the classic UI follows the first and the third; `nextUi.sounds` `{"done":"chime","waits":"two-notes"}`, each `chime`, `two-notes`, `knock`, `bell`, `pop` or `none`; the events and their ids (WIRE-FEED-02); the five sounds are files of the new UI, each under a second long and under 30 KB.
- **Rules:**
  - The window plays the sound itself and always asks the desktop for a silent alert (`silent` true), so Windows' own sound never adds to it.
  - The first sound is for a turn that finished or failed, the second for an approval, a question or a form.
  - A sound plays when an alert would show: while the window is not both visible and focused, once for each event's id, never for a snoozed, settled or archived thread. Of several events within one second each of the two plays once at most.
  - Play works with Sounds off too, and takes no second press while it plays.
  - A sound that cannot be played for an event (no device) is passed over without a word. After a press on Play the row says "Could not play this sound.", with the reason.
- **Checks:**
  - a. Given "Also when a turn finishes well" off, when a turn finishes in a hidden window, then no alert is asked for and nothing plays; when the next one fails, then one alert goes out.
  - b. Given Alerts off and Sounds on, when a thread asks for an approval while the window is behind another, then `notify` is not called and the second sound plays once.
  - c. Given both on, then `notify` is called with `silent` true.
  - d. Given the window in front, then nothing plays.
  - e. Given a browser tab, then there is no Notifications section, and nothing plays; from M4 it is there while the server is not the desktop app's own, with "Alerts from this tab" on top and without the row for the icon, and its sounds play as in the desktop app.
- **Test hooks:** `data-tb="settings.play"` with `data-tb-value`; the e2e bridge stub records `notify`, and the tests count each sound file's `play()`.
- **Sources:** `ui/src/components/SettingsPage.jsx:1378`; `desktop/main.mjs:1008-1024`; `ui-next/src/shell/attention.ts:21-49`; PRIN-ATTENTION-01; DESKTOP-NOTIFY-01; LEDGER-SET-47.

## Shortcuts

### SETTINGS-KEYS-01 Every command and its keys

- **Milestone:** M3.
- **What the person sees:** `shortcuts.commands`, one list of every command, in groups: Threads, Messages, Window, Right panel, Terminal, Browser, Look, and then `shortcuts.actions`, a group "Actions of parser" for each project that has actions. The table of commands in `strings.md` gives each command's name and its group. Over the list stands a field that finds a command by its name or its keys, and beside it "Press keys to find", which takes the next keys pressed as what to look for.

  A row has the command's name, each of its keys as a chip ("Ctrl+Shift+S"), or "No key", and "Add a key". A press on a chip records a new key in its place, and "Add a key" one more: the chip reads "Press the keys", shows what is held, and takes the first full shortcut. Escape, or a press elsewhere, leaves it as it was. A chip's cross takes that key away. Put back brings the command's own key and condition back.

  Each row has a fold, "When it works", which holds for every key its condition, and the shortcut written as text for one that cannot be pressed here. The condition's field takes names joined by `&&`, `||`, `!` and brackets, empty meaning everywhere; under it stands what each name means.

  The key of window pictures stands in the list too, marked "In every program", with a way to Desktop (SETTINGS-DESKTOP-01).
- **States:** a command as it came / changed / with no key / with a key that cannot work / with one that another command takes; a key being recorded / refused.
- **Data:** the 61 commands with their keys and conditions (`KEYBINDING_COMMANDS`, `ui/src/keybindings.js:1-47`); the person's own rules, `keybindingRules` `[{command, key, when}]`, and the older `keyboardShortcuts` (`src/trebell-state.mjs:49-50`; how they are read together, `ui/src/keybindings.js:53-73`); project actions, `script.<id>.run` (`ui/src/keybindings.js:67-71`); why a shortcut or a condition cannot be used (`shortcutProblem`, `:216-231`; `whenProblem`, `:144-154`); which command loses its key to which (`shadowedKeybindings`, `:251-270`); the names a condition can use (`KEYBINDING_CONTEXTS`, `:114`); the names of projects and their actions (`scripts` of `GET /api/projects`, `src/gui-server.mjs:2933`).

  S3-14 adds a route that changes one command and nothing else: `POST /api/shortcuts` `{"command":"threadPin","rules":[{"key":"Mod+Alt+P","when":null},{"key":"F9","when":"threadOpen"}]}`. `rules` takes up to 8 entries, `when` null meaning the command's own condition; one entry with the key `""` leaves the command with no key; `null` in place of the list takes away the command's rules and its entry in `keyboardShortcuts` (the palette's is named `search` there, `ui/src/keybindings.js:59`), so it is as it came. Every other rule stays as it is, those of commands this version does not know among them. The answer is `{"keybindingRules":[…]}`. A body of another shape is refused with 400 and `"code":"shortcut-refused"`.
- **Rules:**
  - A command with rules of its own runs on every key they give, all of them at that command's place in the table's order, so which of two commands wins a key is as before (KEYS-MATCH-01). The classic UI reads one rule for each command, the last; its Settings saves through the same route from now on, changing that one, so it drops no other key and no command it does not know (a listed classic fix). Neither UI saves the whole list any more.
  - A recorded shortcut is stored as the page sees it when it is pressed: Ctrl, or Command on macOS, as `Mod`; a letter as itself; on a layout that types no Latin letter there, the letter a US keyboard has in that place (KEYS-MATCH-01).
  - While a key is recorded, and while "Press keys to find" waits for one, no command runs, and the key of window pictures is let go for that time (S3-19).
  - Refused, in the row and with nothing saved: a key typed with AltGr ("This types “@” on your keyboard, so it cannot be a shortcut."); `+` itself; a key the command has already; written as text, a shortcut that ends on a held key, a name no keyboard sends, with the name that works ("There is no key named “Up”. Use ArrowUp."), and a condition that cannot be read or names something that does not exist, with the nearest name. What was saved goes on working (LEDGER-SET-24).
  - A saved shortcut or condition that cannot be used is marked in its row with why, runs nothing, and shows in no tooltip and not in the palette (LEDGER-SET-25).
  - One more key has the command's condition, and each key can then have one of its own.
  - A key that another command takes over is said in both rows: "Command palette has Ctrl+K too and runs in its place.", with "Take Ctrl+K from it", and "Takes Ctrl+K from New thread." there. A project action takes keys in its own project alone.
  - A plain key, with none of Ctrl, Alt or Command, says "Works outside text fields only."
  - A command whose surface the new UI does not have yet says "In the classic UI for now." In a browser tab, a key that the browser keeps for itself (Ctrl+N, T and W, with and without Shift) says "Your browser keeps this key. It works in the desktop app."
  - When rules are saved for commands this version does not know, or for an action that is gone, a line at the end says how many, and that they are kept.
  - A change counts at once in this window, and where a key shows (tooltips, menus, the palette) it is the command's first one that works.
  - From M4 the list has the commands of KEYS-TABLE-02 too, in the same groups. A command that comes with several keys shows each of them that holds on this system, and Put back brings all of them back.
  - From M4 a key shows as this keyboard has it, "Ctrl+Ü" (KEYS-MATCH-01), and the names a condition can use are those of KEYS-MATCH-01, step 4's among them. A rule with one of these says in the classic UI that it does not run there.
  - From M4 a key of the person's own that programs in a terminal use, Ctrl with a letter for one, says "In a terminal this key no longer reaches the program." (TERMINAL-KEYS-01).
- **Checks:**
  - a. Given `keybindingRules` holding `{"command":"fromLater","key":"F7","when":""}`, when the person gives Pin or unpin the thread the keys Ctrl+Alt+P, then that rule is still there byte for byte, and so is every other.
  - b. Given "Add a key" on New thread and F2 pressed, then Ctrl+N and F2 both open a new draft, and Put back leaves Ctrl+N alone.
  - c. Given a German keyboard and AltGr+Q pressed while a key is recorded, then the row refuses it, naming "@".
  - d. Given Ctrl+K recorded for New thread, then both rows say what runs; "Take Ctrl+K from it" leaves the palette with no key and New thread with Ctrl+K.
  - e. Given "Ctrl+Up" written as text for Hide or show the sidebar, then it is refused with ArrowUp named, nothing is posted, and Ctrl+B still hides the sidebar.
  - f. Given a condition `threadOpn` written, then it is refused with threadOpen named.
  - g. Given a saved rule `{"command":"commandPalette","key":"Ctrl+Up","when":"Always"}`, then its row names both faults, the sidebar's button shows no key, and Ctrl+ArrowUp opens nothing.
  - h. Given "Press keys to find" and Ctrl+Shift+S, then the list shows Settle or un-settle the thread and, in the desktop app with window pictures on, Window pictures.
  - i. Given a recording under way, when the person presses Escape, then nothing changed and Settings is still open.
- **Test hooks:** `data-tb="shortcuts.find"`, `data-tb="shortcuts.findByKeys"`, `data-tb="shortcuts.none"`, `data-tb="shortcuts.kept"` with `data-tb-count`; `data-tb="shortcuts.row"` with `data-tb-command` and `data-tb-state="as-came|changed|none|broken|taken"`; `data-tb="shortcuts.key"` with `data-tb-key`; `data-tb="shortcuts.recording"`; `data-tb="shortcuts.add"`, `data-tb="shortcuts.remove"`, `data-tb="shortcuts.take"`; `data-tb="shortcuts.fold"`, `data-tb="shortcuts.when"`, `data-tb="shortcuts.asText"`; `data-tb="shortcuts.problem"`; the lines under a row, `data-tb="shortcuts.taken"`, `data-tb="shortcuts.takes"`, `data-tb="shortcuts.plain"`, `data-tb="shortcuts.classicOnly"` and `data-tb="shortcuts.browserKeeps"`; schema `shortcutPatch`.
- **Sources:** `ui/src/keybindings.js:1-291`; `ui/src/components/SettingsPage.jsx:79-138`, `:438-458`, `:1384`; `ui-next/src/keys/commands.ts:1-140`; KEYS-TABLE-01; KEYS-MATCH-01; LEDGER-SET-24, LEDGER-SET-25, LEDGER-KEY-1, LEDGER-KEY-6, LEDGER-KEY-7, LEDGER-KEY-8, LEDGER-KEY-9.

## Desktop

### SETTINGS-DESKTOP-01 The closed window, and pictures of other windows

- **Milestone:** M3 (the desktop app), M4 (a picture that goes into the draft, `desktop.awake`, `desktop.command`).
- **What the person sees:**

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `desktop.keep` | Keep Trebell Code running when its window is closed | switch | Off | `backgroundEnabled` of the desktop's file, and `backgroundMode` | First | tray, background, start up, close, quit, sign in to Windows |
  | `desktop.pictures` | Window pictures | switch, with Take one now | Off | `snapshotConfig.enabled` of the desktop's file | First; Windows | screenshot, capture, snapshot, picture |
  | `desktop.pictureKey` | Shortcut | one shortcut, recorded | Ctrl+Shift+S | `snapshotConfig.shortcut` | With Window pictures | key, hotkey, screenshot |
  | `desktop.pictureText` | Also take the window's text | switch | Off | `snapshotConfig.includeText` | More, with Window pictures | text, accessibility |
  | `desktop.pictureSound` | Sound | choice: None, Soft pop, Camera shutter | Soft pop | `snapshotConfig.playSound` with `sound` | More, with Window pictures | sound, shutter, click |
  | `desktop.pictureFlash` | Flash the window | switch | On | `snapshotConfig.flash` with `animations` | More, with Window pictures | flash, animation |
  | `desktop.awake` | Keep this computer awake while agents work (M4) | switch | On | `keepAwake` | First | sleep, awake, standby, power, laptop, lid |
  | `desktop.command` | The trebell command in every terminal (M4) | switch, with where it stands | Off | the person's `PATH` | More | command line, terminal, path, cli, script, trebell |

  - **Keep Trebell Code running:** closing the window leaves it working behind a small icon beside the clock, and it starts by itself, without a window, when the person signs in to the computer. While it is off, the row says that closing the window ends what runs.
  - **Window pictures:** in any program, the shortcut takes a picture of the window in front and brings Trebell Code up with it. The row says how many pictures wait on this computer to go into a draft. Take one now takes one of this window, to try the sound and the flash.
  - **Shortcut:** recorded as SETTINGS-KEYS-01 records one. When a command of Trebell Code has the same key the row says so: "Settle or un-settle the thread has this key too. While window pictures are on, the picture takes it.", with a way to that command.
- **States:** per setting, SETTINGS-ROW-01's; the desktop's settings being read / read / not readable, with the reason and Retry.
- **Data:** the bridge's `background.get()` and `set()` (`desktop/preload.cjs:49-52`, `desktop/main.mjs:195-209`, `:996-997`); `snapshots.get()`, `configure()` and `capture()` (`desktop/preload.cjs:64-76`); the stored settings (`desktop/snapshot-config.mjs:2-24`); taking a picture, which exists on Windows alone (`desktop/main.mjs:556-557`, `:673-698`); the shortcut's registration (`:710-733`); pictures that wait, the newest 20 (`:145-151`, `:624-627`).

  S3-19 is the desktop's own part of this chapter:
  - `region.get()` and `region.onChanged()` (SETTINGS-TIME-01): the system's locale (`app.getSystemLocale()`), and whether its short time has 12 hours; on Windows from the region's own settings (`LocaleName` and `sShortTime`), also when the person changed only the clock.
  - The main process tells the server it runs when the computer goes on or off battery, locks, unlocks and wakes (`powerMonitor`), through a new `power({"battery":true,"locked":false,"woke":false})` on what `createGuiServer` gives back (SETTINGS-BACKGROUND-01). Where the system tells of none of this by itself (Linux) it is asked once a minute.
  - Updates are looked for by themselves, at the pace the server's settings name (a new `backgroundPace()` on what `createGuiServer` gives back), and one whose loading failed can be loaded again (SETTINGS-ABOUT-01).
  - `snapshots.change()` takes the fields that change and answers `{…, "refused":null}`, or the settings as they stay with `"refused":{"code":"taken","reason":"…"}`: `taken` when another program holds the key, `unreadable` when it is no shortcut, `not-saved` when the desktop's file cannot be written. The classic UI goes on with `snapshots.configure()`, which fails with the reason, as every answer of it reads there as saved (`ui/src/components/SettingsPage.jsx:1028-1031`). `background.set()` fails with the reason too when the file cannot be written, and changes nothing. Today both pass that over in silence (`saveDesktopPrefs`, `desktop/main.mjs:144`).
  - `snapshots.hold(true)` lets the key go for 30 s at most while a shortcut is recorded; `hold(false)` takes it again.
- **Rules:**
  - The switch of `desktop.keep` changes the desktop first and then `backgroundMode`, so the classic UI shows the same; when either fails both go back, with the reason in the row (LEDGER-DESK-7).
  - When Windows has the start entry switched off, the row says "Windows does not start it: its entry is off in Task Manager." (`executableWillLaunchAtLogin` false while `openAtLogin` is true).
  - What the desktop could not read never shows as how it came: the section says so in the place of its rows, with Retry (LEDGER-DESK-7).
  - Each change sends only its own part, one after the other, so switches pressed quickly all count (LEDGER-DESK-5). `playSound` and `sound` go in one change, and so do `flash` and `animations`.
  - A picture's shortcut is taken in every program, so it needs Ctrl, Alt or the Windows key, or is one of F1 to F24 or Print Screen; anything else is refused with that reason. It is stored in the desktop's form (`CommandOrControl+Shift+S`) and shows as every other key does.
  - A shortcut that is refused leaves the one before in use, and the row says "Another program has this key."
  - Until the composer takes pictures in (M4), the row says that the classic UI puts a waiting picture into the draft.
  - Take one now takes one picture for a press, however it is pressed, and none while one is being taken.
- **Checks:**
  - a. Given the switch of `desktop.keep` turned on and `POST /api/settings` scripted to fail, then `background.set(false)` follows, the switch is off and the row says why.
  - b. Given window pictures turned on with no change of keys, then the row names Settle or un-settle the thread as having the same key; given the picture's shortcut recorded as Ctrl+Alt+S, the line goes and both work.
  - c. Given a shortcut another program holds, then the row says so and shows the earlier one, which still takes pictures.
  - d. Given Sound and Flash the window changed within 100 ms of each other, then both are as picked in `snapshots.get()`.
  - e. Given Linux, then Desktop holds no window pictures; given a browser tab, there is no Desktop.
  - f. Given a double click on Take one now, then one picture is taken.
- **Test hooks:** `data-tb="settings.row"` with the ids above; `data-tb="desktop.takeOne"` with `data-tb-state="idle|taking"`; `data-tb="desktop.pending"` with `data-tb-count`; `data-tb="desktop.sameKey"` with `data-tb-command`; the desktop tests drive the bridge in a hidden window.
- **Sources:** `desktop/main.mjs:145-209`, `:556-733`, `:996-1007`, `:1078-1087`; `desktop/snapshot-config.mjs:1-24`; `ui/src/components/SettingsPage.jsx:757-768`, `:1021-1040`, `:1381-1383`; LEDGER-DESK-5, LEDGER-DESK-7.

## Projects

### SETTINGS-PROJECTS-01 What one project does its own way

- **Milestone:** M3.
- **What the person sees:** the section starts with `projects.pick`, "Project": every project, the one opened last first, each with its folder, then "All projects on Ubuntu" for each WSL system or linked computer. It opens on the project of the shown thread, else on the one opened last.

  Under it stands `projects.own`, every setting a project can have for itself, each as the row it has in its own section, with the value that counts for this project and where that comes from (SETTINGS-SOURCE-01). The ones that are the project's own stand first, under "Its own way", the rest under "As for all projects". A change made here is the project's own; "As for all projects" takes it away. For a system the same settings are the defaults of all its projects.

  | Setting | Key | Its item |
  |---|---|---|
  | `access.level` | `defaultPermissionMode` | SETTINGS-ACCESS-01 |
  | `access.browser`, `access.computer` | `agentBrowser`, `agentComputer` | SETTINGS-ACCESS-01 |
  | `access.helpers`, `general.checks` (M4) | `agentHelpers`, `turnChecks` | AGENTS-TOOLS-01, GOAL-CHECKS-01 |
  | `browser.profiles` (M4), as "Pages of this project use" | `browserProfiles`, of which a project holds `use` alone | BROWSER-SIGNINS-01 |
  | `models.start`, `models.shortTexts` | `newThread`, `shortTexts` | PROVIDER-START-01, PROVIDER-TEXTS-01 |
  | `general.names` (M4) | `threadNames` | SIDEBAR-NAME-01 |
  | `harness.use` | `harnessesOff` | HARNESS-USE-01 |
  | `connections.servers`, `connections.harnessServers`, `connections.skills` | `connectionSwitches`, one map for the three | CONNECT-SCOPE-01 |
  | `git.accounts` | `githubAccount` | CONNECT-GITHUB-01 |
  | `git.style` | `sourceControlTextStyle`, `sourceControlCustomInstructions` | CONNECT-GIT-01 |
  | `git.templates`, `git.merge`, `git.pull` | `sourceControlFollowTemplates`, `sourceControlMergeMethod`, `autoPull` | CONNECT-GIT-01 |
  | `git.news`, `git.afterMerge`, `git.credits` (M4) | `autoFetch`, `branchAfterMerge`, `mergeWithoutCredits` | GIT-SYNC-01, GIT-MERGE-01 |
  | `git.worktree` (M4), `git.submodules`, `git.clear` | `defaultWorkspaceMode`, `worktreeSubmodules`, `worktreeCleanup` | CONNECT-WORKTREE-01 |
  | `git.worktreeFolder`, `git.worktreeParts`, `git.branchNames` (M4) | `worktreeFolder`, `worktreeParts`, `branchNames` | WORKTREE-MAKE-01 |
  | `dictation.words` (M4), the project's own beside the common ones | `dictation`, of which a project holds `words` alone | COMPOSER-DICTATE-01 |

  Below it stand `projects.find` (SETTINGS-CHATS-01) and `projects.mayRead` (WELCOME-ASK-01). Found by: project, folder, repository, per project, override, defaults, workspace.
- **States:** projects loading / not loaded, with the reason and Retry / none yet / one picked / a system picked; per setting, its own or the general value.
- **Data:** the projects (`GET /api/projects`, `src/gui-server.mjs:2933`; ordered by `lastOpenedAt`, `src/trebell-state.mjs:440`); the systems and what each place has for itself (`GET /api/settings/sources`, S3-11); a change, `POST` with `projectId` or `environmentId`, `patch` and `resetKeys` (`:3033-3045`); how a project's older fields count (`src/trebell-state.mjs:302-312`).
- **Rules:**
  - A change reaches what follows it at once: a draft of that project that has not picked otherwise, the next message's tools, the next pull (LEDGER-SET-6).
  - "As for all projects" sends the setting's keys as `resetKeys`; for the three of Connections it sends `null` for their own entries of the map they share (CONNECT-SCOPE-01).
  - A second change to the same project goes after the answer to the first, and an answer for a project no longer shown changes nothing on screen.
  - The classic UI's `defaultModel` and `sourceControlTextModel` of a project stay as they are and count in the classic UI alone.
  - A worktree Trebell Code made follows its project: a value that is changed here for the project changes in its worktrees too, for each setting that was the same there (S3-53, CONNECT-WORKTREE-01).
  - With no projects the section says so and offers "Open a folder", as the start screen does, and Find projects and chats.
  - A project's name, icon, note, actions and hooks, and which of its repositories count, are the Projects page's (M4, PROJECT-PAGE-01), which leads here with "Settings of this project".
  - From M4 the favourites stand first in `projects.pick`, and an archived project is there only when its page led here (PROJECT-PAGE-01).
  - From M4 a project's own recipes are reached from here too, by the list of COMPOSER-RECIPE-01, as from its page (PROJECT-PAGE-01).
- **Checks:**
  - a. Given two projects, parser opened last, then parser is picked; given a thread of docs shown, docs is.
  - b. Given parser with its own access level, then that row stands first with "Set for parser", and "As for all projects" moves it under the rest with the general value.
  - c. Given Ubuntu picked and Pull projects by themselves turned on, then the request names `environmentId` and `{"autoPull":true}`, and a project on Ubuntu with nothing of its own reads "Set for Ubuntu".
  - d. Given the start screen on parser, when parser's access level changes in a second window, then the composer reads the new one once this window reads the settings again.
  - e. Given the projects' read scripted to fail, then the section says so with Retry and not that there are none.
- **Test hooks:** `data-tb="projects.pick"` with `data-tb-project` or `data-tb-environment`; `data-tb="projects.group"` with `data-tb-group="own|general"`; `data-tb="settings.row"`.
- **Sources:** `ui/src/components/ScopedSettingsCard.jsx:23-158`; `ui/src/components/ProjectsPage.jsx:641-647`; `src/trebell-state.mjs:138-169`, `:285-338`; LEDGER-SET-6, LEDGER-SET-50.

### SETTINGS-CHATS-01 Chats brought in from other harnesses

- **Milestone:** M3.
- **What the person sees:** "Find projects and chats" looks through the chats other harnesses keep on this computer, after the person has said yes for each harness (WELCOME-ASK-01), and lists the folders worked in, as Welcome does (WELCOME-PROJECTS-01). In Settings a folder opens to its chats, newest first: each with its name, its harness, the day it was last used, "Archived" where it is, and "Here already" for one that is a thread. The person ticks some or all, and "Bring in 3 chats" makes each a thread, in its harness and profile, at its own place by its last use. The search finds `projects.find` also by import, history, conversations, sessions, earlier chats and each harness's name. The line under the button says how far it is, and then what came in and what did not, by name and reason.

  A chat that is brought in looks as it was left: it keeps its name, or is named by what was first asked; its messages hold what the person wrote, without the marks a harness adds around it; and when only its newest part was taken, a line over its first message says so: "The 214 earlier messages of this chat are with Claude Code." A message too long to be taken whole ends with "The rest of this message is with Claude Code." What happens to it from there depends on its harness:

  | Harness | Its chats, archived ones too, are read from | It comes in with | And goes on |
  |---|---|---|---|
  | Codex | Codex itself, for the folder of each profile; the files of `~/.codex` when no profile runs on it | everything | as the same chat; one from a folder of no profile, as a copy that Codex makes |
  | Claude Code | its own SDK, for the folder of each profile | messages and answers, at most the newest 120 turns | as the same chat |
  | OpenCode | its own server | messages, answers and steps | as the same chat |
  | Cursor, Grok Build, Antigravity, an added harness | the harness itself, where it can list and open its chats | what it plays back when it opens one | as the same chat |
  | Muse Code, Trebell Native | nothing: the first cannot list them, the second's are threads already | | |

- **States:** not asked yet / looking, saying where / listed / nothing found / a harness that could not be asked, with why / bringing in, with how many are done / done, with what came in, what was here already and what failed.
- **Data:** today's reading of Codex's files, compressed ones too, without the sessions Codex ran for itself (`src/agent-history-import.mjs:41-120`, `:231-250`), and of Claude Code's sessions through its SDK (`:256-273`, `:299-340`); what makes one "here already": it was brought in before (`importedHistorySourceIds`, `src/gui-server.mjs:2225-2235`), or a thread has that chat's own id; the record that alone makes a chat of a Codex profile's folder a thread (`src/codex-threads.mjs:507-511`); Codex's copy of a chat from its file (`src/codex-app-server-client.mjs:40-51`); the call that lists an ACP harness's chats, which nothing uses yet (`listSessions`, `src/acp-client.mjs:156`), and the one that opens one (`:154`); the harnesses that say they can (`agentCapabilities.sessionCapabilities.list` and `loadSession` in their `initialize` answer).

  S3-16 gives `/api/history-import` a second form, beside the one the classic UI calls:
  - `POST {"job":true,"scan":{"harnesses":["codex","claude"]}}` starts the job `chats.scan`, which asks each named harness that `chatAccess` allows, one after the other, and keeps what it found until the server stops. Its `result` is `{"projects":14,"chats":212,"harnesses":[{"harness":"codex","chats":120,"error":null},{"harness":"cursor","chats":0,"error":{"code":"cannot-list","message":"…"}}]}`.
  - `GET ?view=projects` answers what the last scan found, the folder used last first: `{"readAtMs":…,"projects":[{"path":"H:/work/parser","name":"parser","known":true,"lastAtMs":…,"chats":14,"here":3,"harnesses":["codex","claude"]}]}`; before any scan, `readAtMs` is null. A folder also has `recent` and `busy` (S3-81, WELCOME-PROJECTS-01).
  - `GET ?view=chats&path=…&from=0` answers 100 chats of one folder, newest first, each `{"id","harness","profile","title","atMs","archived","here","threadId"}`, with `next`.
  - `POST {"job":true,"chats":["codex-1f…"]}`, or `{"job":true,"projects":[{"path":"…"}],"days":30}` for the chats of whole folders used in that time, at most 50 of each, starts the job `chats.bringIn`. A folder named in `projects` becomes a project also when none of its chats came in (S3-81). What is asked for while one runs joins it, so a second window's press is not lost. Its `percent` follows the chats done, and its `result` is `{"projects":2,"in":31,"here":4,"failed":[{"id":"…","harness":"claude","title":"Release notes","why":"empty","message":null}]}`.
  - A `scan` that names a harness without a yes, and `chats` with one of its chats, are refused with 403 and `"code":"chats-not-allowed"`; `projects` leaves its chats out (WELCOME-ASK-01).
  - A thread that was brought in carries `broughtIn` in the answer that opens it, `{"harness":"claude","atMs":…,"earlier":214}`, `earlier` being how many messages stayed behind, or null. The item of a message that was cut has `cut` true: 32,000 characters of one are kept, and 8 MB of a chat, as today (`src/agent-history-import.mjs:25-28`).
- **Rules:**
  - The names of what failed: `gone` (it is not there any more), `empty` (it holds no message), `unreadable`, `folder-gone`, `not-ready` (its harness cannot run now, in HARNESS-STATE-01's words), `cannot-list` (this version of the harness cannot list its chats). Each is said in the UI's words, with the harness's own beside `unreadable`.
  - Left out of the list: a session a harness ran for itself (a subagent, a review, a compaction), one Trebell Code started, and one whose folder is gone; how many of the last is said in one line.
  - The marks taken out of messages and titles are the ones a harness writes itself: Codex's context and instruction parts (`src/agent-history-import.mjs:136-191`), and in Claude Code's messages its reminders, its record of a command, a command's own output and what an editor had open. A command the person gave reads as they gave it ("/review the parser"). A message that holds nothing else is left out. Text that only looks like a mark in the middle of a message stays.
  - The name is, in this order: the one the person or the harness gave the chat, else what was first asked, on one line of at most 80 characters.
  - Bringing in starts no turn and sends nothing to a model. A chat brought in carries no unseen mark, calls nobody, and does not count as opening its project. Its folder becomes a project when it is not one.
  - An archived chat comes out of the archive when it is brought in.
  - Codex lists its chats by itself too, those of a terminal among them. Which of them join the sidebar without being brought in is WELCOME-ASK-01's.
  - One chat that fails stops no other. Bringing in goes on when Settings is closed, and its end is said when the person comes back, once, or in a notice when it failed (LEDGER-HARN-51).
  - The threads show through the feed (WIRE-FEED-02). While the connection to Trebell's server is down at the end, the line says that they show once it is back (LEDGER-HARN-55).
  - At most the newest 1,000 chats of each harness are listed, and the list says when there are more.
- **Checks:**
  - a. Given Codex sessions of the person's behind 300 newer ones of subagents, two of them compressed and one archived, then the list holds the person's own, named by what was asked, the last marked Archived, and none of a subagent.
  - b. Given a Claude Code session whose first message holds a reminder and then "Fix the offsets", then its name and its first message read "Fix the offsets".
  - c. Given a Claude Code session of 334 messages in 180 turns, then its thread opens with the line that names how many earlier messages stayed with Claude Code, and the next message goes on in the same session.
  - d. Given two Claude Code profiles with folders of their own, then chats of both are listed, and each comes in under its profile.
  - e. Given three chats picked, one of them empty and one here already, then the line says that 1 came in, 1 was here already and 1 could not be brought in, with its name and "It holds no message."
  - f. Given Settings closed while chats come in, when it opens again after the end, then the line says what came in, and it is gone the next time.
  - g. Given a harness the person said no to, then no request reads its folder or starts its program, and a scan that names it is refused with `chats-not-allowed`.
  - h. Given a scripted ACP harness that lists two sessions and plays one back with a command step, then both are listed, and the one brought in shows its message, the step and the answer in their order.
  - i. Given a Claude Code message of 40,000 characters, then the thread has its first 32,000 with the line that the rest is with Claude Code; given two windows that each press "Bring in" for other chats within a second, then all of them come in, in one job.
- **Test hooks:** `data-tb="chats.look"`; `data-tb="chats.folder"` with `data-tb-path`, `data-tb-ticked="true|false|none"`, `data-tb-state="new|here"` and `aria-expanded`; `data-tb="chats.chat"` with `data-tb-chat`, `data-tb-harness` and `data-tb-state="new|here|coming|failed"`; `data-tb="chats.bringIn"` with `data-tb-count`; `data-tb="chats.result"`; `data-tb="chats.failed"` with `data-tb-why`; `data-tb="conv.broughtIn"`, `data-tb="message.cut"`.
- **Sources:** `src/agent-history-import.mjs:1-344`; `src/gui-server.mjs:2225-2286`, `:2999-3018`; `ui/src/components/HarnessToolsPage.jsx:569-595`, `:834-844`; `src/acp-client.mjs:143-156`; WELCOME-ASK-01; WELCOME-PROJECTS-01; LEDGER-HARN-3, LEDGER-HARN-51, LEDGER-HARN-55, LEDGER-THREAD-38, LEDGER-THREAD-122.

## Storage

### SETTINGS-STORAGE-01 What is kept, and what may go

- **Milestone:** M3.
- **What the person sees:** first what Trebell Code holds on this computer, one line each: the thread database with its size, its number of threads and how much of it is empty; attached files, from M4 with the pictures and recordings of pages, their number and size; from M4 the copies of the thread database that were kept before an update, and damaged ones that were kept, each with their number, their size, Open the folder and a way to delete them; the text of closed terminals, how many; worktrees, how many, with a way to Git; usage records, how many and since when, with a way to Usage. "Reading what is kept" stands there until the answer comes. Then:

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `storage.shrink` | Give back empty space | action, a job | | none | First | database, disk, size, vacuum, compact |
  | `storage.now` | Clean up now | action, a job | | none | First | delete, free space, tidy |
  | `storage.files` | Delete attached files after | number of days, 1 to 3650, or empty | Never | `storageCleanup.attachmentsAfterDays` | First | attachments, uploads, pictures, retention |
  | `storage.terminals` | Delete the text of closed terminals after | the same | Never | `storageCleanup.terminalHistoryAfterDays` | First | terminal, history, output, retention |
  | `storage.steps` | Delete old steps | choice: Never, After 4 weeks, After 8 weeks, After half a year | Never | `storageCleanup.stepsAfterDays`: null, 28, 56, 182 | First | tool output, commands, history, retention |
  | `storage.usage` | Keep usage records | choice (USAGE-HISTORY-01) | Always | `usageKeepDays` | More | usage, statistics, retention |

  - **Clean up now** works by the rules set here and by those for worktrees (CONNECT-WORKTREE-01), and says what went, a line for each kind that had something: "Deleted 12 attached files (48.2 MB).", "Deleted the text of 3 terminals.", "Removed 1 worktree.", "Deleted 3,120 usage records." With no rule set, here or in a project, it is off: "Set a rule first."
  - **Delete old steps** takes away what agents read, ran and changed in threads that nobody used in that time, and only once the database is over 1 GB. Messages, answers, plans and file checkpoints stay. The row says how big the database is while it is under that size, and that the rule waits. Where a time that is picked would take steps at once, it asks first: "Delete the old steps of 31 threads?", "They cannot be brought back. From then on others go once nobody used them for that long.", with Delete and Cancel, where the keyboard starts. Delete saves the rule and starts a cleaning at once, whose line says what went. The number of threads is counted before the question; when it cannot be, the rule is not set, and the row says why with Retry.
  - The section's line at the end: project files and Git branches are never touched.
- **States:** reading / read / could not be read, with or without earlier figures; a job running, waiting for the other one, done, cancelled or failed; per setting, SETTINGS-ROW-01's.
- **Data:** today's figures and cleaning (`GET` and `POST /api/storage-cleanup`, `src/gui-server.mjs:3051-3060`; `src/storage-cleanup-service.mjs:58-105`), which also runs by itself every hour (`src/gui-server.mjs:4408-4409`); the days as the server takes them (`normalizeRetentionDays`, `src/trebell-state.mjs:98-109`); the thread database, `trebell.sqlite`, made to give back space in parts (`src/sqlite-agent-thread-store.mjs:60`), and its steps, kept in each turn's record (`src/agent-thread-store.mjs:140-157`).

  S3-17:
  - `GET /api/storage-cleanup` answers these parts more: `database` `{"bytes":2469606195,"emptyBytes":712376320,"threads":1840}` (its file and what waits beside it to be written in; its free pages), `usage` `{"records":4211,"firstAtMs":1751328000000}`, `ruled`, whether any rule is set that a cleaning goes by, here, in Git or in a project, and `stepsWait`, whether the rule for old steps waits because the database is still small. `GET /api/storage-cleanup?stepsAfterDays=28` answers `steps` alone, how many threads that rule would take steps from now, for the question: `{"steps":{"threads":31}}`, 0 while the database is under 1 GB.
  - `POST /api/storage-cleanup {"job":true,"do":"clean"}` starts `storage.clean`, whose `result` is `{"files":12,"bytes":50541363,"terminals":3,"worktrees":1,"steps":0,"usage":0,"failed":[{"what":"worktrees","reason":"…"}]}`. `{"job":true,"do":"shrink"}` starts `storage.shrink`, whose `result` is `{"bytes":712376320}`, what was given back.
  - Shrinking gives the free pages back in lots of about 20 ms each, in a thread of its own, and rests as long after each, so that turns go on writing in between; `percent` follows it. Cancel stops it after the lot it is at, and what it gave back stays given back. A file that was not made to give back space, which no version of Trebell Code made, says so.
  - Both jobs write the database, so one waits for the other ("Waiting until the cleaning is done").
  - `storageCleanup.stepsAfterDays` is a day count like the other two. Without one there is none. The server notes when a thread was opened, once a day at most (`src/thread-database.mjs`). The hourly run then takes, thread by thread, every step and reasoning item out of the turns of threads with no turn and no opening in that time, and leaves on each turn `stepsRemoved` `{"count":9,"atMs":…}`, which a timeline read gives.
- **Rules:**
  - A number of days under 1 and an empty field mean never; one over 3650 is 3650; the field shows what was saved (LEDGER-SET-12). One field's save never carries the other's value.
  - Files a saved draft or a queued message still needs stay, however old. A running terminal is never touched.
  - From M4 the text of terminals is one file for each (TERMINAL-KEEP-01). The days of `storage.terminals` count from the day one was closed or its shell ended, and one that is at rest goes by the day its shell ended.
  - Old steps are never taken from a pinned thread, from one whose turn runs, or from Codex's threads, which Codex keeps itself. From a Trebell Native thread go only the steps up to its last compaction (`providerMeta.nativeCompaction`, `src/agent-relay.mjs:1733-1751`): its model reads the later ones when the thread goes on, so what a message sends stays the same.
  - Where a thread later starts again from its stored record (going back to a message from before that compaction, M4; a harness that lost its conversation), it starts from the messages and answers that are left.
  - A turn whose steps are gone keeps its fold line with its count, and opened it reads "Its 9 steps were deleted on 24 Dec to save space." (CONV-FOLD-01).
  - A read or a job that failed says what failed, and the figures from before stay (LEDGER-SET-28).
  - From M4 the rule `storage.files` counts and takes the folder `captures` as it does the attached files, but for what went with a message of a thread that is still there (BROWSER-PICTURES-01).
  - From M4 Trebell Code keeps the newest three copies of the thread database by itself, and "Delete all but the newest" takes the others at once. Damaged ones go with "Delete", which asks: "Delete the damaged files?", "What could not be brought over from them is lost with them." Neither is part of Clean up now (RECOVERY-START-01, S4-141). A line with nothing to count is not there.
  - From M4 "Delete attached files after" spares the files of a draft that is put aside, as it spares those of a draft (COMPOSER-ASIDE-01).
  - From M4 old steps that are deleted take their kept outputs with them (CONV-OUTPUT-01), and the space of these is in the number for steps. A thread that is deleted takes its kept outputs, its pages (CONV-EMBED-01) and its keys (COMPOSER-SECRET-01) too.
  - From M4 the model of dictation stands among what takes room, with Remove (COMPOSER-DICTATE-01).
  - The figures keep the room of their five lines from the start, so the settings under them do not move as they come.
- **Checks:**
  - a. Given the read held for 2 s, then no figure reads 0 and nothing says that nothing is kept.
  - b. Given a database of 2.3 GB with 679 MB of it empty, when Give back empty space is pressed, then the line shows its share, a turn that writes meanwhile goes on, and at the end the size reads 1.6 GB and the empty part 0 KB.
  - c. Given 0, -5, 2.7 and 99999 typed for the attached files, then what is saved and shown is empty, empty, 2 and 3650.
  - d. Given a rule of 4 weeks, a database of 1.2 GB, a Claude Code thread last used 40 days ago, one pinned as old, and a Native thread as old that was compacted after its third of five turns, then the first keeps its messages and answers and loses its steps, the second keeps all, and the third loses the steps of its first three turns; the next message of the third sends what it would have sent before.
  - e. Given the same with a database of 400 MB, then nothing goes and the row says that the rule waits, with the size.
  - f. Given a second read that fails, then the figures stay and the line says that it still could not be read.
  - g. Given a database of 1.2 GB with 31 threads that old, when After 4 weeks is picked, then the question names 31; Cancel leaves Never, and nothing was saved or deleted; given one of 400 MB, then it is saved with no question.
- **Test hooks:** `data-tb="storage.held"` with `data-tb-what="database|files|terminals|worktrees|usage"`, from M4 also `copies|damaged`, and `data-tb-state="reading|read|failed"`; from M4 `data-tb="storage.deleteHeld"`; `data-tb="job"` with `data-tb-job="storage.shrink|storage.clean"`; `data-tb="storage.stepsWait"`; `data-tb="dialog.deleteSteps"` with `data-tb="dialog.confirm"` and `data-tb="dialog.cancel"`; `data-tb="turn.stepsRemoved"`.
- **Sources:** `src/storage-cleanup-service.mjs:28-105`; `src/sqlite-event-store.mjs:98-116`; `src/native-agent-session.mjs:136-159`; `ui/src/components/SettingsPage.jsx:955-993`, `:1345-1362`; LEDGER-SET-12, LEDGER-SET-28.

## Labs

### SETTINGS-LABS-01 Things that are still being tested

- **Milestone:** M3.
- **What the person sees:** one switch for each thing that is not finished, off as it comes, with what it does and a line on what may still go wrong. The section says at its top that what stands here can change or go. While nothing is being tested, Labs is not in the rail.
- **States:** nothing to test (no section) / listed; per entry, on or off.
- **Data:** `nextUi.labs`, for example `{"exampleThing":true}`, for a thing the new UI alone acts on; a key of its own at the settings' top level for one the server acts on (SETTINGS-SAVE-01). The switch that brings the desktop app to the new UI stands in the classic UI's Settings (DESKTOP-CHOICE-01), and the way back in About.
- **Rules:**
  - The item that adds a thing to test gives its name, its two sentences and its key, and says when it leaves Labs. Leaving, it moves to its section, and a person who had it on keeps it on.
  - A key of a thing that is gone does nothing and is not counted among the changes.
  - A thing in Labs is found by the search like any setting.
- **Checks:**
  - a. Given a table of settings with no entry for Labs, then the rail has no Labs; given one, the section shows it, off.
  - b. Given an entry on, then "What you changed" counts it, and Put back turns it off.
- **Test hooks:** `data-tb="settings.row"` with `data-tb-setting="labs.<name>"`.
- **Sources:** DESKTOP-CHOICE-01; DESKTOP-BACK-01.

## About

The section's order: `about.version`, `about.update`, what leaves this computer, `about.report`, `about.classic`; under More `about.health` and `about.licences`.

| Setting | Name | Control | Place | Found by |
|---|---|---|---|---|
| `about.version` | Version | action: Copy, with what is new in it | First | version, build, number, changes |
| `about.update` | Updates | action | First | update, upgrade, download, install, new version, release |
| `about.report` | Copy the facts for a report | action | First | bug, support, help, error, problem |
| `about.classic` | Use the classic UI | action (DESKTOP-BACK-01) | First | old, classic, switch back |
| `about.health` | Health and log | list with Refresh | More | diagnostics, log, error, status, health |
| `about.licences` | Licences | list with a search | More | open source, third party, legal, license |

### SETTINGS-ABOUT-01 The version, and updates

- **Milestone:** M3, M4 (DESKTOP-UPDATE-01: an update that loads by itself and goes in as the app quits, one that stands still or did not go in, early versions; RECOVERY-LOG-01: the log files; RECOVERY-WINDOW-01: "Drawn without the graphics card.").
- **What the person sees:** the version with Copy, and under it "What is new in 2.1.6", which opens a short list. Then Updates, which always says where things stand:

  | State | The row says | What it offers |
  |---|---|---|
  | Not looked yet | Not looked for a new version yet. | Check now |
  | Looking | Looking for a new version | Check now, resting |
  | Up to date | This is the newest version. Looked at 14:02. | Check now |
  | A new version | Version 2.2.0 is out. | Download, Check now, and "What is new since yours" |
  | Loading | Loading version 2.2.0, with its share | Download, resting |
  | Ready | Version 2.2.0 is ready. (and under it why, when it could not go in) | Restart to update |
  | Going in | Restarting | |
  | Failed | what could not be done, and why | Check now, or Download again |
  | A development build | This is a development build, which does not update itself. | |
  | In a browser tab | the newest version, and that the computer it runs on has to install it | Check now, and Open the newest version |

  Restart to update asks first: which version goes in, that turns and commands that run may be cut off, and whether threads go on afterwards, which `general.continue` decides, with a way to it.

  Trebell Code looks by itself every 4 hours, once a day at Sparing (SETTINGS-BACKGROUND-01), and when the computer wakes after that time has passed. A new version shows as a notice while the person works (LAYOUT-NOTICES-01): "Trebell Code 2.2.0 is out." with "What is new", which opens this row, and Dismiss, which holds for that version. Once it is loaded, the notice reads "An update of Trebell Code is ready." with "Restart to update", which asks as here.

  From M4 the row has four states more, and Restart to update lists what would end with it, as the question before quitting does, and asks nothing when nothing would (DESKTOP-UPDATE-01). Under More stand:

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `about.loadUpdates` | Load new versions by themselves | switch | Off | `updates.loadByItself` of the desktop's file | More; the desktop app | automatic, download, update, background |
  | `about.channel` | Versions you get | choice: Finished ones, Early ones too | Finished ones | `updates.channel` of the desktop's file | More; the desktop app | beta, preview, early, stable, channel |
  | `about.log` | Log files | action: Open the folder, Gather a report, Let an agent look for the fault | | none | More | log, logs, folder, support, debug, crash |
- **States:** the table's.
- **Data:** the version (`version` in `/api/bootstrap`, `src/gui-server.mjs:1605`); the desktop's updates, through the bridge (`updates`, `desktop/preload.cjs:53-63`; states `idle`, `checking`, `available`, `downloading`, `downloaded`, `installing`, `current`, `error`, `development`, `desktop/updater-controller.mjs:1-75`), checked today once, 4 s after the start (`desktop/main.mjs:1087`); the newest version for a browser tab and what is new, `GET /api/update/check` (`src/gui-server.mjs:3931-3942`); the dismissed version, `trebell-next:update` `{"dismissed":"2.2.0"}`.

  S3-19: the desktop checks again by the pace and on waking, but never while a version loads, is ready or goes in, as a check would put it back to `available` (`desktop/updater-controller.mjs:36`). Its state gains `checkedAtMs` and `failed` (`check`, `download` or `install`: the step its error is about), and `updates.download()` works after a loading that failed too, which it refuses today (`:49`). S3-18: `GET /api/update/check` answers from the releases of the last year, kept for an hour, or read again with `?fresh=1`, once a minute at most:

  ```
  ← {"current":"2.1.6","latest":"v2.2.0","url":"https://github.com/…/v2.2.0","name":"Trebell Code 2.2.0","checkedAtMs":1766550000000,
     "yours":["Speed, Standard or Fast, on Anthropic and OpenAI."],
     "newer":[{"version":"2.2.0","url":"https://github.com/…/v2.2.0","items":["Settings in the new UI.","Usage of every account in one place."]}]}
  ```

  An item is the first sentence of a top-level entry of a release's own text, without its marks; what stands under "Install and update" is left out; at most 8 for a version.
- **Rules:**
  - What is new lists the versions above the person's, the newest first, at most 12 items with "All changes", which opens the release's page.
  - A press on Check now while it looks, or while an update loads or goes in, does nothing, and the button keeps the keyboard throughout (LEDGER-SET-23).
  - A check that fails is retried here alone, and Health's Refresh neither runs it nor reports it (LEDGER-SET-22). A check the app made by itself fails in silence, and the row shows it when it is opened.
  - In a browser tab there is no timer: the page looks when About opens, and when it gets the focus with its last look over the pace's time ago.
  - Loading goes on when Settings is closed. Download keeps the keyboard and takes no press while it loads, and is Restart to update once the version is ready. Cancel at the question leaves the update ready.
  - The notice of a new version stands while a later check runs. A version whose installer did not start is ready still, and the row says why (`desktop/updater-controller.mjs:53-54`).
  - Copy copies the version alone ("2.1.6") and reads "Copied" for 1.5 s.
- **Checks:**
  - a. Given the bridge saying 2.2.0 is available while a thread shows, then the notice names it; "What is new" opens About with the row marked and the items of 2.2.0; Dismiss hides the notice, also after a reload, until 2.3.0 is out.
  - b. Given a server whose releases are 2.3.0, 2.2.0 and 2.1.6, then the row lists both newer ones, 2.3.0 first.
  - c. Given Enter on Check now, then the keyboard is on it while it looks and after, and a second Enter meanwhile looks once.
  - d. Given an update ready and a Native turn running, when the person presses Restart to update, then the question says that running turns may be cut off and that threads stop, as "Continue threads after a restart" is off; Cancel changes nothing.
  - e. Given the computer waking after 6 hours at Normal, then one check goes out; given 30 minutes, none.
  - f. Given the check answering 502 with a reason, then the row says it with Check now, and Health and log show nothing of it.
  - g. Given a loading that breaks off, then the row says why, and Download again loads it; given a version that is ready and the computer waking a day later, then no check goes out and it is ready still.
- **Test hooks:** `data-tb="about.version"`, `data-tb="about.copyVersion"`; `data-tb="about.update"` with `data-tb-state="idle|checking|current|available|downloading|downloaded|installing|error|development"`, from M4 also `stalled|metered|not-taken`, and `data-tb-percent`; from M4 `data-tb="about.goBack"`, `data-tb="about.graphics"`; `data-tb="about.checkNow"`, `data-tb="about.download"`, `data-tb="about.install"`; `data-tb="about.new"`; `data-tb="notice"` with `data-tb-kind="update"`; `data-tb="dialog.update"`.
- **Sources:** `desktop/updater-controller.mjs:1-75`; `desktop/main.mjs:73-92`, `:998-1001`, `:1087`; `ui/src/components/SettingsPage.jsx:944-954`, `:1068-1085`, `:1385`; `docs/releases/v2.1.6.md`; LEDGER-SET-22, LEDGER-SET-23.

### SETTINGS-REPORT-01 Health, the facts for a report, and what leaves this computer

- **Milestone:** M3. The lines on what leaves this computer wait for the owner, who approves their words; links to a privacy policy and terms come once both are on the website.
- **What the person sees:**

  **What leaves this computer** stands in these lines:
  - What you write, the files you attach and what agents read go to the maker of the model you picked: with Trebell Native to your provider, with another harness through that harness's own program. Short texts go to the model you picked for them in Models.
  - Git, code hosts and MCP servers talk to the places you set them up with.
  - Your company's gateway is asked how much is left, with the key you gave for it. (while Models has one, PROVIDER-GATEWAY-01)
  - Trebell Code asks GitHub for its own new versions, and the makers of your harnesses or npm for theirs. While you look for a theme it asks Open VSX, and while you add a harness the public list of agents.
  - Trebell Code reports nothing about you or your work to its maker.

  **Copy the facts for a report** puts this on the clipboard: the version and build of Trebell Code, whether it is the desktop app, the system with its version, each harness with its version and state, the provider's name, and the last 10 errors. The line under it says what is left out: names, folders, addresses and keys. What was copied can be read there before it is pasted anywhere.

  **Health and log** lists each harness that is switched on and here, then Trebell Native's provider: its state in HARNESS-STATE-01's words, its version, the number of its process where one stays running (Codex, OpenCode), and when that was read. Opened, one shows the last lines it wrote, newest last, each with its time, and one sentence on what the log holds and where the harness keeps its own record. Trebell Code's own messages are the last entry. Refresh asks each of them again.
- **States:** the facts: ready / copied / the clipboard refused, with the text there to select. Health: reading / read / a harness that could not be asked, with why / refreshing / a refresh that failed, with the last lines kept.
- **Data:** the version and platform (`src/gui-server.mjs:1604-1605`); what one harness's log holds today (`runtimeLogFor`, `src/gui-server.mjs:791-807`), whose failures come from the event journal (`src/sqlite-event-store.mjs:81-97`), and the last lines of Codex's app-server (`src/gui-server.mjs:3524`); `GET /api/diagnostics`, which answers for the active harness alone and holds every setting, project and thread record (`:3952-3963`); the hiding of secrets and home folders in text for people (`redactSecretText` with `forPeople` and `redactHomes`, `src/secret-redactor.mjs:584`, as `src/agent-log.mjs:34-37` uses it).

  S3-18 adds two reads, each for all harnesses at once:

  ```
  → GET /api/about/health            (with ?fresh=1 for Refresh)
  ← {"harnesses":[{"harness":"claude","profile":"claude-default","name":"Claude Code","version":"2.1.316","state":"ready","why":null,"note":null,"detail":null,"pid":null,"checkedAtMs":1766550000000,
        "lines":[{"atMs":1766549000000,"from":"turn","text":"API Error: 529 Overloaded"}],"record":"~/.claude/projects"}],
     "provider":{"id":"openai","key":"saved","state":"ready","detail":null,"checkedAtMs":1766550000000},
     "trebell":[{"atMs":1766548000000,"from":"auto-pull","text":"Skipped a project: fetch_failed"}]}
  → GET /api/about/facts
  ← {"version":"2.1.6","os":{"name":"Windows 11 Home","version":"10.0.26300","arch":"x64"},
     "harnesses":[{"harness":"native","version":"2.1.6","state":"ready"},{"harness":"claude","version":"2.1.316","state":"signed-out"}],
     "provider":"openai","errors":[{"atMs":1766549000000,"from":"claude","text":"API Error: 529 Overloaded"}]}
  ```

  Whether it is the desktop app or a browser tab, and which build of the window, the window adds itself. `state`, `why`, `note` and `detail` are HARNESS-STATE-01's (S3-30). Without `fresh` the server answers from its last checks and starts no harness. At most the newest 100 lines of each. In both a harness with several profiles stands there once for each; the facts give them no name.
- **Rules:**
  - Nothing of a key, a token, a setting's value, a project or a thread is in either answer. In the facts every path, address of mail or network, and name of a person, a project, a thread or a profile is left out of the errors too: a path reads "(path)", an address "(address)".
  - The report is English and the same wherever it is pasted: one line for each fact, written by the window from the facts.
  - Until the first answer comes, nothing reads ready or broken: the row says it is being read. A harness that is not there is never shown as ready (LEDGER-SET-11).
  - A failed Refresh keeps the last lines with their time, and says which of them could not be asked (LEDGER-SET-11).
  - The sentence on a log: for Trebell Native, that it runs inside Trebell Code, so its provider's errors and its failed turns show here; for another harness, that its failed turns and Trebell Code's messages about it do, and for Claude Code where its own records are; for Codex, that what its program printed goes when Trebell Code ends (LEDGER-SET-29), and from M4 that it is in the log files (RECOVERY-LOG-01).
  - With no lines an entry says "Nothing went wrong here."
  - From M4 the fourth of the lines on what leaves this computer ends with one sentence more, on Windows and Linux: "The first time you write in a language, its word list comes from Google." (DESKTOP-MENU-01; macOS has lists of its own). It waits for the owner with the others.
- **Checks:**
  - a. Given an error in the log that names `C:\Users\ada\clients\acme\db.ts`, ada@example.com and a key, then the copied facts hold "(path)" and "(address)", and neither "ada" nor "acme" nor the key.
  - b. Given a clipboard that refuses, then the button reads "Copy failed" and the text stands under it to select.
  - c. Given the health read held, then no harness reads ready; given Cursor not installed, it is not listed, as it is not here.
  - d. Given a Claude Code turn that failed and Codex as the classic UI's active harness, then Claude Code's entry shows that failure, also after a restart.
  - e. Given a Refresh whose read of Codex fails, then Codex's lines stay with their time and its entry says why.
  - f. Given About opened, then no harness's program starts until Health and log is refreshed.
- **Test hooks:** `data-tb="about.leaves"`; `data-tb="about.report"` with `data-tb-state="idle|copied|refused"`; `data-tb="about.reportText"`; `data-tb="about.healthItem"` with `data-tb-harness` or `data-tb-provider`, and `data-tb-state`; `data-tb="about.logLine"`; schemas `aboutHealth`, `aboutFacts`.
- **Sources:** `src/gui-server.mjs:786-807`, `:3509-3526`, `:3952-3963`; `src/agent-log.mjs:1-40`; `ui/src/components/SettingsPage.jsx:1095-1102`, `:1386-1389`; LAYOUT-ERROR-01; LEDGER-SET-11, LEDGER-SET-29.

### SETTINGS-LICENCES-01 The licences of everything Trebell Code is built from

- **Milestone:** M3.
- **What the person sees:** Licences opens in the section's place: a search field, how many packages match ("38 of 412"), and the packages by name, each with its version, its licence and how Trebell Code uses it. A press shows the licence's whole text under that package, with its web page. Back returns to About.
- **States:** reading the list / listed / could not be read, with Retry / no packages / no match; per package, closed / reading its text / shown / its text could not be read, with Retry.
- **Data:** `GET /api/licenses`, answering `items` of `{id, name, version, license, component, homepage}` (`src/gui-server.mjs:3944-3947`; `src/license-service.mjs:85-89`); one text, `GET /api/licenses/detail?id=` (`src/gui-server.mjs:3948-3951`); a package whose own release has no licence file shows its source's, which Trebell Code ships (`src/license-service.mjs:32-36`).
- **Rules:**
  - The list never reads "No match" or 0 while it is being read or when it could not be (LEDGER-SET-1).
  - The search is by name, version, licence and use, in the window alone. Typing goes on while Retry reads the list again, with every key kept (LEDGER-SET-2).
  - A text that comes late is dropped when another package was opened since; a text that fails says so under its own package (LEDGER-SET-3).
  - A package with no text of its own anywhere says which licence it declares (LEDGER-SET-4).
- **Checks:**
  - a. Given the list held for 2 s, then the line reads "Reading the licences"; given it fails, then the reason and Retry show, and Retry lists the packages with the keyboard on the first.
  - b. Given "react" typed while the list is read again, then the field holds "react" and the keyboard.
  - c. Given a first package's text that takes 1 s and a second one opened after 200 ms, then the second's text shows and the first's never does.
  - d. Given a package whose release holds no licence file, then the text of its source repository shows and says so.
  - e. Given "zzz", then the list reads "No package matches “zzz”."
- **Test hooks:** `data-tb="licences.search"`, `data-tb="licences.count"`; `data-tb="licences.item"` with `data-tb-package` and `data-tb-state="closed|reading|shown|failed"`; `data-tb="licences.text"`; `data-tb="settings.reading"`, `data-tb="settings.readFailed"`.
- **Sources:** `ui/src/components/LicensesPage.jsx:1-69`; `src/license-service.mjs:1-103`; LEDGER-SET-1, LEDGER-SET-2, LEDGER-SET-3, LEDGER-SET-4.

## The server and desktop work of this chapter

| Id | What it adds | Defined in |
|---|---|---|
| S3-10 | `POST /api/settings` merges `nextUi` one key deep, refuses a value a new key cannot take, and changes nothing when it cannot save; a project's own value does not count as opening it | SETTINGS-SAVE-01 |
| S3-11 | `GET /api/settings/sources`: how each setting came, and which projects and systems differ | SETTINGS-CHANGED-01, SETTINGS-SOURCE-01 |
| S3-12 | Jobs: `GET` and `POST /api/jobs`, `trebell/job/changed`, the hello's feature `jobs` | SETTINGS-JOB-01 |
| S3-13 | The settings `agentBrowser`, `agentComputer` and `backgroundChecks`, and what the server does by them | SETTINGS-ACCESS-01, SETTINGS-BACKGROUND-01 |
| S3-14 | `POST /api/shortcuts`: one command's keys, several of them, every other rule kept; the classic UI saves through it | SETTINGS-KEYS-01 |
| S3-15 | A theme's further colours kept, the themes folder's reader and its refusals, the theme library | SETTINGS-THEMES-01, SETTINGS-LIBRARY-01 |
| S3-16 | Chats of every harness that can give them, listed by folder and brought in as jobs, named and cleaned as they were left, saying what stayed behind | SETTINGS-CHATS-01 |
| S3-17 | Storage: the database's size and empty part, giving it back, old steps deleted by a rule | SETTINGS-STORAGE-01 |
| S3-18 | About: what is new in each version, every harness's health and log, the facts of a report | SETTINGS-ABOUT-01, SETTINGS-REPORT-01 |
| S3-19 | The desktop: the region and its clock, power and lock, checking for updates by itself and loading one again, the picture's key let go for a moment, refusals of that key and of its own file | SETTINGS-DESKTOP-01, SETTINGS-TIME-01, SETTINGS-ABOUT-01, SETTINGS-KEYS-01 |

## Later

- **M4:** what the rows marked M4 say here is built with the items they name. Code in a theme's colours comes with the colouring of code in replies (CONV-CODE-01), and pages and charts in a reply have a width of their own once the new UI draws them (CONV-EMBED-01).
- **M5:** the look of every section at every size, zoom and theme (LEDGER-SET-32 to LEDGER-SET-41); where the keyboard goes after every action.

## Carried

### Ledger rows

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-HARN-3 | SETTINGS-CHATS-01 |
| LEDGER-HARN-51 | SETTINGS-CHATS-01, SETTINGS-JOB-01, restated: bringing in is a job, which any window shows as it runs and whose end is said once |
| LEDGER-HARN-55 | SETTINGS-CHATS-01, restated: threads come through the feed, so what can fail is the connection, and the line says so |
| LEDGER-SET-1 | SETTINGS-LICENCES-01 |
| LEDGER-SET-2 | SETTINGS-LICENCES-01 |
| LEDGER-SET-3 | SETTINGS-LICENCES-01 |
| LEDGER-SET-4 | SETTINGS-LICENCES-01 |
| LEDGER-SET-6 | SETTINGS-PROJECTS-01, SETTINGS-ACCESS-01 |
| LEDGER-SET-8 | SETTINGS-GENERAL-01, restated: one setting for all harnesses, with a line naming those that always make a message wait |
| LEDGER-SET-9 | SETTINGS-ACCESS-01, restated: a switch where the classic has words alone, naming the harnesses that can |
| LEDGER-SET-11 | SETTINGS-REPORT-01 |
| LEDGER-SET-12 | SETTINGS-STORAGE-01 |
| LEDGER-SET-14 | SETTINGS-SEARCH-01 (failures stand in their rows, so no alert lies over a setting) |
| LEDGER-SET-15 | SETTINGS-SEARCH-01, restated: every harness has its row here, so what the search leaves out is what this window cannot open |
| LEDGER-SET-16 | SETTINGS-SAVE-01, restated: the failure stands in the setting's row |
| LEDGER-SET-17 | SETTINGS-THEMES-01 |
| LEDGER-SET-18 | SETTINGS-MOTION-01, SETTINGS-SAVE-01 |
| LEDGER-SET-19 | SETTINGS-SAVE-01 |
| LEDGER-SET-20 | SETTINGS-THEMES-01, SETTINGS-LIST-01 |
| LEDGER-SET-21 | SETTINGS-THEMES-01, SETTINGS-ERROR-01 |
| LEDGER-SET-22 | SETTINGS-ABOUT-01 |
| LEDGER-SET-23 | SETTINGS-ABOUT-01, restated: Check now stays when a version is found, so the keyboard stays on it |
| LEDGER-SET-24 | SETTINGS-KEYS-01 |
| LEDGER-SET-25 | SETTINGS-KEYS-01 |
| LEDGER-SET-26 | SETTINGS-WINDOW-01, restated: the first time in a window Harnesses opens, not General |
| LEDGER-SET-27 | SETTINGS-LOOK-01 |
| LEDGER-SET-28 | SETTINGS-STORAGE-01, SETTINGS-ERROR-01 |
| LEDGER-SET-29 | SETTINGS-REPORT-01 (what a log holds); the Agents page's words wait for that page (M4) |
| LEDGER-SET-31 | SETTINGS-THEMES-01, SETTINGS-ERROR-01 |
| LEDGER-SET-42 | SETTINGS-TIME-01 |
| LEDGER-SET-43 | SETTINGS-SEARCH-01, with each chapter's Found by |
| LEDGER-SET-44 | SETTINGS-THEMES-01, SETTINGS-LOOK-01 |
| LEDGER-SET-45 | SETTINGS-LOOK-01 |
| LEDGER-SET-47 | SETTINGS-ALERTS-01 |
| LEDGER-SET-50 | SETTINGS-PROJECTS-01, SETTINGS-SOURCE-01; the settings themselves in SETTINGS-ACCESS-01, CONNECT-GIT-01 and PROVIDER-TEXTS-01 |
| LEDGER-SET-51 | SETTINGS-THEMES-01 |
| LEDGER-SET-52 | SETTINGS-WINDOW-01, SETTINGS-SEARCH-01 |
| LEDGER-PERF-27 | SETTINGS-WINDOW-01, SETTINGS-ERROR-01 |

Rows of later milestones that this chapter carries already: LEDGER-SET-37, LEDGER-SET-39 and LEDGER-KEY-11's appearance key (SETTINGS-LOOK-01); LEDGER-SET-49 (SETTINGS-GENERAL-01); LEDGER-KEY-1, LEDGER-KEY-6, LEDGER-KEY-7, LEDGER-KEY-8 and LEDGER-KEY-9 (SETTINGS-KEYS-01); LEDGER-DESK-5 and LEDGER-DESK-7 (SETTINGS-DESKTOP-01).

### Features

| Feature | Carried by |
|---|---|
| P-183 | SETTINGS-KEYS-01 (S3-14) |
| P-195 | SETTINGS-GENERAL-01, with CONV-VIS-01 |
| P-197 | SETTINGS-ABOUT-01 (S3-18, S3-19), with LAYOUT-NOTICES-01 |
| P-201 | SETTINGS-SEARCH-01 |
| P-207 | SETTINGS-TYPE-01; what the person writes and the replies share one font, Conversation |
| P-216 | SETTINGS-TIME-01 (S3-19) |
| P-217 | SETTINGS-DESKTOP-01, SETTINGS-KEYS-01 |
| P-218 | SETTINGS-KEYS-01 |
| P-223 | SETTINGS-FOLD-01, with the Place in each table |
| P-224 | SETTINGS-CHANGED-01 (S3-11) |
| P-225 | SETTINGS-ROW-01 |
| P-226 | SETTINGS-SOURCE-01 (S3-11), SETTINGS-PROJECTS-01 |
| P-227 | SETTINGS-ASK-01 |
| P-228 | SETTINGS-ALERTS-01 |
| P-229 | SETTINGS-ALERTS-01 |
| P-230 | SETTINGS-CHATS-01 (S3-16) |
| P-231 | SETTINGS-CHATS-01 (S3-16) |
| P-232 | SETTINGS-TYPE-01, with LAYOUT-LANE-01; the width of pages and charts shows once the new UI draws them |
| P-233 | SETTINGS-PRIVATE-01 |
| P-234 | SETTINGS-ADDRESS-01 |
| P-235 | SETTINGS-GENERAL-01 |
| P-236 | SETTINGS-LOOK-01 |
| P-237 | SETTINGS-TYPE-01 |
| P-238 | SETTINGS-THEMES-01: a theme's code colours are taken and set from M3, and code shows in them with the colouring of code itself (P-350, M4) |
| P-239 | SETTINGS-THEMES-01 |
| P-240 | SETTINGS-ACCESS-01 (S3-13) |
| P-241 | SETTINGS-BACKGROUND-01 (S3-13, S3-19) |
| P-242 | SETTINGS-STORAGE-01 (S3-17) |
| P-243 | SETTINGS-STORAGE-01 (S3-17) |
| P-244 | SETTINGS-REPORT-01 (S3-18), SETTINGS-ABOUT-01 |
| P-248 | SETTINGS-THEMES-01 (S3-15) |
| P-249 | SETTINGS-TIME-01 |
| P-267 | SETTINGS-LABS-01 |
| P-268 | SETTINGS-LIBRARY-01 (S3-15), SETTINGS-THEMES-01 |
| P-274 | SETTINGS-CHATS-01 |
| P-291 | SETTINGS-SAVE-01, SETTINGS-KEY-01, SETTINGS-DESKTOP-01 (S3-19 for the desktop's own file) |
| P-292 | SETTINGS-REPORT-01, SETTINGS-KEY-01 |
| P-298 | SETTINGS-PROJECTS-01, SETTINGS-ACCESS-01; the model is PROVIDER-START-01's, the worktree CONNECT-WORKTREE-01's |
| P-299 | SETTINGS-KEYS-01 |
| P-302 | SETTINGS-LOOK-01 |
| P-303 | SETTINGS-THEMES-01 |
| P-304 | SETTINGS-LOOK-01 |
| P-305 | SETTINGS-THEMES-01, SETTINGS-LOOK-01, for this computer; the folder of a linked computer stays in the classic UI until the Environments page (M4) |
| P-306 | SETTINGS-MOTION-01 |
| P-307 | SETTINGS-SEARCH-01 |
| P-308 | SETTINGS-DESKTOP-01 |
| P-309 | SETTINGS-ABOUT-01 |
| P-310 | SETTINGS-LICENCES-01 |
| P-311 | SETTINGS-ALERTS-01 |
| P-312 | SETTINGS-WINDOW-01 |
| P-315 | SETTINGS-STORAGE-01 |
| P-317 | SETTINGS-REPORT-01 |
| P-318 | SETTINGS-DESKTOP-01 |

Left out: none.
