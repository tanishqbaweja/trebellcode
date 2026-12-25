# 10 Usage

What is left of every plan and whether it will last, what the person's turns used and cost, by the hour or the day, by model and turn by turn, what stored input saved, work done outside Trebell Code, a budget for a month, and how far back it all goes. It is a window of its own, Usage, beside Settings. A harness's state, its sign-in and Codex's own features are 17-harnesses's; prices, what a turn cost, the closer look at a model and a gateway's limits are 19-providers's; the window's shared parts are 09-settings's. Its words are in `strings.md` under `usage.*`.

What holds for every item here:

- What is left is the maker's own count, as the harness itself reports it. Trebell Code works none of it out and reads no sign-in that a harness keeps for itself. A harness that does not say what is left is named as one that does not.
- What was used is Trebell Code's own record of every turn it ran, on this computer and elsewhere. What it cost is PROVIDER-PRICE-01's.
- Nothing reads 0, "$0.00" or none before it was read. A read that fails says what could not be read and why, once, and what was read before stays with its time (SETTINGS-ERROR-01).
- How a setting, a covered address, a slow action and a failure look is SETTINGS-ROW-01, SETTINGS-SAVE-01, SETTINGS-ADDRESS-01, SETTINGS-JOB-01 and SETTINGS-ERROR-01. The items here say only what they add.
- The accounts are those of this computer, and from M4 those signed in inside a WSL system or on a linked computer, each under its place's name (PROJECT-ENV-01); until then these show in the classic UI. The turns are those of every place.

Lines in this chapter's data and sources lines are as of `aa57768b` (branch `ui-m3-spec`).

**Changelog.**

- 2026-12-25 (M4-spec): USAGE-LEFT-01: accounts signed in inside a WSL system or on a linked computer stand here under their place's name. USAGE-WINDOW-01 and USAGE-USED-01: a key opens Usage, and one switches between cost and tokens. Reason: 24-projects (PROJECT-ENV-01), 13-keyboard-and-focus (KEYS-TABLE-02).
- 2026-12-25 (S3-10): The window is there, but for What is left (USAGE-LEFT-01), whose part leads to the classic UI meanwhile. USAGE-WINDOW-01: `/usage` opens it too. The way to one spot puts the keyboard on that part's heading. USAGE-CHART-01: a week in the tooltip and in the table reads from its first day to its last, and the drawing is in whole pixels, so what is left over of the width stays free at the left. USAGE-TURNS-01: "Open the thread" puts the turn's message under the lane's top, as a message just sent stands. USAGE-HISTORY-01: a price, a time and a clearing give up the read on its way, so that no older answer lands after them.
- 2026-12-25 (S3-10): USAGE-USED-01, USAGE-TURNS-01: the sums and the latest turns are there (S3-74, S3-75). What parts are told apart by, and what a price hangs on, stands once in a table of its own (`state_usage_keys`), and a part names it by a number: adding up by the words took over four seconds for 200,000 turns, by the number it takes under half of one. Days and hours are cut by the zone's own clock as they are added up, so nothing is kept by the quarter of an hour. In the latest turns each model's cost says whether it is about.
- 2026-12-25 (S3-7): USAGE-HISTORY-01: how records are kept is built (S3-73). Deleting what is too old is a job (SETTINGS-JOB-01), the one that Clean up now starts, which the server starts by itself as a shorter time is saved; it goes some at a time, so that turns write in between. What a goal still counts is kept apart from the records, in `state_usage_goals`. An older Trebell Code can work on the same database: it keeps its 5,000 there, and the parts keep the rest in the sums.
- 2026-12-25 (S3-7): USAGE-COUNT-01: every harness's record is built. An OpenCode turn is its steps together, its subagents' too, each under the model it ran on: OpenCode's answer has the last step alone, and OpenCode 2 tells what the whole session took so far, which counted every earlier turn again. A turn that a forced Stop or the retry watch ended counts too, and so does what a turn used before a restart cut it, beside what it uses as it goes on. A compaction the person asked for counts for Claude Code and OpenCode as it does for Trebell Native. A turn that failed before its first answer used nothing, and costs nothing.
- 2026-12-25 (S3-7): USAGE-COUNT-01: a reopened Claude Code conversation counts right whichever way Claude Code counts it (S3-76). The totals are a note of the server's own beside the thread, not a part of it. They are let go when the conversation went on outside Trebell Code, as nobody can tell how much of them that is, and the next turn then counts its own requests alone, like the first of a chat that was brought in.
- 2026-12-25 (S3-7): USAGE-HISTORY-01: Keep usage records stands in Storage, with its question. How the cleaning went is said where that of the other rules is, under Clean up now. USAGE-COUNT-01: the meter's tooltip says what the turn and the thread cost.
- 2026-12-25 (S3-7): USAGE-COUNT-01: what a thread came to is built (S3-79). Beside the frame with the tokens a frame of its own says it, where it changes without them (WIRE-USAGE-01). A compaction is in the thread's sum and, without a price, among those that have none.
- First written for `spec-M3` (M3-spec).

```
Usage                                       Read at 14:05     Refresh      [x]

What is left                      Limits show  [ What is left | What is used ]

  Budget for December    ========|------   $17.90 of $50.00 left
                         Resets on 1 Jan
  o Codex, Work   ChatGPT Plus                       Address covered     Show
    5-hour limit         =========|-----   58% left    Resets at 17:20
                         Used up around 16:30 at this pace
    Weekly limit         =======|=====--   81% left    Resets on Mon, 09:00
    1 earned reset                                                    Use one
    From Codex, read at 14:05                               Open OpenAI's page
  These do not say what is left: Cursor, Grok Build.       Open Cursor's page
  Trebell Native runs on an API key, which has no plan. What it costs stands below.

What you used                 [ 30 days v ]  [ Everywhere v ]  [ Cost | Tokens ]

  Cost           Tokens    New input    Stored input    Output     Turns
  About $45.00   41.2M     3.1M         36.0M           2.1M       212

  By the day     # Trebell Native   # Codex   # Claude Code
  |        #                  #
  |  #  #  ##   #   #  ##  #  ##  #
  +-------------------------------------
  > The numbers

  Models
    Claude Opus 5.5   Trebell Native, Anthropic API   ==========    2.4M   About $34.07
    Claude Opus 5.5   Claude Code                     ===          16.2M   $9.10
    GPT-6 Luna        Codex                           =            18.4M   About $1.83
    glm-5.3           Trebell Native, HCNSec.cn                     4.2M   Set a price

The latest turns
    14:02   Fix the parser   Codex, Work   GPT-6 Luna    412k     About $0.21

Records
  Trebell Code has records since 12 Mar 2025. They are kept for good.
```

## The settings of this window

They stand here, and the search of Settings finds them and opens Usage at them (SETTINGS-SEARCH-01). "Found by" is what else it finds them by.

| Id | Name | Kind, and as it comes | Kept in | Found by | Item |
|---|---|---|---|---|---|
| `usage.limitsAs` | Limits show | choice of What is left and What is used, What is left | `nextUi.limitsAs`, `left` or `used` | remaining, percent, plan, bars | USAGE-PACE-01 |
| `usage.budget` | Budget for a month | number in dollars, none | `monthBudget` (S3-78) | money, spending, cap, warning, expensive | USAGE-BUDGET-01 |
| `usage.outside` | Also count chats outside Trebell Code | list of switches, all off | `usageOutside` (S3-77) | terminal, editor, history, Codex, Claude Code, OpenCode | USAGE-OUTSIDE-01 |
| `storage.usage` | Keep usage records | choice, Always; the row stands in Storage | `usageKeepDays` (S3-73) | usage, statistics, retention | USAGE-HISTORY-01 |

"What you changed" (SETTINGS-CHANGED-01) counts `usage.limitsAs` and `usage.outside`, under the name "Usage", and `storage.usage` under Storage. The budget is the person's own and is never put back.

## The window

### USAGE-WINDOW-01 The window, its parts and the ways into it

- **Milestone:** M3.
- **What the person sees:** Usage lies over the view as a large modal (LAYOUT-MODAL-01), at most 920 px wide and 820 px high, with at least 32 px of the view around it. In a window 900 px wide or narrower it fills the window. Its head stays in place: the name, when it was read, Refresh and the close button. Under it one page scrolls, with four parts one below the other: What is left; What you used, with its chart and its models; The latest turns; Records.

  It opens at its top and as it was left: the same time and place, cost or tokens, the same harnesses hidden in the chart. The other ways in lead to one spot, which is brought into view and marked for 1.6 s, with the keyboard on it:

  | From | Goes to |
  |---|---|
| The sidebar's Usage; the palette's Usage; `/usage` in the composer; from M4 a key of the person's for `usage` (KEYS-TABLE-02), which closes it too | the top, with the keyboard on the window's name, so that Page Down scrolls and the first Tab is Refresh |
  | "Usage" at a limit line (CONV-LIMIT-01) | that account's card |
  | The notice about the budget (USAGE-BUDGET-01) | the budget |
  | A setting of this window picked in Settings' search, with Enter or a click | that setting |
  | The line of usage records in Storage (SETTINGS-STORAGE-01) | Records |

  Three buttons here lead into Settings and close Usage: "Set a price" (that model in `models.prices`), "Limits from a gateway" (`models.gatewayLimits`) and "Change it in Storage" (`storage.usage`). Sign in and Update work in their place and show their job there (SETTINGS-JOB-01); OpenCode's Sign in opens its row in Settings, as it asks for a provider first.
- **States:** closed / opening (the frame and the headings of the parts show at once, while its code loads) / its code could not be loaded, as in SETTINGS-WINDOW-01 / open. Each part: not read yet / reading / read / being read again / could not be read, with or without what was read before.
- **Data:** three reads, each for a part of its own: `GET /api/usage/limits` (S3-70), `GET /api/usage/summary` (S3-74) and `GET /api/usage/turns` (S3-75). How it was left is the browser's, `trebell-next:usage` `{"time":"30d","place":null,"unit":"cost","hidden":["cursor"],"table":false}` (WIRE-COEXIST-01). What changes meanwhile comes as `trebell/usage/changed` with the hello's feature `usage` (WIRE-USAGE-02). Today's page reads the limits of the harness in use alone and always starts at 30 days (`ui/src/components/UsagePage.jsx:24`, `:45-61`, `:99-133`, `:250`). The window is code loaded later (PERF-BUDGET-02).
- **Rules:**
  - Each of the three reads shows, is read again and fails for itself. The figures, the chart and the models come from one answer, so they always agree. "Read at" in the head is the time of that answer; a card of What is left names its own.
  - Usage reads when it opens, on Refresh, when a push says that something changed, and when the window gets the focus with its last read over a minute old. Nothing polls (PERF-P6).
  - Refresh reads everything anew, and asks the harnesses again. It keeps the keyboard and reads "Refreshing" until every read has ended; a press meanwhile, the second click of a double click and Enter held read nothing more (LEDGER-USAGE-18).
  - After another time or place was picked, what stands there stays, dimmed, until the answer comes. Only the answer to the last pick lands.
  - A failure stands in the part it belongs to: "Could not read what you used.", the reason, Retry (LEDGER-USAGE-16). Nothing beside it says that there is none (LEDGER-USAGE-13).
  - Escape closes an open picker, question or row first, then Usage, and the keyboard is back where it was. A way from here into Settings closes Usage, and the other way round (SETTINGS-WINDOW-01).
  - While private details are covered, every sum of money here has its bar, on the chart's scale too (SETTINGS-PRIVATE-01).
- **Checks:**
  - a. Given 7 days, Tokens and Cursor hidden, when Usage is closed and opened again, also after a restart, then it opens so, at its top, with every address covered.
  - b. Given the read of the limits held and the others answered, then the figures, the chart and the turns stand there while the first part reads "Reading what is left"; when the sums then fail on Refresh, their part says so with the reason and Retry, and its figures stay.
  - c. Given Enter on Refresh, then the keyboard is on it while the window reads and after, with its ring; Enter meanwhile, a double click, and Enter held for 1 s each lead to one read of each kind.
  - d. Given 90 days picked and 7 days right after, with the answer to the first coming last, then the figures are those of 7 days.
  - e. Given a server that answers "the usage file is read-only", then the part reads "Could not read what you used." and that reason, once.
  - f. Given Usage open and nothing running, then for 10 s no request goes out; given a turn that ends behind it, then the figures and the latest turns follow within 3 s, with no press.
  - g. Given "Usage" pressed at a Claude Code turn's limit line, then Usage opens with Claude Code's card in view and marked; after Escape the keyboard is on that button again.
- **Until USAGE-LEFT-01 is built:** the first part says "What is left of your plans is still in the classic UI in this version." with "Open the classic UI" (`data-tb="usage.classic"`), and there are two reads.
- **Test hooks:** `data-tb="modal.usage"` with `data-tb-layer="dialog"` and `data-tb-state="opening|failed|open"`; `data-tb="usage.part"` with `data-tb-part="left|used|turns|records"` and `data-tb-state="unread|reading|read|refreshing|failed"`; inside a part `settings.reading`, `settings.readFailed`, `settings.retry`; `settings.refresh`, `settings.readAt`; `modal.close`; `data-tb-marked`.
- **Sources:** `ui/src/components/UsagePage.jsx:41-61`, `:98-133`, `:249-252`; `src/gui-server.mjs:2731-2739`, `:2914-2921`; LAYOUT-MODAL-01; SIDEBAR-FOOTER-01; PALETTE-RUN-01; LEDGER-USAGE-13, LEDGER-USAGE-16, LEDGER-USAGE-18, LEDGER-USAGE-21.

## What is left

### USAGE-LEFT-01 What is left of every plan

- **Milestone:** M3 (M4: accounts inside a WSL system or on a linked computer; the same lines beside a thread, P-395).
- **What the person sees:** one card for each account whose harness can say what is left, whichever harness the person works in: in the usual order, and a harness's profiles after its own one by name. A card holds:
  - its head: the profile's colour, the harness, with the profile when it has several ("Codex, Work"), the plan ("ChatGPT Plus"), and "Address covered" with Show;
  - a line for each limit: its name, its bar and share (USAGE-PACE-01), and when it resets: "Resets at 17:20" within 24 hours, "Resets on Mon, 09:00" within a week, else "Resets on 3 Jan". A limit in money has its amounts too;
  - what else the account says: "Nothing is left until 17:20.", what goes on after a limit, credits and an earned reset (USAGE-CODEX-01, USAGE-RESET-01);
  - its foot: who said it and when, "From Claude Code, read at 14:05", and "Open Anthropic's page", the maker's own page about it.

  A limit goes by the first of these that is so:

  | What is known of it | Its name |
  |---|---|
  | it comes from a gateway (its `id` begins with `gateway:`) | `name`, else "Limit of the gateway" (PROVIDER-GATEWAY-01) |
  | `money` true | Spending limit |
  | `month` true | Monthly limit |
  | `windowMins`, in whole days | Daily limit, Weekly limit, 3-day limit |
  | `windowMins`, any other | 5-hour limit, or 90-minute limit when it is no whole number of hours |
  | none of these | `name`, its own name, else "Limit of Grok Build" |

  What a limit of lines 2 to 5 counts for alone stands behind its name: a model or a group of models (`model`), or what the harness calls it (`name`): "Weekly limit for Opus". Limits for everything come first, a shorter time before a longer one; then those for one thing; then money; then a gateway's.

  A card without numbers says why in their place:

  | `state` | What it says |
  |---|---|
  | `after-turn` | Muse Code tells what is left with each answer. It shows here after its next turn. |
  | `reset-since` | Its limits started anew since its last answer. They show again after its next turn. |
  | `nothing` | Nothing is counted for this account yet. |
  | `no-limits` | This account has no limits to show. |
  | `too-old` | Antigravity says what is left from version 1.5.22 on. This one is 1.5.4. (with Update) |
  | `failed` | Could not read what is left. (with the reason and Retry) |

  Under the cards stand those that have none, one line for each kind, by name, and one for each harness that is signed out:

  | `why` | Who | The line |
  |---|---|---|
  | `silent` | Cursor, Grok Build, OpenCode 1.x, a harness the person added | These do not say what is left: Cursor, Grok Build. (with "Open Cursor's page" for each whose maker has one) |
  | `key` | Trebell Native, and each profile on a key | These run on API keys, which have no plan: Trebell Native; Codex, Work. What they cost stands below. |
  | `service` | a profile on a cloud's service | Claude Code runs on a cloud service, which has no plan. What it costs stands below. |
  | `endpoint` | a profile behind an address of its own, with no gateway set up | Claude Code sends its requests to an address of your own. If that gateway tells how much is left, add it in Settings. (with "Limits from a gateway", which goes there) |
  | `own-provider` | a Codex on a model provider of its own | Codex runs on a model provider of its own, which has no plan here. |
  | `signed-out` | a harness that is here, with no account | Muse Code is signed out. (with Sign in, HARNESS-SIGNIN-01) |

  While Trebell Native is the only one named, a sentence says what would stand here: "Sign in to a harness that has a plan, and what is left of it stands here."
- **States:** the part: not read yet / reading, "Reading what is left" / read / could not be read. A card: being read for the first time / its numbers / one of the table's states / being read again / its last numbers beside a failure.
- **Data:** how each harness is asked. No way of asking sends a message or costs anything.

  | Harness | Where its numbers come from |
  |---|---|
  | Codex | USAGE-CODEX-01 |
  | Claude Code | its own answer to a read without a message (`claudeCapabilities`, `src/agent-runtime-manager.mjs:1801-1808`), turned into limits as today (`claudeUsageResponseToLimits`, `src/agent-usage-limits.mjs:121-201`), kept for five minutes. The monthly one is `money` with its amounts where the answer names a currency (`moneyAmount`, `:155-161`), and `then` of the others is `extra` while its extra use is on and not used up |
  | Muse Code | the report that comes with each of its answers (`museUsageLimits`, `src/muse-subscription-usage.mjs:14-28`); nothing asks it again |
  | OpenCode, Antigravity | USAGE-PLANS-01 |
  | Any profile with a gateway | PROVIDER-GATEWAY-01 |
  | The others | nothing: their numbers would take the sign-in each keeps for itself (`src/agent-usage-limits.mjs:261-271`) |

  S3-70, `GET /api/usage/limits`. Today `GET /api/agent-runtime-usage` answers for the active profile alone, in a shape of its own (`src/gui-server.mjs:2731-2739`; `usageLimits`, `src/agent-runtime-manager.mjs:1822-1849`), and stays for the classic UI. The new route answers at once with the last reading of every account, and reads behind the answer those older than a minute, Claude Code's older than five; `?refresh=1` reads all of them. Each reading that ends goes out as a push with that account whole (WIRE-USAGE-02).

  ```
  → GET /api/usage/limits
  ← {"budget":null,
     "accounts":[
       {"id":"claude-default","harness":"claude","profiles":["claude-default"],"account":{"by":"sign-in","label":"Claude Max","address":"sam@example.com","organization":null},
        "maker":"Anthropic","page":"https://claude.ai/settings/usage","state":"read","from":"harness","readAtMs":1766550000000,"reading":false,"failure":null,
        "limits":[{"id":"five_hour","windowMins":300,"month":false,"money":false,"name":null,"model":null,"usedPercent":42,"amount":null,"startsAtMs":1766543700000,"resetsAtMs":1766561700000,"then":"extra"},
                  {"id":"weekly:opus","windowMins":10080,"month":false,"money":false,"name":null,"model":"Opus","usedPercent":19,"amount":null,"startsAtMs":1766300000000,"resetsAtMs":1766904800000,"then":null},
                  {"id":"monthly_spend","windowMins":null,"month":true,"money":true,"name":null,"model":null,"usedPercent":9.262,"amount":{"used":46.31,"limit":500,"unit":"USD"},"startsAtMs":null,"resetsAtMs":null,"then":null}],
        "gateway":null,"stop":null,"credits":null,"resets":null}],
     "without":[{"why":"key","harness":"native","profile":null,"maker":null,"page":null},{"why":"silent","harness":"cursor","profile":"cursor-default","maker":"Cursor","page":"https://cursor.com/dashboard"}]}
  ```

  | Field | What it says |
  |---|---|
  | `id` of an account | its first profile's; `profiles` are all that share the account |
  | `account` | HARNESS-SIGNIN-01's (S3-27) |
  | `environmentId` | M4: null for this computer, else the WSL system or the linked computer it is signed in on (S4-102, PROJECT-ENV-01). Its `id` then begins with that ID. These cards stand after those of this computer, place by place, under the place's name |
  | `state` | `read` once there are numbers, `reading` until the first answer, else one of the table's |
  | `from`, `readAtMs` | `harness`, `turn` (it came with an answer), or null where a gateway alone tells; when it was read or came |
  | `reading` | true from the moment a read of it is asked for until its push. Refresh is through once none is |
  | `failure` | the last read's, `{"code","message","atMs"}`, until one works. `code` is `not-ready` where the harness cannot be asked now, and the card says its state's sentence (HARNESS-STATE-01); else null, and it says the message |
  | `gateway` | null, or the reading of the profile's gateway, `{"readAtMs","reading","failure"}`. It is read and fails for itself, and has a foot of its own: "From your gateway, read at 14:05" |
  | `id` of a limit | the same at every reading. `usedUp` (PROVIDER-FALLBACK-01) and a turn's `limit` use it too |
  | `windowMins` | the time it is for, in minutes, or null: a month has `month` true instead |
  | `usedPercent` | 0 to 100. A share the harness gives above 100 is 100 |
  | `amount` | what was used and the limit, as numbers. `unit` is a currency's three letters, or null where the harness names none, and the numbers then stand without a sign |
  | `startsAtMs`, `resetsAtMs` | when its time began and when it starts anew, null where the harness does not say; the start is the reset less `windowMins`, or a month before it |
  | `then` | what goes on once it is used up: `extra`, `credits` or null |
  | `stop` | USAGE-CODEX-01 |
  | `maker`, `page` | from the harness's definition: `usagePage` beside `maker` (HARNESS-PROFILE-01), null where the maker has no such page. Codex `https://chatgpt.com/codex/settings/usage`, Claude Code `https://claude.ai/settings/usage`, Cursor `https://cursor.com/dashboard`; whoever builds it opens each once and adds the others' |

  The last reading of each profile is kept in the state database (`state_limits`, one row for each), so that it is there after a restart, and PROVIDER-FALLBACK-01 works `usedUp` out from it; Muse Code's is lost with a restart today (`src/muse-agent-session.mjs:153-166`).

  S3-2, the limit a turn ended on. Beside `usageLimit` (`src/agent-relay.mjs:2337-2340`; Codex's, `src/gui-server.mjs:4193-4195`) the turn's error has `limit`, kept with the turn: the used-up limit's `id`, `windowMins`, `month`, `money`, `name`, `model` and `resetsAtMs`, and `more`, who could go on sooner by adding credits: `self`, `owner` for the owner of their workspace, or null. Of several that are used up it is the one that resets last. What the harness does not say of it is null, and `limit` itself is null when it says nothing.

  | Harness | `limit` comes from |
  |---|---|
  | Claude Code | the refused window's `rateLimitType` and `resetsAt` (`claudeRefusedWindow` and `claudeUsageLimitHint`, `src/claude-agent-session.mjs:588-614`): `five_hour` and `seven_day` are the limits of that id, `seven_day_opus` and `seven_day_sonnet` are `weekly:opus` and `weekly:sonnet`, `overage` is `monthly_spend`, and any other gives its reset time alone |
  | Codex | the limit at 100% in its account's limits, asked of that app-server as the turn ends (`account/rateLimits/read`, 3 s at most). `more` is `owner` for a `rateLimitReachedType` that begins with `workspace_member_`, and `self` for one with `workspace_owner_` and for an account with no credits |
  | Muse Code | the window at 100% in its last report, with `resetAt` (`src/muse-agent-session.mjs:1083-1094`) |
  | OpenCode | `resetAt` alone for a Claude plan behind it (`src/opencode2-agent-session.mjs:161-167`), else the limit at 100% in its last reading |
  | Antigravity | the limit at 100% in its last reading |
  | The others | null |

  ```
  ← {"method":"error","params":{"threadId":"th-41","turnId":"tu-8","message":"Claude Code has used up its five-hour allowance. Try the message again when it resets, in 2 h.","usageLimit":true,
     "limit":{"id":"five_hour","windowMins":300,"month":false,"money":false,"name":null,"model":null,"resetsAtMs":1766561700000,"more":null}}}
  ```

- **Rules:**
  - Only the harness itself is asked, or the gateway the person set up. A harness that does not say what is left gets its line, and no file, variable or address is read for it (LEDGER-USAGE-7).
  - A profile on a key is asked nothing, whatever a signed-in turn reported before, and never shows the person's own plan (LEDGER-USAGE-10, LEDGER-USAGE-29). A harness that is off or not installed is neither asked nor named. One that cannot be asked now (starting, not answering, a version that does not work) counts as a read that failed.
  - A profile with a gateway has a card, whatever it runs on, and what its harness itself reports stands there too.
  - Profiles on the same account share one card, which names them all: those of a harness with one sign-in for the whole computer (HARNESS-PROFILE-01), but for an OpenCode at a server of its own, and those whose address and plan are the same.
  - Three accounts are read at a time, each for as long as a check of that harness may take (HARNESS-TIME-01). One that is slow holds up no other card.
  - A read that fails leaves the last numbers with "This is from 13:20.", the reason and Retry (LEDGER-USAGE-2, LEDGER-USAGE-15). A limit whose reset has passed since shows no share any more, but "Reset at 14:00, not read since". Muse Code's reads the same until its next answer; with all of them past, its card is `reset-since` (LEDGER-USAGE-8).
  - "Nothing is left until 17:20." stands while a limit for everything is used up, with the time of the one that resets last; without a time it reads "Nothing is left." Under it stands what goes on (`then`): "Extra use goes on after it." or "Credits go on after it."
  - An answer that holds no limit is a read that worked: `nothing` where the plan counts from its first use, `no-limits` where the account has none (LEDGER-USAGE-23).
  - An account that signs in or out changes its card at once, with no press (WIRE-HARNESS-01), and one whose key, sign-in or folder changed is read anew.
  - When a turn ends on a usage limit, its harness's last reading is dropped and the account is read again at once, so the card and the thread say the same (P-282; today for Claude Code, `src/claude-agent-session.mjs:1349-1352`).
  - From M4 the accounts of another place are asked by the harness's own program there: as the place is opened on the page Environments, with Refresh, and after a turn there, never by themselves for a place that is not in use, whose cards keep their last numbers with the time (PROJECT-ENV-01).
- **Checks:**
  - a. Given Trebell Native as the app's harness, Codex and Claude Code signed in, Muse Code signed in with no turn yet and Cursor here, then Codex's, Claude Code's and Muse Code's cards stand in that order, the third says that it shows after its next turn, Cursor has its line and no bar, and nothing was sent to change the app's harness.
  - b. Given a Claude Code account with 12% of its five hours used and $46.31 of a spending limit of $500.00, then its card reads "88% left" and "90% left", the second with "$453.69 of $500.00 left".
  - c. Given Claude Code signed out, then its line says so with Sign in; once the sign-in is through, its card stands there with its numbers and nobody pressed Refresh (LEDGER-USAGE-2).
  - d. Given Claude Code read at 13:20 and a read at 14:05 that fails, then its numbers stay with "This is from 13:20." and the reason, the other cards are as they were, and Retry brings the new numbers.
  - e. Given a Muse Code report of 106% and 41%, then its lines read "Nothing left" and "59% left", and the foot "From Muse Code, with an answer at 13:40"; given the first one's reset at 14:00 past, then that line reads "Reset at 14:00, not read since".
  - f. Given Claude Code's profile Work on a key and its own on the person's sign-in, then one card stands for the second, and the line names "Claude Code, Work"; no program is started for it (LEDGER-USAGE-10).
  - g. Given a Claude Code turn that ends on its 5-hour limit while Usage is open, then the thread's line reads "5-hour limit of Claude Code is used up." with "Resets at 17:20", and within the next read the card says "Nothing is left until 17:20."
  - h. Given two Cursor profiles, then one line names Cursor once, with the way to its maker's page, and given two Muse Code profiles, then one card names both.
  - i. Given a restart after a reading, then the cards show the last numbers with their time in the first answer, and the new ones follow.
  - j. Given limits of 1,440, 10,080, 4,320, 2,160 and 90 minutes, then they read "Daily limit", "Weekly limit", "3-day limit", "36-hour limit" and "90-minute limit"; given a gateway's limit without a name, "Limit of the gateway".
- **Test hooks:** `data-tb="usage.account"` with `data-tb-account`, `data-tb-harness` and `data-tb-state="reading|read|after-turn|reset-since|nothing|no-limits|too-old|failed"`; `data-tb="usage.limit"` with `data-tb-limit` and `data-tb-used` (USAGE-PACE-01); `data-tb="usage.stopped"` with `data-tb-then="extra|credits|none"`; `data-tb="usage.from"` with `data-tb-from="harness|turn|gateway"`; `data-tb="usage.page"`; `data-tb="usage.without"` with `data-tb-why="silent|key|service|endpoint|own-provider|signed-out"`; `settings.address`; `harness.colour`; schemas `usageLimits`, `turnLimit`.
- **Sources:** `src/agent-usage-limits.mjs:1-271`; `src/muse-subscription-usage.mjs:1-28`; `src/agent-runtime-manager.mjs:1801-1849`; `src/gui-server.mjs:480-485`, `:2731-2739`; `ui/src/components/UsagePage.jsx:20-24`, `:111-116`, `:279-287`; HARNESS-STATE-01; HARNESS-SIGNIN-01; CONV-LIMIT-01; LEDGER-USAGE-2, LEDGER-USAGE-7, LEDGER-USAGE-8, LEDGER-USAGE-10, LEDGER-USAGE-15, LEDGER-USAGE-19, LEDGER-USAGE-23, LEDGER-USAGE-27, LEDGER-USAGE-29.

### USAGE-PACE-01 Whether it will last, and which way round limits read

- **Milestone:** M3.
- **What the person sees:** "Limits show", at the head of the first part, is What is left or What is used, and turns every limit in Trebell Code at once. As left, a bar is full when its time begins and runs empty, and its share reads "58% left". As used, it fills up, and the share reads "42% used". Amounts turn with it: "$17.90 of $50.00 left", "$32.10 of $50.00 used".

  A thin line across the bar stands where it would end now with even use. Behind it, in a word or two, stands what that means: "Lasts at this pace", or "Used up around 16:30 at this pace". The bar's tooltip says the same in numbers: "Even use would leave 65% now."

  A bar with 25% or less left takes the colour of what needs the person. At 10% or less it takes the colour of a failure, and "Almost used up" stands beside it, at none left "Nothing left".
- **States:** within even use / ahead of it / no mark (the harness does not say when the limit began or resets) / too early to say / almost used up / nothing left.
- **Data:** `nextUi.limitsAs`; a limit's `usedPercent`, `startsAtMs` and `resetsAtMs` (S3-70). Today Codex's bars show what is left and every other harness's what is used (`ui/src/components/UsagePage.jsx:260`, `:284`), with the colours changing at the same two points (`meterTone`, `:21`), and no bar has a mark.
- **Rules:**
  - The mark is where the time is: of a limit whose time is 35% gone, even use has used 35%.
  - The pace is what was used in the time that has gone. When it would use the limit up before it resets, the time it would is named: to five minutes for a limit of up to a day, to the hour for one of up to a week, else the day. Otherwise it lasts.
  - In the first tenth of a limit's time, before 5% of it is used, and once nothing is left, the pace is not put into words.
  - A share is a whole number, cut and never rounded up, so it never says more than is so: 90.7% left reads "90% left", anything left under one percent "Under 1% left", and anything used under one "Under 1% used". "Nothing left", "100% left" and "0% used" stand only for exactly that.
  - The colour never speaks alone, and never of the pace.
  - Marks, words and "Resets at" follow the clock with the window's minute, by the server's time (PRIN-THIN-01), with no request.
  - A bar is a meter for a screen reader: its name, its share, when it resets and its pace.
- **Checks:**
  - a. Given a 5-hour limit that resets at 17:20, 42% used, at 14:05, then the bar shows 58% with its mark at 65%, "58% left" and "Used up around 16:30 at this pace"; as used it shows 42% with the mark at 35%, "42% used" and the same words.
  - b. Given a weekly limit 19% used after 46% of its time, then it reads "Lasts at this pace".
  - c. Given the same 5-hour limit at 12:45, 20% used, then the mark stands and no words do.
  - d. Given 0.4%, 99.7% and 100% used, then as left they read "99% left", "Under 1% left" and "Nothing left", and as used "Under 1% used", "99% used" and "Nothing left".
  - e. Given 76% and then 92% used, then the bar changes its colour twice, and "Almost used up" stands at the second.
  - f. Given a limit with no reset time, then it has its share, no mark, no words and no time.
  - g. Given What is used picked, then every card, a gateway's limit and the budget turn at once, one request saves `{"nextUi":{"limitsAs":"used"}}`, and it is still so after a reload.
- **Test hooks:** `settings.row` with `data-tb-setting="usage.limitsAs"`, `settings.option` with `data-tb-value="left|used"`; `data-tb="usage.limit"` with `data-tb-limit`, `data-tb-used` (the share used, whole), `data-tb-even` (whole, or empty) and `data-tb-tone="usual|low|critical|none"`; `data-tb="usage.pace"` with `data-tb-state="lasts|runs-out"`.
- **Sources:** `ui/src/components/UsagePage.jsx:20-21`, `:258-261`, `:282-285`; `ui/src/usage-account.js:12-33`; `ui-next/src/sidebar/age-clock.ts`; PRIN-LOOK-01; PRIN-VOICE-02; LEDGER-USAGE-8.

### USAGE-CODEX-01 Codex's limits, credits and figures

- **Milestone:** M3.
- **What the person sees:** each Codex account has its card, whichever profile is in use. Codex can count several groups of models apart, each with a short and a long limit: the usual one goes by its times alone ("5-hour limit", "Weekly limit"), any other has its name behind it ("5-hour limit for code review"). Under them stands what the account has beside: its spending limit, with its amounts; its credits ("Credits: 1,250", "Credits without a limit", "Credits are left", "No credits"); and an earned reset (USAGE-RESET-01).

  When OpenAI takes no ordinary use of the plan now, one line says so and why:

  | `stop` | The line |
  |---|---|
  | `limit` | A limit is used up. Nothing is left until 17:20. |
  | `credits` | The credits of your workspace are used up. |
  | `workspace` | The limit of your workspace is reached. |
  | `other` | OpenAI takes no ordinary use of this plan at the moment. |

  "More from Codex" at the card's end, closed as it comes, holds Codex's own figures of the account: "Tokens in all", "Most on one day", "Days in a row" and "Longest turn"; for a Codex thread behind Usage a fifth, "This thread", with its tokens and under them "About $1.20" and "3.1 credits", each as far as Codex names it; and "Messages from your workspace", each with its kind in words.
- **States:** USAGE-LEFT-01's; the fold: closed / reading / open / a part of it could not be read, by name / no figures.
- **Data:** S3-71. The server asks the shared app-server of each Codex profile, whichever harness is active, as S3-34 does (`codexRead`, `src/gui-server.mjs:1962-1973`): the first two calls by itself, for the card. The window asks the other two as the fold opens, and USAGE-RESET-01's, through `POST /api/codex/own`, whose table gains them.

  | The call and what it takes | What is used of its answer |
  |---|---|
  | `account/read` `{"refreshToken":false}` | `account`: `email`, `planType`; `requiresOpenaiAuth`: false makes the account `own-provider` |
  | `account/rateLimits/read` `{"excludeResetCreditDetails":false}` | the groups in `rateLimitsByLimitId` when it has any, else the one in `rateLimits`. Of a group: `limitId`, `limitName`, `planType`; `primary` and `secondary`, each `usedPercent`, `windowDurationMins`, `resetsAt` in seconds; `credits`, `{unlimited, balance, hasCredits}`; `individualLimit`, `{used, limit, remainingPercent, resetsAt}`; `rateLimitReachedType`. Beside them `ordinaryUsageAllowed` and `rateLimitResetCredits` |
  | `account/usage/read` `{"threadId"}`, or `{}` without a Codex thread | `summary`: `lifetimeTokens`, `peakDailyTokens`, `currentStreakDays`, `longestRunningTurnSec`; `threadUsage`: the sum of `groups[].totalTokens`, `estimatedUsageUsdMicros`, `estimatedUsageCreditsMicros` |
  | `account/workspaceMessages/read` `{}` | `messages[]` while `featureEnabled`: `messageType`, `messageBody` |

  They become USAGE-LEFT-01's fields so:

  | Field | From |
  |---|---|
  | `id` of a limit | the group's id with `:primary`, `:secondary` or `:spend` |
  | `name` | `limitName`, else the group's id; null for the group `codex` and for the only one |
  | `windowMins` | `windowDurationMins`. Where it is missing the two read "Short limit" and "Long limit", with the group's name behind them |
  | the spending limit | `individualLimit`: `money` true, `usedPercent` 100 less `remainingPercent`, `amount` with both numbers and `unit` null, as Codex names none |
  | `credits` | `{"kind":"unlimited"}`, `{"kind":"amount","amount":1250}` with a `balance`, else `some` or `none` by `hasCredits`. A balance that is no number shows as it came. `then` of the limits is `credits` for all but `none` |
  | `stop` | null while `ordinaryUsageAllowed` is not false and no `rateLimitReachedType` is given; else `credits` for the types that end in `credits_depleted`, `workspace` for those that end in `usage_limit_reached`, `limit` for `rate_limit_reached`, in either spelling (`rateLimitReachedLabel`, `ui/src/usage-account.js:41-54`), and `other` with no type |

  Of what Codex says by itself, `account/updated`, `account/rateLimits/updated` and `modelProvider/authRecoveryCompleted` make the server read that account again 100 ms later and push it, from whichever thread they come, as the page does today for the one it shows (`ui/src/components/UsagePage.jsx:135-159`). The open fold reads its figures again when a push says that turns were recorded (WIRE-USAGE-02).

  ```
  → POST /api/codex/own {"profile":"codex-work","call":"account/usage/read","params":{"threadId":"th-52"}}
  ← {"result":{"summary":{"lifetimeTokens":412000000,"peakDailyTokens":18200000,"currentStreakDays":12,"longestRunningTurnSec":5400},
     "threadUsage":{"groups":[{"totalTokens":412000}],"estimatedUsageUsdMicros":1200000,"estimatedUsageCreditsMicros":3100000}}}
  ```

- **Rules:**
  - The plan in the card's head is the one the limits' answer names, else the sign-in's, which keeps the plan from before a change until it is renewed. "unknown" names none (LEDGER-USAGE-19, P-277).
  - A Codex on a model provider that takes no sign-in shows nothing of an account that is still stored: no limits, no plan, no address, no reset (LEDGER-USAGE-19).
  - What Codex does not give is left out and never made up: no line for a missing limit, no time for a missing reset, no figure for a missing sum (LEDGER-USAGE-27).
  - The spending limit is the account's own and stands apart from credits and from the budget of USAGE-BUDGET-01.
  - The fold is read when it is opened. A figure that could not be read is named by what it is ("Could not read Codex's figures."), and the others stand.
- **Checks:**
  - a. Given Codex at 20% used, when it says that its limits changed and answers 65%, then the card reads "35% left" with no press, and its figures are not read for that; given a turn of any thread that ends with the fold open, then "Tokens in all" follows (LEDGER-USAGE-12).
  - b. Given an answer with the groups `codex` (300 and 10,080 minutes) and `review`, named "code review" (300 minutes), then the card has "5-hour limit", "Weekly limit" and "5-hour limit for code review" (LEDGER-USAGE-27, LEDGER-USAGE-30).
  - c. Given credits of 1250, unlimited ones, some without a number and none, then the line reads "Credits: 1,250", "Credits without a limit", "Credits are left" and "No credits"; given `individualLimit` with 12 used of 50 and 76 `remainingPercent`, then "Spending limit" reads "76% left" with "38 of 50 left" and its reset (LEDGER-USAGE-30).
  - d. Given `ordinaryUsageAllowed` false with `workspace_member_credits_depleted`, then the line reads "The credits of your workspace are used up."
  - e. Given a sign-in on Pro and an answer that names Plus, then the card reads "ChatGPT Plus"; given `requiresOpenaiAuth` false, then the card goes and the line names a model provider of its own (LEDGER-USAGE-19).
  - f. Given the fold opened over a Codex thread, then the five figures stand there, and the workspace's messages with their kinds; given an answer without credits for the thread, then its tokens and cost stand alone; given the messages failing, then the figures stay and that part says so (LEDGER-USAGE-31).
  - g. Given Claude Code as the app's harness and two Codex accounts, then both have their cards.
- **Test hooks:** `data-tb="usage.account"`, `data-tb="usage.limit"`; `data-tb="usage.credits"` with `data-tb-kind="amount|unlimited|some|none"`; `data-tb="usage.stopped"` with `data-tb-why="limit|credits|workspace|other"`; `data-tb="usage.codexMore"` with `aria-expanded`; `data-tb="usage.codexFigure"` with `data-tb-figure="lifetime|peak|streak|longest|thread"`; `data-tb="usage.codexMessage"`; schemas `usageLimits`, `codexAnswer`.
- **Sources:** `ui/src/components/UsagePage.jsx:71-97`, `:134-159`, `:217-226`, `:253-278`; `ui/src/usage-account.js:1-54`; `ui/src/components/HarnessToolsPage.jsx:666-690`; HARNESS-CODEX-01; LEDGER-USAGE-12, LEDGER-USAGE-19, LEDGER-USAGE-27, LEDGER-USAGE-30, LEDGER-USAGE-31.

### USAGE-RESET-01 Using an earned reset

- **Milestone:** M3.
- **What the person sees:** a Codex account that has earned one says "1 earned reset" or "2 earned resets", with "It starts a used limit anew before its time." and "Use one". A press asks: "Use an earned reset of Codex now?", "It starts a limit anew at once, and cannot be given back.", with "Use the reset" and Cancel, where the keyboard starts. While it runs the button reads "Using it". Then the card says what came of it, and shows the limits as they are now:

  | What came of it | The card says |
  |---|---|
  | `reset` | The limit started anew. |
  | `nothingToReset` | There is no limit it could start anew now. |
  | `noCredit` | There is no earned reset any more. |
  | `alreadyRedeemed` | This reset was used already. |
  | Codex refused | Could not use the reset. (with Codex's reason) |
  | Codex stopped before it answered: the reset is gone | The reset was used. |
  | the same: the reset is still there | The reset was not used. (with the reason; "Use one" is offered again) |
  | the same: Codex does not answer again within 2 minutes | It is not known whether the reset was used. The next reading of the limits tells. (that reading then turns it into one of the two above) |

- **States:** none earned (no line) / earned / asking / using it / done, with what came of it.
- **Data:** `rateLimitResetCredits` `{"availableCount","credits":[{"id","status"}]}` in the limits' answer; `resets` in the account is `{"count":1,"next":"credit-1"}`, `next` the first that is `available`, or null. S3-71: `account/rateLimitResetCredit/consume` `{"idempotencyKey","creditId"}` through `POST /api/codex/own`, a job of the kind `codex.action`, which reads the limits again before it ends. Its `result` is Codex's own answer, `{"outcome":"reset"}`. When Codex's process ends first the job goes on: once Codex answers again, it reads the limits and tells by the reset itself whether it was used, `credits` no longer holding it as `available`, or without an id by the smaller count; its `outcome` is then `used`, `notUsed` or `unknown`. Today the window works that out, and only while it stays open (`ui/src/components/UsagePage.jsx:65-97`, `:202-216`).

  ```
  → POST /api/codex/own {"profile":"codex-work","call":"account/rateLimitResetCredit/consume","params":{"idempotencyKey":"5d0e…","creditId":"credit-1"},"item":"credit-1","job":true}
  ← {"method":"trebell/job/changed","params":{"job":{"id":"job-98","kind":"codex.action","target":{"harness":"codex","profile":"codex-work","call":"account/rateLimitResetCredit/consume","item":"credit-1"},"state":"done","step":null,"result":{"outcome":"reset"},"error":null}}}
  ```

- **Rules:**
  - One at a time for an account, and one press is one use (COMPONENT-PRESS-01).
  - A try whose end is not known is made again with the same `idempotencyKey`, so that no second reset can go for it.
  - What came of it stays in the card until Refresh is pressed, another reset is used or Usage is closed. A reading that Trebell Code makes by itself does not take it away (LEDGER-USAGE-17).
  - A window that opens meanwhile shows it under way, and a window that was closed shows its end when it opens (SETTINGS-JOB-01).
- **Checks:**
  - a. Given one earned reset, when the person presses "Use one" and then Escape, then nothing is sent and the keyboard is on the button.
  - b. Given a Codex that resets the limit, then the card reads "The limit started anew." and "100% left", and the line of the earned reset goes.
  - c. Given a Codex whose process ends before it answers, with the reset still there afterwards, then the card reads "The reset was not used." with the reason, and "Use one" works; given it gone, then "The reset was used.", and nothing says that it could not be.
  - d. Given a reset used and Codex's process ending after that, then what the card said stays once the limits were read again.
  - e. Given a double click on "Use the reset", then one call goes out.
- **Test hooks:** `data-tb="usage.reset"` with `data-tb-count` and `data-tb-state="earned|using|done"`; `data-tb="usage.resetUse"`; `data-tb="dialog.useReset"` with `dialog.confirm` and `dialog.cancel`; `data-tb="usage.resetSaid"` with `data-tb-outcome="reset|nothingToReset|noCredit|alreadyRedeemed|refused|used|notUsed|unknown"`; `data-tb="job"` with `data-tb-job="codex.action"`.
- **Sources:** `ui/src/components/UsagePage.jsx:65-97`, `:202-216`, `:265-266`; HARNESS-CODEX-01; LEDGER-USAGE-17.

### USAGE-PLANS-01 What OpenCode and Antigravity say themselves

- **Milestone:** M3.
- **What the person sees:** an OpenCode 2 that is connected to OpenCode's own service has a card with "OpenCode Go" as its plan, "5-hour limit", "Weekly limit" and "Monthly limit", and under them each spending limit of its workspace, by its name and with its amounts. Antigravity has a card for each of its profiles, with a 5-hour and a weekly limit for each group of models its plan counts apart ("5-hour limit for Gemini Pro").

  An OpenCode that is connected to other providers alone reads "This account has no limits to show." An older Antigravity or OpenCode 2 says from which version on it tells (`too-old`), with Update.
- **States:** USAGE-LEFT-01's.
- **Data:** S3-72.
  - The file of releases (`src/harness-releases.mjs`) gains a list of its own, `HARNESS_LIMITS_FROM`, the first version of a harness that says what is left: `1.5.22` for Antigravity, and for OpenCode the first 2.x whose server has the call, which whoever builds it finds in OpenCode's own list of calls (`@opencode/client` 2.0.24 has none). An OpenCode 1.x has none and is `silent`.
  - OpenCode: the server Trebell Code runs for the profile, or the one at the profile's address, is asked under its own sign-in through its client (`@opencode/client`, `src/opencode2-agent-session.mjs:16-25`), raised for this to the release that has the call. Its answer goes through today's reader (`openCodeUsageResponseToLimits`, `src/agent-usage-limits.mjs:219-237`): `usage` with `rolling`, `weekly` and `monthly`, each `{percent, resetsAt}`, one of them missing being a read that failed. The reader gains the workspace's spending limits, with `money` true, `name` and `amount`.
  - Antigravity: the profile's program (HARNESS-ANTIGRAVITY-01), with that profile's home, answers the question for its limits as its own help of that version gives it, in a run of its own that starts no conversation. Of each group: its name, what is left or used, and when it resets.
  - Their limits in the answer of S3-70, with the ids they keep from one reading to the next:

  ```
  {"id":"opencode-go-5h","windowMins":300,"month":false,"money":false,"name":null,"model":null,"usedPercent":40,"amount":null,"startsAtMs":1766543700000,"resetsAtMs":1766561700000,"then":null}
  {"id":"opencode:spend:1","windowMins":null,"month":false,"money":true,"name":"Team","model":null,"usedPercent":33.333,"amount":{"used":20,"limit":60,"unit":"USD"},"startsAtMs":null,"resetsAtMs":null,"then":null}
  {"id":"antigravity:gemini-pro:5h","windowMins":300,"month":false,"money":false,"name":null,"model":"Gemini Pro","usedPercent":12,"amount":null,"startsAtMs":1766543700000,"resetsAtMs":1766561700000,"then":null}
  ```

- **Rules:**
  - Each is asked through its own program under its own sign-in. Neither the key OpenCode stores nor the sign-in in Antigravity's home is read, and no service of theirs is asked directly.
  - The question starts no conversation and sends nothing to a model.
  - An answer in a shape this version does not know is a read that failed, with the reason. It is never drawn as 0% used.
- **Checks:**
  - a. Given a scripted OpenCode 2 server that answers 40%, 12% and 3% with their resets, and one spending limit of $20 of $60, then the card has four lines, "60% left", "88% left", "97% left" and "66% left" with "$40.00 of $60.00 left"; given an answer without `monthly`, then the card says it could not be read.
  - b. Given OpenCode 2 with Anthropic alone connected, then its card says that the account has no limits to show, and given an OpenCode 1.x, its line says that it does not say what is left.
  - c. Given Antigravity 1.5.4, then its card names 1.5.22 with Update; after the update it shows its limits, with no reload.
  - d. Given two Antigravity profiles signed in to two accounts, then two cards stand there, each read in its own home.
  - e. Given these reads, then no file of either harness that holds a sign-in was opened, and no turn or conversation was made.
- **Test hooks:** `data-tb="usage.account"`, `data-tb="usage.limit"`; a scripted OpenCode server and a scripted program record what they were asked.
- **Sources:** `src/agent-usage-limits.mjs:7`, `:219-237`, `:261-271`; `src/agent-runtime-manager.mjs:1843-1847`; `src/opencode2-agent-session.mjs:16-25`; `src/harness-releases.mjs:13-23`; HARNESS-ANTIGRAVITY-01; HARNESS-VERSION-01.

### USAGE-BUDGET-01 A budget for a month

- **Milestone:** M3. **Waits for the owner**, who has not said yes to it (no ledger row and no feature asks for it). It can be left out with this item alone.
- **What the person sees:** "Set a budget" stands at the first part's top. A press opens a field, "Budget for a month", in dollars: "Counts what is billed by use. It tells you at 80% and at the full amount, and stops nothing." With an amount the row reads as a limit: "Budget for December", the bar with its mark of even use, "$17.90 of $50.00 left", "Resets on 1 Jan". A press on the amount opens the field again; empty means none.

  At 80% and once it is used up a notice says so, wherever the person is: "80% of your budget for December is used." and "Your budget for December is used up.", with Open and Dismiss.
- **States:** none / set / over 80% / used up / with turns it cannot count.
- **Data:** S3-78. The setting `monthBudget`, `null` as it comes, or `{"amount":50,"currency":"USD"}`, an amount above 0, saved with Enter or when the field is left (SETTINGS-SAVE-01); any other is refused with `setting-refused`. `budget` in `GET /api/usage/limits` is what came to it: `{"amount":50,"currency":"USD","used":32.1,"about":true,"noPrice":3,"startsAtMs":1764527400000,"resetsAtMs":1767205800000}`. The server sums it when a record is written, a price changes or a month begins, and pushes it with `at`, `80` or `100`, the first time one of the two is passed in a month (WIRE-USAGE-02).
- **Rules:**
  - It counts the turns that are billed by use (`billed` `use`, S3-65), on every harness, in every place, in the month of this computer's calendar. What a plan covers is not in it, nor are chats outside Trebell Code, of which nothing says how they were billed.
  - A turn without a price cannot be counted, and the row says so: "3 turns without a price are not in it."
  - It never holds up or ends a turn, a queue or a draft, and is no limit of a plan (PROVIDER-FALLBACK-01).
  - Each notice comes once a month, in every window, and a dismissed one does not come back in that month, after a reload either (`budgetSaid` in `trebell-next:usage`, `"2025-12:80"`). The second takes the first's place. A higher budget takes both away.
- **Checks:**
  - a. Given $50 and turns of Trebell Native for $32.10 this month, then the row reads "$17.90 of $50.00 left"; given a Claude Code turn on a plan worth $9, then nothing changes.
  - b. Given $39.90 used and a turn of $0.20, then one notice says that 80% is used, in both open windows; dismissed in one and that window reloaded, it does not come back there.
  - c. Given the budget used up while a turn runs with two messages queued, then the turn ends as it would and the queue goes on.
  - d. Given 0, -5 and "ten" typed, then the field reads "A budget is an amount above 0." and the saved one stays; given it emptied, then the row is "Set a budget" again and no notice comes.
  - e. Given the first day of the next month, then the bar is full again with no press.
- **Test hooks:** `settings.row` with `data-tb-setting="usage.budget"`; `data-tb="usage.budget"` with `data-tb-used` and `data-tb-state="none|set|low|over"`; `settings.fieldError`; `data-tb="notice"` with `data-tb-kind="budget"` and `data-tb-at="80|100"`.
- **Sources:** `src/trebell-state.mjs:634-655`; PROVIDER-PRICE-01; LAYOUT-NOTICES-01; USAGE-PACE-01.

## What you used

### USAGE-USED-01 What the turns used and cost

- **Milestone:** M3.
- **What the person sees:** at the part's head three choices in one line: the time (Last 24 hours, 7 days, 30 days, 90 days, 1 year, All), the place (Everywhere, This computer, each WSL system and linked computer by its name), and Cost or Tokens, which decides what the chart and the models go by. The first time it is 30 days, Everywhere and Cost. While every turn ran on this computer the place is not there.

  Under them six figures, each with its lines when there is something to say:

  | Figure | What it is | Its line |
  |---|---|---|
  | Cost | what the turns came to (PROVIDER-PRICE-01), "About" before it when any of it was worked out from prices | what plans cover: "Your plans cover about $10.93 of it."; what has no price: "12 turns have no price: glm-5.3", with "Set a price", which opens Prices at the first of them |
  | Tokens | all that were sent and written | "3 turns came with one number, so they are in no other figure: Cursor" |
  | New input | sent fresh | "1.2M of it kept for later requests" |
  | Stored input | what the provider still had from an earlier request | what it saved (USAGE-SAVED-01) |
  | Output | what the models wrote, their thinking too | "820k of it thinking", or who does not say it: "Claude Code does not say how much of it was thinking." |
  | Turns | how many there were in that time | "31 chats outside Trebell Code count too." (USAGE-OUTSIDE-01) |

  With no turn in the time that is picked, the figures read 0 and "$0.00", and the chart, Models and The latest turns each say "No turns in this time." Before the first turn ever the whole part says "What your agents use stands here after their first turn."
- **States:** not read yet / reading, "Reading what you used" / read / read, with nothing in that time / nothing ever / the figures before, dimmed, while another time is read / could not be read. The cost: known / worked out / known for some turns / "No price".
- **Data:** S3-74, `GET /api/usage/summary?time=30d&zone=Asia/Kolkata&place=local`: `time` is `24h`, `7d`, `30d`, `90d`, `1y` or `all`; `zone` is the time zone the window is in, by its name; `place` is `local` or an environment's id, and everywhere without it. Today the page reads up to 5,000 records of a rolling number of days and adds them up itself (`ui/src/components/UsagePage.jsx:98-110`, `:171-177`, `:288-293`; `usage`, `src/trebell-state.mjs:656-674`); that route stays for the classic UI.

  ```
  ← {"time":"30d","fromMs":1764009000000,"toMs":1766550000000,"by":"day","turns":212,"chatsOutside":0,
     "tokens":{"newInput":1900000,"storing":1200000,"stored":36000000,"output":2100000,"whole":0,"thinking":820000},
     "cost":{"amount":45,"about":true,"onPlans":10.93,"onPlansAbout":true},"saved":{"amount":31.2,"unknown":[{"harness":"native","provider":"hcnsec","id":"glm-5.3","name":"glm-5.3"}]},
     "records":{"count":4211,"firstAtMs":1741717800000,"keepDays":null},
     "noPrice":{"turns":12,"models":[{"harness":"native","provider":"hcnsec","id":"glm-5.3","name":"glm-5.3"}]},
     "oneNumber":{"turns":0,"harnesses":[]},"noThinking":["claude"],
     "places":[{"id":"local","name":null},{"id":"wsl-ubuntu","name":"Ubuntu"}],"pricesAsOf":"2025-12-25",
     "bars":[{"startMs":1764009000000,"harnesses":{"codex":{"tokens":1800000,"cost":0.62,"about":true,"noPrice":0}}},{"startMs":1764095400000,"harnesses":{}}],
     "models":[{"harness":"codex","provider":null,"id":"gpt-6-luna","name":"GPT-6 Luna","turns":140,"noCost":0,"onPlan":140,"lastAtMs":1766549000000,
        "tokens":{"newInput":800000,"storing":0,"stored":17000000,"output":600000,"whole":0},"cost":{"amount":1.825,"about":true,"tokens":18400000,"kinds":{"newInput":0.2,"storing":0,"stored":0.425,"output":1.2}},
        "price":{"by":"public","maker":"openai","newInput":0.25,"storing":null,"stored":0.025,"output":2},"countedIn":["gpt-6-luna-preview"]}]}
  ```

  `newInput` leaves out what was stored for later, `storing`; the figure New input is both together. `whole` are the tokens of turns that came with one number (USAGE-COUNT-01). `onPlans` is what plans cover of the cost, and `onPlansAbout` whether any of that was worked out. `saved.unknown`, `noPrice.models` and `oneNumber.harnesses` name who the line under a figure names, and `noThinking` the harnesses of that time that count thinking in their output with no number for it (Claude Code today, `ui/src/components/UsagePage.jsx:25-27`). `records` is for the last part (USAGE-HISTORY-01). `bars` has every hour or day of the time, empty ones too, and for All starts with the first record's day; the example cuts it short. `models` has one row more for each model and carries what the closer look shows (PROVIDER-LOOK-01); `kinds` is null where the harness named one sum, and `cost.tokens` are those of the turns whose cost is known. The numbers here are made up.

  The server adds up in the database (`src/usage-sums.mjs`), by the hours or days of the window's zone (`src/usage-times.mjs`) and by what a price hangs on (`src/usage-parts.mjs`). A time is cut where the zone's clock is put forward or back and where a public price changes, so that each piece has one of both. It works the costs out of those sums with `turnCost` (S3-64) and `modelsCountAs` (S3-66), so no window and no answer holds the single records. It reads two weeks at a time and lets the server's other work in between. A turn that runs is in it with what it used so far.
- **Rules:**
  - A time counts whole hours or days of the window's own calendar: "Last 24 hours" is the running hour and the 23 before it, "7 days" today and the 6 before. A turn belongs to the hour in which it ended, and one that runs to this one, with its use so far where its harness says it.
  - Every token counts once, whichever way a harness's record holds it (LEDGER-USAGE-11, LEDGER-USAGE-28): Claude Code's and OpenCode's leave what was stored out of the input, the others' hold it in (`usageTokens`, `ui/src/usage-pricing.js:3-11`), and OpenCode's leave the thinking out of the output (`src/agent-relay.mjs:463-465`). The four kinds and the turns with one number add up to Tokens.
  - "About" stands before a cost as soon as one part of it was worked out. A cost nobody can know is "No price", never "$0.00". Up to three models without a price are named, then how many more: "glm-5.3, qwen4, local-small and 2 more".
  - What plans cover is what the same tokens cost by use (`billed` `plan`, S3-65). A turn from before that was kept is not counted as either.
  - What a harness does not say of its thinking is not counted as none (LEDGER-USAGE-1): with others beside it the line reads "820k of it thinking, not counting Claude Code."
  - The places come with the sums. A read that fails keeps the ones that were there (LEDGER-USAGE-21), and a system that was removed goes on with its turns under its last name.
  - This computer is called that, also for turns from before places were kept (LEDGER-USAGE-6).
  - From M4 the switch between cost and tokens is a command too, `usageUnit`, which works while Usage is open (KEYS-TABLE-02).
- **Checks:**
  - a. Given the first read held, then no figure stands there and nothing says that there is none; given it answers with no turn, then the figures read 0, the cost "$0.00", and the three lists "No turns in this time." (LEDGER-USAGE-13).
  - b. Given turns 10, 12 and 40 days ago, then 30 days reads 2 turns, 7 days none, 90 days 3.
  - c. Given a Claude Code turn with 6 tokens of new input, 2,000 kept, 30,000 stored and 800 written, then Tokens reads "32.8k", New input "2.0k" with "2.0k of it kept for later requests", Stored input "30.0k" and Output "800"; given a Codex turn whose record says 10,000 in, 8,000 of them stored, and 500 out, then New input has 2,000 more and Tokens 10,500 (LEDGER-USAGE-11, LEDGER-USAGE-28).
  - d. Given a turn on glm-5.3 at HCNSec.cn beside others with a cost, then the Cost says that 1 turn has no price and names it; "Set a price" opens it in Prices, and once a price is saved and Usage opened again, the line is gone.
  - e. Given Claude Code turns on a plan for $9.10 and Trebell Native's for about $3.30, then the Cost reads "About $12.40" and its line "Your plans cover $9.10 of it."
  - f. Given turns of a WSL system named Ubuntu, then the place offers Everywhere, This computer and Ubuntu; given Ubuntu picked and the next read failing, then all three are still offered.
  - g. Given 200,000 records, then the answer for All comes within 500 ms, and no other request of the server waits for it longer than 50 ms.
  - h. Given an OpenCode turn whose record has 1,000 of input, 200 of output, 300 of thinking and 5,000 stored, then Tokens has 6,500 more, New input 1,000, Stored input 5,000 and Output 500, with 300 of it thinking.
  - i. Given a window in Nepal's time zone and a turn that ended at 00:10 there, then it stands on that day and not on the one before.
- **Test hooks:** `data-tb="usage.time"` and `data-tb="usage.place"` with `data-tb-value`; `data-tb="usage.unit"` with `data-tb-value="cost|tokens"`; `data-tb="usage.figure"` with `data-tb-figure="cost|tokens|newInput|stored|output|turns"`; `data-tb="usage.figureLine"` with `data-tb-says="plans|noPrice|oneNumber|kept|saved|thinking|outside"`; `data-tb="models.setPrice"`; `data-tb="usage.none"`; schema `usageSummary`.
- **Sources:** `ui/src/components/UsagePage.jsx:10-39`, `:98-110`, `:171-177`, `:228-248`, `:288-293`; `src/trebell-state.mjs:656-674`; PROVIDER-PRICE-01; PROVIDER-SAME-01; LEDGER-USAGE-1, LEDGER-USAGE-6, LEDGER-USAGE-11, LEDGER-USAGE-13, LEDGER-USAGE-28.

### USAGE-SAVED-01 What stored input saved

- **Milestone:** M3.
- **What the person sees:** the line under Stored input says what came off because a provider still had earlier input: "It saved about $31.20." While that is nothing, or storing has cost more so far, it reads "It has saved nothing yet." Where it cannot be known it says so and for whom: "What it saved cannot be known without a price: glm-5.3", or, with others beside it, "It saved about $31.20, not counting glm-5.3."
- **States:** saved / nothing yet / not known for some / not known at all / no line, with neither storing nor stored input in that time.
- **Data:** `saved` of `turnCost` (S3-64), added up in `saved` of the sums (S3-74): what a turn's input would have cost had all of it been new input, less what it did cost. So the higher price some makers take for storing input counts against it.
- **Rules:**
  - It is worked out from prices always, so it reads "about", also for a harness that names its costs: those name one sum for a turn, and the public price of the model tells the difference. A price of the person's own goes before the public one.
  - A model with neither, or whose price names no price of its own for stored input, is not known.
  - For turns on a plan it is what they would have cost by use, as the Cost is.
- **Checks:**
  - a. Given a model at $3 for new, $3.75 for storing and $0.30 for stored input, with 1,000,000 tokens of stored and 100,000 of storing input, then it saved $2.70 less $0.075: "It saved about $2.63."
  - b. Given a first turn alone, with 100,000 tokens of storing input and none stored, then the line reads "It has saved nothing yet."
  - c. Given Claude Code turns that name their cost, on a model with a public price, then the line has an amount; given a model with no price, then it names the model.
- **Test hooks:** `data-tb="usage.figureLine"` with `data-tb-says="saved"` and `data-tb-state="saved|none|part|unknown"`.
- **Sources:** `ui/src/usage-pricing.js:20-27`; `ui/src/components/UsagePage.jsx:290`; PROVIDER-PRICE-01; LEDGER-USAGE-11.

### USAGE-CHART-01 The chart and its numbers

- **Milestone:** M3.
- **What the person sees:** "By the day", or "By the hour" for the last 24 hours: one bar for each, the newest at the right, as high as its cost or its tokens and split by harness, Trebell Native at the foot and the others over it in the usual order. A scale at the left has three or four round numbers with a thin line each; under the bars stand the first and the last day and as many between as fit.

  Over the chart stands who is in it, each harness with its colour. A press on one takes it out of the chart and its table, and another brings it back; a line then says "Hidden here: Codex. The figures above count them too."

  With the pointer over a bar, or the arrow keys on it, a tooltip names the day, the sum, and each harness with its amount. "The numbers" under the chart opens the same as a table: a row for each bar that has something, a column for each harness and one for all together.
- **States:** bars / nothing in that time / every harness hidden, "Every harness is hidden here." / the numbers closed or open.
- **Data:** `bars` of the sums (S3-74), which start at the window's own midnights and hours; the harnesses hidden and whether the numbers are open, in `trebell-next:usage`. Today one colour stands for all, by tokens alone, in days the window works out from the records (`ui/src/components/UsagePage.jsx:178-189`, `:295`).

  Each harness has a colour of its own for charts, as tokens:

  | Token | Dark | Light |
  |---|---|---|
  | `--chart-native` | #3E64BE | #254CAF |
  | `--chart-codex` | #E18056 | #DF7546 |
  | `--chart-claude` | #0DB5B0 | #29A4A0 |
  | `--chart-cursor` | #786600 | #746202 |
  | `--chart-grok` | #BF5189 | #B5407E |
  | `--chart-opencode` | #949932 | #888D22 |
  | `--chart-antigravity` | #9F583A | #85350E |
  | `--chart-muse` | #4FA1E4 | #4093D5 |

  The chart lies on a card, from which each of them stands out by 3:1. Any two of the first four, and any two neighbours in this order, can be told apart with the common kinds of colour blindness; of the others two can be close, which is why the tooltip names each part in its place. A theme of the person's own keeps the set of its mode. Harnesses the person added share the quiet text colour, as one part "Added harnesses" at the top; the tooltip and the table name each.
- **Rules:**
  - Days and hours are the viewer's: a turn made just after midnight east of UTC stands on the day its own time shows (LEDGER-USAGE-22).
  - A bar is at least 2 px wide and at most 24. Where the days of the time that is picked would be narrower ("1 year" in a narrow window, "All" after some years), the window adds them up into weeks, then months: the table goes the same way, and the heading reads "By the week" or "By the month". A week begins on the first day of the region's week (`Intl.Locale`, `getWeekInfo`), else on Monday.
  - Parts of a bar stand 2 px apart, and bars too where they are 6 px wide or more. A bar's top has round corners of at most 4 px, its foot stands flat on the line. A bar that has something is at least 2 px high, and a part of it that would be under 1 px is in the tooltip alone.
  - A colour belongs to its harness: it is the same whoever is hidden and whatever the order of their sums. It says nothing of a profile or of a state.
  - By cost, turns without a price are in no bar, and a line says how many: "12 turns without a price are not in the bars."
  - Nothing is told by colour alone: the tooltip, the names and the table say it too. The chart is one stop for Tab, which puts the tooltip at the newest bar; ArrowLeft, ArrowRight, Home and End move it, and a screen reader hears each bar as the tooltip has it. The names are switches.
  - A new reading changes the bars at once, with no motion of their own.
- **Checks:**
  - a. Given Trebell Native, Codex and Claude Code turns on one day, then that bar has three parts in this order from the foot, the tooltip names the day, the sum and the three, and the table's row has the same numbers.
  - b. Given Codex pressed, then its parts and its column go, the others keep their colours, the line reads "Hidden here: Codex. The figures above count them too.", and the figures stay; after a reload it is still hidden.
  - c. Given Last 24 hours at 14:05, then the last bar is the hour from 14:00 and the first the one from 15:00 of the day before.
  - d. Given a window in UTC+10 and a turn that ended at 00:30 there, then it stands on that day (LEDGER-USAGE-22).
  - e. Given 1 year in a modal 920 px wide, then there are 365 bars of 2 px; given a 700 px window, then 53 bars and "By the week".
  - f. Given Cost and a day with only unpriced turns, then that day has no bar and the line counts them; given Tokens, it has one.
  - g. Given the keyboard on the chart, when ArrowLeft is pressed twice, then the tooltip stands at the third bar from the right, and Escape takes it away before it closes Usage (COMPONENT-TIP-01).
- **Test hooks:** `data-tb="usage.chart"` with `data-tb-by="hour|day|week|month"` and `data-tb-unit`; `data-tb="usage.bar"` with `data-tb-start`; `data-tb="usage.barPart"` with `data-tb-harness`; `data-tb="usage.chartName"` with `data-tb-harness` and `aria-pressed`; `data-tb="tooltip"` over a bar; `data-tb="usage.mark"` for a number of the scale; `data-tb="usage.chartLine"` with `data-tb-says="hidden|noPrice"`; `data-tb="usage.numbers"` with `aria-expanded`.
- **Sources:** `ui/src/components/UsagePage.jsx:178-189`, `:295`; PRIN-LOOK-01; PRIN-MOTION-01; HARNESS-PROFILE-01; LEDGER-USAGE-22.

### USAGE-MODELS-01 By model

- **Milestone:** M3.
- **What the person sees:** "Models" has a row for each model in each harness, for Trebell Native with its provider, the largest first by cost or by tokens, as picked above. A row has the model's name, its harness, a thin bar and its share of the whole, its tokens, its turns, and its cost or "Set a price". Ten rows show, and "Show all 23" opens the rest. A press on a row opens the closer look (PROVIDER-LOOK-01).
- **States:** rows / one opened / nothing in that time.
- **Data:** `models` of the sums (S3-74). A model's name is the person's own for it (PROVIDER-OWN-01), or the one its harness's picker shows, as the server last read it, else its ID; Claude Code's own short names read as its picker has them, "Haiku", "Opus (1M context)" (`modelName`, `ui/src/components/UsagePage.jsx:28-33`), and a turn that names none "Model not named".
- **Rules:**
  - A model that two harnesses ran has a row for each, as each can cost differently (LEDGER-USAGE-20). Trebell Native's of two providers are two rows too.
  - A turn on several models counts in each of their rows with its own part, and once among the turns above.
  - By cost, models without one come last, by their tokens.
  - A model that counts as another is in that one's row, and one that is left out in none (PROVIDER-SAME-01).
  - The rows are one list for the keyboard (SETTINGS-LIST-01). A row that is open stays open when the time changes, while its model is still there.
- **Checks:**
  - a. Given a Claude Code thread on "Haiku" whose turn said that `claude-haiku-5-5` ran, then its row has that model's name; given a turn that named none, then "Haiku" (LEDGER-USAGE-1).
  - b. Given `muse-spark-1.3` in Trebell Native on Meta with a price of the person's own and in Muse Code, then two rows stand there, the first with a cost by that price (LEDGER-USAGE-20); given the same model at another provider, then its price is that provider's (LEDGER-USAGE-9).
  - c. Given 23 models, then ten rows show, and "Show all 23" puts the eleventh under the keyboard.
  - d. Given Tokens picked in place of Cost, then the rows are in the order of their tokens, and the one that was open still is.
- **Test hooks:** `data-tb="usage.model"` with `data-tb-model` (`<harness>:<provider>:<id>`), `data-tb-share` and `aria-expanded`; `data-tb="models.setPrice"`; `data-tb="usage.modelsAll"`.
- **Sources:** `ui/src/components/UsagePage.jsx:28-33`, `:171-177`, `:296`; PROVIDER-LOOK-01; PROVIDER-PRICE-01; LEDGER-USAGE-1, LEDGER-USAGE-9, LEDGER-USAGE-20.

### USAGE-TURNS-01 The latest turns

- **Milestone:** M3.
- **What the person sees:** the newest 100 turns of the time and place picked, one row each: when it ended, its thread, the place when there is more than one, the harness, with its profile when it has several, the models, the tokens and the cost. A press opens a row in its place: each model with its tokens by kind and its cost, and "Open the thread", which closes Usage and shows that turn. With more turns than that, the line under them says "The newest 100 of 2,140."
- **States:** reading, "Reading the latest turns" / rows / one opened / nothing in that time / could not be read, with or without the rows before.
- **Data:** S3-75, `GET /api/usage/turns` with the `time`, `zone` and `place` of S3-74. Today the page groups the records itself (`ui/src/components/UsagePage.jsx:230-243`, `:298`).

  ```
  ← {"all":2140,"turns":[{"id":"th-41:tu-8","kind":"turn","threadId":"th-41","turnId":"tu-8","title":"Fix the parser's offsets","atMs":1766549000000,"place":"local","harness":"claude","profile":"claude-default","tokens":61900,
      "cost":{"amount":0.0525,"about":false},"models":[{"id":"claude-opus-5-5","name":"Claude Opus 5.5","provider":null,"tokens":{"newInput":900,"storing":2000,"stored":56000,"output":2000,"whole":0},"cost":{"amount":0.05,"about":false},"counts":"itself","as":null},
      {"id":"claude-haiku-5-5","name":"Claude Haiku 5.5","provider":null,"tokens":{"newInput":600,"storing":0,"stored":0,"output":400,"whole":0},"cost":{"amount":0.0025,"about":false},"counts":"itself","as":null}]}]}
  ```

- **Rules:**
  - The rows are one list for the keyboard (SETTINGS-LIST-01).
  - A turn is one row however many models it used, the one it used most first (LEDGER-USAGE-4). Its cost reads "About" when any part was worked out, and "No price" only when no part has one. `title` is the thread's name as the feed gives it (WIRE-FEED-03), an archived one's too, empty for one without a name, which reads "Untitled thread", and null once it was deleted. `atMs` is when the turn ended, and of one that runs its last report.
  - What is no turn says what it is: a compaction Trebell Native made, "Compacting a thread"; a text a provider's model wrote, "A short text" (PROVIDER-TEXTS-01).
  - A model that counts as another, or not at all, is named as it ran, with "Counts as GPT-6 Luna" or "Not counted".
  - A thread that was deleted reads "A thread that is gone", and has nothing to open.
  - Chats outside Trebell Code are in the sums and not in this list.
- **Checks:**
  - a. Given a Claude Code turn whose subagent ran on Haiku, then one row names "Claude Opus 5.5, Claude Haiku 5.5" with "61.9k" and "$0.05", and opened, each has its own tokens and cost (LEDGER-USAGE-3, LEDGER-USAGE-4).
  - b. Given 103 turns, then 100 rows show, the line reads "The newest 100 of 103.", and the figure Turns 103.
  - c. Given a turn on two models of which one has a price, then its cost reads "About" with that part.
  - d. Given a turn in the WSL system Ubuntu and one here, then their rows read "Ubuntu" and "This computer" (LEDGER-USAGE-6).
  - e. Given a row opened with Enter and "Open the thread" pressed, then Usage closes and that turn is in view.
- **Test hooks:** `data-tb="usage.turn"` with `data-tb-turn-id`, `data-tb-kind="turn|compaction|text"` and `aria-expanded`; `data-tb="usage.turnModel"` with `data-tb-model`, in it `data-tb="usage.turnCounts"`; `data-tb="usage.turnOpen"`; `data-tb="usage.newest"`.
- **Sources:** `ui/src/components/UsagePage.jsx:14-17`, `:230-243`, `:298`; CONV-SCROLL-01; LEDGER-USAGE-3, LEDGER-USAGE-4, LEDGER-USAGE-6.

## What counts

### USAGE-COUNT-01 What a turn counts, and for which model

- **Milestone:** M3.
- **What the person sees:** each turn stands in the sums and in the latest turns with what it used itself, no more and no less, under the models that ran. In the composer the context meter's tooltip says what this turn and this thread came to: "This turn cost about $0.42" and "This thread cost about $3.10 so far", or "This thread cost at least $3.10 so far" where a turn of it has no price (COMPOSER-CONTEXT-01).
- **States:** a turn that runs (its use so far, where the harness says it) / ended / failed or stopped, counted with what it had used.
- **Data:** where a turn's use comes from:

  | Harness | Tokens | Cost | Filed under |
  |---|---|---|---|
  | Trebell Native | the sum of its model calls (`native.model.completed`, `src/native-agent-loop.mjs:2296-2303`) | prices | the provider and model each call went to |
  | Codex | what the thread's running total grew by while the turn ran (`src/codex-turn-usage.mjs:1-19`) | prices | the model Codex moved the turn to, else the thread's (`src/gui-server.mjs:765-768`, `:4296-4304`) |
  | Claude Code | what each model's running total grew by (`modelUsageGrowth` and `claudeTurnUsageRows`, `src/claude-agent-session.mjs:234-269`, `:1664-1680`) | its own, for each model | each model that ran, a record for each |
  | OpenCode | the sum of its steps, those of its subagents among them (`src/opencode-turn-use.mjs`); its answer has the last one alone | its own, of each step | each model that ran, a record for each |
  | Muse Code | the sum of its steps (`museTurnUsage`, `src/muse-agent-session.mjs:139-145`) | prices; its own estimate is not taken | the thread's model |
  | Cursor, Grok Build, Antigravity, one the person added | what comes with the end of its answer, else the last number it gave (`src/agent-relay.mjs:2916-2924`) | its own, where it names one | the thread's model |

  Each is kept by `recordUsage` (`src/trebell-state.mjs:634-655`; the relay's, `src/agent-relay.mjs:2236-2249`), with `parts` and `billed` (S3-65). S3-73 adds the `profile` it ran in, `split`, false where the harness gave one number for all its tokens, and `kind`, `compaction` or `text` for what is no turn. A turn's first record goes by the turn's id. Another model of it, and what it used before a restart that it went on after, have one of their own beside that, with the turn's `turnId`.

  S3-76, a Claude Code conversation that goes on in a new process. The totals of a result (`total_cost_usd`, `modelUsage`) run on through a process, and the server counts from nothing with each new one (`costBase` and `modelBase`, `src/claude-agent-session.mjs:1154-1156`), while a Claude Code can begin a conversation it opens again at that conversation's old totals: its first turn then counts all the turns before it once more (P-182). So the server keeps the last totals of each conversation as a note of its own beside the thread, which no window reads, `claudeTotals` `{"sessionId":"…","costUSD":1.1,"models":{"claude-opus-5-5":{"inputTokens":6100,"cacheCreationInputTokens":12000,"cacheReadInputTokens":98000,"outputTokens":3900,"costUSD":1.1}}}`, all of them 0 for one that begins here, and takes the first totals of a new process so:
  1. No count is lower than the kept one, and they grew by at least what the stream measured of this turn's own requests (`summedUsage`, `src/claude-agent-session.mjs:224-228`): they go on from the kept ones, and the turn counts the growth.
  2. Otherwise the process began at nothing, and the turn counts them whole.
  3. No totals are kept for the conversation (a chat that was brought in, a fork, a thread from an older Trebell Code, one that went on in a terminal since, WIRE-CLAUDE-02): the turn counts its own requests as the stream measured them, under the model they ran on, at that model's price. What subagents used is missing from that one turn, rather than the past counted again. From there the totals are kept.

  S3-79, what a thread came to. Beside `tokenUsage`, the answer that opens a thread and, with `phases` on, each `thread/tokenUsage/updated` (WIRE-USAGE-01) carry `cost`, worked out by the server with `turnCost`: `{"turn":{"amount":0.42,"about":true},"thread":{"amount":3.1,"about":true,"noPrice":0}}`. `turn` is the running or last turn, `thread` all of them with their compactions, the running one too, and `noPrice` how many of those have no cost; `amount` is null when nobody can know it. A turn on several models has a cost when one of them has.
- **Rules:**
  - A turn counts everything it used until it ended: each request after a tool, its subagents, a second model it called, a compaction in its middle, whether it finished, failed or was stopped (LEDGER-USAGE-5, P-279). A turn that failed before a request of its own counts what it cost itself, never the tokens of the turn before (LEDGER-USAGE-3).
  - It is filed under the model that ran, not the one picked: a turn that ran Sonnet in Plan mode with Haiku picked is Sonnet's (LEDGER-USAGE-24), and one that Codex moved to another model is that one's (P-273).
  - A turn whose harness gave one number has those tokens in Tokens alone and no cost, unless the harness named one: it does not say what was new and what was stored. A harness that gave none has no tokens and is no zero either: its turns count as turns.
  - A thread an agent started for a helper has turns of its own, which count there and not in the turn that started it.
  - A compaction Trebell Native makes between two turns, one the person asks Claude Code or OpenCode for, and a text a provider's model wrote (PROVIDER-TEXTS-01), are in the sums and in the latest turns, and are not counted as turns.
  - Trebell Code's own checks of a harness, a provider or a key count nothing.
- **Checks:**
  - a. Given a Codex turn of three requests, with 40,700 tokens in all, then it counts 40,700 and not the last request's; given Codex moving it to another model, then it is filed there (LEDGER-USAGE-5, P-273).
  - b. Given a Claude Code turn on Opus whose subagent used 1,000 tokens of Haiku, then Opus and Haiku each have their own tokens and cost, and the turn both (P-279).
  - c. Given a Claude Code turn of 124,000 tokens, and after it one that Claude Code compacted for $0.03 and whose request then failed, then the second counts $0.03 and 0 tokens (LEDGER-USAGE-3).
  - d. Given kept totals of 120,000 tokens and $1.10, and a new process whose first result says 132,000 and $1.21 after requests of 11,500, then the turn counts 12,000 and $0.11; given one that says 12,000 and $0.11, then the same (P-182).
  - e. Given kept totals of 5,000 tokens, and a first result of 40,000 after requests of 38,000, then the process began at nothing and the turn counts 40,000.
  - f. Given a chat that was brought in with 300,000 tokens behind it, or a thread forked from one with as many, then its first turn here counts its own requests alone; given the first turn of a new conversation, then it counts the whole of its result.
  - g. Given Haiku picked in Plan mode and a result that names Sonnet 5.5, then the turn is filed under Sonnet 5.5 (LEDGER-USAGE-24).
  - h. Given a Cursor turn that gave 12,000 as its one number, then Tokens has 12,000 more, no other figure moves, and the turn's cost reads "No price".
  - i. Given a Trebell Native turn on Meta with 42,232 tokens in and a price for its model, then the meter's tooltip and the latest turns give the same cost (LEDGER-USAGE-20).
  - j. Given an OpenCode turn of three steps for $0.01, $0.02 and $0.03 whose subagent asked `grok-code` for $0.001, then it counts $0.06 and $0.001, each under its model, and the next turn neither.
- **Test hooks:** schemas `usageRecord`, `threadCost`; `data-tb="composer.context"` with `data-tb-cost`; the server's tests drive scripted harnesses.
- **Sources:** the table's; `src/claude-agent-session.mjs:195-269`, `:1154-1156`, `:1664-1680`; `ui/src/App.jsx:509-530`; PROVIDER-PRICE-01; LEDGER-USAGE-3, LEDGER-USAGE-5, LEDGER-USAGE-24, LEDGER-USAGE-25, LEDGER-USAGE-26.

### USAGE-OUTSIDE-01 Work done outside Trebell Code

- **Milestone:** M3.
- **What the person sees:** in Records, "Also count chats outside Trebell Code": "What you ran in a terminal, in an editor, or before you had Trebell Code." It holds a switch each for Codex, Claude Code and OpenCode, as far as they are on this computer. Turned on, it asks first whether Trebell Code may read that harness's chats, when that was not answered yet (WELCOME-ASK-01), and a no leaves it off. Then it counts: the row says how far it is, and at the end "412 chats, since 3 Sep 2025". From then on those chats are in every figure, bar and model under their harness, and Turns says how many there were in that time.
- **States:** off / off, because Trebell Code may not read those chats, with "Allow it", which asks / asking / counting, with its share / counted, with how many and since when / some could not be read / could not count, with the reason and Retry.
- **Data:** S3-77. The setting `usageOutside`, `[]` as it comes, a list of `codex`, `claude` and `opencode`. A harness that `chatAccess` does not allow is refused with 403 and `"code":"chats-not-allowed"`. When it is saved, the server starts the job `usage.outside`, whose `percent` follows the chats and whose `result` is `{"harnesses":[{"harness":"codex","chats":412,"firstAtMs":1756850400000,"unread":3}]}`. While a switch is on, the window asks `POST /api/usage/outside {"job":true}` as Usage opens and on Refresh, which reads only what changed since. The job can be cancelled; a harness whose first count was not through is then off again.

  ```
  → POST /api/settings {"usageOutside":["codex","claude"]}
  ← 403 {"error":"Trebell Code may not read the chats of Claude Code.","code":"chats-not-allowed","harnesses":["claude"]}
  → POST /api/usage/outside {"job":true}
  ← 202 {"job":{"id":"job-91","kind":"usage.outside","target":null,"state":"running","step":"Reading the chats of Codex","percent":40,"startedAtMs":1766550000000,"endedAtMs":null,"canCancel":true,"needs":null,"result":null,"error":null}}
  ```

  | Harness | Where the use of its chats comes from |
  |---|---|
  | Codex | its own chat files, in `sessions` and `archived_sessions` of each profile's folder and of `~/.codex`, read as when chats are brought in (`src/agent-history-import.mjs:41-122`): each `token_count` record gives the chat's running total and the last request's, counted by turn as `src/codex-turn-usage.mjs` does, under the model of the turn's context |
  | Claude Code | its own SDK, in a process of its own for the folder of each profile (`CLAUDE_CONFIG_DIR`): the chats, those of scripts too (`listSessions`), and the entries of each with their times, its subagents' too (`importSessionToStore`, with a store that only counts). Each answer counts under its `model`, with its `usage` |
  | OpenCode | its own server: the chats and their answers, each with its tokens, cost, model and time (`session.list` and `message.list`; in 1.x `session.list` and `session.messages`) |

  What is found is kept as sums, for each chat, quarter of an hour and model, beside the records and marked `outside` (S3-73). A chat that is read again replaces its own.
- **Rules:**
  - Every chat counts, however old, also one of a folder that is gone, with none of the ceilings of the look for chats. What Codex ran for itself (a subagent, a review) counts with its tokens and is no chat of its own.
  - Nothing is counted twice, and rather one too few than one too many. Of a Codex chat, whose file names each turn, the turns with a record here are left out. Of the other two, and of a Codex file from before it named them, a chat that began here is left out whole, and one that was brought in counts up to the time it came in (`broughtIn`, SETTINGS-CHATS-01).
  - An answer that stands in several chats, as a fork holds a copy of what came before it, counts once: by its turn's id for Codex, its message's id for Claude Code, and its time, model and tokens for OpenCode.
  - The file in which OpenCode 2 keeps its chats holds its sign-ins too and is never opened: OpenCode itself is asked.
  - Reading sends nothing to a model and changes nothing in any chat. No text of a message is kept or shown: tokens, times, models and the chat's id are.
  - They count as this computer's. Their costs come from prices, but for OpenCode's own, say nothing of what a plan covered, and are in no budget.
  - Cleared records take the outside ones with them, and what was written before the clearing stays out from then on. The time that records are kept holds for them too (USAGE-HISTORY-01).
  - Turned off, or with the permission taken back, those sums go at once. No chat of the harness is touched.
  - A chat that cannot be read is counted among the unread: "3 chats could not be read." It stops no other.
- **Checks:**
  - a. Given Codex not asked yet, when its switch is pressed, then the question of WELCOME-ASK-01 stands there and nothing is read; after Yes the count runs, and after No the switch is off and says why.
  - b. Given a Codex folder with a chat run in a terminal, one that was run here, and one begun in a terminal and gone on with here, then the first counts, the second does not, and of the third the turns run in the terminal do.
  - c. Given a Claude Code chat whose answers each stand in three entries with one message id, a subagent's, and a fork of that chat with one answer more, then each answer counts once, the subagent's and the fork's own too, on the days they were written.
  - d. Given OpenCode 2, then its server is asked for its chats, and its database is not opened.
  - e. Given the count at 40% when the page reloads, then the row shows it going on; given Usage opened the next day with one chat gone on with since, then that chat alone is read.
  - f. Given Claude Code's switch turned off, then the figures are those of before, with no read of the chats.
- **Test hooks:** `settings.row` with `data-tb-setting="usage.outside"`, `settings.option` with `data-tb-value="codex|claude|opencode"`; `data-tb="usage.outsideSaid"` with `data-tb-harness` and `data-tb-state="off|not-allowed|counting|counted|failed"`; `data-tb="job"` with `data-tb-job="usage.outside"`; the ask's hooks; schema `usageOutside`.
- **Sources:** `src/agent-history-import.mjs:41-122`, `:252-272`; `src/codex-turn-usage.mjs:1-19`; WELCOME-ASK-01; SETTINGS-CHATS-01; SETTINGS-JOB-01.

### USAGE-HISTORY-01 How far back it goes, how long it is kept, and clearing it

- **Milestone:** M3.
- **What the person sees:** "Records", the last part, says from which day on Trebell Code has records, and how long they are kept: "Trebell Code has records since 12 Mar 2025. They are kept for good.", with "Change it in Storage". Then come the chats outside (USAGE-OUTSIDE-01) and "Clear records".

  "Keep usage records" stands in Storage, under More: "What each turn used and cost, for the Usage window." Always, 1 year or 90 days. A shorter time than before asks first, with how many go: "Delete 3,120 records older than that?", "They cannot be brought back."

  "Clear records" asks: "Clear all 4,211 usage records?", "They go for every time and every place, and cannot be brought back. What your accounts say of their limits stays.", with "Clear records" and Cancel, where the keyboard starts.
- **States:** no records yet, "There are no records yet." / records since a day / asking / clearing / cleared / could not be cleared, with the reason.
- **Data:** today the newest 5,000 records are kept, and older ones go without a word as new ones come (`LIMITS`, `src/sqlite-state-collections.mjs:9`, `:167`; without SQLite, `src/trebell-state.mjs:654`). S3-73:
  - That ceiling is gone, and every turn's record stays (`state_usage`, `src/sqlite-state-collections.mjs:68-74`). `GET /api/usage` goes on giving the classic UI the newest 5,000 of the time it asks for (`:168-174`).
  - A second table, `state_usage_parts`, has a row for each part of a record (S3-65) and for each chat, quarter of an hour and model from outside, with what the sums need as columns: the time, whether it is the first of its turn and of its model there, `outside`, the counts by kind and the cost the harness named. What it is (`turn`, `compaction` or `text`), harness, profile, provider, model, place, speed, length, `billed` and `split` stand once for all parts that have them alike, in `state_usage_keys`, by whose number a part goes. The sums (S3-74) are made from it alone. It is filled from the records that are there as the server first opens the database, and again with what an older Trebell Code wrote, took out or cleared there since.
  - The setting `usageKeepDays`, `null` for always, `365` or `90`, any other value refused with `setting-refused`. The hourly run that cleans up (`src/gui-server.mjs:4408-4409`) deletes what is older, and a shorter time does so as it is saved. `GET /api/usage/keep?days=90` answers how many records that would take, `{"records":3120}`, for the question. The deleting is a part of the job `storage.clean` (SETTINGS-STORAGE-01), 500 records at a time.
  - `DELETE /api/usage` (`src/gui-server.mjs:2920`) clears both tables and keeps when it did, `usageClearedAtMs`, in the same database, so that chats from outside that are read again leave out what was written before (USAGE-OUTSIDE-01). `GET /api/storage-cleanup` has the count and the first day (S3-17), and so has `records` in the sums, `{"count":4211,"firstAtMs":1741717800000,"keepDays":null}`.
- **Rules:**
  - Clearing takes every record, of every time and place and from outside, whatever is picked above, and is offered while there is any, also when the time that is picked has none (LEDGER-USAGE-14). It changes nothing in a thread, a price or an account. A budget keeps its amount, and as it counts from the records, what came to it this month starts anew.
  - Once the server says they are cleared, the figures, the chart, the models and the turns are empty at once, also when the read after it fails: that failure then stands alone (LEDGER-USAGE-14). When the clearing fails, everything stays as it was, with "Could not clear the records." and the reason (LEDGER-USAGE-21).
  - A goal's own count comes from its thread's records (`threadUsage`, `src/trebell-state.mjs:675-682`; `src/gui-server.mjs:1621`). Cleared or too old, the records of a thread with a goal that is not reached yet leave the sums and `GET /api/usage` like the others, and are deleted once the goal has ended, so that no goal gets its budget anew. They stand in a table of their own until then, `state_usage_goals`.
  - A Trebell Code that ran before this one kept 5,000 at most, so its first day may be later than the first turn. The line names the day of the oldest record there is, and nothing claims more.
  - Where Node has no SQLite the newest 5,000 stay in the state file as today, the sums are made from them, and the line says from which day.
- **Checks:**
  - a. Given 12,000 turns over two years, then All has all of them, the line names the first one's day, and a classic window goes on getting 5,000.
  - b. Given no turn in the last 7 days and older ones, then "Clear records" is there, names them all and clears them all; with nothing left it is gone (LEDGER-USAGE-14).
  - c. Given the clearing done and the read after it failing, then no figure, bar, model or turn of before stands there, and the failure does, once (LEDGER-USAGE-14).
  - d. Given a server that answers "the usage file is read-only" to the clearing, then everything stays, and the line says that and "Could not clear the records." (LEDGER-USAGE-21).
  - e. Given 90 days picked in Storage with 3,120 older records, then the question names 3,120; Escape leaves Always; confirmed, they are gone at once and the line reads "They are kept for 90 days."
  - f. Given a thread at $3.00 of a goal of $5.00, when the records are cleared, then Usage has none of it and the goal still reads $3.00.
- **Test hooks:** `data-tb="usage.records"` with `data-tb-count` and `data-tb-since`; `data-tb="usage.keepChange"`; `data-tb="usage.clear"` with `data-tb-state="idle|clearing|failed"`; `data-tb="dialog.clearUsage"` and `data-tb="dialog.keepUsage"` with `dialog.confirm` and `dialog.cancel`; `settings.row` with `data-tb-setting="storage.usage"`; schema `usageKeepResult`.
- **Sources:** `src/sqlite-state-collections.mjs:9`, `:68-74`, `:166-176`; `src/trebell-state.mjs:634-683`; `ui/src/components/UsagePage.jsx:190-201`, `:244-246`; SETTINGS-STORAGE-01; LEDGER-USAGE-14, LEDGER-USAGE-21.

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S3-2 | The limit a turn ended on, with its length and when it resets, as fields of the turn's error | USAGE-LEFT-01, CONV-LIMIT-01 |
| S3-70 | `GET /api/usage/limits`: what is left of every account at once, each last reading kept, read again and pushed (`trebell/usage/changed`, the hello's feature `usage`) | USAGE-LEFT-01, USAGE-PACE-01 |
| S3-71 | Codex's limits, credits, stops and figures for every profile, and an earned reset whose end is known also when Codex stopped | USAGE-CODEX-01, USAGE-RESET-01 |
| S3-72 | OpenCode 2's and Antigravity's own limits, and from which version on | USAGE-PLANS-01 |
| S3-73 | Records without a ceiling, with their profile, a table to add up from, `usageKeepDays`, and clearing that spares a goal's count | USAGE-HISTORY-01, USAGE-COUNT-01 |
| S3-74 | `GET /api/usage/summary`: the figures, the bars and the models of a time and a place | USAGE-USED-01, USAGE-CHART-01, USAGE-MODELS-01, USAGE-SAVED-01 |
| S3-75 | `GET /api/usage/turns`: the latest turns with their models | USAGE-TURNS-01 |
| S3-76 | The first turn of a Claude Code conversation in a new process counts itself alone | USAGE-COUNT-01 |
| S3-77 | `usageOutside`: the use of chats outside Trebell Code, read as a job | USAGE-OUTSIDE-01 |
| S3-78 | `monthBudget`, what came to it, and its two notices | USAGE-BUDGET-01 |
| S3-79 | What a turn and a thread came to, with the thread's usage | USAGE-COUNT-01, COMPOSER-CONTEXT-01 |

## Later

- **M4:** the limits of the plan behind a thread, beside it (PANEL-OVERVIEW-01), in the model picker (COMPOSER-MODEL-01) and, with the costs, by a command (DESKTOP-COMMAND-01), with USAGE-PACE-01's bars and the setting's way round; going on by itself when a limit resets (CONV-LIMIT-01); accounts signed in inside a WSL system or on a linked computer (PROJECT-ENV-01).

## Carried

A row marked restated keeps what the classic does in another form, named beside it.

| Row | Carried by |
|---|---|
| LEDGER-USAGE-1 | USAGE-MODELS-01, USAGE-USED-01, restated: a line under Output names who does not say it. The sidebar's row names the harness, not the model |
| LEDGER-USAGE-2 | USAGE-LEFT-01, restated: the card follows the sign-in with no press |
| LEDGER-USAGE-3 | USAGE-COUNT-01, USAGE-TURNS-01 |
| LEDGER-USAGE-4 | USAGE-TURNS-01, restated: what the hover held opens with the row |
| LEDGER-USAGE-5 | USAGE-COUNT-01 |
| LEDGER-USAGE-6 | USAGE-USED-01, USAGE-TURNS-01, as "This computer" |
| LEDGER-USAGE-7 | USAGE-LEFT-01, restated: one line names all of them |
| LEDGER-USAGE-8 | USAGE-LEFT-01, USAGE-PACE-01 |
| LEDGER-USAGE-9 | USAGE-MODELS-01, with PROVIDER-PRICE-01 |
| LEDGER-USAGE-10 | USAGE-LEFT-01; the command in the composer is HARNESS-LIST-01's rule on commands in a sentence |
| LEDGER-USAGE-11 | USAGE-USED-01, USAGE-SAVED-01, as stored input and input kept for later |
| LEDGER-USAGE-12 | USAGE-CODEX-01 |
| LEDGER-USAGE-13 | USAGE-USED-01, USAGE-WINDOW-01 |
| LEDGER-USAGE-14 | USAGE-HISTORY-01 |
| LEDGER-USAGE-15 | USAGE-LEFT-01 |
| LEDGER-USAGE-16 | USAGE-WINDOW-01 |
| LEDGER-USAGE-17 | USAGE-RESET-01, restated: the server finds out what came of it, so it holds with the window closed too |
| LEDGER-USAGE-18 | USAGE-WINDOW-01 |
| LEDGER-USAGE-19 | USAGE-CODEX-01, USAGE-LEFT-01 |
| LEDGER-USAGE-20 | USAGE-MODELS-01, USAGE-COUNT-01 |
| LEDGER-USAGE-21 | USAGE-HISTORY-01, USAGE-USED-01, restated: one place or all, not several at once |
| LEDGER-USAGE-22 | USAGE-CHART-01 |
| LEDGER-USAGE-23 | USAGE-LEFT-01 |
| LEDGER-USAGE-24 | USAGE-COUNT-01 |
| LEDGER-USAGE-27 | USAGE-CODEX-01, USAGE-LEFT-01, with PROVIDER-PRICE-01 |
| LEDGER-USAGE-28 | USAGE-USED-01, with PROVIDER-PRICE-01 |
| LEDGER-USAGE-29 | USAGE-LEFT-01 |
| LEDGER-USAGE-30 | USAGE-CODEX-01 |
| LEDGER-USAGE-31 | USAGE-CODEX-01 |

LEDGER-USAGE-25 and LEDGER-USAGE-26 (M2) are server rows that USAGE-COUNT-01 keeps.

| Feature | Carried by |
|---|---|
| P-182 | USAGE-COUNT-01 (S3-76) |
| P-184 | USAGE-HISTORY-01 (S3-73) |
| P-190 | USAGE-LEFT-01 (S3-70) |
| P-219 | USAGE-PACE-01 |
| P-220 | USAGE-PACE-01 |
| P-221 | USAGE-CHART-01 (S3-74), USAGE-WINDOW-01 |
| P-222 | USAGE-OUTSIDE-01 (S3-77) |
| P-251 | USAGE-PLANS-01 (S3-72) |
| P-253 | USAGE-PLANS-01 (S3-72) |
| P-263 | USAGE-SAVED-01 |
| P-273 | USAGE-COUNT-01 |
| P-277 | USAGE-CODEX-01 |
| P-278 | USAGE-RESET-01 |
| P-279 | USAGE-COUNT-01 |
| P-282 | USAGE-LEFT-01 |
| P-313 | USAGE-USED-01, USAGE-CHART-01, USAGE-TURNS-01 |

Left out: none.
