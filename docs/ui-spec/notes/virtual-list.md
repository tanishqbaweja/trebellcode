# The conversation's virtual list (U1-4)

The conversation will be a virtual list: a thread can hold thousands of rows of very different heights, the last row grows while the model streams, rows are added after it, and pages of history are added above it. Three libraries were measured on one long, streaming timeline: virtua 0.55.0, TanStack Virtual 3.14.28 and Legend List 3.9.0.

**The pick is TanStack Virtual**: `@tanstack/react-virtual` 3.14.28 over `@tanstack/virtual-core` 3.19.13, both MIT. This note gives the numbers, the reasons, and what the list needs from the conversation's rows. The checks it serves are PERF-P1, PERF-P8 and PERF-P9 (16-performance.md).

**Changes.** 2026-12-14 (U1-6): the spike's compiled variant was run again and does not reproduce: the installed React Compiler (`babel-plugin-react-compiler` 1.0.0) leaves a component that calls `useVirtualizer` alone, so the lines about the compiler below say so. The list moved from the gallery's timeline to `ui-next/src/list/VirtualList.tsx`, where the conversation and the gallery's timeline both draw in it.

**Changelog.**

- 2026-12-17 (R1-5): the list follows the end when it opens at its end; a thread the person left away from its end opens at the place kept for it without following, until the person's own move brings the view back to the end, as `VirtualList.tsx` starts its follow controller free unless the list opened at its end. Reason: R1-5's review, finding 7.
- 2026-12-16 (R1-5): the list no longer calls `useVirtualizer`: a hook of its own over TanStack's `Virtualizer` class (`useListVirtualizer`, `ui-next/src/list/virtualizer.ts`) writes each row's place and the rows' height in the page itself and draws the list again only when the rows it draws change, not when only the virtualizer's scrolling state flips. U1-8's build did this through `useVirtualizer`'s own `directDomUpdates` option, which still drew the list again at each such flip; its repair (f8beb934) replaced it with the hook. Reason: U1-8, PERF-P2's commits.
- 2026-12-16 (R1-5): four points of U1-9's: following the end is the person's (`ui-next/src/list/follow.ts`): only their own move toward earlier rows stops it, and a move that does not go up and comes back to the end starts it again; the list keeps room below its rows while it does not follow, so a fold or a sent message keeps its place; the line above the loaded turns is the virtualizer's scroll margin; and `setEndThreshold` switches the virtualizer's own following on and off with the person's. "What stays in the repository" also says that virtua and Legend List left `package.json` and the lock (d6d76d62). Reason: U1-9.
- 2026-12-14 (R1-4): "For later items" no longer says the build's notices cannot follow a stylesheet in a chunk that is not an entry's alone: since PLUMB-2 (32edad09, dab082fc) they follow it through the chunks whose `viteMetadata.importedCss` lists it, so the timeline page's chunk layout is no longer needed for them (55d2e727). Reason: PLUMB-2.

## How it was measured

- **The pages.** During the spike the gallery had one page per library, `/next/gallery/timeline-<library>`, each loading its library in a chunk of its own. All three drew the same synthetic timeline (`ui-next/src/gallery/timeline/timeline-data.ts`): 5,000 rows made from each row's id, so every page and every load gets the same rows. About 10% are a person's message (one to three sentences in a bubble), 25% a short line, 30% a long reply (one to three paragraphs), 25% a tool line and 10% a code block (3 to 40 lines). A row's key is `r<id>`; older rows take ids below the first row's, newer rows ids above the last.
- **The page.** A 48 px bar over the list, which fills the rest of the window and scrolls inside itself (`contain: strict`); each row's words sit in a reading lane of `--lane-w`, at the conversation's text size. Rows are spaced by their own padding, never by margins, and a row draws again only when its object changes (`memo`).
- **The build and the browser.** A production build of `ui-next` (its own Vite config, the React Compiler on), served at `/next/` by the GUI server in mock mode; Playwright 1.63 with headless Chromium, a 1600 by 980 window and one worker, through the e2e runner (lowest CPU priority, empty homes), on a 14-core laptop.
- **Each library at its best for a chat.**
  - virtua: its `Virtualizer` inside the list's own scrolling element, as its `VList` does; `shift` set on the drawing that adds rows at the top; no size hint, so it estimates unmeasured rows from the rows it has measured. virtua does not follow the end itself, so the page did: a flag that only the person's gestures (wheel, touch, keys, the scrollbar) set or clear, and `scrollToIndex(last, { align: "end" })` after every change of the rows and every resize virtua reports.
  - TanStack Virtual: `useVirtualizer` with `getItemKey`, an estimate by the row's kind (person 72, line 40, reply 190, tool 30, code 250 px), `overscan: 4`, `anchorTo: "end"` and `followOnAppend: true`; rows placed by `transform` and measured by `measureElement`. The component carries the React Compiler's opt-out (`"use no memo"`), which the installed compiler does not need (see below).
  - Legend List, on the web (`@legendapp/list/react`): `keyExtractor`, `getItemType` (the row's kind), `estimatedItemSize: 120`, `initialScrollAtEnd`, `maintainScrollAtEnd` and `maintainVisibleContentPosition: { data: true }`; row recycling off, as conversation rows will hold state of their own.
- **Sampling.** Once a frame, after the frame's layout and after the list's own resize callbacks (a ResizeObserver made after the list's, on an element changed every frame), so each sample is the frame as it is painted. Blank space is the part of the view no drawn row covers; blank space or overlap of a pixel or two comes from rounding row heights, sits inside the rows' padding, and is not counted, only more than 4 px. Long tasks come from a `longtask` PerformanceObserver, which each run first checks against an 80 ms task of its own. The main thread's busy share is Chromium's `TaskDuration` over the wall time, read through the DevTools Performance domain, with its script and layout parts. A prepend or a jump starts in a task of its own, as a socket message or a click does.
- **The scenarios.** (a) The view rests in the middle (row 2,500 at the top); 200 older rows are added at the top; the row being read is followed for 60 frames. (b) The view is at the end and a new reply row is added; for 30 s, the last row grows by 100 characters every 16 ms, timed by the clock so every list gets the same 187,500 characters, and every 1.5 s a tool line and a new reply are added (40 rows in all). (c) From the end, a jump to row 100 and back to the end. (d) In the middle and at the end, the window goes from 1600 to 600 px wide, so every row wraps again, and back. (e) The size each library adds to the production build. And PERF-P8's sweep: from the end, 40 wheel steps of 800 px, 50 ms apart.
- **Runs.** A first pass of three runs of each library, the libraries taking turns, then a second pass of three; the tables give the middle run, and where runs differed, the lowest and highest in brackets.

## The numbers

### First pass

(a) 200 rows added at the top while the view rests in the middle, followed for 60 frames:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| Largest move of the row being read | 0 px | 0 px | 0 px |
| Its move once settled | 0 px | 0 px | 0 px |
| Frames it was not drawn | 0 | 0 | 0 |
| Frames with over 4 px of the view blank | 0 | 0 | 0 |
| Tasks over 50 ms | 0 | 0 | 0 |

(b) Following the end for 30 s:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| Frames sampled | 1790 | 1789 | 1796 |
| Frames per second | 59.7 | 59.6 | 59.9 |
| Distance from the end, middle frame | 0 px | 0 px | 0 px |
| Distance from the end, 95th percentile | 0.5 px | 0 px | 0 px |
| Distance from the end, worst frame | 72.2 px (72.2 to 95.5) | 72 px | 0 px |
| Frames more than 1 px from the end | 76 (73 to 76) | 13 (8 to 20) | 0 |
| of which the newest row was not drawn yet | 9 (8 to 9) | 0 | 0 |
| Distance from the end once settled | -0.4 px | 0 px | 0 px |
| Tasks over 50 ms | 0 (0 to 3) | 0 (0 to 1) | 0 (0 to 3) |
| Longest task | 0 ms (0 to 150) | 0 ms (0 to 53) | 0 ms (0 to 150) |
| Main thread busy | 23.5% (20.3 to 29) | 24.1% (17.8 to 28.3) | 43.2% (41.4 to 54.7) |
| of which script | 4.4% | 5.8% | 27.5% |
| of which layout | 9.1% | 9.1% | 8% |
| JavaScript heap after | 15.5 MB | 14.7 MB | 27.6 MB |

(c) A jump from the end to row 100 and back, frames counted from the jump:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| Frames until row 100 is drawn at the top (within 1 px) | 1 | 1 | 1 |
| Its distance from the top once settled | 0.2 px | 0 px | 0 px |
| Frames with over 4 px blank, or rows overlapping by over 4 px | 0 | 0 | 0 |
| Back: frames until the end is shown (within 1 px) | 1 | 1 | 1 |
| Back: distance from the end once settled | 0.3 px | 0.4 px | 0.4 px |
| Back: frames with over 4 px blank | 0 | 0 | 0 |
| Tasks over 50 ms, both ways | 0 | 0 | 0 |

(d) The window resized from 1600 to 600 px wide and back, 60 frames each way:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| In the middle: largest move of the row being read, narrower / wider again | 0 / 0 px | 0 / 0 px | 0 / 0 px |
| In the middle: frames with over 4 px blank, narrower / wider again | 0 / 0 | 0 / 0 | 0 / 1 (96 px) |
| At the end: worst distance from the end, narrower / wider again | -0.2 / -0.2 px | 0.4 / 0.4 px | 0.4 / 0.4 px |
| At the end: frames with over 4 px blank, narrower / wider again | 0 / 0 | 0 / 0 | 0 / 1 (96 px) |
| Tasks over 50 ms | 0 | 0 | 0 |

### Second pass

(b) again, three runs each; another heavy run shared the machine for part of this pass, which shows in its long tasks:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| Frames more than 1 px from the end | 73 (70 to 95) | 13 (11 to 18) | 0 |
| of which the newest row was not drawn yet | 10 (9 to 11) | 0 | 0 |
| Distance from the end, worst frame | 96.1 px (95.6 to 168.4) | 72 px | 0 px |
| Tasks over 50 ms | 3 (0 to 7) | 0 (0 to 6) | 2 (0 to 2) |
| Main thread busy | 26.4% (20 to 28.3) | 20.3% (16.9 to 26.2) | 44.9% (44.9 to 47.4) |
| of which script | 5.1% | 4.6% | 27.5% |

PERF-P8's sweep, from the end, 40 wheel steps of 800 px, 50 ms apart; every figure but the long tasks and the busy share was the same in all three runs:

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| Frames sampled | 199 | 201 | 250 |
| Frames with over 4 px of the view blank | 39 | 0 | 0 |
| Largest blank space | 600 px | 0.4 px | 0.4 px |
| Frames with rows overlapping by over 4 px | 0 | 0 | 0 |
| How far the scroll position moved (the wheel asked for 32,000 px) | 16,444 px | 27,565 px | 30,778 px |
| How much the list grew on the way, as rows were measured | 34,726 px | 4,845 px | 1,456 px |
| Tasks over 50 ms | 0 | 0 (0 to 1, of 63 ms) | 1 (0 to 4, up to 205 ms) |
| Main thread busy | 12.1% (10.7 to 12.6) | 9.9% (9.8 to 14.6) | 18.1% (11.6 to 30) |

The scroll position moves less than the wheel asks where rows above the view are measured taller than their estimate: the list moves the view back by the difference, so the rows in view stay still.

### Long tasks

Every task over 50 ms came in a burst of several, some of 400 to 600 ms, at moments that had nothing to do with the stream's progress, and they fell on virtua and Legend List runs alike and once on TanStack's. The runs go at the lowest CPU priority, so the system pausing the browser fits them better than the lists' own work, which is steady from delta to delta. In the first pass the middle run of each library had none; the busy share is the steadier measure of what each list costs.

### The list's height, estimated and measured

Walking through every row, 8 at a time, until each had been drawn once, the 5,000 rows measured 685,132 px in all. At opening, with only the rows near the end measured, the lists put them at 202,333 px (virtua, 30% of the measured height), 533,785 px (TanStack Virtual, 78%) and 599,587 px (Legend List, 88%). The measured means by kind: tool line 25 px (every one), short line 40 px (every one), a person's message 77 px (48 to 120), reply 231 px (40 to 520), code block 432 px (84 to 797). The spike's estimates for replies and code blocks were low, and a reply's or a code block's height follows its length far more than its kind.

### Other settings tried, one run each unless said

- **virtua following the end with a direct write of the scroll position** from its resize callback, in place of `scrollToIndex`, which waits before it scrolls: while the last row was drawn it was never more than 0.5 px from the end; the 19 frames off the end were all frames where a row just added was not drawn yet, about one for each addition; busy 24.2%.
- **virtua with a 560 px draw buffer** (about TanStack's four rows): in the sweep, 30 frames with over 4 px blank, the largest 240 px (two runs). **With a 140 px size hint**, close to the measured mean: 42 frames, the largest 599 px (two runs). So virtua's blank frames come from drawing a frame late while the person scrolls fast, not from its buffer or its estimates.
- **TanStack Virtual without `"use no memo"`**: during the spike, built so, the last row was missing from the view while streaming in 1,440 of 1,790 frames, up to 6,466 px below it. U1-6 ran it again and it does not reproduce: the installed compiler (`babel-plugin-react-compiler` 1.0.0) does not compile a component that calls `useVirtualizer`, with the directive or without it (it reports the call as the use of a library it knows it cannot memoize, and leaves the component as written), and in 10 s of scenario (b), sampled the same way, the newest row was drawn in every frame, built without the directive (599 frames) and with it (601 frames).
- **TanStack Virtual with `overscan: 1`**: in the sweep, 3 frames with over 4 px blank (the largest 14 px) and 5 frames with rows overlapping by up to 140 px, rows drawn at their estimated place before they were measured (two runs). Four rows of overscan had none.
- **Legend List with row recycling on**: busy 44.6% while streaming, as without it.

### (e) Size

Each library alone, bundled from exactly what the page uses (`Virtualizer`, `useVirtualizer`, `LegendList`) with React outside it, minified by esbuild as Vite's build minifies, then compressed; and each page's chunk in the production build as B11-next measures it (`scripts/perf/lib/bundle.mjs`), which holds the library and the page's list component. KB are 1,024 bytes; gzip at level 9.

| | virtua | TanStack Virtual | Legend List |
|---|---|---|---|
| The library alone, minified | 7.6 KB | 35.8 KB | 166.8 KB |
| gzip | 4.0 KB | 10.7 KB | 54.0 KB |
| brotli | 3.7 KB | 9.7 KB | 47.3 KB |
| The page's chunk in the production build, raw / gzip | 9.1 / 4.7 KB | 37.2 / 11.2 KB | 169.2 / 54.2 KB |
| What it brings | `virtua` | `@tanstack/react-virtual`, `@tanstack/virtual-core` | `@legendapp/list`, `use-sync-external-store` |

With all three pages, the new UI's later-loaded code was 227.5 KB raw and 74.8 KB gzip, inside PERF-BUDGET-02's 750 and 240 KB. virtua's published build also carries `/* @__PURE__ */` comments where Rollup cannot read them, and every build warned about them.

### Licences, from the installed packages

- TanStack Virtual: `@tanstack/react-virtual` 3.14.28 and `@tanstack/virtual-core` 3.19.13 each declare `"license": "MIT"` and ship the MIT License text, "Copyright (c) 2021-present Tanner Linsley". The core has no dependency of its own; the React package depends only on the core, with React and React DOM as peers.
- virtua 0.55.0: MIT, "Copyright (c) 2022 inokawa", no dependencies.
- Legend List 3.9.0: MIT, "Copyright (c) 2022 Moo.do LLC", with `use-sync-external-store` (MIT) as its one dependency.

## Why TanStack Virtual

- **The two behaviours a conversation lives on are the library's own.** Rows added at the top left the row being read where it was, 0 px in every run, found by the key of the row at the top of the view, with no flag to set on the change that adds them. At the end, the view stayed at the end as the last row grew and followed the rows added after it: in 30 s of a stream far faster than a model's, the end was in view in all but about 13 of some 1,800 frames, each of those off by one to three lines for a single frame, and every added row was drawn in its first frame. Both hold only on two conditions that the review of the kept page found, which the measured page did not meet and the kept page now does (see what the list needs from the rows, below): key and estimate functions made over the list of keys they serve, and the list's own check for a row added at the end while growth is not measured yet. Without the first, a page of history that landed while a row's new height waited for its drawing held the wrong row in place, and the view jumped 200 rows. Without the second, a row added in a later drawing of the frame in which the last row grew was not followed, the view was left 145 px short of the end, and from then on it followed nothing. With virtua the page must write both itself: `shift` on exactly the drawing that adds rows at the top, and its own following of the end, which in the form virtua's examples use was off the end, mostly by a line, in about 4% of frames, and in its best form still left each added row undrawn for a frame.
- **It scrolls through history without blank frames.** In PERF-P8's sweep it showed no blank space; virtua showed blank space in one frame in five, up to 600 px, under every setting tried.
- **It costs the main thread no more than the smallest library.** While streaming, it and virtua each kept the main thread about a fifth to a quarter busy, inside PERF-P9's 35%; Legend List took 41% to 55%, with script alone taking more than a quarter of the time.
- **It takes an estimate for each row and keeps measured heights by key.** Its first height for the timeline was within a quarter of the measured one, virtua's under a third of it. A row added or removed anywhere keeps every other row's measured height with its row; virtua keeps them by position.
- **Its size is moderate**: 10.7 KB gzip, against 4.0 KB for virtua and 54.0 KB for Legend List. The conversation is drawn on the first load, so this counts against PERF-BUDGET-01's 160 KB gzip, of which the scaffold uses 78.3 KB.
- **Its costs.** The component places the rows itself, each in an absolutely placed wrapper that carries the virtualizer's `measureElement` ref and `data-index`. The component that calls `useVirtualizer` must not be memoized by the React Compiler, as the virtualizer is one object that changes inside itself; the installed compiler leaves such a component alone, and the list keeps its `"use no memo"` directive to say so where it is read. Since U1-8 the list holds the virtualizer through a hook of its own in place of `useVirtualizer` (below), which carries the same directive.

Legend List is out on its cost: it is the only one that never left the end, but it took 41% to 55% of the main thread while streaming, over PERF-P9's 35%, turning on its row recycling did not change that, and it is the largest by far. Its web support is real: its `@legendapp/list/react` entry draws with React DOM, and every scenario ran on it, though its README still lists a React DOM implementation on its roadmap.

## What the list needs from the rows

- **A stable key for every row**, through `getItemKey`: the timeline item's own id, the same from the row's first frame to its last. The virtualizer keeps measured heights by key, finds the row to hold in place by key when rows arrive at the top, and tells an addition at the end from one at the top by the keys at the two ends. A row whose key changes is a new row: its height is estimated again and the view may move. A placeholder that becomes a finished item must carry the item's id from the start, or be removed and the item added as a new row. A row replaced by another under a new key in one change, the count and both end keys unchanged, is a new row to the virtualizer only when the key function is made again over the new list of keys (see the key and estimate functions below): with the earlier function the new row stayed in the old key's element, and a later, unrelated change of the rows drew it again from scratch.
- **A height estimate for every row, from what the row is**, through `estimateSize`: by kind at the least (PERF-P8's rule), and for replies and code blocks by length as well (lines of text at the lane's width, lines of code), since their heights spread over a factor of ten. It stands until the row is drawn and measured once; the closer it is, the less the scrollbar and a far jump move when the real height arrives.
- **Rows spaced by their own padding, never margins**: the virtualizer measures the row's own box, and a margin falls outside it. The virtualizer rounds each height to whole pixels, so positions drift by a pixel or two over a screenful; a few pixels of padding hide it, and a `measureElement` of our own can drop the rounding if it ever shows.
- **Heights that settle from what is drawn**: anything that arrives later (an image, a font) changes the row's own box, which the virtualizer sees and measures again; a row reserves the space it knows is coming, such as an image's size.
- **Key and estimate functions made over the list of keys they serve**: `getItemKey` and `estimateSize` read one fixed list of the rows' keys (and what the estimate needs, here the kinds), and are made again only when that list changes, as a row is added, removed or replaced, or when the page gives the list a new estimate function, for a new lane width; a streamed delta changes a row's text and not its key, so it keeps them, and does not make the virtualizer work out every row's place again. They must never read the newest rows through a ref. On a change of the rows the virtualizer first places the rows as they were, through the functions it was given before the change, whenever a row has been measured since its last drawing (a row's new height waiting for its drawing); functions that read the newest rows show it the new keys at the old places, so after a page of history it held the wrong row in place. The conversation's store can hand the list a version of its list of keys that only an added, removed or replaced item changes; the list compares the keys and kinds of each new set of rows with the last ones, and keeps the estimates of the rows it kept (`ui-next/src/list/VirtualList.tsx`).
- **The list's own check for a row added at the end**: the virtualizer decides whether to follow a row added at the end from how far the scrolling element can still scroll, but learns a row's new height only from the frame's resize observers. Text is drawn once a frame (PRIN-CALM-01) and items are applied as their messages arrive, so an item can land between a frame's drawing of text and that frame's resize observers. The grown row has then already stretched the element's scroll range past the end the virtualizer knows of, so it counts itself away from the end, does not follow the new row, and from then on follows nothing. So before a drawing that changes the last row's key, the list checks whether its view is at the end of the rows as measured (the total size, less the view's height and the scroll position the virtualizer keeps), which growth not measured yet does not change, while the element reads as away from the end; if so, it calls `scrollToEnd()` once the drawing is done. Every other drawing is left to the virtualizer, so the stream is followed as before. Two other ways were weighed. Clipping the rows' box to the measured height (`overflow-y: clip`) also closed the hole, but it left the view one to three lines short of the end, for a frame each, in 46 to 79 frames of the 30 s stream, against 12 to 20 without it. Drawing the growth and the added rows of a frame in one drawing would hold only as long as every source of rows kept to it.
- **Rows that draw only when their own item changes**: each row is a `memo` component given its own item, so a delta draws only the row it grows (PERF-P1); the list's component and its virtualizer hook are left uncompiled, each carrying `"use no memo"`, as the virtualizer is one object that changes inside itself.
- **A list that draws only when the rows it draws change** (U1-8): the list holds TanStack's `Virtualizer` class, which `@tanstack/react-virtual` exports beside `useVirtualizer`, through a hook of its own (`useListVirtualizer`, `ui-next/src/list/virtualizer.ts`), and no longer calls `useVirtualizer`. The hook writes each row's place (by `translateY` alone, so a row is never placed in two forms by two writers) and the height of the element that holds the rows in the page itself: a row measured at a new size, or the view following the end of a growing reply, moves what is on screen without a drawing. The list draws again only when the rows it draws change, the rows in view and the overscan around them, and not when only the virtualizer's scrolling state flips, which it does several times a second while the view follows the end of a streaming reply, nor when a row passes from the view to the overscan above it. Those drawings were commits beyond the one each batch of a stream makes (PERF-P2).
- **A few rows of overscan** (four here): with one, rows came into a fast scroll at their estimated place and overlapped their neighbours until measured.
- **The list opens at its end** (`scrollToEnd()` when it mounts) and follows the end from there. A thread the person left away from its end opens at the place kept for it (CONV-SCROLL-04) instead, not following the end, until a move of the person's own brings the view back to it (below; `VirtualList.tsx` starts its follow controller free unless the list opened at its end).
- **Following the end is the person's** (`ui-next/src/list/follow.ts`, CONV-SCROLL-01): only a move of their own toward earlier rows stops it, the wheel or the touchpad turned up, a key that scrolls up, the scrollbar or a selection dragged up, or a finger; a move that does not go up and brings the view back within 48 px of the end starts it again. Rows growing or shrinking, a notice, the composer growing, a resize or a fold never stop it. The list tells the virtualizer through `setEndThreshold` (`virtualizer.ts`): while the view follows the end, `scrollEndThreshold` is 1 px, so the virtualizer counts itself at the end and follows growth and rows added at the end; otherwise it is -1, so the virtualizer follows nothing, also between drawings, and never carries the person's reading back to the end.
- **Room below the rows while the view does not follow the end**: the element that holds the rows keeps at least the height that reaches the view's bottom, so a change below the view never moves it: a fold pressed shut, or a sent message held near the view's top (CONV-SCROLL-03), which has the room below it that it needs until the rows after it reach the view's bottom. The person's scrolling up gives the room back, and following the end again takes it away.
- **The line above the loaded turns is the virtualizer's scroll margin** (`scrollMargin`, CONV-HISTORY-01): drawn above the rows inside the scrolling element and never virtualized, it is counted by the virtualizer, so a page of earlier turns that lands under it keeps the row being read in place. A change of its height that comes with no change at the rows' edges moves every row, which the virtualizer does not make up for, so the list moves the view with them once they are drawn.
- **Its own size, and estimates at the lane's width** (U1-6's repair): a view that follows the end stays at the end when the list changes size, which the virtualizer does not do by itself: as the list narrows, the drawn rows are measured taller against a view it has already found shorter, so it counts itself away from the end and the growth goes below the view. Whether the view follows the end is the person's alone (above), so a change of size never stops it. The conversation's estimates wrap text at the lane's width, the list's width less the rows' padding at most `--lane-w` (LAYOUT-LANE-01), by Inter's widths of the characters: the list reports its width, a new lane width is a new estimate function, and the list estimates every row again with it, rows it has measured keeping their measured heights, then puts the view back at the end or with the row at its top where it was, since the virtualizer keeps the view in place only when rows come or go at the edges. In the gallery's long replies, every row's estimate was within 4% of its measured height at lanes of 704, 528 and 368 px, against up to 40% at 368 px with the estimates made at 704 px.

## What stays in the repository

- The list itself, `ui-next/src/list/VirtualList.tsx` since U1-6, which the conversation (`ui-next/src/conversation/`) draws in, its rows estimated by their kind and their length at the lane's width (PERF-P8); its virtualizer hook, `virtualizer.ts` (U1-8), the person's following of the end, `follow.ts`, and the place it keeps for a thread, `place.ts` (U1-9), beside it.
- The gallery page `/next/gallery/timeline`: the synthetic timeline (`ui-next/src/gallery/timeline/`) drawn by TanStack Virtual, with its controls for tests (`window.__tbTimeline`).
- Its e2e, `ui-next/e2e/virtual-timeline.spec.js`: only the rows near the view are drawn, each under its own key; rows added at the top leave the row being read in place, also when they land right after that row changed size; the view follows the end as the last row grows and rows are added, also when the growth and an added row come in two drawings of one frame, and a wheel gesture away stops it; a far jump lands its row at the top and the way back lands at the end; a resize leaves the row being read in place. A row a check measures must be drawn, or the check fails, and each wait for the list to settle is bounded by the clock and names what kept changing. The page's `drawNow` control draws a change at once (React DOM's `flushSync`), so the test of two drawings in one frame does not depend on timing.
- The kept page differs from the measured one by the review's two fixes above, the key functions and the check for a row added at the end. Measured again with both, three runs of every scenario and three more of (b): (a), (c), (d) and the sweep gave the figures in the tables above; in (b) the view was more than 1 px from the end in 12 to 21 frames of about 1,750, each a line to three lines for a single frame, with the newest row always drawn and 0 px from the end once settled, against 14 to 20 for the measured page's list run in the same hour. Their busy shares are not compared: other runs shared the machine during some of them.
- virtua and Legend List are imported nowhere, and their packages, `virtua` and `@legendapp/list`, left the development dependencies and the lock after U1-4 (d6d76d62); `use-sync-external-store`, which came with Legend List, stays in the lock, as `@base-ui/react` needs it.

## For later items

- **The build's notices follow a stylesheet through the chunks that list it** (PLUMB-2, 32edad09). While the lazy list chunks imported the page's stylesheet module, the gallery's chunk had to export it to them, stopped being the gallery's entry alone, and Vite named its stylesheet after no module, which `scripts/bundled-notices.mjs` could not follow then. The notices now follow a stylesheet through each chunk whose `viteMetadata.importedCss` lists it: a chunk several entries share, a dynamic entry's chunk that exports to the chunks it loads, and a chunk of styles alone that Vite folds into the chunks that load it, whose rendered modules are placed since dab082fc. So the timeline page's chunk layout is no longer needed for the notices (its comment says so since 55d2e727), and the conversation's own code splitting is free of it.
- **PERF-P8's new UI part, as far as this page goes:** in the sweep, TanStack Virtual's middle run had no task over 50 ms and no blank frame; one run of three had one task of 63 ms.
