# Web enhancements

## Resume here

Use the primary checkout and `codex/web-enhancements`, based on `main`
at `675bb82` (PR #240). The maintainer reports the prior release deployed.
Use the [batch issues](https://github.com/ewei068/pokestar/issues?q=is%3Aissue%20label%3Aweb-enhancement)
and [Project 3](https://github.com/users/ewei068/projects/3/views/2)
filtered by `label:web-enhancement` for live progress. Follow the
[ticket workflow](../agents/issue-tracker.md#batch-workflow).

**Next** — Test the [signed-out homepage](../design/signed-out-home/README.md)
for [#272](https://github.com/ewei068/pokestar/issues/272) with Discord sign-in.
The maintainer approved #269, #273, #276 and #277.
For [#268](https://github.com/ewei068/pokestar/issues/268), repeat the recorded
scrolls in iOS Chrome with the Welcome pointer visible. The browser controls
may stay expanded with internal scrolling. Check the full bar, the arrow over
Rewards, the final row and tap targets in both orientations. Repeat with the
battle move tray open. See the
[mobile browser controls results](web-battler.md) for simulated checks.
For [#267](https://github.com/ewei068/pokestar/issues/267), compare the first
missed tap on iOS Chrome in the public and batch builds using the
[navigation investigation](../verification/mobile-navigation.md).
[#270](https://github.com/ewei068/pokestar/issues/270) tracks native selectors.

## Scope

- [#266](https://github.com/ewei068/pokestar/issues/266) covers the checkout,
  shared branch and status workflow. Keep the tracking issue separate from
  feature completion.
- [#268](https://github.com/ewei068/pokestar/issues/268) covers mobile browser
  controls and tutorial pointer alignment. [#269](https://github.com/ewei068/pokestar/issues/269)
  covers Catch result readability. [#277](https://github.com/ewei068/pokestar/issues/277)
  removes result recovery. Timebox [#270](https://github.com/ewei068/pokestar/issues/270)
  to a simple native select fix if feasible.
- Review [the mark](https://github.com/ewei068/pokestar/issues/271),
  [signed-out landing](https://github.com/ewei068/pokestar/issues/272)
  and [About](https://github.com/ewei068/pokestar/issues/273) together.
  Coordinate [search indexing](https://github.com/ewei068/pokestar/issues/274)
  and [analytics](https://github.com/ewei068/pokestar/issues/275) with the
  public entry point and privacy disclosures.
- [#276](https://github.com/ewei068/pokestar/issues/276) introduces battle
  controls once per browser on the first playable turn, independent of past
  battles and the main tutorial.

Keep this checkpoint short. Replace the next action at milestones and keep
detailed evidence with the relevant issue or verification record.
