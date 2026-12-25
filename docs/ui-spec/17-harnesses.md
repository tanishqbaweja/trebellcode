# 17 Harnesses

Every harness in one place: its state, installing it, updating it, signing in and out, its accounts and profiles, its key, the harnesses the person does not use, each harness's own settings, Codex's own features, and harnesses the person adds. It is Settings' first section, Harnesses. Settings' window and the parts every section shares are 09-settings's; Trebell Native's provider, key and models are 19-providers's; MCP servers and skills are 18-connections's; limits and use are 10-usage's; Welcome shows the same harnesses (11-welcome). Its words are in `strings.md` under `harnesses.*`.

What holds for every item here:

- The section sets up this computer, whichever environment the classic UI has active, so each request names it (`environmentId:null`) or is made for it. A harness in a WSL system or on a linked computer is set up on the page Environments (M4, PROJECT-ENV-01), by the same requests with that place's `environmentId`, and until then in the classic UI.
- How a row looks, saves, says when it takes effect and goes back to how it came, a list and its entries, a key's field, a covered address, a slow action and a failure are SETTINGS-ROW-01, SETTINGS-SAVE-01, SETTINGS-CHANGED-01, SETTINGS-LIST-01, SETTINGS-KEY-01, SETTINGS-ADDRESS-01, SETTINGS-JOB-01 and SETTINGS-ERROR-01. The items here say only what they add.
- Each harness is its maker's own program and signs in by itself. Trebell Code starts that sign-in, passes on what it asks for, and never reads or keeps what it stores.
- No change here ends or alters a turn that runs, but for the few that say so before (HARNESS-KEPT-01).

Lines in this chapter's data and sources lines are as of `aa57768b` (branch `ui-m3-spec`).

**Changelog.**

- 2026-12-25 (S2-bench): HARNESS-LIST-01: the list is answered before the harnesses are asked, one check begins at a time, and the folders of PATH are read once for all of them (check g). Opening Settings held the server up for two to four seconds.
- 2026-12-25 (M4-spec): HARNESS-LIST-01: the harnesses of a WSL system or a linked computer, for the page Environments. Reason: 24-projects (PROJECT-ENV-01).
- 2026-12-25 (S3-12): HARNESS-KEY-01 is built, over the route the classic picks a method with, for the next message. A harness on a key whose provider refused it reads so, and a key that comes or goes is told to every window at once. A key that a harness was given by its own login (Codex's and Claude Code's) is a sign-in of its own, and can be left for an account.
- 2026-12-25 (S3-12): HARNESS-SIGNIN-01 is built in the rows. HARNESS-STATE-01: while a harness signs in, Cancel stands in the line of its job, as it does while a program is installed. A harness that lists no models because it was never asked is asked then, so that a composer says why in its own words.
- 2026-12-25 (S3-12): HARNESS-SIGNIN-01: signing in and out runs on the server without a terminal, as jobs, for every harness. A sign-in that waits says whether its program opened the page itself, and that it takes an address in place of a code (Codex). Antigravity alone is signed out before another account signs in; any other program that keeps the account it has, and asks for nothing, is signed out then and asked once more. Its own sign-in is in Trebell Code's folder, so signing it out leaves the terminal alone. What the person has to agree to first, threads that work and a terminal that is signed out too, the server says by refusing the press until they did. A profile's account says whether the terminal shares it and whether its program can sign out. A way of OpenCode's that would run a command of its own is not offered.
- 2026-12-25 (S3-9): HARNESS-INSTALL-01, HARNESS-UPDATE-01 and HARNESS-KEPT-01: installing, updating and removing run as jobs on the server. The status names the slow action (`work`), and a job of Update all its place among the others (`batch`). An update that has to wait for turns waits for background work too, and for a turn that begins at the last moment.
- 2026-12-25 (S3-9): HARNESS-STATE-01: while a harness's program is installed, updated or removed its button says so and takes no press, and Cancel stands in the line of the job, as in every slow action (SETTINGS-JOB-01). HARNESS-INSTALL-01: an end is said once.
- 2026-12-25 (S3-9): HARNESS-AUTO-01: harnesses keep themselves up to date on the server, and a status says when a newer version comes by itself, what it waits for or why it did not go through.
- 2026-12-25 (S3-9): HARNESS-UPDATE-01: an update runs with the tool that installed the harness, to the newest release this program can have now: none that npm still holds back, none of another line and none with a known fault. A tool with nothing newer yet says so. HARNESS-VERSION-01: Codex and Claude Code are judged by their release too, before anything of them is started, and the models that need a newer one stand beside a harness's list.
- 2026-12-25 (S3-4): HARNESS-KEPT-01: another key saved in the new Settings leaves the turns that run on it to their end, for every harness. A message sent the moment such a turn ends goes to the harness as it starts again, Codex too, whose app-server stops then. A removed key where a variable holds one stops nothing. `/api/harnesses` names every profile (`known`), which a key's row reads for who stands on it.
- 2026-12-25 (S3-1): HARNESS-LIST-01, HARNESS-STATE-01, HARNESS-USE-01 and HARNESS-TIME-01 are built. The app's start and a harness's model list say its state too, so a composer and the sidebar have it without a question of their own. A server that is still starting is waited out by its check. In Projects the switches have a sentence of their own. Installing, updating and signing in lead to the classic UI until their items are built.
- 2026-12-24 (S2-acp2): HARNESS-ANTIGRAVITY-01: Install and Update get Google's own program, as the list names it now, from the classic's Settings too (check g).
- First written for `spec-M3` (M3-spec).

```
Harnesses                                            Read at 14:05    Refresh
The programs that do the work

2 harnesses have a newer version                                   Update all
Keep harnesses up to date                                              ( on )

  v  Trebell Native   Ready                OpenAI API       Provider and key
  v  Codex            Ready       0.181.0  ChatGPT Plus               Update
  !  Claude Code      Signed out  2.1.330                            Sign in
  o  Cursor           Not installed                     Open Cursor's page
  v  Grok Build       Ready       1.0.41   Signed in
  .  OpenCode         Starting    2.2.5
  o  Antigravity      Off
  !  Muse Code        No API key  1.4.14                           Add a key
  +  Add a harness

More
```

## The settings of this section

"Found by" is what else the search of Settings finds a setting by (SETTINGS-SEARCH-01). One of a harness or of a profile is found once for each harness it is there for. "First" is in view when its row is open, "More" in the fold.

Of the whole section:

| Id | Name | Kind, and as it comes | Kept in | Place | Found by | Item |
|---|---|---|---|---|---|---|
| `harnesses.updateAll` | Update all | action, from two newer versions on | S3-22 | First | upgrade, newer version, latest | HARNESS-UPDATE-01 |
| `harnesses.keepUpdated` | Keep harnesses up to date | switch, off | `harnessAutoUpdate` (S3-25) | First | automatic update, auto update, upgrade | HARNESS-AUTO-01 |
| `harnesses.add` | Add a harness | action | `addedHarnesses` (S3-35) | First, the list's last row | Agent Client Protocol, ACP, custom agent, other agent, own program | HARNESS-ADD-01 |
| `harnesses.checkTime` | Time for checks | choice, Normal | `harnessCheckTime` (S3-36) | More | timeout, slow computer, not answering, wait | HARNESS-TIME-01 |

Of one harness, in its row:

| Id | Name | Kind, and as it comes | Kept in | Place | Found by | Item |
|---|---|---|---|---|---|---|
| `harness.use` | Use {harness} | switch, on; a project can have its own | `harnessesOff` (S3-21) | First | enable, disable, hide, turn off, switch off | HARNESS-USE-01 |
| `harness.install` | Install, Update, Remove this copy | action | S3-22 | First; Remove in More | set up, download, uninstall, version | HARNESS-INSTALL-01, HARNESS-UPDATE-01 |
| `harness.runsOn` | Runs on | choice, Its own sign-in | the profile's `auth` | First; not for Cursor | API key, plan, billing, how it pays | HARNESS-KEY-01 |
| `harness.signIn` | Sign in, Sign out, Use another account | action | the harness's own program (S3-26) | First, on its own sign-in | log in, login, log out, logout, account, password, switch account | HARNESS-SIGNIN-01 |
| `harness.key` | {Provider} API key | key, none | the provider's one key (PROVIDER-KEY-01) | First, on an API key | what finds "Runs on"; "token" and "secret" find the key in Models | HARNESS-KEY-01 |
| `harness.profiles` | Profiles | list, the harness's own one | `agentRuntimeInstances` (S3-28) | First | second account, work account, private account, several accounts | HARNESS-PROFILE-01 |
| `harness.own` | Codex's own features | list, as Codex has them | Codex itself (S3-34) | More | plugins, marketplace, memory, hooks, apps, connectors, experimental, sandbox, config.toml | HARNESS-CODEX-01 |

Of one profile, kept in the profile (S3-28). With one profile, "Runs on", the account and the key stand in the harness's row instead:

| Id | Name | Kind, and as it comes | Field | Place | Found by | Item |
|---|---|---|---|---|---|---|
| `profile.name` | Name | text, the harness's name | `displayName` | First | rename | HARNESS-PROFILE-01 |
| `profile.colour` | Colour | choice, none, of eight | `colour` | First | color, mark, label | HARNESS-PROFILE-01 |
| `profile.wayIn` | Sign in with (Antigravity) | choice, A Google account | `wayIn`, `cloud` | First | Google account, company, enterprise, Vertex, cloud project, region | HARNESS-ANTIGRAVITY-01 |
| `profile.chrome` | Use your own Chrome (Claude Code) | switch, off | `chrome` | First | browser, extension, Edge | HARNESS-CLAUDE-01 |
| `profile.program` | Program | text, found by itself | `binaryPath` | More | path, executable, binary | HARNESS-ENV-01 |
| `profile.folder` | Settings folder (Codex, Claude Code) | text, the harness's usual one | `homePath` | More | CODEX_HOME, CLAUDE_CONFIG_DIR, config directory, home folder | HARNESS-ENV-01 |
| `profile.signInFolder` | Sign-in folder (Codex) | text, the settings folder | `shadowHomePath` | More | auth.json, share chats | HARNESS-ENV-01 |
| `profile.server` | Server address (OpenCode) | text, none | `serverUrl` | More | URL, port, serve | HARNESS-ENV-01 |
| `profile.compactAt` | Compact at (Claude Code) | number, left to Claude Code | `autoCompactWindow` | More | compaction, context window, tokens | HARNESS-CLAUDE-01 |
| `profile.variables` | Variables (not Trebell Native) | list, none | `environment`, `approvedEnvironmentKeys`, a key store | More | environment variables, env, proxy, toolchain | HARNESS-ENV-01 |
| `profile.options` | Start options (Codex, Claude Code) | list, none | `options` | More | flags, arguments, command line | HARNESS-ENV-01 |

"What you changed" (SETTINGS-CHANGED-01) counts `harnessesOff`, `harnessAutoUpdate` and `harnessCheckTime`. Profiles, sign-ins, keys and added harnesses are the person's own and are never put back.

## The list

### HARNESS-LIST-01 The list and its rows

- **Milestone:** M3.
- **What the person sees:** the section's head says when the harnesses were last checked and holds Refresh. Under it stand "Update all" once two or more have a newer version (HARNESS-UPDATE-01), and "Keep harnesses up to date" (HARNESS-AUTO-01). Then one row for each harness, always in this order: Trebell Native, Codex, Claude Code, Cursor, Grok Build, OpenCode, Antigravity, Muse Code, then added ones by name; and last "Add a harness" (HARNESS-ADD-01). "Time for checks" (HARNESS-TIME-01) is under More at the section's end.

  A row is one line: a mark, the name, the state in a word (HARNESS-STATE-01), the version, what it runs on ("ChatGPT Plus", "OpenAI API key", "3 providers", by HARNESS-SIGNIN-01's account), and one main action. The main action stands in this line alone and is not said again in the opened row. A newer version that Trebell Code cannot put in place itself stands behind the version, "0.183.0 is out", with no action.

  A press on a row opens it in place and closes the one that was open. Opened it holds, in this order and only what applies:
  1. what the state means and what to do, in a sentence, with the program's own words under it when it gave some;
  2. the version line: the newer version and what Update runs, or how to update it by hand (HARNESS-UPDATE-01);
  3. "Use {harness}" (HARNESS-USE-01);
  4. while the harness has one profile: "Runs on" and the key (HARNESS-KEY-01), or the account with "Use another account" and "Sign out" (HARNESS-SIGNIN-01). Where the harness does not say whether there is one, Sign in stands in its place;
  5. Profiles (HARNESS-PROFILE-01). With more than one, point 4 stands in each profile;
  6. More: the harness's own features (HARNESS-CODEX-01), where its program is and who installed it, and "Remove this copy" for one Trebell Code downloaded (HARNESS-INSTALL-01).

  A harness with several profiles reads "1 of 2 profiles ready" in place of its state. Profiles that are switched off are not counted. Its mark is Ready's when one of them is ready, else that of its own profile, and its main action is Install, Update or none: what a profile needs stands in that profile.

  Trebell Native's row has only point 1, the provider it calls and "Provider and key", which goes to Models in Settings. Its states are Ready, No API key and Key refused, by PROVIDER-KEY-01.
- **States:** the list: not checked yet (every row reads Checking) / checked / being checked again (the rows stand, the head reads "Refreshing") / could not be read. A row: closed / open / its action under way.
- **Data:** S3-20. `GET /api/agent-runtimes?as=known` answers at once, in the shape the route has today (`snapshot`, `src/agent-runtime-manager.mjs:1860-1892`), with what the server knows of this computer's harnesses, and starts the checks that are due; `&refresh=1` makes every check due, reads PATH again (`:1853-1859`) and asks for the newest versions. Refresh in a row asks that harness alone: `{"action":"probe","instanceId","refresh":true}` (`src/gui-server.mjs:2618-2621`, which takes no `refresh` today) answers with its new status. To what the route answers today `as=known` adds, in each status, `state`, `why` and `note` (S3-30), `checking` and `checkedAtMs`, and in each definition `off` (S3-21), `installWith`, `installPage` and `installHost` (S3-22), `signInWith` (S3-26), `maker` and `terms` (S3-28), `usagePage` (S3-70, USAGE-LEFT-01), `chats` (S3-80, WELCOME-ASK-01) and `settings`. With the feature `harnesses` in its hello (WIRE-HARNESS-01), a window gets each status as its check ends, and `{"list":true}` when profiles, added harnesses or what is switched off changed, whoever changed it: it then reads the list again. A request without `as` answers as today.

  The same status stands in `harnessStatus` of `GET /api/bootstrap`, for the app's default harness, and in `status` beside the answer of `GET /api/models?harness=`, for the profile whose models were asked for (WIRE-COEXIST-02).

  ```
  → GET /api/agent-runtimes?as=known
  ← {"definitions":[{"id":"codex","name":"Codex","off":false,"installWith":"npm","installPage":null,"installCommand":"npm install -g --allow-scripts=@openai/codex @openai/codex",
        "signInWith":"account","maker":"OpenAI","terms":"https://openai.com/policies/","usagePage":"https://chatgpt.com/codex/settings/usage","chats":{"here":true},
        "settings":["use","signIn","runsOn","profiles","own","name","colour","program","folder","signInFolder","variables","options"]}],
     "instances":[{"id":"codex-default","kind":"codex","displayName":"Codex","enabled":true,"auth":"sign-in","colour":null}],
     "statuses":[{"id":"codex-default","kind":"codex","state":"ready","why":null,"note":null,"checking":true,"checkedAtMs":1766550000000,"available":true,"version":"0.181.0",
        "account":{"by":"sign-in","label":"ChatGPT Plus","address":"sam@example.com","organization":null},"update":{"current":"0.181.0","latest":"0.183.0","newer":true,"canUpdate":true,"by":"npm"}},
       {"id":"claude-default","kind":"claude","state":"checking","checking":true,"checkedAtMs":null,"available":false}]}
  ← {"method":"trebell/harness/changed","params":{"status":{"id":"claude-default","kind":"claude","state":"signed-out","why":null,"checking":false,"checkedAtMs":1766550004000,"available":false}}}
  ```

  `settings` names the rows of the tables above that this harness has, by their ids without `harness.` and `profile.`, so that the UI decides none by a harness's name (SETTINGS-ROW-01). Install and Update show by `installWith` and the status, and a key's field by "Runs on". Trebell Native has none. Every other has `use` and `signIn`, and beside them:

  | Harness | `settings` |
  |---|---|
  | Codex | `runsOn`, `profiles`, `own`, `name`, `colour`, `program`, `folder`, `signInFolder`, `variables`, `options` |
  | Claude Code | `runsOn`, `profiles`, `name`, `colour`, `chrome`, `program`, `folder`, `compactAt`, `variables`, `options` |
  | Cursor | `profiles`, `name`, `colour`, `program`, `variables` |
  | Grok Build, Muse Code | Cursor's and `runsOn` |
  | OpenCode | Cursor's, `runsOn` and `server` |
  | Antigravity | Cursor's, `runsOn` and `wayIn` |
  | One the person added | `variables`, `options`, and `program` for a program on this computer |

  The names, `definitions` (`src/agent-runtime-manager.mjs:38-47`, `:560`); Trebell Native's provider and whether it has a key, `GET /api/providers` (`src/gui-server.mjs:2740`).
- **Rules:**
  - The order never changes with a state, an update or a switch.
  - A check that is due: a harness's own answer older than 10 seconds, a version once its program's file changed or on Refresh, the newest version once the pace of SETTINGS-BACKGROUND-01 has passed since it was read (2 hours today), and with `general.versions` off on Refresh alone. Moving between sections of Settings so starts no harness twice in 10 seconds, and an answer from an hour before is never shown as the present one (LEDGER-HARN-24).
  - A harness that is switched off is not checked. Opening its row checks it once.
  - The list is answered before the first check begins, and the checks begin one after the other, each in a turn of the server's of its own: starting programs holds the server up, and nobody waits for all of them (PERF-P12). The names in the folders of PATH are read once for all checks, beside the server's other work, and a harness that stands in none of them is missing without anything being started for it. What was installed or taken away is looked for in folders read anew.
  - Looking at a harness never installs anything: a version manager is told to stay offline (`#statusEnv`, `src/agent-runtime-manager.mjs:842-847`).
  - Refresh finds a harness that was installed since Trebell Code started, also where the login shell is slow (`src/path-refresh.mjs:60-73`).
  - When a later read fails the rows keep their words, and the head says "Could not check the harnesses again. This is from {time}." with the reason and Retry, so that an old answer never passes for the present one (LEDGER-HARN-74). With nothing read yet the failure stands in the list's place.
  - "Read at" is the time of the oldest answer in the list.
  - A count names one thing in the singular and any other number in the plural, and shows only for rows on screen or for a list that was read and is empty (LEDGER-HARN-71).
  - An identifier a harness reports (`mcp_server_config`, `highRiskCyberActivity`) reads as words ("MCP server config"), a harness by its name, one Trebell Code does not know by its own identifier in words, and prose stays as it came (LEDGER-HARN-72; `humanizeIdentifier` and `agentName`, `ui/src/display-labels.js:26-36`).
  - A command inside a sentence is set as code, breaks only between its words, and has Copy where the person is to run it.
  - From M4 `GET /api/agent-runtimes?as=known&environmentId=` answers for that place in the same shape, and `trebell/harness/changed` has `environmentId` for a harness there (S4-102). Install, update, sign in and out, and the program to start take it too, as `install` and `authCommand` do today (`src/agent-runtime-manager.mjs:898-934`); Antigravity is installed on this computer alone.
- **Checks:**
  - a. Given nothing checked yet and Claude Code answering after 8 s, when Settings opens, then all 8 rows show at once in the order above, each reading Checking, Codex's changes as its check ends, and Claude Code's 8 s later, with no row ever reading "Not answering" meanwhile.
  - b. Given the section left and opened again within 10 s, then its rows show as they were and no harness is started; given an hour between, then OpenCode is asked again once.
  - c. Given a harness installed while Settings is open, when the person presses Refresh, then its row finds it.
  - d. Given a second read that answers 500, then the rows stay, the head says the check failed with the reason, and Retry reads again.
  - e. Given Codex with the profiles Codex (ready) and Work (signed out), then its row reads "1 of 2 profiles ready", and opened, each profile has its own state and Work has Sign in.
  - f. Given Trebell Native's row, when the person presses "Provider and key", then Models shows with the provider in view.
  - g. Given six harnesses whose programs each hold the server for a tenth of a second as they start, when Settings opens, then the list comes before the third is asked, and another request is answered between two of them.
- **Test hooks:** `data-tb="harness.row"` with `data-tb-harness`, `data-tb-state` and `aria-expanded`; `data-tb="harness.main"` with `data-tb-action="provider|install|page|update|version|remove|signIn|addKey|replaceKey|refresh"`; `data-tb="harness.state"`, `data-tb="harness.version"`, `data-tb="harness.newer"`, `data-tb="harness.runsOn"`, `data-tb="harness.about"`, `data-tb="harness.said"`, `data-tb="harness.command"`; `data-tb="harness.readAt"` and `data-tb="harness.refresh"` in the section's head; schema `harnessChanged`.
- **Sources:** `src/agent-runtime-manager.mjs:38-47`, `:842-852`, `:1853-1892`; `src/path-refresh.mjs:60-73`; `src/login-shell-environment.mjs:5-23`; `ui/src/components/SettingsPage.jsx:25`, `:481-494`, `:1237-1255`; `ui/src/display-labels.js:4-36`; LEDGER-HARN-24, LEDGER-HARN-40, LEDGER-HARN-41, LEDGER-HARN-42, LEDGER-HARN-71, LEDGER-HARN-72.

### HARNESS-STATE-01 A harness's state

- **Milestone:** M3.
- **What the person sees:** one word for each state, the same in the row, in Welcome, on Usage, in About and in the notice of a harness that is not ready, and one main action that helps. Opened, the row says in a sentence what it means.

  | `state` | Word | The sentence | Main action |
  |---|---|---|---|
  | `off` | Off | Switched off. It is not offered for new threads, and its threads stay. | its switch |
  | `checking` | Checking | none | none |
  | `not-installed` | Not installed | {harness} is not on this computer. | Install, or its maker's page (HARNESS-INSTALL-01) |
  | `installing` | Installing, Updating or Removing | the step of its job, in the job's own line, with Cancel where it can be stopped | the same word, which takes no press |
  | `signed-out` | Signed out | No account is signed in to {harness}. | Sign in |
  | `signing-in` | Signing in | what the sign-in waits for, in its job's own line, with Cancel | none |
  | `no-key` | No API key | {harness} is set to run on an API key, and none is saved. | Add a key |
  | `key-refused` | Key refused | {provider} refused the saved key. | Replace the key |
  | `wrong-version` | This version does not work here | by `why`, naming the version to install (HARNESS-VERSION-01) | Install {version} |
  | `starting` | Starting | {harness} is getting ready. This changes by itself. | Refresh |
  | `no-models` | No models | {harness} answers, and lists no models. | Refresh |
  | `not-answering` | Not answering | by `why`, below | Refresh |
  | `ready` | Ready | none, or by `note`, below | Update when there is a newer version, else none |

  | `why` | The sentence |
  |---|---|
  | `unfinished` (`not-installed`) | The install of {harness} did not finish. Install puts it there again. |
  | `companion` (`not-installed`) | Antigravity's own app is on this computer. Trebell Code needs its program too, which Install gets. |
  | `no-provider` (`signed-out`) | No model provider is connected to OpenCode yet. |
  | `timed-out` | {harness} did not answer in {count} seconds. A slow computer can need longer. (with "Give it more time", HARNESS-TIME-01) |
  | `ended` | {harness} stopped with an error when it was checked. |
  | `cannot-start` | {harness} could not be started. |
  | `account-unread` | Trebell Code could not find out which account Codex uses. |
  | `models-unread` | {harness} could not list its models. |
  | `server-password` | The OpenCode server at this address did not take the password. Set OPENCODE_SERVER_PASSWORD under Variables, as a secret. |
  | `server-closed` | The OpenCode server at this address wants a password, and Trebell Code gives one only to an OpenCode 1.x it starts itself. Leave the address empty, and it starts one. |
  | `server-away` | Nothing answers at the address of this OpenCode server. |
  | `no-ipv6` | Antigravity needs IPv6, which this computer has switched off. |
  | `no-folder` | The folder of this profile belongs to a user this computer does not have. |
  | `too-old`, `too-new`, `fault` (`wrong-version`) | HARNESS-VERSION-01's |

  | `note` on `ready` | The sentence |
  |---|---|
  | `own-endpoint` | Its requests go to an address of your own, which holds the sign-in. The first message tells whether it works. |
  | `own-provider` | Its own settings name the model provider, which needs no sign-in here. |
  | `sign-in-unchecked` | {harness} does not say whether it is signed in. The first message tells. |
  | `old-key` (Antigravity) | what became of the key an older Trebell Code kept for Antigravity alone, in the server's words, until that key or "Runs on" changes |

- **States:** those of the first table.
- **Data:** S3-30. `state` is worked out where the status is (`probe`, `src/agent-runtime-manager.mjs:1351`), from what the checks already find. It is the first of these that holds:
  1. `off`: the harness or the profile is switched off.
  2. `installing`, `signing-in`: a job of this program or profile runs or waits (S3-12).
  3. `checking`: there is no answer yet.
  4. `not-installed`: `installed` is false, or an install never finished (`unfinishedInstall`, `:105`; Muse Code's launcher that has not fetched it, `:1618`).
  5. `wrong-version`: `compatibility.status` is `broken` or `unsupported` (`src/harness-releases.mjs:55-63`).
  6. `no-key`: `keyMissing` (`src/agent-runtime-manager.mjs:1450`).
  7. `key-refused`: its provider refused the key when it was asked last (PROVIDER-KEY-01).
  8. `starting`: `serverStarting` (`:1582`).
  9. `not-answering`, as nothing was read of a sign-in: the version check could not start or ended with an error (`:1482`, `:1523`, `:1525`, `:1620`), or a server refused its password (`:1579`). Three of these answer `authenticated` false today, which says nothing here.
  10. `signed-out`, as one was read as missing: `authenticated` is false, OpenCode has no provider connected (`:1585`), or Muse Code lists no models while on its own sign-in (`:1631`).
  11. `not-answering`: any other check ran out of time or failed. These are the version (`:1523`), but not for a Codex whose account answered after it (`:1490`), Codex's account (`:1488`), OpenCode's list (`:1583`), and Muse Code's version and list (`:1620`, `:1629`).
  12. `no-models`: a list was read, and nothing is in it.
  13. `ready`.

  `why` is `timed-out` for each of them that ran out of time, and `seconds` the limit that did; `ended` and `cannot-start` tell a version check that ran from one that did not (`versionCheckFailure`, `:191-196`). A server that refuses is `server-password` for an OpenCode 2.x, which is sent the profile's password, and `server-closed` for a 1.x (`openCodeServerPassword`, `src/harness-status-words.mjs:57-63`); one that does not answer at the profile's `serverUrl` is `server-away`. Any other failure to read Codex's account is `account-unread`, and to read a list `models-unread`. `no-folder` is a profile's folder under a user this computer does not have (`src/local-home-path.mjs:30-38`), `no-ipv6` what Antigravity's last start said (`antigravityIpv6Failure`, `src/antigravity-auth.mjs:181-185`).

  `note` on `ready` is `own-endpoint` (`src/agent-runtime-manager.mjs:1541`); `own-provider` for a Codex without an account whose provider wants no OpenAI sign-in (`src/codex-account-probe.mjs:66-76`); `old-key` while the settings hold `antigravityKeyNote` (`src/agent-runtime-manager.mjs:1508`); and `sign-in-unchecked` for a harness on its own sign-in that did not say whether it has one: Muse Code each time (`:1632`), Claude Code, Cursor and Grok Build when that could not be read (`:1543`, `:1553`, `:1568`).

  `available`, as today, says whether a message can go. `said` is the first line the program printed (`versionCheckEnded`, `:197-202`) or the reason a provider gave. It shows under the sentence as it came, but for keys, tokens and sign-ins in it, which the server covers before it answers (`redactSecretText`, `src/secret-redactor.mjs:584`). `detail` is today's `message`, a sentence of the server's that names places the new UI does not have: it shows only for a `why` the window does not know, and for `old-key`, where it is the note alone (`antigravityKeyNote`, `src/legacy-harness-key-migration.mjs:16-18`).

  ```
  ← {"id":"opencode-default","kind":"opencode","state":"not-answering","why":"timed-out","seconds":10,"said":null,"available":false,"version":null}
  ← {"id":"cursor-default","kind":"cursor","state":"not-answering","why":"ended","said":"Error: Cannot find module 'index.js'","available":true,"version":null}
  ```

- **Rules:**
  - Only a program that is not there, or whose install never finished, reads Not installed. One that is slow, hangs or ends in an error is there, reads Not answering and is not offered a sign-in, since nothing is known of it (LEDGER-HARN-16).
  - Not answering does not stop a message where the harness may still run: `available` decides, and its composer lets it go. OpenCode without its version is the exception, as the version chooses how Trebell Code speaks to it (`src/agent-runtime-manager.mjs:1515-1524`).
  - Sign in is the main action only for a sign-in that was read as missing, never for one that could not be read (LEDGER-HARN-18), and also when the version check ran out of time but the account answered (LEDGER-HARN-17). With the note `sign-in-unchecked` it stands in the opened row alone, in the account's place, as the harness may be signed out all the same (LEDGER-HARN-22).
  - A sign-in token a harness renews while it is asked is not a sign-out: Grok Build is asked a second time before it reads Signed out (`src/agent-runtime-manager.mjs:1561-1567`).
  - A Claude Code whose settings or variables send its requests to an address other than Anthropic's own is ready with the note, and has no Sign in (P-280; `src/agent-runtime-manager.mjs:216-220`, `:1538-1541`).
  - Starting holds while OpenCode's server loads. The check goes on behind it, and its answer changes the row with no press (P-288; `src/agent-runtime-manager.mjs:1296-1324`).
  - On Windows a harness that WinGet or pnpm put behind a small launcher file is followed to its real program and reads as any other (P-281; `src/windows-command-shim.mjs:109-150`).
  - The state is told by its word and a mark, never by colour alone (PRIN-LOOK-01): the ink check for Ready; the working mark for Checking, Starting, Installing, Updating, Removing and Signing in, still while it waits for the person; an empty ring for Off and Not installed; the failed mark for Not answering, Key refused and a version that does not work; the needs-you mark for the others. Nothing at rest is green, which marks live work only.
  - The words are the new UI's, by `state`, `why` and `note`. The notice of a harness that is not ready, and the line in a composer that cannot send to it, say the row's sentence after "{harness} is not ready." (LAYOUT-NOTICES-01), and lead to the row.
- **Checks:**
  - a. Given Claude Code answering `--version` after 8 s through a gateway, OpenCode never answering it, Cursor ending it with an error, Grok Build naming its sign-in only at the second ask and no Codex, then the rows read Ready with the gateway's sentence, Not answering with 10 seconds named, Not answering with what Cursor printed, Ready, and Not installed; and none of them has Sign in.
  - b. Given a Codex whose version check ran out of time and whose account needs a sign-in, then it reads Signed out with Sign in; signed in, it reads Ready with its version.
  - c. Given OpenCode with no provider, then with one that lists no models, then with models, each followed by Refresh, then its row reads Signed out, No models, Ready.
  - d. Given an OpenCode profile at a server of its own that answers 401, then it reads Not answering and says what to do about the password, for an OpenCode 2.x and for a 1.x.
  - e. Given an OpenCode 2 that is not ready to list its models for 30 s, then the row reads Starting and becomes Ready with no press.
  - f. Given Muse Code whose model list fails, then the row says it could not list its models with Muse's own reason, and Refresh lists them once it works. Its models listed, it reads Ready with no main action, and opened it says that it does not say whether it is signed in, with Sign in under that.
  - g. Given the same status, then the word in the row, in Welcome and in the notice is the same.
  - h. Given a Codex whose version check ends with an error, then its row reads Not answering with the line it printed, and has no Sign in; given a token in that line, then neither the page nor the server's answer holds it.
- **Test hooks:** `data-tb-state` and `data-tb-why`, `data-tb-note` on `data-tb="harness.row"` and `data-tb="harness.profile"`.
- **Sources:** `src/agent-runtime-manager.mjs:93-108`, `:181-208`, `:1436-1633`; `src/harness-status-words.mjs:5-63`; `src/harness-releases.mjs`; `ui/src/harness-check.js`; `ui/src/components/SettingsPage.jsx:195-220`; LEDGER-HARN-16, LEDGER-HARN-17, LEDGER-HARN-22, LEDGER-HARN-25, LEDGER-HARN-74.

### HARNESS-USE-01 Only the harnesses you use

- **Milestone:** M3.
- **What the person sees:** each harness but Trebell Native has the switch "Use {harness}". Off, the harness is gone wherever one is chosen: the start screen's list, "New threads start with" and the choice for a used-up plan. Its row stays, reads Off and stands in its place. Its threads stay in the sidebar and go on as before. For one project the same list of switches stands in Projects (SETTINGS-PROJECTS-01): there a harness can be let in that is off for all others, or shut out.
- **States:** on (as it comes) / off / a project's own list.
- **Data:** S3-21. The setting `harnessesOff`, a list of harness ids, `[]` as it comes; `native` and names the server does not know are dropped. It joins `PROJECT_SCOPED_SETTING_KEYS` (`src/trebell-state.mjs:138`): a project's own list is its whole list and takes the general one's place. `GET /api/harnesses` (`harnessChoices`, `src/harness-profile.mjs:14-24`; `src/gui-server.mjs:3907`) leaves the ones that are off out, for the project named in `path` and `environmentId`, and gives each profile its `colour` and `usedUp`, whether its plan is used up; `first` in the request names the profile a draft would start in, whose limits the server reads again when they are old (S3-62, PROVIDER-FALLBACK-01). A status pushed with the feature `harnesses` has `usedUp` too. Beside them it gains `known`: every profile there is, offered or not, and every one that was removed, with its name and colour, for the rows and headers of threads that run in one. A new thread for a harness that is off is refused as for one with no profile turned on (`profile-unavailable`, `src/turn-submit.mjs:562`), and an existing thread is not. The same holds for a profile's own switch, `enabled`, which today stops its threads too (`src/agent-relay.mjs:1585`, `:3179`).

  ```
  → POST /api/settings {"harnessesOff":["cursor","muse"]}
  → GET /api/harnesses?path=H%3A%2Fwork%2Fparser
  ← {"harnesses":[{"harness":"native","profiles":[]},{"harness":"codex","profiles":[{"id":"codex-default","name":"Codex","colour":null},{"id":"codex-work","name":"Work","colour":"teal","continues":["codex-default"]}]}],
     "known":[{"id":"codex-default","harness":"codex","name":"Codex","colour":null},{"id":"codex-work","harness":"codex","name":"Work","colour":"teal"},
       {"id":"cursor-default","harness":"cursor","name":"Cursor","colour":null,"off":true},{"id":"claude-3b90","harness":"claude","name":"Client","colour":"pink","gone":true}]}
  ```

- **Rules:**
  - Off means not offered. It signs nothing out, removes nothing and stops nothing.
  - A harness that is off is not checked, not counted by Update all, not updated by itself, and no notice speaks of it unless the open thread runs in it.
  - A draft whose harness is switched off starts where PROVIDER-START-01 says next; its text and files stay.
  - Each profile has a switch of its own, "Use this profile" (HARNESS-PROFILE-01); a harness whose profiles are all off is not offered either.
  - The switch says where its value comes from as any setting a project can have does (SETTINGS-SOURCE-01). Under one harness a project counts as differing only when its list treats that harness otherwise than the general one does. In Projects the switches are one setting: a change there gives the project its own list, and "As for all projects" takes the whole list away.
  - The classic UI does not know the setting and goes on listing every harness.
- **Checks:**
  - a. Given Cursor switched off, then the start screen's list has no Cursor, a Cursor thread opens and takes a message, and no Cursor process starts when Settings opens.
  - b. Given Cursor off for all and let in for the project "parser", then a draft in "parser" offers Cursor and one in another project does not.
  - c. Given a draft on Cursor, when the person switches Cursor off, then the draft keeps its text and names another harness.
- **Test hooks:** `settings.row` with `data-tb-setting="harness.use"` and `data-tb-harness`.
- **Sources:** `src/harness-profile.mjs:1-24`; `src/agent-runtime-manager.mjs:624`; `ui-next/src/app/harness-choices.ts:20-46`; COMPOSER-HARNESS-02; SETTINGS-SOURCE-01.

## Installing and updating

### HARNESS-INSTALL-01 Installing a harness, and removing a copy

- **Milestone:** M3.
- **What the person sees:** a harness that is not on this computer has Install. One press starts it, with no question: the opened row and the button's tooltip name what it runs. The job shows in the row as any slow action does, and ends as "Installed {version}", after which the main action is the next thing that is missing, Sign in or Add a key.

  | Harness | Install runs |
  |---|---|
  | Codex, Claude Code, OpenCode, Grok Build | npm (`npm install -g`): `@openai/codex`, `@anthropic-ai/claude-code`, `opencode-ai` (OpenCode 1.x), `@xai-official/grok` |
  | Muse Code | Meta's own installer for this system, then Muse Code once with its updates on, which fetches the program |
  | Antigravity | a download of Google's program (HARNESS-ANTIGRAVITY-01) |
  | Cursor | nothing: "Open Cursor's page" opens it, and Refresh finds Cursor afterwards |
  | One the person added | HARNESS-ADD-01 |

  When it does not work the row says why, and what helps:

  | `code` | Words |
  |---|---|
  | `no-npm` | {harness} is installed with npm, which comes with Node.js. Install Node.js, then press Install again. (with "Open Node.js's page") |
  | `no-room` | {harness} needs {needed} and {free} is free on the drive of {folder}. |
  | `bad-download` | The download is not the file {harness}'s maker lists. Nothing was installed. |
  | `not-for-here` | {harness} is not made for this computer. |
  | `offline` | The download could not be reached. |
  | `did-not-start` | {harness} was put in place and did not start. |
  | `too-long` | It did not finish in {count} minutes, so Trebell Code stopped it. |
  | `tool-failed` | {tool} ended with an error. |
  | `in-use` | Another program still uses {harness}. Close it, then try again. |
  | `unmoved`, `tool-behind` | HARNESS-UPDATE-01's: the update ran and changed nothing; the tool has no newer version yet |

  A copy of Antigravity that Trebell Code downloaded itself has "Remove this copy" under More, with its size; an added harness goes whole (HARNESS-ADD-01). It asks first: "Remove Trebell Code's copy of {harness}? This frees {size}. Its sign-in and its threads stay."
- **States:** not installed / installing (waiting, running) / installed / failed.
- **Data:** S3-22. Today's install (`action:"install"`, `src/gui-server.mjs:2622-2628`; `install`, `src/agent-runtime-manager.mjs:934-949`) asked with `"job":true`: it answers at once with a job of the kind `harness.install`, or `harness.update` when the harness is there, and `version` names a release other than the newest. `action:"remove"` takes away a copy of Trebell Code's own, as `harness.remove`. A job that went through has `result` `{"version"}`; a failed one's `error` has `code` and `facts` (`{"neededMb":764,"freeMb":120,"folder":"H:\\trebell"}`) beside the message. Its steps read, in the server's words: Waiting for {harness}, Waiting for {count} turns to end, Installing with {tool}, Updating with {tool}, Downloading, Waiting for the connection, Unpacking, Checking that it starts, Removing. What Install runs, as it shows, is the definition's `installCommand` (`src/agent-runtime-manager.mjs:1888-1889`), empty for a download and a page. `installWith` is `npm`, `installer`, `download`, `page` or null, and `installPage` the address of a page to open: `https://cursor.com/cli` for Cursor; Node.js's is `https://nodejs.org`. `installHost` is where a download comes from. `copy` in the status, `{"version","bytes"}`, is a copy of Trebell Code's own. From the press to the job's end the status of every profile that runs the program is `installing`, with `work`, which is `install`, `update` or `remove`; `available` stays as it was, as an update that waits stops no message. New: Grok Build's package for a first install (`npmPackageFor`, `:111`, knows it; `INSTALLABLE_PACKAGES`, `:85-92`, does not), and running Meta's installer (`museInstallCommand`, `:306-308`) in place of naming it. Time limits as today: 10 minutes, 30 for Muse Code (`:1010-1012`).

  ```
  → POST /api/agent-runtimes {"action":"install","runtime":"claude","instanceId":"claude-default","environmentId":null,"job":true}
  ← 202 {"job":{"id":"job-81","kind":"harness.install","target":{"harness":"claude","profile":"claude-default"},"state":"running","step":"Installing with npm","percent":null,"startedAtMs":1766550000000,"endedAtMs":null,"canCancel":false,"needs":null,"result":null,"error":null}}
  → POST /api/agent-runtimes {"action":"remove","runtime":"antigravity","job":true}
  ```

- **Rules:**
  - One install of a harness runs at a time. A press in another window shows the one that runs (`install-running`, `src/agent-runtime-manager.mjs:937-941`). Installs and updates that run npm wait for each other, whichever harness they are for, as they write to one folder; the one that waits says for which.
  - No key or sign-in reaches an installer (`installEnvironment`, `src/agent-runtime-manager.mjs:452-455`), and what npm or another tool printed shows with keys, tokens and sign-ins covered, as what a check prints does (HARNESS-STATE-01).
  - Before it says that npm or uv is not there the server reads PATH again (`src/path-refresh.mjs:60-73`), so that Install works once Node.js was put there, and Trebell Code need not start again.
  - A job that waits, and a download, can be cancelled. npm, an installer and a tool's own command run to their end, as one stopped half way leaves a program that does not start.
  - An install counts as done only when the program the profile runs starts and says its version (`src/agent-runtime-manager.mjs:1018-1022`).
  - An install that never finished reads Not installed with `unfinished`, and Install puts the release npm recorded there again, or for Muse Code runs its launcher once with updates on. A program that is there and fails for a reason of its own, such as its config file, has no Install or Update for it: its row says what the check printed (LEDGER-HARN-7).
  - A file is unpacked only with room for the download, what it unpacks to and 512 MB more, and nothing is changed until the new copy has started once (LEDGER-HARN-1).
  - Remove closes the sessions at rest that run the copy and waits for those with a turn, as an update does.
  - The line that says how it goes stands under the row's own, whether the row is open or not. Its end is said once: it is gone when the section is opened again.
  - A harness that is there but not where Trebell Code looks is named by its program's path (HARNESS-ENV-01).
- **Checks:**
  - a. Given no npm on this computer, when the person presses Install for Codex, then the row says it needs Node.js with the way to its page, and nothing is installed; given Node.js put there since, the next press installs Codex, with no restart.
  - b. Given an Antigravity download that is not the listed file, then one on a drive without room for the download, then one without room for what it unpacks to, then each says so with its sizes, and no file is left behind.
  - c. Given a Claude Code in npm's folder whose program does not start, when the person presses Install, then npm installs the recorded release in that folder, and the row reads Ready once it starts; given a Grok Build that fails on its config file, then its row shows that line and has no Install.
  - d. Given Trebell Code's own copy of Antigravity, when the person removes it, then its folder is gone, its sign-in and threads are there, and the row reads Not installed or finds Google's own program.
  - e. Given Enter held on Install, then one job starts.
  - f. Given an npm that fails and prints the address of a registry with a token in it, then the row shows its words and neither the page, the job nor the log holds the token.
- **Test hooks:** `data-tb="job"` with `data-tb-job="harness.install|harness.remove"` inside the row; `data-tb="harness.failure"` with `data-tb-code`, and `data-tb="harness.failure.page"` for a page that helps; `data-tb="harness.command"` with `data-tb="harness.copy"` where the person is to run it; `data-tb="harness.more"`, `data-tb="harness.program"`, `data-tb="harness.removeCopy"`, `data-tb="dialog.removeCopy"`.
- **Sources:** `src/agent-runtime-manager.mjs:85-108`, `:306-308`, `:924-1026`; `src/antigravity-runtime-installer.mjs:99-102`, `:157-221`; `src/harness-install-plan.mjs:271-284`; `ui/src/components/SettingsPage.jsx:569-630`; LEDGER-HARN-1, LEDGER-HARN-7.

### HARNESS-UPDATE-01 Updating one harness, and all of them

- **Milestone:** M3.
- **What the person sees:** a harness with a newer version that Trebell Code can put in place has Update. Opened, the row reads "{harness} {version} is out" with the command Update runs. With two or more such harnesses, "Update all" stands at the section's head: it updates them one after the other, "Updating 2 of 3", and each row says how its own went, "Updated to {version}" or why not. An update goes on when Settings is closed.

  Update uses whatever put the program there:

  | Installed by | Update runs |
  |---|---|
  | npm | npm, in the same folder, to that release |
  | Claude Code's, Codex's or Grok Build's own installer | the harness's own update, in the folder that copy lives in |
  | OpenCode's install script | OpenCode's own upgrade, told that the script installed it |
  | Meta's launcher (Muse Code) | the launcher's own update |
  | WinGet, Homebrew, pnpm, bun, Yarn, Volta, Vite+, mise | that tool's own command for this one program |
  | Trebell Code (Antigravity, an added harness) | a download, beside the copy in use |

  What none of these put there is updated by hand: the row says what is out, where the program is, and the command with Copy when it is known.

  Other things a row can say: "{version} is out. npm on this computer takes it from {date}."; "{tool} has no newer version yet."; "The OpenCode server at {address} still runs {version}. Restart it to use the new one."
- **States:** no newer version / newer, with Update / newer, by hand / newer, held by npm / updating (waiting for turns, for another update, or running) / updated / failed.
- **Data:** the newest version and who installs it: `update` in the status, `{"current","latest","newer","canUpdate","command","binary","message"}` (`#updateAdvisory`, `src/agent-runtime-manager.mjs:1235-1265`; Muse Code's, `:1121-1130`; `harnessInstallOwner`, `src/harness-install-plan.mjs:252-269`). `command` is what Update runs, or what the person is to run; `binary` is where the program is; `message` names places the new UI does not have and does not show. S3-22: `{"action":"update-all","job":true}` answers with one job for each program that has a newer version and is switched on, in the list's order; the first runs and the others wait. Each has its place among them in `batch` (SETTINGS-JOB-01), from which "Updating 2 of 3" counts.

  S3-23, who may update and to what. `update` gains `by` (`npm`, `own`, `launcher`, `download`, `winget`, `homebrew`, `pnpm`, `bun`, `yarn`, `volta`, `vite-plus`, `mise` or null), `tool`, its name, and `held`; and it has no `message`. `latest` is the newest release this program can go to, `canUpdate` says whether Trebell Code can put it in place, and `toolBehind` that the tool had nothing newer when it was asked. It is `null` for a harness that is not there and for Cursor, which keeps itself up to date:
  - A tool with a known command is run by Trebell Code when it is on PATH, with the install's own environment. The commands of `KEEPERS` (`src/harness-install-plan.mjs:132-141`) and Volta's (`:218`) name the release that Update offers in place of `@latest`, so that none brings another line or a version known to fail; pnpm gets `--allow-build` only from 10.4 on, as an older one refuses it (`:290-296`). The others are `brew upgrade` with the keg's name, `winget upgrade --id <id> --exact --silent --accept-source-agreements --accept-package-agreements --disable-interactivity` (shown as `winget upgrade --id <id> --exact`), and `mise upgrade <tool>` with the tool's name from its folder under `mise/installs`. These three, and a harness's own update, take the newest there is, so with them there is no Update while the maker's newest is of another line or known to fail. Without a known command, or without the tool, the row shows what to do as today.
  - npm's waiting period: where `npm config get min-release-age` or `npm config get before` names one, the newest version is the newest of its line that npm would take, by the dates of `npm view <package> time`, and `held` names a newer one with the day npm takes it (`fromMs`, null where npm is told a date). What `min-release-age-exclude` names waits for nothing.
  - A tool that has nothing newer yet ends the job with the code `tool-behind`, and Update is gone until the maker's next release.
  - OpenCode's script: `opencode upgrade <version> --method curl`, also when the profile's program is a small script that only starts `~/.opencode/bin/opencode`. After an OpenCode update, a profile whose server address is on this computer is asked its version again, and an older one is named in `update.serverVersion`, with the address in `update.serverAddress`.

  S3-24, in use at once and never in the middle. After an update, or a change of a profile (S3-28), the harness's or profile's sessions at rest close at once, and one with a turn, a request or background work closes when that ends; the thread's next message starts it again with its conversation. For Codex the same goes for each thread's app-server (`codexHeldReleases`, `src/gui-server.mjs:1427`), and its shared ones start anew once no turn uses them. The kept model lists of the harness go (`harnessCatalogs`, `:2372`; Claude Code's reads, `src/agent-runtime-manager.mjs:1815`), and windows get `agentRuntime/models/updated`. On Windows, where a program in use cannot be replaced, this comes before the update: the job waits for the turns to end and says for how many, and once none runs the sessions at rest close. A message sent while it waits still goes out, on the version that is there, and is waited for too; once the update runs, a start waits for it.

  ```
  → POST /api/agent-runtimes {"action":"update-all","job":true}
  ← 202 {"jobs":[{"id":"job-82","kind":"harness.update","target":{"harness":"codex","profile":"codex-default"},"state":"waiting","step":"Waiting for 1 turn to end","canCancel":true},
             {"id":"job-83","kind":"harness.update","target":{"harness":"claude","profile":"claude-default"},"state":"waiting","step":"Waiting for Codex","canCancel":true}]}
  ← {"id":"claude-default","kind":"claude","state":"ready","update":{"current":"2.1.330","latest":"2.1.331","newer":true,"canUpdate":true,"by":"winget","command":"winget upgrade --id Anthropic.ClaudeCode --exact","held":null}}
  ← {"id":"opencode-default","kind":"opencode","state":"ready","update":{"current":"1.18.32","latest":"1.18.32","newer":false,"canUpdate":true,"by":"npm","held":{"version":"1.18.40","fromMs":1766800000000}}}
  ```

- **Rules:**
  - Update is offered only for a version that is newer than the one the profile runs, comes from the channel its updater installs from, is in the same line (an OpenCode 1.x never becomes a 2.x), and is not known to fail (HARNESS-VERSION-01).
  - An update never puts a second copy beside the one in use: what installed it is worked out from the program's real path first, and an update runs in that copy's own folder, whatever home the profile names (P-276, P-289).
  - A start of the harness waits for an update to end, and an update for the starts on their way, 2 minutes at most (P-293; `src/agent-runtime-manager.mjs:958-996`).
  - Done means that the program the profile runs reports the new version. One that ran and left it where it was says "The update ran, and {harness} is still {version}.", with the path of the program it runs. A tool that has nothing newer yet says so, and Update comes back with the next release.
  - Several profiles that run one program are one update, said in each of their rows.
  - The answer is said once, in the row whose Update was pressed or that Update all named. The page is not moved to it once the person has scrolled, typed or pressed anything (LEDGER-HARN-38). With the row out of sight, a failure is a notice that opens it.
  - A window that opens or reloads during an update shows it with its real start, and how it ended when it ended meanwhile (LEDGER-HARN-37).
  - After an update or install only that harness is asked again and only its lists are read again: no other harness, no project and no thread (LEDGER-PERF-28). A thread that is open in another harness hears nothing of it (LEDGER-HARN-36).
- **Checks:**
  - a. Given a newer Claude Code from npm, a newer Grok Build from WinGet, a current Codex and an OpenCode in a folder nothing explains, then Claude Code and Grok Build have Update, Codex has none, and OpenCode's row names the newer version, its program's path and no button.
  - b. Given three harnesses with Update, when the person presses Update all, then three jobs show, one runs at a time, the second fails and says why, and the third still runs.
  - c. Given a Codex turn that runs on Windows, when Codex is updated, then the job reads "Waiting for 1 turn to end", the turn ends as it began, the update runs, and the thread's next message goes to the new version with no press of Refresh; its model picker lists the new version's models.
  - d. Given npm set to wait 7 days and a release of 2 days ago, then no Update is offered for it, and the opened row names the day it can come.
  - e. Given an update that leaves the version where it was, then the row says so with the program's path and Update stays.
  - f. Given Settings closed during an update that then fails, then a notice says so and opens that row; given the page reloaded during one, then the row shows it running since its real start.
  - g. Given a Muse Code that Meta's launcher does not run, then its row says what is out, where the program is and to update it the way it was installed.
  - h. Given an OpenCode update while a profile uses a server on this computer that still runs the old version, then that profile's row says so.
  - i. Given an open Claude Code thread, when Codex's update ends, then the thread's connection, model and draft are as they were and only Codex is asked again.
  - j. Given an OpenCode 1.x that bun put there and a 2.x that is newer, then Update names the newest 1.x and runs bun with that version.
- **Test hooks:** `data-tb="harness.updateAll"`; `data-tb="harness.newer"` in the opened row with `data-tb-state="update|by-hand|tool-behind|held|server-old"`; `data-tb="job"` with `data-tb-job="harness.update"`; `data-tb="harness.failure"`, one that left the version where it was with `data-tb-code="unmoved"`.
- **Sources:** `src/agent-runtime-manager.mjs:93-124`, `:924-1265`; `src/harness-install-plan.mjs:112-388`; `src/muse-maintenance.mjs:106-174`; `src/gui-server.mjs:1427`, `:1945-1951`, `:2372-2383`, `:2622-2640`; `ui/src/components/SettingsPage.jsx:41-72`, `:310-330`, `:569-630`; LEDGER-HARN-20, LEDGER-HARN-23, LEDGER-HARN-36, LEDGER-HARN-37, LEDGER-HARN-38, LEDGER-PERF-28.

### HARNESS-AUTO-01 Harnesses that keep themselves up to date

- **Milestone:** M3.
- **What the person sees:** the switch "Keep harnesses up to date", off as it comes, with the line "Installs a new version once it has been out for 3 days and no agent is at work." While it is on, a harness with a newer version says when it will come: "Updates by itself from {date}", or "Updates by itself once no agent is at work". Afterwards its row reads "Updated to {version} by itself" with the day. Update still works meanwhile.
- **States:** off / on, nothing newer / on, waiting for the day / on, waiting for quiet / on, waiting for a press / updating / updated by itself / could not.
- **Data:** S3-25. The setting `harnessAutoUpdate`, `false` as it comes. The server does it, whether a window is open or not, after each look for new versions (`backgroundChecks.harnessVersions`, SETTINGS-BACKGROUND-01). `update.auto` in the status is `{"fromMs":…}`, `{"waits":"work"}`, `{"waits":"press"}` or `{"failed":"…","code":…,"facts":…,"atMs":…}` (a job's `error`), and left out where nothing comes by itself; `update.updatedAtMs` with `update.updatedBy:"self"` tells one that went through. The job has `self` (SETTINGS-JOB-01). When each release was first seen, and how often it failed, stays in `harness-updates.json` in Trebell Code's own folder.
- **Rules:**
  - A version's day is the one npm or the maker's channel gives, else the day Trebell Code first saw it.
  - It runs only while no thread of any harness has a turn, a request that waits for the person or background work; when one begins first, it waits. One harness at a time.
  - It is Update in every other way (HARNESS-UPDATE-01): the same tool, the same checks, never a version known to fail.
  - It rests while Trebell Code rests, on battery or while the screen is locked (SETTINGS-BACKGROUND-01).
  - It never runs what could ask for a password or for Windows' permission: WinGet and Homebrew casks wait for a press, and their rows say "{tool} may ask for permission, so this one waits for you to press Update."
  - One that failed is tried again with the next release, or after a day, three times at most. It makes no notice: the row says it, and "Update all" counts it.
  - A harness that is switched off, and one updated by hand, is left alone.
  - While `general.versions`, looking for new versions, is off, the switch is off with that reason and the way there.
- **Checks:**
  - a. Given the switch on, a release of yesterday and no turn running, then nothing is installed and the row names the day; on that day it is installed with no press.
  - b. Given that day and a turn running in any harness, then the update waits, and runs once the turn has ended.
  - c. Given a release that fails to install three times, then it is not tried a fourth time, and the row says why.
  - d. Given looking for new versions off, then the switch is off and says why.
- **Test hooks:** `settings.row` with `data-tb-setting="harnesses.keepUpdated"`; `data-tb="harness.auto"` with `data-tb-state="date|work|press|done|failed"`.
- **Sources:** `src/agent-runtime-manager.mjs:958-996`, `:1147-1168`, `:1240-1265`; SETTINGS-BACKGROUND-01.

### HARNESS-VERSION-01 Versions that do not work, and models that need a newer one

- **Milestone:** M3.
- **What the person sees:** a harness whose version is known not to work here reads "This version does not work here". Its sentence says which kind it is, "{harness} {version} is older than Trebell Code can use.", "{harness} {version} is newer than Trebell Code can use." or "{harness} {version} has a fault that stops it here." The version to install is its main action: "Install {version}". Where that has to be done by hand, the sentence says so with the command.

  A model that the harness's maker offers and the installed version does not know stands last in the model picker, switched off, with "Needs {harness} {version}". A press on it opens that harness's row in Settings.
- **States:** works / does not work: too old, too new, a known fault / not judged. A model: offered / needs a newer version.
- **Data:** S3-33. `HARNESS_RELEASES` (`src/harness-releases.mjs:13-23`), which has OpenCode and Muse Code today, gains Codex and Claude Code: `from`, the first release that has everything Trebell Code starts it with (for Codex the first that knows `--ws-auth`, without which it stops as it starts, `src/gui-server.mjs:430-439`); and `faults`, single releases known to fail, each with the release to install in its place. `harnessReleaseSupport` answers `why` (`too-old`, `too-new`, `fault`) and `install`, and the status carries both; without one in the table, `install` is the newest release that works. A Codex or Claude Code of such a release is not started at all, not even to read its account. The same file gains `HARNESS_MODELS`: for each harness the models that need a release, `[{"id":"gpt-6-astra","name":"GPT-6 Astra","from":"0.183.0"}]`. `GET /api/models` adds `needsUpdate`, those whose `from` is after the installed version and that the harness's own list lacks.

  ```
  ← {"id":"codex-default","kind":"codex","state":"wrong-version","why":"fault","version":"0.176.0","install":"0.176.1"}
  ← {"agentRuntime":"codex","models":["gpt-6","gpt-6-luna"],"needsUpdate":[{"id":"gpt-6-astra","name":"GPT-6 Astra","from":"0.183.0"}]}
  ```

  The table names only what a harness's maker has written down of a model, with where it stands (`HARNESS_MODELS`, `src/harness-releases.mjs`). A program that somebody built from its source calls itself 0.0.0, which is judged by nothing.

- **Rules:**
  - The table comes with Trebell Code, so a fault found later comes with Trebell Code's own next version. Nothing is asked over the network for it.
  - "Install {version}" goes back or forward. It uses the tool that installed the harness where that tool takes a version, and is done by hand elsewhere.
  - No update, by a press or by itself, goes to a version of `faults` or past the end of the line that works: the newest one before it is offered.
  - A harness whose version cannot be judged is not refused (Muse Code before 1.4.8, `src/harness-releases.mjs:18-22`).
  - A model with a hint is never picked by itself and never sent.
  - Trebell Code's own part for Claude Code, Anthropic's Agent SDK (`package.json:73`), follows its newest release: it is raised in a change of its own, with every Claude Code test and one live thread run on it, and never together with other work.
- **Checks:**
  - a. Given a Codex release in `faults`, then its row reads "This version does not work here", names the release to install, installs it with one press, and reads Ready.
  - b. Given a Codex too old for `--ws-auth`, then the row says it is too old before any thread is started.
  - c. Given GPT-6 Astra needing 0.183.0 and Codex 0.181.0, then the picker shows it last with "Needs Codex 0.183.0"; after the update it stands among the others and can be picked.
  - d. Given the newest release in `faults`, then Update offers the one before it, or nothing.
- **Test hooks:** `data-tb-state="wrong-version"` with `data-tb-why`; `data-tb="composer.model.needs"` with `data-tb-model`.
- **Sources:** `src/harness-releases.mjs:1-72`; `src/gui-server.mjs:430-442`; `src/claude-capabilities.mjs:251-265`; `package.json:73`; COMPOSER-MODEL-01.

## Signing in, keys and profiles

### HARNESS-SIGNIN-01 Signing in and out

- **Milestone:** M3.
- **What the person sees:** Sign in runs the harness's own official sign-in without a terminal. Its page opens in the browser, the row reads "Finish signing in in your browser" with "Open the page again" and Cancel, and once the maker says yes the row reads Ready and the account's plan. Where the page shows a code to bring back, the row has a field for it, and where the harness gives a code to type on the page, the row shows it large with Copy. Signed in, the opened row or profile shows the account (its plan and "Address covered", SETTINGS-ADDRESS-01) with "Use another account" and "Sign out".

  | Harness | Signing in | What the person does | Signing out |
  |---|---|---|---|
  | Codex | Codex's own app-server, in the profile's folder: `account/login/start` with `chatgpt`, or with `chatgptDeviceCode` after "Use a code instead"; `account/login/completed` ends it, `account/login/cancel` stops it | finishes the page; when the browser cannot come back to this computer, pastes the address it ended on | `account/logout` |
  | Claude Code | `claude auth login` | finishes the page, and pastes the code when it shows one | `claude auth logout` |
  | Cursor | `cursor-agent login` | finishes the page | `cursor-agent logout` |
  | Grok Build | `grok login` | finishes the page | `grok logout` |
  | Muse Code | `muse login` | types the code from the row on Meta's page | `muse logout` |
  | OpenCode | its own server's calls, for one of the model providers it lists and one of that provider's ways: its page, or an API key | picks the provider and the way in the opened row, then finishes the page, pastes a code, or pastes the key | each connected provider has its own Disconnect |
  | Antigravity | its own sign-in over the Agent Client Protocol, with the way in the profile names (HARNESS-ANTIGRAVITY-01) | finishes the page | its own `logout`, where it says that it has one; Trebell Code touches no file it keeps |

  OpenCode's providers are many: they stand in a list with a search, the connected ones first, and each opens to its ways. They are OpenCode's own answer, whose server may have to start for it. Until it comes the row reads "Reading OpenCode's providers"; when none comes it says so with the reason and Retry.

  Under "In a terminal instead" stands the harness's own command with the profile's folder in it, with Copy. It stands where the row says that nobody is signed in, and under a sign-in that waits or did not go through.

  When it does not work the row says "Could not sign in to {harness}.", why, and what the program itself said:

  | `code` | Words |
  |---|---|
  | `not-finished` | It was not finished in {count} minutes. |
  | `no-page` | {harness} gave no page and no code. (with "In a terminal instead" open) |
  | `no-plan` | This account's plan does not include {harness}. |
  | `no-start` | The sign-in went through, and {harness} could not start with it. |
  | `refused` | none of its own: the program's words stand alone |
  | `cannot-start`, `no-folder`, `no-ipv6` | those of HARNESS-STATE-01 |

  What the program said is covered as a check's words are (HARNESS-STATE-01), and the page's address and the code are left out of it.
- **States:** signed out / opening the page / waiting for the browser / waiting for a code / checking the account / signed in / not known whether signed in / failed / cancelled. OpenCode's providers: reading / listed / no match / could not be read; one of them: connected / open / connecting / disconnecting / failed.
- **Data:** S3-26. `POST /api/agent-runtime-auth` (`src/gui-server.mjs:2659-2730`) with `"job":true` starts a job of the kind `harness.signIn`; its parts are S3-12's `needs`, `{"open","paste","show"}`. The programs of the table run in a terminal of the server's own that no window lists and nothing stores (`TerminalManager` with `persist:false`, `src/terminal-manager.mjs:39`), with the profile's environment (`childEnv`, `src/agent-runtime-manager.mjs:772-797`) and the command `authCommand` gives (`:898-923`). From what a program prints the server takes the address of a sign-in's page, else the first web address (`open`), a short code (`show`) and a question for a code (`paste`); the person's answer (`POST /api/jobs`, `"action":"answer"`, S3-12) goes to its input. `needs` has `"opened":true` where the program opens its page itself, and `"address":true` where it takes the address the browser ended on (Codex). `"code":true` begins with a code to type, or goes over to one in a sign-in that waits for its page; `signInCode` of the definition says that a harness has that. `signInCommand` of an instance is the command for a terminal. `action:"logout"` signs out, and `action:"ways"` lists what OpenCode can connect (its definition has `signInWith` `providers`, every other's is `account`, so its row asks for a provider first): its providers with their ways and whether they are connected (1.x: `provider.list`, `provider.auth`, `provider.oauth.authorize` and `callback`, `auth.set` and `remove`; 2.x: `integration.list`, `integration.connect.key`, `integration.oauth.connect`, `status`, `complete` and `cancel`, `credential.remove`), with the fields a way asks for, and never a stored value, so never 2.x's `credential.list`. It waits as long as a check of OpenCode does (HARNESS-TIME-01), and a failure is status 503 with the reason. A key given there goes to OpenCode, which keeps it, and is not one of Trebell Code's. Antigravity's is today's (`signInAntigravityProfile`, `src/antigravity-auth.mjs:278-286`).

  The server knows what the person has to agree to first: `logout`, and a `login` over an account, answer 409 with `"code":"ask"`, the number of threads that work on that sign-in, `count`, and `everywhere` where the terminal is signed out too, and do it once the body has `"agreed":true`. While something else goes on with the harness `logout` answers 409 with `"code":"busy"`. Taking a provider of OpenCode's away ends no turn, so nothing is asked.

  S3-27, the account: `account` in the status is `{"by","label","address","organization","count"}`, or null. `by` is `sign-in`, whose `label` is the plan ("ChatGPT Plus"), and which reads "Signed in" without one; `key`, which reads "{provider} API key"; `service`, a cloud's name (Amazon Bedrock, Google Vertex AI, Microsoft Foundry); `endpoint`, which reads "An address of your own"; or `provider`, whose `label` is the provider's name, or which with `count` reads "3 providers" (OpenCode). For `key` the `label` is the provider's id. An organisation is named for a plan of a team or a company alone, and never one that holds a mail address. An own sign-in also has `everywhere` where the program is signed in with it in a terminal too, `oneAtATime` where it is signed out before another account, and `"signsOut":false` for a program without a command for that. `own` says that it is the harness's own sign-in, which can be left for another: also a key that its own login keeps, which reads as a key. It comes from what each harness says of itself: Codex's `account/read` with its address (`codexAccountStatus`, `src/codex-account-probe.mjs:55-78`), `claude auth status` (`src/agent-runtime-manager.mjs:1532`) and its capability read's account, `cursor-agent about` (`:1547-1551`), OpenCode's connected providers (`:1585`).

  ```
  → POST /api/agent-runtime-auth {"action":"login","instanceId":"claude-work","environmentId":null,"job":true}
  ← 202 {"job":{"id":"job-90","kind":"harness.signIn","target":{"harness":"claude","profile":"claude-work"},"state":"needs-you","step":"Waiting for the browser","canCancel":true,"needs":{"open":"https://claude.ai/oauth/…","paste":true,"show":null}}}
  → POST /api/agent-runtime-auth {"action":"ways","instanceId":"opencode-default"}
  ← {"providers":[{"id":"anthropic","name":"Anthropic","connected":true,"ways":[{"id":"key","kind":"key","label":"API key"}]},{"id":"github","name":"GitHub","connected":false,"ways":[{"id":"0","kind":"page","label":"Sign in with GitHub"}]}]}
  → POST /api/agent-runtime-auth {"action":"login","instanceId":"opencode-default","provider":"github","way":"0","job":true}
  → POST /api/agent-runtime-auth {"action":"login","instanceId":"opencode-default","provider":"anthropic","way":"key","key":"…","job":true}
  → POST /api/agent-runtime-auth {"action":"logout","instanceId":"opencode-default","provider":"github"}
  → POST /api/agent-runtime-auth {"action":"logout","instanceId":"claude-work"}
  ← {"ok":true,"stopped":1}
  ```

- **Rules:**
  - The page opens once by itself: the harness's program opens it, and for Codex and OpenCode the window that pressed does (`openWebLink`, `ui/src/web-link.js:14-17`), and only an address with `http` or `https`. Where the browser stops that, "Open the page again" is a press away. The address itself is never shown, logged or kept, and neither is a code (S3-12).
  - The address pasted for Codex goes on only when it is `localhost` on this computer at the port and path Codex waits on: the server opens it there itself. Any other is refused with status 400 and `"code":"wrong-address"`, and the sign-in goes on waiting.
  - One sign-in for a harness at a time; another profile of it waits and says for what. It has 10 minutes, Antigravity's 5. A program run in the server's terminal that gives neither a page nor a code within 60 seconds is stopped with `no-page`; some need 30 to start. Antigravity opens Google's page itself and does not say which it is, so its row waits with Cancel alone and has no "Open the page again".
  - When it ends, that profile is checked anew and its model list read again, with nothing kept of the account before, so its composer takes a message with no reload, also when the person went on meanwhile (LEDGER-HARN-13). A failure they are not looking at is a notice with the reason, which opens the row (LEDGER-HARN-14).
  - Sign out ends the profile's sessions and keeps its threads. While a turn runs in one of them it asks first and says how many threads it stops. For a sign-in that belongs to the whole computer (every harness but Antigravity, and Codex and Claude Code with a folder of their own) it says that the same program is signed out in the terminal too. It counts for every profile on that sign-in.
  - "Use another account" keeps the one in use until the new one is through, and then stops the threads the person agreed to; a turn begun meanwhile ends as it began. Where a program will not sign in over an account that is there, it is signed out first, and the row says so before.
  - A sign-in made in a terminal is picked up: the next message works, and Refresh shows it. A sign-out there shows within a minute (P-287; `src/agent-runtime-manager.mjs:58-71`).
  - What a sign-in came to is told while it holds: "Signed in" goes with the account, and a failure that left nobody signed in goes once somebody is. What OpenCode is connected to its row and its list say themselves.
  - A profile whose folder is under a user this computer does not have starts no sign-in and says why (LEDGER-HARN-29; `src/agent-runtime-manager.mjs:913-920`).
  - A profile set to a key has no sign-in: "Runs on" sets it back first.
  - In OpenCode's opened row stands how many providers it is connected to, with Sign in, which shows their list. What a way asks for before it goes on stands over its button, as OpenCode words it. A key that was typed stays in its field until OpenCode took it.
  - Sign in is there for an account that is read as missing (HARNESS-STATE-01), and in the opened row also where the harness does not say whether it has one (`sign-in-unchecked`), in the account's place. It is not there for an address of the person's own, for a provider named in the harness's settings, or while the harness does not answer.
  - "Sign out" and "Use another account" are there only for an account that is signed in with the harness's own sign-in, not for a cloud, an address of the person's own or a provider named in the harness's settings.
  - Whether a program has the command to sign out is read once for each version from its own help. One without it has no such button, and the row says "{harness} has no command to sign out."
- **Checks:**
  - a. Given Claude Code signed out, when the person presses Sign in, then no terminal opens, the page opens once, the row waits with a field for the code; when the code is pasted, the row reads Ready with the plan, and a message goes with no reload.
  - b. Given a sign-in under way, when the person closes Settings and starts a thread, and the maker then refuses, then a notice says so with the reason and opens the row; given it goes through, then nothing interrupts them and the row shows it.
  - c. Given a Codex sign-in whose browser ends on `http://localhost:1455/auth/callback?…` on another computer, when that address is pasted, then Codex is signed in; given an address of another host, then nothing is opened and the field says it is not the one.
  - d. Given OpenCode, when the person presses Sign in, then its providers show with the connected ones marked; connecting one by key adds its models to the picker, and Disconnect takes them away.
  - e. Given a turn running in a thread of Work, when the person signs Work out, then a question names one thread; Cancel changes nothing; Sign out ends the turn, and the thread stays and says it needs a sign-in when the next message is sent.
  - f. Given a Codex profile with the folder `~nobody/.codex`, then Sign in says there is no such user and starts nothing.
  - g. Given the server's log and the job after a sign-in, then neither holds the address, the code, a token or a key that was given to OpenCode.
  - h. Given an OpenCode whose server takes 8 s to start, when the person presses Sign in, then the row reads "Reading OpenCode's providers" until they are listed; given one that does not start, then it says so with the reason, and Retry asks again.
  - i. Given Antigravity signed out and slow to unpack, when 2 minutes go by before the person finishes Google's page, then the sign-in still waits, and it goes through.
- **Test hooks:** `data-tb="harness.signIn"`; `data-tb="job"` with `data-tb-job="harness.signIn"`, its `job.open`, `job.code` and `job.cancel` (SETTINGS-JOB-01), and `data-tb="job.show"` for a code to type; `data-tb="harness.signIn.useCode"`, `data-tb="harness.signIn.terminal"` with `aria-expanded`, `data-tb="harness.command"` in it; `data-tb="harness.account"`, `data-tb="harness.signOut"`, `data-tb="harness.otherAccount"`, `data-tb="dialog.signOut"`; `data-tb="harness.providers"` with `data-tb-state="reading|listed|failed"`; `data-tb="harness.plan"` in `harness.account`, which has `data-tb-by`; `data-tb="harness.provider"` with `data-tb-provider` and `data-tb-state="free|connected|connecting|disconnecting"`, `data-tb="harness.provider.search"`, `data-tb="harness.provider.way"` with `data-tb-way`, `data-tb="harness.provider.field"` with `data-tb-field`, `data-tb="harness.provider.key"`, `data-tb="harness.provider.disconnect"`; `data-tb="job.notTaken"` with `data-tb-code` under the field; `data-tb="harness.failure"`.
- **Sources:** `src/gui-server.mjs:2659-2730`; `src/agent-runtime-manager.mjs:58-71`, `:898-923`, `:1528-1586`; `src/antigravity-auth.mjs:239-298`; `src/codex-account-probe.mjs`; `src/acp-client.mjs:165-166`; `ui/src/components/SettingsPage.jsx:632-651`, `:1239-1256`; LEDGER-HARN-13, LEDGER-HARN-14, LEDGER-HARN-15, LEDGER-HARN-18, LEDGER-HARN-29.

### HARNESS-KEY-01 Running on an API key

- **Milestone:** M3.
- **What the person sees:** "Runs on" has two choices, "Its own sign-in" and "An API key", for every harness but Cursor, which has no such choice. With a key, the field of that provider's key stands under it (SETTINGS-KEY-01, PROVIDER-KEY-01) with "The same key Trebell Native uses". The row's line then reads "Anthropic API key" in place of a plan, and the opened row "Billed by use". OpenCode runs on the keys of four providers, any one of which is enough: each has its own field.

  | Harness | The key it can run on |
  |---|---|
  | Codex | OpenAI API |
  | Claude Code | Anthropic API |
  | Grok Build | xAI API |
  | Antigravity | Google Gemini API |
  | Muse Code | Meta Model API |
  | OpenCode | OpenAI, Anthropic, Google Gemini and xAI |

- **States:** its own sign-in / a key, saved / a key from a variable of this computer / a key, none saved / refused.
- **Data:** the profile's `auth` (`src/harness-auth.mjs:27-38`; the table, `:14-21`), set by `POST /api/agent-runtime-auth` with `"action":"method"`, the `method` (`sign-in` or `api-key`) and `"apply":"next-message"`, which answers with the profile's `status` and leaves a turn that runs to its end; which keys are there, `signIn.keys` (`authSummary`, `src/agent-runtime-manager.mjs:552-559`); a key saved, tested and removed by `POST /api/providers` with `"select":false` (`src/gui-server.mjs:2740-2808`), which leaves the provider Trebell Native calls alone. A Codex on a key signs in to a folder of Trebell Code's own, so the person's own sign-in stays (`codexApiKeyLogin`, `src/agent-runtime-manager.mjs:713-756`).
- **Rules:**
  - A key never reaches a harness on its own sign-in, and one on a key gets its own maker's key alone (P-285; `src/harness-auth.mjs:1-9`).
  - There is one key for each provider. Saved or removed here it is saved or removed for Trebell Native too, whose models follow, and the field says so before a removal (LEDGER-HARN-9).
  - A key from a variable of this computer reads "From the variable {name}", has no Remove, and one saved here takes its place (LEDGER-HARN-10).
  - Set to a key with none saved, the harness reads No API key and takes no message until one is saved, then at once (LEDGER-HARN-12, LEDGER-HARN-15). It never falls back to a sign-in.
  - An OpenCode profile at a server of its own cannot run on a key: the choice is off and says that the server has its own sign-in (`src/harness-auth.mjs:39-42`).
  - A key stays on this computer. A thread in a WSL system or on a linked computer needs the harness's own sign-in there, and its composer says so (`src/harness-auth.mjs:69-74`).
  - A changed choice or a new key is used from the next message. Removing a key ends the sessions that run on it, and asks first while a turn does.
- **Checks:**
  - a. Given Codex set to An API key with none saved, then its row reads No API key; once a key is saved in its field, it reads Ready and Trebell Native has the key too; after a reload both still hold.
  - b. Given `ANTHROPIC_API_KEY` in this computer's variables, then Claude Code's field reads "From the variable ANTHROPIC_API_KEY" with no Remove.
  - c. Given Claude Code ready on its key with an open thread, when the key is removed, then the thread's composer takes no message and says why, with no reload.
  - d. Given Cursor, then its row has no "Runs on".
- **Test hooks:** `settings.row` with `data-tb-setting="harness.runsOn"` and `data-tb-harness`; in it the place of each key, with the same two and `data-tb-provider`; `settings.key` with `data-tb-provider`.
- **Sources:** `src/harness-auth.mjs`; `src/agent-runtime-manager.mjs:524-559`, `:660-674`, `:713-763`; `ui/src/components/SettingsPage.jsx:148-191`, `:653-678`; PROVIDER-KEY-01; LEDGER-HARN-8, LEDGER-HARN-9, LEDGER-HARN-10, LEDGER-HARN-12.

### HARNESS-PROFILE-01 Profiles and their accounts

- **Milestone:** M3.
- **What the person sees:** a harness can be set up more than once, each time as a profile: a work and a private account, another program, other variables. Under Profiles stands the harness's own one, then those the person added, each on a line with its colour, its name, what it runs on, its state and its own main action. Opened, a profile has its Name, its Colour, "Use this profile", what it runs on with the account or key, and under More its program, folder, variables and options (HARNESS-ENV-01). One the person added ends with Remove.

  "Add a profile" asks for a name and a colour, and for Codex one more thing: "Share chats with {profile}" or "Keep its own chats". Trebell Code picks the folders. Save adds it, and its Sign in is the next press. When a Codex or Claude Code account is signed in already, one line stands there: "How many accounts one person may use is set by {maker}'s terms.", with a link to them.

  The colour marks the profile wherever it is named, as a small round mark before its name: the start screen's list, the composer and the threads that run in it.
- **States:** one profile (its account and key stand in the harness's row) / several / adding / a profile switched off.
- **Data:** the profiles (`agentRuntimeInstances`, `src/trebell-state.mjs:56`; `instances`, `src/agent-runtime-manager.mjs:567-574`; `removeInstance`, `:649-659`). S3-28: `action:"set"` changes only the fields it names of one profile, which `upsert` does not (it sets a name, a switch and a number that are left out back to how they came, `:620-648`), and with no `instanceId` adds one, whose id and folders the server makes. `shares` names the profile whose settings folder it is to use: the new one then has that `homePath` and a `shadowHomePath` of its own. Without it a new Codex or Claude Code profile has a `homePath` of its own. Unlike `upsert` it never restarts Codex's app-servers with their turns (`src/gui-server.mjs:2613`): HARNESS-KEPT-01 says when a change is used. Remove is today's `DELETE /api/agent-runtimes?id=`, and `removedProfiles` keeps the id, harness, name, colour and folders of a removed one, which `known` then names (HARNESS-USE-01). New fields: `colour`, null or `blue`, `teal`, `olive`, `yellow`, `orange`, `brown`, `pink` or `grey`; `chrome` (HARNESS-CLAUDE-01); `wayIn` and `cloud` (HARNESS-ANTIGRAVITY-01); `variables` and `options` (HARNESS-ENV-01). A refusal names what is wrong by `field` and `code` (HARNESS-ENV-01). The definition names who makes the harness, `maker`, and the page of the terms, `terms`: `https://openai.com/policies/` for Codex, `https://www.anthropic.com/legal/consumer-terms` for Claude Code, null for the others, which show no line. `usagePage` beside them is the maker's page on what is left of the plan (S3-70, USAGE-LEFT-01). Which profiles can go on with each other's threads, `continues` (`compatibleInstanceIds`, `:580-609`). The number of a profile's threads, from the thread feed.

  ```
  → POST /api/agent-runtimes {"action":"set","runtime":"codex","fields":{"displayName":"Work","colour":"teal","shares":"codex-default"}}
  ← {"instance":{"id":"codex-5f1c","kind":"codex","displayName":"Work","colour":"teal","enabled":true,"auth":"sign-in","homePath":null,"shadowHomePath":"~/.codex-work"}}
  → POST /api/agent-runtimes {"action":"set","instanceId":"codex-5f1c","fields":{"displayName":""}}
  ← 400 {"error":"A profile needs a name.","code":"no-name","field":"displayName"}
  ```

- **Rules:**
  - Codex profiles that share chats use one settings folder and a sign-in folder each, so threads, skills and settings are the same and accounts are not, and an open thread can go on in the other account (P-275, COMPOSER-HARNESS-03). A Claude Code profile that is added has a folder of its own, since Claude Code keeps its sign-in with its chats.
  - Cursor, Grok Build, OpenCode and Muse Code keep one sign-in for the whole computer. Their added profiles share it and say so, and differ in key, program, variables and options.
  - A folder Trebell Code picks is `~/.codex-<name>` or `~/.claude-<name>`, the name in small letters and digits, with a number when it is there already.
  - Remove always asks. It says that the profile's paths, variables and saved secrets are lost, how many threads are working in it now and are stopped, how many ran in it, and that they stay: they go on in a profile that uses the same folder, and can otherwise only be read. Its sign-in stays in its folder unless the person signs out first. A gateway set up for it goes with its key, and the question says so (PROVIDER-GATEWAY-01). Cancel and Escape change nothing (LEDGER-HARN-27). The harness's own profile cannot be removed.
  - A removed profile's threads go on naming it.
  - A profile's name is never empty and may be the same as another's; the colour then tells them apart, and the state is never told by the colour.
  - A refused change says why beside its field, once (LEDGER-HARN-35).
  - The colours are tokens, each at least 3:1 on the sidebar and card in both modes. None is the green of live work or the red of a failure.
- **Checks:**
  - a. Given Codex signed in, when the person adds "Work" sharing its chats and signs in with another account, then both show their own plan, a new thread can start in either, an open Codex thread can be moved from one to the other, and each has its own model list.
  - b. Given a second Claude Code account being added, then the line on Anthropic's terms shows with its link; given none signed in yet, it does not.
  - c. Given Work's colour teal, then its line in the start screen's list and its threads' rows carry the mark, and a row's tooltip reads "Codex, Work".
  - d. Given Work with 8 threads, when the person presses Remove, then the question names 8 threads; Escape keeps the profile; Remove takes it away and the threads are still listed as "Codex, Work".
  - e. Given a change of the colour in one window while the name is changed in another, then both are kept.
- **Test hooks:** `data-tb="harness.profile"`, which stands for `settings.entry` here, with `data-tb-profile` and `data-tb-state`; `data-tb="harness.profile.add"`, `data-tb="harness.profile.shares"`, `data-tb="harness.profile.terms"`, `data-tb="dialog.removeProfile"`; `data-tb="harness.colour"` with `data-tb-colour`, wherever the mark is drawn.
- **Sources:** `src/agent-runtime-manager.mjs:567-659`; `src/codex-home-layout.mjs:20-100`; `src/harness-profile.mjs`; `src/agent-relay.mjs:3298-3331`; `ui/src/components/SettingsPage.jsx:195-201`, `:527-567`, `:1257-1288`; `ui-next/src/sidebar/SidebarRow.tsx:32-60`; SIDEBAR-ROW-01; LEDGER-HARN-27, LEDGER-HARN-35, LEDGER-HARN-42.

### HARNESS-ENV-01 Program, folders, variables and start options

- **Milestone:** M3.
- **What the person sees:** under More of a profile:
  - **Program:** the path in use, "Found by itself" while the person named none. A path may start with `~`.
  - **Settings folder** (Codex, Claude Code): where the harness keeps its settings and chats. "Threads from the folder before go on from their saved messages."
  - **Sign-in folder** (Codex): "This account's own sign-in is kept here. Chats, skills and settings come from the settings folder."
  - **Server address** (OpenCode): "Trebell Code starts OpenCode by itself. Give an address to use a server that runs already."
  - **Variables:** a list, each with a name, a value or "As on this computer", and "Secret". A secret's value is never shown again. Under it: "{harness} already gets your system's basic variables, your proxy and those of your development tools. Add a name here for anything else, or for one of those with a password in it." While mise starts the program, one line more: "{harness} is started by mise. Add __MISE_DIFF for the variables mise sets, which can hold secrets."
  - **Start options** (Codex, Claude Code): one option on each line, as they would be typed.

  Variables and Start options have a Save button, as a half-typed one would do harm (SETTINGS-SAVE-01); the others save when their field is left.
- **States:** as they come / set / refused, with the reason at the field.
- **Data:** S3-28. `binaryPath`, `homePath`, `shadowHomePath` and `serverUrl` are there (`src/agent-runtime-manager.mjs:675-712`). Of `variables`, one with a value is kept in the profile's `environment`, one without in `approvedEnvironmentKeys`, whose value is read as the harness starts (`src/runtime-environment.mjs:202-228`), and a secret one in a key store of its own, `profile-secrets.json` beside `provider-secrets.json`, readable by the person alone (as `src/provider-manager.mjs:181`, `:840-843`; `harness-secrets.json` was an older Trebell Code's, whose key is moved and taken out at each start, `src/legacy-harness-key-migration.mjs:20-44`); the profile then holds its name alone, and no answer its value. Secrets are put in after the guard that takes every key and sign-in out of a harness's environment (`childEnv`, `src/agent-runtime-manager.mjs:774`), which stays. `options` start the program for its threads, not for its checks and sign-in: in front of `app-server` for Codex, and in the SDK's `extraArgs` for Claude Code (`src/claude-agent-session.mjs:1124-1151`).

  ```
  → POST /api/agent-runtimes {"action":"set","instanceId":"codex-5f1c","fields":{"variables":[{"name":"HTTPS_PROXY","value":null},{"name":"BUILD_TOKEN","secret":true,"value":"…"}],"options":["--search"]}}
  ← {"instance":{"id":"codex-5f1c","variables":[{"name":"HTTPS_PROXY","value":null,"secret":false},{"name":"BUILD_TOKEN","value":null,"secret":true}],"options":["--search"]}}
  ← 400 {"error":"OPENAI_API_KEY holds an API key.","code":"name-holds-key","field":"variables","facts":{"names":["OPENAI_API_KEY"],"harness":"codex"}}
  ```

  A field that cannot be used is refused with status 400, its `field`, a `code` and `facts`, and nothing of that request is saved. `facts` never hold a value: a variable goes by its name, and an option by its first word (`--token`, `--header`).

  | `code` | `field` | Words |
  |---|---|---|
  | `no-name` | `displayName` | A profile needs a name. |
  | `no-program` | `binaryPath` | There is no program at this path. |
  | `no-user` | `binaryPath`, `homePath`, `shadowHomePath` | This computer has no user {user}. |
  | `bad-address` | `serverUrl` | This is not a web address. |
  | `address-has-key` | `serverUrl` | The address has a password in it. Set OPENCODE_SERVER_PASSWORD under Variables instead, as a secret. |
  | `server-signs-in` | `auth`, `serverUrl` | The server at this address has its own sign-in, so it cannot run on a key from here. |
  | `bad-number` | `autoCompactWindow` | It takes a whole number from 100,000 to 1,000,000. |
  | `bad-variable` | `variables` | {names} cannot be a name. Use letters, digits and _, with no digit first. |
  | `name-holds-key` | `variables` | {names} holds an API key or a sign-in. To run {harness} on a key, set “Runs on” to “An API key”. (Cursor: {harness} runs on its own sign-in alone.) |
  | `name-needs-secret` | `variables` | {names} looks like a secret. Switch on “Secret” for it. |
  | `value-needs-secret` | `variables` | The value of {names} has a secret in it. Switch on “Secret” for it. |
  | `option-access` | `options` | {option} cannot be set here. Each thread's access level decides that. |
  | `option-thread` | `options` | {option} cannot be set here. Each thread decides that itself. |
  | `option-own` | `options` | {option} cannot be set here. Trebell Code needs it for itself. |
  | `option-secret` | `options` | {option} has a secret in it. Save it under Variables instead. |

- **Rules:**
  - A name that carries a model provider's key or a harness's sign-in (`HARNESS_CREDENTIAL_NAMES`, `src/runtime-environment.mjs:63-79`) is refused, secret or not, and the field says what to do instead. Any other secret name (`isSecretEnvironmentName`: `BUILD_TOKEN`, `OPENCODE_SERVER_PASSWORD`) is taken only with "Secret" on (LEDGER-HARN-11), and so is a value with a secret in it, such as a proxy's address with a name and password (`carriesCredentials`, `src/runtime-environment.mjs:162`) or a token (`redactSecretText`, `src/secret-redactor.mjs:584`).
  - A harness the person added has no "Runs on". There a name that carries a key is taken too, with "Secret" on, as it is the only way to give one (HARNESS-ADD-01).
  - A name has letters, digits and `_`, and no digit first. Names pasted on several lines or with commas between them become one entry each, and stay as typed until they are saved (LEDGER-HARN-35).
  - A secret saved with its value left empty keeps the one that is there.
  - An option that Trebell Code sets itself is refused by name. The access level: `--dangerously-skip-permissions`, `--permission-mode`, `--allowedTools` and `--sandbox`, `--ask-for-approval`, `--full-auto` and their like. The thread's own: the model, the thinking level, the folder, the session to go on with. Trebell Code's: the form of the output, and `--listen` and `--ws-auth` of Codex. Codex's `--config` is judged by the setting it names. One with a secret in it is refused too: one that is named for it, with the word after it (`isSecretCliArgument`, `src/secret-redactor.mjs:14`), and one in which Trebell Code would cover something before showing it, such as `Authorization: Bearer abc123` (`redactSecretText`, `:584`).
  - A program's path is saved only when a file is there, and its version is checked at once.
  - Each change is used from the profile's next message (HARNESS-KEPT-01). An empty field goes back to how it came.
  - A folder under a user this computer does not have is refused with the user's name (`src/local-home-path.mjs:26-40`).
- **Checks:**
  - a. Given a Codex profile, when the person adds `HTTPS_PROXY` as on this computer and `BUILD_TOKEN` as a secret, then a command Codex runs sees both, and no answer of the server, no log and no settings file but the key store holds the secret's value. Given `HTTPS_PROXY` with the value `http://ada:pw@proxy:8080` and "Secret" off, then Save is refused with `value-needs-secret`.
  - b. Given `OPENAI_API_KEY` as a name, then Save is refused with `name-holds-key`, the entry stays as typed, and the line names "Runs on".
  - c. Given `--dangerously-skip-permissions` as an option, then it is refused, and the line says that the thread's access level decides that.
  - d. Given `~/bin/codex` as the program, then the harness runs the one in the person's home folder; given a path with nothing there, then the field says so and the one in use stays.
  - e. Given `JAVA_HOME` on this computer and nothing listed, then a build Codex runs finds it.
  - f. Given `http://ada:pw@127.0.0.1:4096` as OpenCode's server address, then it is refused with `address-has-key`, and `pw` is in no answer, setting or log.
- **Test hooks:** `settings.row` with the ids `profile.program`, `profile.folder`, `profile.signInFolder`, `profile.server`, `profile.variables`, `profile.options`; `data-tb="profile.variable"` with `data-tb-name` and `data-tb-state="value|computer|secret"`.
- **Sources:** `src/runtime-environment.mjs:32-88`, `:164-228`; `src/local-home-path.mjs`; `src/agent-runtime-manager.mjs:620-648`, `:675-712`, `:764-805`; `src/secret-redactor.mjs:12-18`; `ui/src/components/SettingsPage.jsx:1272-1286`; LEDGER-HARN-6, LEDGER-HARN-11.

## Each harness's own settings

### HARNESS-MODELS-01 Models a project, a gateway or an account adds

- **Milestone:** M3.
- **What the person sees:** the model picker lists what the thread can really use. In a project whose own OpenCode configuration names models, they stand among OpenCode's, and a change of that file shows the next time the picker opens. A Claude Code whose requests go to a gateway offers the models the gateway lists beside its own. Two Codex accounts that share chats each show the models that account may use.
- **States:** the common list / a project's own / the first list, with more to come / read / could not be read (the common list stands, with the reason).
- **Data:** S3-32.
  - `GET /api/models` takes the project, `path` and `environmentId`. For OpenCode, when that folder or one above it in the same repository holds `opencode.json`, `opencode.jsonc` or `.opencode`, OpenCode is asked in that folder (the `cwd` of `discoverOpenCodeModelCatalog`, `src/opencode-agent-session.mjs:364`; the location of OpenCode 2's, `:481`) instead of Trebell Code's own (`src/agent-runtime-manager.mjs:1284`). The answer is kept for the folder until one of those files has another time or size. Without such a file the common list serves and nothing more is started. When the project's cannot be read the answer is the common list with the reason in `projectError`, which the picker says over it: "Could not read the models of this project. These are the ones OpenCode lists for every project."
  - For Claude Code with the note `own-endpoint` the read (`readClaudeCodeCapabilities`, `src/claude-capabilities.mjs:126-148`) stays open after its first answer and asks the SDK's `supportedModels()` again every 500 ms until the list has grown, 8 s at most. The first list serves meanwhile, and windows get `agentRuntime/models/updated` when it grew.
  - A Codex home keeps its own model list whatever Codex calls it: every entry whose name starts with `models_cache`, a file or a folder, is `OWN` (`HOME_ENTRY_WAYS`, `src/codex-home-layout.mjs:20-44`), and a link made earlier at such a name goes.

  ```
  → GET /api/models?harness=opencode&profile=opencode-default&path=H%3A%2Fwork%2Fparser
  ← {"agentRuntime":"opencode","agentRuntimeInstanceId":"opencode-default","path":"H:/work/parser","models":["local/coder","anthropic/claude-opus"],"ready":true}
  ```

- **Rules:**
  - No list costs a request to a model.
  - A project's list serves its own threads and drafts alone. A picker that opens asks for it again, and gets the kept one at once while the files are as they were.
  - Models the person adds by hand are PROVIDER-OWN-01's, for every harness.
- **Checks:**
  - a. Given a project whose `opencode.json` names `local/coder`, then a draft in that project offers it and one in another project does not; when the file names a second model, then the picker's next opening lists both, with no restart.
  - b. Given a gateway whose list comes 3 s after Claude Code started, then the picker shows Claude Code's own models at once and the gateway's when they come.
  - c. Given two Codex profiles on one settings folder and a Codex that keeps `models_cache.json` and a folder `models_cache.d`, then neither is shared.
- **Test hooks:** `data-tb="composer.model.option"` with `data-tb-model`.
- **Sources:** `src/opencode-agent-session.mjs:364-389`, `:481-515`; `src/claude-capabilities.mjs:115-148`; `src/codex-home-layout.mjs:14-62`; `src/gui-server.mjs:3908-3921`; COMPOSER-HARNESS-01.

### HARNESS-CLAUDE-01 Claude Code's own settings

- **Milestone:** M3.
- **What the person sees:** each Claude Code profile has two settings of its own.
  - **Use your own Chrome**, off as it comes: "Claude can work in the browser you are signed in to. It needs Anthropic's extension in Chrome or Edge.", with "Get the extension".
  - **Compact at**, under More: a number of tokens, empty as it comes, "Left to Claude Code". Claude Code then shortens a thread once it holds that many.
- **States:** off / on / off because the profile runs on a key; empty / a number / a number that cannot be.
- **Data:** S3-28. `chrome` on the profile becomes the start option `--chrome` (the SDK's `extraArgs`, `{"chrome":null}`); off sends nothing, as today. `autoCompactWindow` (`src/agent-runtime-manager.mjs:638-646`; into the session's settings, `src/claude-agent-session.mjs:1113-1118`). "Get the extension" opens `https://claude.ai/chrome`.
- **Rules:**
  - The browser needs Claude Code's own sign-in: on an API key the switch is off and says so.
  - What Claude does there goes through the thread's access level like any other step.
  - It says nothing of Trebell's browser, which is `access.browser` (SETTINGS-ACCESS-01).
  - Compact at takes a whole number from 100,000 to 1,000,000. It is Claude Code's own shortening; Trebell Code's is `general.compact`.
- **Checks:**
  - a. Given "Use your own Chrome" on, then the thread's next message starts Claude Code with `--chrome`; off, without it.
  - b. Given 50,000 in Compact at, then the field says which numbers it takes and the saved one stays; given 400,000, then the next message uses it.
- **Test hooks:** `settings.row` with the ids `profile.chrome` and `profile.compactAt`.
- **Sources:** `src/claude-agent-session.mjs:1111-1151`; `ui/src/components/SettingsPage.jsx:1277`; LEDGER-HARN-53.

### HARNESS-ANTIGRAVITY-01 Antigravity

- **Milestone:** M3.
- **What the person sees:** Antigravity is set up like the other harnesses, and can have several profiles, a work and a private Google account side by side.
  - **Its program.** Trebell Code uses Google's own command line program when it is on this computer, from version 1.5.1 on, and downloads a copy of its own only when there is none. The row names which one runs. Either is updated from the row. A download that breaks off goes on where it stopped, by itself while the job runs and otherwise with the next press.
  - **Sign in with** (each profile): "A Google account", "A company plan" with its Project and Region, or "Google Cloud" with Project, Region and either a key or "This computer's own Google Cloud sign-in". Beside it "Runs on" offers the Google Gemini key (HARNESS-KEY-01).
  - **The person's own set-up counts here too:** their global instructions, rules, MCP servers and skills for Antigravity work in its threads.
- **States:** not installed / Google's own program / Trebell Code's copy / downloading, with its share / waiting for the connection / signed out, for the way picked / ready.
- **Data:**
  - S3-29, the program. The first that is there: the profile's own path; Google's program (`agy`, on PATH or where Google's installer puts it) from 1.5.1, started as an agent the way Google's documentation gives; Trebell Code's copy. The newest version is Google's own program's answer, or the version of the list's entry (`src/antigravity-runtime-installer.mjs:17`, `:157-165`); the update is the program's own, or the download. Copies stand side by side, `agent-runtimes/antigravity/<version>` in place of `current` (`:166`); a session keeps the one it started with, and one nothing runs is removed.
  - What of S3-29 works already (S2-acp2), for Install and Update in the classic's Settings too: the download is what the list names for this computer, in either of the two forms Google has listed. Its command line program (from 1.5: an `.exe`, or a `.tar.gz` that holds the one file) comes from `https://storage.googleapis.com/antigravity-public/antigravity-cli/<version>-<build>/`, where Google's own installer fetches it, and the server before it (`agy_acp_server`, a `.zip`) from `https://dl.google.com`. Trebell Code starts the program with arguments of its own, `acp --process-per-session` and the folder it keeps its set-up in (`src/antigravity-program.mjs`). One that is installed runs on as it is until it is updated. The program needs a sign-in of its own, since the server's does not carry over.
  - The download is written to `agent-runtimes/antigravity/<version>.part` with the list's checksum and size beside it. When it breaks off, the job asks for the rest (`Range` with `If-Range`) after 2, 5, 15, 30 and 60 s, then fails and keeps the part. The whole file is checked at the end; a part of another version, or older than 7 days, is removed.
  - S3-31, the profiles. `multipleInstances` becomes true (`src/agent-runtime-manager.mjs:45`). The harness's own profile keeps `antigravity-home` (`src/antigravity-auth.mjs:34`), each other has `antigravity-homes/<profile>`, with its own sign-in, method and model list. `wayIn` is `google`, `company` or `cloud`, for Antigravity's `oauth-personal`, `oauth-business` and `agent-platform` (`:20-23`). `cloud` is `{"project","region","with":"key|computer"}`: they start it with `GOOGLE_CLOUD_PROJECT` and `GOOGLE_CLOUD_LOCATION`, Google Cloud also with `GOOGLE_GENAI_USE_VERTEXAI`, and with the key in `GOOGLE_API_KEY` or, for this computer's own sign-in, with its `GOOGLE_APPLICATION_CREDENTIALS` where it has one. The key is saved as `cloud.key`, kept as a secret of the profile (HARNESS-ENV-01), and an answer says `keySaved` alone. No other Google variable reaches it, as today (`:46-78`).
  - What is linked from the person's `~/.gemini` into each home, as its skills are (`linkPersonSkills`, `src/antigravity-auth.mjs:104-128`): `GEMINI.md`, and in `config` and `antigravity-cli` the folders `skills` and `rules` and the file `mcp_config.json`, each only when it is there.

  ```
  → POST /api/agent-runtimes {"action":"set","runtime":"antigravity","fields":{"displayName":"Work","wayIn":"company","cloud":{"project":"acme-dev","region":"europe-west1"}}}
  ← {"instance":{"id":"antigravity-7c02","kind":"antigravity","displayName":"Work","wayIn":"company","cloud":{"project":"acme-dev","region":"europe-west1","with":null,"keySaved":false}}}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-95","kind":"harness.install","target":{"harness":"antigravity","profile":"antigravity-default"},"state":"running","step":"Waiting for the connection","percent":61,"canCancel":true}}}
  ```

- **Rules:**
  - A company plan needs its project, and Google Cloud its project and region: Sign in is off until they are there, and says which is missing.
  - Another way in needs a sign-in of its own: the profile reads Signed out until then.
  - Nothing of the person's own Antigravity is changed, and neither its settings file nor a sign-in there is linked or read.
  - A missing folder is never linked, since that would break the sign-in (P-290).
  - Nothing in the list can point the download elsewhere: another protocol, host, bucket, product, version or program name is refused before anything is fetched, and so is an entry without a checksum. The file's SHA-256 is compared before anything of it runs. Then it is started once, in a throwaway home without a key, and must give its own name and the listed version before it takes the place of the one in use.
  - Google's program older than 1.5.1 is not used: Trebell Code's copy is, and the row says that the person's own is too old.
  - A plan without Antigravity, a page that is not finished in 5 minutes and a computer without IPv6 are named as such (`src/antigravity-auth.mjs:31-32`, `:187-235`).
- **Checks:**
  - a. Given Google's program 1.5.4 on PATH, then Antigravity runs it and downloads nothing; given 1.4.9 alone, then Install gets a copy and the row says why.
  - b. Given a download that breaks off at 61%, then the row waits for the connection and goes on from 61%; given the app closed meanwhile, then the next Install goes on from there too, and the checked file is the listed one.
  - c. Given an update while an Antigravity thread runs, then that turn ends on its copy, the next message starts the new one, and the old copy is gone once nothing uses it.
  - d. Given a private and a work profile, each signed in, then two threads run at once, each with its own account's models.
  - e. Given a rule and an MCP server in the person's own Antigravity set-up, then a thread here follows the rule and has the server; given none, then the sign-in still works.
  - f. Given Antigravity set to a key, then it runs on the Google Gemini key saved there, and set back it needs its own sign-in.
  - g. Given the list's entry for Google's program, on Windows, macOS and Linux, then Install and Update get it, check it, start it once and put it in place; given an entry on another host, in another bucket, of another version, with another program or without a checksum, then nothing is fetched; given a file with another checksum, then nothing of it runs and the one installed before stays.
- **Test hooks:** `tests/antigravity-program.test.mjs`; `settings.row` with `data-tb-setting="profile.wayIn"`; `data-tb="profile.cloud"` with `data-tb-field="project|region|key"`; `data-tb="harness.version"` with `data-tb-program="own|google|copy"`.
- **Sources:** `src/antigravity-runtime-installer.mjs`; `src/antigravity-auth.mjs`; `src/agent-runtime-manager.mjs:1494-1512`, `:1752-1800`; `src/gui-server.mjs:2690-2702`; LEDGER-HARN-1, LEDGER-HARN-2, LEDGER-HARN-13.

## Codex's own features

### HARNESS-CODEX-01 What Codex brings along

- **Milestone:** M3.
- **What the person sees:** under More of Codex's row, "Codex's own features", folded, with the profile and the project they are for: the project behind Settings, another, or none. Each part is one line with its count or its state, and opens in place.

  | Part | What it shows | What the person can do |
  |---|---|---|
  | Memory | how many finished threads it has learned from, and whether that is enough (20) | for the Codex thread behind Settings, "Learn from this thread" or "Leave this thread out"; "Empty the memory", which asks first |
  | Plugins | the catalog, or a search in Everything, Your ChatGPT workspace or Yours; a plugin opened: what it is, who made it, its skills with their text, hooks, apps, MCP servers and scheduled tasks | Install, Uninstall; for one of the person's own, "Share privately" or "Update the share"; "Match your account", which puts right what differs from it |
  | Shared plugins | those this account shares or was given | Open, "Get a copy", who can find it (Only those invited, Anyone with the link, Everyone), "Delete the share", which asks first |
  | Marketplaces | where plugins come from | Add one by a Git address or a folder, Update one or all, Remove one that is a folder |
  | Apps | how many work now, "2 of 5 apps work now", and each app with whether it does | an app opened: its tools, who brings it, "Open its install page"; Refresh |
  | Experimental features | each with what it does | a switch for each |
  | Hooks | the hooks of the project, and the last 8 that ran | |
  | Permission profiles | Codex's own, and which its rules allow | |
  | Configuration | the files Codex reads, in order, each in use or why not; its warnings; what its models' provider can do; the whole of it, folded | Copy |
  | Its process | the memory it uses, its open threads, running turns and MCP connections; all its numbers, folded | |

  "Windows sandbox" (HARNESS-SANDBOX-01) and "Settings from other harnesses" (HARNESS-SETTINGS-01) stand there too. Codex's MCP servers and skills are in Connections, its account and limits in Usage, its earlier chats in Projects.
- **States:** a part: reading / read / empty / could not be read / Codex not ready (the whole of it names Codex's state and its action instead). An action: idle / under way, on its own button / done / refused / cut off.
- **Data:** S3-34, `POST /api/codex/own`. The classic calls Codex over its own socket while Codex is the active harness (`rpc.request`, `ui/src/components/HarnessToolsPage.jsx:204`). The new route takes `profile`, `call` and `params` and asks the shared app-server of that profile, whichever harness is active (`codexRead`, `src/gui-server.mjs:1962-1973`). With `threadId` beside them it asks that thread's own one, which starts for it when it does not run (`codexRelayTarget`, `:4008-4032`), as the classic does for the thread that is open. It takes only calls of one table in the server. A read answers itself; an action is a job of the kind `codex.action`, whose `result` is Codex's answer, so every window sees it under way and how it ended.

  A call that fails answers `error` and `code`: status 400 for `call-unknown`; 409 for `not-ready`, with the profile's state; 502 for `not-offered` (this Codex does not know the call) and `codex-stopped`, and for what Codex itself refused, with `code` null and Codex's words.

  What Codex says by itself comes as `trebell/codex/said` to windows with the feature `harnesses`: `app/list/updated`, `account/updated`, `configWarning`, `warning`, `deprecationNotice`, `hook/started`, `hook/completed` and `skills/changed` (CONNECT-SKILLS-01). After `app/list/updated` an open Apps part takes the list it holds and reads `app/installed` again. `mcpServer/startupStatus/updated` and `mcpServer/oauthLogin/completed` have the server read the MCP servers again (CONNECT-OWN-01).

  The calls, with what each takes and what shows of its answer. The project is the one named on top, its folder; with none, `cwd` is null, `cwds` an empty list, and null for `plugin/search`. The thread is the Codex thread behind Settings, or null. Any other call is refused. The same route takes the calls of CONNECT-TOOLS-01, CONNECT-SKILLS-01, USAGE-CODEX-01 and USAGE-RESET-01, which stand there.

  | Part | The call and what it takes | What shows |
  |---|---|---|
  | Memory | `memory/status` `{"minConsolidatedThreads":20}` | `v2ConsolidatedThreads`, the threads it learned from; `v2Ready`, whether that is enough |
  | | `thread/memoryMode/set` `{"threadId","mode"}`, `enabled` or `disabled`; `memory/reset` | |
  | Plugins | `plugin/list` `{"cwds":[the project],"forceRefetch":false}` | `marketplaces[].plugins[]`: `interface.displayName` or `name`, the marketplace's name, `version`, `installed`, whether `shareContext` has a `shareUrl`. With `availability` `unavailable` Install is off |
  | | `plugin/search` `{"searchTerm","scope","cwds","cursor","limit":20}`, from two letters on; `scope` is `global`, `workspace` or `personal` | `data[]`: `plugin`, `marketplaceName`, `marketplacePath`. A `nextCursor` brings "Show more" |
  | | `plugin/read` `{"pluginName"}` with `marketplacePath`, or `remoteMarketplaceName` for a marketplace without a path | `plugin`: `summary` (name, `version`, `interface.developerName`, `interface.capabilities`), `description`, `skills`, and how many `hooks`, `apps`, `mcpServers` and `scheduledTasks` |
  | | `plugin/skill/read` `{"remoteMarketplaceName","remotePluginId","skillName"}`, for a plugin with a `remotePluginId` | `contents` |
  | | `plugin/install`, as `plugin/read` with a new `installAttemptId`; `plugin/uninstall` `{"pluginId"}` | |
  | | `plugin/reconcile` `{"reason":"trebell-tools-refresh"}` | how many `changedPlugins` and `failedRemotePluginIds` |
  | | `plugin/share/save` `{"pluginPath","remotePluginId","discoverability","shareTargets"}`, for a plugin whose `source.type` is `local`; `PRIVATE` the first time | |
  | Shared plugins | `plugin/share/list` | `data[]`: of `plugin` its `name`, `version` or `localVersion`, and in `shareContext` `creatorName`, `shareUrl` and `discoverability`. "Get a copy" is there while the entry has no `localPluginPath`. `remotePluginId` below is the plugin's, else its `shareContext`'s |
  | | `plugin/share/checkout`, `plugin/share/delete` `{"remotePluginId"}`; `plugin/share/updateTargets` `{"remotePluginId","discoverability","shareTargets"}` with `PRIVATE`, `UNLISTED` or `LISTED`; `shareTargets` are the `sharePrincipals` that read or edit, without the owner, each with its `principalType`, `principalId` and `role` | |
  | Marketplaces | `plugin/list`, as above | `interface.displayName` or `name`; its `path`, else how many plugins it has |
  | | `marketplace/add` `{"source"}`; `marketplace/upgrade` `{"marketplaceName"}`, null for all; `marketplace/remove` `{"marketplaceName"}`, for one with a `path` | |
  | Apps | `app/list` `{"limit":100,"threadId","forceRefetch":false}` with `app/installed` `{"threadId","forceRefresh"}`, true for Refresh | `name`, `description` and one word: Works now (`callable`), Installed (`enabled`), Not installed (in `app/list` alone and `isEnabled`), else Off |
  | | `app/read` `{"appIds":[one],"threadId","includeTools":true}` | `apps[0]`: `description`, `pluginDisplayNames`, `installUrl`, `toolSummaries[]` (`title` or `name`, `description`, `isEnabled`, `isReadOnly`, `disabledReason`). One in `missingAppIds` has nothing to show, and says so |
  | Experimental features | `experimentalFeature/list` `{"limit":200,"threadId"}` | `displayName` or `name`, `description` or `stage`, `enabled` |
  | | `experimentalFeature/enablement/set` `{"enablement":{name: true or false}}` | an answer whose `enablement` lacks the name: Codex keeps it fixed |
  | Hooks | `hooks/list` `{"cwds":[the project]}` | `data[].hooks[]`: `name` or `event`, and the folder. Of those that ran: `eventName`, `statusMessage`, `status`, `durationMs` |
  | Permission profiles | `permissionProfile/list` `{"limit":100,"cwd"}` | `id`, `description`, `allowed` |
  | Configuration | `config/read` `{"includeLayers":true,"cwd"}` | `layers[]`: `name` (a text, or its `type`, `file` and `profile`) and `disabledReason`; `config`, the whole; the last 5 of `configWarning`, and of `warning` and `deprecationNotice` |
  | | `modelProvider/capabilities/read` | `namespaceTools`, `webSearch`, `imageGeneration` |
  | Its process | `server/diagnostics`; `thread/loaded/list` `{"limit":100}` | `process.residentMemoryBytes`, or `physicalFootprintBytes` where it is given; the `gauges` `core.threads.live`, `core.turns.active` and `mcp.connections.live`, and all of them folded; how many threads are open, with "or more" while there is a `nextCursor` |

  Sources of the table: `ui/src/components/HarnessToolsPage.jsx:219-238`, `:415-600`, `:692-833`.

  ```
  → POST /api/codex/own {"profile":"codex-default","call":"plugin/search","params":{"searchTerm":"weather","scope":"global","cwds":["H:/work/parser"],"cursor":null,"limit":20}}
  ← {"result":{"data":[{"plugin":{"id":"weather@official","name":"weather","installed":false},"marketplaceName":"official"}],"nextCursor":null}}
  → POST /api/codex/own {"profile":"codex-default","call":"plugin/install","params":{"pluginName":"weather","remoteMarketplaceName":"official","installAttemptId":"5d0e…"},"item":"weather@official","job":true}
  ← 202 {"job":{"id":"job-97","kind":"codex.action","target":{"harness":"codex","profile":"codex-default","call":"plugin/install","item":"weather@official"},"state":"running","step":"Installing"}}
  → POST /api/codex/own {"profile":"codex-default","threadId":"th-52","call":"thread/memoryMode/set","params":{"threadId":"th-52","mode":"disabled"},"item":"th-52","job":true}
  → POST /api/codex/own {"profile":"codex-work","call":"memory/status","params":{"minConsolidatedThreads":20}}
  ← 409 {"error":"Codex is signed out.","code":"not-ready","state":"signed-out"}
  ← {"method":"trebell/codex/said","params":{"profile":"codex-default","method":"configWarning","params":{"summary":"…","path":"…"}}}
  ```

- **Rules:**
  - No part says it is empty before it was read empty, and a failed part names what it could not read and keeps the rows it had, while the others go on (LEDGER-HARN-45). The same holds for skills (CONNECT-SKILLS-01) and found chats (SETTINGS-CHATS-01). Picking another project clears what belonged to the one before.
  - The parts are read when they are opened, not all with the row.
  - An action says what it does on its own button, which keeps the keyboard, and takes no second press; the part's other actions wait (LEDGER-HARN-46). Left and opened again, or in another window, it still shows under way, and then what Codex did or why it refused (LEDGER-HARN-48).
  - An action that Codex's process did not live to answer reads "Codex stopped before it said how this ended." The list is read again: the line goes when it shows the thing done, and stays with the action offered again when it does not (LEDGER-HARN-47).
  - A search, its results, "Show more", an opened plugin and a skill's text stay as they are while the page lives, also with Settings closed between. A read under way says so in its place beside what stood there, and its answer comes there (LEDGER-HARN-49). Typing another word takes the results of the last one away; the same word searched again keeps them until the answer comes. A word that found nothing goes on saying so while another action runs (LEDGER-HARN-50).
  - Empty the memory and Delete the share ask first and say what is lost and for whom (LEDGER-HARN-28).
  - An experimental feature that Codex keeps fixed goes back and says "Codex sets this one in its own configuration."
  - The configuration shows as Codex gives it, but for its secrets, which the server covers before it answers: every value under an `env`, a `set` or a table of headers, whole, and what looks like a key, a token or a sign-in anywhere else (`redactSecretValue`, `src/secret-redactor.mjs:629`, without its limits on size, so that nothing is cut). The names stand.
- **Checks:**
  - a. Given Trebell Native as the app's harness, when the person opens Codex's features, then they are read from Codex, and the app's harness stays Trebell Native.
  - b. Given Plugins read and Hooks failing, then Plugins lists its rows and Hooks says it could not be read, with why and Retry.
  - c. Given a search for "weather", its first plugin opened and a skill's text read, when Settings is closed and opened again, then all three stand as they were.
  - d. Given an install under way, when Settings is closed and opened in another window, then its button reads Installing and takes no press, and afterwards the plugin reads installed.
  - e. Given Codex's process ending during "Get a copy", then the row says so; once the list shows the copy, the line goes.
  - f. Given a shared plugin, when the person presses "Delete the share" and then Escape, then it is still shared.
  - g. Given a Codex thread behind Settings, when the person presses "Leave this thread out", then `thread/memoryMode/set` goes for that thread, and the line says so; with no Codex thread there, those two are off and say why.
  - h. Given a Codex without `memory/status`, then Memory says that this Codex does not have it.
  - i. Given a `config.toml` with `API_TOKEN` in an MCP server's `env`, then neither the page nor the server's answer holds its value, also after Copy.
- **Test hooks:** `data-tb="codex.own"` with `aria-expanded`, `data-tb="codex.profile"`, `data-tb="codex.project"`; `data-tb="codex.part"` with `data-tb-part="memory|plugins|shared|marketplaces|apps|experimental|hooks|permissions|configuration|process|sandbox|settings"` and `data-tb-state="closed|reading|read|empty|failed|not-offered"`; `data-tb="codex.entry"` with `data-tb-id`; `data-tb="codex.action"` with `data-tb-call` and `data-tb-state="idle|running|refused|cut-off"`; `data-tb="codex.search"`, `data-tb="codex.searchIn"`, `data-tb="codex.more"`, `data-tb="codex.detail"`, `data-tb="codex.skill"`; `data-tb="dialog.emptyMemory"`, `data-tb="dialog.deleteShare"`; schemas `codexAnswer`, `codexSaid`.
- **Sources:** `ui/src/components/HarnessToolsPage.jsx:12-75`, `:204-290`, `:415-660`, `:692-833`; `src/gui-server.mjs:1945-1973`; LEDGER-HARN-21, LEDGER-HARN-26, LEDGER-HARN-28, LEDGER-HARN-45 to LEDGER-HARN-50, LEDGER-HARN-76, LEDGER-HARN-77.

### HARNESS-SANDBOX-01 Codex's Windows sandbox

- **Milestone:** M3, on Windows alone.
- **What the person sees:** the part "Windows sandbox" says whether Codex can keep its commands inside the project's folder: "Set up", "Not set up yet" or "Needs setting up again". Until it is set up it offers "Set up" and "Set up as administrator", for which Windows asks for permission. While it runs the part reads "Setting up", then how it ended. Folders that everybody on this computer can write to are named: "Codex cannot protect these folders, as everybody on this computer can write to them.", with the first three and how many more.
- **States:** being read / set up / not set up / to be set up again / a word of Codex's this version does not know, shown as it is / setting up / failed / end not known.
- **Data:** S3-34, with `windowsSandbox/readiness`, `configRequirements/read` (its `requirements.allowedWindowsSandboxImplementations`, where an empty or missing list allows both ways) and `windowsSandbox/setupStart` `{"mode","cwd"}`, `unelevated` or `elevated`: a job of the kind `codex.sandbox`, which fails at once when the answer has no `started` true, and ends with Codex's `windowsSandbox/setupCompleted` (`{mode,success,error}`). The system is the server's (`platform`, `src/gui-server.mjs:1604`). `windows/worldWritableWarning` (`{samplePaths,extraCount,failedScan}`) comes as `trebell/codex/said`. The classic's words and rules, `ui/src/windows-sandbox.js`.
- **Rules:**
  - Where Codex's rules allow one way only, the other is off and says "Your organisation allows only the other way."; where they allow neither, both are off and say "Your organisation allows neither way."
  - Never two setups at once, so Windows never asks twice.
  - When Codex's process ends first, the part says "Codex stopped before it said how the setup ended. It may still be running.", offers it again, and takes the line back once the sandbox reads set up (LEDGER-HARN-52).
  - A scan that could not finish says that not every folder was checked, and never that all are protected (LEDGER-HARN-75).
  - On another system the part is not there.
- **Checks:**
  - a. Given a sandbox not set up and rules that allow `unelevated` alone, then "Set up" works and "Set up as administrator" is off with the reason.
  - b. Given a setup under way, when Settings is closed and opened, then it reads "Setting up" and no second one starts; when Codex says it succeeded, it reads "Set up".
  - c. Given Codex's process ending during a setup, then the line says its end is not known, until a later read finds it set up.
  - d. Given two paths and `extraCount` 2, then the warning names both and "2 more".
- **Test hooks:** `data-tb="codex.part"` with `data-tb-part="sandbox"` and `data-tb-state="ready|notConfigured|updateRequired|running|unknown"`; `data-tb="codex.sandbox.setUp"` with `data-tb-mode`; `data-tb="codex.sandbox.folders"`.
- **Sources:** `ui/src/windows-sandbox.js`; `ui/src/components/HarnessToolsPage.jsx:267-277`, `:370-385`, `:633-642`, `:722-733`; `ui/src/App.jsx:3597-3605`; LEDGER-HARN-52, LEDGER-HARN-56, LEDGER-HARN-75.

### HARNESS-SETTINGS-01 Settings Codex takes over from other harnesses

- **Milestone:** M3.
- **What the person sees:** the part "Settings from other harnesses" offers "Look for settings". Codex then lists what it can take over from other harnesses on this computer, each with its kind ("Skills", "MCP server config", "AGENTS.md") and whether it is the person's or a folder's, all ticked. "Bring in {count}" takes the ticked ones; the line says how far it is, "Bringing in Skills, MCP server config: 3 done, 1 failed", and at the end what came in and what did not, each with its kind, the reason and the step it failed at. Under it stand the earlier ones: which harness, when, how many, and those that failed; and "Apps seen in those chats", each with how many chats.
- **States:** not looked for / looking / found / nothing found / bringing in / done / done, with failures / end not known.
- **Data:** S3-34. `externalAgentConfig/detect` `{"includeHome":true,"cwds":[the project],"maxSessionAgeDays":90,"maxSessions":100}` answers `items[]`, each with `itemType`, `description` and `cwd`, which is null for the person's own. `externalAgentConfig/import` `{"migrationItems":[the ticked items as they came],"source":"trebell-code"}` answers an `importId` and is a job of the kind `codex.bringIn`: `externalAgentConfig/import/progress` moves it, `externalAgentConfig/import/completed` ends it, and its `result` is the last `itemTypeResults`, each kind with its `successes` and `failures` (`errorType`, `failureStage`, `message`). `externalAgentConfig/import/readHistories` answers the earlier ones, `data[]` (`importId`, `providerId`, `completedAtMs`, `successes`, `failures`), and `connectors[]` (`name`, `sessionCount`), the apps Codex saw in the chats it took over. The words of a kind, a failure and the summary: `importResultSummary` and `importFailures`, `ui/src/display-labels.js:42-68`.
- **Rules:**
  - Codex looks only after the press. Chats are among what it finds only where every harness it reads may have its chats read (`chatAccess`, WELCOME-ASK-01); otherwise it is asked for none (`maxSessions` 0).
  - Each kind is named once, and a count only when it is not zero (LEDGER-WELCOME-10). A failure without words of its own reads as its error's name, else "Could not be brought in."
  - An earlier one with failures opens in place and the list grows with it: nothing scrolls inside it (LEDGER-HARN-5).
  - When Codex's process ends first, the line says that its end is not known, and goes once the earlier ones list it.
  - Nothing of the other harness is changed.
- **Checks:**
  - a. Given three things found, one unticked, when the person presses "Bring in 2", then two items go, the line counts them as they come, and the end names each kind once.
  - b. Given a failure with only `errorType` `permission_denied` at the stage `read`, then it reads "Permission denied" with "Read".
  - c. Given an earlier one with 4 failures, when it is opened with Enter, then all 4 show and the rows after it move down.
  - d. Given Settings closed during it, then the next opening shows it under way, and then what came in.
- **Test hooks:** `data-tb="codex.part"` with `data-tb-part="settings"`; `data-tb="codex.found"` with `data-tb-kind`; `data-tb="codex.bringIn"`; `data-tb="codex.broughtIn"` with `data-tb-id` and `aria-expanded`; `data-tb="codex.notBroughtIn"`.
- **Sources:** `ui/src/components/HarnessToolsPage.jsx:545-568`, `:847-858`; `ui/src/display-labels.js:26-68`; LEDGER-HARN-4, LEDGER-HARN-5, LEDGER-WELCOME-10.

## Harnesses of the person's own

### HARNESS-ADD-01 Add a harness

- **Milestone:** M3.
- **What the person sees:** the list's last row, "Add a harness", for any agent that speaks the open Agent Client Protocol. It opens in place with two ways.
  - **From the list of agents:** a public list with a search. Each agent has its name, what it is, who makes it, its licence and how it comes: as a download, with npm or with uv. "Add" asks once: "{harness} is made by {maker}, and Trebell Code has not tested it. It comes from {host} and is checked against the list. It then runs on this computer with your rights, and keeps to a thread's access level only where it asks first." With npm or uv it says "at the version the list names" in place of the check, as the list has no checksum for a package.
  - **A program on this computer:** a name, the program and its start options. "Test and add" starts it once, says what it answered, "It answered as Acorn 2.1", and adds it.

  An added harness is a row like the others, after them and by name: its state, its version, its own ways to sign in, one profile with its variables and options, Update when the list has a newer version, and "Remove {harness}". On the start screen, in the composer and in the sidebar it shows under its name. Its models, options, commands and earlier chats are what the agent itself gives.
- **States:** the list: not opened / reading / read, with its day / could not be read (the copy from before stands). An agent: can be added / added / not for this computer / needs npm or uv / has no checksum. A program: untested / testing / speaks the protocol / does not.
- **Data:** S3-35.
  - The list is the one Antigravity's copy comes from (`ACP_REGISTRY_URL`, `src/antigravity-runtime-installer.mjs:17`), asked when "Add a harness" is opened and kept on disk for a day. An entry has `id`, `name`, `version`, `description`, `authors`, `license` and `website`, and in `distribution` how it comes: `binary`, by system (`antigravityRegistryTarget`, `:28-32`), with `archive`, `cmd`, `args` and `sha256`, or `npx` or `uvx` with `package` and `args`; of several the first of these this computer can take. `GET /api/harness-list` gives them with that worked out, `why` being `not-for-here`, `no-npm`, `no-uv` or `no-checksum`.
  - The setting `addedHarnesses`, a key of its own, since an older Trebell Code takes a profile of a kind it does not know for Codex's (`src/agent-runtime-manager.mjs:417-420`, `:567-574`). An id is `acp:` and the list's id or a new one, and is its one profile's id too. The entry holds what a profile does beside where it came from; `action:"set"` changes it (S3-28), and `DELETE /api/agent-runtimes?id=acp:acorn` takes it away with its copy, its variables and its secrets.
  - A download is checked, unpacked and started once as Antigravity's is (`src/antigravity-runtime-installer.mjs:117-221`), into `agent-runtimes/acp/<id>/<version>`. An npm package goes into that folder at the listed version, and a uv one is run by the person's own `uv` at that version.
  - It runs as the other protocol harnesses do (`AcpAgentSession`, `src/agent-relay.mjs:1819`). What it can do comes from its `initialize`: loading, resuming, forking, its `authMethods`, whether it lists sessions. The check is that one `initialize`, kept for 10 minutes or until its program changes. Its models and modes come from a session's options, before the first thread from one in an empty folder that is closed again (as `#openCodeAcpModels` does, `src/agent-runtime-manager.mjs:1738-1751`).
  - Its id is known wherever the server takes one. Today these are fixed lists, each of which asks one function instead: `RUNTIMES` and `normalizeAgentRuntime` (`src/agent-runtime-manager.mjs:38-47`, `:417-420`), `src/thread-feed.mjs:19`, `src/thread-record.mjs:7`, `src/thread-start-params.mjs:10`, `src/relay-thread-view.mjs:4`, `src/custom-model-catalog.mjs:5` and `src/mcp-registry.mjs:4`. What Trebell Code offers in its threads is the base every harness has (`src/runtime-capabilities.mjs:1-33`) and what its `initialize` names: Trebell Code's MCP servers, forking, images. It writes no short texts.
  - Its ways to sign in (S3-26): one the agent runs itself; one that names variables, each a key field kept as a secret of its profile; one that is a command, run as HARNESS-SIGNIN-01 runs one. Signed out is its answer that a sign-in is needed (`-32000`).
  - A window that names the feature `addedHarnesses` in its hello can read and send to all of them, and gets their threads, profiles and definitions. A window without it, so every classic one, is told of none. `GET /api/agent-runtimes` names them with `as=known` alone, and `GET /api/harnesses` is not asked by the classic UI.

  ```
  → GET /api/harness-list
  ← {"readAtMs":1766550000000,"agents":[{"id":"acorn","name":"Acorn","description":"A small coding agent","maker":"Acorn Works","licence":"MIT","website":"https://acorn.example","version":"2.1.0","comes":"download","canAdd":true,"why":null,"added":false},
     {"id":"birch","name":"Birch","version":"0.4.2","comes":"uv","canAdd":false,"why":"no-uv"}]}
  → POST /api/agent-runtimes {"action":"add","from":"list","listId":"acorn","job":true}
  → POST /api/agent-runtimes {"action":"add","from":"program","name":"My agent","program":"~/bin/my-agent","options":["--acp"],"job":true}
  ← 202 {"job":{"id":"job-99","kind":"harness.install","target":{"harness":"acp:acorn","profile":"acp:acorn"},"state":"running","step":"Downloading","percent":30,"canCancel":true}}
  ```

  What the setting then holds:

  ```
  "addedHarnesses":[{"id":"acp:acorn","name":"Acorn","from":"list","listId":"acorn","comes":"download","version":"2.1.0","program":null,"options":[],"environment":{},"approvedEnvironmentKeys":[]}]
  ```

- **Rules:**
  - The list is not asked for before the person opens this row, and nothing on it is started or downloaded before "Add".
  - An agent Trebell Code has as a harness of its own is not offered. The ids stand in one table.
  - What stops one from being added is a `code` of HARNESS-INSTALL-01, `no-program` (HARNESS-ENV-01) or `no-answer`, a program that did not answer `initialize` within 30 s: nothing is added then.
  - A download without a checksum in the list is not made: the line says so and names the other way, a program on this computer.
  - Trebell Code answers its requests by the thread's access level as for the others. It cannot hold an agent that does not ask, and says so before it is added.
  - It keeps its sign-in itself, where its maker has it. Trebell Code reads none of it.
  - An update is HARNESS-UPDATE-01's download beside the copy in use. A program of the person's own is theirs to update.
  - Remove asks first. The downloaded copy, its variables and its secrets go; its threads stay, to be read.
- **Checks:**
  - a. Given an agent on the list with a download for this computer, when the person adds and confirms it, then its row goes through downloading and checking to Signed out or Ready, the start screen offers it, and a message to it is answered in a thread of its name.
  - b. Given a download whose checksum does not fit, then nothing is added and the row says why.
  - c. Given a program that does not speak the protocol, then "Test and add" says "This program did not answer as an agent." with what it printed, and keeps the form as typed.
  - d. Given an added agent that lists two models and a plan mode, then its composer offers both and the mode.
  - e. Given an added agent asking to run a command in a Supervised thread, then a card asks the person; in a Read only thread it is declined.
  - f. Given the list not reachable, then the copy from before shows with its day and the reason; with no copy, the reason and Retry.
  - g. Given an added harness with two threads, when it is removed, then both threads open to be read, and a classic window lists neither the harness nor the threads.
- **Test hooks:** `data-tb="harness.add"` with `data-tb-state="closed|reading|read|failed"`; `data-tb="harness.add.search"`; `data-tb="harness.add.agent"` with `data-tb-agent` and `data-tb-state="can|added|cannot"`; `data-tb="harness.add.program"` with `data-tb-state="idle|testing|refused"`; `data-tb="harness.failure"`; `data-tb="dialog.addHarness"`, `data-tb="dialog.removeHarness"`.
- **Sources:** `src/antigravity-runtime-installer.mjs:17-50`, `:117-221`; `src/acp-client.mjs:35-166`; `src/acp-agent-session.mjs:643-680`; `src/agent-runtime-manager.mjs:38-47`, `:417-420`, `:1697-1751`; `src/relay-thread-view.mjs:4-9`; WIRE-HELLO-01; SETTINGS-CHATS-01.

## Time, and what stays

### HARNESS-TIME-01 Time for checks

- **Milestone:** M3.
- **What the person sees:** under More at the section's end, "Time for checks": Normal, Twice as long, Four times as long. "For a slow computer. A harness that takes longer reads Not answering." A harness that ran out of time has the same choice at hand in its row, "Give it more time", which takes the next step and checks again, and is gone at Four times as long.
- **States:** Normal (as it comes) / Twice as long / Four times as long.
- **Data:** S3-36. The setting `harnessCheckTime`, `1`, `2` or `4`, multiplies every limit of a check:

  | Check | Normal |
  |---|---|
  | The version: Claude Code, OpenCode, the others | 30, 10 and 6 s (`src/agent-runtime-manager.mjs:185`) |
  | The sign-in: Claude Code and Cursor, OpenCode, Grok Build | 8, 10 and 12 s (`src/agent-runtime-manager.mjs:1532`, `:1547`, `:1588`, `:286`) |
  | Codex's account | 25 s (`src/codex-account-probe.mjs:11`) |
  | OpenCode's list, and its server's start | 20 and 45 s (`src/agent-runtime-manager.mjs:147`; `src/opencode-agent-session.mjs:123`) |
  | Claude Code's models and commands | 30 s (`src/claude-capabilities.mjs:13`) |
  | A protocol harness's lists, Antigravity's | 60 and 90 s (`src/agent-runtime-manager.mjs:1735`) |
  | Codex's app-server to be ready | 15 s (`src/gui-server.mjs:452`) |

  A check that ran out of time is really ended: off Windows it runs in a process group of its own, is asked to end, and is killed with all it started when it has not gone after 2 s (today it is only asked, `src/agent-runtime-manager.mjs:158-166`, `src/codex-account-probe.mjs:98-115`). On Windows its whole tree is ended, as today.
- **Rules:**
  - It is used from the next check, and lengthens no turn, install or sign-in.
  - A check still answers as soon as the harness does.
- **Checks:**
  - a. Given Cursor answering its version after 10 s, then at Normal it reads Not answering with 6 seconds named, and after "Give it more time" it reads Ready.
  - b. Given a check on Linux that ignores the first request to end, then 3 s after its limit no process of it runs.
- **Test hooks:** `settings.row` with `data-tb-setting="harnesses.checkTime"`; `data-tb="harness.moreTime"`.
- **Sources:** `src/agent-runtime-manager.mjs:147-186`, `:286`, `:422-436`; `src/codex-account-probe.mjs:11`, `:100-117`; HARNESS-STATE-01.

### HARNESS-KEPT-01 Nothing here switches a thread

- **Milestone:** M3.
- **What the person sees:** Settings has no active harness and no profile in use: a new thread picks its own (COMPOSER-HARNESS-02), and each thread keeps the one it has. What a change here does to threads that are there already:

  | The change | A thread at rest | A turn that runs | Asks first |
  |---|---|---|---|
  | "Runs on", a new key, the program, folders, server address, variables, options, Chrome, Compact at, the way in | takes it with its next message | ends as it began | no |
  | An update | runs the new version from its next message | ends on the version it began with | no |
  | A key removed, "Sign out", "Use another account" | its session ends; its next message says what is missing, or goes to the new account | is stopped | while a turn runs, with the number of threads |
  | A harness or profile switched off | stays, and goes on | goes on | no |
  | A profile or an added harness removed | stays: HARNESS-PROFILE-01, HARNESS-ADD-01 | is stopped | always |
  | A name, a colour, automatic updates, the time for checks | nothing | nothing | no |

- **States:** none of its own.
- **Data:** S3-24 (HARNESS-UPDATE-01) for the first two rows, also for a key saved with `"apply":"next-message"` in `POST /api/providers`; `closeRuntimeSessions` (`src/agent-relay.mjs:4273-4284`) for the third and fifth; the turns that run in a harness or profile, from the thread feed (`run`, `harness`, `runtimeInstanceId`, WIRE-FEED-03).
- **Rules:**
  - The new UI never sends `action:"select"` nor writes `agentRuntime` or `agentRuntimeInstanceId`. The classic UI's active harness changes there alone.
  - What a switch had to protect is never touched by a change here: the open thread, its model, its draft and files, a request that waits for an answer, the messages in its queue, and the window's connection. No change here closes the window's socket or reads the app's start again.
  - A change the server refuses leaves everything as it was and says why at the control that was pressed; with Settings closed meanwhile, as SETTINGS-SAVE-01 says.
  - The rows of the table's first line say "From the next message" (SETTINGS-ROW-01). No other row of this section says when it counts, as it counts at once.
  - Changes work while Trebell Code still starts and while a harness is still being checked. An answer to an earlier check never undoes them.
  - The new thread's model comes from the harness and profile it was picked for, never from the one before (COMPOSER-MODEL-01).
- **Checks:**
  - a. Given a Claude Code turn that runs with an approval open, when the person changes Claude Code's program, adds a profile, updates Codex and switches Cursor off, then the turn goes on, the approval is answered where it stands, and the socket stays the same one.
  - b. Given that thread at rest afterwards, when its next message is sent, then Claude Code starts from the new program with the conversation it had.
  - c. Given two threads working in Codex, when the person signs Codex out, then the question names 2 threads; Cancel changes nothing.
  - d. Given a refused change of the folder while a turn runs, then the row says why, the turn goes on, and the saved folder is as it was.
  - e. Given a change made while Trebell Code starts, then the first answers do not put it back.
  - f. Given a whole session in Settings, then no request named `agentRuntime` or `action:"select"`.
- **Test hooks:** the e2e suite records the bodies of `POST /api/settings` and `POST /api/agent-runtimes`, and the sockets opened.
- **Sources:** `ui/src/components/SettingsPage.jsx:495-526`; `src/agent-relay.mjs:4259-4284`; `src/gui-server.mjs:2540-2573`, `:2594-2602`; PRIN-NATIVE-01; WIRE-COEXIST-02; LEDGER-HARN-19, LEDGER-HARN-30 to LEDGER-HARN-34, LEDGER-HARN-39, LEDGER-HARN-43, LEDGER-HARN-54.

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S3-20 | The harness list at once, for this computer, and each harness's status pushed as its check ends (`?as=known`, `trebell/harness/changed`, the hello's feature `harnesses`) | HARNESS-LIST-01 |
| S3-21 | `harnessesOff`, for all and for a project, kept out of what new threads are offered; the name and colour of every profile, for the threads that run in one | HARNESS-USE-01 |
| S3-22 | Install, update, Update all and remove as jobs, with a code for each way they fail; first installs of Grok Build and Muse Code | HARNESS-INSTALL-01, HARNESS-UPDATE-01 |
| S3-23 | Updates run with the tool that installed the harness, within npm's waiting period, and OpenCode's two further cases | HARNESS-UPDATE-01 |
| S3-24 | An update or a changed profile reaches each thread with its next message; a turn that runs ends as it began | HARNESS-UPDATE-01, HARNESS-KEPT-01 |
| S3-25 | Harnesses that keep themselves up to date (`harnessAutoUpdate`) | HARNESS-AUTO-01 |
| S3-26 | Signing in without a terminal as a job, signing out, and OpenCode's providers | HARNESS-SIGNIN-01 |
| S3-27 | The account of a profile: how it is billed, its plan, address and organisation | HARNESS-SIGNIN-01 |
| S3-28 | One field of a profile saved alone, with its colour, variables, secrets, options and own switches | HARNESS-PROFILE-01, HARNESS-ENV-01 |
| S3-29 | Antigravity from Google's own program or a copy beside the one in use, and a download that goes on | HARNESS-ANTIGRAVITY-01 |
| S3-30 | A harness's `state`, `why` and `note` | HARNESS-STATE-01 |
| S3-31 | Antigravity's profiles, ways in, and the person's own rules and servers | HARNESS-ANTIGRAVITY-01 |
| S3-32 | Model lists for a project, a gateway and each of two accounts | HARNESS-MODELS-01 |
| S3-33 | Versions known not to work, for Codex and Claude Code too, and models that need a newer version | HARNESS-VERSION-01 |
| S3-34 | Codex's own calls for any profile, whichever harness is active, its actions as jobs and its own messages | HARNESS-CODEX-01, HARNESS-SANDBOX-01, HARNESS-SETTINGS-01 |
| S3-35 | Harnesses the person adds: the list, getting and testing one, running it | HARNESS-ADD-01 |
| S3-36 | `harnessCheckTime`, and checks that are really ended | HARNESS-TIME-01 |

## Carried

| Row or feature | Item |
|---|---|
| LEDGER-HARN-1, LEDGER-HARN-7 | HARNESS-INSTALL-01, the second restated: a program whose install never finished has Install, where the classic says Update |
| LEDGER-HARN-2 | HARNESS-ANTIGRAVITY-01 |
| LEDGER-HARN-4, LEDGER-HARN-5, LEDGER-WELCOME-10 | HARNESS-SETTINGS-01 |
| LEDGER-HARN-6, LEDGER-HARN-11 | HARNESS-ENV-01 |
| LEDGER-HARN-8, LEDGER-HARN-9, LEDGER-HARN-10, LEDGER-HARN-12 | HARNESS-KEY-01, which also has LEDGER-HARN-15's half on keys |
| LEDGER-HARN-13, LEDGER-HARN-14, LEDGER-HARN-15, LEDGER-HARN-18, LEDGER-HARN-29 | HARNESS-SIGNIN-01, with HARNESS-STATE-01 for when Sign in shows |
| LEDGER-HARN-16, LEDGER-HARN-17, LEDGER-HARN-22, LEDGER-HARN-25, LEDGER-HARN-74 | HARNESS-STATE-01 (Muse Code's sign-in itself: HARNESS-SIGNIN-01) |
| LEDGER-HARN-19, LEDGER-HARN-30, LEDGER-HARN-31, LEDGER-HARN-32, LEDGER-HARN-33, LEDGER-HARN-34, LEDGER-HARN-39, LEDGER-HARN-43, LEDGER-HARN-54 | HARNESS-KEPT-01: there is no switch, and what it protected is never touched |
| LEDGER-HARN-20, LEDGER-HARN-23, LEDGER-HARN-36, LEDGER-HARN-37, LEDGER-HARN-38, LEDGER-PERF-28 | HARNESS-UPDATE-01, the first restated: with P-203 Trebell Code runs WinGet's own update, where the classic only says how |
| LEDGER-HARN-21, LEDGER-HARN-26, LEDGER-HARN-28, LEDGER-HARN-45, LEDGER-HARN-46, LEDGER-HARN-47, LEDGER-HARN-48, LEDGER-HARN-49, LEDGER-HARN-50 | HARNESS-CODEX-01, which also has the halves of LEDGER-HARN-76 and LEDGER-HARN-77 on apps and experimental features |
| LEDGER-HARN-24, LEDGER-HARN-40, LEDGER-HARN-41, LEDGER-HARN-42, LEDGER-HARN-71, LEDGER-HARN-72 | HARNESS-LIST-01 (an MCP server's sign-in in words, of LEDGER-HARN-72: CONNECT-TOOLS-01) |
| LEDGER-HARN-27, LEDGER-HARN-35 | HARNESS-PROFILE-01 |
| LEDGER-HARN-52, LEDGER-HARN-56, LEDGER-HARN-75 | HARNESS-SANDBOX-01 (an import cut off, of LEDGER-HARN-52: HARNESS-SETTINGS-01) |
| LEDGER-HARN-53 | HARNESS-CLAUDE-01 |
| P-181, P-287 | HARNESS-SIGNIN-01 |
| P-188 | HARNESS-SIGNIN-01, HARNESS-PROFILE-01; the copy of Antigravity: HARNESS-INSTALL-01 |
| P-189, P-295 | HARNESS-ENV-01 |
| P-194 | HARNESS-USE-01 |
| P-196, P-202, P-203, P-252, P-259, P-276, P-289, P-293 | HARNESS-UPDATE-01 |
| P-204, P-205, P-206 | HARNESS-VERSION-01 |
| P-210 | HARNESS-ADD-01 |
| P-213 | HARNESS-AUTO-01 |
| P-214, P-215, P-254, P-255, P-260, P-290 | HARNESS-ANTIGRAVITY-01 |
| P-246, P-261, P-275 | HARNESS-PROFILE-01 |
| P-247 | HARNESS-TIME-01 |
| P-250, P-256, P-257 | HARNESS-MODELS-01 |
| P-258 | HARNESS-CLAUDE-01 |
| P-280, P-281, P-288 | HARNESS-STATE-01 |
| P-285 | HARNESS-KEY-01 |
| P-294, P-296 | HARNESS-LIST-01 |

What the classic has and this section does not, by decision: "Switch" and "Use" (HARNESS-KEPT-01); the question before an install or an update, whose command now stands in the row; a sign-in terminal, which stays as the command to copy; Codex's process number, which About's health part keeps (SETTINGS-REPORT-01); the ids of the threads its process holds, of which the number shows; the line that Codex renews its sign-in with a provider, whose end shows as the account in Usage (USAGE-CODEX-01); and what Codex says of a model it changed, checked or slowed, which shows in its turn (LEDGER-CONV-192).
