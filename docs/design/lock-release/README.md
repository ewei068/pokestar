# Lock and release

Interactive design study for [#198](https://github.com/ewei068/pokestar/issues/198),
journeys J25, J47 and J48. Run `node docs/design/lock-release/serve.cjs` with
Node 24 from the repository root. The study uses local sprites, simulated
trainers and simulated outcomes. Reset restores the starting collection.

## Try the collection

1. [Inspect Littenyan](http://127.0.0.1:61824/?case=browse&size=desktop).
   Lock it, check the release restriction, then unlock it. Open Release and
   cancel. The same Pokémon should still be in the collection.
2. [Try an Epic page](http://127.0.0.1:61824/?case=filtered&size=phone).
   Enter Select, tap individual tiles to toggle them, then use Select all.
   Only the current page of matching results is selected. Changing the
   page or filter clears the selection. The selection controls can support
   other actions later. Release is the only bulk action proposed here.
3. [Review a mixed selection](http://127.0.0.1:61824/?case=mixed&size=desktop).
   Check the reason on each blocked row. Remove individual entries or
   explicitly exclude the blocked ones. Check the revised count and total
   before confirming. No Pokémon is silently dropped from a release.
4. [Check a shiny's value](http://127.0.0.1:61824/?case=shiny&size=narrow)
   and [make room for a catch](http://127.0.0.1:61824/?case=full&size=phone).
   Check the full ID in the review before confirming.

Use **Next action** to simulate a slow response, failed save, a new lock on
Discord or a Pokémon that is no longer owned. A definitive failure permits
another attempt. A lost reply requires checking the original outcome. An
interrupted credit needs a separate recovery state because the Pokémon may
already be gone.

## Rules behind the design

- [Discord lock and release](../../../src/services/pokemon.js) protects locked
  Pokémon from release and trade. Release also checks ownership, Mythical
  rarity outside ALPHA, and membership in the active party or any saved
  preset. The study uses the regular rules. [Party membership](../../../src/utils/pokemonUtils.js)
  includes every saved formation, even when it isn't active.
- [Collection pages](../../../web/src/collection/CollectionWorkspace.tsx)
  vary with the screen. Discord allows [up to 10 per release](../../../src/config/trainerConfig.js).
  Select all includes every tile on the current page. For larger selections,
  trim the selection before committing. The page never becomes an instruction
  to release a changing query or automatically run several batches.
- [Release value](../../../src/utils/pokemonUtils.js) uses the [species rarity](../../../src/config/pokemonConfig.js).
  Common, Rare, Epic and Legendary pay ₽25, ₽50, ₽75 and ₽200 respectively.
  Shiny multiplies that amount by 100. The release path deletes the Pokémon
  with its build. The confirmation lists Pokémon, reasons and payouts without
  itemizing gear. Held items and equipment still participate in the version check.
- The default collection limit is 500. Computer Lab upgrades can raise it.
  A full collection blocks Catch outside ALPHA. The study demonstrates a
  path to free space using the existing collection.

## Implementation boundary

The original Discord flow deleted the Pokémon and credited money separately.
The study demonstrates recovery using fixtures. See the implementation below
for the shared persistence and retry behavior.

## Study checks

Chrome exercised all five scenarios at 1280, 390 and 320 px. The first pass
found paging controls partly covered by the phone dock and a clipped last
row on desktop. The adjusted page size and panel heights keep the tiles
and paging controls visible in the tested layouts. Select all matched the
page, individual tiles toggled independently, and changing pages or filters
cleared the selection. Over-limit confirmation was disabled.

The mixed review showed four distinct blockers. Explicitly deselecting
those rows left two Pokémon worth ₽150. Cancel and Escape preserved the
collection. Chrome also exercised Lock and Unlock, a failed save, a new
Discord lock, missing ownership, lost reply and interrupted credit after
reload. Checking the saved result credited the simulated balance once.
Releasing one Pokémon from a full collection made one spot available in Catch.
These are browser checks of the study, without real account writes or
physical-device testing.

## Implementation verification

Open [Your Pokémon](http://localhost:5173/#pokemon). Inspect shows the first
two available actions, then **More** for the rest. For a Pokémon outside the
party, Add to party and Train are visible, with Lock or Unlock and Release
under More. The collection supports page selection, review and explicit
exclusion of blocked rows. A full collection links back from Catch. The shared
stylesheet makes scrollbar tracks transparent throughout the web app.

The [shared release service](../../../src/services/pokemonRelease.js) rechecks
the owner, exact IDs, build, payout, lock and saved and active parties.
The trainer record stores the reviewed command before the service reserves
each matching Pokémon. Only a fully reserved batch may enter deletion.
The same request can resume that batch. Once all reserved records are gone,
one guarded trainer write credits the money, saves the receipt and clears the
pending operation. **Check result** retrieves the original outcome or resumes
that operation. A missing record without a reservation cannot authorize credit.
The Discord gateway and API run together in one process for trade and release
coordination. ALPHA retains its Mythical and capacity exceptions.

Local HTTP checks against standalone MongoDB exercised ownership, origin,
stale versions, duplicate requests, locks, active and saved party restrictions,
the Discord confirmation handler, stale trainer saves, and interruption during
deletion and before credit. Chrome exercised single and bulk actions at 1280,
390 and 320 px. After canceling, the player could reopen Inspect. After a lost
reply and reload, the original payment appeared once. The bulk review excluded
four blocked Pokémon and released seven. Inspect's computed scrollbar track
was transparent, and the phone paging controls cleared the navigation.

All 1,098 backend tests and 252 web tests passed. Changed-file lint, the web
build and the localhost startup check passed. Backend checkJs still reports
454 existing diagnostics, three fewer than before this change. Browser tests
used a disposable database with fixture sign-in. Live Discord, OAuth and
physical devices remain separate acceptance steps.
