# 19 Providers

Whose models Trebell Native calls, and what is set once for the models of every harness: the provider and its key, the models it lists, what new threads start with, the second choice while a plan is used up, who writes short texts, models and names of the person's own, prices and what a turn cost, models that count as another, limits a company's gateway reports, and a closer look at one model. It is Settings' second section, Models; the closer look stands in the Usage window. Settings' window and the parts every section shares are 09-settings's; a harness's sign-in, its profiles and its own use of a key are 17-harnesses's; limits and the sums of use are 10-usage's; Welcome shows the provider and its key with the same parts (11-welcome). Its words are in `strings.md` under `models.*`.

What holds for every item here:

- The section sets up this computer, whichever environment the classic UI has active.
- How a row looks, saves, says when it takes effect and goes back to how it came, a list and its entries, a key's field and a failure are SETTINGS-ROW-01, SETTINGS-SAVE-01, SETTINGS-CHANGED-01, SETTINGS-LIST-01, SETTINGS-KEY-01 and SETTINGS-ERROR-01. The items here say only what they add.
- A key is written, tested and removed. No route, log, error, report or text on screen gives one back.
- Nothing here changes a thread that exists, and nothing changes what Trebell Native sends for a message: the same provider, model, level and speed make the same request as before.
- A provider goes by the name the server gives it where the provider itself is meant ("OpenAI API"), and by its short name (`provider.*`, "OpenAI") before a noun, over its models and in sentences.

Lines in this chapter's data and sources lines are as of `aa57768b` (branch `ui-m3-spec`).

**Changelog.**

- 2026-12-25 (M4-spec): PROVIDER-TEXTS-01: the names of threads come from the same writer. A row more in Models, the models in the picker. What waited for M4 names its items. Reason: 02-sidebar (SIDEBAR-NAME-01), 04-composer (COMPOSER-MODEL-01, COMPOSER-DICTATE-01).
- 2026-12-25 (S3-10): PROVIDER-LOOK-01 is there. For a harness that names a turn's cost itself it says so and shows no price, as one of the person's own would change nothing there, and where a harness gave one number for all tokens it says why there is none. PROVIDER-SAME-01 is there, in Settings and in the closer look: `POST /api/models-count-as` changes one entry (S3-66), with four refusals, and a `GET` names the models. A model that is left out is none that others can count as either. Both ways offer Undo.
- 2026-12-25 (S3-11): PROVIDER-OWN-01, PROVIDER-START-01 and PROVIDER-TEXTS-01 are built, and with them S3-61 whole, `newThread` of S3-62, and S3-63. What was settled on the way: a list that was read is joined to the person's own models again as one of them changes, and no provider is asked for it (`kept=1` on `GET /api/models`). An entry counts as an added model when it says so, or when its harness is known not to list it. The answer of a provider's list says what each model costs (`prices`), which the picker for short texts shows under its name. The answer of a test that went wrong has its words too (`error`). A provider named for new threads whose key is gone is a fourth reason in that row (`no-key`), with the way to the key.
- 2026-12-25 (S3-7): PROVIDER-PRICE-01: the list of public prices is there (S3-64), from the makers' pages of this day, each named beside its prices. A fourth length joined the three, 100,000 tokens, from which Claude Haiku 5.5 costs more. A model's first row counts for every day before the next, as its maker's page names no older price; a name a maker took back and answers with a newer model has its price from that day on, and none before it. `turnCost` works out every cost: a long prompt at Fast whose maker names no price for both counts at Fast's, and a cost a harness names in another currency than dollars is not taken for one.
- 2026-12-25 (S3-7): PROVIDER-PRICE-01: Prices is in the section, after the keys until the settings between them come. A model keeps its place while Settings is open, two of one name show their IDs, and what was typed for a price stays as in any form. Put back and Remove go at once, with Undo.
- 2026-12-25 (S3-7): PROVIDER-PRICE-01: `GET /api/model-prices` is built, and of S3-61 the part that changes one model's price. A row says besides whether the price is the person's for that very model (`own`), and whether its harness gave one number for the tokens of each turn (`oneNumber`), which no price can turn into a cost: such a model does not stand among those that lack one, and its form says so. `listed` is gone, as nothing in Prices hangs on it. OpenCode says 0 for a model it knows no price of and for one a plan covers, so a price goes before its 0. Finding asks the providers with a key for their lists, and starts no harness. An entry made for a price alone is marked `added: false`, so that a price brings no model into a list.
- 2026-12-25 (S3-4): the section is built with its provider, its keys and their models, and S3-60 with it. S3-60's answers hold a little more: a pick's answer has the settings it changed (`settings`), so that the picks of the other harnesses' models that moved with it are known without another read; a provider's state says whether its models are fixed (`fixedModels`) and which variable's key counts once the saved one is removed (`variableBehind`); `GET` says in `keysUnreadable` why no key can be saved, and `keyCheck` has the refusal's `code` and `reason`. `usedBy.shortTexts` is false until short texts have a writer of their own (S3-63). Every window hears when a thread goes to another provider (PROVIDER-CHOOSE-01). PROVIDER-MODELS-01 says when another provider's models are counted under its key, and that a list that cannot be read is not said beside a key the provider refused. The models `models.own`, the prices and what new threads start with come with their groups; until then those rows are not there.
- First written for `spec-M3` (M3-spec).

```
Models                                               Read at 14:05    Refresh
Trebell Native's provider and key, your models and prices

Trebell Native's provider                      [ OpenAI API                v ]
Whose models new threads of Trebell Native use.
A thread keeps the provider it runs on.

OpenAI API key                   A key is saved     Test    Replace    Remove
Kept on this computer. It goes to OpenAI and nowhere else.
  >  42 models with this key
  >  Keys of other providers, 1 saved

New threads start with                         [ What you used last        v ]
Now Trebell Native, GPT-6 Luna.
While the plan is used up, they start with     [ The same one anyway       v ]
Short texts are written by                     [ The harness in use        v ]

Your models
     Luna preview     gpt-6-luna-preview, Codex, Low
  +  Add a model

Prices                                         [ Find a model                ]
     glm-5.3          HCNSec.cn                 No price           Set a price
     GPT-6 Luna       Trebell Native, OpenAI    $0.25 new input, $2.00 output

More
```

## The settings of this section

"Found by" is what else the search of Settings finds a setting by (SETTINGS-SEARCH-01).

| Id | Name | Kind, and as it comes | Kept in | Place | Project | Found by | Item |
|---|---|---|---|---|---|---|---|
| `models.provider` | Trebell Native's provider | choice, OpenAI API | `modelProvider` | First | | inference, whose models, and every provider by its name and its id: OpenAI, Anthropic, Google, Gemini, xAI, Meta, AgentRouter, JustWorker.icu, HCNSec.cn, VyceAi; GPT, Claude, Grok, Muse | PROVIDER-CHOOSE-01 |
| `models.key` | {Provider} API key | key, none, or from a variable of this computer | the key store | First | | token, secret, credential, and every variable of PROVIDER-KEY-01 | PROVIDER-KEY-01, PROVIDER-MODELS-01 |
| `models.start` | New threads start with | choice, What you used last | `newThread` (S3-62) | First | yes | default model, default harness, new chat | PROVIDER-START-01 |
| `models.fallback` | While the plan is used up, they start with | choice, The same one anyway | `planFallback` (S3-62) | First | | second choice, backup, fall back, limit reached | PROVIDER-FALLBACK-01 |
| `models.shortTexts` | Short texts are written by | choice, The harness in use | `shortTexts` (S3-63) | First | yes | commit message, pull request, small model, local model, own computer, generate | PROVIDER-TEXTS-01 |
| `models.own` | Your models | list, none | `customModels` (S3-61) | First | | custom model, model ID, nickname, rename a model, effort | PROVIDER-OWN-01 |
| `models.prices` | Prices | list, the makers' public prices | the person's own in `customModels` (S3-61, S3-64) | First | | cost, price, dollars, tokens, billing, expensive | PROVIDER-PRICE-01 |
| `models.countAs` | Count a model as another | list, none | `modelsCountAs` (S3-66) | More | | preview, merge, alias, leave out, exclude, totals | PROVIDER-SAME-01 |
| `models.gatewayLimits` | Limits from a gateway | list, none | `gatewayLimits` (S3-67) | More | | company, proxy, quota, budget, allowance | PROVIDER-GATEWAY-01 |
| `models.shown` | Models in the picker (M4) | list: the first ones and the hidden ones; all of them as it comes | `shownModels` (S4-128) | More | | favourite, star, hide, model list | COMPOSER-MODEL-01 |

"What you changed" (SETTINGS-CHANGED-01) counts `newThread`, `planFallback` and `shortTexts`. The provider, keys, models, prices, models that count as another and gateways are the person's own and are never put back.

The section reads the providers with the state of their keys, the models of the one that is picked, and the prices. Until its first answer it reads "Reading your providers and models"; a read that fails says "Could not read the providers." with the reason and Retry. The models of another provider or of a harness are read only where the person opens them. Refresh at its head reads again what is open.

Its lists are ordered by harness, in the usual order, and then by name, so that an entry brought back by Undo stands where it was. Prices has an order of its own.

## The provider and its key

### PROVIDER-CHOOSE-01 Trebell Native's provider

- **Milestone:** M3.
- **What the person sees:** "Trebell Native's provider" is the section's first row: "Whose models new threads of Trebell Native use. A thread keeps the provider it runs on." Its picker lists the makers' own interfaces first: OpenAI API, Anthropic API, Google Gemini API, xAI API and Meta Model API. Then, under "Other services", come AgentRouter, JustWorker.icu, HCNSec.cn and VyceAi, with the line "Not the makers of the models. Their prices and terms are their own." Each entry says how its key stands: "A key is saved", "From the variable GEMINI_API_KEY", "Key refused" or "No key saved". A pick shows at once and counts "From the next thread". The key under it is at once that provider's, and without one its field stands there open (PROVIDER-KEY-01).
- **States:** a provider whose key works / whose key was refused / without a key / a pick on its way / not saved, with the provider before back.
- **Data:** the providers and their order (`MODEL_PROVIDERS`, `src/provider-manager.mjs:19-125`; `official` marks the makers' own); `GET /api/providers` (`src/gui-server.mjs:2741-2743`), whose `selected` is the one picked, and whose `providers` give each one's `name`, `official`, `hasKey`, `keySource`, `keyVariable` and `keyCheck` (`definitions`, `src/provider-manager.mjs:845-859`), and from S3-60 on `test`, by which a key in use reads Key refused. The pick is the setting `modelProvider`, `openai` as it comes (`src/trebell-state.mjs:63`), made with `POST /api/providers` and `provider` (`src/gui-server.mjs:2787-2791`), whose answer holds that provider's models (S3-60, PROVIDER-KEY-01). A thread's provider is `modelProvider` in its record, set as it starts and by each message (`src/agent-relay.mjs:3344`, `:3748-3754`; `threadProvider`, `ui-next/src/composer/thread-picks.ts:92`); today's composer takes the one picked in Settings before it (`ui-next/src/composer/Composer.tsx:249`), and from M3 on the thread's own comes first. As a message takes a thread to another provider, every window hears of it by `thread/providerMetadata/updated` with the type `modelProvider`. A submit to a thread that names no provider goes to the thread's own from S3-60 on, not to the one picked (`src/turn-submit.mjs:529`). The models of any provider: `GET /api/models?harness=native&provider=` (`src/gui-server.mjs:3908-3921`).

  ```
  → POST /api/providers {"provider":"anthropic","answer":"native"}
  ← {"selected":"anthropic","provider":{"id":"anthropic","name":"Anthropic API","official":true,"fixedModels":false,"hasKey":true,"keySource":"settings","keyVariable":null,"variableBehind":null,"keyCheck":null,"test":{"ok":true,"atMs":1766550000000,"status":200,"reason":null},"usedBy":{"native":true,"profiles":[],"shortTexts":false,"threads":0}},
     "ready":true,"models":["claude-opus-5-5","claude-haiku-5-5"],"defaultModel":null,"metadata":{"provider":"anthropic","models":[{"id":"claude-opus-5-5","display_name":"Claude Opus 5.5"},{"id":"claude-haiku-5-5","display_name":"Claude Haiku 5.5"}]},"error":null,
     "settings":{"modelProvider":"anthropic","modelReasoningEfforts":{"claude:anthropic:opus":"high"}}}
  ```

- **Rules:**
  - A thread of Trebell Native keeps its provider as it keeps its model. Its composer lists that provider's models, and its messages, its queue and its helpers go there, whatever is picked here. It goes to another provider when the person picks one of its models where they write (PROVIDER-MODELS-01). A thread whose record names no provider goes to the one picked here.
  - A new thread starts on the one picked here, unless `models.start` names another or a model of another was used since (PROVIDER-START-01).
  - A pick is one request. Its answer holds the state of the provider's key and its models, so neither the models nor the app's start are read again for it (LEDGER-PERF-29). The sidebar's harness button, Trebell Native's row in Harnesses and a draft in which nobody picked a model follow that answer.
  - A pick that fails brings the provider before back, says why in the row, and asks for nothing else (LEDGER-NATIVE-11). The open thread, its text and the sidebar stay as they are, whether a pick works or fails.
  - A provider that does not answer for its list does not undo the pick. It is saved, and the line of its models says why (PROVIDER-MODELS-01).
  - Any provider can be picked, one without a key too. New threads of Trebell Native then wait for its key.
  - A pick changes no Thinking level, speed or option saved for another harness's models. Both UIs keep those under the provider that is picked (`modelOptionKey`, `src/model-options.mjs:16`; `ui-next/src/app/harness-models.ts:50-51`), so a pick loses them today. From S3-60 on the server moves them to the new provider's keys with the pick, and the answer holds the maps it changed. A copy would fill the maps, which hold 500 entries each (`src/trebell-state.mjs:381`, `:403`, `:408`).
  - xAI and Meta are called through their Responses interface, as OpenAI is, with the whole conversation in each request and nothing kept on their side (`statelessResponses`; LEDGER-NATIVE-13).
- **Checks:**
  - a. Given a fresh install, then the picker lists the nine providers in the order above by those names, OpenAI API is picked, and each entry says how its key stands (LEDGER-NATIVE-13).
  - b. Given keys for OpenAI and Anthropic, when the person picks Anthropic API, then one `POST /api/providers` goes out and no `GET` of `/api/models`, `/api/bootstrap` or `/api/settings`; the harness button names Anthropic API, and a new draft of Trebell Native lists Anthropic's models (LEDGER-PERF-29).
  - c. Given an open thread on OpenAI with GPT-6 Luna and text typed in it, when Anthropic API is picked, then the thread, its model, the text and the sidebar are as before, and its next submit names `provider` `openai`.
  - d. Given that pick scripted to fail, then OpenAI API is picked again with the reason under the row, and no other request follows (LEDGER-NATIVE-11).
  - e. Given a classic window that sends a message in that thread on Anthropic, then the composer here shows the thread on Anthropic with that message's model.
  - f. Given High saved for Claude Code's Opus while OpenAI API is picked, when Anthropic API is picked, then Claude Code's composer still reads High for Opus, in the classic UI too, and `modelReasoningEfforts` has as many entries as before.
  - g. Given Harnesses, then Trebell Native stands there as a harness that is part of Trebell Code, names the provider picked here, has no sign-in and no profile, and "Provider and key" leads here (LEDGER-NATIVE-10).
- **Test hooks:** `settings.row` with `data-tb-setting="models.provider"`; `settings.option` with `data-tb-value` (the provider's id) and `data-tb-key="saved|variable|refused|none"`.
- **Sources:** `src/provider-manager.mjs:17-130`, `:845-859`; `src/gui-server.mjs:2740-2808`; `ui/src/components/SettingsPage.jsx:678-719`, `:1287-1304`; PRIN-NATIVE-01; HARNESS-LIST-01; LEDGER-NATIVE-7, LEDGER-NATIVE-10, LEDGER-NATIVE-11, LEDGER-NATIVE-13, LEDGER-PERF-29.

### PROVIDER-KEY-01 A provider's key

- **Milestone:** M3.
- **What the person sees:** under the provider stands its key, named after it: "OpenAI API key", with "Kept on this computer. It goes to OpenAI and nowhere else." It is SETTINGS-KEY-01's key: typed, tested, saved, replaced, removed. When more than Trebell Native stands on it, a line says who: "Also used by Codex, Work." or "Also used for short texts." Once a key is saved, the line of its models follows (PROVIDER-MODELS-01), and a draft that waited for it can be sent.

  "Keys of other providers" under it holds the other eight, closed as it comes, with how many are saved ("1 saved"). Opened, it says "With a key of its own, a provider's models can be picked in any thread of Trebell Native." and has one row for each, with the same field. There is one key for each provider, and everything in Trebell Code that runs on that provider's key uses it: Trebell Native, a harness set to run on a key (HARNESS-KEY-01), short texts.

  Remove asks "Remove the OpenAI API key?" and says what stops: "Threads of Trebell Native on OpenAI take no message until there is a key again."; for harness profiles on it "No message goes to Codex, Work until there is a key again."; for short texts written with it "No short texts are written until there is a key again."; and how many threads work on it now and are stopped. Where a variable of this computer holds a key as well, one line stands in their place: "The key from the variable OPENAI_API_KEY is used then."

  | Provider | Its variables, the first that is set counts | How a key is tested |
  |---|---|---|
  | OpenAI API | `OPENAI_API_KEY` | by its list of models |
  | Anthropic API | `ANTHROPIC_API_KEY` | the same |
  | Google Gemini API | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | the same |
  | xAI API | `XAI_API_KEY` | by its list of language models |
  | Meta Model API | `META_API_KEY` | by its list of models |
  | AgentRouter | `AGENTROUTER_API_KEY` | the same |
  | JustWorker.icu | `JUSTWORKER_API_KEY`, `JUST_WORKER_API_KEY` | by its list, where it has one |
  | HCNSec.cn | `HCNSEC_API_KEY`, `HNSEC_API_KEY` | by its list, where it has one |
  | VyceAi | `VYCEAI_API_KEY`, `VYCE_API_KEY` | by its list of models |

- **States:** SETTINGS-KEY-01's, for each provider apart. "Keys of other providers": closed / open. Trebell Native's own state (HARNESS-STATE-01) is that of the key of the provider picked: No API key, Key refused or Ready.
- **Data:** the test, which asks for the provider's list with the typed key alone, 12 s at most, and keeps the key only then (`checkKey`, `src/provider-manager.mjs:954-979`; `#modelList`, `:987-1017`); what is cleaned off a typed key (`normalizeProviderKey`, `:637`); where the key in use comes from, a saved one before a variable's (`#keySource`, `:875-879`); saving and removing (`setKey`, `:904-915`), in `provider-secrets.json`, which only the person can read (`:181-183`, `:840-843`); a refusal that was not kept, `keyCheck` (`:973-974`); the route (`src/gui-server.mjs:2745-2806`).

  S3-60, in `GET` and `POST /api/providers`:
  - With `"answer":"native"` the answer's `models`, `defaultModel`, `metadata` and `error` are those of the provider the request names, `provider` is that provider's state, and no harness is asked. Without it the answer is today's: the list of the active harness and, with `select:false`, every harness's status (`src/gui-server.mjs:2792-2805`).
  - `"test":true` asks the provider for its list with the key in use and changes nothing.
  - `GET` says in `keysUnreadable` why no key can be saved, in words that name the file, or null.
  - Each provider's state gains `test`, how its key in use did last, `{"ok","atMs","status","reason"}`, or null before it was asked. `ok` is true, false when the provider refused the key, or null when it could not be tested. It is written when the key is saved or tested, at each read of the provider's list, and when a request of a Trebell Native turn is refused with 401, and goes with the key. It gains `usedBy`, who stands on the key: `native` (it is the provider picked), `profiles` (the harness profiles set to run on it, `HARNESS_KEY_VARIABLES`, `src/harness-auth.mjs:14-29`), `shortTexts` (of any project), and `threads`, how many work on it now. `variableBehind` names the variable whose key counts once the saved one is removed, and `fixedModels` is true for the two services whose models are fixed here.
  - Removing a key stops the turns that run on it: those of the harnesses on it, as today (`src/gui-server.mjs:2772-2785`), and Trebell Native's on that provider, as Stop does; today those fail at their next request. With a variable's key in its place nothing is stopped.
  - A refusal has a `code`, and `kept`, whether a key saved before goes on working:

  | `code` | When | What the row says |
  |---|---|---|
  | `key-refused` | the provider answered that it does not take the key: 400, 401, 403 or another refusal | "OpenAI refused this key.", its own words (`reason`), and with `kept` "The key saved before goes on working." |
  | `key-not-tested` | 408, 429 or 500 and above, no answer within 12 s, or no way to reach it | "Could not test this key, so it was not saved.", the reason, and Retry |
  | `keys-unreadable` | `provider-secrets.json` is there and cannot be read | the server's words, which name the file and what to do |
  | `key-from-variable` | a removal of a key that comes from a variable | nothing: Remove is not offered there |

  ```
  → POST /api/providers {"provider":"anthropic","apiKey":"…","select":false,"apply":"next-message","answer":"native"}
  ← 400 {"error":"Anthropic API refused the key you typed (HTTP 401: invalid x-api-key). It was not saved, and the earlier key stays in use.","code":"key-refused","status":401,"reason":"invalid x-api-key","kept":true}
  → POST /api/providers {"provider":"openai","test":true,"answer":"native"}
  ← {"selected":"openai","provider":{"id":"openai","name":"OpenAI API","official":true,"fixedModels":false,"hasKey":true,"keySource":"settings","keyVariable":null,"variableBehind":null,"keyCheck":null,"test":{"ok":true,"atMs":1766550000000,"status":200,"reason":null},"usedBy":{"native":true,"profiles":["codex-work"],"shortTexts":false,"threads":2}},"ready":true,"models":["gpt-6-luna"],"defaultModel":"gpt-6-luna","metadata":{"provider":"openai","models":[{"id":"gpt-6-luna"}]},"error":null}
  → POST /api/providers {"provider":"openai","apiKey":"","select":false,"answer":"native"}
  ```

- **Rules:**
  - A key is sent with `"select":false`, so that saving one never picks its provider, and with `"apply":"next-message"` (HARNESS-KEPT-01). The answer is used as it is: neither the models nor the app's start are read again (LEDGER-PERF-29).
  - Trebell Native takes a message as soon as the provider of that draft or thread has a key, and none once it is gone, with no reload (LEDGER-NATIVE-2). Other windows hear of the picked provider's key through `trebell/harness/changed` with Trebell Native's status (WIRE-HARNESS-01), and of another provider's as they next read its models, or as a model picker opens, which asks Trebell Code which providers have a key and no provider.
  - The key in use stays saved and in use while a typed one is tested. A turn of Trebell Native that runs goes on with a new key from its next request.
  - A refused key is not kept. With no key in use its reason is still in the row after Settings was closed, until another key is sent. The right key typed next reads "Testing", never the refusal beside it, and is saved (LEDGER-NATIVE-3).
  - SETTINGS-KEY-01's rule on presses holds for each provider apart: Enter held, a double click, or a press while that key is tested sends it once; another key goes once the first has its answer; after a refusal the next press goes at once, also while models are still being read (LEDGER-NATIVE-4).
  - JustWorker.icu and HCNSec.cn are asked for a list only to test the key. One that has none (404 or 405) cannot test it: the key is kept, and the row says that the first use tells.
  - A key from a variable reads "From the variable META_API_KEY" and has no Remove (LEDGER-NATIVE-6). Variables are read as Trebell Code starts.
  - A provider's own words are one sentence: never JSON, a web page or any part of a key (`providerErrorMessage`, `src/provider-manager.mjs:218-233`).
  - The notice that Trebell Native has no key, and Configure, lead to the key of the provider the shown draft or thread runs on. When that is not the one picked, "Keys of other providers" opens with that provider's field. It is open by itself while a key stands typed there and was not sent.
  - How many threads work on a key is read again as its removal is asked about.
  - A server started for tests (mock mode) saves a key without asking anyone and lists its stand-in models (LEDGER-NATIVE-14).
- **Checks:**
  - a. Given Trebell Native without a key and a draft typed, when a key that works is saved, then Send is on and the line reads "42 models with this key", with no reload; when Remove is pressed and confirmed, then Send is off, the notice shows and the row reads "No key saved" (LEDGER-NATIVE-2).
  - b. Given xAI API picked, when a wrong key is sent, then xAI's list of language models is asked once with it, the row reads "xAI refused this key." with xAI's words, also after Settings was closed and opened, and nothing is saved; the right key sent next reads "Testing" alone, is saved, and xAI's models are listed. The same holds for Meta (LEDGER-NATIVE-3, LEDGER-NATIVE-7, LEDGER-NATIVE-14).
  - c. Given an OpenAI key in use and a new one that OpenAI answers with 503, then the row reads "Could not test this key, so it was not saved." with Retry, and the one in use goes on.
  - d. Given Enter held in the field for 1 s, a double click on Save, and a second key typed while the first is tested, then each key is sent once, the second after the first was answered, and the second is the one kept (LEDGER-NATIVE-4).
  - e. Given HCNSec.cn refusing a key, then it is not kept and its words show; given it answers 404 for its list, then the key is kept with "It cannot be tested here. The first use tells whether it works."
  - f. Given `META_API_KEY` in this computer's variables, then the row names it and has no Remove; a key saved here takes its place, and once that one is removed the variable's is back, with nothing stopped (LEDGER-NATIVE-6).
  - g. Given Codex's profile Work on an API key with a turn running, when Remove is pressed on OpenAI's key, then the question names Trebell Native, "Codex, Work" and 1 thread; Cancel changes nothing, and Remove stops that turn.
  - h. Given OpenAI API picked and a thread on Anthropic whose key was removed, when the person presses Configure under it, then Anthropic's field is open in "Keys of other providers" with the keyboard in it.
  - i. Given a saved key that OpenAI no longer takes, when a turn's request is answered with 401, then Trebell Native reads Key refused in Harnesses and the key's row says so, until a test works or another key is saved.
- **Test hooks:** `settings.row` with `data-tb-setting="models.key"`; `settings.key` with `data-tb-provider` and its state; `data-tb="models.otherKeys"` with `aria-expanded` and `data-tb-count`; `data-tb="models.keyUsedBy"`; `data-tb="dialog.removeKey"` with `data-tb-provider`; schema `providersResult`.
- **Sources:** `src/provider-manager.mjs:181-183`, `:200-245`, `:637-651`, `:822-1033`; `src/gui-server.mjs:337-340`, `:2740-2808`; `ui/src/components/SettingsPage.jsx:663-677`, `:863-908`, `:1086-1094`, `:1295-1303`; SETTINGS-KEY-01; HARNESS-KEPT-01; LEDGER-NATIVE-2, LEDGER-NATIVE-3, LEDGER-NATIVE-4, LEDGER-NATIVE-6, LEDGER-NATIVE-14.

### PROVIDER-MODELS-01 The models a provider lists

- **Milestone:** M3.
- **What the person sees:** under a key that works, one line says how many models it opens: "42 models with this key". A press lists them in place. Each has its name, its ID, and what it takes: the size of its context ("272k context"), its Thinking levels ("Low to Max") and "Fast" where it has the faster speed. The one a new thread lands on by itself is marked "Default", the person's own are marked "Yours". The list is there to be read: a model is picked where one writes.

  Wherever a model of Trebell Native is picked, the picker is the same: in the composer, for new threads, for the second choice and for short texts. It has the models of the provider in use there, under that provider's name (the thread's or draft's own; in a setting the one of its value, else the one picked above), and after them one closed line for each other provider that has a key: "Anthropic". A press on the line, or ArrowRight, reads that provider's models and shows them under it, and ArrowLeft closes it. A model picked there takes the draft, or the thread with its next message, to that provider.

  JustWorker.icu and HCNSec.cn have one model each here: "HCNSec.cn offers one model here: glm-5.3".
- **States:** no key (no line) / reading, "Reading the models of Anthropic" after 200 ms / listed / one fixed model / empty, "This key lists no model an agent can work with." / could not be read, with the reason and Retry. A provider's line in a picker: closed / reading / open / could not be read.
- **Data:** `GET /api/models?harness=native&provider=` (`selectedModelsPayload`, `src/gui-server.mjs:2390-2404`): the IDs, `defaultModel`, `ready`, `error` and a row for each in `metadata.models`; what is left out of a provider's list (`agentModelRow`, `src/provider-manager.mjs:150-168`); the fixed ones (`staticModels`, `:102`, `:113`); a model's name, `name` or `display_name` in its row, else its ID; its context (`modelContextWindowFromMetadata`, `src/model-context-window.mjs`); its levels (`supportedReasoningEfforts`, `src/model-reasoning-effort.mjs:38-73`) and speeds (`supportedModelServiceTiers`, `src/model-service-tier.mjs:123-142`); the order (`newestFirst`, `ui-next/src/composer/model-order.ts`); the model a new thread lands on (`nativeDefaultModel`, `src/native-configuration.mjs:92-97`; `openAiDefaultModel`, `src/provider-manager.mjs:173-179`); the person's own, joined by the server (`withCustomModels`, `src/custom-model-catalog.mjs:7-20`).
- **Rules:**
  - Only models that can run an agent's turn are listed. Of OpenAI's list, the ones for embeddings, sound, pictures, films, moderation, live talk, search and old completions are left out, and every model past the day OpenAI shuts it down. Of Meta's, those for pictures, for voice and for cutting things out of pictures. xAI is asked for its language models alone (LEDGER-NATIVE-14).
  - The order is the composer's: newest first, a model's versions together (COMPOSER-MODEL-01).
  - A provider that names a model's levels is believed (xAI, Anthropic). For the others Trebell Code knows them by the model's ID. A model with none shows none.
  - Speed is Standard or Fast. Standard sends the request it sent before Fast existed. Fast is there on Anthropic for the models its list marks, else Claude Opus 5.5, 5 and 4.8, and on OpenAI for GPT-6 Luna and Sol. On Anthropic it adds fast mode's address, header and speed and nothing else; a refusal for too many requests is waited out as long as Anthropic asks and sent again fast, never at Standard. On OpenAI it asks for the faster processing. No other service is sent a speed. A turn is recorded at the speed the provider reported (LEDGER-NATIVE-12).
  - A window keeps one list for each provider while the page is open. It takes the list that came with a pick, a saved key or a test, and drops it when that key is replaced or removed. Refresh at the section's head reads the lists that are open again, and the count of the picked provider's. A read that fails leaves the list before in place, with when it was read.
  - The line stands under the picked provider's key, and under another provider's once this window has its list: after its key was saved or tested, or its models were opened in a picker. Opening "Keys of other providers" asks no provider.
  - A list that could not be read because the provider refused its key is said by that key's row alone (SETTINGS-ERROR-01).
  - Opening a picker asks no provider but the one in use there.
  - A list read for one provider is never shown for another (PRIN-NATIVE-01).
- **Checks:**
  - a. Given an xAI list with grok-4.7 at Low to Extra high and grok-4.5 at Low to High, then both are listed newest first with those levels; given Meta's list with models for chat, pictures and voice, then only those for chat are (LEDGER-NATIVE-7, LEDGER-NATIVE-14).
  - b. Given an OpenAI list with `gpt-6-luna`, an embedding model and a model shut down yesterday, then the list holds GPT-6 Luna alone, marked "Default".
  - c. Given Claude Opus 5.5 at Fast and an answer of 429 that asks for 4 s, then the same request goes again after 4 s with `speed` `fast`; given Standard, then the request's bytes are those sent before Fast existed (LEDGER-NATIVE-12).
  - d. Given keys for OpenAI and Anthropic and a thread on OpenAI, when its picker opens, then it lists OpenAI's models and the line "Anthropic", and Anthropic is not asked; when the line is opened and Claude Opus 5.5 picked, then the next submit names `provider` `anthropic` with that model, and the picker has Anthropic's models first from then on.
  - e. Given Anthropic's read scripted to fail, then its line reads "Could not read the models of Anthropic." with the reason and Retry, and OpenAI's models can still be picked.
- **Test hooks:** `data-tb="models.list"` with `data-tb-provider`, `data-tb-count` and `data-tb-state="reading|listed|fixed|empty|failed"`; `data-tb="models.listItem"` with `data-tb-model`; `data-tb="composer.model.provider"` with `data-tb-provider`, `data-tb-state="closed|reading|open|failed"` and `aria-expanded`.
- **Sources:** `src/provider-manager.mjs:144-179`, `:1019-1064`; `src/model-service-tier.mjs:121-148`; `src/model-capabilities.mjs:52-69`; `ui/src/components/SettingsPage.jsx:21-22`, `:1302`; COMPOSER-MODEL-01; COMPOSER-EFFORT-01; LEDGER-NATIVE-7, LEDGER-NATIVE-12, LEDGER-NATIVE-14.

## What new threads start with, and who writes short texts

### PROVIDER-START-01 What new threads start with

- **Milestone:** M3.
- **What the person sees:** "New threads start with" is "What you used last", as it comes, or "A harness and a model". Under the first, the row says what that is now: "Now Trebell Native, GPT-6 Luna." Where no model would be there by itself, it says that too: "Now Trebell Native, Anthropic. You pick its model when you send." (LEDGER-NATIVE-5).

  With the second, two pickers stand under it. The first is the start screen's harness picker, a harness with several profiles having an entry for each. The second is that harness's model picker, whose first entry is "The one used last there"; for Trebell Native a model brings its provider with it (PROVIDER-MODELS-01). Picking the second value saves at once what a new thread would start with now, and the two pickers stand there to change it. In Projects a project can have its own. A change counts "From the next thread", and an open draft in which nobody picked a harness or a model follows at once.

  When what it names cannot be used, the row says why and what happens: "Cursor is switched off.", "That profile of Codex is gone." or "Claude Code no longer offers opus-4.", then "New threads start with what you used last."
- **States:** what was used last / a harness with a model / a harness with the model used last there / named, but not there now / its models being read or not readable.
- **Data:** S3-62. The setting `newThread`, `null` as it comes, or `{"harness":"claude","profile":"claude-default","provider":null,"model":"opus"}`. `provider` is for Trebell Native alone; `profile`, `provider` and `model` may each be null, which means the harness's own profile and what was used last there. It joins `PROJECT_SCOPED_SETTING_KEYS` (`src/trebell-state.mjs:138`). The server checks its form, that the harness and the provider are ones it knows and that the profile is there, starts no harness for it, and refuses another with `setting-refused` (SETTINGS-SAVE-01). What counts in a project: `effective` of `GET /api/scoped-settings?projectId=` (`src/gui-server.mjs:3019-3032`). What was used last is this browser's, in `trebell-next:composer`: the harness (`lastStart`) and each harness's model (`lastModel`, `ui-next/src/composer/picks.ts:12-14`), which from M3 on is kept for each provider of Trebell Native, with the provider used last and the one that was picked in Settings then (`lastNative`, WIRE-COEXIST-01). What can be picked: `GET /api/harnesses` for the project (HARNESS-USE-01), and each harness's or provider's models.

  ```
  → POST /api/settings {"newThread":{"harness":"native","profile":null,"provider":"anthropic","model":"claude-opus-5-5"}}
  → POST /api/scoped-settings {"projectId":"p-7","patch":{"newThread":{"harness":"codex","profile":"codex-work","provider":null,"model":null}}}
  ← 400 {"error":"newThread.harness takes a harness Trebell Code knows.","code":"setting-refused","setting":"newThread"}
  ```

- **Rules:**
  - A draft starts in the first of these that is offered in its project (HARNESS-USE-01):
    1. the harness the person picked in this draft;
    2. `newThread` of the project, else of its WSL system or linked computer, else of this computer, which alone counts for a General chat;
    3. the harness last picked for a new thread in this browser;
    4. the app's default harness (COMPOSER-HARNESS-02);
    5. Trebell Native.

    While the plan of 2 to 5 is used up, the second choice stands in its place (PROVIDER-FALLBACK-01).
  - Its model is the first of these that the harness offers: the one picked in this draft; the one `newThread` names, when the draft starts in the harness, profile and provider it names; the one last picked or sent with there, for Trebell Native with that provider; the list's own default. With none, the first send asks (COMPOSER-MODEL-01).
  - Trebell Native's provider in a draft is the one of the model picked in it; else the one `newThread` names; else the one of the model last used with Trebell Native; else the one picked in Settings. A provider picked in Settings since a model was last used comes before that model's.
  - A name that is gone moves the draft to the next line above and nothing else: the setting stays as it was saved, and works again once the harness, the profile or the model is back.
  - The models of a harness are read when its picker opens, and not to draw the row. So the row names a harness alone when nothing was used there yet, and says that a model is no longer offered only from a list that was read.
  - It changes no thread that exists, no pick in a draft, and not the app's active harness (HARNESS-KEPT-01). What a new thread may do is `access.level`.
  - The classic UI's Default model (`defaultModel`) is a model without a harness and stays the classic's: from M3 on the new UI neither reads nor writes it.
- **Checks:**
  - a. Given GPT-6 Luna last used with Trebell Native, then the row reads "Now Trebell Native, GPT-6 Luna."; given Anthropic API then picked as provider and nothing used there yet, then "Now Trebell Native, Anthropic. You pick its model when you send." (LEDGER-NATIVE-5).
  - b. Given Claude Code with Opus set here, and Codex, Work with the model used last there for the project "parser", then a draft in parser starts in Codex, Work, and one in another project and a General chat start in Claude Code with Opus.
  - c. Given a draft in which the person picked Muse Code, when the setting changes, then the draft stays with Muse Code; given an untouched one, then it follows.
  - d. Given Cursor set here and switched off for parser, then a draft in parser starts with what was used last, Projects says "Cursor is switched off." at that row, and with Cursor switched on again a new draft starts in it.
  - e. Given OpenAI API as the provider and Trebell Native with Claude Opus 5.5 set here, then a draft lists Anthropic's models, its submit names `provider` `anthropic`, and so does the thread's second message.
  - f. Given Claude Opus 5.5 last used on Anthropic, when OpenAI API is picked as provider, then the next new thread is on OpenAI; when a model of Anthropic is picked in a composer after that, then the one after is on Anthropic.
  - g. Given a harness the server does not know, then the save is refused, and the value before is back with the reason.
- **Test hooks:** `settings.row` with `data-tb-setting="models.start"`; `data-tb="models.pick"` with `data-tb-for="start|fallback"`, `data-tb-harness`, `data-tb-profile`, `data-tb-provider` and `data-tb-model`; `data-tb="models.pickHarness"` and `data-tb="models.pickModel"` in it; `data-tb="models.now"`; `data-tb="models.unusable"` with `data-tb-why="off|gone|no-key|model-gone"`; schema `settingsPatch`.
- **Sources:** `ui-next/src/app/harness-choices.ts:37-46`; `ui-next/src/composer/choices.ts:51-76`; `ui-next/src/composer/picks.ts:131-182`; `ui/src/components/ScopedSettingsCard.jsx:125-141`; `src/harness-profile.mjs:4-24`; COMPOSER-HARNESS-02; COMPOSER-PICKS-01; SETTINGS-SOURCE-01; LEDGER-NATIVE-5.

### PROVIDER-FALLBACK-01 A second choice while a plan is used up

- **Milestone:** M3.
- **What the person sees:** "While the plan is used up, they start with" is "The same one anyway", as it comes, or "A harness and a model", with the pickers of PROVIDER-START-01, which begin at Trebell Native with the model used last there. "When nothing is left of the plan a new thread would use, it starts here instead and says so."

  On the start screen such a draft names the second choice in its pickers, and one line under them says why: "5-hour limit of Claude Code: used up until 14:20. This thread starts with Trebell Native, GPT-6 Luna." Beside it stands "Use Claude Code, Opus 5 anyway", which brings the first choice back for this draft.
- **States:** no second choice / set, with something left of the plan / the plan used up: the draft on the second choice, or on the first because the person took it / the second one cannot be used either.
- **Data:** S3-62. The setting `planFallback`, `null` as it comes, in `newThread`'s form, for this computer alone. In `GET /api/harnesses` each profile gains `usedUp`: null, or the limit that stops it, worked out from the last reading USAGE-LEFT-01 keeps of that profile. `limit` is that limit's id there, by which the window has its name; `resetsAtMs` is when it resets, the latest one when several are used up; `model` is the name of the one model the limit counts for, as the harness gives it ("Opus"), else null; it counts for every model of that harness whose name or ID holds that word. The start screen names the profile its draft would start in, `first`: with a second choice set, the server then reads that profile's limits again when its last reading is over 5 minutes old. It answers with what it has, and tells what changed with a status that has the same field (`trebell/harness/changed`, WIRE-HARNESS-01).

  ```
  → POST /api/settings {"planFallback":{"harness":"native","profile":null,"provider":"openai","model":"gpt-6-luna"}}
  → GET /api/harnesses?path=H%3A%2Fwork%2Fparser&first=claude-default
  ← {"harnesses":[{"harness":"native","profiles":[]},{"harness":"claude","profiles":[{"id":"claude-default","name":"Claude Code","colour":null,"usedUp":{"limit":"five_hour","resetsAtMs":1766583600000,"model":null}}]}]}
  ```

- **Rules:**
  - A plan is used up while a limit of it stands at 100% used and its reset time has not come. A turn that ended on a usage limit says the same until the reset time it named (S3-2), also for a harness that reports no limits. Where credits or extra use go on after the limit, something is left. A limit with no reset time, or a reading that could not be had, moves nothing.
  - A limit that counts for one model alone moves a thread only when it would start with that model. A limit of a company's gateway counts as the plan's (PROVIDER-GATEWAY-01). Trebell Native, and a harness on an API key, have no plan.
  - It moves only what Trebell Code worked out (lines 2 to 5 of PROVIDER-START-01). A harness or a model the person picked in the draft stays.
  - The draft does not wait for a new reading. An answer that moves it keeps its text, files and access level, and a message sent before that goes where the draft stood.
  - A draft with something typed is not moved back when the limit resets. The next one starts as usual.
  - A second choice that is switched off or gone, cannot take a message (`available`, HARNESS-STATE-01; for Trebell Native a provider without a key), or is used up itself is not used: the draft stays on the first, and the line is its first sentence alone. The setting's row then says why, as PROVIDER-START-01's does, and "New threads start with the same one anyway." There is no third choice.
  - Threads that exist, queued messages and short texts stay with what they have.
- **Checks:**
  - a. Given Claude Code at 100% of its 5-hour limit until 14:20 and GPT-6 Luna as the second choice, when the start screen opens, then its pickers name Trebell Native and GPT-6 Luna, the line stands under them, and a send goes there; the button brings Claude Code and Opus 5 back with the text kept, and the draft after that one starts on the second choice again.
  - b. Given 14:20 past, then a new draft starts in Claude Code with no line.
  - c. Given the weekly limit of Opus alone used up, then a start with Opus moves and one with Sonnet does not.
  - d. Given Claude Code picked by the person in the draft, then it stays and no line shows.
  - e. Given a reading 10 minutes old at 90%, a sentence typed at once, and a new reading of 100% that comes 3 s later, then the draft names the second choice with the sentence in it.
  - f. Given no second choice, then opening the start screen has no limit read.
  - g. Given Cursor as the second choice and signed out, then the draft stays in Claude Code and the line reads "5-hour limit of Claude Code: used up until 14:20."
- **Test hooks:** `settings.row` with `data-tb-setting="models.fallback"`; `data-tb="start.usedUp"` with `data-tb-harness`, `data-tb-limit` and `data-tb-state="moved|stays"`; `data-tb="start.useFirst"`; schema `harnessesResult`.
- **Sources:** `src/harness-profile.mjs:11-24`; `src/agent-usage-limits.mjs:1-14`, `:126-152`, `:182-200`; `src/agent-runtime-manager.mjs:1822-1849`; `src/agent-relay.mjs:2337-2339`; `src/gui-server.mjs:480-485`; USAGE-LEFT-01; COMPOSER-HARNESS-02; CONV-LIMIT-01.

### PROVIDER-TEXTS-01 Who writes short texts

- **Milestone:** M3 (commit messages and pull request texts), M4 (the names of threads, P-366, and tidied dictation, P-567, each behind a switch of its own).
- **What the person sees:** "Short texts are written by": "Commit messages and pull request texts. A small, quick model does them well." It offers three:
  - "The harness in use", as it comes: "The harness and the model of the thread a text is for." (LEDGER-NATIVE-5)
  - "A provider's model": Trebell Native's model picker, each model with its price (PROVIDER-MODELS-01, PROVIDER-PRICE-01), whatever harness the thread runs in. Under it stands "Your changes go to OpenAI for this."
  - "A program on this computer": its address, and one of the models it lists. Once the address is left, or on Enter, the program is asked for them: "Asking the program for its models", then the list, or why there is none, with Retry. Under it stands "Your changes stay on this computer."

  Beside the last two stands Test, which has the model write a few words: "It answered in 2s.", or why not. The second value counts once a model is picked. A program's address and model are saved together, with Save, as a half-typed address would do harm. Until then the value before goes on. A project can have its own (SETTINGS-PROJECTS-01). How the texts are written is Git's "Commit and pull request texts" (CONNECT-GIT-01).
- **States:** the harness in use / a provider's model / a program / an address or a model still missing / a program's models: being asked for, listed, none, or not to be had, with why / testing / it answered / it did not, with why / the provider's key is gone, with the way to it.
- **Data:** S3-63. The setting `shortTexts`: `null`, `{"provider":"openai","model":"gpt-6-luna"}`, or `{"address":"http://127.0.0.1:11434/v1","model":"local-small"}`. It joins `PROJECT_SCOPED_SETTING_KEYS`. An address is `http` or `https` on `localhost`, `127.0.0.1` or `[::1]`, with no name, password or key in it, and is where the program speaks the interface most such programs have: its models are at `<address>/models`, and it writes at `<address>/chat/completions`.

  Texts are asked for with `POST /api/git/commit-message` and `/api/git/review-text` (`src/gui-server.mjs:3395-3430`), which build the prompt and give it to the harness the classic UI has active, or for Trebell Native to its provider (`sourceControlTextRequest`, `:2454-2506`). S3-63 changes who gets it:
  - With `shortTexts` set for the project the same prompt goes there. A provider's model gets it as one request without tools (`directChat`, `src/provider-manager.mjs:1516-1525`) at the lowest Thinking level it takes and at Standard speed. A program gets it as one message, not streamed, and no key.
  - With `null`, a request that names the thread's `harness`, `profile`, `provider` and `model`, as the new UI's do, is written by that harness in that profile. A request that names none, as the classic's, works as today: the active harness, with the classic's Git text model (`sourceControlTextModel`) first.
  - `POST /api/short-texts` tests a choice before or after it is saved, and lists a program's models.

  ```
  → POST /api/short-texts {"action":"models","address":"http://127.0.0.1:11434/v1"}
  ← {"models":["local-small","local-large"]}
  → POST /api/short-texts {"action":"test","shortTexts":{"provider":"openai","model":"gpt-6-luna"}}
  ← {"ok":true,"durationMs":1240,"model":"gpt-6-luna"}
  ← {"ok":false,"code":"not-answering","reason":"connect ECONNREFUSED 127.0.0.1:11434"}
  → POST /api/git/commit-message {"cwd":"H:/work/parser","environmentId":null,"harness":"claude","profile":"claude-default","provider":null,"model":"opus"}
  ← {"message":"Fix the parser's offsets","style":"repository","model":"gpt-6-luna","runtime":"native","generatedWith":"OpenAI API"}
  ```

  The last of these is a text for a Claude Code thread while GPT-6 Luna is set here. `runtime` and `generatedWith` name who wrote it; for a program they are `program` and "A program on this computer". A refusal is status 400, or 504 when no answer came in time, with `code` and the words below as `error`. In M3 it is the classic UI's Git panel that asks for texts and shows them; the new UI's Git tab does from M4 on.

  | `code` | When | Words, at the row and where a text was asked for |
  |---|---|---|
  | `no-key` | the provider has no key | "OpenAI has no API key." with the way to its key |
  | `refused` | it answered with a refusal | "It refused the request.", its own words |
  | `not-answering` | nothing answers at the address or the provider cannot be reached, or no answer came in 90 s, in a test 30 s | "It did not answer.", the reason |
  | `no-model` | it does not offer the model | "It does not offer local-small." |
  | `no-models` | a program that was asked for its models lists none | "It lists no models." |
  | `empty` | its answer holds no text | "It answered with nothing." |
  | `not-here` | an address on another computer, or one with a name, a password or a key in it | "This takes a program on this computer, at an address such as http://127.0.0.1:11434/v1." |
  | `cannot-write` | the harness in use writes no short texts (HARNESS-ADD-01) | "Acorn cannot write short texts. Pick a model for them in Settings." |

- **Rules:**
  - Who writes is the person's own choice, as the changes of the project go there. When it cannot write, no other takes its place: the place that asked says why, with Retry and "Settings", which opens this row.
  - The prompt and the style are the same whoever writes (`gitTextStyleNote`, `src/git-text-style.mjs:27-34`). The writer gets that prompt alone: no tools, no files, no thread.
  - Nothing a thread runs on changes with it, nor what Trebell Native sends for its own work.
  - From M4 the names of threads come from the same writer, where "Name threads by what they are about" is on or the person asks for one (SIDEBAR-NAME-01, S4-105). With "The harness in use" that is the thread's own harness, and a harness that writes no short texts (`cannot-write`) leaves the first words. Such a request has a prompt of its own, no style of Git's, and counts as a text does.
  - Leaving the place that asked, or Cancel there, ends the writing at once (`requestAbortController`, `src/gui-server.mjs:3396`).
  - An address elsewhere is refused, and a program that sends the request on to another address is not followed.
  - A text a provider's model wrote stands in the sums and the latest turns of Usage, on Trebell Native with that provider, without a thread, and is not counted as a turn (USAGE-COUNT-01).
  - The classic UI's Generate follows a choice made here, and its own Git text model counts for it only while this is "The harness in use".
- **Checks:**
  - a. Given a Claude Code thread and GPT-6 Luna set here, when a commit message is asked for, then OpenAI gets one request without tools at the lowest level Luna takes, Claude Code is not started, and the answer names OpenAI API.
  - b. Given "The harness in use" and a thread in Claude Code's profile Work, when the request names both, then Claude Code writes it in that profile; given a classic window with Codex active and a Git text model of its own, then Codex writes with that model as today (LEDGER-NATIVE-5).
  - c. Given a scripted program that lists two models after 2 s, when its address is typed and the field is left, then the line says that it is asked until the two can be picked; Test says how long it took, and the request held no key. Given nothing at that address, then "It did not answer." stands under it with the reason and Retry, and Save is off.
  - d. Given the program ended since, when a text is asked for, then it says "It did not answer." with the reason, and no harness and no provider is asked.
  - e. Given `http://192.168.1.20:11434/v1` typed, then the field says that it takes a program on this computer, and Save is off.
  - f. Given a choice for parser alone, then a text for parser is written by it and one for docs by the harness of its thread.
  - g. Given OpenAI's key removed, then the row says that OpenAI has no API key, with the way to it.
- **Test hooks:** `settings.row` with `data-tb-setting="models.shortTexts"`; `settings.option` with `data-tb-value="harness|provider|program"`; `data-tb="models.textsModel"` with `data-tb-provider` and `data-tb-model`, for a program with `data-tb-state="asking|listed|none|failed"`; `data-tb="models.textsAddress"`; `data-tb="models.textsProgram"`, what the program says, with the same states; `data-tb="models.textsTried"`, what came of a test; `data-tb="models.textsTest"` with `data-tb-state="idle|testing|answered|failed"` and `data-tb-code`; schema `shortTextsResult`.
- **Sources:** `src/gui-server.mjs:2450-2507`, `:3395-3430`; `src/harness-text-generation.mjs:22-41`, `:576-600`; `src/git-text-style.mjs:12-42`; `src/provider-manager.mjs:1516-1525`; `ui/src/components/ScopedSettingsCard.jsx:125-149`; CONNECT-GIT-01; SETTINGS-PROJECTS-01; LEDGER-NATIVE-5, LEDGER-SET-50.

## Your models, and what they cost

### PROVIDER-OWN-01 Your models

- **Milestone:** M3.
- **What the person sees:** "Your models" lists the models the person added by their ID and the names they gave to models a harness lists: "Each shows wherever a model of its harness is picked." An entry is its name, then its ID, its harness, for Trebell Native with the provider, and for Codex its Thinking level and speed. A press opens it to be changed, with Remove last.

  "Add a model" opens a form: "Harness", with one entry of Trebell Native for each provider, "Model ID", "Name", for Codex "Thinking" and "Speed", and "Price", closed, with the four fields of PROVIDER-PRICE-01. The ID field offers the IDs the harness is known to list as one is typed, and a line under it says what will happen: "Codex lists this model. Your name for it shows in its place.", "Trebell Code cannot check this ID. The first message tells whether Codex takes it." or "This model is on your list already. Saving changes that entry."
- **States:** not read yet / none yet / listed / adding / one opened / saving / a field refused / removed, with Undo.
- **Data:** the setting `customModels` (`src/trebell-state.mjs:57`), an entry being `id`, `name`, `runtime` (the harness), `provider` (Trebell Native's, else null), `effort`, `serviceTier` and four prices, `inputPrice`, `outputPrice`, `cacheReadPrice` and `cacheWritePrice` (`ui/src/components/SettingsPage.jsx:837-853`); how the server joins them to a list (`withCustomModels`, `src/custom-model-catalog.mjs:7-20`; `src/gui-server.mjs:2329`); a Codex model's level and speed, used while the person picked none for it in the composer (`codexModelChoices`, `src/turn-start-params.mjs:50-60`). The form reads the list of the harness picked in it. Its levels and speeds are those Codex's own list names, else Minimal to Extra high, and Standard and Fast.

  S3-61, `POST /api/own-models` (`src/own-models.mjs`), changes one model and leaves the others, and answers the whole list. `set` changes the fields it names, and null empties one. `added` marks a model the person added by its ID, and is false on an entry that Prices made for a price alone, which brings no model into a list. An entry that is not added and has no name, level, speed or price goes away by itself. One the classic UI saved has no such mark: it counts as added while it has no price, or while its harness is not known to list it. Of the fields the price is built, for Prices (PROVIDER-PRICE-01).

  ```
  → POST /api/own-models {"action":"set","of":{"harness":"codex","provider":null,"id":"gpt-6-luna-preview"},"fields":{"added":true,"name":"Luna preview","thinking":"low","speed":null}}
  ← {"customModels":[{"id":"gpt-6-luna-preview","name":"Luna preview","runtime":"codex","provider":null,"effort":"low","serviceTier":null,"inputPrice":null,"outputPrice":null,"cacheReadPrice":null,"cacheWritePrice":null,"added":true}]}
  → POST /api/own-models {"action":"set","of":{"harness":"native","provider":"openai","id":"gpt-6-luna"},"fields":{"price":{"newInput":0.2,"storing":null,"stored":0.02,"output":1.6}}}
  → POST /api/own-models {"action":"set","of":{"harness":"codex","provider":null,"id":"gpt-6-luna-preview"},"fields":{"id":"gpt-6-luna-beta"}}
  → POST /api/own-models {"action":"remove","of":{"harness":"codex","provider":null,"id":"gpt-6-luna-beta"}}
  ← 400 {"error":"An OpenCode model needs its provider in front, as in provider/model.","code":"needs-provider","field":"id"}
  ```

  | `code` | `field` | Words |
  |---|---|---|
  | `no-id` | `id` | "Type the model's ID." |
  | `needs-provider` | `id` | "An OpenCode model needs its provider in front, as in provider/model." |
  | `bad-price` | the price's own | "A price is a number of 0 or more." |
  | `no-price` | `price` | "Fill in new input, output or both." |

- **Rules:**
  - A model a harness lists stays as it lists it, once. Only its name is the person's, and for Codex the level and speed; a price alone changes nothing in the list (LEDGER-SET-46). A model it does not list is added once.
  - The person's name shows in every picker, in Settings, at a turn and in Usage. What is sent is the ID.
  - A change shows at once in every open picker. The window joins the entry to the list it holds with the server's own function, and asks no harness and no provider again.
  - A refusal stands beside its field, which is brought into view with 16 px free under its line, and the words typed stay (LEDGER-NATIVE-8).
  - An entry that holds only a price for a model its harness lists stands in Prices alone.
  - Remove goes at once, with Undo. It takes an added model away with its price, and from a listed one the name, level and speed: its price stays in Prices. A thread on a model that went asks for another before it sends (COMPOSER-MODEL-01).
  - Every harness can have models of the person's own, one the person added too. A harness that does not take such an ID refuses the first message in its own words.
- **Checks:**
  - a. Given a Codex whose list lacks `gpt-6-luna-preview`, when the person adds it as "Luna preview" at Low, then an open Codex picker offers Luna preview at once, and a message in it names that ID and the level `low` until another level is picked.
  - b. Given GPT-6 Luna on OpenAI's list, when it is named "Luna", then the picker has it once, as Luna, with the levels and the place it had; when a price is saved for it too, then the list is the same as before (LEDGER-SET-46).
  - c. Given OpenCode picked and "sonnet" typed as the ID, when Save is pressed by mouse and by keyboard, at a window height at which the form ends below the view, then the refusal stands under the field, in view with room under it, nothing is saved, and "sonnet" is still there (LEDGER-NATIVE-8).
  - d. Given -1 as a price, then the field reads "A price is a number of 0 or more."
  - e. Given a name saved in one window and a price for the same model in another, then the entry has both.
  - f. Given an added model with a price removed and Undo pressed, then it is back in its place with name, level and price; given a listed one removed, then its price is still in Prices.
  - g. Given a model saved in the classic UI for Trebell Native on Meta, then it stands here with "Trebell Native, Meta", and one added here stands in the classic UI's list of that harness.
- **Test hooks:** `settings.list` with `data-tb-setting="models.own"`; `settings.entry` with `data-tb-entry` (`<harness>:<provider>:<id>`) and `data-tb-state="added|named"`; `settings.form` and `settings.fieldError` with `data-tb-field`; `data-tb="models.idSays"` with `data-tb-why="listed|unlisted|on-list"`; schema `ownModelsResult`.
- **Sources:** `src/custom-model-catalog.mjs:1-20`; `src/turn-start-params.mjs:46-60`; `ui/src/components/SettingsPage.jsx:202-213`, `:837-862`, `:1159-1172`, `:1305-1311`; COMPOSER-MODEL-01; LEDGER-NATIVE-8, LEDGER-SET-46.

### PROVIDER-PRICE-01 Prices, and what a turn cost

- **Milestone:** M3.
- **What the person sees:** "Prices" holds what a million tokens of a model cost, in dollars: "Trebell Code knows the makers' public prices. Set your own where you pay something else." It lists the models used in the last 90 days, those without a price first, then by what they cost in that time, and after them every other model with a price of the person's own. "Find a model" over it finds any model a provider, a harness or Trebell Code's list of prices has.

  A row has the model's name, its harness, for Trebell Native with the provider, its prices in short ("$0.25 new input, $2.00 output"), and where they come from:

  | Where from | What the row says |
  |---|---|
  | The harness names each turn's cost itself | "Claude Code says what each turn cost." |
  | The person | "Your price", with Put back where a public one is known, else Remove |
  | Trebell Code's list | "Public price of OpenAI, 24 Dec" |
  | Nowhere | "No price", with "Set a price" |

  The ID stands under the name where another model of the list has the same name in the same place. Under a search that finds more than 50, a line says how many more there are: "12 more models match. Type more of the name."

  Opened, a row has four fields under "Dollars for a million tokens", filled with what counts now, and Save with Cancel:

  | Field | Under it |
  |---|---|
  | New input | "Sent fresh with a request." |
  | Storing input | "New input the provider keeps for later requests. Empty counts as new input." |
  | Stored input | "Input the provider still had from an earlier request. Empty counts as new input." |
  | Output | "What the model wrote, its thinking too." |

  Under a public price stand the maker's other prices, to be read alone: "Prompts over 272k tokens: $0.50 new input, $3.00 output" and "Fast: $0.50 new input, $4.00 output". Over the fields of any stands what a price of the person's own does: "Your price counts for every length of prompt and every speed, and for past turns too." In its place stands for a harness that names its costs "Claude Code names the cost of a turn itself. Your price counts only where it names none." (LEDGER-NATIVE-9), and for a model whose turns all came with one number "Cursor gave one number for the tokens of each turn, so no price can tell what they cost."

  A cost worked out from prices reads "About $1.24" wherever it stands. A cost the harness named reads "$1.24". A turn whose cost cannot be known has none and never reads $0.00. Usage says "No price" at its model, and "Set a price" there opens it here with the keyboard in New input.
- **States:** the list: reading, "Reading the prices" / read / could not be read. A model: its cost named by the harness / a price of the person's own / a public price / no price; its form open, saving or refused.
- **Data:** today the person's prices alone count, at one rate for every length and speed (`savedPrice`, `priceUsage` and `estimateUsageCost`, `ui/src/usage-pricing.js:15-33`), and a turn's record holds its tokens and the cost a harness named (`recordUsage`, `src/trebell-state.mjs:634-655`). The person's prices stay in `customModels` and are saved one model at a time (S3-61).

  S3-64 adds the public prices and the one place a cost is worked out:
  - `src/model-prices.mjs` holds the list: the address of each maker's own price page and the day it was read, and a row for every model the interfaces of OpenAI, Anthropic, Google, xAI and Meta offer an agent, with those shut down lately whose turns the records hold and whose price the maker still names. Whoever builds it takes the numbers from those pages on that day; each release compares them again. Where a maker sells storing input for several times, the price is the one for the time Trebell Native asks for: five minutes on Anthropic, thirty on OpenAI.

    | Field of a row | What it holds |
    |---|---|
    | `provider`, `model`, `name` | the maker, the model by the maker's own ID, and its name there |
    | `also` | other IDs the maker gives the same model (`grok-4.7-latest`) |
    | `from` | the first day the row counts, in UTC. Another row of the same model with a later day takes over from that day on. A first row with null counts for every day before that; one with a day has no known price before it |
    | `newInput`, `storing`, `stored`, `output` | dollars for a million tokens; `storing` and `stored` null where the maker names no price of their own for them |
    | `long` | null, or the same four with `over`: the prices of a request whose prompt is longer than that many tokens |
    | `fast` | null, or the same four, with a `long` of its own: the prices at Fast |
    | `page` | where the price stands, on the maker's price page or on a page of the model |

  - `src/turn-cost.mjs` holds `turnCost(record, {own, countAs})`, given `customModels` and `modelsCountAs`, used by the server for every sum of Usage and for what a thread came to (S3-79). It answers `amount` in dollars, or null; `about`, whether it was worked out; `by`: `harness`, `yours`, `public` or null; `kinds`, the amount for each of the four, null when the harness named one sum; and `saved`, what stored input took off (USAGE-SAVED-01).
  - `GET /api/model-prices` answers the rows of this list, in their order; `?find=` with a few letters answers the models that match, used or not, 50 at most, those whose name or ID is just that or begins with it first, and `more` says how many were left out (`src/price-rows.mjs`).

    | Field of an answer's row | What it holds |
    |---|---|
    | `harness`, `provider`, `id` | the model; `provider` is Trebell Native's, else null |
    | `name` | the person's own name for it, else the maker's in the list of prices, else the one its harness lists, else the ID |
    | `by` | `harness` where that says what each turn cost, `yours`, `public` or null |
    | `price` | the four that count now, or would where the harness names no cost; null when nobody names one |
    | `own` | whether the person set a price for this very model |
    | `public` | the maker's prices with its name (`maker`), `long` and `fast`; null where none counts for it |
    | `oneNumber` | whether its harness gave one number for the tokens of each turn in that time |
    | `turns` | how many turns ran on it in that time |

  S3-65 has a turn's record keep what its price hangs on: `parts`, its tokens apart by the price they count at, one entry for each speed and length among its requests, where `over` is the largest of 100,000, 128,000, 200,000 and 272,000 tokens that the prompt was longer than, else 0 (`long.over` is always one of these four, `PROMPT_LENGTHS`; a maker's other length becomes a fifth here first); and `billed`, `use`, `plan` or null when it is not known. For Trebell Native they come from each model call (`native.model.completed`, `src/native-agent-loop.mjs:2296-2303`, with the speed in `providerTelemetry.serviceTier` or `usage.speed`), for Codex from each request's own count (`last`, `src/codex-turn-usage.mjs:112-126`) and the thread's speed, `fast` for the tier Codex calls Fast (`priority` or `fast`) and null for any other. Where a harness gives only a turn's sum, and for a record from before, there is one part, at Standard and `over` 0. `billed` is `use` for Trebell Native and a profile on a key or a cloud's service, `plan` for one on its own sign-in (S3-27), and null for OpenCode's own providers, which can be both, and for an address of the person's own (`harnessBilling`, `src/harness-auth.mjs`). Muse Code tells its steps too, and Antigravity its calls, so their turns have parts as well.

  ```
  → GET /api/model-prices
  ← {"asOf":"2025-12-24","more":0,"rows":[
     {"harness":"native","provider":"hcnsec","id":"glm-5.3","name":"glm-5.3","by":null,"price":null,"own":false,"public":null,"oneNumber":false,"turns":14},
     {"harness":"native","provider":"openai","id":"gpt-6-luna","name":"GPT-6 Luna","by":"public","price":{"newInput":0.25,"storing":null,"stored":0.025,"output":2},"own":false,
      "public":{"maker":"openai","newInput":0.25,"storing":null,"stored":0.025,"output":2,"long":{"over":272000,"newInput":0.5,"storing":null,"stored":0.05,"output":3},"fast":{"newInput":0.5,"storing":null,"stored":0.05,"output":4,"long":null}},"oneNumber":false,"turns":212},
     {"harness":"cursor","provider":null,"id":"composer-2","name":"composer-2","by":"harness","price":null,"own":false,"public":null,"oneNumber":true,"turns":80}]}
  ```

  A turn's record, as S3-65 keeps it:

  ```
  {"id":"native:th-41:tu-8","runtime":"native","provider":"openai","model":"gpt-6-luna","at":1766550000000,"cost":null,"billed":"use","usage":{"inputTokens":400000,"cachedInputTokens":150000,"cacheWriteInputTokens":0,"outputTokens":3000,"totalTokens":403000,"reasoningOutputTokens":0},
   "parts":[{"speed":null,"over":128000,"usage":{"inputTokens":150000,"cachedInputTokens":0,"cacheWriteInputTokens":0,"outputTokens":1000}},{"speed":null,"over":200000,"usage":{"inputTokens":250000,"cachedInputTokens":150000,"cacheWriteInputTokens":0,"outputTokens":2000}}]}
  ```

  The prices in these examples are made up.
- **Rules:**
  - A turn's cost is the first of these that can be had: what the harness said it cost, but for OpenCode's 0, which it says for a model it knows no price of and for one a plan covers, and which stands only where no price is known; the person's price for that model in that harness, for Trebell Native on that provider; the maker's public price on the day of the turn; then the person's and the public price of the model it counts as (PROVIDER-SAME-01).
  - It is worked out request by request: the tokens of each kind times their price. A request whose prompt is over the length counts whole at the `long` prices, one at Fast at the `fast` ones; a length or a speed the maker names no other price for counts at the usual one, and a long prompt at Fast, where it names none for both, at the `fast` ones. A price of the person's own is one for all.
  - Every token counts once. Storing and stored input without a price of their own count as new input, whichever way a harness's records hold them (`usageTokens`, `ui/src/usage-pricing.js:7-11`). OpenCode's records hold the thinking beside the output, and it counts as output (`src/agent-relay.mjs:463-465`). A price that names neither new input nor output gives no cost.
  - A public price counts for Trebell Native on the maker's own interface, and for a harness's model that names no cost itself. It never counts for AgentRouter, JustWorker.icu, HCNSec.cn or VyceAi, whose prices are their own.
  - A harness's model is looked up by its ID. Letter case, a maker's name in front (`openai/`), a date at the end (`-20251001`, `-2025-10-01`) and `[1m]` aside, it has to be the ID of one maker. A model whose ID only looks like one has no price, and neither has one with another name in front, as a service between the two has prices of its own.
  - A price the person saves or takes back counts for past turns at once (P-314). A public price that changed counts from its day on.
  - Find a model looks through the names, the IDs, the harnesses and the providers. As the first letters are typed the providers with a key are asked for the lists the window has not read yet. Of a harness it knows the lists that were read since Trebell Code started: none starts for it.
  - A price alone brings no model into a list, and taking one back leaves a name, a level and a speed the person gave the model.
  - The list comes with Trebell Code. Nothing is asked for it over the network, and its day stands at each public price.
  - While Settings is open a model keeps its place, also once a price would put it elsewhere, and one that was not there comes at the end. Refresh puts each where it belongs.
  - Set a price opens the row with the keyboard in New input. A field takes a dollar sign, and a comma for the point where it cannot part thousands. What is typed stays until it is saved or left on purpose (SETTINGS-LIST-01), numbers that stand as they were are not taken for typed, and a price is saved once the list with it was read again.
  - Put back and Remove take the person's price away at once, with Undo. A model that nobody used lately leaves the list with it, and Undo brings it back to its place.
  - Save under a public price that was not changed makes that price the person's, one for every length and speed.
  - A turn on a plan is not billed. What it shows is what the same tokens cost by use, and the closer look says so (PROVIDER-LOOK-01).
  - Costs are dollars. A cost a harness names in another currency is none here, and the prices count. A price shows with two decimals, or as many as it has ("$0.025").
  - The classic UI goes on with the person's prices alone.
- **Checks:**
  - a. Given a Trebell Native turn on Meta with 42,232 input tokens, 33,845 of them stored, and 1,170 output, and prices of $0.10 new input, $0.002 stored input and $0.20 output, then it cost $0.00114 and reads "Under $0.01".
  - b. Given prices of $1 new input, $0.10 stored input and $10 output, over 200,000 tokens $2, $0.20 and $15, and the record above, then its two requests cost $0.16 and $0.26, and the turn reads "About $0.42".
  - c. Given the same turn at Fast, with each price twice as high there, then it reads "About $0.84"; with no price for Fast, "About $0.42".
  - d. Given a Claude Code turn that names $0.50 and a price of the person's own for its model, then it reads "$0.50".
  - e. Given turns on `glm-5.3` at HCNSec.cn, then Usage says "No price", "Set a price" opens it here with the keyboard in New input, and once $0.60 and $2.20 are saved those turns have a cost, with no reload; the row reads "Your price" and can be changed in its place (LEDGER-NATIVE-9).
  - f. Given a price of the person's own for GPT-6 Luna, when Put back is pressed, then the public price stands there again, its turns follow, and a name given to it stays.
  - g. Given a second row of a model that counts from 1 Dec at half the price, then a turn on 30 Nov counts at the first and one on 1 Dec at the second.
  - h. Given a Codex turn on `gpt-6-luna-acme`, then it has no price, and one on `gpt-6-luna-20251001` has GPT-6 Luna's.
  - i. Given a price saved for Trebell Native's `muse-spark-1.3` on Meta, then a Muse Code turn on that ID counts at the public price, or has none.
- **Test hooks:** `settings.list` with `data-tb-setting="models.prices"`; `settings.entry` with `data-tb-entry` (`<harness>:<provider>:<id>`) and `data-tb-state="harness|yours|public|none"`; `data-tb="models.findPrice"`; `data-tb="models.priceField"` with `data-tb-field="newInput|storing|stored|output"`; `data-tb="models.priceMore"` with `data-tb-for="long|fast"`; `data-tb="models.setPrice"`; `settings.putBack` and `settings.remove`; `settings.form` with `settings.formSave` and `settings.formCancel`; `settings.fieldError` with `data-tb-field` (a field's, or `price` for all four); `data-tb="models.pricesNone"`; schemas `modelPricesResult`, `ownModelsResult`, `usageRecord`; unit tests of `turnCost` and `priceRows`.
- **Sources:** `ui/src/usage-pricing.js:1-33`; `src/trebell-state.mjs:634-655`; `src/agent-relay.mjs:461-479`, `:2236-2249`; `src/gui-server.mjs:4296-4304`; `src/codex-turn-usage.mjs:1-60`; `src/claude-agent-session.mjs:254-269`; `ui/src/components/SettingsPage.jsx:202-213`, `:1305-1309`; HARNESS-SIGNIN-01; USAGE-COUNT-01; LEDGER-NATIVE-9.

### PROVIDER-SAME-01 A model that counts as another, or not at all

- **Milestone:** M3.
- **What the person sees:** under More, "Count a model as another": "What ran on a preview or under another name is added to the model you know it by. A model can also be left out of the totals." Each entry reads "gpt-6-luna-preview, Codex" with "Counts as GPT-6 Luna" or "Not counted". "Add" asks for the model, from those that were used and those of the person's own, and what it counts as: another model of the same harness, for Trebell Native of the same provider, or "Nothing, leave it out". The closer look at a model offers both too (PROVIDER-LOOK-01).
- **States:** none yet / listed / adding / one opened / removed, with Undo.
- **Data:** S3-66. The setting `modelsCountAs`, `[]` as it comes: `[{"harness":"codex","provider":null,"model":"gpt-6-luna-preview","as":"gpt-6-luna"}]`, `as` null for one that is left out. `POST /api/models-count-as` changes one entry, by `set` or `remove`, and answers the list. The sums of Usage read it as they are made (USAGE-COUNT-01), and the records stay as they were written.

  ```
  → POST /api/models-count-as {"action":"set","of":{"harness":"codex","provider":null,"model":"gpt-6-luna-preview"},"as":"gpt-6-luna"}
  ← {"modelsCountAs":[{"harness":"codex","provider":null,"model":"gpt-6-luna-preview","as":"gpt-6-luna"}]}
  ← 400 {"error":"gpt-6-luna counts as another model itself.","code":"counts-as-other","field":"as"}
  ```

  `GET /api/models-count-as` answers the same list with the models a pick can be about, `{"harness":"codex","provider":null,"id":"gpt-6-luna","name":"GPT-6 Luna","mine":true}`: `mine` for one that ran or that the person added, and the others its harness or provider is known to have.

  It is changed on this route alone (`src/models-count-as.mjs`): `POST /api/settings` leaves it as it is. A refusal names the model as the pickers do.

  | `code` | `field` | When |
  |---|---|---|
  | `no-model` | `model` | the entry names no model, or a harness or provider Trebell Code does not know |
  | `no-target` | `as` | it would count as itself, or as nothing that was named |
  | `counts-as-other` | `as` | that one counts as another itself, or is left out |
  | `others-count-as` | `model` | others count as this one already |

- **Rules:**
  - It counts in every total Usage makes, the figures, the chart, the models, the closer look and a budget, for past turns as for new ones. Taking an entry away brings everything back.
  - The latest turns still name the model that ran, with "Counts as GPT-6 Luna" or "Not counted" beside it.
  - A model with no price of its own, neither the person's nor a public one, counts at the price of the one it counts as.
  - A model that counts as another cannot be the one others count as: it is not offered, and the server refuses it. When others count as a model already, it cannot be given one itself, and the row says which ones do: "gpt-6-luna-preview counts as this model already."
  - What is left of a plan is the maker's own count, and nothing here changes it.
- **Checks:**
  - a. Given 3 turns on `gpt-6-luna-preview` and 10 on GPT-6 Luna in Codex, when the first counts as the second, then Usage has one row for GPT-6 Luna with 13 turns and both sums; when the entry is removed, then two rows stand there again.
  - b. Given the preview without a price, then its turns now have GPT-6 Luna's; given a cost its harness named, then that stays.
  - c. Given `test-model` left out, then no figure, bar or row of Usage has it, and the latest turns show it with "Not counted".
  - d. Given A counting as B, then B is not offered a model to count as, and A is not offered as one others count as.
- **Test hooks:** `settings.list` with `data-tb-setting="models.countAs"`; `settings.entry` with `data-tb-entry` and `data-tb-state="counts-as|left-out"`; `data-tb="models.countAsPick"` with `data-tb-field="model|as"` and `data-tb-value`; `settings.fieldError`; schemas `modelsCountAsResult` and `countableModelsResult`.
- **Sources:** `src/trebell-state.mjs:634-674`; `ui/src/components/UsagePage.jsx:173-177`; USAGE-COUNT-01; USAGE-MODELS-01.

### PROVIDER-LOOK-01 A closer look at one model

- **Milestone:** M3.
- **What the person sees:** in Usage, a press on a row of Models opens it in its place, one at a time, for the time and the place Usage shows. It holds:
  - its share of the whole: "38% of all tokens, 61% of all cost";
  - a table with a row for New input, Storing input, Stored input and Output, each with its tokens and what they cost, and the sum under them;
  - "A million of its tokens came to about $0.13.";
  - "212 turns, the last one 14:02";
  - its price and where that comes from, with "Set a price" or "Change the price", which opens it in Prices;
  - who is counted in with it: "gpt-6-luna-preview counts as this model.";
  - "Count as another model" and "Leave out of the totals" (PROVIDER-SAME-01).

  For a harness that names a turn's cost itself, the cost stands at the sum alone, with "Claude Code names one cost for a turn, so it cannot be split." For turns on a plan it adds "Your plan covers these turns. This is what they cost by use." Without a price the costs read "No price", and the tokens stand as they are.
- **States:** closed / open: split by kind, or one sum / part of its turns without a cost, saying how many / no price.
- **Data:** the sums Usage has read for that time and place, each model's tokens and cost by kind, its turns, the time of the last one and how many were on a plan (`turnCost`, S3-64; `billed`, S3-65; USAGE-MODELS-01). Opening one asks for nothing. Today a row has its tokens, turns and cost, and cannot be opened (`ui/src/components/UsagePage.jsx:296-298`).
- **Rules:**
  - The rows and the sum add up to the figures of the model's own row. A kind with no tokens has no row.
  - The share of the cost counts the models whose cost is known, and says so when some are not. A share under one percent reads "Under 1%".
  - What a million tokens came to is the cost by the tokens of the turns that have a cost.
  - A change of the time, the place or a price in another window leaves the model open and brings its figures up to date.
  - Enter or Space on the row opens and closes it, Escape closes it first and Usage after that, and the arrows move among the rows (SETTINGS-LIST-01).
- **Checks:**
  - a. Given GPT-6 Luna with 200,000 tokens of new input, 2,000,000 stored and 100,000 of output in the last 30 days, and prices of $0.25, $0.025 and $2, then its rows read "About $0.05", "About $0.05" and "About $0.20", the sum "About $0.30", and a million of its tokens came to about $0.13.
  - b. Given a Claude Code model whose turns name $4.10, then its tokens stand by kind, the cost stands at the sum as "$4.10", and the line says that it cannot be split.
  - c. Given a model without a price, then "Set a price" leads to its fields in Prices, and once a price is saved and Usage opened again, its costs are there.
  - d. Given 5 of 12 turns without a cost, then the look says "5 turns have no cost." and works out the million from the other 7.
  - e. Given the time changed from 30 days to 7 with a model open, then it stays open with the figures of 7 days, and closes when it has no turn in them.
- **Test hooks:** `data-tb="usage.model"` (USAGE-MODELS-01) with `aria-expanded`; `data-tb="models.look"` with `data-tb-model` and `data-tb-state="split|sum|no-price"`; `data-tb="models.lookKind"` with `data-tb-kind="newInput|storing|stored|output|sum"`; `data-tb="models.lookLine"` with `data-tb-says="share|noCost|plan|million|turns|counted"`; `data-tb="models.lookPrice"` with `data-tb-by="yours|public|none"`; `data-tb="models.lookCountAs"`; `data-tb="models.lookLeaveOut"`.
- **Sources:** `ui/src/components/UsagePage.jsx:173-177`, `:296-298`; `ui/src/usage-pricing.js:7-33`; USAGE-MODELS-01; PRIN-VOICE-02.

## A company's gateway

### PROVIDER-GATEWAY-01 Limits from a gateway

- **Milestone:** M3.
- **What the person sees:** under More, "Limits from a gateway": "If your company's gateway tells how much is left, its limits show in Usage beside the profile." Each entry is a profile, the host of the address, and what was read there last. "Add a gateway" asks for:
  - "Profile": a harness's profile that has none yet;
  - "Address": "The page of the gateway that answers how much is left.";
  - "Key": "Only if it asks for one." (SETTINGS-KEY-01).

  Save asks the address first, and the limits it named stand under the form as Usage draws them. When Trebell Code cannot tell which numbers are the limit, it says "It answered, but not in a way Trebell Code knows. Pick the numbers." and lists what the answer holds, "spend 42.5", to be picked for "Used", "Limit", "Left" and "Resets". An address without encryption that is given a key says "This address is not encrypted, so the key can be read on its way." Remove asks "Remove the gateway of Claude Code, Work?" and says "Its address goes, and its key with it."
- **States:** none yet / listed: read, or could not be read, with why and when it last could / asking, "Asking the gateway" / the numbers to be picked / saved / the question before it is removed.
- **Data:** S3-67. The setting `gatewayLimits`, `[]` as it comes, one entry for a profile: `{"profile":"claude-work","address":"https://gateway.example/v1/quota","fields":null}`. `fields` holds the paths of picked numbers, else null. Its key is in a key store of its own, `gateway-secrets.json`, readable by the person alone, as the providers' is. The address never holds it: `${KEY}` in it stands for the key, for a gateway that wants it there. `POST /api/gateway-limits` asks, saves and removes, one profile at a time.

  The server asks with `GET`, `Accept: application/json`, and the key in the place of `${KEY}`, else as `Authorization: Bearer` and as `x-api-key`, for 12 s at most and up to 256 KB. It reads an answer by the names of its fields, letter case, `_` and `-` aside, in the answer itself or in an object or list called `data`, `info`, `limits`, `quota`, `quotas`, `budgets` or `windows`:

  | What | Names it goes by |
  |---|---|
  | Used | `used`, `usage`, `spend`, `spent`, `consumed` |
  | Limit | `limit`, `max`, `budget`, `maxBudget`, `total` |
  | Left | `remaining`, `left`, `available` |
  | Share used, 0 to 100 | `usedPercent`, `percent`, `utilization` |
  | When it resets | `resetsAt`, `resetAt`, `reset`, `budgetResetAt`: a date, seconds or milliseconds since 1970, or, under 1,000,000,000, seconds from now |
  | Its name | `name`, `label`, `period` |
  | Its unit | `currency`, `unit` |

  A limit is there when the share is, or two of used, limit and left. An answer can hold several. Each has the fields USAGE-LEFT-01 gives any other (S3-70): its id (`gateway:1`, `gateway:2`), its name, null for one that reads "Limit of the gateway", the share, the amounts with their unit, `money` true for a currency, and the reset time. What the gateway does not name is null, `month` and `money` false.

  ```
  → POST /api/gateway-limits {"action":"set","profile":"claude-work","address":"https://gateway.example/v1/quota","key":"…","fields":null}
  ← {"gatewayLimits":[{"profile":"claude-work","address":"https://gateway.example/v1/quota","fields":null,"hasKey":true}],"limits":[{"id":"gateway:1","windowMins":null,"month":false,"money":true,"name":"Monthly","model":null,"usedPercent":42.5,"amount":{"used":42.5,"limit":100,"unit":"USD"},"startsAtMs":null,"resetsAtMs":1767225600000,"then":null}]}
  ← 400 {"error":"The answer names no limit Trebell Code knows.","code":"no-limit","numbers":[{"path":"account.cost","value":42.5},{"path":"account.cap","value":100},{"path":"account.renews","value":"2026-01-01T00:00:00Z"}]}
  → POST /api/gateway-limits {"action":"set","profile":"claude-work","address":"https://gateway.example/v1/quota","fields":{"used":"account.cost","limit":"account.cap","resets":"account.renews"}}
  → POST /api/gateway-limits {"action":"remove","profile":"claude-work"}
  ```

  | `code` | When | Words |
  |---|---|---|
  | `bad-address` | not a web address | "This is not a web address." |
  | `address-has-key` | a name and password in it, or a part after "?" that is named like a key (`src/mcp-registry.mjs:14`) and is not `${KEY}` | "The address has a key in it. Save it under Key, and write ${KEY} in its place." |
  | `key-refused` | 401 or 403 | "The gateway refused this key.", its own words |
  | `not-answering` | no answer in 12 s, not reachable, or another error of its own | "The gateway did not answer.", the reason |
  | `elsewhere` | it sends the request on to another host | "The gateway sends the request on to another address." |
  | `not-json` | what answers is a page, not numbers | "This address answers with a page, not with numbers." |
  | `no-limit` | no limit was found by name | the numbers to pick |

- **Rules:**
  - An entry is saved only once a limit was read. One saved before goes on until the changed one is, and a key left empty keeps the one that is there.
  - The key goes to that address alone and is never sent on to another host. No answer of the server, no log and no failure holds it, nor the address with the key in its place, nor what else the gateway answered.
  - Its limits stand beside the profile in Usage with the others, read when they are (USAGE-LEFT-01), and count for the second choice of new threads (PROVIDER-FALLBACK-01). A gateway that stops answering leaves the last numbers with their time and the reason.
  - Trebell Native has no profile, so it is not offered. What a harness itself reports of its plan still shows.
  - Only the server asks, for this computer's profiles alone. Removing a profile removes its entry and its key (HARNESS-PROFILE-01).
- **Checks:**
  - a. Given a gateway that answers `{"data":{"spend":42.5,"max_budget":100,"budget_reset_at":"2026-01-01T00:00:00Z"}}`, when the person saves its address with a key for Claude Code's profile Work, then "Limit of the gateway" is read at 42.5% of 100 with its reset, and Usage shows it beside "Claude Code, Work".
  - b. Given one that answers `{"account":{"cost":42.5,"cap":100}}`, then the form lists both numbers, nothing is saved, and with Used and Limit picked it is saved and read.
  - c. Given one that answers 401, then the row says that it refused the key, and the entry saved before still works.
  - d. Given one that sends the request on to another host, then nothing is asked there, and the row says so.
  - e. Given Remove pressed on an entry with a key, then the keyboard is on Cancel; Escape keeps it; Remove takes it, its key is gone from the key store, and Usage has its limit no more.
  - f. Given the gateway's limit at 100% with a second choice set, then a new thread of that profile starts on the second choice.
  - g. Given `https://gateway.example/quota?key=abc` typed as the address, then it is refused with the way to write it, and nothing is saved; given `?key=${KEY}` and abc as the key, then the gateway is asked with `key=abc`, and neither the settings, an answer nor the log holds abc.
- **Test hooks:** `settings.list` with `data-tb-setting="models.gatewayLimits"`; `settings.entry` with `data-tb-entry` (the profile) and `data-tb-state="read|unread"`; `data-tb="models.gatewayNumber"` with `data-tb-field="used|limit|left|resets"`; `settings.fieldError` with `data-tb-field` and `data-tb-code`; `data-tb="dialog.removeGateway"`; schema `gatewayLimitsResult`.
- **Sources:** `src/agent-usage-limits.mjs:1-45`; `src/agent-runtime-manager.mjs:214-220`, `:1536-1541`; `src/gui-server.mjs:2731-2739`; `src/provider-manager.mjs:181-183`, `:987-1017`; USAGE-LEFT-01; HARNESS-STATE-01.

## The server work of this chapter

| Id | What it adds | Item |
|---|---|---|
| S3-60 | `POST /api/providers` for the new UI: the named provider's models whichever harness is active, Test, how a key did last and who stands on it, a code for each refusal, turns stopped when their key goes, and other harnesses' saved levels kept through a pick | PROVIDER-KEY-01, PROVIDER-CHOOSE-01 |
| S3-61 | One model of the person's own changed at a time: its ID, name, level, speed and price (`POST /api/own-models`) | PROVIDER-OWN-01, PROVIDER-PRICE-01 |
| S3-62 | `newThread` and `planFallback`, and `usedUp` for each profile in `GET /api/harnesses`, read again for the one a draft would start in | PROVIDER-START-01, PROVIDER-FALLBACK-01 |
| S3-63 | `shortTexts`: a provider's model or a program on this computer writes short texts; its test; a request that names the thread's harness | PROVIDER-TEXTS-01 |
| S3-64 | The makers' public prices, `turnCost`, and `GET /api/model-prices` | PROVIDER-PRICE-01 |
| S3-65 | A turn's record keeps its speed, the length of its prompts and whether it was billed | PROVIDER-PRICE-01 |
| S3-66 | `modelsCountAs`: models that count as another, or not at all | PROVIDER-SAME-01 |
| S3-67 | `gatewayLimits`: a gateway's address and key, reading its answer, and its limits beside a profile's | PROVIDER-GATEWAY-01 |

## Later

- **M4:** the names of threads (P-366, SIDEBAR-NAME-01) and tidied dictation (P-567, `dictation.tidy`, COMPOSER-DICTATE-01) written by the model for short texts; commit and pull request texts asked for in the Git tab (GIT-TEXT-01); what is left of a plan beside the thread (PANEL-OVERVIEW-01) and in the model picker (COMPOSER-MODEL-01); the few models a person uses first in the picker (COMPOSER-MODEL-01).

## Carried

| Row or feature | Item |
|---|---|
| LEDGER-NATIVE-2 | PROVIDER-KEY-01 |
| LEDGER-NATIVE-3 | PROVIDER-KEY-01 |
| LEDGER-NATIVE-4 | PROVIDER-KEY-01, with SETTINGS-KEY-01 |
| LEDGER-NATIVE-5 | PROVIDER-START-01 and PROVIDER-TEXTS-01, restated: each says what its first choice means now. The classic's bare Default model and Git text model stay the classic's |
| LEDGER-NATIVE-6 | PROVIDER-KEY-01 |
| LEDGER-NATIVE-7 | PROVIDER-CHOOSE-01, PROVIDER-KEY-01, PROVIDER-MODELS-01 |
| LEDGER-NATIVE-8 | PROVIDER-OWN-01 |
| LEDGER-NATIVE-9 | PROVIDER-PRICE-01 |
| LEDGER-NATIVE-10 | PROVIDER-CHOOSE-01, with HARNESS-LIST-01 |
| LEDGER-NATIVE-11 | PROVIDER-CHOOSE-01, restated: a thread also keeps its provider and its model |
| LEDGER-NATIVE-12 | PROVIDER-MODELS-01, with COMPOSER-EFFORT-01 |
| LEDGER-NATIVE-13 | PROVIDER-CHOOSE-01 |
| LEDGER-NATIVE-14 | PROVIDER-KEY-01, PROVIDER-MODELS-01 |
| LEDGER-PERF-29 | PROVIDER-CHOOSE-01, PROVIDER-KEY-01 (S3-60) |
| LEDGER-SET-46 | PROVIDER-OWN-01 |
| P-191 | PROVIDER-PRICE-01 (S3-64, S3-65); where Usage says it, USAGE-MODELS-01 |
| P-208 | PROVIDER-TEXTS-01 (S3-63): commit messages and pull request texts now, the names of threads and dictation with P-366 and P-567 (M4) |
| P-209 | PROVIDER-FALLBACK-01 (S3-62) |
| P-262 | PROVIDER-LOOK-01 |
| P-264 | PROVIDER-SAME-01 (S3-66) |
| P-265 | PROVIDER-GATEWAY-01 (S3-67) |
| P-286 | PROVIDER-OWN-01 (S3-61) |
| P-314 | PROVIDER-PRICE-01 |
| P-319 | PROVIDER-OWN-01 |

LEDGER-SET-50's Git text model is PROVIDER-TEXTS-01's, and P-298's model is PROVIDER-START-01's; 09-settings and 18-connections carry the rest of both. Left out: none.
