# 24 Projects

A project is a folder agents work in, with what Trebell Code keeps for it: a name, an icon, a note, the commands that belong to it and the settings it does its own way. This chapter has the page of all projects and the menu a project has wherever it is named; adding a folder, making a project from a name, cloning one; its actions and hooks; a thread that moves to another project; a folder that moved or is gone; a project of several repositories; the page Environments, for the WSL systems and linked computers projects can live in; and what an agent may do with all of it.

The list of threads is 02-sidebar's, the pages as such are LAYOUT-PAGES-01's, and a project's settings are SETTINGS-PROJECTS-01's. A repository, its worktrees and its host are 20-git's. Running an action is TERMINAL-ACTIONS-01's, and the web server it starts BROWSER-SERVERS-01's. The words are in `strings.md` under `project.*` and `environment.*`. `Mod` is Ctrl, or Cmd on macOS.

What holds for every item here:

- **A project is its folder in its place.** It is known by an ID, and to agents by its path and its environment: empty for this computer, else the ID of the WSL system or the linked computer. Two folders of one repository are two projects. A worktree Trebell Code made belongs to the project it was made from and is no project of its own here (WORKTREE-LIST-01).
- **Nothing here touches files,** but for making, cloning and what an action's command does. Removing a project, archiving it and moving a thread leave every file where it is.
- **One field, one save.** A change sends that field alone, shows at once, and is put back with why when the server refuses it, beside the control it was made with (SETTINGS-SAVE-01). An answer that comes late never writes over a newer one.
- **What was typed stays.** A form that is not saved waits as PANEL-MEMORY-01 says, with four kinds more: `project`, then the project and the field, or `new` or `clone` for the two forms that make one; `action` and `hook`, then the project and the action or hook, or `new`; `environment`, then the environment, or `new`. An address with a password in it is never kept (PROJECT-CLONE-01).
- **Slow things are jobs** (SETTINGS-JOB-01, GIT-RUN-01), of the kinds `project.clone`, `project.make` and `environment.test`.
- **Reading and failing** go by PANEL-FAIL-01, lists by PANEL-LIST-01, a list and what is opened from it by PANEL-ROOM-01.
- **By keyboard** a list is one stop for Tab: the arrows move in it, Enter opens its row, and the buttons of the row that has the keyboard are the next stops. A form begins in its first field. Enter sends it from a field of one line, Mod+Enter from any, and a refusal puts the keyboard on the field it is about and is read out. Once a row is gone the keyboard is on the next one, else on the one before.
- **At 480 px** a list shows first and what is opened from it takes its place. A row keeps its name and its state. The fields of a form stand one under the other, and a line's buttons under its words.
- **A screen reader** hears a row as its name, then its state in words, and the end or the failure of a job once, quietly.

Lines in this chapter's data and sources lines are as of `e903109f`.

**Changelog.**

- First written for `spec-M4` (M4-spec).

```
Projects                                                                 [_] [ ] [x]
[ Find a project                    ]        Opened last v      [ Open a folder  v ]
------------------------------------------------------------------------------------
 (p) parser     fix-offsets   3 not committed        14 threads, 1 at work     2h  ..
     Release on Friday
 (d) docs       main                                  6 threads                1d  ..
acme/shop, 2 folders
 (s) shop       main                                  9 threads                3d  ..
 (s) shop-old   release                                                        8d  ..
 (w) widget     Cloning, 42%                                              [ Cancel ]
 (n) notes      Its folder is gone                                   [ Where is it ]
> Archived  4
> Removed lately  1
```

## The settings of this chapter

What a project does its own way stands in Settings, in Projects (SETTINGS-PROJECTS-01). This chapter adds one value to the shared settings and no row there, since it is picked where it is used:

| Kept in | Holds | Item |
|---|---|---|
| `cloneInto` | `{"parent":"H:/work","tidy":false}` for this computer, and under `environments` one for each other system by its ID | PROJECT-CLONE-01, PROJECT-NEW-01 |

## The projects

### PROJECT-PAGE-01 The page Projects

- **Milestone:** M4.
- **What the person sees:** a page of the main column (`projects`, Ctrl+Shift+P; LAYOUT-PAGES-01) with every project. At its top stand the field "Find a project", the order, and "Open a folder", whose arrow has "New project" and "Clone a repository" (PROJECT-ADD-01, PROJECT-NEW-01, PROJECT-CLONE-01). Then the rows:

  | In a row | Says |
  |---|---|
  | Icon and name | PROJECT-LOOK-01, with a star while it is a favourite |
  | Note | the person's own words about it, in a line under the name, only where there are any |
  | Place | the name of the WSL system or the linked computer; nothing for this computer |
  | Branch | `fix-offsets`, "On no branch", or "No Git"; nothing until Git has answered |
  | Not committed | "3 not committed"; nothing at 0 |
  | Threads | "14 threads", and who works or waits: "1 at work", "1 waits for you" |
  | Opened | its age (PRIN-VOICE-02) |
  | At the end | the menu of PROJECT-MENU-01, while the pointer or the keyboard is on the row |

  A project that is being cloned, or whose folder is gone, says that in place of its branch, with its button: "Cloning, 42%" with Cancel (PROJECT-CLONE-01), "Its folder is gone" with "Where is it" (PROJECT-GONE-01). The folder's path is in the tooltip; two projects of one name have as much of it behind the name as tells them apart.

  **Favourites** come first, in the order the person gave them. Then the rest: "Opened last", "By name" or "In my order", which a pulled row sets by itself. In the first two, folders of one repository stand together at the place of the first of them, under a line "acme/shop, 2 folders". Under the list stand, folded, "Archived, 4" and "Removed lately, 1".

  **Opened,** by a press on its row, a project stands beside the list, or in its place in a narrow window (PANEL-ROOM-01). From the top:

  | Part | `data-tb-part` | Holds |
  |---|---|---|
  | Its head | `head` | icon and name, which a press changes (PROJECT-LOOK-01); the folder, with Copy and Show in folder; New thread, and Run with its actions (TERMINAL-ACTIONS-01) |
  | Note | `note` | a field of its own, 500 characters, "What should you remember about it?" |
  | Threads | `threads` | the five with the newest activity, each as in the list, and "All 14", which opens All threads for this project (SIDEBAR-ALL-01) |
  | Actions | `actions` | PROJECT-ACTIONS-01 |
  | Hooks | `hooks` | PROJECT-HOOKS-01 |
  | Repositories | `repositories` | there only in a folder that holds several (PROJECT-REPOS-01) |
  | More | `more` | two lines that lead away: "Settings of this project, 3 its own way" (SETTINGS-PROJECTS-01) and "Recipes, 2" (COMPOSER-RECIPE-01) |

  **Archive** takes a finished project out of every place one is picked from; its threads, its files and its settings stay, and it stands under Archived with "Bring back". It opens there as any other. Starting a thread in it, or opening its folder again, brings it back too.

  **Remove** takes it off the list: "parser removed", with Undo for 5 seconds. For 30 days after that it stands under Removed lately, until when at its row, "Until 24 Jan", with "Bring back" and nothing else to press, which puts back all it had; opening its folder again within that time does the same. Its folder, its files and its threads stay, and what runs of it goes on. So do its tasks on the timetable, here and after Archive, and the toast says so: "1 task on the timetable goes on.", with the way there. Only one that still clones asks first: "Remove widget while it clones?", "The clone is stopped, and what came in so far is deleted.", with Remove and Cancel.
- **States:** projects not read yet ("Reading the projects" from 200 ms on) / listed / none yet: "No projects yet. Open a folder, make a new one or clone one.", with the three buttons / nothing matches / could not be read, or not again, with why and Retry. A row: usual / cloning / clone stopped or failed (PROJECT-CLONE-01) / its folder is gone / its environment is switched off, not reached or gone (PROJECT-ENV-01) / a change on its way, or refused, with why. Beside that: favourite / archived / removed lately.
- **Data:** the classic's list, which reads each project's Git and suggestions after it is drawn, six at a time (`enrichProjectRecords`, `ui/src/project-enrichment.js:70-92`), groups by the repository's address and shows 24 at first (`ui/src/project-window.js:1-40`); the records (`src/trebell-state.mjs:440-518`); the route (`src/gui-server.mjs:2981-3004`).

  S4-95. The new UI asks for a list that is there at once, from what the server knew last, and hears of what it finds after that:

  ```
  → GET /api/projects?as=list
  ← {"seq":14,"projects":[
     {"id":"pr-3","name":"parser","path":"H:/work/parser","environmentId":null,"icon":{"kind":"found","from":"public/favicon.svg","version":"9f2c"},
      "note":"Release on Friday","favourite":true,"place":2,"archivedAtMs":null,"removedAtMs":null,"openedAtMs":1766550000000,
      "git":{"is":"repository","branch":"fix-offsets","notCommitted":3,"repository":"github.com|acme/parser","readAtMs":1766549990000},
      "threads":{"all":14,"works":1,"waits":0},"worktrees":3,"worktreeOf":null,"gone":null,"clone":null,"actions":4,"hooks":1,"ownSettings":3,"recipes":2}]}
  → POST /api/projects {"id":"pr-3","do":"set","fields":{"note":"Release on Friday"}}
  ← {"project":{"id":"pr-3","note":"Release on Friday"}}
  → POST /api/projects {"id":"pr-3","do":"remove"}
  → POST /api/projects {"id":"pr-3","do":"back"}
  ← {"method":"trebell/projects/changed","params":{"seq":15,"projects":[{"id":"pr-3","git":{"is":"repository","branch":"main","notCommitted":0,"repository":"github.com|acme/parser","readAtMs":1766550060000}}],"gone":[]}}
  ```

  `do` is `set`, `remove`, `back`, `look` (the folder and its Git read anew, PROJECT-GONE-01), and those of the other items here. `fields` takes `name`, `note`, `icon`, `favourite`, `archived`, `repositories` (PROJECT-REPOS-01) and `place`, `{"before":"pr-7"}` or `{"before":null}` for the end; one that is not known or cannot be taken is refused with 400 and `"code":"setting-refused"`, and nothing is changed. An ID that is not there answers 404 with `"code":"no-project"`. The answer to a removal and to an archiving has `tasks` too, how many of the timetable's work in the project. `git` is null until it was read once; its `is` is `repository`, `none`, `several` (PROJECT-REPOS-01, with the sum of what is not committed), `missing` or `failed`, as GIT-NONE-01 tells them apart. The entries of a changed frame are shortened here: each is whole. `gone` beside `projects` names projects that are kept no longer.

  | Field of a project | Says |
  |---|---|
  | `icon` | what is drawn (PROJECT-LOOK-01), never a picture's own bytes |
  | `threads`, `worktrees` | how many there are, archived threads not among them; `works` and `waits` as the list of threads tells them |
  | `worktreeOf` | the ID of the project a worktree belongs to that the person opened as a project of its own; null for any other. Those Trebell Code made for threads are not in this list at all |
  | `gone` | null, or since when its folder is not there, and why (PROJECT-GONE-01) |
  | `clone` | null, or `{"jobId","state","percent","code"}` while it is being cloned and after a clone that did not end well (PROJECT-CLONE-01) |
  | `actions`, `hooks`, `recipes`, `ownSettings` | how many it has. What they are comes with `as=one` (PROJECT-ACTIONS-01) |

  A window whose hello takes the feature `projects` gets `trebell/projects/changed`, for Environments too (PROJECT-ENV-01). The order is `nextUi.projects`, `{"order":"opened"}`, `name` or `mine`. Without `as` and `do` the route answers the classic as today; `lastOpenedAt` moves only when a thread starts in a project or the project is opened, no longer with every save (S3-10).
- **Rules:**
  - **The list never waits for Git.** It is drawn from the first answer within 100 ms of the press; the branches and counts of the rows in view are looked at then, six at a time, and come in where they stand. A row says nothing of Git until it was asked once, and keeps what it said when a later look fails (LEDGER-PERF-22, LEDGER-PERF-59, LEDGER-PROJ-4, LEDGER-PROJ-19). A WSL system or a linked computer that is not in use is not asked by itself; its row then has the time its facts are from in the tooltip.
  - Where a project lives is told by one rule everywhere, its environment. A time or a branch that is not known is left out (LEDGER-PROJ-3, LEDGER-PROJ-52, LEDGER-PROJ-53).
  - The field finds by name, note, folder, branch, repository and the name or command of an action (LEDGER-PROJ-55). It looks in Archived too, whose hits stand under that heading; never in Removed lately.
  - Rows keep their place while the page is open, whatever is saved or read, until the person picks an order, types, or comes back. A project that comes in, cloned or opened, stands first. A field that is being typed in keeps its words, its cursor and the keyboard while its row moves (LEDGER-PROJ-16).
  - A row is pulled by its icon, with Alt+ArrowUp and Alt+ArrowDown for the keyboard, among the favourites or among the rest. Pulled from one group into the other it becomes a favourite, or stops being one.
  - Wherever a project is picked, on the start screen, in the palette and in a form, favourites stand first, then those opened last, and archived ones are left out.
  - **A removal loses nothing.** The server keeps the whole record, takes a save that comes in after the removal into it (LEDGER-PROJ-8), and gives it back with its ID, so that threads, tasks and settings find it again, wherever the person is by then (LEDGER-PROJ-5, LEDGER-PROJ-54). When an Undo fails the toast says why, and Removed lately still has it. A removal that was done while the list could not be read again is told as done (LEDGER-PROJ-2). One that failed says so at its row (LEDGER-PROJ-13).
  - The threads of a removed project stay in the list. The header and their rows name them by their folder's own name from that moment, and by the project's again once it is back (LEDGER-THREAD-30); the palette and the start screen offer it no more, and again (LEDGER-PROJ-7). When the project of a draft is removed the draft keeps its words, and its picker says "Pick a project".
  - A project that is a worktree of another one, opened as a project by the person and cleared away since, has that worktree made again as it is opened, and says where a folder in its place went (WORKTREE-AGAIN-01).
  - Its code is a part of its own (PERF-BUDGET-05). Measured: its scripts, the first drawing within 100 ms of the press from a list of 500 projects, and no request while it stands idle (PERF-P6).
  - Keys: the field first, where the page opens; then the order and the button; then the rows as one stop, where Enter opens, F2 names, Delete removes, Shift+F10 opens the menu. At 480 px a row stands on two lines, name and age, then branch and threads. A screen reader hears "parser, favourite, on fix-offsets, 3 files not committed, 14 threads, 1 at work".
- **Checks:**
  - a. Given 60 projects whose Git answers after 3 s, then the page lists them at once and says nothing about Git until each answer, and no row changes its place as they come.
  - b. Given a second look that fails for docs, then docs keeps its branch, and no row turns to "No Git".
  - c. Given parser removed, then it is gone from the list, the palette and the start screen, its thread's header reads the folder's name, and Undo brings it back at its place with its note, actions, hooks and settings and the ID it had; the same from Removed lately after a restart.
  - d. Given a name on its way to the server as the project is removed, then Undo brings it back under the new name.
  - e. Given a project that clones, when Remove is picked, then the question names what is lost, Escape keeps it, and Remove stops the clone and deletes the part of it (LEDGER-PROJ-6).
  - f. Given shop archived, then the start screen and the palette do not offer it, its threads are in the list, and a thread started from its folder brings it back.
  - g. Given docs pulled over parser by the keyboard, then the order reads "In my order", and it is the same after a restart and in a second window.
  - h. Given the project shown on the start screen among 200 others opened later, then the page has it, and "off" typed finds the project on `fix-offsets`.
  - i. Given two folders of `acme/shop`, then they stand under one line; given one of them removed, then the line is gone.
  - j. Given the list scripted to fail, then the page says so with the reason and Retry, and not that there are no projects.
  - k. Given parser with a web server that runs and a task on the timetable, when it is archived, then both go on and the toast counts the task; the same as it is removed.
- **Test hooks:** `data-tb="page"` with `data-tb-page="projects"` (LAYOUT-PAGES-01); `data-tb="project.row"` with `data-tb-project`, `data-tb-state="usual|cloning|clone-stopped|clone-failed|gone|away"`, `data-tb-favourite` and `data-tb-git="repository|none|several|missing|failed|unknown"`; `data-tb="project.group"` with `data-tb-repository` and `data-tb-count`; `data-tb="project.fold"` with `data-tb-fold="archived|removed"`, `data-tb-count` and `aria-expanded`; `data-tb="project.back"`; `data-tb="project.open"` with `data-tb-project`; `data-tb="project.part"` with `data-tb-part`; `data-tb="project.note"`; `data-tb="project.add"` with `data-tb="project.addItem"` and `data-tb-action="folder|new|clone"`; `data-tb="project.failed"` with `data-tb-field`; `data-tb="dialog.removeProject"`; `data-tb="toast.undo"`; schemas `projectsResult`, `projectRecord`, `projectsChangedParams`.
- **Sources:** `ui/src/components/ProjectsPage.jsx:60-73`, `:150-230`, `:410-471`, `:612-705`; `ui/src/project-enrichment.js:1-100`; `ui/src/project-window.js:1-40`; `ui/src/project-restore.js:1-37`; `src/trebell-state.mjs:440-526`; `src/gui-server.mjs:752-766`, `:2981-3004`; SETTINGS-SAVE-01; SIDEBAR-UNDO-01; LEDGER-PERF-22, LEDGER-PERF-59, LEDGER-PROJ-2 to LEDGER-PROJ-5, LEDGER-PROJ-7, LEDGER-PROJ-8, LEDGER-PROJ-13, LEDGER-PROJ-16, LEDGER-PROJ-19, LEDGER-PROJ-52 to LEDGER-PROJ-55, LEDGER-THREAD-30.

### PROJECT-MENU-01 The menu of a project

- **Milestone:** M4.
- **What the person sees:** one menu wherever a project is named: at its name in the header (LAYOUT-HEADER-01), at its head in the list of threads (SIDEBAR-VIEW-01), at its row on Projects, and by the right mouse button at any of them. Its entries, in this order, with a line between the groups:

  | Entry | `data-tb-action` | Does |
  |---|---|---|
  | New thread | `new` | a new draft in it |
  | Run, with its actions | `run` | runs one, the header's first; one that runs has Stop (TERMINAL-ACTIONS-01) |
  | Open in {editor} | `openIn` | FILES-OPENIN-01 |
  | Show in folder | `showInFolder` | its folder in the file manager |
  | Copy path | `copyPath` | |
  | Only its threads | `only` | narrows the list of threads to it (SIDEBAR-VIEW-01); "All threads" while it is narrowed so |
  | Its pull requests | `pulls` | the page Pull requests, for this project (GIT-PULLS-01) |
  | Its worktrees | `worktrees` | the Git tab, at Worktrees (WORKTREE-LIST-01) |
  | Settings of this project | `settings` | SETTINGS-PROJECTS-01 |
  | Name and icon | `look` | the project, opened at that part |
  | Actions and hooks | `actions` | the same |
  | Favourite, or Not a favourite | `favourite` | |
  | Archive, or Bring back | `archive` | with Undo |
  | All projects | `all` | the page Projects, with this one in view |
  | Remove | `remove` | PROJECT-PAGE-01 |

  At "General chat" in the header it has "Make it a project" (PROJECT-NEW-01), "Move to a project" (PROJECT-MOVE-01), "New General chat" and "All projects". While the chat is still a draft the first two are off with "Open a thread first."
- **States:** closed / open. An entry: on / off, with why.
- **Data:** the project's record (S4-95); the reasons of PANEL-TABS-01; today's button in the header, which opens the page and nothing else (`ui/src/App.jsx:5510`).
- **Rules:**
  - It is COMPONENT-MENU-01's menu. What cannot be done stands there off, with why: "This works in the desktop app." for the editor and the folder in a browser window, "This works for folders on this computer.", "This folder has no Git repository."
  - The first way to the page Projects from a thread is this menu's "All projects" (LEDGER-PROJ-21, restated: the name in the header is a button that opens a menu, and shows that it does).
  - In the header it is about the project of the thread, also when that is removed: then it has "Add it again" in place of what needs the project, which brings it back as Removed lately does, or, once the 30 days are over, adds its folder anew.
  - The entries that change something do it in place and leave the person where they are.
- **Checks:**
  - a. Given a thread of parser, when its project's name is pressed, then the menu opens with the keyboard on New thread, and Escape gives it back to the name.
  - b. Given a browser window, then Open in and Show in folder are off with their reason.
  - c. Given "Only its threads", then the list shows parser's alone and says so, and the entry reads "All threads".
  - d. Given a General chat, then the menu has its four entries and no other.
  - e. Given an action that runs, then the menu has Stop at it, and the header's button shows the same.
- **Test hooks:** `data-tb="project.menu"` with `data-tb-project` and `data-tb-from="header|list|page"`; `data-tb="project.menuItem"` with `data-tb-action`, for a General chat `makeProject|moveTo|newGeneral|all`; `data-tb="project.runItem"` with `data-tb-script` and TERMINAL-ACTIONS-01's `data-tb-state="idle|starting|runs|stopping|failed"`.
- **Sources:** `ui/src/App.jsx:5510`; `ui/src/components/ProjectsPage.jsx:636-700`; COMPONENT-MENU-01; LEDGER-PROJ-21, LEDGER-THREAD-106.

## Adding, making and cloning

### PROJECT-ADD-01 A folder becomes a project

- **Milestone:** M4.
- **What the person sees:** a folder that is there becomes a project in one step, from wherever they are:

  | Way | Where |
  |---|---|
  | "Open a folder" | the start screen's picker, the page Projects, the palette (`openFolder`): the system's folder dialog, several folders at once on Projects; in a browser window a field for the path |
  | A folder pulled in from the file manager | dropped on the list of threads or on the page Projects: "Drop it to make it a project" stands over the place while it is there. On the message box it goes into the message instead (COMPOSER-PATH-01) |
  | A folder inside a WSL system | the same dialog: under "Linux" in Windows' own list of places, or typed as `\\wsl.localhost\Ubuntu\home\ada\app` |
  | A folder in a WSL system or on a linked computer | "In another environment", in the picker and on Projects: every WSL system of this computer, set up here or not, and every linked computer (PROJECT-ENV-01), then the folders of the picked one, one by one, from the folder that opens first there, with a field for the path |

  The project then stands picked on the start screen, with the message box ready. On the page Projects its row stands first and is opened. What the folder is says itself in one line under the picker or in the opened project, and only where it matters:

  | `is` | It says | It offers |
  |---|---|---|
  | `inside` | It lies in the repository H:/work, so an agent's Git works on all of that. | Open H:/work instead |
  | `worktree` | It is a worktree of parser. | Open parser instead |
  | `several` | It holds 3 repositories. | Choose which ones count (PROJECT-REPOS-01) |
  | `none` | It has no Git repository, so nothing can be put back. | Start with Git (GIT-NONE-01) |
  | `whole` | It is a whole drive, or your home folder: agents would work in all of it. | Pick another folder |

  A folder that is a project already is shown, not added again. An archived one comes back, and so does one that was removed in the last 30 days, with all it had (PROJECT-PAGE-01).

  **None at all** is a choice of its own: "General chat" in the same picker, for planning, questions and writing (LAYOUT-START-01). What was written stays when the pick changes.
- **States:** picking / looking at it ("Looking at parser", from 200 ms on) / added / there already / refused, with why, the words still in the field. A drop: over the list / over a place that takes none / taken / refused. Folders of another system: reading / listed / not reached, with why and Retry.
- **Data:** the desktop's dialog, one folder at a time (`workspace:pickDirectory`, `desktop/main.mjs:1023-1026`); a folder added (`POST /api/projects`, S3-81's `check`; `touchProject`, `src/trebell-state.mjs:450-460`); the WSL systems (`listedWslDistros`, `src/environment-manager.mjs:204-207`). Today a folder of a WSL system needs an environment first, whose working directory is typed, once for each folder (`ui/src/components/EnvironmentsPage.jsx:147-151`; `ui/src/components/ProjectsPage.jsx:361-363`).

  S4-96:

  ```
  → POST /api/projects {"do":"open","paths":["H:/work/parser"],"environmentId":null}
  ← {"opened":[{"project":{"id":"pr-3","name":"parser"},"new":true,"is":"repository","top":"H:/work/parser","of":null}],"failed":[]}
  → POST /api/projects {"do":"open","paths":["\\\\wsl.localhost\\Ubuntu\\home\\ada\\app"],"environmentId":null}
  ← {"opened":[{"project":{"id":"pr-8","name":"app","path":"/home/ada/app","environmentId":"env-2"},"new":true,"is":"repository","top":"/home/ada/app","of":null}],"failed":[],"environment":{"id":"env-2","name":"Ubuntu","new":true}}
  ← {"opened":[],"failed":[{"path":"H:/work/gone","code":"no-folder"}]}
  → GET /api/projects?as=folders&environmentId=env-5&path=/srv
  ← {"path":"/srv","up":"/","folders":[{"name":"api","is":"repository"},{"name":"data","is":"none"}],"more":0}
  ```

  `is` is `repository` (the folder is its top) or a value of the table, `none` also for a folder in a repository that keeps nothing of it (`inside` in GIT-NONE-01); `top` is the repository's own folder and `of` the project a worktree belongs to. `code` is `no-folder`, `no-access`, `not-reached`, `docker` or `off`. An address that begins with `\\wsl.localhost\` or `\\wsl$\`, in either slash, is a folder of that system: the server finds its environment by the name of the system, whatever its letters' case, makes one where there is none, and adds the project there with its path inside. Folders of another system come 200 at a time, those whose name begins with a dot last. Several folders at once come from `trebellDesktop.pickDirectory({"several":true})` (S4-138), the place of a dropped one from `trebellDesktop.files.place` (S4-121; both DESKTOP-FILES-01).
- **Rules:**
  - Nothing is written into the folder, and nothing of it runs. What its `trebell.json` offers waits for a press (PROJECT-ACTIONS-01).
  - A drop of several folders adds each; files among them go nowhere, and a line says "Files can go into a message." A file dropped on a row goes into that thread's message (COMPOSER-ATTACH-01), and a folder dropped on the list is always a project. In a browser window a folder cannot be dropped: "This works in the desktop app."
  - The first folder of a WSL system says once "It runs in Ubuntu, with the programs installed there.", with "See Ubuntu", which opens it on the page Environments. One whose environment is switched off offers "Switch Ubuntu on". Docker Desktop's own system is refused: "This system is Docker Desktop's own. Agents do not run there." (LEDGER-PROJ-27).
  - A folder is the same whatever its slashes, a slash at its end and, on Windows and macOS, its letters' case. A link counts as the folder it leads to only for finding one that is there already.
  - A folder that cannot be read says so and is not added: "Windows does not let you open this folder." One on a drive that is not there says "There is no folder at this path." (`start.path.none`).
  - A name comes from the folder, and stays free to change (PROJECT-LOOK-01).
  - Two quick picks add both. Of one folder picked twice, one project is made.
  - The folder list of another system is one stop for Tab: Enter goes in, ArrowLeft or Backspace goes up, and "Open this one" takes the folder that is shown.
- **Checks:**
  - a. Given `H:/work/parser` pulled from the file manager onto the list, then the start screen shows with parser picked and the keyboard in the message box, and one project was made; dropped a second time, then the same one shows.
  - b. Given `\\wsl.localhost\Ubuntu\home\ada\app` picked in the dialog and no environment for Ubuntu, then one is made, the project's path is `/home/ada/app`, and a turn there works in Ubuntu; given `\\wsl$\ubuntu\home\ada\app` after that, then no second one is made.
  - c. Given `H:/work/parser/src` picked, a folder of the repository above it, then it is added with the line and "Open H:/work/parser instead", whose press leaves one project.
  - d. Given a path typed that is a file, then the field says that there is no folder at this path, and nothing was added.
  - e. Given a linked computer and `/srv` opened, then its folders are listed, "Open this one" at `/srv/api` adds it there, and with the computer switched off the list says that it was not reached, with Retry.
  - f. Given words typed on the start screen, when the pick changes from parser to General chat and back, then they are still there.
  - g. Given a folder with a `trebell.json` that names an action for new worktrees, then nothing of it ran after it was added.
- **Test hooks:** `data-tb="project.drop"` with `data-tb-state="over|off"`; `data-tb="start.openFolder"`, `data-tb="start.path"`; `data-tb="project.is"` with `data-tb-is` and `data-tb="project.isInstead"`; `data-tb="project.elsewhere"` with `data-tb-environment`; `data-tb="project.folder"` with `data-tb-path`; `data-tb="project.folderTake"`; `data-tb="project.addFailed"` with `data-tb-code`; the e2e bridge stub gives the dialog's answer and a dropped folder's place; schemas `openedProjects`, `foldersResult`.
- **Sources:** `desktop/main.mjs:1023-1026`; `ui/src/components/ProjectsPage.jsx:356-369`; `ui-next/src/screens/ProjectPicker.tsx:50-90`; `src/environment-manager.mjs:201-209`; `src/gui-server.mjs:740-751`, `:2981-2997`; LAYOUT-START-01; WELCOME-PROJECTS-01; LEDGER-PROJ-27.

### PROJECT-NEW-01 A project from a name, and a General chat that becomes one

- **Milestone:** M4.
- **What the person sees:** "New project" opens a small form: its name; where, the folder it is made in, which begins with the one used last (`cloneInto`, PROJECT-CLONE-01) and is empty the first time; "With a Git repository and a first commit", ticked; and "Put it on GitHub too, private", not ticked, with the hosts that are signed in and whose it is (GIT-PUBLISH-01). Under the name stands what will be there: "H:/work/tide-clock". "Make it" makes the folder, starts Git in it, writes a `README.md` with the name and commits it, and puts it online where that was ticked. The start screen then shows with it picked.

  **A General chat that has grown into real work** becomes a project: "Make it a project", in the menu at "General chat" in the header and in its thread's menu. The same form begins with the thread's title as the name, and has one line more, ticked: "Take along what this chat made, 5 files", which opens to the list. The thread goes on in the new folder, and one line in it says so: "Goes on in tide-clock." (PROJECT-MOVE-01).
- **States:** the form / a name that cannot be a folder's, or is taken there, said at its field / making: "Making the folder", "Starting Git", "Making the repository on GitHub", "Pushing", "Bringing 5 files along" / made / made without its first commit, with why / made here and not on the host, with why and Retry / could not be made, with why, nothing left behind.
- **Data:** today a project is a folder that exists or a clone, all General chats of a system share one folder (`ensureGeneralWorkspace`, `src/gui-server.mjs:1140-1160`), and a repository is started by its own action (`initializeRepository`, `src/git-service.mjs:479-482`).

  S4-96, a job of the kind `project.make`:

  ```
  → POST /api/projects {"job":true,"do":"make","name":"Tide clock","parent":"H:/work","environmentId":null,"git":true,"publish":{"host":"github","owner":"ada","visibility":"private"},"thread":null}
  ← 202 {"job":{"id":"job-170","kind":"project.make","target":{"path":"H:/work/tide-clock","environmentId":null},"state":"running","step":"Making the folder","canCancel":true}}
  ← … "result":{"project":{"id":"pr-12","name":"Tide clock","path":"H:/work/tide-clock"},"commit":"51c0…","published":{"url":"https://github.com/ada/tide-clock","error":null}}
  → GET /api/projects?as=made&threadId=th-77
  ← {"files":[{"path":"plan.md","size":2140,"also":[]},{"path":"tides.csv","size":88000,"also":["th-60"]}]}
  ```

  The folder's name is the project's, in small letters, blanks as dashes, without what a file system refuses; the project keeps the name as typed. `code` of a failure: `no-name`, `exists`, `no-access`, `git`, `host`. For a General chat `thread` is `{"id":"th-77","files":["plan.md","tides.csv"]}`; the files it made are those its steps wrote (WIRE-CHANGES-01), read from its record, that are still in the shared folder.
- **Rules:**
  - A folder that is there and empty is used; one that holds anything is refused with "There is a folder of this name already.", and "Open it as a project".
  - What fails after the folder stands takes the folder with it while nothing but Trebell Code wrote there and no file of a chat is in it. A first commit that Git refuses, since it has no name and address to put on it, takes nothing away: the project is there with its repository, and the line says why in Git's words (GIT-COMMIT-01). With the host ticked its repository is made there all the same, empty, and the line says "Make the first commit, then push it." too (GIT-PUBLISH-01). A repository that was made on the host stays, and the line says so (GIT-PUBLISH-01).
  - The tick for the host needs the one for Git. It is the question about going online: it is never ticked by itself, its words say private, and no second one follows it. The project is private unless the person picks otherwise in GIT-PUBLISH-01's own dialog later.
  - Files that come along are moved; one that another chat wrote too (`also`) is copied, and stays. It is the last step: they are written into the new folder first and leave the shared one once all of them stand there, so neither a failure nor an end of Trebell Code in between loses one. They stand there as new files that are not committed, to be looked at in Diff, and none of them goes online by itself. The chat's earlier messages, pictures and attachments stay in the thread as they are.
  - A turn that runs is waited for: "Moves once this turn is done."
  - General chats go on sharing one folder until then, so nothing changes in what a harness, Trebell Native among them, is told of it.
  - In a WSL system or on a linked computer it is made there; `git` and the host's program are that system's.
  - Undo is not offered for a folder that was made: "Remove" on Projects takes the project off, and the folder is the person's.
- **Checks:**
  - a. Given "Tide clock" in `H:/work`, then `H:/work/tide-clock` has a repository with one commit that holds `README.md`, the start screen shows it picked, and a first message can go into a worktree at once.
  - b. Given GitHub ticked and its program signed in, then the repository there is private and has the commit; given the host refusing it, then the project is there all the same, and the line says why, with Retry.
  - c. Given `H:/work/tide-clock` there with files, then the field says so, nothing was written, and the name is still there.
  - d. Given a General chat that wrote `plan.md` and `tides.csv`, the second also written by another chat, when it is made a project with the tick, then the new folder has both, the shared folder the second alone, the thread's next turn works in the new one, and its first messages are there.
  - e. Given Cancel while it pushes, then the folder and its commit are there and the line says what stayed.
  - f. Given a chat's files and GitHub ticked, then the repository there has the `README.md` alone, and Diff shows the files as new; given Trebell Code ended while they came along, then each is in one of the two folders at least, and the thread works where its record says.
  - g. Given a Git without a name and an address, then the project is there without a commit, and the line has Git's words.
- **Test hooks:** `data-tb="project.make"` with `data-tb-from="new|chat"` and `data-tb-state="form|running|failed"`; `data-tb="project.makeField"` with `data-tb-field="name|parent|git|host|owner|files"`; `data-tb="project.makePath"`; `data-tb="job"` with `data-tb-job="project.make"`; schema `madeFiles`.
- **Sources:** `src/gui-server.mjs:1140-1160`, `:2623-2631`; `src/git-service.mjs:479-482`; `src/source-control-service.mjs:1129-1167`; `ui/src/components/ProjectsPage.jsx:287-293`; GIT-PUBLISH-01; LEDGER-PROJ-17.

### PROJECT-CLONE-01 Cloning

- **Milestone:** M4.
- **What the person sees:** "Clone a repository" opens a form with one field, "Address, or owner and name", and where it goes. As soon as the field holds something that can be read, a card under it says what it is, so that the person sees that it is the right one: "acme/parser on GitHub, private", its description, its main branch and its size, or "Not found for ada."

  - **Anything copied from a browser is enough:** the page of the repository, of a branch, a file, a commit or a pull request, on every host Trebell Code knows. The card names what else it holds, "The branch fix-offsets" or "#42 Fix the parser's offsets", and the clone opens there at its end.
  - **By name:** `acme/parser` is looked for on the hosts that are signed in, the person's own repositories first; from two letters on the field offers those that match.
  - **Where:** "In H:/work", a folder picked once and kept, and "In tidy folders, by host and owner", a tick that is kept too: `H:/work/github.com/acme/parser`. The whole path stands under it.

  "Clone it" starts at once and lets the person go on: the project is picked on the start screen, a message waits for the clone, and the row on Projects, a notice over the message box and the picker all say how far it is, "Cloning parser, 42%", with Cancel. A clone that failed or was stopped says why and has Retry.

  When the host refuses one way in, Trebell Code takes the other by itself and says so: "GitHub refused this computer's SSH key, so it is cloned over HTTPS."
- **States:** the field: empty / being looked at / known, with its card / not found, with the account that asked / no host answered, so it is cloned as typed. The clone: waits for a folder / running, with its step and share / trying the other way in / stopping / stopped / failed, with why / done / done, and the branch or the pull request could not be opened, with why.
- **Data:** the clone as it runs today, into a folder beside the place, moved there at its end (`CloneJobService`, `src/clone-job-service.mjs:56-197`; its progress, `parseCloneProgress`, `:40-54`); the address goes to Git as it was typed and the folder is named after its last part (`:18-22`; `ui/src/components/ProjectsPage.jsx:388`); the parent is asked for each time (`:386`); a clone Trebell Code's end cut off is told as that (`recoverInterrupted`, `src/clone-job-service.mjs:185-191`).

  S4-97:

  ```
  → GET /api/projects?as=clone&what=https%3A%2F%2Fgithub.com%2Facme%2Fparser%2Fpull%2F42&environmentId=
  ← {"known":true,"host":"github","server":"github.com","repository":"acme/parser","private":true,"about":"A small parser","main":"main","size":4200000,
     "urls":{"https":"https://github.com/acme/parser.git","ssh":"git@github.com:acme/parser.git"},"first":"ssh","then":{"kind":"pull","number":42,"title":"Fix the parser's offsets"},
     "folder":"parser","there":null,"as":"ada"}
  → GET /api/projects?as=clone&q=pars
  ← {"repositories":[{"host":"github","repository":"ada/parser","private":false},{"host":"github","repository":"acme/parser","private":true}],"failed":[]}
  → POST /api/projects {"job":true,"do":"clone","url":"https://github.com/acme/parser.git","other":"git@github.com:acme/parser.git","path":"H:/work/github.com/acme/parser","environmentId":null,"then":{"kind":"pull","number":42}}
  ← 202 {"job":{"id":"job-180","kind":"project.clone","target":{"path":"H:/work/github.com/acme/parser","environmentId":null},"state":"running","step":"Receiving objects","percent":42,"said":"Receiving objects:  42% (88/210)","canCancel":true},"project":{"id":"pr-13","name":"parser"}}
  ← … "result":{"project":{"id":"pr-13"},"way":"https","fellBack":"ssh","opened":{"branch":"fix-offsets"}}
  ```

  The project is there from the first answer on, with `clone` in its record, so it can be picked and shows in every window; Retry is the same request once more, which takes the project that is there. `first` is the way this computer uses for that host already (GIT-PUBLISH-01's `reach`). `there` names a project or a folder that stands at the place. The other way in is tried when Git says that it was not let in or found nobody there: `Permission denied`, `Host key verification failed`, `could not read Username`, `Authentication failed`, a repository not found, or no answer on SSH's port within 20 seconds. `then` is a branch, a file, a commit or a pull request; the branch is switched to, a pull request offers "Try #42" (GIT-TRY-01), a file opens in Files, a commit in Git (GIT-HISTORY-01). The parent and the tick are kept in `cloneInto`. `code` of a failure: `not-found`, `refused` with `ways`, `exists`, `no-room`, `no-access`, `away`, `cut-off`, else null with Git's own words. The routes of today (`/api/clone-jobs`) stay for the classic, on the same service.
- **Rules:**
  - The card asks the host's own program or the server's page, never with a password typed here. An address may hold one: it is used for this clone alone and is kept, logged and shown nowhere (`persistentCloneUrl`, `src/clone-job-service.mjs:23-31`), so Retry after a restart opens the form for it.
  - An address no host is known for is cloned as typed, without a card: any address Git takes works, a folder of this computer too.
  - Without a folder to put it in, "Clone it" says "Pick a folder for it first." at the field, puts the keyboard there and sends nothing (LEDGER-PROJ-10). The same place taken says "There is a folder named parser in H:/work already.", with "Open it" where it is a clone of the same repository.
  - A clone never writes over anything. What came in stands beside the place until it is whole, and Cancel and a failure take it away.
  - Cancel ends it with all it started, within seconds: the line reads "Cancelling", then "The clone of parser was stopped.", never a share that stands still; one press sends one request, and so does Try again (LEDGER-PROJ-11). A clone has no time limit (GIT-RUN-01's line says when nothing was heard).
  - The notice over the message box is one of LAYOUT-NOTICES-01's lane, so the conversation begins under it and its buttons answer the mouse (LEDGER-PROJ-12). A message that waits is the submission's step `clone` (WIRE-SUBMIT-02); a clone that fails gives it back (`clone-failed`).
  - What is known of a clone stays when it cannot be read again, with the time (LEDGER-PROJ-19). Trebell Code closed meanwhile, the row says "Trebell Code was closed while it cloned.", with Retry.
  - Both ways refused, both reasons stand there, and "GitHub accounts" where the account may not see it (CONNECT-GITHUB-01).
  - "Clone it" at a pull request whose repository is no project here opens this form with its address (GIT-PULL-01).
  - In a WSL system or on a linked computer it clones there, with that system's Git and sign-ins, into a folder of that system.
- **Checks:**
  - a. Given `https://github.com/acme/parser/blob/fix-offsets/src/a.js#L10` pasted, then the card names acme/parser and the branch, the folder is `parser`, and at its end the project is on `fix-offsets` with `src/a.js` open.
  - b. Given a GitLab merge request, a Bitbucket source page, an Azure DevOps `_git` page, a Forgejo branch, `git@…`, and `ssh://git@host:2222/acme/parser.git`, then each names its repository.
  - c. Given SSH tried first and refused with "Permission denied (publickey)", then it goes on over HTTPS, the project's remote is that address, and the line says why; given both refused, then both reasons stand, and nothing is left in the folder.
  - d. Given `acme/parser` typed and two hosts signed in that each have one, then both are offered by their host.
  - e. Given the tick for tidy folders, then the next clone's path has host and owner, also after a restart.
  - f. Given a clone at 42% and Cancel pressed twice, then one request leaves, no process of it is left within 5 s, no folder of it is there, and Retry clones it anew.
  - g. Given a message sent while it clones, then its working line says that it waits, and the turn starts once the clone is done.
  - h. Given no folder picked, then the field says so and no request leaves.
  - i. Given an address with a password in it, then neither the project, the notice, the log nor an answer of the server holds it.
- **Test hooks:** `data-tb="project.clone"` with `data-tb-state="empty|looking|known|not-found|unknown"`; `data-tb="project.cloneField"`, `data-tb="project.cloneMatch"` with `data-tb-repository`, `data-tb="project.cloneCard"` with `data-tb-then="branch|file|commit|pull|none"`; `data-tb="project.cloneInto"`, `data-tb="project.cloneTidy"` with `aria-checked`, `data-tb="project.clonePath"`; `data-tb="project.cloneStart"`; `data-tb="project.cloning"` with `data-tb-percent`; `data-tb="project.cloneAgain"`; `data-tb="notice"` with `data-tb-kind="clone"`; `data-tb="job"` with `data-tb-job="project.clone"`; schemas `cloneTarget`, `repositoriesFound`.
- **Sources:** `src/clone-job-service.mjs:1-197`; `ui/src/components/ProjectsPage.jsx:371-409`, `:633`, `:640`; `ui/src/App.jsx:5485`, `:5576`; `src/gui-server.mjs:3022-3046`; `src/pr-link-utils.mjs:6-32`; GIT-HOST-01; LAYOUT-NOTICES-01; LEDGER-PROJ-6, LEDGER-PROJ-10 to LEDGER-PROJ-12, LEDGER-PROJ-19.

## What belongs to a project

### PROJECT-LOOK-01 The name and the icon

- **Milestone:** M4.
- **What the person sees:** a project's icon stands before its name wherever it is named with room for one: the page Projects, the start screen's picker, the header, the head of its threads, the palette. As it comes it is the one its own website or app uses, found in its files. Where there is none it is one or two letters of the name on a colour of its own.

  A press on the icon in the opened project shows what it can be, each with how it will look:

  | Choice | Is |
  |---|---|
  | As it came | the icon that was found, with where it lies, "From public/favicon.svg"; where none was, the letters of the name |
  | Letters | one or two of the person's own, to begin with those of the name, on one of eight colours or any other |
  | An emoji | one sign, on a colour |
  | A picture | a file: PNG, JPEG, WebP or GIF, up to 1.4 MB, or a picture picked in the project |

  A press on the name makes it a field. Enter, and leaving the field, save it; Escape puts the saved one back. An emptied field gets the saved name back and says "A project needs a name, so the saved one is back."
- **States:** the icon: found / picked / letters, while it is looked for and when there is none. The name: shown / being changed / saving / refused, with why under it.
- **Data:** the icon as it is kept today: null, or `{"kind","value","color"}`, `kind` one of `emoji`, `monogram`, `image` (`src/trebell-state.mjs:488-499`; `acceptedIconImage`, `:92-93`); the letters and their colour (`autoMonogram`, `autoColor`, `ui/src/components/ProjectsPage.jsx:75-86`); their ink (`inkOn`, `ui/src/theme-utils.js`).

  S4-98: with the icon null the server looks for one as a project is added, and again once a day when it is shown, and answers it in the record as `{"kind":"found","from":"public/favicon.svg","version":"9f2c"}`, without writing it into the project. The window draws `GET /api/projects/icon?id=pr-3&v=9f2c`. It looks, in this order, and takes the first that is there, 512 KB at most:

  - what `index.html` names (`<link rel="icon">`), in the top folder, `public/`, `static/`, `app/` and `src/`;
  - `favicon.svg`, `.png` and `.ico`, `icon.svg` and `.png`, `apple-icon.png` in those places and in `assets/`;
  - an app's own: `build/icon.png`, `resources/icon.png`, `src-tauri/icons/icon.png`, the largest of `AppIcon.appiconset`, Android's `mipmap-xxxhdpi/ic_launcher.png`;
  - `logo.svg` and `logo.png` in the top folder and in `docs/`.

  In a repository of several apps the nearest to the top counts. In the classic such a project goes on showing its letters.

  In the record `icon` is that, or what the person picked, or null, which is drawn as the letters of the name: `{"kind":"monogram","value":"PQ","color":"#2f6fe0"}`, `{"kind":"emoji","value":"…","color":"#1b7a57"}`, and for a picture `{"kind":"image","version":"5d07"}`, whose bytes come by the address above, so that no list carries them. Letters of any script are taken, where today all but `a` to `z` and the digits are dropped (`src/trebell-state.mjs:495`). It is set with `"do":"set"` and `fields` `{"icon":{…}}` in the kept form, a picture with its `value` as a `data:` address, or `{"icon":null}` for As it came.
- **Rules:**
  - A found icon is a picture and nothing else: it comes with its own type and no other, an SVG is drawn as a picture, so nothing in it runs and nothing is loaded from elsewhere.
  - A file that is not one of the four kinds, or that cannot be drawn, is refused by its name, "Could not use notes.bmp as the icon. Pick a PNG, JPEG, WebP or GIF picture.", one over 1.4 MB with that limit, and the icon stays (LEDGER-PROJ-32).
  - The colour of the letters is made from the name and stays while the name does. On any colour the letters are black or white, whichever reads better, 4.5:1 at least.
  - A name on its way is sent once, though Enter and leaving the field both ask for it. Until the answer is there it counts as the saved one, so Escape and an emptied field keep it (LEDGER-PROJ-14, LEDGER-PROJ-15).
  - A name is 80 letters at most, may be another project's too, and changes neither the folder nor what an agent is told.
  - In a list the icon is not read out: the name says it.
- **Checks:**
  - a. Given a project with `public/favicon.svg`, then the page, the picker and the header show it; given that file deleted, then the letters stand there after the next look.
  - b. Given an SVG with a script and a link to another server in it, then it is drawn, nothing of it runs and no request leaves.
  - c. Given `icon.bmp` picked, then it is refused by its name and the old icon stays; given a PNG, then every place shows it, also after a restart, and so does the classic.
  - d. Given "p" and "q" typed as letters on a light yellow, then they read "PQ" in black; given "я", then "Я" stands there.
  - e. Given Enter in the name and the field left at once, then one request leaves; given the field emptied, then the saved name is back with the sentence.
- **Test hooks:** `data-tb="project.icon"` with `data-tb-kind="found|letters|emoji|picture"`; `data-tb="project.iconPick"` with `data-tb="project.iconChoice"` and `data-tb-value="asItCame|letters|emoji|picture"`; `data-tb="project.iconColour"` with `data-tb-colour`; `data-tb="project.name"`, `data-tb="project.nameField"`, `data-tb="project.nameNote"`; `data-tb="project.failed"` with `data-tb-field="name|icon"`.
- **Sources:** `ui/src/components/ProjectsPage.jsx:75-99`, `:295-308`, `:600-610`, `:648-656`; `src/trebell-state.mjs:92-93`, `:452-453`, `:488-499`; HARNESS-PROFILE-01; LEDGER-PROJ-14, LEDGER-PROJ-15, LEDGER-PROJ-32, LEDGER-PROJ-62, LEDGER-PROJ-63.

### PROJECT-ACTIONS-01 A project's actions

- **Milestone:** M4.
- **What the person sees:** a command of the project under a name: "Dev server", "Tests", "Set up". They stand in the opened project, one row each: name, the first line of its command, what it does by itself, and Run, or Stop while it runs. The first one is the header's button (TERMINAL-ACTIONS-01); the arrows and pulling put another one first. "New action" opens a form in the list, and a press on a row the same for that one:

  | Field | Holds | As it comes |
  |---|---|---|
  | Name | 80 letters | "Action 3" when it is left empty |
  | Command | one or several lines, 8,000 letters | |
  | Its page | the address it serves, with "Show it when the action runs" | none, off |
  | Runs by itself | "In a new worktree", with "The agent waits for it"; "When its thread is settled or archived" | none |
  | Ends by itself | "When its thread is settled or archived" | off |

  Save takes one press; the form of a new action then closes, and the row stands. Delete asks: "Delete the action “Tests”?", "Its command and settings are lost.", with Delete and Cancel.

  **Offered by the project.** Above the list stands what the project's own files offer and is no action yet: "package.json and trebell.json offer 9 commands", which opens to them, each with its command, where it is from and "Bring it in", and "Bring in all". Nothing of them runs before the person brought it in. The first one brought in is the header's when there was none. `trebell.json` can also say where new threads work and which submodules a worktree gets: "trebell.json asks for a worktree for each new thread.", with "Use that", as long as the project does it otherwise.
- **States:** none: "Commands you run often, such as a web server, tests or a set-up, can stand here and run with one press." / listed / a form open / saving / refused, with why at the form / an offer to bring in / an action running, with since when / one whose last run failed, with its code.
- **Data:** the actions as they are kept (`scripts`, `src/trebell-state.mjs:500-509`; 30 at most; `preferredScriptId`, `:510-511`); what the files offer (`projectActionSuggestions`, `src/gui-server.mjs:632-672`, `GET /api/project-actions/suggestions`); running and ending one (`/api/project-script/run`, `/runs`, `/stop`, `:3118-3160`; `createProjectActionSession`, `:880-892`).

  S4-99. One action is saved at a time, so that two windows never write over each other's list; the classic goes on saving all of them:

  ```
  → POST /api/projects {"id":"pr-3","do":"action","action":{"id":null,"name":"Dev server","command":"npm run dev","page":"http://localhost:5173","showPage":true,"runs":["worktree"],"waits":false,"ends":["putAway"],"from":null}}
  ← {"action":{"id":"ac-4","name":"Dev server"},"project":{"id":"pr-3","actions":5}}
  → POST /api/projects {"id":"pr-3","do":"actionPlace","action":"ac-4","before":"ac-1"}
  → POST /api/projects {"id":"pr-3","do":"actionDelete","action":"ac-4"}
  → GET /api/projects?as=one&id=pr-3
  ← {"project":{"id":"pr-3","actionList":[{"id":"ac-4","name":"Dev server","command":"npm run dev","run":{"state":"runs","terminal":"tm-3","sinceMs":1766550000000,"code":null}}],"hookList":[],"offered":{"files":["package.json","trebell.json"],"actions":[{"name":"test","command":"pnpm run test","from":"package.json"}],"workspace":"worktree","submodules":null,"unread":[]}}}
  ```

  `page`, `showPage`, `runs` with `worktree`, and `waits` are today's `previewUrl`, `autoOpenPreview`, `runOnWorktreeCreate` and `waitForSetup`; `putAway` in `runs` and in `ends` is new. `from` names the file an action was brought in from. A classic window that saves its whole list knows none of these three, so the server keeps them for each action that it finds again by its ID. `run` is null, or how its last run in the project's own folder stands, in the states of TERMINAL-ACTIONS-01; its runs in other folders are terminals of the kind `action` (TERMINAL-DRAWER-01), which the row reads too, so that Run here and in the header say the same. A window that shows the project reads it again when `trebell/projects/changed` names it.

  In `trebell.json` an entry of `actions` has `label`, `run`, `preview`, `openPreview` and `onNewWorktree` (`wait` or `start`), as today, and from now on `run` may be a list of lines and `onPutAway` is `run` or `stop`; `workspace` and `submodules` are read as today.

  **Several lines** run one after the other in one shell and one folder, so that a `cd` or a variable holds for the lines after it, and the first that fails ends the action: "Line 2 ended with 1." On macOS and Linux the shell gets all of them with `set -e` in front. On Windows they go into a batch file of Trebell Code's own, in which a line that calls another batch file, as `npm` is one, comes back from it (`call`), and which is deleted afterwards; today only the first line runs there, and nothing says so (`commandShellSpec`, `src/gui-server.mjs:613-617`). A command of one line runs as today, byte for byte.
- **Rules:**
  - An action runs in the folder of the thread it was started in, its worktree where it has one, else in the project's own, in the project's environment. `TREBELL_PROJECT` names the project's own folder to it, for what is not in Git (WORKTREE-SETUP-01).
  - **In a new worktree** the first action that has it runs, as its set-up (WORKTREE-SETUP-01). One that is picked there takes the tick from the one that had it, and says so.
  - **When its thread is settled or archived,** by a press or by a rule, an action that has it runs in that thread's folder, once no agent, no terminal and no other action works in that folder; it waits for that for an hour at most, and not at all once the thread came back. An action that ends then is ended with all it started, when it was started in that thread and no other thread that is not put away works in that folder. The toast says so under its words, a line for each: "Dev server ended", "Clear the build runs". Undo brings the thread back and starts what ended; what ran has run. Snoozing does neither, since the thread comes back.
  - What runs by itself shows no terminal and takes no keyboard. It stands in the drawer under its name, on the page Running, and where it serves a page in Browser under The project (AGENTS-BACKGROUND-01, BROWSER-SERVERS-01); a failure is told once, by the small notice that leads to its terminal.
  - "Open its page" (`browser.servers.openPage`) stands at an action that has one, and its page shows by itself once its server answers, where that is ticked (BROWSER-TAB-01).
  - A project has up to 30 actions; then New action and Bring it in are off with "There are 30 of them already." (today a longer list is cut without a word).
  - A failure of Run, of a save or of a deletion stands at that action and not at the end of the list (LEDGER-PROJ-33).
  - Save pressed again while it saves sends nothing. What was typed after the press stays in the form and is saved with the next one; the form of the same action opened again meanwhile takes what was saved; the words of a form that was left wait (LEDGER-PROJ-34, LEDGER-PROJ-35).
  - What `trebell.json` holds and Trebell Code does not read is named: "Nothing in trebell.json that Trebell Code reads. It reads actions, workspace and submodules." (LEDGER-PROJ-25). An offer is left out while an action of that name or that command is there (LEDGER-PROJ-57). An action whose file has another command now says "trebell.json has another command for it now.", with "Look at both" and "Take the new one", which has Undo; until that press the old one runs.
  - "Make it a project action" in Log's map opens the form with the command in it (PANEL-MAP-01).
  - Each action is a command that can have a key, `script.<id>.run`, in its own project (SETTINGS-KEYS-01).
  - Keys: the list is one stop; Enter opens a row, the next Tab is on Run, Delete asks. In the form Enter in Command starts a line, and Mod+Enter saves.
- **Checks:**
  - a. Given an action of three lines, `cd web`, `npm ci` and `npm run build`, on Windows, then all three run, the last two in `web`; given `npm ci` failing, then the third does not run and the action says which line ended with what.
  - b. Given a `trebell.json` with an action and a `package.json` with four scripts, one of them an action already, then four are offered; "Bring in all" adds them and the first is the header's; and nothing ran before that.
  - c. Given a `trebell.json` with keys Trebell Code does not read alone, then the sentence says so.
  - d. Given "Dev server" that ends with its thread, started in a worktree's thread, when that is settled, then the server and all it started have ended; given Undo, then it runs again; given another thread at work in that folder, then it goes on.
  - e. Given "Clear the build" that runs as its thread is settled while a terminal is busy in the folder, then it runs once that is idle, and not at all when the thread came back before.
  - f. Given Enter held on Save, then one action is saved; given the save refused, then the form has its words and why.
  - g. Given two windows that each save another action at once, then both are there; given a classic window that saves its list after that, then "Dev server" still ends with its thread.
  - h. Given Run refused for the twentieth of thirty actions, then the reason stands under that row, in view.
- **Test hooks:** `data-tb="project.action"` with `data-tb-script`, TERMINAL-ACTIONS-01's `data-tb-state="idle|starting|runs|stopping|failed"`, `data-tb-first`, `data-tb-runs="worktree|putAway"` and `data-tb-ends`; `data-tb="project.actionRun"`, `data-tb="project.actionStop"`; `data-tb="project.actionForm"` with `data-tb-field="name|command|page|showPage|worktree|waits|runsAway|endsAway"`; `data-tb="project.actionSave"`; `data-tb="project.offered"` with `data-tb-count`, `data-tb="project.offer"` with `data-tb-from` and `data-tb="project.offerAll"`; `data-tb="project.fileAsks"` with `data-tb-value="workspace|submodules|nothing"`; `data-tb="project.actionChanged"`; `data-tb="dialog.deleteAction"`; schemas `projectOne`, `projectAction`.
- **Sources:** `ui/src/components/ProjectsPage.jsx:20-60`, `:482-598`, `:659-682`; `src/gui-server.mjs:609-672`, `:868-892`, `:3114-3160`, `:3279-3284`; `src/trebell-state.mjs:500-511`; TERMINAL-ACTIONS-01; WORKTREE-SETUP-01; COMPONENT-DIALOG-01; LEDGER-PROJ-25, LEDGER-PROJ-33 to LEDGER-PROJ-35, LEDGER-PROJ-38, LEDGER-PROJ-57.

### PROJECT-HOOKS-01 Commands that must pass

- **Milestone:** M4.
- **What the person sees:** under the actions stand the project's hooks: commands of the person's that must pass before something may happen. A row has the hook's name, when it runs, its command, a switch, and how its last run went. "New hook" opens a form:

  | Field | Holds | As it comes |
  |---|---|---|
  | Name | 120 letters | when it runs, in words |
  | When | "Before a turn's checks count as passed"; "Before Git changes something"; "After Git changed something" | the first |
  | For | with the last two: every one, or picked ones: Commit, Push, Pull, Pull request, Merge, Put online, New worktree | every one |
  | Command | one or several lines, as an action's | |
  | When it fails | before Git: "Stop it" or "Warn and go on"; the first always stops, the last always warns | Stop it |
  | Time | 1 to 300 seconds | 30 |

  While a hook runs, the action it holds says "Running the hooks", and behind it which one and what it prints, "Lint: 12 of 40 files" (GIT-RUN-01). One that stopped it says "Lint stopped the push.", with its last lines and "Add to the message", which hands them to the agent. Delete asks, as an action's does.
- **States:** none: "A command that must pass, such as a linter before each push, can stand here." / listed / a form open / saving / refused, with why at the form. A hook: on / off / runs / passed / failed, with its code / took too long.
- **Data:** the hooks as they are kept, 50 at most (`normalizeProjectHook`, `src/project-hooks.mjs:10-34`): `event` `verification.required`, `source-control.before` or `source-control.after`, `failureMode` `block` or `warn`, `timeoutMs`, `actions`, `enabled`; how they run (`runProjectHooks`, `:57-76`; `executeInstalledProjectHooks`, `src/gui-server.mjs:827-841`), before and after what a request to Trebell Code changes in Git (`tracedSourceControlMutation`, `:845-860`); those of a turn's checks (`verificationHookSteps`, `src/project-hooks.mjs:48-55`; GOAL-CHECKS-01). What a hook prints is thrown away today (`runLocalHookCommand`, `src/gui-server.mjs:620-630`).

  S4-99. `POST /api/projects` takes `"do":"hook"` with `hook`, `{"id","name","when","for","command","fails","seconds","on"}`, and `"do":"hookDelete"` with `hook`, its ID. `when` is `checks`, `before` or `after`, kept as today's three events, and `fails` is `stop` or `warn`, kept as `block` and `warn`. `hookList` of `as=one` has each hook so, with `last`, null or `{"state","code","atMs"}`, how its last run went, which is kept with the project. `for` is null for every one, or names of the table: `commit`, `push`, `pull`, `pull-request`, `merge`, `publish`, `worktree`, which are kept as the names the server gives its actions (`git.commit`, `push`, `git.pull` with `git.auto-pull`, a pull that goes by itself, `pr.create`, `pr.merge`, `publish`, `git.worktree-create`); a name kept there that is none of these stays and reads as it is. What a hook prints is the job's `said`, with the hook's name in front, and its `lines`, the last 40, in every environment; the job's `step` is "Running the hooks" for all of them (GIT-COMMIT-01).
- **Rules:**
  - They hold for what the person has Trebell Code do. An agent's own Git, in a command or with Trebell Native's tools, runs the repository's hooks alone, as today, and the part says so in one line.
  - A repository brings none of them: `trebell.json` cannot name a hook (LEDGER-PROJ-39). Git's own hooks of the repository run besides, as Git runs them.
  - Several hooks for one thing run one after the other; the first that stops it ends the row. A project has up to 50, and says so as for its actions.
  - One that takes longer than its time is ended with all it started and counts as failed: "Lint took longer than 30s." The time is held between 1 and 300 seconds: 0 and -5 are saved as 1, 999 as 300, and the field shows what was saved (LEDGER-PROJ-36).
  - None runs in the files of a pull request from a fork before the person's yes (GIT-TRY-01).
  - In a worktree the project's hooks hold, and run in the worktree. In a WSL system or on a linked computer they run there.
  - A save that lands after the page was left shows on the row when the person comes back, and one that failed meanwhile is told at its form, with the words still in it (LEDGER-PROJ-37). Save pressed again while it saves sends nothing.
  - Secrets are taken out of what a hook prints before anybody sees it (`redactSecretText`).
- **Checks:**
  - a. Given "Lint" before every push and a push with an error in it, then the push does not leave, the line says that Lint stopped it with its last lines, and "Add to the message" puts them into the box; given "Warn and go on", then the push leaves and the warning stays.
  - b. Given a hook for Commit alone, then a push runs none.
  - c. Given a Time of 0, then it is saved as 1; given 999, then as 300.
  - d. Given a hook that prints for a minute with a time of 120 seconds, then its newest line shows while it runs.
  - e. Given a hook's save that lands after Projects was left, then its row is there on coming back, without a press.
  - f. Given a project on a linked computer, then its hook runs there and what it prints is seen here.
  - g. Given a hook switched off, then it holds up nothing and stays in the list.
- **Test hooks:** `data-tb="project.hook"` with `data-tb-hook`, `data-tb-when="checks|before|after"`, `data-tb-state="idle|running|passed|failed|slow"` and `aria-checked`; `data-tb="project.hookForm"` with `data-tb-field="name|when|for|command|fails|seconds"`; `data-tb="project.hookSave"`; `data-tb="dialog.deleteHook"`; `data-tb="gitTab.refused"` with `data-tb-code="hook"`; schema `projectHook`.
- **Sources:** `src/project-hooks.mjs:1-76`; `src/gui-server.mjs:620-630`, `:822-860`; `ui/src/components/ProjectsPage.jsx:536-552`, `:683-699`; GIT-RUN-01; GOAL-CHECKS-01; LEDGER-PROJ-34 to LEDGER-PROJ-39.

## Threads and their folders

### PROJECT-MOVE-01 A thread goes on in another project

- **Milestone:** M4.
- **What the person sees:** "Move to", then "Another project", in the thread's menu, for a thread that began in the wrong place. The projects stand there as in every picker, favourites first, and "General chat". A press moves it: the thread keeps its conversation, its name, its model and its access level, stands with that project's threads, and works there from its next message on. One line in the conversation says so, "Goes on in docs.", and the toast "Moved to docs" has Undo.

  Files do not move. When the thread left some behind that are not committed, the toast says it: "3 files it changed stay in parser." A General chat can be moved into a project the same way, and with "Make it a project" into a new one, which takes its files along (PROJECT-NEW-01).
- **States:** at rest: moved at once, "Moving to docs" from 200 ms on / a turn runs: "Moves once this turn is done.", with Cancel, on its row and at the foot of the message box / asked first, where something its harness runs would end / moved / refused, with why, nothing changed.
- **Data:** a thread keeps the folder it began in today (`cwd`, given as it is made, `src/agent-relay.mjs:3488-3497`). S4-100:

  ```
  → POST /api/projects {"do":"moveThreads","threadIds":["th-41"],"to":"pr-9"}
  ← {"moved":[{"threadId":"th-41","left":{"files":3,"project":"parser"},"session":"new"}],"waiting":[],"failed":[],"undoId":"un-12"}
  ← {"moved":[],"waiting":["th-41"],"failed":[],"undoId":"un-13"}
  ← {"moved":[],"waiting":[],"failed":[{"threadId":"th-41","code":"harness-away","error":"Codex is not there in Ubuntu."}],"undoId":null}
  → POST /api/projects {"do":"moveThreads","undoId":"un-12"}
  ```

  `to` null makes it a General chat, in the folder General chats share. A thread in `waiting` moves by itself as its turn ends, whatever window is open; until then its record in the feed has `moves`, `{"to":{"id":"pr-9","name":"docs"},"undoId":"un-13"}`, so that every window says so, and Cancel sends that `undoId`. One that cannot be moved by then stays, with why in the small notice for another thread (DESKTOP-NOTIFY-01). `session` says how the harness goes on, `same` or `new`, as WORKTREE-MOVE-01 has it: Trebell Native and Codex take the new folder with the turn; every other harness is asked to go on with its session there, and where it cannot, a new one begins that is handed the messages. The line in the conversation is a `sessionHandoff` item with `to`, the project's name, and says a new session too; its `ended` names what was started since the question and ended with the move. `code` is `harness-away` (the harness is not in that project's environment, or is switched off there), `not-reached`, `gone` (the folder is not there), `archived` or `background-runs`, with `entries`, for what would end with the move. The same request with `"endBackground":true` ends it and moves.
- **Rules:**
  - A thread in a worktree leaves it: the worktree stays for its other threads and by its rules (WORKTREE-CLEAR-01). Its set-up does not run in the new place.
  - What goes by the project changes with it: the servers and skills it gets, the GitHub account, the actions and hooks. A task of the timetable that runs in this thread runs in the new folder. What the thread has of its own, its model, its access level, its profile, its links and its section, stays.
  - A checkpoint belongs to the folder it was made in: going back to a message from before the move offers the conversation alone (CHECKPOINT-BACK-01).
  - Into or out of another environment it goes the same way, and always with a new session, since a harness keeps its sessions on the system it runs on.
  - Its terminals stay where they are, and new ones start in the new folder. What runs in the background goes on and belongs to the thread, but for what ends with the harness's process, where that has to start anew for another folder, as Claude Code's does (Trebell Native's and Codex's never do). Then it asks first, as a change of the level does: "Claude Code starts anew for this, and 2 things it runs end.", with Cancel, which has the keyboard, and "Start anew" (AGENTS-BACKGROUND-01). A move that waits asks as it is picked, and what was started since is named in the line that says it moved. Undo starts none of it again.
  - Several threads picked move together, with one question and one Undo; the ones that could not are named (SIDEBAR-BULK-01).
  - Pulling a row onto another project's head in the list by project does the same (SIDEBAR-VIEW-01).
- **Checks:**
  - a. Given a Claude Code thread of parser moved to docs, then its next turn works in docs and knows what was said before, its row stands with docs' threads, and Undo brings it back; given three files of its own not committed, then the toast counts them and they are still in parser.
  - b. Given a turn that runs, then the move waits, Cancel calls it off, and after the turn it is done without a press.
  - c. Given a thread moved into a project in Ubuntu where its harness is not installed, then it is refused with that reason and works where it did.
  - d. Given a thread of a worktree moved out, then the worktree is still there with its branch.
  - e. Given a General chat moved into parser, then it stands under Active, and Git and Diff are on.
  - f. Given a message from before the move, then Edit from here says that the files stay as they are.
  - g. Given a Claude Code thread that left `npm run dev` running, when a project is picked, then the question names the harness and one thing, Cancel moves nothing, and "Start anew" moves the thread, whose program has ended; given a Trebell Native one, then no question comes and it runs on.
- **Test hooks:** `data-tb="project.moveTo"` with `data-tb-project`; `data-tb="project.moving"` with `data-tb-state="moving|waiting|refused"`; `data-tb="dialog.startAnew"` with `data-tb-for="move"` and `data-tb-count`; `data-tb="toast.undo"`; `data-tb="turn.item"` with `data-tb-kind="sessionHandoff"`; schema `movedThreads`.
- **Sources:** none in the classic; `src/agent-relay.mjs:1944-1956`, `:3488-3497`; `src/turn-start-params.mjs:120-132`; WORKTREE-MOVE-01; CONV-NOTICE-01; SIDEBAR-MENU-01.

### PROJECT-GONE-01 A folder that moved, or is gone

- **Milestone:** M4.
- **What the person sees:** when the folder a thread works in is not there any more, the thread opens and reads as ever, and says so where its folder would show: in the note line of the message box, in Files, Diff and Git, and at its project's row: "The folder H:/work/parser is not there." with three ways on:
  - **Look again,** for a drive that was not plugged in, or a folder that is back;
  - **It is somewhere else,** which opens the folder dialog. The project goes on in the folder picked, with all it has: "parser is now in H:/code/parser. 14 threads go on there. 3 worktrees go on there."
  - **Go on without it,** which makes this one thread a General chat (PROJECT-MOVE-01).

  Of a drive that is not there it says "The drive H: is not there." A worktree that is gone is WORKTREE-AGAIN-01's.

  A folder picked that is another repository is asked about once: "This is another repository, acme/other.", with "Use it all the same" and "Pick another".
- **States:** there / not there, since when, with which of the two sentences / looked at again / found elsewhere, being taken over ("Taking the folder over", from 200 ms on) / taken over, with Undo / not to be taken over, with why.
- **Data:** today a turn in a folder that is gone fails with what the harness says of it, and nothing in the list tells of it; only a worktree is made again (`src/worktree-cleanup.mjs:225-237`; `ui/src/App.jsx:3966-3969`). S4-100: the server looks as a thread or a project shows, as a turn is about to start and as the page Projects reads its rows. The project's record has `gone`, `{"why":"folder","sinceMs":1766460000000}`, `why` one of `folder`, `drive` and `no-access`, and the thread's `folder` in the feed `gone` with `by` `folder` (WIRE-FEED-03).

  ```
  → POST /api/projects {"id":"pr-3","do":"look"}
  ← {"project":{"id":"pr-3","path":"H:/work/parser","gone":{"why":"folder","sinceMs":1766460000000}}}
  → POST /api/projects {"id":"pr-3","do":"moved","to":"H:/code/parser","check":true}
  ← {"same":true,"threads":14,"worktrees":3,"inside":["pr-7"],"there":null}
  → POST /api/projects {"id":"pr-3","do":"moved","to":"H:/code/parser","inside":true}
  ← {"project":{"id":"pr-3","path":"H:/code/parser","gone":null},"threads":14,"worktrees":{"moved":3,"gone":0},"undo":{"id":"pr-3","do":"moved","to":"H:/work/parser"}}
  ```

  `look` reads the folder and its Git anew and is what Look again sends. A thread whose project is not in the list any more names the folder instead, `path` and `environmentId` in place of `id`, and its project is there again with the answer to `moved`. `same` is true when both have the same first commit, false for another repository, null when it cannot be told. With the project go: the folder of its threads that worked there, its worktrees, whose links Git mends (`git worktree repair`), its checkpoints and its tasks; `inside` names projects that lay in the folder, which go along when they are asked to; `there` a project that is in the new folder already. A submit to a thread whose folder is not there looks once more and, when it is still gone, is refused with `folder-gone`; the draft is back (WIRE-SUBMIT-04).
- **Rules:**
  - Nothing is made by itself: a folder that is gone is never created empty, as an agent would then find nothing in it and begin anew.
  - Nobody presses twice for one project: what is picked for a thread counts for all threads of the project, but for "Go on without it".
  - Send stays on: it looks again first, so a drive that is back needs no other press.
  - A harness finds its session in the new folder where it can, and begins a new one that is handed the messages where it cannot (PROJECT-MOVE-01).
  - A folder taken over that has a project already joins the two when the person says so: "docs is in this folder already. Bring its threads together?"; the settings of the one that was there count.
  - The sentence is one line; at 480 px its three ways stand in a menu, with Look again as the button.
  - A folder on a computer that is not reached is no folder that is gone: PROJECT-ENV-01 says that.
- **Checks:**
  - a. Given `H:/work/parser` renamed to `H:/work/parser2`, when its thread opens, then its conversation shows, the note line has the sentence and the three ways, and nothing was written; given "It is somewhere else" and the new folder, then all its threads, its actions and its hooks go on there, its worktrees still work in Git, and Undo takes it back.
  - b. Given a message sent while the folder is gone, then the draft comes back with the reason; given the folder back meanwhile, then it goes.
  - c. Given a drive taken out, then the sentence names the drive, and Look again finds it once it is in.
  - d. Given a folder of another repository picked, then the question names it, and nothing changed before the answer.
  - e. Given "Go on without it", then this thread is a General chat, and the project's other threads still say that the folder is not there.
  - f. Given the page Projects, then the row says "Its folder is gone", and "Where is it" does the same as in the thread.
- **Test hooks:** `data-tb="project.gone"` with `data-tb-why="folder|drive|no-access"` and `data-tb-at="composer|files|diff|git|row"`; `data-tb="project.goneLook"`, `data-tb="project.goneElsewhere"`, `data-tb="project.goneWithout"`; `data-tb="project.other"` with `data-tb-repository`; `data-tb="composer.note"` with `data-tb-kind="gone"`; schema `movedProject`.
- **Sources:** `src/worktree-cleanup.mjs:225-237`; `ui/src/App.jsx:3966-3969`; `src/trebell-state.mjs:450-465`; WORKTREE-AGAIN-01; WIRE-SUBMIT-04; COMPOSER-PARTS-01.

### PROJECT-REPOS-01 One project with several repositories

- **Milestone:** M4.
- **What the person sees:** a folder that holds, say, a front end and a back end in two repositories is one project. An agent there can change both, and what Trebell Code does with Git works for each of them. In the opened project the part Repositories lists the ones that were found, each with its branch and a tick: the ticked ones count.

  | Where | In such a project |
  |---|---|
  | The header, a row, the message box | the branch of the one that changed last; "2 branches" where they differ, each named in the tooltip |
  | The Git tab | its head begins with the repository, "web", which opens the list of them with what each has not committed; the whole tab is about the one that is picked. It opens on the one that changed last, and a pick holds for the thread. The tab's mark counts all of them |
  | Committing | the files stand under their repository. The button's arrow has "Commit in 2 repositories", which makes one commit in each with the same message |
  | A pull request | each repository's own; a thread can have one in each. "Commit, push and make a pull request" does it for the one that is picked |
  | Diff, a turn's changes, remarks | one list, a heading for each repository, and paths from the project's folder. "The branch" compares each with its own main branch |
  | File checkpoints, going back, taking changes back | one act for all of them: a message has one checkpoint, which holds every ticked repository. One that could not be saved is named: "Could not save a checkpoint of api, so its changes in this turn cannot be put back." |
  | A new worktree | one folder of the same shape, with a worktree of each ticked repository in its place, all on a branch of the same name. What lies beside the repositories is not in it, and the picker's tooltip says so |
  | A hook, a merge, a stack, checks at the host | in the repository each is about |

  With one repository ticked all of this reads as in any project.
- **States:** none found / one / several, all ticked or some / a repository that is new since the last look, which joins with "api is new here.", and Undo / one that is gone, which leaves by itself.
- **Data:** today a project is one folder with one repository and its submodules; a folder that holds two has no Git in Trebell Code, and what a repository inside another one holds is left out of a checkpoint (`src/checkpoint-service.mjs:334-366`).

  S4-101. The server looks for repositories in the project's folder and two levels below, leaving out what the tree leaves out (`SKIP`, `src/workspace.mjs:10`) and submodules, 50 at most, as the project is added, when it shows, and once an agent's turn has ended there. The project keeps `repositories`, null for all of them or the paths of the ticked ones from its folder, `["web","api"]`, changed as any field of it (`"do":"set"`, PROJECT-PAGE-01); the folder itself may be one, as `.`.

  ```
  → GET /api/git/info?as=state&path=H:/work/shop&environmentId=&threadId=th-41
  ← {"path":"H:/work/shop","problem":"several","repositories":[
      {"path":"H:/work/shop/web","in":"web","branch":"fix-cart","notCommitted":4,"changedAtMs":1766550000000,"counts":true},
      {"path":"H:/work/shop/api","in":"api","branch":"main","notCommitted":0,"changedAtMs":1766540000000,"counts":true}],"shown":"web"}
  ```

  `problem` is `several` only while two or more count; with one, the answer for the project's folder is that repository's own state, and its `path` says which. Every other route of 20-git takes the repository's own `path`, so nothing more changes there. `GET /api/workspace/changes` for the project's folder answers the files of all ticked ones, each with `repository`, `web`, and `sums.repositories`; `by` and the two states of a turn are worked out in each (CHECKPOINT-KEEP-01). A checkpoint's record has `parts`, one for each repository with its `root`, `commit` and what was staged. `POST /api/git/action` with `"action":"commit"` takes `each`, `[{"path","files","expects"}]`, in place of `cwd`, `files` and `expects`, and its job's `result` has `each`, with a commit or a `code` and why for each. In the folder's watch (WIRE-FOLDER-01) `git` of such a folder is `{"several":[{"in":"web","branch":"fix-cart","commit":"9f2c41d0","notCommitted":4,"doing":null}]}`, so the header and the tab's mark follow without asking. The pick in the Git tab is `git.repository` in the thread's record of `trebell-next:panel` (PANEL-MEMORY-01). The `make` of `POST /api/worktrees` answers `parts`, `[{"in","path","branch"}]`. The thread's `folder` in the feed has `branches`, how many differ.
- **Rules:**
  - Each repository keeps its own state, its own refusals and its own host. One without a remote, or with a merge half done, stands in no other's way, but for a worktree and a commit in several: those name the one that holds them up before anything is done.
  - An act on several is done in each or says which are not done: nothing half done stays unsaid. "Committed in web. api: a hook stopped it."
  - Undo of such a commit undoes each that was made and is not pushed.
  - A worktree that cannot be made in one of them is made in none.
  - Work that is nowhere else is looked for in each before a worktree is cleared (WORKTREE-CLEAR-01).
  - An agent is told of its folder as in any project, so nothing changes in what Trebell Native sends.
  - A project that is one folder of a larger repository, and submodules, stay as they are (GIT-NONE-01, WORKTREE-MAKE-01).
  - Fifty repositories in a folder is a folder of projects, not one: over 10 found, none is ticked by itself (`repositories` is then empty), and the part says "Pick the ones an agent works in." Until one is, the folder reads as one without Git (GIT-NONE-01), with the way to that part.
- **Checks:**
  - a. Given `shop` with `web` and `api`, when it is added, then its part lists both, ticked, and a turn that edits a file in each shows both in Diff, under their names, with paths from `shop`.
  - b. Given that turn and Edit from here with the files, then both files read as before it; given `api` whose checkpoint failed, then the question says that its files stay.
  - c. Given "Commit in 2 repositories" with one message, then each has a commit with it; given a hook that stops `api`, then `web` is committed and the line names `api`.
  - d. Given New worktree and "Fix the cart", then `shop-fix-the-cart` holds `web` and `api`, both on `fix-the-cart`, and the thread changes both there; given `api` without a commit, then nothing was made and the reason names it.
  - e. Given `api` without its tick, then neither its changes nor its checkpoints stand anywhere, and the Git tab has no picker.
  - f. Given a repository cloned into the folder by an agent, then it joins after the turn, with Undo.
  - g. Given a pull request open in each, then the thread's row reads "#12 +1", and each opens in its own repository.
- **Test hooks:** `data-tb="project.repository"` with `data-tb-in`, `data-tb-branch` and `aria-checked`; `data-tb="gitTab.repository"` with `data-tb-in` and `data-tb-count`; `data-tb="diff.repository"` with `data-tb-in`; `data-tb="gitTab.commitEach"` with `data-tb-count`; schemas `gitState`, `changesResult`, `checkpointsResult`, `worktreesResult`.
- **Sources:** `src/checkpoint-service.mjs:334-366`; `src/workspace.mjs:10`; `src/git-service.mjs:444-471`; `ui/src/project-enrichment.js:7-13`; GIT-TAB-01; DIFF-SCOPE-01; CHECKPOINT-KEEP-01; WORKTREE-MAKE-01.

## Where projects can live

### PROJECT-ENV-01 The page Environments

- **Milestone:** M4.
- **What the person sees:** a page of the main column (`environments`, Ctrl+Shift+E) with every place a project can live in: this computer, the WSL systems on it, and the linked computers, which are reached over SSH. A row has the name, what it is ("WSL system", "Linked computer, ada@dev.example.com"), its state, how many projects are there and who works there, a switch, and Test. Its menu, as any row's, has "New General chat there", "Open a folder there", Test, Switch off or Switch on, and Remove.

  | `state` | Reads | When |
  |---|---|---|
  | `ready` | Ready | it answered last time; its tooltip has when |
  | `new` | Not used yet, with Use it | a WSL system that is on this computer and was not set up here |
  | `checking` | Checking | it is being asked; "Checking Ubuntu" on the page's line while the first look runs |
  | `away` | Not reached, with why | it did not answer |
  | `off` | Switched off | the person switched it off; what was set up stays |
  | `gone` | No longer on this computer | a WSL system that was removed in Windows |

  **There is nothing to choose for agents here.** A thread works where its project is, whatever other threads do, and several places can be at work at once.

  Opened, a place has these parts:

  | Part | `data-tb-part` | Holds |
  |---|---|---|
  | What is there | `there` | its system, its Git, and what Test printed |
  | Harnesses | `harnesses` | every harness with its state there in HARNESS-STATE-01's words, the account it is signed in with and what is left of its plan (USAGE-LEFT-01's line), Install, Sign in, and under More the program to start, empty for the one that is found |
  | Code hosts | `hosts` | each host's program there, whether it is signed in, and Sign in (GIT-HOST-01's Connect leads here) |
  | MCP servers | `servers` | the servers set up for this place alone, with the form of CONNECT-SERVER-01 |
  | Projects | `projects` | its projects, and "Open a folder there" (PROJECT-ADD-01) |
  | All its projects | `settings` | the way to "All projects on Ubuntu" in Settings (SETTINGS-PROJECTS-01) |
  | How it is reached | `reach` | for a linked computer its address, user, port and key file; for both the folder that opens first, and the folder its themes are in |

  "This computer" has What is there alone, with the way to Settings for the rest; there it also says what this computer has for the others: "WSL: Ubuntu, Debian", or why there is none, and "SSH: OpenSSH 9.5", or that there is no SSH program.

  **Link a computer** asks for one thing, "Address": `dev.example.com`, `ada@dev.example.com:2222`, or a name of the person's own SSH setup, which the field offers. Name and key file stand under More. Add reaches it first, "Reaching dev.example.com", and then it stands in the list. When it cannot be reached the form stays, says why, and offers "Add it all the same".

  **Remove** takes a place off the list at once, with Undo; its projects and threads stay and say that their place is gone, and turns that run there end as they would. Linked again by the same address within 30 days, or used again, it is the same place, with its projects and all that was set up for it. A WSL system that is still on this computer reads "Not used yet" from then on.
- **States:** the page: reading / listed / a look failed: what was there stays, and what was not looked at reads "Not looked at" / no WSL and no SSH here. A place: the table's; testing / answered, with what it printed / did not answer, with why. A form: open / reaching / refused, with why / not known whether it was added, after a page was left.
- **Data:** the environments as they are kept (`src/trebell-state.mjs:416-439`; `validateProfile`, `src/environment-manager.mjs:249-274`); what this computer has for them (`capabilities`, `:308-326`), read anew by each request, which takes seconds; the routes (`src/gui-server.mjs:2859-2972`); the test (`probe`, `src/environment-manager.mjs:557-568`).

  S4-102. The list is there at once, from what was known last, and what a look finds comes as a push:

  ```
  → GET /api/environments?as=list
  ← {"seq":7,"environments":[
     {"id":null,"kind":"computer","name":"This computer","state":"ready","there":{"system":"Windows"},"found":{"wsl":["Ubuntu","Debian"],"wslWhy":null,"ssh":"OpenSSH_for_Windows_9.5","names":["dev","build-box"]}},
     {"id":"env-2","kind":"wsl","name":"Ubuntu","distro":"Ubuntu","on":true,"state":"ready","code":null,"checkedAtMs":1766550000000,"projects":2,"threads":{"all":9,"works":1},"folder":"/home/ada","themes":null,
      "there":{"system":"Linux","git":"2.47.1","harnesses":[{"harness":"codex","state":"ready","program":null},{"harness":"claude","state":"signed-out","program":null}],"hosts":[{"id":"github","state":"signed-out"}],"servers":2}},
     {"id":null,"kind":"wsl","name":"Debian","distro":"Debian","state":"new"},
     {"id":"env-5","kind":"ssh","name":"dev","address":{"host":"dev.example.com","user":"ada","port":22,"key":null},"on":true,"state":"away","code":"no-answer","checkedAtMs":1766550000000,"projects":1,"threads":{"all":3,"works":0}}]}
  → POST /api/environments {"do":"add","clientId":"ev-1","kind":"ssh","address":"ada@dev.example.com","name":null,"key":null,"anyway":false}
  → POST /api/environments {"do":"add","clientId":"ev-2","kind":"wsl","distro":"Debian"}
  ← {"environment":{"id":"env-6","kind":"wsl","name":"Debian","state":"checking"}}
  ← 400 {"code":"unknown-key","error":"This computer has not met dev.example.com yet."}
  → POST /api/environments {"do":"set","id":"env-5","fields":{"on":false}}
  → POST /api/environments {"do":"remove","id":"env-5"}      (and "back")
  → POST /api/environments {"job":true,"do":"test","id":"env-5"}
  ← … "result":{"answered":true,"printed":"/home/ada\nLinux","tookMs":840}
  ```

  `fields` takes `name`, `on`, `folder`, `themes`, `program` (`{"codex":"~/.local/bin/codex"}`, empty or null for the one that is found) and the parts of `address`. The same `clientId` sent twice adds one. A removed one is kept for 30 days with its ID. The push is `trebell/projects/changed` with `environments` (PROJECT-PAGE-01); the `seq` of both lists is the count of these frames. `code` of what did not answer:

  | `code` | It says | It offers |
  |---|---|---|
  | `no-answer` | dev.example.com did not answer. | Retry |
  | `refused` | dev.example.com port 22 refused the connection. | the address, to change |
  | `unknown-key` | This computer has not met dev.example.com yet. | Connect in a terminal |
  | `not-let-in` | dev.example.com did not let ada in with this computer's SSH key. | Connect in a terminal; the key file |
  | `no-ssh` | There is no SSH program on this computer. | the command that installs it, with Copy |
  | `no-wsl` | WSL is not on this computer. | the same, `wsl --install` |
  | `gone` | Ubuntu is no longer on this computer. | Remove |

  "Connect in a terminal" runs the system's own `ssh` to that address in a terminal, where the person can look at the computer's key, type a password and set a key up; Trebell Code itself never takes a password for it. The terminal, and that of a sign-in there, is one opened for a purpose (`run`, TERMINAL-DRAWER-01) and shows in the right panel beside the page. From the form of a computer that is not added yet the same press adds it first, as "Add it all the same" does. When the program in the terminal has ended the place is asked again.

  Opened, each part asks the route its own item has, with the place's `environmentId`: `GET /api/agent-runtimes?as=known&environmentId=env-2` and the actions of that route (HARNESS-LIST-01, HARNESS-INSTALL-01), `GET /api/source-control/hosts?environmentId=env-2` (CONNECT-HOSTS-01), and `GET /api/connections?environmentId=env-2`, where a server that is added carries the `environmentId` too (CONNECT-SERVERS-01). Without it all three answer for this computer, as in Settings.

  **The accounts there** are asked for what is left of their plans by the harness's own program there, as USAGE-LEFT-01 does here: when the place is opened on this page, with Refresh in Usage, and after a turn there. Each account in `GET /api/usage/limits` has `environmentId`, null for this computer, and stands in Usage under its place's name.

  **Threads there.** From now on every harness runs in the environment of its thread's project, whichever one the classic has active. Today the submit takes a thread elsewhere from Trebell Native alone (`src/turn-submit.mjs:579-581`), and a harness there starts in the environment's one folder and not in the thread's (`runtimeCwd`, `src/agent-runtime-manager.mjs:810-812`). `target` `{"general":true,"environmentId":"env-2"}` is a General chat there. The submission's first step says "Checking dev" while the place is asked (`detail.startup` `check`, WIRE-SUBMIT-02), and a message that cannot go is refused with `environment-away`, `error.why` being a `code` of this table or `off` (WIRE-SUBMIT-04).

  **Pictures there.** Today a picture in such a thread is refused in every harness, since only the copy over there is known by then (`remoteEnvironmentImage`, `src/prompt-attachments.mjs:45`, `src/agent-relay.mjs:341`). From S4-102 on the answer of `POST /api/attachments/import` has `here` beside `path`, the copy that is kept on this computer (`/api/attachments/blob` writes it first already); the draft keeps both, the submit carries both, and the server hands the picture to the harness from `here`, as in any thread. One that is picked there by `@` is read there once, 10 MB at most, and kept here the same way. A classic window goes on being refused.

  | Of a thread there | In a WSL system | On a linked computer |
  |---|---|---|
  | Its harness | the one installed and signed in there; Trebell Native works from here on the files there | the same |
  | A key kept here (HARNESS-KEY-01) | does not go there | the same |
  | Files, Diff, Git, worktrees, checkpoints, terminals, actions, hooks | all, by the programs there | all, slower |
  | Web servers | by their address, passed on by Windows where it does | through a passage (BROWSER-SERVERS-01) |
  | Files along with a message | copied there; the agent gets a picture from the copy that is kept here | the same |
  | Open in the editor, Show in folder | off | off |
- **Rules:**
  - A place is asked when it is needed, by Test, when its row is opened, and as the page shows for those that are in use. A WSL system that is stopped is not started by a look, and no linked computer is connected to by one: their rows keep what was known, with its time.
  - **A place that does not answer holds up its own threads alone.** They open and read as ever, since they are kept here. A message to one says "Checking dev", then why it did not go, and the draft is back; nothing else is changed, and a project picked there stays picked with that reason under it. So no thread is ever sent to a place that cannot be reached, and nothing has to be put back (LEDGER-PROJ-29, LEDGER-PROJ-40, restated: there is no active environment here to switch or to roll back).
  - A harness that is not there, or signed out there, says so in the start screen's list for that project (COMPOSER-HARNESS-02), with the way to this page.
  - Install and Sign in do there what they do here, by the same requests with the place's `environmentId` (HARNESS-INSTALL-01, HARNESS-SIGNIN-01); where the maker's sign-in needs a terminal, it opens one there. Antigravity is installed on this computer alone. A code host is signed in by its own program in a terminal there (`gh auth login`), and the row follows once it is.
  - The first look has the page say that it looks: no place is called missing, no list empty, and no capability unavailable before it answered. After a look that failed it says "Not looked at", with why and Look again (LEDGER-PROJ-31, LEDGER-PROJ-41, LEDGER-PROJ-59, LEDGER-PROJ-61). A look again that fails keeps what stood there.
  - Test says "Connected", with what the place printed, or "Did not answer" with why, in SSH's or WSL's own words after the sentence of the table (LEDGER-PROJ-58, LEDGER-PROJ-60).
  - Docker Desktop's own systems are never offered (`DOCKER_DESKTOP_DISTRO`, `src/environment-manager.mjs:201-207`; LEDGER-PROJ-27).
  - An added place that lands while the person is elsewhere stands in the list when they come back; one that failed stands there with its form, its words and why. Until then the page says "Adding dev". Pressed twice, one is added; an empty form adds none (LEDGER-PROJ-27, LEDGER-PROJ-28). A program's field can be emptied, and what is typed is what is saved.
  - Undo brings a removed place back with its ID and all its fields, also once the page was left, where a failure is told in the toast; its projects then stop saying that it is gone (LEDGER-PROJ-26). While it is gone they can still be removed, with Undo.
  - A switch turned acts once, however it is pressed (LEDGER-PROJ-30). Switching a place off ends no turn that runs there; it asks nothing and says "2 turns run there and end as they would.", and no new one starts.
  - An environment of the kind Local that was saved in the classic is this computer under another name: it stands here by that name, with its projects, and none more is made. Its fields are its folder and its themes folder.
  - The port is a whole number from 1 to 65535 (`validatedSshPort`, `src/environment-manager.mjs:239-247`); the field says so.
  - The threads of every place are in the one list. A row's tooltip names the place behind the project, "app, Ubuntu", and so does the row where it shows the project (SIDEBAR-VIEW-01; LEDGER-THREAD-17).
  - An address, a user and a key file's path are covered while "Cover private details" is on. No key, password or token is read, kept or shown.
  - Its code is a part of its own (PERF-BUDGET-05); measured: its scripts, and the list within 100 ms of the press from what is known. Keys: the list is one stop, Enter opens, Space switches, Delete removes. At 480 px a row has two lines. A screen reader hears "Ubuntu, WSL system, ready, 2 projects, 1 thread at work".
- **Checks:**
  - a. Given Windows with Ubuntu, Debian and Docker Desktop's system, then Ubuntu and Debian are listed, the third nowhere, and Use it at Debian makes it a place with no form.
  - b. Given a look that takes 6 s, then the page says "Checking" meanwhile and nothing is called missing; given it fails, then "Not looked at" with why, and Look again lists them.
  - c. Given a project on dev and one here, each with a turn at work, one in Codex and one in Claude Code, then both run at the same time, each in its own project's folder, and the classic's active environment is as it was.
  - d. Given dev switched off at its plug, when a message goes to a thread there, then the line says "Checking dev", then "dev.example.com did not answer.", the draft is back, and the thread can be read; given it on again, then the same message goes.
  - e. Given `ada@dev.example.com:99999` typed, then the field says what a port is and nothing is sent; given an address that was never met, then the form offers the terminal and "Add it all the same".
  - f. Given Add pressed with Enter held, and the page left before it answers, then one place is there on coming back; given it failed, then its form stands there with the reason.
  - g. Given Ubuntu removed and Undo pressed on another page, then it is there with its ID, and its projects work.
  - h. Given Claude Code signed out in Ubuntu, then its row there says so with Sign in, which opens a terminal in Ubuntu, and after signing in it reads Ready without a press.
  - i. Given `~/.local/bin/codex` typed as Codex's program there and emptied again, then the first starts that one and the second the one that is found.
  - j. Given "New General chat there" in Ubuntu's menu, then its thread works in Ubuntu's own folder for them, and stands under General.
  - k. Given Codex signed in in Ubuntu with another account than here, then its row there has that account and what is left of its plan, and Usage lists both, that one under Ubuntu.
  - l. Given a screenshot pasted into a Codex thread on dev and one into a Trebell Native thread there, then both agents get the picture, the file lies on dev too, and the messages show it after a reload with dev switched off.
  - m. Given dev removed, and `ada@dev.example.com` linked a day later, then it has its ID, its two projects and the MCP server that was set up for it.
- **Test hooks:** `data-tb="page"` with `data-tb-page="environments"`; `data-tb="environment.row"` with `data-tb-environment`, `data-tb-kind="computer|wsl|ssh"`, `data-tb-state="ready|new|checking|away|off|gone"` and `data-tb-code`; `data-tb="environment.menuItem"` with `data-tb-action="newGeneral|openFolder|test|switch|remove"`; `data-tb="environment.use"`, `data-tb="environment.switch"` with `aria-checked`, `data-tb="environment.test"`; `data-tb="environment.printed"`; `data-tb="environment.part"` with `data-tb-part`; `data-tb="environment.harness"` with `data-tb-harness` and `data-tb-state`; `data-tb="environment.host"` with `data-tb-host` and `data-tb-state`; `data-tb="environment.has"` with `data-tb-what="wsl|ssh"` and `data-tb-state="there|missing|not-looked"`; `data-tb="environment.add"` with `data-tb-field="address|name|key|folder"` and `data-tb-state="form|reaching|failed"`, `data-tb="environment.anyway"`, `data-tb="environment.terminal"`; `data-tb="environment.remove"`; `data-tb="job"` with `data-tb-job="environment.test"`; `data-tb="toast.undo"`; schemas `environmentsResult`, `environmentRecord`.
- **Sources:** `ui/src/components/EnvironmentsPage.jsx:1-172`; `src/environment-manager.mjs:201-336`, `:557-568`; `src/gui-server.mjs:738-751`, `:2859-2972`; `src/turn-submit.mjs:39-43`, `:234-246`, `:572-585`; `src/agent-runtime-manager.mjs:757-830`; `src/environment-app-server.mjs`; HARNESS-STATE-01; CONNECT-SERVER-01; LEDGER-PROJ-26 to LEDGER-PROJ-31, LEDGER-PROJ-40, LEDGER-PROJ-41, LEDGER-PROJ-58 to LEDGER-PROJ-61, LEDGER-THREAD-17.

## What an agent may do with projects

### PROJECT-ASK-01 Asking an agent to set up a project

- **Milestone:** M4.
- **What the person sees:** "Get this repository and make it a project." The agent asks once, in a card headed "Add a project?" that says in words what will happen, "Clone acme/parser into H:/work/parser and make it a project", and after a yes it is there, in every list. It can also add a folder that is there, and, under "Change the project parser?", give a project another name or note, add an action, and say where new threads work. The step reads "Added the project parser", and a press on it opens the project.
- **States:** the approval, and what an agent's call has (AGENTS-TOOLS-01).
- **Data:** S4-109, tools of the server `trebell` (AGENTS-TOOLS-01) for every harness but Trebell Native, whose tools stay as they are:

  | Tool | Takes | Asks |
  |---|---|---|
  | `list_projects` | nothing | as `find_threads` |
  | `add_project` | `folder`, or `clone` (an address, or owner and name) with `into`; `name` | at every level but Read only, which refuses it |
  | `change_project` | `project`, and one or more of `name`, `note`, `new_threads` (`worktree` or `folder`), `branch_prefix`, `action` (`name`, `command`, `page`, `in_new_worktree`, `waits`) | the same |

  ```
  add_project {"clone":"acme/parser","into":"H:/work"}
  → {"project":"pr-13","name":"parser","folder":"H:/work/parser","state":"clones"}
  change_project {"project":"pr-13","action":{"name":"Tests","command":"pnpm test"}}
  → {"project":"pr-13","changed":["action"]}
  ```

  They go by the ways of the person's own presses (PROJECT-CLONE-01, PROJECT-ADD-01, PROJECT-ACTIONS-01), and answer in their words when they are refused. The card has its lines from `trebellChanges` (REQUEST-APPROVAL-01). A clone that takes longer than the call may answers `clones`, and `list_projects` says how it stands.
- **Rules:**
  - The card names each thing that will change and how it reads now: "Rename parser to Tide parser", "Add the action Tests: pnpm test". A command that would run by itself says so: "It will run by itself in each new worktree." "Allow session" is not offered, since what it changes outlives the thread.
  - An agent changes neither a project's access level, its keys, its servers, its hooks nor which harnesses it uses, and it removes and archives none. The answer says that this is the person's: "Only the person can change this, in Settings."
  - A project is made of a folder an agent's own thread may write in, or of a clone; a folder it was not let into asks as any place outside the project does.
  - What it changed has Undo in the step for as long as nobody changed it since: "Put it back".
- **Checks:**
  - a. Given a Codex and a Cursor thread asked to clone `acme/parser`, then one card stands with the whole path, and after "Allow once" the project is on the page Projects and in the picker of every window.
  - b. Given Full access, then the card comes all the same; given Read only, then the call is refused with why.
  - c. Given `change_project` with an access level in it, then it is refused in the words above and nothing of the call was done.
  - d. Given an action added for new worktrees, then the card says that it will run by itself.
  - e. Given Trebell Native, then it has none of these tools, and its goldens are byte for byte as before.
- **Test hooks:** `data-tb="request.approval"`; `data-tb="step.project"` with `data-tb-project`; `data-tb="step.putBack"`; schema `trebellTool`.
- **Sources:** `src/shared-tool-catalog.mjs:37-102`; `src/clone-job-service.mjs:140-164`; AGENTS-TOOLS-01; REQUEST-APPROVAL-01; REQUEST-LEVEL-01.

## What loads when, and what is measured

Each part is code of its own that loads with its first use (PERF-BUDGET-02, PERF-BUDGET-05). The sizes are targets until the part is built; its limit is then the size measured, as PERF-BUDGET-03 says.

| Part | Loads with | About, gzip | What is measured | Item |
|---|---|---|---|---|
| The page Projects: the list, an opened project, its name, icon and note | its first showing | 12 KB | its first rows within 100 ms of the press, with 500 projects; nothing asked at idle | PROJECT-PAGE-01 |
| Actions and hooks: their lists and forms | the first project opened | 7 KB | the form within 100 ms once its code is there | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
| Adding, making and cloning | the first press on each | 8 KB together | the clone's card within 100 ms of the host's answer | PROJECT-ADD-01, PROJECT-NEW-01, PROJECT-CLONE-01 |
| A project's menu, and moving a thread | the first press | 3 KB | the menu within 100 ms | PROJECT-MENU-01, PROJECT-MOVE-01 |
| The sentence of a folder that is gone, with its ways on | the first folder that is | 2 KB | nothing of it in the first load | PROJECT-GONE-01 |
| The page Environments | its first showing | 9 KB | its rows within 100 ms from what is known; no program started by a look at places that are not in use | PROJECT-ENV-01 |

## What the search of Settings finds here

These are set where they are used and have no row in Settings (SETTINGS-SEARCH-01).

| Found by | Name | Kept in | Opens |
|---|---|---|---|
| clone, parent folder, host and owner, tidy | Where clones go | `cloneInto` | the form of PROJECT-CLONE-01 |
| project icon, emoji, letters, favicon | Name and icon of a project | with the project | the page Projects |
| project action, script, npm run, dev server, set-up, worktree | Actions of a project | the same | the same, at Actions |
| hook, linter, before a commit, before a push | Hooks of a project | the same | the same, at Hooks |
| WSL, Ubuntu, Linux, SSH, remote, server, another computer | Environments | `environments` | the page Environments |
| project order, favourite, archive | Order of the projects | `nextUi.projects` | the page Projects |

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S4-95 | `GET /api/projects?as=list` and one field changed at a time: favourites, an order, an archive, a note, facts of Git and of the threads that come behind the list; a removed project kept for 30 days and brought back whole; `trebell/projects/changed`, the hello's feature `projects` | PROJECT-PAGE-01 |
| S4-96 | A folder looked at as it is opened, several at once, folders of a WSL system picked on this computer, the folders of another system; a project made from a name, here and on a host; a General chat that becomes one with its files | PROJECT-ADD-01, PROJECT-NEW-01 |
| S4-97 | Cloning as a job: any page of a repository, by name, what it is before it is cloned, the other way in, tidy folders, and what opens at its end | PROJECT-CLONE-01 |
| S4-98 | The icon found in a project's files, `GET /api/projects/icon` | PROJECT-LOOK-01 |
| S4-99 | Actions and hooks saved one at a time; commands of several lines in every shell; actions that run or end as their thread is put away; what `trebell.json` offers and what changed in it; what a hook prints | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
| S4-100 | A thread, or several, moved to another project, with Undo; a project's folder that is gone, told at once and taken over where it is now, with threads, worktrees and checkpoints; a submit refused with `folder-gone` | PROJECT-MOVE-01, PROJECT-GONE-01 |
| S4-101 | A project with several repositories: finding them, their state, comparisons, checkpoints, commits and worktrees over all of them | PROJECT-REPOS-01 |
| S4-102 | `GET` and `POST /api/environments` for the new UI: what each place has, its state with a code, adding, testing, removing with a way back; every harness in its thread's own environment and folder, several at once, whichever one the classic has active; pictures that go along there; General chats there | PROJECT-ENV-01 |
| S4-109 | The tools of agents for the list of threads and for projects, and `trebellChanges` on the card of each | PROJECT-ASK-01, SIDEBAR-TIDY-01, REQUEST-APPROVAL-01 |

S4-103 to S4-108 are 02-sidebar's. The classic UI's requests carry none of the new fields and get today's answers. Every new route and method has a schema in `src/ui-protocol/` under the name its item gives.

## Later

- **M5:** the look of both pages at every size, zoom and theme; where the keyboard goes after every action.

## Carried

### Ledger rows

| Row | Item |
|---|---|
| LEDGER-PROJ-25 | PROJECT-ACTIONS-01 |
| LEDGER-PROJ-26 | PROJECT-ENV-01, PROJECT-PAGE-01 (its projects) |
| LEDGER-PROJ-27 | PROJECT-ENV-01, PROJECT-ADD-01 (Docker Desktop's own system) |
| LEDGER-PROJ-28 | PROJECT-ENV-01 |
| LEDGER-PROJ-29 | PROJECT-ENV-01, restated: there is no "Use for agent", since a thread works where its project is. What the row protects holds: nothing is changed for a place that does not answer, and the wait says "Checking dev" |
| LEDGER-PROJ-30 | PROJECT-ENV-01 |
| LEDGER-PROJ-31 | PROJECT-ENV-01 |
| LEDGER-PROJ-32 | PROJECT-LOOK-01 |
| LEDGER-PROJ-33 | PROJECT-ACTIONS-01 |
| LEDGER-PROJ-34 | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
| LEDGER-PROJ-35 | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
| LEDGER-PROJ-36 | PROJECT-HOOKS-01 |
| LEDGER-PROJ-37 | PROJECT-HOOKS-01 |
| LEDGER-PROJ-38 | PROJECT-ACTIONS-01, PROJECT-HOOKS-01 |
| LEDGER-PROJ-39 | PROJECT-HOOKS-01 |
| LEDGER-PROJ-40 | PROJECT-ENV-01, restated: opening a project elsewhere switches nothing, so there is nothing to roll back; a place that cannot be reached is told at the project |
| LEDGER-PROJ-41 | PROJECT-ENV-01 |
| LEDGER-PROJ-57 | PROJECT-ACTIONS-01 |
| LEDGER-PROJ-58 | PROJECT-ENV-01 |
| LEDGER-PROJ-59 | PROJECT-ENV-01 |
| LEDGER-PROJ-60 | PROJECT-ENV-01 |
| LEDGER-PROJ-61 | PROJECT-ENV-01 |
| LEDGER-PROJ-62 | PROJECT-LOOK-01 (the icon); its worktree choices: CONNECT-WORKTREE-01, in the project's settings |
| LEDGER-PROJ-63 | PROJECT-LOOK-01 |

From earlier steps, whose milestone stays as it is in the ledger:

| Row | Item |
|---|---|
| LEDGER-PROJ-2 | PROJECT-PAGE-01 |
| LEDGER-PROJ-3 | PROJECT-PAGE-01 |
| LEDGER-PROJ-4 | PROJECT-PAGE-01, PROJECT-CLONE-01 (the form is there at once) |
| LEDGER-PROJ-5 | PROJECT-PAGE-01 |
| LEDGER-PROJ-6 | PROJECT-PAGE-01, PROJECT-CLONE-01, restated: the clone is stopped with the removal, where the classic lets it run on |
| LEDGER-PROJ-7 | PROJECT-PAGE-01 |
| LEDGER-PROJ-8 | PROJECT-PAGE-01, restated: the server keeps the removed record and takes a late save into it, so an Undo waits for nothing |
| LEDGER-PROJ-10 | PROJECT-CLONE-01 |
| LEDGER-PROJ-11 | PROJECT-CLONE-01 |
| LEDGER-PROJ-12 | PROJECT-CLONE-01, LAYOUT-NOTICES-01 |
| LEDGER-PROJ-13 | PROJECT-PAGE-01 |
| LEDGER-PROJ-14 | PROJECT-LOOK-01 |
| LEDGER-PROJ-15 | PROJECT-LOOK-01 |
| LEDGER-PROJ-16 | PROJECT-PAGE-01 |
| LEDGER-PROJ-17 | PROJECT-NEW-01, restated: a General chat is a draft on the start screen and starts with its first message, so nothing on Projects says that it starts; its own first step does (WIRE-SUBMIT-02) |
| LEDGER-PROJ-19 | PROJECT-CLONE-01, PROJECT-PAGE-01 |
| LEDGER-PROJ-21 | PROJECT-MENU-01, LAYOUT-HEADER-01, restated |
| LEDGER-PROJ-52 | PROJECT-PAGE-01 |
| LEDGER-PROJ-53 | PROJECT-PAGE-01 |
| LEDGER-PROJ-54 | PROJECT-PAGE-01, restated: Undo can put back any removed project, so only one that still clones asks |
| LEDGER-PROJ-55 | PROJECT-PAGE-01 |
| LEDGER-PERF-22 | PROJECT-PAGE-01 |
| LEDGER-PERF-59 | PROJECT-PAGE-01 |
| LEDGER-THREAD-17 | PROJECT-ENV-01, SIDEBAR-VIEW-01 |
| LEDGER-THREAD-30 | PROJECT-PAGE-01, LAYOUT-HEADER-01 |

### Features

| Feature | Item |
|---|---|
| P-525 | PROJECT-MOVE-01 (S4-100) |
| P-526 | PROJECT-GONE-01 (S4-100) |
| P-527 | PROJECT-NEW-01 (S4-96) |
| P-528 | PROJECT-NEW-01 (S4-96), GIT-PUBLISH-01 |
| P-529 | PROJECT-CLONE-01 (S4-97) |
| P-530 | PROJECT-CLONE-01 (S4-97) |
| P-531 | PROJECT-CLONE-01 (S4-97) |
| P-550 | PROJECT-PAGE-01 (S4-95), LAYOUT-START-01 (the picker) |
| P-551 | PROJECT-ADD-01 |
| P-552 | PROJECT-LOOK-01 (S4-98) |
| P-553 | PROJECT-ADD-01 (S4-96) |
| P-554 | PROJECT-REPOS-01 (S4-101) |
| P-691 | PROJECT-ACTIONS-01 (S4-99) |
| P-692 | PROJECT-ACTIONS-01 (S4-99) |
| P-725 | PROJECT-ASK-01 (S4-109) |
| P-752 | PROJECT-ACTIONS-01 |
| P-781 | PROJECT-PAGE-01 |
| P-782 | PROJECT-ADD-01, LAYOUT-START-01 |
| P-783 | PROJECT-CLONE-01 |
| P-866 | PROJECT-ENV-01 |

The other rows and features of this part are carried in 01-layout and 02-sidebar, whose own tables name them.

Left out: none.

What the classic has and this chapter does not, by decision: "Use for agent" and the active environment, which a thread's own project replaces; a card that shows all of a project's settings at once, which SETTINGS-PROJECTS-01 has; and the worktrees Trebell Code made as projects of their own, which stand with their project.
