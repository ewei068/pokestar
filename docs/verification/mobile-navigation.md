# Main navigation investigation · #267

A player reports intermittent failures leaving Rewards or Play via the
bottom bar. Selecting Gifts sometimes restores navigation. The cause is
open. No behavior change was made during this investigation.

## iOS Chrome recording and rapid taps · 2026-12-31

The recording shows the public site. Around 1.3 seconds, Pokémon has the
purple hover background while Play stays selected. At 4 seconds, More has
the hover background while Rewards remains selected. At 16.1 seconds, Catch
briefly highlights while Play stays selected. Scrolls intervene before some
successful transitions. The recording shows the visual outcome only.

The public bundle (index-MWLXF7d_.js) uses the fixed bar. The batch build at
999084c uses the internal scroll container on iOS Chrome. Both delegate clicks
to the same route handler. The hover rule changes the background and border.
There is no application debounce or navigation lock. A tap can highlight a
link without navigating if the browser never delivers a click. A click can
also reach the handler and fail after it prevents the default action.

The local diagnostic serves the two builds with the same read-only sample
responses. The root uses the public bundle and /branch/ uses the batch build.
The Mac receives event summaries at /log. Each row includes the build, run,
elapsed milliseconds, event, event details, URL hash, selected tab, heading
and history length. Pointer rows include the target and hit-tested tab.
The log is held in memory and resets on restart.

Chrome and WebKit emulated touch at 402 × 680 with an iOS Chrome user agent.
Each build passed 70 transitions per engine, alternating the anchor, icon and
text with 40–340 ms waits and periodic scrolling. All 280 reached the expected
hash, active tab and heading. Back and Forward passed on both builds. These
checks did not reproduce the phone failure.

Two controlled probes produced the same visible symptom. A pointer sequence
without a click left Play selected while Rewards hovered. An injected history
exception left the same screen but recorded the click and error. WebKit also
rejected the 101st scripted push in a burst of 100 within 10 seconds. That
threshold is far above the recorded pace. Check the first missing event or
exception on the device before choosing a fix.

## Baseline at 675bb82

- [SiteShell](../../web/src/navigation/SiteShell.tsx) renders actual anchors
  for all five tabs. The shared [route handler](../../web/src/navigation/useSiteRoute.ts)
  delegates clicks at the app root, resolves the closest link, pushes history,
  updates the route and emits popstate. Play and Rewards listen to that event
  for local view state. Their tab controls are separate from the main links.
- Tested a production build with Playwright in WebKit and Chrome, using
  simulated signed-in API responses and no real player data. Start at
  `#rewards` (25 daily quests), `?rewardsView=gifts#rewards` or `#play`
  (25 trainer rows). Activate More and Catch once each from each source,
  targeting the anchor center, SVG center and text center separately. Check
  the hash and active main link, then go Back and check the source UI.
  The Catch data endpoint was simulated as unavailable. This tests navigation,
  not catching.
- All 72 transitions passed across the two engines, desktop mouse
  (1280×820) and emulated touch (390px wide with heights 780, 810 and 840).
  The latter two heights included scrolling up to 445px before tapping.
- At 390×840 after scrolling, all five link centers hit the expected
  anchor. The [mobile styles](../../web/src/style.css) leave gaps between
  links and padding outside them. At the horizontal center of Catch, 57 of
  68 vertical CSS pixels hit the anchor. That leaves some dead space but
  does not explain failures confined to specific screens.
- Resizing a simulated viewport does not exercise the actual collapsing
  browser toolbar, iOS gesture handling or a device safe area. The test
  did not include an active tutorial pointer or an open modal.

## Capture the first failed tap

Compare the same phone with browser controls expanded and retracted, during
and after scrolling, with and without the tutorial cue. Repeat the same tab
target before and after switching to Gifts. Inspect the live document with
remote developer tools. This temporary console trace records only event type,
geometry and tab names. Reload to remove it.

```js
for (const type of ["pointerdown", "pointercancel", "pointerup", "click", "popstate"]) {
  window.addEventListener(type, event => {
    const bar = document.querySelector(".system-bar");
    const tab = node => node?.closest?.("[data-tutorial-nav]")?.dataset.tutorialNav;
    const hit = "clientX" in event && document.elementFromPoint(event.clientX, event.clientY);
    const target = tab(event.target);
    const bottom = bar?.getBoundingClientRect().bottom;
    const viewport = window.visualViewport;
    const visibleBottom = viewport && viewport.offsetTop + viewport.height;
    requestAnimationFrame(() => console.log(type, {
      target, hit: tab(hit), bottom, visibleBottom, prevented: event.defaultPrevented,
      active: tab(document.querySelector(".system-bar [aria-current]")),
      route: ["play", "pokemon", "catch", "rewards", "more"].find(page => location.hash === "#" + page)
    }));
  }, true);
}
```

No pointer event suggests interception outside the document. A mismatched
hit suggests geometry or an overlay. Cancellation or a missing click points
to gesture handling. A delivered click with a stale route needs a breakpoint
in the shared handler and history calls. Check console exceptions. A changed
route with stale UI needs a render and state trace. Capture the failing case
as a regression before repairing the responsible layer. Retest all five
tabs, keyboard navigation, Back and the original phone scenario.
