# 18 Connections

What agents can reach outside Trebell Code, and how Trebell Code works with Git. It is two sections of Settings: Connections, with the MCP servers and the skills agents can use, and Git, with the code hosts and their accounts, commit and pull request texts, merging, pulling, worktrees, and what becomes of a thread whose pull requests are done. Settings' window and the parts every section shares are 09-settings's; the harnesses themselves and Codex's own features are 17-harnesses's; who writes short texts is 19-providers's. Its words are in `strings.md` under `connections.*` and `git.*`.

What holds for every item here:

- Both sections set up this computer, whichever environment the classic UI has active. A server saved for a WSL system or a linked computer stays, goes to the threads there, and is changed on the page Environments (M4, PROJECT-ENV-01), until then in the classic UI. Code hosts are those of this computer too; those of another place stand on that page.
- How a row looks, saves, says when it takes effect and goes back to how it came, a list and its entries, a key's field, a covered address, a slow action and a failure are SETTINGS-ROW-01, SETTINGS-SAVE-01, SETTINGS-CHANGED-01, SETTINGS-LIST-01, SETTINGS-KEY-01, SETTINGS-ADDRESS-01, SETTINGS-JOB-01 and SETTINGS-ERROR-01. The items here say only what they add.
- Opening Connections starts no server and no harness. It shows what is known, with the time it is from; what has to be started for an answer starts with a press.
- A sign-in made with a harness's or a code host's own program stays with that program. Trebell Code starts it, passes on what it asks for, and never reads or keeps what it stores.
- Nothing here changes how Trebell Native shows servers' tools to its model, and nothing pressed here is sent to a model.

Lines in this chapter's data and sources lines are as of `aa57768b` (branch `ui-m3-spec`).

**Changelog.**

- 2026-12-25 (S3-21): CONNECT-REACH-01 is built, but for what comes with CONNECT-SCOPE-01, CONNECT-SIGNIN-01 and M4: every session of every harness gets the servers of the list, a web service by an address of Trebell Code's own (S3-43), and a turn says what it goes without (S3-41). What was settled on the way: what a harness writes down of what it is handed can be another with each of its versions, so the small program stands before every program with a secret or a variable of this computer, in every harness but Trebell Native, and before one with a folder where the harness has no place for that. In a WSL system or on a linked computer nothing of Trebell Code's stands between: a harness there calls a service itself, with its headers. An address ends with the session it was made for, Codex's with the app-server that holds the thread. A key the service refused holds a server back as a missing one does, and one that failed when it was asked last is handed over all the same, since it may work by now. A turn that begins by itself, on the report of background work, says nothing of it.
- 2026-12-25 (S3-18): CONNECT-SERVERS-01, CONNECT-SERVER-01 and CONNECT-KEYS-01 are built, with S3-40, S3-44 and what S3-42 knows of each server. What was settled on the way: the first list joins two entries of the classic UI only where their name and their variables are the same too, so that every harness is given what it was given. Turned off under the last harness it is on for, a server is off altogether, and turned on under one harness in the classic UI it comes back for that one alone. An answer names a variable of this computer with `set` and a secret with `saved`, and `keysUnreadable` says why no secret can be kept. `GET /api/connections/offers?refresh=1` asks one server and answers with it; what it offers comes with CONNECT-TOOLS-01. To come with their own items: "Counts in" (CONNECT-SCOPE-01), signing in (CONNECT-SIGNIN-01), `own` (CONNECT-OWN-01), and web services and every harness's sessions (CONNECT-REACH-01): until then a session gets what the classic UI's entries gave it.
- 2026-12-25 (M4-spec): CONNECT-REACH-01: every thread of a harness that takes servers gets Trebell Code's own too, and a server's program starts with its first use, or with every thread where the person says so (CONNECT-SERVER-01). CONNECT-SKILLS-01: a skill can be read whole. CONNECT-SERVER-01: the sites a server's small apps may load from. CONNECT-SERVERS-01 and CONNECT-HOSTS-01: the servers and the code hosts of a WSL system or a linked computer, for the page Environments. CONNECT-REVIEW-01: a thread that is read stays on screen as it settles. A list more in Connections, the programs from outside that may use Trebell Code. Reason: 22-work (AGENTS-TOOLS-01), 16-performance (PERF-REST-01), 04-composer (COMPOSER-SKILL-01), 03-conversation (CONV-APP-01), 24-projects (PROJECT-ENV-01), 02-sidebar (SIDEBAR-AWAY-01), 12-desktop (DESKTOP-OUTSIDE-01).
- 2026-12-25 (M4-spec): The table of Git's settings gains `git.news`, `git.afterMerge`, `git.credits`, `git.worktreeFolder`, `git.worktreeParts` and `git.branchNames`. CONNECT-HOSTS-01: Gitea's own program, a server named by hand, and which pull requests a fork shows. CONNECT-GIT-01: templates of every host, and only the ways to merge that a repository allows. CONNECT-WORKTREE-01: a rule by settled days, ignored files that keep a worktree, and a reason for each one that stays. Reason: 20-git (GIT-SYNC-01, GIT-MERGE-01, GIT-HOST-01, GIT-TEXT-01, WORKTREE-MAKE-01, WORKTREE-CLEAR-01).
- 2026-12-25 (S3-1): CONNECT-GIT-01 and the setting of CONNECT-REVIEW-01 are built. "Written by {writer}" comes with PROVIDER-TEXTS-01, whose setting it leads to.
- 2026-12-24 (S3-1): CONNECT-REVIEW-01: the server settles such threads by itself (WIRE-COEXIST-04), so the line for a server that does not, and its check, are gone.
- First written for `spec-M3` (M3-spec).

```
Connections                                          Read at 14:05    Refresh
MCP servers and skills your agents can use

MCP servers
  v  docs        Works        12 tools    mcp.example.com              ( on )
  !  tracker     Signed out               tracker.example    Sign in   ( on )
  !  files       Key missing              npx             Add a key    ( on )
  o  weather     Off                      weather-mcp                  ( off)
  +  Add a server
  Bring in servers your harnesses already use

Servers your harnesses bring along                    Shown for [ parser   v ]
  Codex          browser   Yours             Works              Bring in  ( on )
  Claude Code    issues    This project's    Signed out   Sign in         ( on )
  Cursor         Not asked yet                                        Ask now

Skills                                                [ Find a skill         ]
  Codex          release-notes    Writes the notes of a version          ( on )
  Claude Code    pdf              Reads and fills PDF files              (off )

More
```

## The settings of these sections

"Found by" is what else the search of Settings finds a setting by (SETTINGS-SEARCH-01). Every server, skill and code host is found by its own name too.

Connections:

| Id | Name | Kind, and as it comes | Kept in | Place | Project | Found by | Item |
|---|---|---|---|---|---|---|---|
| `connections.servers` | MCP servers | list, none | `agentServers` (S3-40), their secrets in a key store (S3-44) | First | yes | tools, Model Context Protocol, stdio, HTTP, API key, plugins, and each harness's name | CONNECT-SERVERS-01 |
| `connections.bringIn` | Bring in servers your harnesses already use | action | nothing of its own | First | | import, copy, config file, mcp.json, config.toml | CONNECT-BRING-01 |
| `connections.harnessServers` | Servers your harnesses bring along | list of switches, all on | `connectionSwitches` (S3-47) | First | yes | disable, hide, Codex servers, Claude Code servers, connectors | CONNECT-OWN-01 |
| `connections.skills` | Skills | list of switches, as the harness has them | for Codex its own setting, else `connectionSwitches` (S3-47) | First | yes | SKILL.md, slash commands, abilities, disable | CONNECT-SKILLS-01 |
| `connections.skillFolders` | More skill folders | list, none | `skillFolders` (S3-48) | More | | extra roots, shared skills, directory | CONNECT-SKILLS-01 |
| `connections.outside` | Programs that may use Trebell Code (M4) | list, none | `outsidePrograms` (S4-140), their keys in files of their own | More | | outside, external, agent, access, script, MCP | DESKTOP-OUTSIDE-01 |

Git:

| Id | Name | Kind, and as it comes | Kept in | Place | Project | Found by | Item |
|---|---|---|---|---|---|---|---|
| `git.hosts` | Code hosts | list, what this computer has | each host's own program (S3-50) | First | | GitHub, GitLab, Forgejo, Gitea, Bitbucket, Azure DevOps, gh, glab, tea, az, remote, log in, account | CONNECT-HOSTS-01 |
| `git.bitbucket` | Bitbucket token | key, none | the key store (S3-51) | First, in Bitbucket's row | | Atlassian, API token, app password | CONNECT-BITBUCKET-01 |
| `git.accounts` | GitHub accounts | list, the one GitHub's own program has active | `githubAccounts`, and `githubAccount` for a project (S3-52) | First, in GitHub's row | yes | work account, private account, two accounts, organisation, switch | CONNECT-GITHUB-01 |
| `git.style` | Commit and pull request texts | choice, Like the repository | `sourceControlTextStyle`, `sourceControlCustomInstructions` | First | yes | commit message, description, Conventional Commits, instructions | CONNECT-GIT-01 |
| `git.templates` | Follow pull request templates | switch, on | `sourceControlFollowTemplates` | First | yes | PR template, description | CONNECT-GIT-01 |
| `git.merge` | Merge pull requests by | choice, Squash | `sourceControlMergeMethod` | First | yes | merge method, rebase, merge commit | CONNECT-GIT-01 |
| `git.afterMerge` | The branch after its merge (M4) | choice, Ask | `branchAfterMerge` | First | yes | delete branch, clean up | GIT-MERGE-01 |
| `git.settle` | Settle a thread when its pull requests are done | switch, off | `autoSettleMergedThreads` | First | | merged, closed, finished, tidy | CONNECT-REVIEW-01 |
| `git.pull` | Pull projects by themselves | switch, off | `autoPull` | First | yes | auto pull, fetch, sync, up to date | CONNECT-GIT-01 |
| `git.news` | Ask the code host for news by itself (M4) | switch, on | `autoFetch` | First | yes | fetch, behind, ahead, up to date | GIT-SYNC-01 |
| `git.credits` | Leave agents out of a merge's message (M4) | switch, off | `mergeWithoutCredits` | More | yes | co-authored-by, generated with, attribution | GIT-MERGE-01 |
| `git.worktree` | New threads work in | choice, The project's folder | `defaultWorkspaceMode` | More, from M4 | yes | branch, isolate, checkout, copy | CONNECT-WORKTREE-01, WORKTREE-MAKE-01 |
| `git.worktreeFolder` | Worktrees are kept (M4) | choice, Beside the project | `worktreeFolder` | More | yes | drive, location, path too long | WORKTREE-MAKE-01 |
| `git.worktreeParts` | Folders a worktree holds (M4) | list of folders, All | `worktreeParts` | More, for a project alone | a project alone | sparse, monorepo, partly | WORKTREE-MAKE-01 |
| `git.branchNames` | Names of new branches (M4) | choice with two fields, From the thread's title | `branchNames` | More | yes | branch prefix, naming | WORKTREE-MAKE-01 |
| `git.submodules` | Submodules in a new worktree | choice, All levels | `worktreeSubmodules` | More | yes | recursive, nested repositories | CONNECT-WORKTREE-01 |
| `git.clear` | Remove worktrees | list of rules, none | `worktreeCleanup` | More | yes | clean up, delete, after days, merged, settled, ignored, .env, disk space | CONNECT-WORKTREE-01, WORKTREE-CLEAR-01 |
| `git.clearNow` | Remove unused worktrees now | action | nothing of its own | More | | clean up, free space | CONNECT-WORKTREE-01 |

"What you changed" (SETTINGS-CHANGED-01) counts `connectionSwitches` as one setting and each of the choices, switches and rules of Git. Servers, their secrets and sign-ins, accounts, the token, skill folders and Codex's own switches are never put back.

## MCP servers

### CONNECT-SERVERS-01 One list of MCP servers for every harness

- **Milestone:** M3.
- **What the person sees:** "MCP servers" is one list for all harnesses. A server is a program or a web service that gives agents more tools. Added once, it reaches the agents of Trebell Native, Codex, Claude Code, Cursor, Grok Build, OpenCode, Antigravity, Muse Code and every harness the person added. A row is one line: a mark, the name, the state in a word, how many tools it has, its program or the host of its web address, what is to be done when something is missing, and its switch. Switched off, no agent gets it, and its row stays. One that counts in a single project reads "Only in parser".

  A press opens the row. It holds, in this order and only what applies:
  1. what the state means and what helps, with the server's own words under it when it gave some;
  2. its sign-in (CONNECT-SIGNIN-01), or the key it wants (CONNECT-KEYS-01);
  3. "What it offers" (CONNECT-TOOLS-01);
  4. "Harnesses that get it": a switch for each harness that is switched on (HARNESS-USE-01), all on as they come, one the person adds later too;
  5. where it counts: for all projects or some (CONNECT-SCOPE-01);
  6. its address, or its program with its options, and Edit (CONNECT-SERVER-01);
  7. Refresh, and Remove last.

  | `state` | Word | The sentence | Main action |
  |---|---|---|---|
  | `off` | Off | No agent gets it. | its switch |
  | `unread` | Not asked yet | No thread has used it since Trebell Code started. | none |
  | `starting` | Starting | none | none |
  | `works` | Works | none | none |
  | `signed-out` | Signed out | It wants you to sign in. Until then threads go without it. | Sign in |
  | `signing-in` | Signing in | what the sign-in waits for | Cancel |
  | `no-key` | Key missing | by `why` | Add a key |
  | `failed` | Not working | by `why` | Refresh |

  | `why` | The sentence |
  |---|---|
  | `not-set` (`no-key`) | {names} is not set. Until then threads go without it. |
  | `asks-key` (`no-key`) | It wants a key. Until then threads go without it. |
  | `key-refused` (`no-key`) | It refused the saved key. |
  | `no-program` (`failed`) | There is no program {program} on this computer. |
  | `ended` (`failed`) | It stopped as it started. |
  | `timed-out` (`failed`) | It did not answer in {count} seconds. |
  | `away` (`failed`) | Its address could not be reached. |
  | `refused` (`failed`) | It refused to answer. |
  | `not-mcp` (`failed`) | What answers there is not an MCP server. |

- **States:** the list: not read yet / read / empty / could not be read. A server: those of the first table.
- **Data:** S3-40, the list. The setting `agentServers` holds each server once: `id`, `name`, `kind` (`program` or `web`), the place it is saved for, `environmentId`, null for this computer, its set-up (CONNECT-SERVER-01), `on`, its switch, and `for` with `rest`: `for` names single harnesses, `true` or `false`, and `rest` says it for all others, those of tomorrow too. The server alone writes it, through `POST /api/connections`, which takes one change of one server; a settings patch that names it is refused (S3-10). `GET /api/connections` answers the list of this computer, each with what S3-42 knows of it: `state`, `why`, `facts` (what a sentence names), `said` (the server's or the program's first words), `tools` (how many), `checkedAtMs`, `signIn` (CONNECT-SIGNIN-01), and `own`, the harnesses that have the same server from their own settings. With the feature `connections` in its hello a window gets `trebell/connection/changed` with a `server` each time one of these changes, and `{"list":true}` when the list did.

  ```
  → GET /api/connections
  ← {"readAtMs":1766550000000,"servers":[
      {"id":"mcp-77a1","name":"docs","kind":"web","url":"https://mcp.example.com/mcp","headers":[],"variables":[],"on":true,"for":{"codex":false},"rest":true,"own":["codex"],"state":"works","why":null,"said":null,"tools":12,"checkedAtMs":1766549900000},
      {"id":"mcp-3f0c","name":"files","kind":"program","command":"npx","args":["-y","@example/files-mcp"],"folder":null,"variables":[{"name":"FILES_TOKEN","from":"secret","saved":false}],"on":true,"for":{},"rest":true,"state":"no-key","why":"not-set","facts":{"names":["FILES_TOKEN"]},"tools":null,"checkedAtMs":null}]}
  → POST /api/connections {"action":"set","id":"mcp-77a1","fields":{"for":{"cursor":false}}}
  ← {"server":{"id":"mcp-77a1","for":{"codex":false,"cursor":false},"rest":true}}
  → POST /api/connections {"action":"entry","id":"mcp-3f0c:cursor","runtime":"cursor","entry":{"id":"mcp-3f0c:cursor","name":"files","type":"stdio","runtime":"cursor","environmentId":null,"enabled":false,"command":"npx","args":["-y","@example/files-mcp"],"env":[]}}
  → POST /api/connections {"action":"entry","id":"mcp-3f0c:cursor","runtime":"cursor","entry":null}
  ```

  The classic UI reads and writes one entry for each harness in `mcpServers` (`normalizeMcpServers`, `src/mcp-registry.mjs:19-55`; its card, `ui/src/components/SettingsPage.jsx:720-757`, `:1312-1331`). From S3-40 on that key is a view the server makes of the list: one entry of each server for each harness the classic UI knows servers for (`native`, `claude`, `cursor`, `grok`, `antigravity`, `muse`; a web service for `native` alone, as today, `src/mcp-registry.mjs:6`), `enabled` being that harness's switch. Trebell Native's entry has the server's own id, and so has the only entry of a server that stands for one harness; any other has `<id>:<harness>`. The view leaves out each variable and header that is no plain value, but for a web service's key from a variable, `bearerTokenEnv` (CONNECT-KEYS-01), and an option or address that uses one shows its `${NAME}`.

  A change of the view changes the list: `enabled` turns that harness's switch; an entry that is gone takes the server from that harness (`for` then holds `null` for it, and the view has it no more), and from the list with the last one; a new entry is a server for that harness alone (`rest` `false`); and what the view left out stays when an entry comes back changed. The classic card is changed to send one entry at a time, `POST /api/connections` with `"action":"entry"`, its `id`, its `runtime` and the `entry`, null for one that is removed. `runtime` says which harness is meant, whatever the id ends in. The limit of 50 goes in both places (`src/mcp-registry.mjs:22`, `src/native-mcp-broker.mjs:170`). The first list is made from `mcpServers`: entries with the same program and options, or the same address, in the same place become one server, on for the harnesses they stood for and for no other. It keeps the id of Trebell Native's entry where there is one, because its model sees a server's tools under that id (`src/native-mcp-broker.mjs:215`).
- **Rules:**
  - A state is what is known from the last time somebody asked: a thread that used the server, or a press. Save, a new key, a sign-in, Refresh and "What it offers" ask it now. The opened row says from when it is ("Read at 14:05").
  - Refresh in a row asks that server (`GET /api/connections/offers?id=mcp-77a1&refresh=1`, CONNECT-TOOLS-01). Refresh over the section (`GET /api/connections?refresh=1`) answers with what is known, then asks every server that is on, six at a time, each state coming as its server answers; and it asks each harness again whose own servers and skills were read before (CONNECT-OWN-01). A server has 30 seconds to answer.
  - Every switch counts "From the next message", in every thread. A turn that runs keeps the servers it started with.
  - A harness that has the same server from its own settings goes on using that one: its switch here is off, with "Codex has it from its own settings." (`own` in the answer, CONNECT-BRING-01).
  - What an agent may do with a server's tools goes by the thread's access level, as any step does. The list grants nothing.
  - The order is the one the servers were added in, and never changes with a state.
  - A change of one server never carries another's: a switch turned while a question about another server is open holds, and so does a server added in another window meanwhile (LEDGER-SET-7).
  - The list holds 100 servers. An empty one reads "No servers yet. Add one, or bring in those your harnesses already use."
  - A server saved for a WSL system or a linked computer is not in this list, and `GET /api/connections` leaves it out. From M4 the same request with `environmentId` answers with that place's servers alone, and `add` takes the `environmentId` in its `server` (PROJECT-ENV-01, S4-102).
- **Checks:**
  - a. Given an empty list, when the person adds docs with its web address, then one server is saved, and the next thread of each of the eight harnesses has docs among its servers.
  - b. Given docs switched off for Cursor, then a Cursor thread's next message goes without it and a Claude Code thread still has it; switched off altogether, no thread has it; switched on again, Cursor's switch is still off.
  - c. Given "Docs tools" saved in the classic UI for Muse Code, then the list has it with Muse Code's switch alone on, and Muse Code's session gets it as an optional server beside Trebell Code's own repository tools (LEDGER-SET-5).
  - d. Given one command saved in the classic UI for Cursor and for Claude Code, then the list has one server, on for those two; Disable pressed under Cursor in the classic UI turns Cursor's switch off here, and a server added here meanwhile is still there.
  - e. Given a classic entry of Trebell Native's, then the tools its model is offered have the same names before and after the list is made from it, and its requests equal the goldens.
  - f. Given Connections opened, then no program starts and nothing is asked of a server's address until something is pressed.
  - g. Given "Muse" typed in the search of Settings, then this list is among the results (LEDGER-SET-10).
  - h. Given files with `FILES_TOKEN` as a Secret, when Disable is pressed on its entry for Cursor in the classic UI, then Cursor's switch is off here, the server keeps the variable and its secret, and neither the card nor the request holds the value.
  - i. Given 60 servers that are on, then the classic card lists them all and a Trebell Native thread starts all of them.
- **Test hooks:** `settings.list` with `data-tb-setting="connections.servers"`; `settings.entry` with `data-tb-entry` (the id) and `data-tb-state` (the states above); `data-tb="connection.main"` with `data-tb-action="signIn|addKey|refresh|cancel|none"`; `data-tb="connection.about"` with `data-tb-why`; `data-tb="connection.said"`; `data-tb="connection.for"` with `data-tb-harness`; schemas `connectionsResult`, `connectionChanged`.
- **Sources:** `src/mcp-registry.mjs:1-81`; `src/trebell-state.mjs:62`, `:399`; `src/native-mcp-broker.mjs:212-240`; `ui/src/components/SettingsPage.jsx:720-757`, `:1312-1331`; LEDGER-SET-5, LEDGER-SET-7, LEDGER-SET-10.

### CONNECT-SERVER-01 Adding, changing and removing a server

- **Milestone:** M3.
- **What the person sees:** "Add a server" at the list's end opens one field, "Address, command or JSON". It takes what a server's own page gives, and the form fills itself in from it. Everything can still be changed before Save.

  | What is put in | What it becomes |
  |---|---|
  | `https://mcp.example.com/mcp` | a web service, named by its host ("example") |
  | `npx -y @example/files-mcp --read-only` | a program with its options, named by its package ("files-mcp") |
  | JSON: one server, or several under `mcpServers`, `servers`, `mcp_servers` or `mcp` | each server with its name, program or address, options, variables and headers; several are listed with ticks, and Save reads "Add 3" |

  | Field | For | What it takes | As it comes |
  |---|---|---|---|
  | Name | both | 1 to 60 characters, and no other server's name | made from the rest |
  | Address | a web service | an `http` or `https` address | none |
  | Program | a program | a path, which may start with `~`, or the name of a program this computer finds | none |
  | Options | a program | one on each line, as they would be typed | none |
  | Variables | both | CONNECT-KEYS-01 | none |
  | Counts in | both | All projects, or one of them | All projects; in Projects, the project shown there |
  | Folder, under More | a program | the folder it starts in | the thread's own |
  | Starts, under More (M4) | a program | With its first use, or With every thread; under it "One that keeps something in memory between calls should start with every thread." (PERF-REST-01) | With its first use |
  | Sent with each request, under More | a web service | headers, each a name and a value | none |
  | An app of your own, under More | a web service | CONNECT-SIGNIN-01 | none |

  Save adds the server and asks it at once, and its row says what came of it: Works with its tools, Signed out with Sign in, Key missing with the field for it, or Not working with what it said. It is saved in each case.

  Edit in an opened row brings the same form with what is saved. Remove asks "Remove “files”?" and says "Its set-up, its secrets and its sign-in go, and its tools with them, in every harness.", with the keyboard on Cancel.
- **States:** the form: empty / filled in from what was put in / a field refused / saving / saved. Removing: asking / removed.
- **Data:** S3-40, `POST /api/connections`: `add` with `server` and, for one project alone, its `project` (CONNECT-SCOPE-01), `set` with `id` and `fields`, `remove` with `id`. A refusal is status 400 with `field`, `code` and `facts`, which never hold a value (HARNESS-ENV-01), and nothing of that request is saved:

  | `code` | `field` | Words |
  |---|---|---|
  | `nothing-found` | none | This is neither a web address, nor a command, nor the JSON of a server. |
  | `no-name` | `name` | A server needs a name. |
  | `name-taken` | `name` | Another server has this name. |
  | `name-own` | `name` | Trebell Code uses this name itself. |
  | `bad-address` | `url` | This is not a web address. |
  | `address-has-key` | `url` | The address has a secret in it. Save it under Variables, and write {example} in its place. |
  | `no-command` | `command` | Name the program. |
  | `option-secret` | `args` | {option} has a secret in it. Save it under Variables, and write {example} in its place. |
  | `header-secret` | `headers` | {names} has a secret in it. Save it under Variables, and write {example} in its place. |
  | `no-variable` | `args`, `url`, `headers` | {names} is used here and does not stand under Variables. |
  | `bad-variable`, `name-needs-secret`, `value-needs-secret` | `variables` | those of HARNESS-ENV-01 |
  | `too-many` | none | The list takes 100 servers at most. |

  ```
  → POST /api/connections {"action":"add","server":{"name":"files","kind":"program","command":"npx","args":["-y","@example/files-mcp","--token=${FILES_TOKEN}"],"folder":null,"variables":[{"name":"FILES_TOKEN","from":"secret","value":"…"}]},"project":null}
  ← {"server":{"id":"mcp-3f0c","name":"files","kind":"program","state":"starting"}}
  → POST /api/connections {"action":"set","id":"mcp-3f0c","fields":{"name":"Files"}}
  → POST /api/connections {"action":"remove","id":"mcp-3f0c"}
  ← 400 {"error":"Another server has this name.","code":"name-taken","field":"name","facts":{}}
  ```

- **Rules:**
  - `${NAME}` in an option, an address or a header stands for the server's variable of that name and is filled in as the server starts. That is the only way a secret gets into one of them: a secret typed there itself is refused with the way out, where the classic UI drops it without a word (`src/mcp-registry.mjs:14`, `:38-43`). What counts as one in an option is HARNESS-ENV-01's; in an address it is also a part after "?" that is named like a key, and in a header its name or its value.
  - An option that names a secret says "Other people who use this computer can read a program's options while it runs."
  - In JSON that is put in, a value that is a secret by its name or its form (`isSecretEnvironmentName`, `src/secret-redactor.mjs:12`; `carriesCredentials`, `src/runtime-environment.mjs:162`) becomes a Secret at once and shows no more; one in a header, an option or an address becomes a Secret too, with its `${NAME}` in its place; one that only names a variable becomes "As on this computer". JSON may use the names other programs have for the same thing: `command` as a text or a list with the options in it; `env` or `environment`; `cwd`; `url`, `serverUrl` or `httpUrl`.
  - A command is split as a shell splits it, by its double and single quotes. Nothing in it is run or looked up while it is typed.
  - A name that differs only by capitals is the same name. `trebell_repository`, and any other name Trebell Code gives a server of its own, is refused.
  - A new name keeps the server: its secrets, sign-in and switches stay, and so do the names under which Trebell Native's model sees its tools.
  - A web address that speaks the protocol's older form (SSE) is taken as well: Trebell Code finds out which one it is as it asks.
  - Edit never shows a secret: its field reads "A value is saved", and Save without a new one keeps it.
  - Remove takes this server alone. Cancel and Escape change nothing (LEDGER-SET-7).
  - From M4 `starts` in `fields` is `use` or `thread` (PERF-REST-01).
  - From M4 an opened server lists the sites its small apps may load from, each with Take back, once a person allowed one (CONV-APP-01, S4-119).
- **Checks:**
  - a. Given the JSON of a server with `FILES_TOKEN` and `FILES_ROOT` under `env`, when it is put in, then the form has the program, its options and both variables, `FILES_TOKEN` as a Secret that shows nothing, and no request has gone; given JSON with the header `Authorization` `Bearer abc123`, then the form has that header with a variable in the secret's place, and `abc123` stands nowhere.
  - b. Given `"C:\Program Files\tool\tool.exe" --root "H:\my notes"`, then Program holds the path and Options two lines, `--root` and `H:\my notes`.
  - c. Given `https://mcp.example.com/mcp?api_key=abc`, given the option `--token=abc`, and given `--header` with `Authorization: Bearer abc123` on the next line, then Save is refused with the way to write each, and what was typed stays.
  - d. Given a program that is not on this computer, then the server is saved and its row reads Not working with "There is no program files-mcp on this computer."
  - e. Given two servers and Remove pressed on the first, then the keyboard is on Cancel; Escape keeps both; Remove takes the first, its secrets are gone from the key store, and the second is as it was, a switch of it turned meanwhile included.
  - f. Given files renamed to Files, then its secret, its switches and the names of its tools in Trebell Native are the same.
- **Test hooks:** `settings.add`, `settings.form`, `settings.formSave`, `settings.formCancel`, `settings.fieldError`, `settings.remove` (SETTINGS-LIST-01); `data-tb="connection.putIn"` with `data-tb-kind="web|program|json|none"`; `data-tb="connection.field"` with `data-tb-field`, from M4 also `starts`; `data-tb="connection.variable"` with `data-tb-name` and `data-tb-state="value|computer|secret"`; `data-tb="dialog.removeServer"`.
- **Sources:** `src/mcp-registry.mjs:8-55`; `src/secret-redactor.mjs:4-19`; `ui/src/components/SettingsPage.jsx:723-757`, `:1316-1328`; HARNESS-ENV-01; SETTINGS-LIST-01; LEDGER-SET-7, LEDGER-SET-30.

### CONNECT-REACH-01 What a thread gets, and what it goes without

- **Milestone:** M3.
- **What the person sees:** every thread has the servers of the list that are on for its harness and project, whichever harness it is, a program or a web service alike. Where a thread has to go without one, its turn says so in one line, "Went without tracker: it needs you to sign in.", and goes on. The line comes once for a server and a reason, not with each message.

  | `why` | The line |
  |---|---|
  | `signed-out` | Went without {server}: it needs you to sign in. |
  | `not-set` | Went without {server}: {names} is not set. |
  | `asks-key` | Went without {server}: it wants a key. |
  | `failed` | Went without {server}: it did not start. (with what it said) |
  | `elsewhere` | Went without {server}: the OpenCode server at {address} runs on another computer. |
  | `not-taken` | Went without {server}: {harness} takes no servers from Trebell Code. |

- **States:** per server and thread: given / gone without, with why.
- **Data:** S3-41. As a session of a harness starts, and before each message when the set has changed since, the server works out which servers the thread gets and hands them over in the harness's own way:

  | Harness | A program | A web service | A change while its thread is open |
  |---|---|---|---|
  | Trebell Native | as today, through its own client (`src/native-mcp-broker.mjs:175-187`) | its own client calls the address, with the headers and the sign-in | the session starts again before the next turn, as today (`src/agent-relay.mjs:1562-1568`) |
  | Codex | `mcp_servers.<name>` with `command`, `args`, `env` and `cwd`, in the `config` of `thread/start`, `thread/resume` and `thread/fork` (as `src/harness-text-generation.mjs:93-103` sets that config) | the same with `url`, the local address | with the next message, as a changed profile (S3-24) |
  | Claude Code | `setMcpServers`, as today (`src/claude-agent-session.mjs:1220-1230`), with `type` `stdio` | the same with `type` `http`, the local address | `setMcpServers` again with the next message, whose turn says which did not start; nothing starts anew |
  | Cursor, Grok Build, Antigravity, a harness the person added | `mcpServers` of `session/new`, `session/load` and `session/resume`, as today (`src/acp-client.mjs:153-155`) | the same with `type` `http` where its `initialize` answer has `mcpCapabilities.http`, the local address; else the small program below | with the next message, as a changed profile (S3-24) |
  | OpenCode 1.x | `mcp.add` with `type` `local`, as Trebell Code's own tools (`src/opencode-agent-session.mjs:536-547`) | `mcp.add` with `type` `remote`, the local address | `mcp.add` before the next message, and `mcp.disconnect` for one that is gone |
  | OpenCode 2.x | the same, before every turn (`src/opencode2-agent-session.mjs:341-354`) | the same, with `oauth` `false` | `mcp.add` and `mcp.remove` |
  | Muse Code | `config.mcpServers`, each `optional`, as today (`src/muse-agent-session.mjs:171-181`) | the same with `transport` `streamableHttp`, the local address | with the next message, as a changed profile (S3-24) |

  S3-43, web services in every harness (`src/mcp-address.mjs`, `src/mcp-bridge.mjs`). For a harness of this computer other than Trebell Native the server gives a web service an address of Trebell Code's own, `http://127.0.0.1:<port>/mcp/<ticket>`: 32 random bytes for one server in one session, good until that session ends. What the harness sends there goes on to the service with its headers and its sign-in, both ways and message by message (the MCP SDK's own transports on both sides, its older form towards the service included), so the harness holds no secret and a sign-in that is renewed cuts nothing off. For a harness that takes no web addresses a small program of Trebell Code's own, started as its repository tools are (`repositoryMcpProcessConfig`, `src/repository-mcp-process.mjs:15-27`), stands between: it speaks the harness's side and calls that same address. It stands also before a program that has a secret or a variable of this computer, as a harness may write what it is handed into files of its own, and before one with a folder where the harness has no place for one: it gets the set-up from Trebell Code by its ticket and starts the program with it. A harness in a WSL system or on a linked computer reaches neither: it is handed the service's own address with its headers, and a program with its variables.

  What a thread goes without is kept with the thread (`goesWithout`, `src/connection-service.mjs`), so that the same server and reason are said once, also after a restart. The line in the turn is a `notice` item (WIRE-SHAPE-02) with the tone `warning` and `without`, `{"server":"tracker","id":"mcp-9c1e","why":"signed-out","facts":{}}`, from which a window writes its own words. A server that was started and failed is named this way in every harness from step 2 on (LEDGER-CONV-62); what comes here is the servers that are left out before anything starts.

  ```
  thread/start {"cwd":"H:/work/parser","config":{"mcp_servers.docs":{"url":"http://127.0.0.1:3210/mcp/9f2c…"},"mcp_servers.files":{"command":"npx","args":["-y","@example/files-mcp"],"env":{"FILES_TOKEN":"…"}}}}
  ```

- **Rules:**
  - A thread gets a server when its harness is not switched off for it and the nearest of these says on: the thread's own switch, its project's, its system's, the server's (CONNECT-SCOPE-01).
  - A server whose variable is not set, that wants a key, or that is signed out is left out and named. It is never started with an empty value. The message is never held up by it.
  - From M4 a program is not started with the session but by the first call of one of its tools (PERF-REST-01, S4-149). A session is handed the address or the small program of S3-43 in its place, which says what the server offers as it said it last, and passes the calls on. A program that is set to start with every thread, one Trebell Code has never asked, and web services go as before. One that cannot be started then has the line of `failed` in the turn of that call, and the call fails with what it said.
  - A harness gets a server's name as it is. Codex, which takes letters, digits, `_` and `-` alone (`src/harness-text-generation.mjs:96-97`), gets `_` in place of the rest, and a number after a name its own settings have already.
  - Nothing of a server is written into a harness's own files, and no secret, ticket or sign-in is in a log, the settings file or a thread's record. What a server prints has its own secrets covered (`redactSecretText`, `src/secret-redactor.mjs:584`).
  - Short texts, checks of a harness and the reading of its models start without servers, as today.
  - From M4 every thread of a harness that takes servers also gets Trebell Code's own, `trebell`, at an address of the same kind (AGENTS-TOOLS-01). A harness in a WSL system or on a linked computer gets it too, by the way back of AGENTS-TOOLS-01, though it is no server saved for that place. It is in no list of servers and has no switch here; `access.helpers` and `access.browser` say what is in it. No notice says that a harness went without it.
  - A thread that Trebell Code starts for an agent goes by its own project and harness.
  - A thread in a WSL system or on a linked computer gets the servers saved for that place alone, and a server of this computer is not named there as missing.
  - A request to the local address from another computer, with an `Origin`, or with a ticket that is not good any more, is refused with 403.
- **Checks:**
  - a. Given files (a program) and docs (a web service), then a scripted thread of each of the eight harnesses gets both in the way of the table, and an agent's call of a tool of docs reaches the service with its headers.
  - b. Given an ACP harness whose `initialize` does not name `mcpCapabilities.http`, then it gets the small program for docs, and a tool of docs answers through it.
  - c. Given files without its variable, when two messages are sent, then both turns run without it and the first alone has the line; given the variable set and the server then failing, the next turn says that.
  - d. Given a sign-in of docs that runs out while a Claude Code turn runs, when its agent calls docs again, then the call is answered, no process of Claude Code started anew, and nobody was asked.
  - e. Given docs switched off between two messages of a Codex thread, then the second turn goes without it in the same conversation, and the turn before it ended with it.
  - f. Given every file and log written in a and d, then none of Trebell Code's holds the secret of files, the sign-in of docs or a ticket, but for the secrets' own file; given a scripted harness that writes down the servers it was given, then its file has neither secret nor sign-in, and the ticket in it is refused once that session has ended.
  - g. Given a Trebell Native thread with the servers of a, then the tools and the texts its model gets equal those of today for the same servers.
  - h. (M4) Given files that starts with its first use and a Codex thread, then no program of files runs after the first message; once its agent calls a tool of it, one does, and the call is answered.
- **Test hooks:** `data-tb="turn.notice"` with `data-tb-kind="server"`, `data-tb-server` and `data-tb-why`; schema `noticeItem` with `without`.
- **Sources:** `src/session-servers.mjs`; `src/agent-relay.mjs:1562-1568`, `:1615-1646`, `:1786-1819`; `src/repository-mcp-process.mjs:15-34`; `src/native-mcp-broker.mjs:175-240`; `src/codex-stop-reason.mjs:38-44`; `src/gui-server.mjs:4178-4180`; CONV-NOTICE-01; WIRE-SHAPE-02; LEDGER-SET-5, LEDGER-SET-30, LEDGER-CONV-62.

### CONNECT-KEYS-01 A server's variables and secrets

- **Milestone:** M3.
- **What the person sees:** a server's Variables are a list like a profile's (HARNESS-ENV-01). Each has a name and a value, or "As on this computer", or "Secret" with a value that is hidden from then on. A secret is kept with Trebell Code's other keys and reaches the server when it starts. "As on this computer" names a variable in place of a value, and its line says whether it is there: "Set on this computer" or "Not set on this computer".

  A web service that wants a key says so when it is asked, and its row then has one field for it, "Key". Save tries the key with the service and keeps it when the service takes it (SETTINGS-KEY-01). The person needs to know nothing about how it is sent.
- **States:** a variable: a value / as on this computer, set or not set / a secret, saved or missing. The field Key: SETTINGS-KEY-01's.
- **Data:** S3-44. In `variables` each is `{"name","from"}` with `from` `value` (and its `value`), `computer` (and `set` in an answer) or `secret`. A secret's `value` goes one way, in `add` and `set`; an answer has `saved` in its place. The secrets of this chapter are in `connection-secrets.json` beside `provider-secrets.json`, kept as that one is (`src/provider-manager.mjs:181`, `:835-843`): a file only the person can read, and never written over while it cannot be read. The field Key is the secret `KEY` with the header `Authorization` `Bearer ${KEY}`; `POST /api/connections` with `"action":"key"` tries and saves it, or takes it away. To try it is to connect with it. A refusal has PROVIDER-KEY-01's form: `key-refused` for an answer of 401 or 403, `key-not-tested` for 429, 500 and above or no answer, with `status`, `reason` and `kept`.

  ```
  → POST /api/connections {"action":"key","id":"mcp-9c1e","value":"…"}
  ← {"server":{"id":"mcp-9c1e","state":"works","tools":7,"variables":[{"name":"KEY","from":"secret","saved":true}]}}
  ← 400 {"error":"tracker refused this key: invalid key","code":"key-refused","status":401,"reason":"invalid key","kept":false}
  → POST /api/connections {"action":"key","id":"mcp-9c1e","value":null}
  ```

  The classic UI's `bearerTokenEnv` (`src/mcp-registry.mjs:17`, `:34`) becomes that header with the variable it names, "As on this computer", and the classic UI reads it back as it was.
- **Rules:**
  - A variable is read as the server starts, from the variables Trebell Code itself was started with. One that is set later counts after Trebell Code restarts, and its line says so.
  - A server whose variable is not set or whose secret is missing is left out and named (CONNECT-REACH-01), never started without it.
  - A name here reaches this one server: not the harness that starts it, not its commands, not another server. It needs no place among a profile's variables, as it does today (`src/native-mcp-broker.mjs:181`). A model provider's key may be named here, which a profile refuses, because the person gives it to this server.
  - A name or a value with a secret in it is taken with Secret on alone. The classic UI drops it without a word (`src/mcp-registry.mjs:46-50`).
  - A key for a web service is tried before it is kept, and Test asks the service again with the saved one. A secret of a program is kept at once and the program started with it, and its state tells.
  - Before a key goes, the row says "Threads go without {server} until a key is saved again."
  - No answer of the server, no settings file, log, thread or harness's file holds a secret, and what a server prints shows with its own secrets covered.
- **Checks:**
  - a. Given files with `FILES_TOKEN` as a Secret, then the program it starts has it, and `GET /api/connections`, `GET /api/settings`, `ui-state.json` and the logs do not.
  - b. Given `DOCS_TOKEN` as on this computer and not set, then its line says so, the row reads Key missing and a thread goes without docs; given it set and Trebell Code started again, then the next message has docs with no press.
  - c. Given a web service that answers 401 and names no page to sign in, then its row reads "It wants a key. Until then threads go without it." with the field; a wrong key is refused with the service's words and not kept; a right one turns the row to Works.
  - d. Given the classic UI's "Remote docs" with `MCP_ACCESS_TOKEN`, then the server has that variable as on this computer, the settings hold its name and no token, and the classic UI's card still reads "bearer from MCP_ACCESS_TOKEN" (LEDGER-SET-30).
  - e. Given a `connection-secrets.json` that is not JSON, then every key's row names the file and what to do, nothing can be saved there, and the file stays as it is.
- **Test hooks:** `data-tb="connection.variable"` with `data-tb-name`, `data-tb-state="value|computer|secret"` and `data-tb-set="true|false"`; `settings.key` inside the server's entry.
- **Sources:** `src/mcp-registry.mjs:17-55`; `src/native-mcp-broker.mjs:175-187`; `src/provider-manager.mjs:822-843`, `:954-989`; `src/runtime-environment.mjs:149-162`; `src/secret-redactor.mjs:4-19`; HARNESS-ENV-01; SETTINGS-KEY-01; LEDGER-SET-30.

### CONNECT-SIGNIN-01 Signing in to a server, here and from the notice

- **Milestone:** M3.
- **What the person sees:** a thread that goes without a server because it needs a sign-in says so once, over the conversation: "docs needs you to sign in." with "Sign in", "Switch off" and "Settings" (LAYOUT-NOTICES-01). Sign in opens the service's page in the browser. Once it is through the notice goes, and the thread's next message has the server. "Switch off" takes the server from every agent, with Undo. The same Sign in stands in the server's row in Settings, where one that is signed in has "Sign out", and in the thread's own list in the right panel (CONNECT-SCOPE-01).

  While it waits the row reads "Finish signing in in your browser", with "Open the page again" and Cancel (SETTINGS-JOB-01). Where the page cannot come back to this computer, a field takes the address the browser ended on.

  Some services let in only an app they know. The row says so and opens "An app of your own": the address to give the service, with Copy, then App ID, App secret and "What it may do", empty as it comes, which leaves that to the service.

  | The server | Who signs in | Signing out |
  |---|---|---|
  | in the list | Trebell Code, once for every harness | Trebell Code ends it with the service, where that takes it, and forgets it |
  | Codex's own | Codex: `mcpServer/oauth/login` `{"name","threadId"}` answers `authorizationUrl`, and `mcpServer/oauthLogin/completed` ends it | `codex mcp logout <name>`, with the profile's folder |
  | Claude Code's own | Claude Code: the calls its SDK's session has for it, `mcpAuthenticate` and, for a pasted address, `mcpSubmitOAuthCallbackUrl`; in the thread's session, or without one in a session opened as its capabilities are read | `mcpClearAuth` |
  | OpenCode's own | OpenCode: 1.x `mcp.auth.authenticate`, which opens the page itself and waits, or for a pasted address `mcp.auth.start` and `mcp.auth.callback` with its code; 2.x `integration.oauth.connect` with the server's `integrationID` | `mcp.auth.remove`; `credential.remove` |
  | another harness's own | that harness, in its own program: "Sign in to it in Cursor, or bring it in." | the same |

  When it does not work the row says "Could not sign in to {server}." and why:

  | `code` | Words |
  |---|---|
  | `needs-app` | This service lets in only apps it knows. Make one on its site with the address below, and put its ID here. |
  | `app-refused` | The service does not know this app. |
  | `no-page` | This service names no page to sign in. It may want a key. (with the field Key) |
  | `not-finished` | It was not finished in {count} minutes. |
  | `port-taken` | Another program holds the address the page comes back to. Close it, then try again. |
  | `away` | The service could not be reached. |
  | `wrong-address` | This is not the address the sign-in waits for. (at the field, and the sign-in goes on waiting) |
  | `refused` | none of its own: the service's words stand alone |

- **States:** needs none / signed out / opening the page / waiting for the browser / signed in / failed / cancelled. The notice: none / shown / gone.
- **Data:** S3-45. `POST /api/connections` with `"action":"signIn"` or `"signOut"`, and `id` for a server of the list or `own` for a harness's; with `"job":true` a sign-in is a job of the kind `mcp.signIn`, its target `{"server":"mcp-77a1"}` or `{"harness","profile","server"}`.

  For a server of the list the MCP SDK's client does the steps (`@modelcontextprotocol/sdk/client/auth.js`: finding the service that signs in, registering, the page, the exchange, renewing), with a provider of Trebell Code's that keeps for each server the app it registered under the name Trebell Code, what the service gave and when that runs out, in `connection-secrets.json`. The page comes back to `http://127.0.0.1:47613/mcp/signed-in`, which listens only while a sign-in waits and takes one answer, with that sign-in's `state`. `app` in a server's set-up is `{"id","scopes"}`, its secret beside the server's others. `signIn` in the answer of `GET /api/connections` is `none`, `out` or `in`.

  The notice comes from what the thread goes without: `trebell/connection/changed` with `threadId` and `without`, each entry as in CONNECT-REACH-01, with `own` for a harness's own server and with `told`, false until another message has gone without it. A window that opens a thread gets the same list with the answer that opens it (WIRE-RESUME-01). For a harness's own server it is what the harness reports: Claude Code's `needs-auth` in the `mcp_servers` a turn begins with (`src/claude-agent-session.mjs:1493`), and Codex's `failureReason` `reauthenticationRequired` (`src/codex-stop-reason.mjs:42`) or `authStatus` `notLoggedIn`.

  ```
  → POST /api/connections {"action":"signIn","id":"mcp-77a1","job":true}
  ← 202 {"job":{"id":"job-101","kind":"mcp.signIn","target":{"server":"mcp-77a1"},"state":"needs-you","step":"Waiting for the browser","canCancel":true,"needs":{"open":"https://example.com/authorize?…","paste":true,"show":null}}}
  → POST /api/connections {"action":"signIn","own":{"harness":"codex","profile":"codex-default","name":"issues"},"job":true}
  ← {"method":"trebell/connection/changed","params":{"threadId":"th-41","without":[{"id":"mcp-77a1","server":"docs","why":"signed-out","facts":{},"own":null,"told":false}]}}
  → POST /api/connections {"action":"signOut","id":"mcp-77a1"}
  ```

- **Rules:**
  - The window that pressed opens the page, once (`openWebLink`, `ui/src/web-link.js:14-17`), and only an address with `http` or `https` is opened. OpenCode 1.x opens it itself and does not say which it is, so there the row has no "Open the page again". That address, a code and what the service gave are never shown, logged or kept anywhere but in the key store.
  - Of a pasted address the server takes the code and the `state` alone, and only when it begins with the address the page comes back to and the `state` is that sign-in's. Nothing is opened from it.
  - The page the browser ends on reads "You are signed in. You can close this page.", or that the sign-in did not go through, and holds nothing else.
  - A sign-in has 10 minutes. Several servers can be signed in at once.
  - A sign-in is renewed by itself: before a request when less than 5 minutes are left of it, and once more when the service refuses it all the same. Nobody is asked, and no turn is cut off (CONNECT-REACH-01). When it cannot be renewed the server reads Signed out, and the notice comes where a thread wants it.
  - Once signed in, the server is asked, and every thread that went without it gets it with its next message.
  - The notice stands over the shown thread that goes without the server, while `told` is false. It goes once the server is signed in or off, or with the next message sent without it, and does not come back in that thread until the server has worked there, which takes the entry away. For a harness's own server it names the harness: "Claude Code's server issues needs you to sign in."
  - "Switch off" in the notice turns the server's own switch, or for a harness's own server the one of CONNECT-OWN-01, and the toast offers Undo (SIDEBAR-UNDO-01).
  - An app's ID given by the person is used in place of registering, and its secret is kept as a key. Taking the app away signs the server out.
  - Where an SDK or a harness has no such call in the version here, the row says "Sign in to it in {harness}, or bring it in." No terminal is opened. Claude Code's three stand in the program of its SDK (`@anthropic-ai/claude-agent-sdk` 0.3.276) and not in its types, so the session is asked whether it has them before Sign in is offered.
- **Checks:**
  - a. Given docs signed out and a Claude Code thread, when a message is sent, then the turn runs, one line says it went without docs, and the notice shows; when the person signs in from it, then the notice goes and the next message's turn has docs, with no visit to Settings.
  - b. Given the same with a second message sent and no sign-in, then the notice goes and does not come back at the third.
  - c. Given one sign-in of docs, then threads of Trebell Native, Codex, Claude Code and Cursor all use it.
  - d. Given a sign-in with 4 minutes left, then the next request renews it first; given a renewal the service refuses, then the row reads Signed out and the turn that runs goes on without its answer cut.
  - e. Given a service that registers no app, then the row opens "An app of your own" with the address to give; with an ID and a secret the sign-in goes through, and no answer holds the secret.
  - f. Given Codex's own server issues, when the person presses Sign in, then the page of `authorizationUrl` opens, and `mcpServer/oauthLogin/completed` with `success` turns the row; with an error, the row says why (LEDGER-HARN-76).
  - g. Given "Switch off" pressed in the notice, then no harness gets docs with its next message, and Undo within 5 seconds gives it back.
  - h. Given a page that comes back with another `state`, then nothing is taken and the sign-in goes on waiting.
- **Test hooks:** `data-tb="notice"` with `data-tb-kind="mcp-sign-in"` and `data-tb-server`, its `data-tb="notice.signIn"`, `data-tb="notice.switchOff"` and `data-tb="notice.settings"`; `data-tb="connection.signIn"`, `data-tb="connection.signOut"`; `data-tb="connection.app"` with `data-tb-field="address|id|secret|scopes"`; `data-tb="job"` with `data-tb-job="mcp.signIn"`; schema `connectionChanged`.
- **Sources:** `ui/src/components/HarnessToolsPage.jsx:413-424`, `:761-770`; `ui/src/display-labels.js:39-40`; `src/codex-stop-reason.mjs:38-44`; `src/claude-agent-session.mjs:1485-1497`; LAYOUT-NOTICES-01; HARNESS-SIGNIN-01; SETTINGS-JOB-01; LEDGER-HARN-76.

### CONNECT-TOOLS-01 What a server offers

- **Milestone:** M3.
- **What the person sees:** "What it offers" in an opened server lists its tools, each with what it does and "Only reads" or "Can change things", and then its resources. A tool opens in place: a field for each thing it takes, and "Try it". What it answered stands under the button: its text, its pictures, or its JSON, with Copy. "Read" beside a resource shows its text or picture in the same way. This is for the person: nothing of it goes to an agent or into a thread.
- **States:** not asked yet / asking / read / offers nothing / could not be read, with why and Retry. A try: filling in / running, with Cancel / answered / failed / cut off, as too long.
- **Data:** S3-42, for a server of the list: `GET /api/connections/offers?id=` connects as Trebell Native's client does (`src/native-mcp-broker.mjs:212-240`) and answers `tools` (`name`, `title`, `description`, `reads`, `takes`, its input schema), `resources` (`uri`, `name`, `mime`), how many `prompts`, and `readAtMs`; `&refresh=1` asks again. `POST /api/connections/try` takes `id` with `tool` and `arguments`, or with `uri`, and answers `ok`, `parts`, and `cut` when more came than it gives. One that did not work has `ok` false, `said`, the server's words, and a `code`: `error` when the server said so, `timed-out`, `asked` when it wanted more while it ran, or a `why` of CONNECT-SERVERS-01. The connection stays for 2 minutes after its last use. Cancel ends the request, and the server with it the call.

  ```
  → GET /api/connections/offers?id=mcp-77a1
  ← {"tools":[{"name":"search","title":null,"description":"Search the documents","reads":true,"takes":{"type":"object","properties":{"query":{"type":"string"}},"required":["query"]}}],"resources":[{"uri":"docs://index","name":"Index","mime":"text/markdown"}],"prompts":0,"readAtMs":1766550000000}
  → POST /api/connections/try {"id":"mcp-77a1","tool":"search","arguments":{"query":"offsets"}}
  ← {"ok":true,"cut":false,"parts":[{"kind":"text","text":"3 pages found"}]}
  ← {"ok":false,"code":"error","said":"The index is being built.","cut":false,"parts":[]}
  ```

  For Codex's own servers the same is Codex's, through the route of S3-34 (HARNESS-CODEX-01), whose table gains:

  | The call and what it takes | What shows |
  |---|---|
  | `mcpServerStatus/list` `{"limit":100,"detail":"full","threadId"}` | `data[]`: `name`, `runtimeStatus` (`connected` reads Works, any other word as it is, in words), `authStatus`, `tools` by name with `description` and `inputSchema`, `resources[]` with `name` and `uri` |
  | `config/mcpServer/reload` | nothing; the list is read again after it |
  | `mcpServer/resource/read` `{"threadId","server","uri"}` | its answer, as a try |
  | `mcpServer/tool/call` `{"threadId","server","tool","arguments"}`, for the Codex thread behind Settings | the same |

  Claude Code's own servers give their tools with `mcpServerStatus()` (`name`, `description`, `annotations.readOnly`) and no way to try one. Another harness's own give nothing.

  | `authStatus` | Reads |
  |---|---|
  | `unsupported` | Needs no sign-in |
  | `notLoggedIn` | Signed out |
  | `loggedIn`, `oAuth` | Signed in |
  | `bearerToken` | Runs on a key |
  | none | Sign-in unknown |

- **Rules:**
  - Opening this part is the press that starts a program or asks a web service.
  - The fields of a tool are those of a form card (REQUEST-FORM-01) where its input is a flat object the card can show; any other input is one field that takes JSON, and what is no JSON stays in it with "This is not JSON.".
  - A tool that says it deletes or overwrites (`destructiveHint`) asks before it runs: "Try {tool}? It can delete or overwrite things."
  - A tool has 60 seconds. The first 128 KB of its text show, and 256 KB of a resource's (`src/native-mcp-broker.mjs:19`, `:22`), with "Only the first {size} show." when more came.
  - One that asks something back while it runs is told no, and the row says "It asked for more while it ran. Only a thread can answer that."
  - Trebell Native uses the first 100 tools of a server, and 200 of all its servers (`src/native-mcp-broker.mjs:17-18`): a server with more says so.
  - A tool of Codex's own servers is off without a Codex thread behind Settings, with "Open a Codex thread behind Settings first."
  - What was read stays while another read runs or fails (SETTINGS-ERROR-01), and what a try answered stays until the next one or until the row closes.
- **Checks:**
  - a. Given docs with a tool that only reads and one that does not say, then they read "Only reads" and "Can change things"; the first, tried with "offsets", shows its text, and no thread has a new item.
  - b. Given a tool whose input has a nested object, then one JSON field takes it; `{"a":` stays with "This is not JSON." and sends nothing.
  - c. Given a resource, when Read is pressed, then its text shows; given a picture, the picture.
  - d. Given a tool that never answers, then it ends after 60 seconds with the reason, and Cancel ends one before that.
  - e. Given Codex's own servers, one connected and signed in and one that needs a sign-in, then the first reads Works with its tools and resources counted, the second has Sign in; Refresh sends `config/mcpServer/reload` first and says when that failed, with the list kept (LEDGER-HARN-76).
  - f. Given a Codex thread behind Settings, then a tool of Codex's own server runs through `mcpServer/tool/call` with that thread and its answer shows; without one, "Try it" is off and says why (LEDGER-HARN-77).
- **Test hooks:** `data-tb="connection.offers"` with `data-tb-state="unread|asking|read|none|failed"`; `data-tb="connection.tool"` with `data-tb-tool` and `data-tb-reads="true|false"`; `data-tb="connection.resource"` with `data-tb-uri`; `data-tb="connection.try"` with `data-tb-state="idle|running|answered|failed"`; `data-tb="connection.answer"`; `data-tb="dialog.tryTool"`; `form.field` with `data-tb-field-id`; schemas `connectionOffers`, `connectionTry`.
- **Sources:** `ui/src/components/HarnessToolsPage.jsx:413-418`, `:597-609`, `:761-770`; `ui/src/display-labels.js:39-40`; `src/native-mcp-broker.mjs:17-22`, `:105-127`, `:212-240`; HARNESS-CODEX-01; REQUEST-FORM-01; LEDGER-HARN-72, LEDGER-HARN-76, LEDGER-HARN-77.

### CONNECT-BRING-01 Bringing in the servers your harnesses already use

- **Milestone:** M3.
- **What the person sees:** "Bring in servers your harnesses already use" stands under the list. A press asks each harness that is here for the servers in its own settings, and then shows them once each: the name, its program or address, which harnesses have it, and what will be asked for again ("2 secrets to type again"). Those that are not in the list are ticked. "Bring in 3" takes the ticked ones. They stand in the list then, on for every harness but the ones that have them already, and one that misses a secret reads Key missing. "In your list already" marks the others.

  One alone comes in with "Bring in" in its row under "Servers your harnesses bring along" (CONNECT-OWN-01). The harness's own settings are never changed.
- **States:** idle / asking, harness by harness / found / nothing found / a harness that could not be asked, with why / being brought in / brought in / refused, with why.
- **Data:** S3-46. The window asks each harness, and each profile with a settings folder of its own, as Ask now does (`GET /api/connections/own` with `refresh=1`, CONNECT-OWN-01). In the answers `asks` names what will be asked for again, `same` is one text for two servers with the same program and options, or the same address, less their secrets, and `inList` is the id of the one in the list that is the same. `POST /api/connections` with `"action":"bringIn"` takes some of them:

  ```
  → POST /api/connections {"action":"bringIn","from":[{"harness":"codex","profile":"codex-default","name":"browser"},{"harness":"cursor","profile":"cursor-default","name":"tracker"}]}
  ← {"added":[{"id":"mcp-a001","name":"browser","asks":[]},{"id":"mcp-a002","name":"tracker","asks":["TRACKER_TOKEN"]}],"already":[]}
  ← 400 {"error":"Codex has no server browser any more.","code":"gone","field":null,"facts":{"names":["browser"],"harness":"codex"}}
  ```

  A refusal is as CONNECT-SERVER-01's, with `too-many`, or `gone` for one its harness has no more.

- **Rules:**
  - What comes along: the name, with a number after it when it is taken; the program, options and folder, or the address; and the names of its variables and headers.
  - A value comes along only when neither its name nor its form is a secret's, and no header's does. The rest come in as Secrets without a value, and are asked for again. A reference to a variable of this computer (`${NAME}`, Codex's `bearer_token_env_var` and `env_vars`) comes in as "As on this computer". An option or an address with a secret in it (CONNECT-SERVER-01) comes in with a variable in the secret's place, `${TRACKER_KEY}`, named after the server and asked for again.
  - What is not brought along is in no answer, no log and no message, and is dropped as soon as it is read.
  - Two harnesses with the same program and options, or the same address, are one server here.
  - A sign-in is never brought along: a server that needs one reads Signed out until the person signs in here.
  - A server a plugin or an account brings to a harness is not offered: there is no set-up to take over.
  - All that were ticked come in, or none does. When they cannot (the list takes 100 at most, or a harness has one of them no more), the line under the button says "Could not add the servers." with the reason, and the ticks stay.
  - Trebell Code's own repository tools are never among them.
- **Checks:**
  - a. Given browser in Codex's settings and tracker, with a token, in Cursor's, when both are brought in, then browser is on for all but Codex and tracker for all but Cursor and reads Key missing; neither harness's file has changed, and the token is in no answer, setting or log; given a server that Cursor starts with `--header` and `Authorization: Bearer abc123`, then it comes in with a variable there, and `abc123` is in none of them either.
  - b. Given one server in both Codex's and Cursor's settings, then it shows once with both names, and comes in on for the other six.
  - c. Given a server that is in the list already, then it is not ticked and reads "In your list already".
  - d. Given Codex not ready and Cursor's file broken, then each says so in its line and the others can be brought in.
  - e. Given 99 servers in the list and two ticked, then nothing comes in, the line says that the list takes 100 servers at most, and both are still ticked.
- **Test hooks:** `data-tb="connection.bringIn"` with `data-tb-state="idle|asking|found|none"`; `data-tb="connection.found"` with `data-tb-name`, `data-tb-harness` and `aria-checked`; `data-tb="connection.asks"` with `data-tb-count`; `data-tb="connection.already"`.
- **Sources:** `src/mcp-registry.mjs:23-60`; `ui/src/components/HarnessToolsPage.jsx:761-770`; `src/runtime-environment.mjs:149-162`; CONNECT-OWN-01; LEDGER-HARN-76.

### CONNECT-OWN-01 Servers your harnesses bring along

- **Milestone:** M3.
- **What the person sees:** under "Servers your harnesses bring along" stand, harness by harness, the servers from their own settings: the name, where it is from ("Yours", "This project's", "From a plugin", "From your claude.ai account", "From your organisation"), the state, "Bring in", and a switch. Switched off, a server is not there for Trebell Code's threads; the harness itself keeps it, in the terminal too, and its settings are not touched. A harness with profiles that have settings folders of their own has a group for each, "Codex, Work".

  "Shown for" over the list names the project it is read for, the one behind Settings as it comes, and counts for Skills too. A harness that was not asked yet reads "Not asked yet" with "Ask now".

  | Harness | Its own servers come from | One is held off by |
  |---|---|---|
  | Codex | `config/read` `{"includeLayers":true,"cwd"}` (`config.mcp_servers`), which starts none of them; their state from `mcpServerStatus/list` | `mcp_servers.<name>.enabled` `false` in the `config` of CONNECT-REACH-01 (as `src/harness-text-generation.mjs:95-99`) |
  | Claude Code | `mcpServerStatus()` of a session, whose `config` has their set-up and `source` where they are from; the `mcp_servers` each turn begins with | `deniedMcpServers` `[{"serverName":"issues"}]` in the session's `settings` (`src/claude-agent-session.mjs:1113-1118`) |
  | OpenCode | its own server's `config.get` (`mcp`); 2.x `mcp.list` for their state | a rule for `<name>_*` that denies, last in the session's rules (`openCodeSessionRules`, `src/opencode-agent-session.mjs:594-610`), which takes the server's tools out of what the model sees; `<name>` as OpenCode writes it there, `_` for what is no letter, digit, `_` or `-` |
  | Cursor | the files `~/.cursor/mcp.json` and the project's `.cursor/mcp.json` | no way |
  | Grok Build | the tables `mcp_servers` of `config.toml` in its folder (`GROK_HOME`, else `~/.grok`) | no way |
  | Antigravity | the files `mcp_config.json` of HARNESS-ANTIGRAVITY-01 | no way |
  | Muse Code, a harness the person added | it does not tell | no way |

- **States:** per harness: not asked yet / asking / read / none / could not be asked, with why. Per server: on / off / no switch, with the reason; and the states of CONNECT-SERVERS-01 where the harness tells one.
- **Data:** S3-46. `GET /api/connections/own?path=` answers what is known without starting anything: what sessions reported and what was asked before. With `&harness=codex&profile=codex-default&refresh=1` that one is asked now, and the window asks each harness for itself. Claude Code is asked as its capabilities are (`readClaudeCodeCapabilities`, `src/claude-capabilities.mjs:132-150`), with its own servers let in, until none is `pending`, 30 seconds at most. When Codex says `mcpServer/startupStatus/updated` or `mcpServer/oauthLogin/completed` by itself, the server reads `mcpServerStatus/list` again, as the classic page does (`ui/src/components/HarnessToolsPage.jsx:309-310`), and sends the group anew as `own` (`trebell/connection/changed`).

  ```
  → GET /api/connections/own?path=H%3A%2Fwork%2Fparser&harness=claude&profile=claude-default&refresh=1
  ← {"harness":"claude","profile":"claude-default","readAtMs":1766550000000,"error":null,
     "servers":[{"key":"claude/server/issues","name":"issues","from":"project","kind":"web","runs":"issues.example.com","state":"signed-out","why":null,"on":true,"canSwitch":true,"noSwitch":null,"canBringIn":true,"asks":[],"same":"5b1e09","inList":null}],
     "skills":[{"key":"claude/skill/pdf","name":"pdf","about":"Reads and fills PDF files","from":"yours","on":true,"canSwitch":true}]}
  ```

- **Rules:**
  - Switches are kept as CONNECT-SCOPE-01 says, for all projects, a project or a thread, and count "From the next message". Nothing is written to a harness's file. A switch is for the harness: a server of the same name in two of its profiles is switched as one.
  - Where there is no way, the switch is off and says "{harness} gives no way to switch it off from here." The same holds for one server of Codex that came with a plugin, whose reason names the plugin's place, Codex's own features, and for one whose name Codex cannot take in a thread's config.
  - Of a file only the servers in it are kept, and of those no value of a variable or header and no secret in an option or an address. A file that can hold a sign-in is never read: Claude Code keeps its servers in such a one (`~/.claude.json`), so it is asked instead.
  - Refresh on a harness's group asks that harness alone. For Codex it has Codex read its settings again first (`config/mcpServer/reload`).
  - Each harness reads and fails for itself, and what it said before stays (SETTINGS-ERROR-01). None reads as having no servers before it was asked.
  - A server switched off here that is gone from the harness's settings leaves its switch behind without a word, and has it again when it comes back.
- **Checks:**
  - a. Given browser among Codex's own servers and its switch off, then the next Codex thread has no browser, `codex` in a terminal still has it, and `config.toml` is byte for byte as before.
  - b. Given issues off for the project parser alone, then a Claude Code thread of parser goes without its tools and one of another project has them.
  - c. Given an OpenCode server's switch off, then no tool of it is in what the model gets, at Full access too.
  - d. Given Cursor's own server, then its switch is off with the reason and "Bring in" works.
  - e. Given Connections opened with no harness asked before, then no harness starts, each group reads "Not asked yet", and Ask now asks one.
  - f. Given Claude Code's read failing and Codex's not, then Claude Code's group says why with Retry and Codex's lists its servers.
  - g. Given a Cursor file with a token under `env`, then no answer, log or file of Trebell Code's holds it.
- **Test hooks:** `data-tb="connection.own"` with `data-tb-harness`, `data-tb-profile` and `data-tb-state="unread|asking|read|none|failed"`; `settings.entry` with `data-tb-entry` (the key) and `data-tb-state`; `data-tb="connection.from"` with `data-tb-from="yours|project|plugin|account|organisation|harness"`; `data-tb="connection.ask"`, `data-tb="connection.shownFor"` with `data-tb-project`; schema `connectionOwn`.
- **Sources:** `src/harness-text-generation.mjs:88-103`; `src/claude-capabilities.mjs:54-150`; `src/claude-managed-mcp.mjs:1-34`; `src/opencode-agent-session.mjs:590-614`; `src/antigravity-auth.mjs:104-128`; `ui/src/components/HarnessToolsPage.jsx:413-418`, `:761-764`; SETTINGS-ERROR-01; LEDGER-HARN-45, LEDGER-HARN-76.

## Skills

### CONNECT-SKILLS-01 The skills each harness has

- **Milestone:** M3.
- **What the person sees:** "Skills" lists, harness by harness, the skills its agents can use, for the project of "Shown for" (CONNECT-OWN-01): each with its name, one line on what it does, where it is from ("Yours", "This project's", "From a plugin", "Comes with Codex", "From your organisation") and a switch. The ones that are off stay in the list. Opened, a skill shows its whole description, its folder with Open, and where it counts otherwise (CONNECT-SCOPE-01); from M4 also "Read it", which shows what it tells the agent, whole (COMPOSER-SKILL-01). "Find a skill" over the list narrows it by name and by what a skill does.

  | Harness | Its skills come from | Off for all projects | Off for a project or a thread |
  |---|---|---|---|
  | Codex | `skills/list` | Codex's own setting, `skills/config/write`: "This is Codex's own setting, so it counts in the terminal too." | `skills.config` in the thread's `config` (CONNECT-REACH-01): the person's own entries (`config/read`) and `{"path":"…","enabled":false}` for each one that is off, or `true` for one that is on here alone |
  | Claude Code | its session's list (`reloadSkills()`), read as its capabilities are | `skillOverrides` `{"pdf":"off"}` in the session's `settings` | the same |
  | OpenCode | `app.skills`; 2.x `skill.list` | a rule for `skill` with its name that denies, last in the session's rules | the same |
  | Cursor, Grok Build, Antigravity, Muse Code, a harness the person added | what the composer's / menu knows of its skills | no way | no way |

  "More skill folders", under More, takes folders with skills beside those a harness finds by itself: "Add a folder" opens the folder picker, or a path field in a browser tab, and Remove takes one away. It is for Codex, and its sentence says so.
- **States:** the list: that of CONNECT-OWN-01, read with it. A switch: on / off / saving / not saved / no switch, with the reason. A folder: used / not there any more.
- **Data:** S3-46 for the lists (`skills` in the answer of `GET /api/connections/own`) and S3-47 for the switches; S3-48 for Codex's and the folders. Codex's calls go through the route of S3-34, whose table gains:

  | The call and what it takes | What shows |
  |---|---|
  | `skills/list` `{"cwds":[the project],"forceReload"}`, true for Refresh | `data[].skills[]`: `interface.displayName` or `name`, `interface.shortDescription`, else `description`, `path`, `enabled`, and where it is from: `pluginId` From a plugin, else `scope`: `user` Yours, `repo` This project's, `system` Comes with Codex, `admin` From your organisation |
  | `skills/config/write` `{"path","name":null,"enabled"}` | `effectiveEnabled`, which is what the switch shows then |
  | `skills/extraRoots/set` `{"extraRoots"}` | nothing |

  `skills/changed`, which Codex says by itself, comes as `trebell/codex/said`, and the list is read again. The setting `skillFolders`, a list of up to 20 paths, `[]` as it comes: the server gives them to each of Codex's app-servers as it starts, before its first thread, and to those that run when the list changes. The classic UI sets them for the running one alone, until it ends (`applySkillRoots`, `ui/src/components/HarnessToolsPage.jsx:656-666`).

  ```
  → POST /api/codex/own {"profile":"codex-default","call":"skills/config/write","params":{"path":"~/.codex/skills/release-notes/SKILL.md","name":null,"enabled":false}}
  ← {"result":{"effectiveEnabled":false}}
  → POST /api/settings {"skillFolders":["H:/shared-skills"]}
  ```

- **Rules:**
  - A switch counts "From the next message", and a skill that is off is gone from the / menu of those threads too.
  - Codex's general switch is Codex's own, one for each settings folder: it is on in the terminal and here or in neither. When Codex answers that a skill stays as it was, the switch goes back and says "Codex keeps this one as it is." A save that failed puts the switch back with the reason (SETTINGS-SAVE-01).
  - For a project or a thread nothing of Codex's settings is written.
  - With no project picked the list holds the person's own skills alone. Another project's skills go as soon as the project changes, and the list never says that there are none before it was read (LEDGER-HARN-45).
  - Trebell Native has no skills, so it has no group here.
  - A folder is a path on this computer, which may start with `~`. One that is not there is refused with "There is no folder at this path.", and one that went away later says so and is left out until it is back.
- **Checks:**
  - a. Given Codex with alpha on and beta off, then both are listed; beta switched on sends one `skills/config/write` with its path, and after a reload both read on (LEDGER-HARN-44).
  - b. Given `skills/config/write` answering `effectiveEnabled` true for a skill switched off, then the switch is on again and the row says that Codex keeps it.
  - c. Given pdf switched off for Claude Code, then its next session has `skillOverrides` with pdf `off`, no file under `~/.claude` has changed, and `/pdf` is gone from the / menu of its threads.
  - d. Given alpha off for the project parser alone, then a Codex thread of parser starts without it, one of another project has it, and `config.toml` is as before.
  - e. Given `H:/shared-skills` added, then Codex lists its skills at once and still does after Trebell Code started again (LEDGER-HARN-44).
  - f. Given a Muse Code skill, then it is listed with its switch off and "Muse Code gives no way to switch it off from here."
  - g. Given a second read that fails, then the skills stay and the group says why.
- **Test hooks:** `settings.list` with `data-tb-setting="connections.skills"`; `settings.entry` with `data-tb-entry` (the key) and `data-tb-state="on|off|fixed"`; `data-tb="connection.findSkill"`; `data-tb="connection.from"`; `settings.list` with `data-tb-setting="connections.skillFolders"`, `data-tb="connection.addFolder"`.
- **Sources:** `ui/src/components/HarnessToolsPage.jsx:644-666`, `:772-780`; `ui/src/App.jsx:2747-2782`; `src/claude-agent-session.mjs:1113-1118`; `src/opencode-agent-session.mjs:335-362`, `:590-614`; `src/muse-model-catalog.mjs:143-170`; CONNECT-OWN-01; COMPOSER-SLASH-01; LEDGER-HARN-44, LEDGER-HARN-45.

## For one project or one thread

### CONNECT-SCOPE-01 What one project or one thread carries

- **Milestone:** M3.
- **What the person sees:** an agent can carry only the tools its work needs.

  **One project.** In Projects (SETTINGS-PROJECTS-01) the MCP servers, the harnesses' own servers and the skills stand with the switches that count for that project. One that is turned there is the project's own, and "As for all projects" takes that away. "Add a server" there begins with "Counts in" on that project. In Connections an opened server or skill says where it counts otherwise: "2 projects have their own" (SETTINGS-SOURCE-01), and in a server's row "Only in parser" when one project alone has it.

  **One thread.** The Overview of the right panel has the part "Servers and skills". Its line says what this thread's agent gets, "6 of 8 servers, 14 skills". Opened, it lists them, first those the thread goes without, with why and what helps (Sign in, Add a key), then each with its state and its switch. One that is turned there is this thread's own, and "As for the project" takes that away. A draft shows the same part for the project and the harness picked, before its first message.
- **States:** a switch: as it came / switched for all / the project's own / the thread's own / no switch, with the reason. The part in Overview: reading / read / nothing to show / could not be read.
- **Data:** S3-47. The setting `connectionSwitches`, `{}` as it comes, holds by a key what is switched otherwise than it came, each `true` or `false`: a server of the list by its id, a harness's own server as `codex/server/browser`, a skill as `claude/skill/pdf` (Codex's by its path). It joins `PROJECT_SCOPED_SETTING_KEYS` (`src/trebell-state.mjs:138-150`). The map of a project, a system or a thread holds only what differs there, and a patch is merged into it one key deep, `null` taking a key away. Where the nearest place's value counts whole for every other setting (`projectSettings`, `src/trebell-state.mjs:302-312`), these maps are laid over each other key by key. For one key the thread's own counts, else the project's, else its system's, else the general one: for a server of the list its own switch `on`, for a skill of Codex Codex's setting, for the rest `connectionSwitches` itself.

  A thread's map is kept in its record. `GET /api/connections/thread` answers what a thread's agent gets, `POST` changes the thread's own, and a submit for a new thread carries the draft's as `connections` (WIRE-SUBMIT-01).

  ```
  → POST /api/scoped-settings {"projectId":"p-7","patch":{"connectionSwitches":{"mcp-77a1":false}}}
  → GET /api/connections/thread?threadId=th-41
  ← {"threadId":"th-41","harness":"claude","profile":"claude-default","items":[
      {"key":"mcp-3f0c","kind":"server","name":"files","on":true,"from":"computer","state":"no-key","why":"not-set","facts":{"names":["FILES_TOKEN"]},"without":true},
      {"key":"mcp-77a1","kind":"server","name":"docs","on":false,"from":"project","state":"off","without":false},
      {"key":"claude/skill/pdf","kind":"skill","name":"pdf","on":true,"from":"came","canSwitch":true}]}
  → GET /api/connections/thread?harness=codex&profile=codex-default&path=H%3A%2Fwork%2Fparser
  → POST /api/connections/thread {"threadId":"th-41","switches":{"claude/skill/pdf":false,"mcp-77a1":null}}
  ```

- **Rules:**
  - The three settings `connections.servers`, `connections.harnessServers` and `connections.skills` share the map. "As for all projects" over one of them, or beside one entry, sends `null` for its own keys, never `resetKeys` for the map.
  - The part's line counts the servers the agent gets out of all the part lists, switched off ones too, and the skills it gets.
  - A server for one project alone is one whose own switch is off and that project's on. There is no other kind: switched on in Connections, it counts everywhere.
  - A project's value never gives a server to a harness it is switched off for. In a thread the person's own switch counts over that too.
  - Every switch here counts "From the next message", also while a turn runs, and for a draft from its first one.
  - What is switched for a thread changes nothing in its project or in Settings. A fork begins with its thread's own switches.
  - A thread in a worktree goes by the project the worktree was made from, also for what is changed there later (CONNECT-WORKTREE-01).
  - A General chat has no project: the general values count.
  - An entry whose server or project is gone goes with it.
  - The part in Overview reads when it is opened, when a turn of the thread ends, and when `trebell/connection/changed` names the thread. It starts no server.
- **Checks:**
  - a. Given docs off for the project parser, then a new thread of parser goes without it, one of another project has it, and Connections says "1 project has its own" on docs.
  - b. Given "Add a server" in Projects on parser, then the server is saved with its own switch off and parser's on, its row in Connections reads "Only in parser", and no other project's thread has it.
  - c. Given an open Codex thread with three servers, when one is switched off in Overview, then the next message's turn goes without it, the thread keeps its conversation, and the project's other threads still have it.
  - d. Given a draft on Claude Code with pdf switched off, when it is sent, then its submit has `connections` `{"claude/skill/pdf":false}`, and the thread keeps it after a reload.
  - e. Given docs switched off for Cursor and on for parser, then a Cursor thread of parser goes without it; switched on in that thread itself, it has it.
  - f. Given a thread that goes without files for want of a key, then files stands first in the part with "Add a key", which opens files in Settings.
  - g. Given "As for the project" on the thread's one switch, then its map is empty and the project's value counts.
- **Test hooks:** `data-tb="panel.connections"` with `data-tb-state="closed|reading|read|none|failed"` and `data-tb-count`; `data-tb="panel.connection"` with `data-tb-entry` (the key), `data-tb-kind="server|skill"`, `data-tb-from="came|computer|system|project|thread"` and `data-tb-state`; `data-tb="panel.connectionUseProject"`; `settings.source`, `settings.differ` (SETTINGS-SOURCE-01); schema `connectionThread`.
- **Sources:** `src/mcp-registry.mjs:57-81`; `src/trebell-state.mjs:138-169`, `:285-338`; `src/gui-server.mjs:3019-3046`, `:3117-3131`; LAYOUT-PANEL-01; SETTINGS-PROJECTS-01; WIRE-SUBMIT-01; LEDGER-SET-50.

## Git and code hosts

```
Git                                                  Read at 14:05    Refresh
Code hosts, commit texts, pull requests and worktrees

Code hosts                                                       Git 2.53.0
  v  GitHub             Signed in       ada, ada-acme
  !  GitLab             Signed out                                 Sign in
  o  Forgejo or Gitea   Not installed                         How to set up
  !  Bitbucket          Token missing                           Add a token
  v  Azure DevOps       Signed in       Address covered    Show

Commit and pull request texts     [ Like the repository | Conventional Commits | Your own words ]
Follow pull request templates                                          ( on )
Merge pull requests by            [ Squash | Merge commit | Rebase ]
Settle a thread when its pull requests are done                        ( off)
Pull projects by themselves                                            ( off)

More
```

### CONNECT-HOSTS-01 Code hosts and their accounts

- **Milestone:** M3.
- **What the person sees:** one row for each code host Trebell Code works with, always in this order: GitHub, GitLab, Forgejo or Gitea, Bitbucket, Azure DevOps. A row says the state in a word, the accounts that are signed in, and one main action. Opened, it says what is missing and exactly what to do: what to install, with the command for this computer and Copy, or how to sign in. At the list's head stands the version of Git, or that it is missing, since everything here needs it.

  | Host | Its program | To install it | The sign-in in a terminal |
  |---|---|---|---|
  | GitHub | GitHub CLI, `gh` | `winget install --id GitHub.cli`, `brew install gh`, else its page | `gh auth login` |
  | GitLab | GitLab CLI, `glab` | `winget install --id GLab.GLab`, `brew install glab`, else its page | `glab auth login` |
  | Forgejo or Gitea | `tea`; from M4 for a Gitea server Gitea's own program where it is installed (GIT-HOST-01) | `brew install tea`, else its page | `tea login add` |
  | Bitbucket | none: a token | | CONNECT-BITBUCKET-01 |
  | Azure DevOps | Azure CLI, `az`, with its part `azure-devops` | `winget install --id Microsoft.AzureCLI`, `brew install azure-cli`, else its page; then `az extension add --name azure-devops` | `az login` |

  | `state` | Word | The sentence | Main action |
  |---|---|---|---|
  | `works` | Signed in | none | none |
  | `signed-out` | Signed out | {program} is here, and no account is signed in. | Sign in |
  | `not-installed` | Not installed | Trebell Code works with {host} through {program}. | How to set up, which opens the row |
  | `needs-part` | Not ready | {program} is here without its part for Azure DevOps. | the same |
  | `no-token` | Token missing | Bitbucket has no program of its own, so it takes a token. | Add a token |
  | `token-refused` | Token refused | Bitbucket refused the saved token. | Replace the token |
  | `failed` | Not working | {program} ended with an error. (with its words) | Refresh |
  | `away` | Not reached | {host} could not be reached, so the sign-in could not be checked. | Refresh |

  Sign in works inside the app for GitHub, GitLab and Azure DevOps, as a harness's sign-in does (HARNESS-SIGNIN-01): the host's page opens in the browser, and the row shows the code to type there, with Copy, where the host asks for one. For Forgejo and Gitea, whose sign-in asks for the server first, the row shows the command. "In a terminal instead" shows it for the others.
- **States:** those of the second table; asking; signing in.
- **Data:** S3-50. `GET /api/source-control/hosts` answers at once with what is known and asks each host that has not been asked for a minute; `&refresh=1` asks all of them and reads PATH again (`src/path-refresh.mjs:60-73`). Each answer comes as `trebell/connection/changed` with a `host`. What it asks is what the classic's one read asks (`sourceControlDiagnostics`, `src/source-control-service.mjs:946-971`; `cliProbe`, `:938-945`): the program's version and its sign-in, 20 seconds each; then who is signed in: `gh api user --jq .login`, `glab api user`, the logins of `tea login list`, `az account show`. The Azure part is told from what `az --version` lists. When a program says that nobody is signed in, the server asks the host's own address once (for Forgejo and Gitea that of the login), without a sign-in and for 10 seconds; with no answer at all the state is `away`. `git.problem` is null, `missing` or `failed`. An account's `from` is `program`, `trebell` for one added here, `saved` for a token, or `variable`, with the variable's `name` in place of a `login`. That route stays as it is for the classic UI. From M4 `POST` on this one takes two actions more, `name`, what a server is that Trebell Code does not know, and `project`, whose pull requests a project shows and through which remote (GIT-HOST-01, S4-35).

  `POST` with `"action":"signIn"` and `"job":true` starts a job of the kind `host.signIn`, its target `{"host":"github"}` and for an added account its `account` too, which runs, in a terminal of the server's own that no window lists, `gh auth login --hostname github.com --git-protocol https --web`, `glab auth login --hostname gitlab.com --web` or `az login --use-device-code` (with `AZURE_CORE_LOGIN_EXPERIENCE_V2` `off`, so that it asks nothing afterwards), and takes the page and the code from what it prints (S3-26). It answers what a program asks on the way: to go on, and yes to `gh` when it asks whether git should use the sign-in too. When it does not work the row says "Could not sign in to {host}." and why, by the codes `not-finished`, `no-page` and `refused` of HARNESS-SIGNIN-01, which also says what of the program's words is left out.

  ```
  → GET /api/source-control/hosts
  ← {"readAtMs":1766550000000,"git":{"version":"2.53.0","problem":null},"hosts":[
      {"id":"github","state":"works","program":{"name":"gh","title":"GitHub CLI","version":"2.71.0"},"accounts":[{"id":"own","login":"ada","host":"github.com","from":"program"},{"id":"gh-2f1c","login":"ada-acme","host":"github.com","from":"trebell"}]},
      {"id":"gitlab","state":"signed-out","program":{"name":"glab","title":"GitLab CLI","version":"1.58.0"},"accounts":[],"canSignIn":true},
      {"id":"forgejo","state":"not-installed","program":{"name":"tea","title":"tea","version":null},"accounts":[],"install":{"command":"brew install tea","page":"https://gitea.com/gitea/tea"}},
      {"id":"bitbucket","state":"no-token"}]}
  → POST /api/source-control/hosts {"action":"signIn","host":"github","job":true}
  ← 202 {"job":{"id":"job-110","kind":"host.signIn","target":{"host":"github"},"state":"needs-you","step":"Waiting for the browser","canCancel":true,"needs":{"open":"https://github.com/login/device","paste":false,"show":"WDJB-MJHT"}}}
  ```

- **Rules:**
  - Each host's own program does the work and holds the sign-in, which counts in the terminal too, and the row says so before Sign in. Trebell Code never reads or keeps it (LEDGER-PANEL-35). What a program prints about its sign-in is not shown whole, as it can hold part of a token.
  - A sign-in that could not be checked for want of a connection reads Not reached, never Signed out.
  - A sign-in from a variable of this computer (`GH_TOKEN`, `GITLAB_TOKEN`, `AZURE_DEVOPS_EXT_PAT`) reads "From the variable GH_TOKEN" in place of an account.
  - Forgejo is reached through `tea` alone, and Gitea through `tea` or, from M4, through its own new program for each server that one is signed in to (GIT-HOST-01). One that is signed in with `fj`, their other program, reads Signed out with "Trebell Code does not use the sign-in of fj. Add this server with tea." and the command under it (`src/source-control-service.mjs:602`).
  - An account shows by its user name. One that is a mail address, as Azure's is, stays covered (SETTINGS-ADDRESS-01).
  - A server of the person's own is signed in to with the same program: "For a server of your own, name it: gh auth login --hostname {server}".
  - There is no Sign out here, since other programs on this computer use the same sign-in: the host's own program does it. An account added in CONNECT-GITHUB-01 and a saved token are Trebell Code's to take away.
  - Refresh finds a program that was installed since Trebell Code started. Each host answers and fails for itself, and none reads as missing before it was asked.
  - Whether a program has the way in that the job uses is read once for each version from its own help; one without it shows the command alone.
  - From M4 `GET /api/source-control/hosts?environmentId=` answers for a WSL system or a linked computer, by the programs there (S4-102). A sign-in there runs the host's own program in a terminal of that place, which the person sees (`run` `hostSignIn`, TERMINAL-DRAWER-01), since its page opens on this computer and its code is typed there; `signIn` as a job is for this computer alone (PROJECT-ENV-01).
- **Checks:**
  - a. Given `gh` signed in as ada, `glab` signed out, no `tea` and no `az`, then the rows read Signed in with "ada", Signed out with Sign in, and Not installed twice, each with the command for this system.
  - b. Given GitLab signed in from the row, then the page opens once, the row waits, and it reads Signed in with the account with no press of Refresh.
  - c. Given `gh auth status` that ends for want of a connection, then the row reads Not reached and offers no sign-in.
  - d. Given `tea` installed while Settings is open, when Refresh is pressed, then its row finds it.
  - e. Given `fj` signed in and `tea` not, then Forgejo's row names what to do with `tea`.
  - f. Given a `gh` that prints a token in what it says, then no text on the page and no log holds any of it.
  - g. Given no Git, then the head says that Git is missing, with how to get it, and the rows stay.
  - h. Given "Connect" pressed in the Git tab for GitLab (M4), then Settings shows GitLab's row, opened.
- **Test hooks:** `settings.list` with `data-tb-setting="git.hosts"`; `data-tb="host.row"` with `data-tb-host="github|gitlab|forgejo|bitbucket|azure-devops"` and `data-tb-state` (the states above, `asking` and `signing-in`); `data-tb="host.git"` with `data-tb-state="works|missing|failed"`; `data-tb="host.setUp"`, `data-tb="host.signIn"`, `data-tb="host.command"`, `data-tb="host.page"`; `data-tb="host.account"` with `data-tb-id`; `data-tb="job"` with `data-tb-job="host.signIn"`; schema `hostsResult`.
- **Sources:** `src/source-control-service.mjs:11-21`, `:593-660`, `:799-840`, `:925-971`; `src/gui-server.mjs:3246-3253`; `src/native-source-control.mjs:11-48`; `ui/src/components/SourceControlPanel.jsx:529`; HARNESS-SIGNIN-01; LEDGER-PANEL-35, LEDGER-PANEL-54.

### CONNECT-BITBUCKET-01 A token for Bitbucket

- **Milestone:** M3.
- **What the person sees:** Bitbucket's row, opened, holds "Make a token", which opens the page at Atlassian where one is made, with the rights Trebell Code needs already ticked; under it stand those rights in words, "It needs these rights: read your account, read and change repositories and pull requests." Then two fields: "Atlassian mail address" and "Bitbucket token", which hides what is typed (SETTINGS-KEY-01). Save asks Bitbucket whose token it is and keeps it when Bitbucket takes it: the row then reads Signed in with the account's name. A token of one repository, project or workspace needs no address, and the first field says so.
- **States:** none / typed / testing / saved / from variables of this computer / refused / the key file cannot be read.
- **Data:** S3-51. `POST /api/source-control/hosts` with `"host":"bitbucket"` and `"action":"key"` takes `address` and `value`, asks Bitbucket for the account (`user`, `src/source-control-service.mjs:485`, `:789-800`) and keeps both in `connection-secrets.json` (S3-44); `value` null takes them away. A refusal has PROVIDER-KEY-01's form, `key-refused` or `key-not-tested`. `bitbucketVariables` (`:775-781`) and the source control scope of `ScopedSecretBroker` (`src/secret-broker.mjs:19-32`) take the saved token first and the three variables after it. `tokenPage` in the row's answer is the address of "Make a token": Atlassian's page for API tokens, which takes the app and the rights in its address. The rights, in Atlassian's names: `read:user:bitbucket`, `read:workspace:bitbucket`, `read:repository:bitbucket`, `write:repository:bitbucket`, `admin:repository:bitbucket`, `read:pullrequest:bitbucket`, `write:pullrequest:bitbucket`. Both are tried on the real page when this is built; a page that no longer takes them opens plain, and the rights in words under the button are what the person ticks.
- **Rules:**
  - With an address the token goes as Atlassian asks for an API token, without one as an access token (`:782-787`).
  - An answer of 401 refuses the token. An access token of a repository, a project or a workspace has no account to name, so without an address 403 and 404 keep it too, and the row reads Signed in without a name. With no answer, 429 or 500 and above it was not tested, and is not kept (SETTINGS-KEY-01).
  - A token from the variables reads "From the variable TREBELL_BITBUCKET_ACCESS_TOKEN" and has no Remove; one that is saved here takes its place. It does so for the projects of this computer: one in a WSL system or on a linked computer goes on with the variables set there (`src/secret-broker.mjs:26-31`).
  - The token is for pull requests and for publishing a project. Git itself goes on pushing and pulling with its own sign-in, and the row says so.
  - Before it is removed: "Trebell Code cannot read or open pull requests on Bitbucket until a token is saved again."
  - The address is covered once it is saved (SETTINGS-ADDRESS-01), and the token is in no answer, log or settings file.
- **Checks:**
  - a. Given no token, when one that works is saved with its address, then the row reads Signed in with the account's name, and the pull requests of a Bitbucket project are listed without Trebell Code starting again.
  - b. Given a token Bitbucket refuses, then the row says so in its words, the token stays in the field, and the one saved before goes on working.
  - c. Given an access token and no address, whose account Bitbucket does not give (403), then it is kept and the row reads Signed in.
  - d. Given the three variables set and nothing saved, then the row names them; given a token saved then, it is the one that is used, and after Remove the variables are used again.
- **Test hooks:** `data-tb="host.row"` with `data-tb-host="bitbucket"`; `settings.key` with `data-tb-setting="git.bitbucket"`; `data-tb="host.tokenPage"`, `data-tb="host.tokenAddress"`.
- **Sources:** `src/source-control-service.mjs:767-800`, `:964`; `src/secret-broker.mjs:1-33`; `src/native-source-control.mjs:109-112`; SETTINGS-KEY-01.

### CONNECT-GITHUB-01 A GitHub account for work, and one for yourself

- **Milestone:** M3.
- **What the person sees:** in GitHub's row, "GitHub accounts": first the one GitHub's own program has active, "ada, for everything else", then the ones the person added. "Add an account" signs another one in, in the browser, and the first one stays as it is. An added account says what it counts for: "Owners", the names of users and organisations as they stand in a repository's address, as chips with a field to add one, none as it comes, and "Projects", the ones that were set to it.

  In Projects a project has "GitHub account", with the accounts and "By its owner", as it comes, which names the one that gives ("ada-acme, for acme"). It is off for a project whose address is not GitHub's, "This project is not on GitHub.", and while there is one account, "Add a second account in Git first."

  Where an account counts, it counts for everything: Trebell Code reads and opens pull requests, pushes and pulls as it, and an agent's `git` and `gh` in the threads of that project do too.
- **States:** one account, the program's own / several / adding / signing in / an account that is signed out / GitHub's program is too old for a second one.
- **Data:** S3-52. The setting `githubAccounts` is `[{"id","login","host","owners"}]`, written by the server alone; a project's own is `githubAccount` among its `settingsOverrides`, the `id` of one, or `"own"` for the program's. Each added account has a folder of its own under Trebell Code's home, `github-accounts/<id>`, which GitHub's program keeps its files in (`GH_CONFIG_DIR`), as added Codex and Claude Code profiles have theirs. `POST /api/source-control/hosts` with `"host":"github"`: `signIn` with `"account":"new"` or an `id` (the job of CONNECT-HOSTS-01 in that folder, with a git config file of its own, `GIT_CONFIG_GLOBAL`, so that the person's is not touched), `set` with `owners`, and `remove`.

  Which account counts for a repository: the project's own, else the one whose `owners` name the first part of its GitHub address (`repositoryFromRemote`, `src/source-control-service.mjs:439-447`), whatever the capitals, else the program's own. For the program's own nothing is changed. For another one, every command of Trebell Code that goes to GitHub for that project (`gh`, and `git` as it fetches, pulls, pushes or clones; `sourceControlEnvironment`, `src/native-source-control.mjs:43-48`) and every harness session of its threads, with the commands its agents run, gets, on top of its environment:

  ```
  GH_CONFIG_DIR=H:\trebell\github-accounts\gh-2f1c
  GIT_CONFIG_COUNT=4
  GIT_CONFIG_KEY_0=credential.https://github.com.helper    GIT_CONFIG_VALUE_0=
  GIT_CONFIG_KEY_1=credential.https://github.com.helper    GIT_CONFIG_VALUE_1=!'C:/Program Files/GitHub CLI/gh.exe' auth git-credential
  GIT_CONFIG_KEY_2=url.https://github.com/.insteadOf       GIT_CONFIG_VALUE_2=git@github.com:
  GIT_CONFIG_KEY_3=url.https://github.com/.insteadOf       GIT_CONFIG_VALUE_3=ssh://git@github.com/
  ```

  and not `GH_TOKEN` or `GITHUB_TOKEN`. The helper asks GitHub's program for the account's sign-in at each push, and the last two make an address that would go by an SSH key go by the account instead. Entries the person has there already stay, with these after them. Commands of Trebell Code that only read the folder do not get them, as its fast reading of a repository stops where `GIT_CONFIG_COUNT` is set (`src/git-service.mjs:283-289`).

  Each harness but Codex has a process for each session, which gets them as its environment. Codex's app-server serves the threads of several projects, so there they go into the `config` of the thread (CONNECT-REACH-01), one entry for each as `shell_environment_policy.set.GH_CONFIG_DIR`, with `GH_TOKEN` and `GITHUB_TOKEN` set empty, which GitHub's program takes as not set.

  ```
  → POST /api/source-control/hosts {"action":"signIn","host":"github","account":"new","job":true}
  → POST /api/source-control/hosts {"action":"set","host":"github","account":"gh-2f1c","fields":{"owners":["acme","acme-labs"]}}
  → POST /api/scoped-settings {"projectId":"p-7","patch":{"githubAccount":"gh-2f1c"}}
  → GET /api/source-control/hosts?projectId=p-7
  ← {"readAtMs":1766550000000,"git":{"version":"2.53.0","problem":null},"hosts":["…"],"counts":{"owner":"acme","account":"gh-2f1c","by":"owner"}}
  → POST /api/source-control/hosts {"action":"remove","host":"github","account":"gh-2f1c"}
  ```

  With a `projectId` the answer has `counts`: the owner in the project's address, the account that counts and `by` `owner`, `project` or `none`, or null for a project that is not on GitHub.

- **Rules:**
  - Trebell Code never reads what is in the folder, and never switches the account that GitHub's own program has active.
  - GitHub's program keeps the sign-ins of two folders apart from 2.65 on; before that a second account takes the first one's place. The version is confirmed in the program's release notes when this is built. With an older one "Add an account" is off and says "This needs GitHub CLI 2.65 or newer.", the program's name and the version being data.
  - After the sign-in the server asks for the account's name in the new folder and in the person's own. The same account twice is not added, "ada is here already.", and only its new folder is deleted: GitHub's program keeps one sign-in for each account name, so signing out there would sign the first one out too.
  - An owner belongs to one account: named under another, it goes there, and the row says from where.
  - A change counts from the next request of Trebell Code's and, in a thread, "From the next message" (S3-24). A turn that runs ends with the account it began with.
  - The name and mail address in a commit stay those of git's own settings, and the row says so.
  - An account that is signed out says so in its line with Sign in. Its projects do not fall back to another account: what goes to GitHub there fails with "ada-acme is signed out."
  - An OpenCode at a server of the person's own, and a thread in a WSL system or on a linked computer, keep the account that is signed in there, and the project's row says so when one is in use.
  - Remove asks "Remove ada-acme?" and says "It is signed out here, and its projects go by the other account again.", with the keyboard on Cancel. It signs the account out in its folder with GitHub's own program (`gh auth logout`) and then deletes the folder. When the person's own folder has that account too (`gh auth status` there names it), only the folder goes. When GitHub's program cannot sign it out, nothing goes, and the row says "Could not remove ada-acme." with its words.
- **Checks:**
  - a. Given ada in GitHub's program, when ada-acme is added with the owner acme, then a pull request of `acme/widget` is opened by ada-acme and one of `ada/notes` by ada, and `gh auth status` in a terminal still names ada.
  - b. Given a Codex and a Claude Code thread in a project of acme with the address `git@github.com:acme/widget.git`, when an agent runs `git push` from PowerShell, cmd or bash, then it goes over HTTPS as ada-acme, and the person's git config is byte for byte as before.
  - c. Given the project notes set to ada-acme in Projects, then it counts there whatever the owner, and "By its owner" gives it back to ada.
  - d. Given `GITHUB_TOKEN` in this computer's variables, then a process for acme does not have it.
  - e. Given ada-acme signed out, then opening a pull request of acme fails with that reason and nothing is sent as ada.
  - f. Given `gh` 2.60, then "Add an account" is off with the reason, and ada's sign-in is untouched.
  - g. Given ada-acme removed, then its folder is gone and acme goes by ada; given ada signed in a second time through "Add an account", then it is not added, and `gh` in a terminal is still signed in as ada.
- **Test hooks:** `settings.list` with `data-tb-setting="git.accounts"`; `data-tb="host.account"` with `data-tb-id` and `data-tb-state="works|signed-out|signing-in"`; `data-tb="host.owner"` with `data-tb-owner`; `data-tb="host.addAccount"`; `data-tb="dialog.removeAccount"`; `settings.row` with `data-tb-setting="git.accounts"` in Projects.
- **Sources:** `src/source-control-service.mjs:416-447`, `:477-482`, `:876-883`, `:951`; `src/native-source-control.mjs:11-61`; `src/git-service.mjs:283-289`; `src/agent-runtime-manager.mjs:772-797`; HARNESS-PROFILE-01; SETTINGS-PROJECTS-01.

### CONNECT-GIT-01 Commit and pull request texts, merging, pulling

- **Milestone:** M3; the Git tab that uses them comes with M4.
- **What the person sees:** four settings, each for all projects or for one.

  | Setting | Name | Its sentence | Values |
  |---|---|---|---|
  | `git.style` | Commit and pull request texts | How the texts Trebell Code writes for you should read. | Like the repository, Conventional Commits, Your own words |
  | `git.templates` | Follow pull request templates | A description fills in the repository's own template, where it has one on GitHub. (From M4 without "on GitHub", as every host's templates are read then, GIT-TEXT-01.) | on, off |
  | `git.merge` | Merge pull requests by | What Merge does unless you pick another way there. | Squash, Merge commit, Rebase |
  | `git.pull` | Pull projects by themselves | Brings a project up to date while it is on its main branch and has nothing of yours in it. | on, off |

  Under the picked style stands what it does: "Follows the last commits and the guidance files of the project." for the first, "Commits read like “feat: add a search”. Pull request titles stay free." for the second. The third opens a text box, "Your instructions", for up to 12,000 characters; while it is empty, "Until you write some, the texts describe the change in plain words." A line under the setting says who writes them, "Written by {writer}", and leads to `models.shortTexts` (PROVIDER-TEXTS-01).
- **States:** per setting, SETTINGS-ROW-01's; and where a value comes from, SETTINGS-SOURCE-01's.
- **Data:** the settings (`src/trebell-state.mjs:30-35`, `:157-162`) and their places, `POST /api/settings` for all projects and `POST /api/scoped-settings` for one (`src/gui-server.mjs:3033-3045`). What a style tells the writer: `gitTextStyleNote` (`src/git-text-style.mjs:27-34`), with the last 10 commits' subjects and `AGENTS.md`, `CLAUDE.md` and `CONTRIBUTING.md` for the first style (`src/gui-server.mjs:2433-2449`); the template, read from GitHub repositories (`src/source-control-service.mjs:284-294`), and from M4 from those of every host that has them (GIT-TEXT-01). A pull: `auto-pull` (`:346-374`), run by the server for each project that has it on (`src/gui-server.mjs:4397-4406`), at the pace of SETTINGS-BACKGROUND-01.
- **Rules:**
  - The style and the instructions are one setting in two keys: a project with its own style has its own instructions, and "As for all projects" takes both away. The instructions are saved when the box is left, and stay kept while another style is picked.
  - `sourceControlTextModel` stays the classic UI's. Which model writes is `shortTexts` in the new UI.
  - A project pulls by itself only on its main branch, with an upstream, with nothing changed and no commit that is not on the host. Anything else leaves it alone, and it says nothing. A pull never merges and never changes a branch the person is on for other work.
  - Only the ways a repository allows are offered when a merge is asked for (GIT-MERGE-01, M4). This setting names the one that stands first there; where the repository does not allow it, the first it allows does.
  - Switched on, a project is pulled within one pace, not at once.
- **Checks:**
  - a. Given Your own words picked and "Short titles." written, when the box is left, then one request saves the text, and the next commit text asked for has it in its prompt as it was written.
  - b. Given the project parser on Conventional Commits and the rest like the repository, then a commit text in parser follows Conventional Commits and one elsewhere does not, and this section says "1 project has its own".
  - c. Given templates off, then a pull request's prompt holds no template.
  - d. Given Pull projects by themselves on for parser alone, a clean parser three commits behind and a changed docs, then parser is brought up to date within the pace and docs is not touched; given parser on another branch, then neither is.
  - e. Given Merge pull requests by Rebase, then a value of the classic UI's reads the same (`rebase`).
- **Test hooks:** `settings.row` with the ids above; `settings.option` with `data-tb-value="repository|conventional|custom"` and `"squash|merge|rebase"`; `data-tb="git.instructions"`, `data-tb="git.writer"`.
- **Sources:** `ui/src/components/ScopedSettingsCard.jsx:8-15`, `:146-151`; `src/git-text-style.mjs:1-42`; `src/gui-server.mjs:2433-2506`; `src/auto-pull-service.mjs:1-42`; PROVIDER-TEXTS-01; SETTINGS-BACKGROUND-01; LEDGER-SET-50.

### CONNECT-WORKTREE-01 Worktrees

- **Milestone:** M3; New threads work in, and making a worktree, with M4.
- **What the person sees:** under More:
  - **New threads work in** (M4): The project's folder, or A worktree of their own.
  - **Submodules in a new worktree:** All levels, First level, None.
  - **Remove worktrees:** four rules, and from M4 a fifth, each with a tick, and none ticked as it comes, which means never:

    | Rule | Ticked, a worktree goes |
    |---|---|
    | After {count} days without use | once no thread worked in it and nobody opened it for that many days, 30 as it comes |
    | Once its branch is merged | once its commits are in the branch it was made from; from M4 also once its work is, by a squash or a rebase (WORKTREE-CLEAR-01) |
    | Once its last thread is deleted | with the last thread that worked in it |
    | When nothing was changed in it | when it has no commit of its own |
    | After {count} days since its thread was settled (M4) | once its thread has been settled for that many days, with several threads the last of them; 0 is at once (WORKTREE-CLEAR-01) |

    Under them: "Only worktrees Trebell Code made, and none with changes that are not committed. The branch stays."
    From M4 one tick more stands under the rules, "Files Git ignores keep it" (WORKTREE-CLEAR-01).
  - **Remove unused worktrees now** goes by these rules, as a slow action with its share and Cancel (SETTINGS-JOB-01), and says "Removed 2 worktrees." or "No worktree fits a rule." Under that stands each one that a rule fits and that stays all the same, by its folder, with why. With no rule ticked, here or in a project, it is off: "Set a rule first."

    | `reason` | Words |
    |---|---|
    | `hidden_changes` | It has changes that Git does not list. |
    | `nested_repository` | Another repository is in it. |
    | `not_checked` | Git gave no answer, so it stays. |
    | `error` | Git could not remove it. (with Git's words) |
    | `no_branch` (M4) | It holds commits that are on no branch. |
    | `half_done` (M4) | A merge or rebase in it is half done. |
    | `submodule` (M4) | A submodule in it holds work that is nowhere else. |
    | `ignored` (M4) | It holds files Git ignores, such as {file}. |
    | `threads` (M4) | “{thread}” still uses it. |
    | `locked` (M4) | Git has it locked. |
- **States:** never / one or more rules; removing now: idle / waiting for Clean up now / running / done / cancelled / failed.
- **Data:** `defaultWorkspaceMode`, `worktreeSubmodules` and `worktreeCleanup` (`src/trebell-state.mjs:29`, `:36-37`, `:87-97`), for all projects or one. `worktreeCleanup` is `{"mode":"off"}` with no tick, and `{"mode":"custom","rules":{"worktreeAfterDays":30,"worktreeOnMerge":true,"worktreeOnDelete":false,"worktreeUnchanged":false}}` with one or more; `worktreeAfterDays` is null while its rule is not ticked. The rules are run every hour, when a thread is deleted, and by the button (`src/gui-server.mjs:4408-4409`, `:4322`, `:3047`; `inspectManagedWorktreeWithOps`, `src/worktree-cleanup.mjs:97-122`), and `POST /api/worktree/cleanup` answers `removed`, how many went, and in `results` for each worktree `path`, `removed`, `reason` and, when Git failed, `error`; the other reasons there (`dirty`, `active`, `no_rule_matched` and their like) say nothing on screen; from M4 the first two do, for a worktree that a rule fits (WORKTREE-CLEAR-01).

  S3-53:
  - The button starts a job of the kind `worktrees.clean`, by the same route with `"job":true`. `step` names the worktree it looks at, `percent` is the share of them it has seen, and `result` is today's answer. Cancel ends it before the next one. It, `storage.clean` and the hourly run wait for each other.
  - The days of the first rule count from the last thing a thread in the worktree did (`activityAtMs`, WIRE-FEED-03) or from when it was opened as a project (`lastOpenedAt`), whichever is later. Today the second counts alone (`src/worktree-cleanup.mjs:110`), and a turn does not move it (`src/trebell-state.mjs:450-465`), so a worktree with work in it every day from here would go after 30.
  - The third rule is looked at today only as a thread is deleted (`:109`). A worktree that had to stay then, for a change or a terminal in it, keeps a mark (`managedWorktree.threadsGone`), and goes with a later run or the button while no thread works in it.
  - For the server a worktree is a project of its own, made with a copy of its project's own values (`src/gui-server.mjs:1865-1870`, `:3185-3197`, `:3218-3230`). It keeps that project's id (`managedWorktree.projectId`; for one made before, the project at its `root`). A project's value that is changed, set or taken away (`POST /api/scoped-settings`) then changes in its worktrees too, for each setting that was the same there, and in `connectionSwitches` for each entry that was. This holds for every setting a project can have.
  - A submit to a thread whose worktree was removed makes it again on its branch (`ensure`, `src/worktree-cleanup.mjs:225-237`), as its step `worktree`, before any other step. The classic UI does so as it opens the thread (`ui/src/App.jsx:3969`).

  ```
  → POST /api/worktree/cleanup {"job":true}
  ← 202 {"job":{"id":"job-120","kind":"worktrees.clean","target":null,"state":"running","step":"Looking at parser-offsets","percent":20,"startedAtMs":1766550000000,"endedAtMs":null,"canCancel":true,"needs":null,"result":null,"error":null}}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-120","kind":"worktrees.clean","target":null,"state":"done","step":null,"percent":100,"startedAtMs":1766550000000,"endedAtMs":1766550009000,"canCancel":false,"needs":null,"result":{"removed":1,"results":[{"path":"H:/work/parser-offsets","removed":true,"reason":"inactive"},{"path":"H:/work/parser-docs","removed":false,"reason":"hidden_changes"}]},"error":null}}}
  ```
- **Rules:**
  - The number of days is a whole number from 1 to 3650, saved as SETTINGS-SAVE-01 says, on Enter or when the field is left, so every digit typed stays and the whole number is saved (LEDGER-SET-13). 0, less, and an empty field take the tick away. A tick turned while the number is still being saved keeps that number.
  - The rules are saved as one value: a project with its own has all of them of its own. From M4 the value has `worktreeSettledDays` and `worktreeKeepIgnored` too; a save that names neither, as the classic's, leaves them as they are.
  - Never removed, whatever the rules: a worktree in which a turn or a terminal runs, one with changes Git shows or does not show, one that holds another repository, and one where Git gives no answer (`hiddenWork`, `src/worktree-cleanup.mjs:19-73`). What Git ignores, such as `.env`, goes with the folder, and the setting says so, unless "Files Git ignores keep it" is ticked (WORKTREE-CLEAR-01, M4).
  - A removed worktree's thread stays. Its next message brings the worktree back; when it cannot, the submission fails with `worktree-failed` and Git's reason, and the draft comes back (WIRE-SUBMIT-04).
  - "Clean up now" in Storage goes by the same rules (SETTINGS-STORAGE-01).
  - A project whose `trebell.json` names its submodules goes by that, unless it has a value of its own here (`src/gui-server.mjs:3216`).
- **Checks:**
  - a. Given the first rule ticked, when 365 is typed and the field left while an earlier save is on its way, then the field reads 365 and 365 is saved (LEDGER-SET-13).
  - b. Given nothing ticked, then `worktreeCleanup` is `{"mode":"off"}` and the button is off; given "When nothing was changed in it" ticked, then the other three are saved as they were.
  - c. Given 45 typed and the second rule ticked at once, then both are saved.
  - d. Given two worktrees that fit and one that fits with an uncommitted file, when the button is pressed, then it says that 2 were removed, the third is there, and all three branches are.
  - e. Given a thread whose worktree was removed, when a message is sent in it, then the worktree is there again on its branch before the turn starts; given its branch gone, then the draft comes back with the reason.
  - f. Given rules of its own for parser and none for the rest, then only parser's worktrees go, those that were there before the rules too; a value changed for one worktree alone stays that worktree's when parser's changes.
  - g. Given 30 days as the rule, and a worktree opened as a project 40 days ago whose thread had a turn yesterday, sent from here, then it stays.
  - h. Given Settings closed while the button's job runs, when Git is opened again, then the row shows how far it is, and at the end what went and what stayed; given Cancel, then what was not looked at yet stays.
  - i. Given the third rule alone and a terminal that ran in a worktree as its last thread was deleted, when the terminal has ended and the button is pressed, then the worktree goes, and one that never had a thread stays.
- **Test hooks:** `settings.row` with the ids above; `data-tb="git.rule"` with `data-tb-rule="days|merged|deleted|unchanged|settled|ignored"` and `aria-checked`; `data-tb="git.days"`, `data-tb="git.settledDays"`; `data-tb="git.cleared"` with `data-tb-count`; `data-tb="git.kept"` with `data-tb-why`; `data-tb="job"` with `data-tb-job="worktrees.clean"`.
- **Sources:** `ui/src/components/ScopedSettingsCard.jsx:18-19`, `:92-124`, `:153-154`; `src/worktree-cleanup.mjs:1-238`; `src/trebell-state.mjs:87-97`; `src/gui-server.mjs:1230-1245`, `:3047-3065`; SETTINGS-STORAGE-01; WIRE-SUBMIT-02; LEDGER-SET-13, LEDGER-PROJ-62.

### CONNECT-REVIEW-01 A thread whose pull requests are done

- **Milestone:** M3 (the setting), M4 (LEDGER-SET-48, with the pull requests of a thread).
- **What the person sees:** the switch "Settle a thread when its pull requests are done", off as it comes: "Moves a thread to Settled once every pull request linked to it is merged or closed." A thread that has gone there is in Settled as if the person had moved it, and Un-settle brings it back for good: the same pull requests do not move it again.
- **States:** off / on.
- **Data:** `autoSettleMergedThreads` (`src/trebell-state.mjs:48`); a thread's pull requests, read again at the pace of SETTINGS-BACKGROUND-01 (`src/gui-server.mjs:4380-4396`), and when all of them are done (`linkedPullRequestTerminalStatus`, `src/pr-link-utils.mjs:78-98`); which set of them moved it last, `autoSettleAppliedSignature` (`src/gui-server.mjs:1052-1060`, `:3285-3295`). The server moves it (WIRE-COEXIST-04).
- **Rules:**
  - Done means merged or closed as the host said when it was asked last. A pull request that is open, or was not read yet, holds the thread where it is.
  - A thread whose turn runs, that waits for the person or is archived is not moved; one whose turn ends later is moved then.
  - A pull request linked afterwards, or one opened again, makes a new set, and the rule counts anew.
  - The move makes no sound, no alert and no unseen mark.
  - From M4 a thread that settles so while it is read stays on screen and says so at its end. "Settle quiet threads" is a rule of its own beside this one (SIDEBAR-AWAY-01). Which pull requests are a thread's is SIDEBAR-LINKS-01's.
- **Checks:**
  - a. Given the switch on and a thread with two pull requests, one merged and one open, then it stays; once the second is closed, it moves to Settled without a press.
  - b. Given that thread taken out of Settled, then it stays out while its pull requests are the same, and goes again after a third one is linked and merged.
  - c. Given a thread at work whose last pull request is merged, then it moves once the turn has ended.
- **Test hooks:** `settings.row` with `data-tb-setting="git.settle"`; `sidebar.section`.
- **Sources:** `ui/src/components/SettingsPage.jsx:1379`; `ui/src/auto-settle.js`; `src/gui-server.mjs:1028-1066`, `:3285-3295`; `src/pr-link-utils.mjs:78-98`; WIRE-COEXIST-04; SIDEBAR-MOVE-01; LEDGER-SET-48, LEDGER-THREAD-68.

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S3-40 | `agentServers`, one list for all harnesses, and `GET` and `POST /api/connections`; the classic UI's `mcpServers` as a view of it | CONNECT-SERVERS-01, CONNECT-SERVER-01 |
| S3-41 | What each session gets, in every harness's own way, when a change reaches a thread, and the line that names what it went without | CONNECT-REACH-01 |
| S3-42 | What the server knows of each server, pushed as `trebell/connection/changed` (the hello's feature `connections`); what one offers, and trying it | CONNECT-SERVERS-01, CONNECT-TOOLS-01 |
| S3-43 | Web services in every harness: an address of Trebell Code's own for one server in one session, and the small program for harnesses that take no addresses | CONNECT-REACH-01 |
| S3-44 | `connection-secrets.json`, variables from this computer or a secret, `${NAME}` in options, addresses and headers, a key tried before it is kept | CONNECT-KEYS-01 |
| S3-45 | Signing in to a server as a job, with registering, an app of the person's own, renewing and signing out, and the same for harnesses' own servers | CONNECT-SIGNIN-01 |
| S3-46 | The servers and skills of each harness's own, read as each allows, and bringing servers in | CONNECT-OWN-01, CONNECT-BRING-01, CONNECT-SKILLS-01 |
| S3-47 | `connectionSwitches`, for all, a system, a project and a thread, what holds a harness's own server or skill off, and `GET` and `POST /api/connections/thread` | CONNECT-SCOPE-01, CONNECT-OWN-01, CONNECT-SKILLS-01 |
| S3-48 | `skillFolders`, given to each of Codex's app-servers, and Codex's calls for skills | CONNECT-SKILLS-01 |
| S3-50 | `GET` and `POST /api/source-control/hosts`: each host's state and accounts, pushed, and signing in as a job | CONNECT-HOSTS-01 |
| S3-51 | Bitbucket's token kept here, tried first, and used before the variables | CONNECT-BITBUCKET-01 |
| S3-52 | `githubAccounts` and a project's `githubAccount`: a folder for each account, and what a project's processes get | CONNECT-GITHUB-01 |
| S3-53 | Worktrees: removing as a job, days that count from the last work in one, a worktree whose last thread is gone, a project's changed values in its worktrees, and a submit that makes a removed one again | CONNECT-WORKTREE-01 |

## Later

- **M4**, in other chapters: `git.worktree`, the pull requests of a thread and merging, "Connect" in the Git tab, servers of the person's own, hosts named by SSH alone, and for worktrees where they are kept, the rule by settled days, squash merges, ignored files, the last thread and the list of what went and why (20-git); the servers and the code hosts of a WSL system or a linked computer, on the page Environments (PROJECT-ENV-01); a skill's whole text, and putting it into a message (04-composer).
- **M5:** the look of both sections at every size, zoom and theme; where the keyboard goes after every action.

## Carried

| Row or feature | Item |
|---|---|
| LEDGER-SET-5 | CONNECT-SERVERS-01, CONNECT-REACH-01 |
| LEDGER-SET-7 | CONNECT-SERVER-01, CONNECT-SERVERS-01 |
| LEDGER-SET-10 | CONNECT-SERVERS-01, restated: the list is for all harnesses, names them in each server's row, and the search finds it by each one's name |
| LEDGER-SET-13 | CONNECT-WORKTREE-01 |
| LEDGER-SET-30 | CONNECT-KEYS-01, CONNECT-SERVERS-01 (which harnesses a server stands for), CONNECT-REACH-01 |
| LEDGER-HARN-44 | CONNECT-SKILLS-01 |
| LEDGER-HARN-76 | CONNECT-SIGNIN-01, CONNECT-TOOLS-01, CONNECT-OWN-01; the Apps card: HARNESS-CODEX-01 |
| LEDGER-HARN-77 | CONNECT-TOOLS-01; experimental features: HARNESS-CODEX-01 |
| P-180 | CONNECT-SERVERS-01, CONNECT-SERVER-01 (S3-40) |
| P-186 | CONNECT-SIGNIN-01 (S3-45), with LAYOUT-NOTICES-01 |
| P-192 | CONNECT-KEYS-01 (S3-44) |
| P-193 | CONNECT-REACH-01 (S3-41, S3-43), CONNECT-SERVER-01 |
| P-198 | CONNECT-BRING-01 (S3-46) |
| P-199 | CONNECT-OWN-01, CONNECT-SKILLS-01 (S3-46, S3-47) |
| P-200 | CONNECT-SCOPE-01 (S3-47) |
| P-211 | CONNECT-HOSTS-01 (S3-50) |
| P-212 | CONNECT-GITHUB-01 (S3-52) |
| P-266 | CONNECT-BITBUCKET-01 (S3-51) |
| P-283 | CONNECT-SIGNIN-01, CONNECT-TOOLS-01 |
| P-284 | CONNECT-SKILLS-01 |
| P-297 | CONNECT-REVIEW-01 |
| P-300 | CONNECT-GIT-01; which model writes: PROVIDER-TEXTS-01 |
| P-301 | CONNECT-HOSTS-01, CONNECT-BITBUCKET-01 |

Left out: none.

What the classic has and these sections do not, by decision: an entry for each harness a server is for, which one row with switches replaces; "Reload MCP", which Refresh does; and the box for a tool's JSON, which stands only where a form cannot ask for what the tool takes.
