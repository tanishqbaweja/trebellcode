# 11 Welcome

The first run. One page sets up who does the work, finds the projects the person works on, and asks how much agents may do. It asks before Trebell Code looks into the chats another harness keeps, each of its parts can be passed over, and it can be opened again. The suggestions on the start screen stand here too. A harness's state, its install and its sign-in are 17-harnesses's; Trebell Native's provider and key are 19-providers's; chats that are brought in and the access levels are 09-settings's. Its words are in `strings.md` under `welcome.*` and `start.suggest.*`.

What holds for every item here:

- Nothing is required. Start is always there, and everything can be changed later in Settings.
- Welcome has no settings of its own. A control here is the setting it shows, with that item's states, words and refusals, and saves at once (SETTINGS-ROW-01, SETTINGS-SAVE-01).
- No chat of another harness is read before the person says yes to that harness (WELCOME-ASK-01).
- It sets up this computer, whichever environment the classic UI has active, and sends nothing to a model.

Lines in this chapter's data and sources lines are as of `aa57768b` (branch `ui-m3-spec`).

**Changelog.**

- 2026-12-25 (M4-spec): What waited for M4 names its items: PROJECT-ADD-01 and PROJECT-ENV-01. Reason: 24-projects.
- First written for `spec-M3` (M3-spec).

```
             (mascot)
             Welcome to Trebell Code
             Everything here can be changed later in Settings.

Who does the work                                                      Refresh
One of these is enough. More can be added at any time.

       !  Trebell Native   No API key
          Provider  [ OpenAI API  v ]    OpenAI API key  [              ]  Save
       v  Codex            Ready           ChatGPT Plus
  [x]  !  Claude Code      Signed out                                  Sign in
       o  Cursor           Not installed                    Open Cursor's page
  [x]  o  Grok Build       Not installed                               Install
  Installs Grok Build and opens 2 sign-ins, one after the other.       Set up 2

Where you work
  Trebell Code may read the chats of Codex.                             Change
  May Trebell Code look through the chats of Claude Code to
  find your projects?                                             [ Yes | No ]
  It reads them on this computer, sends them nowhere and changes nothing.

  [x]  parser     H:/work/parser      Codex             14 chats    Today
  [ ]  notes      H:/work/notes       Codex              1 chat     3 Nov
       docs       H:/work/docs        Codex              6 chats    Here already
  With their chats of the last 30 days, at most 50 for each.  Bring in 1 project
  Open a folder

How much agents may do
  (o) Supervised          Reads the project by itself. Asks before every change ...
  ( ) Auto-accept edits   Changes files in the project by itself. Asks before ...
  ...

  Still being set up: Claude Code, Grok Build. That goes on by itself.        Start
```

## The page

### WELCOME-PAGE-01 The page and Start

- **Milestone:** M3 (M5: its look at every size and theme, LEDGER-WELCOME-8).
- **What the person sees:** on a first run Welcome stands in the main column in place of Home, with the sidebar beside it, and the header reads "Welcome". It is one page, a column at most 44 rem wide that scrolls in the main column: the mascot, "Welcome to Trebell Code", "Everything here can be changed later in Settings.", and three parts under their headings: Who does the work (WELCOME-HARNESS-01), Where you work (WELCOME-ASK-01, WELCOME-PROJECTS-01) and How much agents may do (WELCOME-ACCESS-01). Start stays in view at the page's foot. Beside it stands one line when something is still missing or under way, the first of these that is so:

  | When | The line |
  |---|---|
  | harnesses are being set up | Still being set up: Claude Code, Grok Build. That goes on by itself. |
  | projects still come in | Your projects still come in. That goes on by itself. |
  | no harness can take a message | No harness is ready yet. The start screen says what is missing. |

  Start ends the first run, and the start screen takes Welcome's place, ready to write: the project is the folder opened here last, else the busiest one brought in here, else the one opened last, else a General chat; the harness is the first in the usual order that can take a message, so Trebell Native before the others, and Trebell Native when none can.
- **States:** first run / opened again (WELCOME-AGAIN-01) / its code could not be loaded, which the main column says with Reload, while the sidebar and New thread work / Start under way, "Starting" / not finished, with the reason / finished.
- **Data:** `onboardingComplete`, false on a fresh home and true by itself on one that has projects from an earlier version (`src/trebell-state.mjs:64`, `:247`), saved with `POST /api/settings {"onboardingComplete":true}`, by Start, or by the window once a first message was sent. Whether a harness can take a message is `available` in its status (HARNESS-STATE-01), for Trebell Native whether its provider has a key. The draft's project and harness are its own picks, as if made on the start screen (COMPOSER-HARNESS-02). Today a window over the app asks four things, with no harness among them, and finishing without a ready provider opens Settings (`ui/src/components/OnboardingModal.jsx:30-111`; `ui/src/App.jsx:5074-5082`, `:5624`). The page is code loaded later (PERF-BUDGET-02).
- **Rules:**
  - Start is never off. While it saves it takes no second press. When the save fails the page stays as it is with "Could not finish.", the reason, and the keyboard on Start (LEDGER-WELCOME-6).
  - What is under way goes on after Start: installs, sign-ins, projects coming in. It shows in Settings, and a failure is told by a notice (SETTINGS-JOB-01).
  - Start opens no other window. The key of Trebell Native is on this page, and afterwards the notice about it leads there (LEDGER-WELCOME-11).
  - New thread, a thread in the sidebar and the palette go where they always go. Home is Welcome again until it was finished once, by Start or by the first message sent.
  - A key that was typed and not saved is asked about before Start or another screen takes the page away (SETTINGS-WINDOW-01).
  - Threads come through the feed, so finishing waits for no list of them. When that list cannot be read, the sidebar says so with Retry (SIDEBAR-EMPTY-01; LEDGER-WELCOME-6).
  - The page opens at its top with the keyboard on its heading, and Tab goes through its parts in their order and then to Start. The header's title cannot be renamed here. A reload shows it again as things stand.
  - Both UIs share `onboardingComplete`: finished in one, the first run is over in the other.
- **Checks:**
  - a. Given a fresh home, when `/next/` opens, then Welcome stands in the main column beside the sidebar, Start is on, and no request read a chat or started an install.
  - b. Given nothing touched, when Start is pressed, then one request saves `{"onboardingComplete":true}`, the start screen shows a General chat with Trebell Native picked and the keyboard in its composer, and the notice says that it has no key.
  - c. Given a save that fails with "disk is full", then the page stays with "Could not finish." and that reason, the keyboard is on Start, and the next press works (LEDGER-WELCOME-6).
  - d. Given parser and docs brought in, parser with more chats, Codex ready and Trebell Native without a key, then Start shows a draft in parser on Codex; given a key for Trebell Native, on Trebell Native.
  - e. Given Grok Build being installed, then the line names it, Start works, and the install ends with a notice only if it fails.
  - f. Given Ctrl+N pressed on Welcome and a message sent, then after a restart Home is the start screen; given Ctrl+N and nothing sent, Welcome.
  - g. Given the thread list failing as Start is pressed, then the start screen shows and the sidebar says that it could not load threads.
  - h. Given a home with two projects and no `onboardingComplete`, then Home is the start screen.
- **Test hooks:** `data-tb="welcome"` with `data-tb-state="first|again|starting|failed"`; `data-tb="welcome.part"` with `data-tb-part="harnesses|projects|access"`; `data-tb="welcome.start"`; `data-tb="welcome.says"` with `data-tb-why="setting-up|coming-in|none-ready"`; `data-tb="welcome.failed"`; `dialog.leave`.
- **Sources:** `ui/src/components/OnboardingModal.jsx:30-111`; `ui/src/App.jsx:5074-5082`, `:5624`; `src/trebell-state.mjs:64`, `:247`; LAYOUT-HOME-01; PROVIDER-START-01; LEDGER-WELCOME-6, LEDGER-WELCOME-11.

## Who does the work

### WELCOME-HARNESS-01 Setting up the harnesses

- **Milestone:** M3.
- **What the person sees:** "One of these is enough. More can be added at any time." Then the harnesses in the usual order. Trebell Native stands first and open: its state, its provider and that provider's key, to be picked, typed, tested and saved here (PROVIDER-CHOOSE-01, PROVIDER-KEY-01). Every other one is a line: its mark, its name, its state in a word, what it runs on when it is signed in, and the main action of its state (HARNESS-STATE-01): Install, Sign in, Add a key, "Open Cursor's page".

  A tick stands before each that Trebell Code can bring further by itself: one that is not installed and that Install can get, and one that is signed out. None is ticked as it comes. "Set up 2" takes the ticked ones: it installs what is missing and opens the sign-ins one at a time, each once its harness is there. The line beside it says so before: "Installs Grok Build and opens 2 sign-ins, one after the other." Each row shows its own job (SETTINGS-JOB-01), so the rest of the page can be used meanwhile, and one that failed says why in its row. Refresh at the part's head checks them all again (HARNESS-LIST-01).
- **States:** a row: those of HARNESS-STATE-01, ticked or not, or waiting for its turn, "Its sign-in comes after Claude Code's." "Set up": not there (nothing ticked) / with its count / "Setting up" / done, when it goes.
- **Data:** the list and its pushes (S3-20, `GET /api/agent-runtimes?as=known`, WIRE-HARNESS-01), whose definitions say what Install can get (`installWith`); the jobs `harness.install` (S3-22) and `harness.signIn` (S3-26); Trebell Native's provider and key (S3-60). The order is the window's: it asks for every install at once, and those that write to one place wait for each other (HARNESS-INSTALL-01); it starts a sign-in once that harness is there and the sign-in before it has ended, in the order of the list. Today the first run says only whether the harness in use is ready (`ui/src/components/OnboardingModal.jsx:103`).
- **Rules:**
  - A row says, offers and refuses what the harness's row in Settings does, in the same words. It has no profiles, updates or further settings.
  - One sign-in page is open at a time. The next opens when the one before was finished, failed or was cancelled. OpenCode asks in its row which provider to sign in to, as in Settings (HARNESS-SIGNIN-01), and waits for that.
  - Installs have no question of their own beyond "Set up" (HARNESS-INSTALL-01).
  - One ready harness is enough to start, and so is none.
  - After a reload the installs that were asked for go on. A sign-in that had not opened yet waits in its row for a press.
  - The rows are one list for the keyboard (SETTINGS-LIST-01): Space ticks the one the arrows rest on, and the next Tab goes to its main action. In Trebell Native's, which is open, it goes on to the provider and the key.
  - A harness that is switched off is not in the list, and one the person added is, after the others.
  - A harness that is not ready later, in an open thread, is told by its notice, which opens its row in Settings (LAYOUT-NOTICES-01).
- **Checks:**
  - a. Given Codex ready, Claude Code signed out and the others not installed, then the rows stand in the usual order after Trebell Native, Codex has no tick, Cursor has its page and no tick, and the others have one.
  - b. Given Claude Code, Grok Build and Muse Code ticked, when "Set up 3" is pressed, then both installs start, Claude Code's page opens at once, Grok Build's when Claude Code's sign-in has ended and Grok Build is there, and Muse Code's last, with its code in its row.
  - c. Given Grok Build's install failing, then its row says why, and Muse Code goes on.
  - d. Given the page reloaded while Grok Build installs, then its row shows that job with its true start, and after it reads Signed out with Sign in.
  - e. Given a key typed for OpenAI and saved, then Trebell Native reads Ready here, in the sidebar and on the start screen, with no reload.
  - f. Given "Set up 2" pressed twice quickly, then each job starts once.
  - g. Given an install under way, then a folder can be opened and an access level picked, and the keyboard is where the person put it when the install ends.
- **Test hooks:** `data-tb="welcome.harness"` with `data-tb-harness`, `data-tb-state` and `data-tb-ticked="true|false|none"`; `harness.main` with `data-tb-action`; `data-tb="welcome.setUp"` with `data-tb-count` and `data-tb-state="idle|running"`; `data-tb="welcome.setUpSays"`; `settings.row` with `data-tb-setting="models.provider|models.key"`; `job`.
- **Sources:** `ui/src/components/OnboardingModal.jsx:101-103`; HARNESS-LIST-01; HARNESS-INSTALL-01; HARNESS-SIGNIN-01; PROVIDER-KEY-01; PRIN-NATIVE-01; LEDGER-WELCOME-11.

## Where you work

### WELCOME-ASK-01 May Trebell Code read another harness's chats

- **Milestone:** M3.
- **What the person sees:** the second part begins with a question for each harness on this computer that keeps chats: "May Trebell Code look through the chats of Codex to find your projects?", with Yes and No side by side and neither picked. Under the questions stands once: "It reads them on this computer, sends them nowhere and changes nothing in them." An answered one reads "Trebell Code may read the chats of Codex." or "Trebell Code reads no chats of Codex.", with Change.

  The answers stand in Settings too:

  | Setting | Name | Control | As it comes | Kept in | Place | Found by |
  |---|---|---|---|---|---|---|
  | `projects.mayRead` | Trebell Code may read the chats of | a switch for each harness | "Not asked yet", which counts as no | `chatAccess` (S3-80) | First, in Projects | privacy, permission, history, conversations, import, and each harness's name |

  Under it: "To find your projects, to bring chats in and to count their use." Another place that needs the chats asks there and then, "May Trebell Code read the chats of Codex?", with the same answers: finding projects and chats (SETTINGS-CHATS-01), counting work done outside (USAGE-OUTSIDE-01), and the settings Codex takes over (HARNESS-SETTINGS-01).
- **States:** not asked / yes / no / saving / not saved, with the answer before back.
- **Data:** S3-80. The setting `chatAccess`, `{}` as it comes, for example `{"codex":true,"claude":false}`; a harness that is not named was not asked. A patch changes the harnesses it names alone, and `null` takes an answer away. In `GET /api/agent-runtimes?as=known` each definition gains `chats`: null for a harness that keeps none Trebell Code can read, else `{"here":true}`, `here` saying whether there can be any on this computer. Codex, Claude Code, OpenCode, Cursor, Grok Build and Antigravity keep some, and an added harness that says it lists them (HARNESS-ADD-01); Muse Code cannot list its own, and Trebell Native's are threads. There can be some when the program is here, or for Codex and Claude Code when the folder of their chats is: whether that folder exists is looked at, and nothing in it. A question stands for each harness whose `here` is true.

  Codex's own list of its chats is such a read too. Today the server takes the newest 500 of a profile's folder into the sidebar as soon as a window of the new UI opens while Codex runs, and again when a Codex thread is opened (`refresh`, `src/codex-threads.mjs:503-515`, called at `:245` and `:552`, `src/agent-relay.mjs:4229`). On a fresh home, which names Codex as the app's harness, that is before any question. With S3-80 it waits for Codex's yes. It then keeps the threads that are here up to date, and adds a chat only when that was used after its folder became a project (`createdAt`, `src/trebell-state.mjs:458`).

  A request that names a harness without a yes is refused with 403, `"code":"chats-not-allowed"` and `harnesses`, the ones that need one: `scan` and `chats` of `POST /api/history-import` (S3-16), and `usageOutside` (S3-77). One that names none leaves such a harness out: a folder brought in whole (`projects`), the two reads of what was found, and Codex's look for what it can take over (HARNESS-SETTINGS-01).

  ```
  → POST /api/settings {"chatAccess":{"codex":true}}
  → POST /api/history-import {"job":true,"scan":{"harnesses":["codex","claude"]}}
  ← 403 {"error":"Trebell Code may not read the chats of Claude Code.","code":"chats-not-allowed","harnesses":["claude"]}
  ```

- **Rules:**
  - Only a yes counts as yes: not a yes for another harness, not an install or a sign-in, not a press on Start.
  - A yes lets Trebell Code read. It brings nothing in and counts nothing by itself, but for one thing: with Codex's yes a chat that was run in a terminal, or in another app of Codex's, joins the sidebar with no press when its folder was a project here already as it was last used; today every one does. An older one, and one of any other folder, comes in by being brought in.
  - Without a yes for Codex the threads that are here stay, and the server adds none from elsewhere to them. That holds on a home from before this question too, until it is answered in Projects.
  - Welcome does not ask again after a no. A place that needs the chats then says "Trebell Code may not read the chats of Codex." with "Allow it".
  - An answer is the person's own: "What you changed" does not count it, and "Put everything back" leaves it (SETTINGS-CHANGED-01).
  - A yes taken back holds from that moment: a look or a count of that harness stops, what was found and not brought in is dropped, and its use from outside leaves the sums. Threads that were brought in stay.
  - It is about chats kept from elsewhere. A thread that runs here goes on in its harness as ever, whatever the answer.
  - The classic UI's own window looks through chats as it opens, and has no such question (`ui/src/components/OnboardingModal.jsx:97`). `GET /api/history-import` without `view` goes on answering it for a harness that was not asked, and leaves out one with a no. A classic window that runs Codex also writes every chat Codex lists into the threads both UIs share (`rememberThreadCatalog`, `ui/src/App.jsx:2535-2564`, called at `:2581`). Those show in this sidebar too, whatever the answer, for as long as the classic UI is used.
- **Checks:**
  - a. Given Codex and Claude Code here and Welcome open for a minute with no answer, then nothing under `~/.codex/sessions` or `~/.claude/projects` was opened and neither program was asked for its chats.
  - b. Given Yes for Codex and No for Claude Code, then one look goes through Codex alone, Settings shows one switch on and one off, and a request that names Claude Code is refused with `chats-not-allowed`.
  - c. Given a no for Claude Code, when Welcome is opened again, then its line reads "Trebell Code reads no chats of Claude Code." with Change, and no question stands there.
  - d. Given Codex's switch turned off in Settings while its chats are looked through, then that look stops, its folders go from the list, and a thread brought in before is still there.
  - e. Given Muse Code and Trebell Native alone here, then no question stands there.
  - f. Given a save that fails, then the question is back with neither picked, the reason and Retry, and nothing was read.
  - g. Given a fresh home on which Codex is signed in and runs, and no classic window, when the new UI opens, then Codex is not asked for its list and the sidebar holds no chat of a terminal. Given a yes for Codex and parser a project since yesterday, then a chat run in a terminal in parser today joins the sidebar with no press, and one of last month does not.
- **Test hooks:** `data-tb="chats.ask"` with `data-tb-harness` and `data-tb-state="unasked|yes|no|saving|failed"`; `data-tb="chats.askYes"`, `data-tb="chats.askNo"`, `data-tb="chats.askChange"`; `settings.row` with `data-tb-setting="projects.mayRead"`, `settings.option` with `data-tb-value` (the harness); schema `settingsPatch`.
- **Sources:** `ui/src/components/OnboardingModal.jsx:50-56`, `:97`; `ui/src/components/HarnessToolsPage.jsx:569-595`; `src/agent-history-import.mjs:231-279`; `src/gui-server.mjs:2236-2244`, `:2999-3013`; `src/codex-threads.mjs:503-515`; SETTINGS-CHATS-01; WIRE-CODEX-01; WIRE-FEED-01.

### WELCOME-PROJECTS-01 Finding the projects

- **Milestone:** M3.
- **What the person sees:** after a yes Trebell Code looks: "Looking for projects and chats", with the harness it is at. Then the folders worked in lately stand there, the one used last first: a tick, the name, the folder, the harnesses that worked there, the number of chats and the last day. The busy ones are ticked. A folder that is a project already reads "Here already" and has no tick. Ten show, and "Show all 34" the rest. "Bring in 3 projects" makes each ticked folder a project "With their chats of the last 30 days, at most 50 for each." It shows how far it is, and then what came of it: "Brought in 3 projects with 41 chats.", and what did not, with the reason.

  "Open a folder" is always there, with or without an answer above: the desktop's folder picker, or in a browser tab the field "Folder path" with Open. The folder opened stands in the list as "Here already".
- **States:** no answer yet (Open a folder alone) / looking / listed / nothing found, "No folder was found in those chats." / a harness that could not be asked, with why / the look failed / bringing in, with its share / done / done, with some left out.
- **Data:** the look, the list and bringing in are SETTINGS-CHATS-01's (S3-16): `POST /api/history-import {"job":true,"scan":{"harnesses":[…]}}` with every harness that has a yes, `GET /api/history-import?view=projects`, and `POST /api/history-import {"job":true,"projects":[{"path":"H:/work/parser"}],"days":30}`. A folder is opened with `POST /api/projects {"path":"H:/work/parser","environmentId":null,"check":true}` (`src/gui-server.mjs:2933-2950`), the null naming this computer whichever environment is active.

  S3-81 adds to a folder in that list `recent`, how many of its chats were used in the last 30 days, and `busy`, true for the folders with the most of those: at most eight, each with two or more, and none that is a project already. A folder named in `projects` becomes a project also when none of its chats came in. And with `check` a path that is no folder here is refused with 400 and `"code":"no-folder"`; without it any path becomes a project, as today (`touchProject`, `src/trebell-state.mjs:450-460`).

  ```
  → GET /api/history-import?view=projects
  ← {"readAtMs":1766550000000,"projects":[{"path":"H:/work/parser","name":"parser","known":false,"lastAtMs":1766540000000,"chats":14,"here":0,"recent":9,"busy":true,"harnesses":["codex"]},
     {"path":"H:/work/notes","name":"notes","known":false,"lastAtMs":1762150000000,"chats":1,"here":0,"recent":0,"busy":false,"harnesses":["codex"]}]}
  ```

  Today the person picks one folder, and is offered the chats of Codex and Claude Code made in exactly that one, at most 50 at a time (`ui/src/components/OnboardingModal.jsx:40-45`, `:67-89`, `:102-105`).
- **Rules:**
  - No harness has to be active or picked anywhere for its chats to be found or brought in (LEDGER-WELCOME-3, LEDGER-WELCOME-4).
  - One look runs at a time. A yes given meanwhile is followed by another look through all that have one, and the list keeps the person's ticks.
  - A look that failed reads "Could not look for projects.", the reason and Retry, and nothing beside it says that no folder was found. One harness that could not be asked is named with why, and the others' folders stand there (LEDGER-WELCOME-5).
  - What did not come in is named with its reason, in SETTINGS-CHATS-01's words. Chats with the same reason stand together: up to three by name, of more the first three and "and 37 more", with the reason first (LEDGER-WELCOME-4). Those that came in are not named. A second press takes only what is left.
  - A folder that is gone is not listed, and one inside a WSL system or on a linked computer neither.
  - Settings shows the same list in Projects, where each folder opens to its single chats.
  - The folders are one list for the keyboard (SETTINGS-LIST-01): Space ticks the one the arrows rest on.
  - A path that is no folder says "There is no folder at this path." under its field, and the words stay. A folder that cannot be opened for any other reason says "Could not open this folder." there, with the reason.
- **Checks:**
  - a. Given Codex chats in parser (9 in the last 30 days), docs (2) and notes (1, from November), then parser and docs are ticked, notes is not, and "Bring in 2 projects" makes two projects and brings their recent chats in, in their harness, named as they were left (LEDGER-WELCOME-3).
  - b. Given one chat that cannot be read among those, then the line says "Brought in 2 projects with 10 chats." and names the one with why; pressed again, only that one is tried.
  - c. Given forty chats that fail as Codex cannot start, then the line has the reason, three names and "and 37 more", wholly in view at 1280 and 900 px (LEDGER-WELCOME-4).
  - d. Given a look that answers with an error, then it says so with Retry and no folder is claimed; Retry lists them (LEDGER-WELCOME-5).
  - e. Given a browser tab, then "Open a folder" is a field with Open and no folder picker opens; given the desktop app, the picker does (LEDGER-WELCOME-12). Given a path typed where no folder is, then the field says so and no project was made.
  - f. Given notes ticked by hand, then it becomes a project with no chat.
  - g. Given bringing in under way and Start pressed, then it goes on, and the threads show in the sidebar as they come in.
- **Test hooks:** `data-tb="chats.look"`; `data-tb="chats.folder"` with `data-tb-path`, `data-tb-ticked="true|false|none"` and `data-tb-state="new|here"`; `data-tb="chats.all"`; `data-tb="chats.bringIn"` with `data-tb-count`; `data-tb="chats.result"`; `data-tb="chats.failed"` with `data-tb-why`; `data-tb="start.openFolder"`, `data-tb="start.path"`; `job` with `data-tb-job="chats.scan|chats.bringIn"`; schema `foundProjects`.
- **Sources:** `ui/src/components/OnboardingModal.jsx:25-28`, `:40-89`, `:102`, `:105`; `src/agent-history-import.mjs:231-279`; `src/gui-server.mjs:2236-2286`, `:2933-2950`; LAYOUT-START-01; LEDGER-WELCOME-3, LEDGER-WELCOME-4, LEDGER-WELCOME-5, LEDGER-WELCOME-12.

## How much agents may do

### WELCOME-ACCESS-01 The access level

- **Milestone:** M3.
- **What the person sees:** the five levels under each other, each with its line on what it allows (SETTINGS-ACCESS-01): Supervised, Auto-accept edits, Auto, Full access, Read only. Supervised is picked as it comes. Under them: "Each thread can have another level, picked where you write."
- **States:** as it came / picked / saving / not saved, with the level before back.
- **Data:** the setting `access.level`, `defaultPermissionMode` (`src/trebell-state.mjs:28`; today's picker, `ui/src/components/OnboardingModal.jsx:104`, whose pick was saved with the end of the window alone).
- **Rules:**
  - A pick saves at once and holds for new threads. The draft that Start opens has it.
  - The names and lines are those of Settings and of the composer. No level is recommended or warned of in other words.
- **Checks:**
  - a. Given Auto picked and Start pressed, then one request saved `{"defaultPermissionMode":"auto"}` at the pick, and the start screen's composer reads Auto.
  - b. Given a save that fails, then Supervised is picked again with "Could not save this.", the reason and Retry, and Start works.
- **Test hooks:** `settings.row` with `data-tb-setting="access.level"`; `settings.option` with `data-tb-value`.
- **Sources:** `ui/src/components/OnboardingModal.jsx:104`; `ui/src/App.jsx:5075`; SETTINGS-ACCESS-01; COMPOSER-ACCESS-01; LEDGER-WELCOME-11.

## Afterwards

### WELCOME-AGAIN-01 Opening Welcome again

- **Milestone:** M3.
- **What the person sees:** "Open Welcome again", in General under More (`general.welcome`): "To set up another harness or bring in more projects." A press closes Settings and shows the page in the main column as things stand now: each harness with its state, the answers given, the projects that are here, the access level. In place of Start stands Done, which brings back the screen from before.
- **States:** WELCOME-PAGE-01's, with Done.
- **Data:** its address is `/next/welcome`, so that a reload shows it again; nothing of it is saved. Today it shows until it was finished once, and nothing opens it after that (`ui/src/App.jsx:5624`).
- **Rules:**
  - It changes only what is touched. It never makes the first run begin again: `onboardingComplete` stays, and the classic UI shows nothing.
  - What the last look found stands there with its time and Refresh. With no look since the server started, "Look for them" starts one, for the harnesses with a yes.
  - The line beside Done speaks only of what is under way.
  - A thread, New thread or the palette leaves it without a question, but for a key that was typed and not saved.
- **Checks:**
  - a. Given a thread shown and the button pressed, then Settings closes and Welcome shows with Done; Done shows that thread again, and no request changed a setting.
  - b. Given Codex answered with yes and parser brought in, then the first reads "Trebell Code may read the chats of Codex." and the second "Here already".
  - c. Given the page reloaded, then Welcome shows again; given a classic window opened meanwhile, then it shows no first-run window.
- **Test hooks:** `data-tb="welcome"` with `data-tb-state="again"`; `data-tb="welcome.done"`; `settings.row` with `data-tb-setting="general.welcome"`.
- **Sources:** `ui/src/App.jsx:5624`; `src/trebell-state.mjs:64`; SETTINGS-GENERAL-01; LAYOUT-SHELL-01.

### WELCOME-SUGGEST-01 Suggestions on the start screen

- **Milestone:** M3.
- **What the person sees:** under the start screen's composer, while the draft is empty, three suggestions. A press puts its words into the text box, with the caret at their end, so that Enter sends them or the person goes on writing.

  | Where | It reads | The words it puts in |
  |---|---|---|
  | in a project | Explain the code | Inspect this project and explain the architecture. |
  | | Fix a bug | Find a useful bug, fix it, and run the relevant tests. |
  | | Build a feature | Implement the next missing feature and validate it end-to-end. |
  | a General chat | Plan an idea | Help me plan the architecture for this idea before I choose a repository. |
  | | Research a topic | Research this technical question and give me a practical recommendation: |
  | | Draft a spec | Turn this rough idea into a clear technical specification: |

- **States:** there (an empty draft) / gone (a draft with text or a file, a message on its way) / there again once the draft is empty.
- **Data:** the classic's six, with their words (`ui/src/App.jsx:5420`, `:5569`). The last two end with a space after the colon.
- **Rules:**
  - A suggestion only writes. It picks no model, level or project, sends nothing, and takes the place of nothing: with any text in the box they are not there.
  - They follow the draft: another project or General chat changes them at once.
  - A thread with no turn yet, whose lane shows the start screen's heading (LAYOUT-EMPTY-01), has them too.
  - The start screen comes up at its top, whole or with its top in view: from New thread, from a thread that was scrolled to its end, from the palette, and at any zoom. Where it is taller than the main column it scrolls inside it, and the suggestions are the first thing below the edge (LEDGER-WELCOME-2).
- **Checks:**
  - a. Given an empty draft in parser, when the person presses "Fix a bug", then the box holds those words with the caret after the last, the keyboard is in it, the suggestions are gone, and Enter sends exactly that text (LEDGER-WELCOME-1).
  - b. Given the text deleted, then they are back; given General chat picked, then the other three.
  - c. Given a thread of 150 messages at its end, when the person presses Ctrl+N at 200% zoom, then the start screen's heading is in view and nothing is scrolled (LEDGER-WELCOME-2).
  - d. Given a draft with a file and no text, then no suggestion shows.
- **Test hooks:** `data-tb="start.suggest"` with `data-tb-value="explain|fix|build|plan|research|spec"`.
- **Sources:** `ui/src/App.jsx:5420`, `:5566-5570`; LAYOUT-START-01; COMPOSER-TEXT-01; LEDGER-WELCOME-1, LEDGER-WELCOME-2.

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S3-80 | `chatAccess`: a yes or a no for each harness whose chats Trebell Code would read, which harnesses that is, the refusal without a yes, and Codex's own list read into the sidebar only with one | WELCOME-ASK-01 |
| S3-81 | Which of the folders found are busy, a folder that becomes a project without a chat, and a path checked before it becomes one | WELCOME-PROJECTS-01 |

The rest is the work of other chapters: the harness list, installs and sign-ins (S3-20, S3-22, S3-26), the provider's key (S3-60), and looking for chats and bringing them in (S3-16).

## Later

- **M4:** folders and harnesses inside a WSL system or on a linked computer: PROJECT-ADD-01 and PROJECT-ENV-01 (24-projects). Welcome goes on setting up this computer alone.
- **M5:** the page's look at every size, zoom and theme (LEDGER-WELCOME-8), the start screen above an open terminal drawer (LEDGER-WELCOME-9, LAYOUT-START-01), and the switch that makes Welcome the first thing a new person sees.

## Carried

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-WELCOME-1 | WELCOME-SUGGEST-01 |
| LEDGER-WELCOME-2 | WELCOME-SUGGEST-01 |
| LEDGER-WELCOME-3 | WELCOME-PROJECTS-01, restated: folders found by their chats, brought in with them, in place of the chats of one folder |
| LEDGER-WELCOME-4 | WELCOME-PROJECTS-01, restated: a harness needs to be neither active nor picked, so the reasons are the chat's or the harness's own |
| LEDGER-WELCOME-5 | WELCOME-PROJECTS-01 |
| LEDGER-WELCOME-6 | WELCOME-PAGE-01, restated: threads come through the feed, and the sidebar says when they could not be read |
| LEDGER-WELCOME-11 | WELCOME-PAGE-01, WELCOME-HARNESS-01, WELCOME-PROJECTS-01, WELCOME-ACCESS-01, restated: the key is set on the page itself, so finishing opens no Settings |
| LEDGER-WELCOME-12 | WELCOME-PROJECTS-01, restated: a path can be typed in a browser tab |

LEDGER-WELCOME-7 (M5) is WELCOME-PAGE-01's: a failed Start keeps the keyboard.

| Feature | Carried by |
|---|---|
| P-179 | WELCOME-HARNESS-01, WELCOME-PAGE-01; the button at an open thread is LAYOUT-NOTICES-01's |
| P-185 | WELCOME-ASK-01 (S3-80) |
| P-187 | WELCOME-PROJECTS-01 (S3-81, with S3-16) |
| P-245 | WELCOME-AGAIN-01 |
| P-316 | WELCOME-PAGE-01, WELCOME-ACCESS-01, WELCOME-PROJECTS-01 |

Left out: none.
