# Pokestar web interface (originally web battler)

Product direction updated on **2026-10-28, America/Los_Angeles**: expand
the web battler into a web interface for the Discord bot's critical
and highly used journeys. The [user journey catalog](../user-journeys.md)
documents current bot journeys and supporting functions, with all 129 reviewed
bot/web priorities and known dependencies. The completed coverage audit now
assesses that inventory against the current implementation. Detailed navigation,
service contracts and final implementation sequencing remain future work;
the approved ticket release cut is recorded below.
The implementation and verification below describe the existing battle experience.

**Mobile browser controls · 2026-12-31:** The first fix for
[#268](https://github.com/ewei068/pokestar/issues/268) corrected a simulated
gap between the fixed navigation and the visible viewport. The maintainer's
iOS Chrome recording showed the bar clipped through its icons, the Welcome
arrow detached and both missing after scrolling back. The
[Chromium report](https://issues.chromium.org/issues/490150189) describes
stale viewport measurements during toolbar changes.

Mobile iOS Chrome now scrolls the game shell internally with sticky navigation.
The browser toolbar may stay expanded. Mobile navigation callouts render inside
the bar and reserve room for the last control. Other browsers retain the
fixed navigation correction. Route resets, collection scroll restoration and
battle alignment use the active scroll container.

Chrome and WebKit touch emulation with an iOS Chrome user agent passed repeated
scrolls, a deliberately stale visual height, rotation, simulated bottom padding,
last-row taps, Rewards navigation and the battle tutorial. The regular battle
tutorial passed at five widths from 320 to 1280 px. The real phone toolbar
and safe area still need verification.

**Signed-out homepage · 2026-12-31:** [#272](https://github.com/ewei068/pokestar/issues/272)
implements the [playable title screen](../design/signed-out-home/README.md).
The public root offers three moves in a six-on-six battle with fixed outcomes.
Game features shows the gacha, equipment and Battle Tower. Both sign-in
buttons use Discord OAuth. Chrome and WebKit checks covered the signed-out
page and simulated sign-in outcomes, including return to a direct battle.

**Battle tutorial · 2026-12-30:** [#276](https://github.com/ewei068/pokestar/issues/276)
implements the approved [first turn walkthrough](../design/battle-tutorial/README.md).
The battle screen records the first visible cue once per browser. The study
uses the same walkthrough with a separate marker. Chrome and WebKit checks
with simulated battle responses covered waiting, skip-only and finished turns,
move inspection, target selection, touch confirmation and re-entry. Only the
player's action submitted a move.

**Web enhancements · 2026-12-30:** [#277](https://github.com/ewei068/pokestar/issues/277)
supersedes the Catch recovery behavior below. The server returns the result
once and rejects old request IDs. The browser keeps the reveal and repeat
selection in memory for the current visit. The shared debit and award sequence
remains tracked in the [debt log](../technical-debt.md).
[#273](https://github.com/ewei068/pokestar/issues/273) adds About under More
and links to the README privacy section from sign-in. Chrome checks at 320
and 1,280 px covered signed-out privacy, About links, keyboard navigation,
Back, and simulated Catch reload, departure and repeat.

**Release integration · 2026-12-27:** The maintainer authorized merging the
current stack through [PR #240](https://github.com/ewei068/pokestar/pull/240).
The [release handoff](web-release-handoff.md) records the remaining work
and [the runbook](../../runbook.md) covers the separate production rollout.
The Node 18 comparison lane needs explicit Web Crypto in the collection and
gift tests and explicit connection cleanup in the player API tests.

**Site sound effects · 2026-12-27:** The [audio guide](../battle-audio.md)
records the #244 menu, reward and Pokémon level-up cues. All 265 client
tests and the production build passed. Chrome played the supplied files
on reward and level-up toasts and after confirmed training, using simulated
responses at 390 and 1,280 px. The battle action check counted one menu
sound per click at 390 and 1,440 px. Physical-device listening remains open.

**Discord web prompts · 2026-12-27:** [#195](https://github.com/ewei068/pokestar/issues/195)
adds private follow-ups with a link button and a copyable URL. When the web
API is enabled, a new active durable battle gets a link for the player who
created or accepted it. PvE, PvP, dungeons and Tower use the durable battle
flag. Raids also require the durable raid flag. Reopening a battle and
starting one on the web do not trigger the battle prompt.

Tutorial prompts come first. A battle link can follow them on the same
interaction. Otherwise the generic web prompt takes the first available
slot ahead of a quest notification. It can appear twice per trainer, at
least 24 hours apart. **Enable Web Upsell** in `/settings` controls both web
prompts independently of quest reminders. Only acknowledged Discord
interactions can receive these private follow-ups.

The local backend suite passed 1,113 tests. Changed-file lint reported
three existing JSDoc warnings. Backend checkJs retained 453 existing
diagnostics. Disposable MongoDB checks with simulated Discord interactions
covered concurrent reminders, the settings menu, a late trainer save and
re-enabling prompts. Live Discord delivery remains unverified.

**Integrated web stack · 2026-12-27:** The [release handoff](web-release-handoff.md#resume-the-stack)
identifies `codex/web-integrated` in `e3cd` as the local continuation branch.
The combined tree passed 1,101 backend tests, 262 client tests, changed-file
backend lint and the production build. Backend checkJs still reports 453
existing diagnostics, down from 461 before integration. The desktop launcher
verified the page, API proxy and Discord login URL. Chrome exercised More,
the login gate, the tutorial highlight, Pokemart tabs, Crafting and Back at
320, 390 and 1,280 px. The signed-in checks used simulated responses.
Battle action layout checks passed at 390 and 1,440 px. The separate
[Catch IV and odds study](../design/catch-rarity/HANDOFF.md) remains design material.

**Discord server links · 2026-12-26:** The header and More now open the
Pokestar support invite in a new tab. Both use the [official Discord mark](https://discord.com/branding).
The shell test checks the destination against `SUPPORT_SERVER_INVITE` in
`src/config/helpConfig.js`. At 360 px and below the header keeps the Pokestar
wordmark and hides the star to fit the controls. Chrome checks covered the
real signed-out app and simulated trainer responses at 320, 361, 390, 761 and
1,280 px. Keyboard and touch emulation opened both links with the invite
request intercepted. All 259 client tests and the production build passed.
The desktop launcher verified the page, API proxy and Discord login URL.

**Dropdowns during polling · 2026-12-26:** [#260](https://github.com/ewei068/pokestar/issues/260)
is fixed locally. Item & Nature, Equipment and the shared Bag editor now
distinguish background reads from explicit recovery. Saves still cancel
affected reads and use expected-state checks. Missing choices require a new
selection. Chromium and WebKit checks with delayed fixture reads preserved
focus and selection at 320, 390 and 1,280 px. Polling intervals and catalog
delivery were deferred for separate discussion.

**Touch targeting · 2026-12-26:** [#190](https://github.com/ewei068/pokestar/issues/190)
is fixed locally. A legal target tap reopens a collapsed tray so the staged
target’s Confirm button is visible. The tile retains touch or pen provenance
through compatibility clicks and consumes one activation per press. Chromium
and WebKit checks at 390 px verified zero submissions on the first tap, one
on Confirm and stable arena position. Desktop mouse checks passed at 1,440 px.
Zero-detail and duplicate clicks were simulated. Physical devices remain untested.

**Ultimate moves · 2026-12-26:** [#239](https://github.com/ewei068/pokestar/issues/239)
is implemented locally. The maintainer approved the [cut-in study](../design/ultimate-cutin/README.md)
with a full-screen banner and delegated the color choice. Production uses
the move type, including Ground for Cataclysmic Quake. The catalog now
projects move tier. The [playback sequence](../battle-result-playback.md)
holds the pre-move view, replaces a still-ringing turn cry and plays one
cut-in per use. Chrome checks with simulated API responses covered both
sides, shiny sprites, long titles, skip, mute and reduced motion at 320,
390 and 1,280 px. Physical phone audio and live sessions remain unverified.
[Indirect moves without a start event](../technical-debt.md#indirect-moves-can-bypass-battle-playback)
remain a separate engine gap.

**Pokemart and locations · 2026-12-26:** [#202](https://github.com/ewei068/pokestar/issues/202)
is implemented in More → Pokemart. The [study and implementation checks](../design/shop/README.md#implementation-verification)
cover compact quotas, shard ownership, immediate next actions, shared Rewards
toasts, cross-surface purchases, receipt recovery and the Catch shortcut to
Computer Lab. Pokemart previews capacity without requesting a collection count.

**Lock and release · 2026-12-25:** [#198](https://github.com/ewei068/pokestar/issues/198)
is implemented in Your Pokémon. Inspect shows two actions and a More menu.
The [study and implementation checks](../design/lock-release/README.md#implementation-verification)
cover filtered page selection, exact ID and payout review, shared Discord
and web release, and interrupted deletion and credit recovery.
The confirmation omits equipment details.

**Trainer rewards · 2026-12-24:** [#196](https://github.com/ewei068/pokestar/issues/196)
implements Rewards → Gifts with a relative daily reset countdown. The
[study and implementation checks](../design/trainer-rewards/README.md#implementation-verification)
cover Celebi, level history, daily rollover, competing claims and receipt
recovery. The two tutorial lessons now link to Gifts.

**Tutorial quests · 2026-12-21:** [#217](https://github.com/ewei068/pokestar/issues/217)
implements the approved pointer and Rewards → Tutorial. The web and Discord
adapters share the stage ledger, exact reward grants and 25-stage Darkrai
gate. The [implementation checks](../design/tutorial-quests/README.md#implementation-verification)
cover competing claims, a lost response, daily rollover, and the built web
client on a disposable MongoDB and authenticated fixture session.

**Party presets · 2026-12-19:** [#199](https://github.com/ewei068/pokestar/issues/199)
is implemented in Pokémon → Your party → Presets. Web and Discord use the same
nine formations. Load swaps exact positions, and Save active party copies the
formation into a chosen slot. Invalid loads leave both parties in place. A
lost reply is resolved through a fresh read. The guarded update works on
standalone MongoDB. See the [approved study and local verification](../design/party-presets/README.md#implementation-verification).

**Battle reward notifications · 2026-12-19:** the approved
[#236](https://github.com/ewei068/pokestar/issues/236) flow queues confirmed
battle items, money, and Pokémon level-ups after the combat playback. Failed
or partial saves show one failure toast. Quest claims share the 3.2-second
toast timing. Battle notifications use ephemeral participant data and the
existing board and result retention. See the
[study and verification](../design/battle-receipt/README.md).

**Quests and Achievements implementation · 2026-12-19:** the approved
[Rewards design](../design/quests/README.md) is live in the local web app.
Daily quests follow the shared UTC rotation and achievements show the current
stage. The shared reward list, gold navigation dot, and 4.5-second nonblocking
receipt are wired to the authenticated account. Single claims and Claim all
reuse Discord's progression and payout rules. A trainer update saves quest
progress, rewards, and the web receipt together on standalone MongoDB. Local
checks exercised same-request concurrency, a stale stage, sequential claims
across both surfaces, the daily bonus and UTC rollover. Chrome recovered a
saved claim after a dropped response and reload and exercised the live page
at 320px and 1280px.

**Crafting implementation · 2026-12-18:** the approved
[Crafting study](../design/crafting/README.md) is implemented under More.
Players can search real recipes and preview costs for one or ten items.
The web API debits and grants in a guarded standalone MongoDB update and
keeps a web receipt for same-request recovery. Missing ingredients count
as zero on web. Discord still uses its existing workflow. An interruption
between the trainer update and receipt save can leave an unconfirmed receipt,
but the request marker prevents that same request from spending again.
Standalone MongoDB checks covered valid costs, once-only retries, concurrent
web spending, and refusal for missing ingredients. Chrome checked desktop
and a 320px phone layout, lost response and reload, and leaving Crafting mid-write.
The style guide now calls for transparent scrollbar tracks and the `₽` currency mark. Follow-up kept the
recipe controls mounted while a craft is pending and reserved space for the
receipt status. Chrome saw stable panel dimensions during a delayed request
at 320px and 1280px. More uses a hammer icon for Crafting.

**Catch reveal readouts · 2026-12-19:** the reveal now shows IV perfection and
reference odds, while each result tile shows its own IV percentage. Existing
animation variants and reel timing are preserved. Chrome verified the
three rare variants and the perfect Shiny Legendary readout at 320px. See the
[Catch design record](../design/catch/README.md#ivs-and-reveal-odds).

**Catch implementation · 2026-12-18:** the approved
[study](../design/catch/README.md) is implemented in the web app with live
banner data, rarity odds, Bag entry, overlays and Collection-based inspection.
Legendary and Shiny highlights randomly choose Eclipse, Storm or Prism.
The reel takes an extra half second on its final approach. It samples the
banner and ball pools, including featured Pokémon and peers at the winner's
rarity. The web controls offer one catch or up to ten based on available balls. The server uses
the Discord catch path on standalone MongoDB. Web retains a request marker
and completed result for retrying the same request. If the existing save flow
stops before a receipt is recorded, the browser directs the player to check
their collection. The [technical debt log](../technical-debt.md) tracks the
inherited risks and when to revisit them. Standalone MongoDB and local HTTP checks
confirmed one debit on a concurrent retry and no spend on an unfinished
receipt. Chrome recovered the original catch after a dropped response and
reload. Backend Jest passed 1,078 tests, web passed 243 tests on Node 24 and
built successfully, and backend checkJs retained the existing 473 diagnostics.

**Evolution and forms · 2026-11-13 (local acceptance complete):** J21 and J22
share one **Evolution & forms** tab in the inspected Pokémon workspace. The
maintainer approved the [desktop list and phone picker](../design/evolution-forms/README.md).
Study and production share a layout rule that gives every upgrade tab equal
flex sizing. Discord and web use the same guarded transformation, with
post-save evolution progress and form spending by current rarity.
[Acceptance evidence](../verification/evolution-forms-2026-11-13.md) records
1,077 backend tests, 245 client tests, production builds, and disposable
MongoDB/HTTP/Chrome outcomes, including uncertain responses and the remaining
cross-document limit. The 2026-11-14 navigation polish shares the battle-style
return control and builds tab URLs from the destination's query parameters.

**Equipment implementation · 2026-11-10 (local acceptance complete):** Equipment
now joins Train and Item & nature in the inspected Pokémon workspace. The
approved Upgrade/Reroll interface includes item art, base-stat subtitles,
unknown reroll previews and an optional transparent Equipment guide. Shared
Discord/web domain operations own guarded spending and persistence, with
post-save quest progress and adapter participation grants. The browser preserves
account/lifetime gates and reconciles uncertain results through read-only refresh.

[Acceptance evidence](../verification/equipment-2026-11-10.md) records 1,069
backend tests, 243 client tests, root/subpath builds, disposable standalone-Mongo/
HTTP outcomes and production Chrome through 320×480. Backend checkJs retains
475 existing diagnostics (zero additions, three removals against the parent).
Cross-document/legacy-writer reliability limits remain accepted; transfers and
comparison remain #207. Published as [PR #263](https://github.com/ewei068/pokestar/pull/263),
stacked above #261 without rewriting older branches. No standing PR monitor is
armed (repository `auto_babysit: false`). Historical study checkpoints below describe their state
at the time, before this implementation.

**Equipment approval · 2026-11-09 (implementation authorized):** the maintainer
approved the Upgrade/Reroll study, with the reroll subtitle removed and the
selected slot’s value/quality previewed as current → ???. Modifier replacement
is unknown only for multi-option slots. The
[design record](../design/equipment/README.md#implementation-approval--2026-11-09)
preserves those refinements. Planning/review/progress will remain internal to
implementation agents, and execution proceeds without another plan approval.
No production equipment acceptance is established at this checkpoint.

**Equipment design · 2026-11-08 (proposed, awaiting review):** the maintainer
requested equipment level upgrades and stat-slot rerolls in the existing Pokémon
upgrade workspace. The [editable study notes](../design/equipment/README.md)
record the proposed Equipment tab, six-piece selection, costs/quality, level-up
stat previews and immediate reroll results. Desktop/phone fixture checks cover
caps, shortages, pending/departure and uncertain-result refresh; they do not
establish production operations. Bounded source discovery also identified an
existing equipment progression write that can restore stale pre-spend money;
the notes preserve the exact path and verification needed for shared domain
implementation. Transfers remain #207. No production equipment implementation
or design approval is claimed.

**Equipment refinement · 2026-11-09 (interaction choice pending):** browser
feedback removed the inline roll disclosure and six-stat level-up preview, added
equipment art/base-stat subtitles, and moved optional transparent roll rules into
an Equipment guide modal. The same study compares Upgrade/Reroll modes with
per-stat buttons, both with inline spend confirmation. Seventy fixture/width/
interaction checks include the maintainer’s 783 px viewport, narrow phones,
guide pools/calculation and focus/scrolling. The maintainer has not selected a
reroll interaction or approved production UI. Browser comments/chat are the
current review channel; the ended annotation helper is stopped.

**Nature and held-item implementation · 2026-11-08 (local acceptance complete):**
The approved combined tab is now **Item & nature** beside Train. Held-item
selection/removal and the nature button apply directly; Bag Mint/Equip opens the
active party and then confirmation. Nature rules live in `pokemonNature`, held
transfers extend `pokemon`, and web projections compose those domain operations.
There is no page-specific configuration service or new atomicity framework.

[Implementation acceptance](../verification/nature-held-items-2026-11-08.md)
records 1,022 backend tests, 223 client tests, root/subpath builds, real
standalone-Mongo/HTTP checks and production-browser acceptance through 320×480.
One independent review found two client lifecycle defects, both repaired with
regressions and affected checks. Backend checkJs still fails with 478 existing
diagnostics, down from 498, with zero additions after normalized comparison.
Existing cross-document/legacy-writer gaps remain accepted. Published as
[PR #261](https://github.com/ewei068/pokestar/pull/261), stacked on training
[PR #259](https://github.com/ewei068/pokestar/pull/259). Equipment management in
the same Pokémon workspace is the next requested journey. No deployment or live
Discord/OAuth acceptance is claimed.

**Nature and held-item design · 2026-11-08 (approved for planning):** maintainer
requested one combined configuration tab beside Train, plus a Bag Mint/held-item
action that opens the active party and then a confirmation. The
[design study notes](../design/nature-held-items/README.md) record the brief,
editable local prototype, source mechanics and accepted inventory/reliability
constraints. The maintainer accepted the general design with refinements:
Configure applies held-item selection and its Change nature button directly;
Bag retains confirmation. Repeated quantity panels and the nature cost subtitle
were removed. Mint cost stays beside its action; held-item confirmation retains
the current/new item comparison. Revised fixture checks covered direct actions,
Bag confirmation and desktop/phone layouts. Final feedback removes the
confirmation return footer and standardizes quantity labels to `Owned: {number}`.
The [implementation plan](../plans/2026-11-08-1812-feat-web-nature-held-items-plan.md)
uses the existing narrow guarded-write/compensation approach and accepted gaps,
without a new atomicity/recovery system. No production operation or runtime
acceptance is claimed.

**Training implementation · 2026-11-08 (local acceptance complete):** published as
[PR #259](https://github.com/ewei068/pokestar/pull/259), stacked on the bag
[PR #257](https://github.com/ewei068/pokestar/pull/257). #204 now
has a Pokémon-scoped Train workspace entered from collection inspection. The
browser waits one second before each operation, keeps one request in flight,
retains confirmed signed gains when stopped, and pauses on departure, session
loss or uncertainty. Level 100 completes EXP eligibility; useful EV gains and
Berry reductions can continue. The upgrade host keeps selection/return context
separate from Train's state so later upgrade panels can own their own lifetime.
At that checkpoint, only Train was implemented.

Discord and web now share canonical training rules and an owned operation with
conditional, narrow Pokémon and quest writes. Successful web ticks replace the
generic participation grant with the configured `/train` grant (15 trainer EXP /
50 money); reads and completed no-ops grant nothing. The dedicated training quota
is 60 per account per minute. The existing legacy-writer/cross-document limits
remain. No new background job, transaction or durable retry receipt was added.

[Training verification](../verification/training-2026-11-07.md) records 991 backend
tests, 206 client tests, root/subpath builds, real disposable-Mongo/HTTP checks,
production-bundle browser acceptance and the independent review repair for a
close-during-request cache race. Backend checkJs retains the same 498 diagnostics,
with no additions after normalized comparison. No deployment, live Discord/OAuth
or physical-device acceptance is claimed. Work is on
`codex/web-training-implementation`; the following study/planning notes describe
the earlier stage.

**Training design · 2026-11-07 (approved for implementation planning):** the maintainer requested a web-only
training loop for #204: first `/train`-equivalent request after one second,
repeated until neither EXP nor EV progress remains, with backend rules unchanged.
The [editable study](../design/training/README.md) covers desktop/phone location
selection, EXP/EV gains, Train/Stop, caps, Berry reduction and recovery states.
It proposes one in-flight request, no catch-up bursts and pause on departure.
The maintainer confirmed that level 100 counts as EXP complete (the backend
still stores EXP there) and Berry reductions count as EV progress. No production
screen, training endpoint or gameplay acceptance is established. Work is on
`codex/web-training-design`, separate from the bag PR; nature and equipment remain
their own later journeys.
Local fixture review covered all 18 states at four desktop/phone widths, followed
by first-tick, Stop/in-flight completion, cap/reduction and recovery checks.
Phone controls were repaired to sit above navigation. These are study observations,
not API acceptance. The study records the current 60-actions/minute quota and
per-command trainer gains as constraints for eventual implementation.
Maintainer refinement removes the Pokémon picker and idle/stopped copy; training
is entered from an inspected Pokémon and returns to the invoking collection.
The footer keeps only total EXP/EV gains. Berry copy is shorter; Home describes
its maximum EXP when upgraded. The study now reuses the existing collection
preview and offers an unframed review link; the maintainer confirmed annotation
works there. The final select repair reserves a 12 px chevron inset. The upgrade
host must later support Held item, Equipment, Nature and other tabs, with only
Train implemented now.

The [training implementation plan](../plans/2026-11-07-2134-feat-web-pokemon-training-plan.md)
sequences canonical rules/scoped persistence, authenticated training transport,
account-safe loop/data and the extensible upgrade host. One independent combined
document review returned no findings. The maintainer confirmed each successful web training tick uses the bot train
participation grant (15 trainer EXP / 50 money), replacing the generic web 5/10
grant for this operation. The planning blocker is resolved. No runtime implementation or new
production verification is claimed.

**NPC selection/start design · 2026-11-02 (approved):** the next #210 journey now
has an [editable desktop/phone study](../design/npc-battles/README.md) with the
actual 17-NPC catalog, aggregate level ranges, difficulty hues, horizontal
species/ace strip, compact daily reward icons, conditional Continue tab,
current-party preview/pop-outs and start/pending/error states. The maintainer approved
the design with horizontally scrolling phone tabs, then explicitly simplified starts:
accidental duplicates are acceptable; disable Start while the request is pending
and allow another attempt after failure/timeout. The
[implementation plan](../plans/2026-11-02-1847-feat-npc-battle-start-plan.md)
now sequences shared ordinary starts, authenticated transport and the production
workspace. Retained identities/reservations, start conflict/expiry checks,
Check start, browser-persisted recovery and their specialized tests are removed.
The earlier independent review of that protocol is historical. Server ownership,
current-party eligibility and existing combat/completion protections remain.
No production screen or service was implemented. Discovery found no
level/daily/active-battle lockout.
The study reuses collection styling/fixtures; implementation will mount the
existing PartyView, player cache and battle service/session. Party presets and
new receipt screens remain separate. One independent review and repair pass,
responsive browser observations and their limits are recorded with the study.
Work stays in the existing `d66b` checkout on `codex/web-npc-selection-design`,
based on pushed collection head `09f1343`; prior PR branches are preserved.

**NPC implementation checkpoint · 2026-11-02:** the approved Play workspace now
uses shared NPC projections/construction, authenticated ordinary starts and the
existing party/cache/battle session. Continue appears only with ongoing battles;
phone tabs scroll, narrow screens use a native party dialog, and encounter rewards
use the three included public item icons. Start disables while submitting and
releases after failure/timeout. Accidental duplicate starts remain accepted.
No reservation, retained-request protocol or client formation-conflict gate was added.

The [verification record](../verification/npc-battles-2026-11-02.md) records passing
backend 946/38, client 162/30, root/subpath builds and changed-file lint. Backend
checkJs retains its 498-diagnostic baseline with no additions. Real disposable-Mongo
and browser checks cover ordinary starts, separate accepted duplicates, restart
continuation, settled daily rewards, party inspection/navigation and responsive
layouts. One independent review found a polling-induced tab switch, repaired with
a regression. Implementation stays in the existing checkout on
`codex/web-npc-battle-implementation`; predecessor branches remain intact.
No push, merge, deployment or real OAuth/Discord/device acceptance is claimed.

**Battle theme refinement · 2026-11-02:** battle title, toolbar, commands,
inspection and history now share the site's Jewel plum surfaces, warm text,
gold controls and typography. Battlefield geometry, targeting and semantic
HUD/type/status colors retain their existing presentation. The development
stories share the shell scenery without reserving space for absent navigation.
Client tests passed (162 tests, 30 suites), and the production build passed.
Local browser checks covered dense, waiting, completed and targeting stories,
plus an HTTP-backed disposable-Mongo battle at desktop, 390px and 320px widths.
No horizontal overflow was observed; phone targeting retains a transparent
tray and 44px Cancel control. This was a styling-only change with direct scoped
review; it adds no backend or physical-device acceptance.

**Shared UI ownership · 2026-11-03:** ordinary battle controls, panels and
inspection badges now consume the same theme and primitives as collection and
Play. `web/src/ui.css` owns their appearance; shared `TypeBadge`, `Chevron` and
`MoveInspection` remove independent rendering/style sources. Feature CSS keeps
layout and density, while field HUD chips and combat cues remain arena-owned.
The [verification record](../verification/shared-web-ui-2026-11-03.md) records
client checks, responsive battle observations, cross-screen comparisons and the
CSS cascade/caller repairs found during the scoped review.

**Inspection density refinement · 2026-11-03:** shared `ui-button--inline`
sizes Back and clickable inspection badges to their text. Move category, power,
accuracy and cooldown now share one compact row in battle and collection.
Client tests remain passing (162 tests, 30 suites) and the production build
passes. Local browser checks confirmed the row fits a 221px desktop inspector
interior and 320px phone layouts without horizontal overflow; inspection labels
measured about 20px high and Back about 22px. Existing inspection callbacks and
shared markup were retained.

**Dungeon and Battle Tower design · 2026-11-04 (proposal):** the two Play tabs
still marked Later now have an [editable study](../design/play-modes/README.md)
for the five live dungeons and 20 tower floors. Dungeon rows use subtitles
from `dungeonConfig`, and the detail shows one Pokémon strip with bosses
bordered. The tower opens on the current floor. Only the next floor can start.
The study shows the levels `TowerNPC` generates and
records that all 20 Discord floor captions differ. It also proposes Continue
when that floor is already open. Local study checks covered 1280, 390 and 320 px.
That study was the proposal. The production tabs landed on 2026-11-05.
`GET /player/dungeons` and `GET /player/tower` publish the catalogs and grant
nothing. `dungeon.start` always creates another battle. `tower.start` returns
the newest active battle for the next floor, or creates one, and rejects every
other floor. Continue names a dungeon and a floor from those catalogs. Each Play tab's URL
keeps only that tab's open row: trainers keep `npc` and `difficulty`, dungeons
keep `dungeon` and `difficulty`, the tower keeps `floor`, and Continue keeps
none. Switching tabs deletes the others, and the phone detail opens only for
the active tab's own id. Money
uses `₽` and the Master Ball uses `master-ball.png`. Opening a finished battle
still does not grant rewards again. The study checks are not this acceptance.
Real MongoDB, Discord OAuth, and a second device were not exercised.

**Bag · 2026-11-06:** A signed-in trainer opens Bag from the header. `GET /player/bag`
returns the owned rows and does not grant experience or money. Desktop keeps the
list in its own scroller and opens the first row without writing `item`. After a
pick, `item` stays on Bag; every other page drops it. On a phone, Back sits above
the item panel, and the browser Back button returns to the list. Use is local:
balls say Catch, a Mint says Change nature, held items say Equip, and the closed
line leaves the quantity unchanged. Shards, a Star Piece, and a Raid Pass have no
Use button. A signed-out trainer still gets the unavailable page. The
[study](../design/bag/README.md) stays evidence. Catch, nature change, and
equipping remain #249, #250, and #251.

For expansion planning and cross-session coordination, read the
[web parity roadmap](web-parity.md) and completed
[Phase 1 coverage audit](web-parity-coverage.md). All 106 web-eligible P0–P3 IDs
and 23 exclusions reconcile. The audit records 68 absent, 24 partial and 14
implemented-but-unverified journeys; it proposes 42 work groups and reuses nine
open issues already in Pokestar Project 3. Its separate first-release proposal
has 63 candidate IDs, 40 later IDs and three unresolved onboarding IDs. It
compares returning-player and new-player releases and recommends a first shared
collection/party/NPC/progression slice. Those are historical Phase 1 recommendations.
On **2026-10-29**, the maintainer approved the release cut and priorities;
the [published ticket map](web-parity-tickets.md) records 43 new issues, eight
existing issues with reviewed labels, 32 release tickets and 44 parity tickets.
All 106 eligible journeys have owners. Trainer initialization (#216, P0) and
learning/rewards (#217, P1) are separate release tickets; Tower, polling and web
promotion are included. #184 remains outside the cut; #185 is maintainer-owned.
Navigation and shared-operation design/proof are next. Ticket publication made
no runtime changes and establishes no new live acceptance.
The [historical navigation handoff](../handoffs/2026-10-29-web-navigation-foundation.md)
captured that earlier navigation/discovery scope. The first-slice plan and
checkpoints below govern the current continuation.

On **2026-10-30**, the maintainer selected the Jewel refinement of Dusk Arcade
as the working visual direction and **Play, Pokémon, Catch, Rewards, More** as
main navigation. Bag sits near resources and Settings uses a cog. The
[UI guide](../web-ui-style-guide.md) owns these rules; the
[editable studies](../design/web-navigation/README.md) retain the selected
reference and prior alternatives. Design individual screens near implementation.
Operation discovery and the first-slice plan follow below; mockups establish no
new runtime, persistence or reward acceptance.

The [first-slice plan](../plans/2026-10-30-1740-feat-web-first-playable-slice-plan.md)
sequences shell → initialization → collection → party → NPC start → saved receipts.
The [operation discovery](../web-player-operations.md) records evidence and gates.

**Shell implementation checkpoint · 2026-10-30:** the Jewel shell now wraps the
existing client, with desktop sidebar, phone bottom bar, Bag entry and Settings
cog. Play lists real API battles; Pokémon, Catch, Rewards, More and Bag currently
show explicit availability messages. URL navigation is reactive and preserves
legacy battle links, Back and auth return fragments, including `/pokestar/`.
The phone battle tray clears the system bar; battle typography remains scoped.

Observed locally: all 124 client tests pass; client TypeScript/production build
passes with a `/pokestar/` base; browser checks cover desktop, 390px and 320px,
keyboard navigation, Settings, Back and dense battle targeting with no horizontal
overflow. Browser battle data came from the named `dense` development fixture
through a temporary local HTTP server, not live MongoDB or OAuth. One independent
read-only review found a heading-weight regression, now corrected. No gameplay
API, reward or persistence behavior was added. Trainer initialization is next,
stacked on the still-open shell PR #242 per the maintainer's later direction.
Each affected screen needs a small editable desktop/phone preview and maintainer
design feedback before its first production version, including simple screens.

Web release work integrates through `codex/web-release`, whose long-running
draft PR targets `main`. Independent work branches from and targets that branch;
dependent work may stack on an open predecessor and target its feature branch.
Reconcile/retarget when the parent changes or lands; merge only after approval.
The maintainer owns the final release merge into `main`. See the
[release branch workflow](web-parity.md#release-branch-workflow--2026-10-29).

**Trainer design checkpoint · 2026-10-30 (approved):** the
[editable header/account study](../design/trainer-initialization/README.md)
established the first screen change for #216. It uses the production shell CSS with
fixture identity, money/level/EXP and loading, failure, new-account, id-only,
long-name and maximum-level states. Browser checks covered all seven states at
1280/390/320 px, panel scrolling and keyboard/retry behavior. No API requests
were made by the study. The maintainer approved this design for initialization,
with browser battle starts awaiting their own design and implementation. At this
design checkpoint, OAuth created only a session, `/api/me` returned only an ID
and trainer refresh wrote a whole snapshot. The implementation below supersedes
those source observations.

**Trainer implementation checkpoint · 2026-10-31:** U2 now initializes the acting
trainer from a verified OAuth profile or an existing authenticated session ID.
Concurrent first use recovers the unique-key winner; missing optional profile
fields preserve saved identity. Configured defaults are copied per trainer,
and conditional field updates retry lifecycle refresh without overwriting
concurrent progress. `/api/me` returns a bounded identity/resource projection;
trainer unavailability keeps the session valid and offers retry and sign out.
The approved header/account UI shows money, level and EXP, handles missing
avatars and long names, and gates the Play battle list until the trainer loads.
The empty list points to Discord `/gacha` and `/party`. Authentication/bootstrap
grants no gameplay interaction money/EXP or tutorial credit.

Observed locally: 923 backend tests / 34 suites passed; client tests and the
`/pokestar/` production build passed. Backend checkJs still reports its 498
baseline diagnostics, with no new diagnostics; it does not pass. A disposable
real-Mongo check exercised 16 first-use callers, concurrent progress preservation,
old-session initialization and session/progress persistence across a separate
Node process. Production-component browser checks covered seven states at
1280/390/320 px with actual local trainer/session storage and a named battle
fixture. The [verification record](../verification/trainer-initialization-2026-10-31.md)
owns commands, counts, review repairs and evidence limits. Live OAuth, Discord
cross-surface and physical-device acceptance remain unverified. Nothing was
deployed or merged; shell PR #242 remains open and U2 stacks on its feature branch.

Next is U3 owned collection/detail: review its desktop/phone designs before
implementation, and prove the durable 5 EXP / 10 money interaction-grant boundary
before enabling rewarded reads. Party/presets and browser NPC starts follow in
their own units; this checkpoint adds no browser battle-start flow.

**Collection workspace design checkpoint · 2026-10-31 (revised proposal):**
after maintainer feedback, the [editable study](../design/owned-collection/README.md)
now combines compact sprite tiles, an arena-style party field and an inspector.
The same inspection content mounts beside collection, in a responsive sheet or
on its own page. Phones keep one expanded sheet; Add automatically opens party
placement. Drag and tap alternatives follow the Discord add/manage helper,
including swap, move, replacement at six and invalid empty positions at six.
Filters are outside this review; the study shows bounded pagination rather than
claiming virtual infinite scrolling. Maintainer feedback is pending on the revised
screens. No production collection/party UI, player endpoint or reward grant was
added. Production implementation retains the existing separate stacked units.
Source discovery records owner-filter, stale refresh and reward atomicity hazards;
local Mongo transaction support is not assumed. Work remains on
`codex/web-owned-collection` based on PR #243, preserving both predecessor PRs and
the pre-existing local HTTPS setup edits.

**Collection refinement · 2026-10-31 (proposed):** the study now offers
Name (default), Combat power, IV perfection percentage and no-label tile modes.
Collection pages use complete rows fitted to the available viewport, with paging
controls visible above the phone dock. The previous 36-entry/five-column orphan
row is removed from normal pages; saved formation geometry remains unchanged.
Search and sorting stay in a compact top toolbar, with secondary filters in a
popover. Inspection adds a clearly marked future Train action and omits
Move/Remove for existing members; party Manage retains those tap/keyboard paths.
These refinements await design feedback and change no gameplay or persistence.

**Collection visual polish · 2026-10-31 (proposed):** tighter headers and a
single-row search/sort/filter toolbar retain viewport paging. SVG chevrons are
centered and select arrows inset. Tile backgrounds now carry subtle Common,
Rare, Epic, Legendary and Mythical hues, with a named all-rarities review state.
The study uses the arena's existing alpha-bound sprite alignment to place feet
at platform centers. Type badges now use the requested Fighting/Ice/Ground/
Flying/Dark colors, and Stats marks nature-raised/lowered rows with red/blue and
plus/minus cues. Move details follow battle inspection's title/type and four
icon-marked facts. Production implementation must share that move view between
battle and owned inspection, with host-owned placement and surface styling.
Study checks covered desktop through 320 px, including neutral natures and a
repair keeping the pager above the dock during short-phone save warnings.
Production rendering and service/store architecture remain
unchanged; the pre-implementation decisions below still apply.

**Collection design approval · 2026-10-31:** the maintainer approved the refined
workspace, including compact controls, rarity/type colors, nature stat cues and
battle-style move details. This supersedes the pending design-feedback status
above. The next step is to settle the two architecture prerequisites below,
then implement collection/detail (U3) and party editing (U4) in their existing
review units. Approval establishes design direction, not runtime acceptance.

**Before production collection/party implementation — maintainer-directed:**

- **One path, two callers.** Settle shared backend operation shapes called by
  Discord and HTTP adapters, including ownership, validation, revision/replay,
  grants and result projection. Extract domain work from Discord rendering;
  do not build separate browser implementations of party/training rules. The
  [operation discovery](../web-player-operations.md) records the current seams.
- **Central client data stores and freshness.** Design who owns current owned
  Pokémon, party revision and trainer resources; how collection pages and mounted
  inspectors share them; and how mutations, response races, focus/reconnect and
  Discord changes update or invalidate them. Keep temporary selection/sheets
  separate from server data, and keep frozen/live battle projections in their
  own session model. Automatic refresh, page-size measurement and cache work
  must remain outside interaction grants. No store library or freshness policy
  is selected by this prototype; revisit the [client architecture](../web-client-architecture.md)
  before production implementation.

**Shared player/data design · 2026-10-31 (proposed, reviewed):** the
[architecture proposal](../design/owned-collection/architecture.md) recommends
a shared PlayerService with transactional operation receipts/grants, versioned
player projections and a TanStack Query cache. It defines immediate party saves,
replay recovery, revision-based freshness and controlled reusable presentation.
The runbook's standalone MongoDB needs transaction-capable infrastructure under
this proposal; that migration is not approved or performed. Relevant legacy
writers must join the protocol before U3 consumers depend on its revisions.
A fresh agent's [review](../design/owned-collection/architecture-review.md) found
three gaps—migration ordering, cross-domain invalidation and legacy event
rewards—which were repaired. The proposal awaits maintainer review. This pass
changed documentation only and establishes no new runtime acceptance.

Original battle delivery status: implementation landed on `main`; initial deployment working on
**2026-10-26, America/Los_Angeles**. The user reports the live flow works;
fresh Pages/API/runtime checks are recorded below. Broader battle acceptance,
reboot recovery and security maintenance remain open.
This is the maintained entry point; update contracts at their linked source.

## Review stack

Historical review boundaries, ordered from the server foundation upward.
The deployed `main` contains the implementation; new deployment and maintenance
work should branch from current `main` rather than extend the old stack.

| Order | PR | Review boundary |
| --- | --- | --- |
| 1 | [#175](https://github.com/ewei068/pokestar/pull/175) | Durable engine/service, participant projection, Discord continuation, modes, rewards and Auto |
| 2 | [#176](https://github.com/ewei068/pokestar/pull/176) | Discord OAuth, sessions, authenticated HTTP API, catalog and server setup |
| 3 | [#177](https://github.com/ewei068/pokestar/pull/177) | Static app shell, client login integration and recoverable authentication screens |
| 4 | [#178](https://github.com/ewei068/pokestar/pull/178) | Battle list, conditional polling, target selection and revision-checked actions |
| 5 | [#179](https://github.com/ewei068/pokestar/pull/179) | Accepted arena, ordered result playback, VFX, copy, sound, music and cries |
| 6 | [#181](https://github.com/ewei068/pokestar/pull/181) | Remove temporary effort documents, retain contracts and evidence, repair references |
| 7 | [#182](https://github.com/ewei068/pokestar/pull/182) | HTTP hardening, Node 24 compatibility and manually triggered Pages deployment |

The API follows the server foundation because it consumes the durable service
and participant projection. The client integration layer uses the existing
pre-animation UI; the presentation layer carries its accepted visual and audio
replacement. The music test that reads client files belongs to that final layer.

At the restack checkpoint, presentation commit `8c92b49` exactly matched original
tip `ef4377af008914b22b256d368262104a49a66802`. The later review fixes below
intentionally change that implementation; the final layer still changes
documentation only. The original stack, including its experimental branches, remains
recoverable through the pushed tag
[`archive/web-battler-pre-restack-2026-10-23`](https://github.com/ewei068/pokestar/tree/archive/web-battler-pre-restack-2026-10-23).
The 53 superseded PRs were closed as historical review records; use
the stack above for current work. The UI and arena side prototypes have their
own `archive/web-battler-*-prototype-2026-10-23` tags.

## Goal and scope

The original battle delivery gave participants a static website for signing in
with Discord, finding ongoing battles, inspecting the battlefield and taking
actions with ordered visual feedback. Discord and web share one durable,
server-owned battle. Other bot features were outside that delivery. The
[journey inventory and reviewed priorities](../user-journeys.md) inform future
web scope; they do not establish product requirements or implementation of those
features on web.

### User-accepted decisions for the battle delivery

These come from the project conversation, including later corrections; they
are distinct from implementation defaults and future suggestions.

- Initial rollout is intentionally silent: omit Discord-to-web battle links while
  verifying the hosting/login setup. Their absence is not a rollout blocker.

- Static React/TypeScript/Vite client; backend owns identity, rules and durable
  state. The current implementation ships a display catalog, not the bot/engine
  bundle, to the browser. Other bot functions are future scope.
- Participants only; multiple ongoing battles; Discord starts/selects battles
  and can link to web. Every started mode is the intended eventual coverage,
  with complete first-release mode parity flexible rather than mandatory.
- Participants may act through either surface. Old Discord messages may be
  stale; read current state and reject/refresh stale actions. Preserve the
  original Discord menus and interaction layout when changing storage.
- Battles survive browser closure and same-ruleset restarts. Preserve generated
  starting Pokémon independently of later team edits. Incompatible engine/data
  updates may invalidate/clear active battles through an explicit maintenance
  procedure; that script is outside current work.
- Poll first, preserving a path to SSE/WebSockets. Ordered events are shared
  regardless of action origin. Open at the current view; animate only subsequent
  updates. NPCs resolve automatically, with client playback making their turns
  understandable. Final state is the priority in Discord.
- Abandoned battles may expire without rewards; mode deadlines take precedence.
  Finished links remain read-only for a limited time. Exact durations are not
  a recorded user decision; current defaults are in the persistence contract.
- Reusable VFX by 18 standard types × Physical/Special/Status, including every
  resolved footprint tile, even empty ones. Unknown/Shadow/Stellar use Normal.
  Motion depends on action category/self-targeting, independently of move type.
  Custom move overrides are future headroom, not required alpha content.
- The user approved the 54-effect alpha, final Normal Physical timing, and the
  continuous floating-HUD arena. Approval applies to those reviewed visuals,
  not to untested production behavior or future changes.
- The user judged the first four move timing examples favorably and chose custom sounds for real move cues. The completed 54-cell comparison review approved every candidate as a listening reference, not a production asset. The user liked the six battle-status and buff/neutral/debuff examples, with buff and neutral sharing the stat-raise cue, replaceable sources. Pokémon cries and trainer-specific battle music are P1.
- For cries, the user chose PokeAPI's `latest` cries, played every time a Pokémon's turn begins. Custom species use an explicit map to a real base species (`web/src/battles/audio/crySpecies.json`), never ID truncation.
- For music, the user clarified that a page reload or entry into a different battle should choose a new track. One chosen track loops during that visit. They accepted example encounter-specific tracks and a site-wide settings entry point with separate Music and Sound effects sliders. They later requested automatic music on real battle pages without a playback button, manual Play/Pause in stories, pause while hidden with automatic resume on return, and recovery on ordinary interaction or page return while retaining full-page navigation. Preferences persist locally; real-device recovery and the track mix still need review.
- Event text and its state change start together; the next event waits for both
  to finish. Damage precedes fainting. Batch compatible neighboring events while
  preserving meaningful barriers. Keep the session log uncapped and virtualized.
- Auto shows one final result; remove paced Auto and its Instant Auto setting.
  Simulate privately, check the original revision at commit, and discard stale
  results without charge. A confirmed debit failure also discards the result.
- Use stacked PRs for review; earlier PRs need not be approved before starting
  the next. Visual work proceeds iteratively with user guidance.
- Match web copy to the user's existing server voice. The accepted direction
  and source ownership are in the [UI style guide](../web-ui-style-guide.md#copy-voice);
  battle flavor should try to match the games' exact wording when the event
  and Pokestar's mechanics support it. Server copy written from memory is a
  voice reference, not a verified transcript. No generation was specified.

## Review feedback — 2026-10-24

Nine comments across #175, #176 and #179 were investigated. The implementation
changes are on their owning PRs and propagated upward with forward merges;
published history was preserved.

- Removed six unshipped durable action IDs and their compatibility handler.
  `/continue-battle` retains its picker and pagination events.
- Restored configured Discord interaction rewards for successful current,
  stale and legacy clicks. Explicit errors still skip these rewards; service
  completion rewards and Auto payment claims remain separate.
- Replaced manual cookie parsing/serialization with `cookie-parser` and
  Express cookies. HTTPS host-only names, flags, lifetimes, revocation and
  callback recovery are preserved; malformed/JSON cookie values are rejected.
- Moved status display metadata to shared server configuration. The catalog
  selects display fields from it, allowing reuse in the bot without exposing
  future internal fields.
- Added a production-build module check against battle stories, test source
  and current test-only runtime packages. Both emitted JS chunks were audited:
  112 modules, zero development/test modules. A reachable story injected as a
  negative control was rejected. `public/` media remains separate static output.

The [architecture guide](../web-client-architecture.md) records why the catalog
remains a useful transport boundary, which OAuth/session libraries could replace
the current adapter, and future Howler/Anime.js/PixiJS seams. The
[arena source notes](../../web/src/battles/arena/assets/README.md) distinguish
imported feature assets from verbatim `public/` assets. These discussion answers
do not authorize an auth or rendering migration.

Verification: server foundation **836 tests / 26 suites**, API **874 / 29**,
combined implementation **877 / 30**, web **105 / 23**, TypeScript and production
build passed. Targeted JavaScript lint and whitespace checks passed. Existing
non-fatal warnings remain. No real-provider/database/device checks were repeated.

## Verification and acceptance

Production-readiness review on **2026-10-24**: **not ready for public cutover**.
The [readiness report](../verification/production-readiness-2026-10-24.md) records
fresh passing backend (877 / 30), client (105 / 23), root/subpath build checks,
and the remaining security and deployment gates. New findings include backend
dependency/runtime maintenance, conditional fail-open vote authentication on
the shared listener, missing HTTP rate limits, absent Discord-to-web battle
links, and slow-request/startup recovery gaps. Same-site HTTPS domains are
required by the current cookie design. Existing reward/Auto reconciliation and
real Mongo/OAuth/cross-surface checks remain blocking. Runtime code and production
configuration were not changed; the report includes a proposed Pages/GCP rollout
sequence, not evidence of deployment.

Maintenance implementation on **2026-10-25** follows the
[accepted plan](../plans/2026-10-24-web-battler-runtime-and-rate-limits.md).
Vote authentication now fails closed. The HTTP package batch, Node 24.22.1
compatibility/CI lane, route quotas and browser cooldown/cancellation are
implemented locally. The [maintenance verification record](../verification/runtime-rate-limits-2026-10-24.md)
records passing local checks, remaining dependency advisories and the unverified
Mongo/VM/proxy/provider promotion gates. Production configuration is unchanged;
this does not establish production readiness.

Manual Pages deployment on **2026-10-25**: the new top deployment/readiness
layer includes `.github/workflows/deploy-web.yml`. Once merged to `main`,
**Deploy web battler** runs only by manual dispatch on the default branch;
repository variable `VITE_API_ORIGIN` supplies the public HTTPS API origin.
Pages settings supply the site domain/base path. The [setup steps](../../web/README.md#manual-github-pages-deployment)
cover Pages/variables, HTTPS/DNS and matching backend OAuth configuration.
Creating the workflow does not enable Pages, change DNS or publish a site.
Local checks passed: actionlint, public API-origin acceptance/rejection cases,
116 client tests, and production builds for `/` and `/pokestar/` with the
configured API origin embedded. Independent workflow/security review found no
actionable issues. A real Pages deployment was not run.

Production VM proxy setup on **2026-10-26, America/Los_Angeles**:
`api.pokestar.games` now points to the existing reserved GCP IP and serves a
valid Let's Encrypt certificate with automatic renewal. Nginx replaces
forwarding headers, redirects the API hostname to HTTPS and returns 404 for
raw-IP HTTP requests. TLS, renewal, header-spoofing and normal access-log
checks passed. The [VM HTTPS record](../verification/vm-https-2026-10-26.md)
records configuration backups, startup diagnoses and final wrap-up checks.
The user resolved the stopped MongoDB issue and enabled the web API, then
reported everything working. Fresh checks found Pages 200, signed-out API 401
with correct CORS, Node 24.22.1 online and Node/MongoDB bound only to loopback.
Web and durable battles are enabled; durable raids remain off. PM2's current
230 MiB threshold replaces the old 160 MiB setting that caused repeated restarts.
MongoDB is active but disabled at boot, and no PM2 systemd startup unit was
listed. Prioritize reboot persistence and a maintenance-window recovery check;
the updated [runbook](../../runbook.md) also covers backups, HTTPS, Pages,
environment flags and troubleshooting. This confirms the initial setup, not
every mode/provider/device or reward-recovery case. No production configuration
was changed during the documentation wrap-up.

Local restack verification on **2026-10-23**:

| Boundary | Observed result |
| --- | --- |
| Server foundation | 832 Jest tests / 26 suites passed |
| Server API | 860 Jest tests / 29 suites passed |
| Client login/shell | 10 web tests passed; TypeScript and production build passed; lockfile dry-run passed |
| Client battle integration | 25 web tests / 8 suites passed; TypeScript and production build passed |
| Full implementation | 863 Jest tests / 30 suites and 105 web tests / 23 suites passed; TypeScript and production build passed |
| Preservation | Exact Git-tree equality between the presentation layer and original tip; final cleanup is documentation only |
| Remote checks | All six replacement PRs passed GitHub Jest and notification checks before retirement of the old stack; web checks remain local |

The 2026-10-23 restack GitHub-native check found no actionable review feedback, failing
checks or stale managed branches. All six PRs report `MERGEABLE` / `CLEAN`;
each proposed merge tree equals its reviewed head tree, and every upper base
points to the preceding reviewed head. GitHub chains synthetic merge commits
through the stack. The current `ce-babysit-pr` helper expects a direct branch
parent, so it reports `base_ref_blocker: race` on upper layers despite matching
refs. Its automatic certification remains limited; the direct ref/tree check
above is separate evidence, not a changed or suppressed helper result. No
branch update, rebase, merge or code change was made to quiet that detector.

These checks verify the stack boundaries and preserve the existing implementation.
They do not repeat browser, provider, real-database or physical-device acceptance.
The web build retains non-fatal Virtua/Rollup annotation warnings; tests retain
existing EventEmitter and static-rendering warnings.

Earlier acceptance remains scoped to its recorded evidence: the user approved
the 54-effect alpha, the copy review, the desktop/mobile annotation polish and
local login recovery screens. Cries worked well in the user's local listening.
Keep these records because their approvals and unverified cases cannot be
reconstructed from code:

- [Attack VFX alpha](../verification/vfx-alpha/README.md) and its immutable baseline comparisons.
- [Ordered results](../verification/event-results/README.md), [batching/log](../verification/batched-results/README.md), and [status/effect reactions](../verification/status-effect-results/README.md).
- [Approved copy](../verification/web-copy/README.md), including the original 104-row approval export and contextual adjustments.
- [Desktop annotation polish](../verification/widescreen-polish/README.md) and [mobile targeting/status polish](../verification/mobile-polish/README.md).
- [Login/channel recovery](../verification/login-recovery/README.md), including API-first rollout and pending real OAuth/Discord checks.
- [Move-audio listening feedback](../verification/move-audio-study/feedback-final.json); these were comparison references, not proof of phone audio behavior.

No deployment, production flag change, credential mutation, battle clearing,
runtime restart or live battle action is part of this restack.

## Authoritative guides

| Task | Source |
| --- | --- |
| System seams and module ownership | [Client architecture](../web-client-architecture.md), [durability ADR](../adr/0001-share-durable-battles-across-surfaces.md), [ordered-event ADR](../adr/0002-return-ordered-combat-events-with-battle-state.md) |
| Persistence, service and completion | [Durable records](../durable-battle-records.md), [shared service](../shared-battle-service.md), [completion boundary](../battle-completion-boundary.md) |
| HTTP/browser contract and setup | [Browser/API contract](../battle-web-contract.md), [web README](../../web/README.md), `.env.in` and `web/.env.example`; read templates, not secrets |
| Discord behavior and Auto | [Continuation contract](../discord-battle-continuation.md) |
| Combat events and playback | [Event contract](../combat-event-contract.md), [result playback](../battle-result-playback.md), [result extension notes](../../web/src/battles/results/README.md) |
| Visual design and copy | [UI and copy guide](../web-ui-style-guide.md), [arena guide](../arena-design-guide.md) |
| VFX authoring and asset provenance | [VFX guide](../battle-vfx-guide.md), [recipe guide](../../web/src/battles/vfx/recipes/README.md), [art notes](../../media/vfx/components/README.md), [arena sources](../../web/src/battles/arena/assets/README.md) |
| Audio behavior and timing | [Music/settings](../battle-audio.md), [move timing](../battle-move-audio-guide.md) |

## Remaining work

### Required before broader rollout / remaining deployment work

The October 2026 backlog reset tracks the remaining work in four scoped issues:
[reboot recovery and backups](https://github.com/ewei068/pokestar/issues/184),
[real-environment acceptance](https://github.com/ewei068/pokestar/issues/185),
[reward/Auto claim recovery](https://github.com/ewei068/pokestar/issues/186), and
[dependency exposures](https://github.com/ewei068/pokestar/issues/187).
These tickets track outcomes and acceptance criteria; the contracts and evidence
below remain authoritative. No new production verification is implied.

- Complete the real-environment promotion checks in the
  [maintenance record](../verification/runtime-rate-limits-2026-10-24.md).
  Node 24 is now running on the VM; initial Pages/API/proxy checks and the user's
  live flow passed. Formal legacy Mongo driver support and comprehensive
  restart/mode checks remain unverified. Remaining serious dependency exposures need
  explicit assessment or a separate verified update before public cutover.

- Initial production testing now has `DURABLE_BATTLES_ENABLED` and
  `WEB_BATTLER_ENABLED` enabled. Keep `DURABLE_RAIDS_ENABLED` off until its
  separate checks are accepted. Verify MongoDB/PM2 boot persistence, backups
  and memory headroom before depending on unattended restart recovery.
  Durable PvE/PvP, dungeon and tower starts use the first flag; raids require
  both durable flags. `/continue-battle` is registered in every stage.
- Real Mongo/index/restart and authenticated cross-surface acceptance checks,
  including mode completion, current Discord UI and Auto. Earlier local Mongo
  topology observations and the user's production description are not current
  production verification.
- Per-effect reward/quest idempotency and recovery for partial multi-document
  writes; concurrent raid updates. Completion claims coordinate work but do not
  provide atomic exactly-once rewards across documents.
- Payment/finalization claim recovery: retain and reconcile uncertain Auto claims.
  Drain/reconcile claims before rolling back to code that does not honor them.
- Retain verified hosting/domain/static IP and HTTPS/origin configuration.
  Recheck flags and ruleset compatibility for future deployments. No deploy,
  production flag change, credential mutation or battle clearing is part of
  this documentation wrap-up.
- Run real OAuth/Discord recovery and physical touch/pen/audio checks,
  including autoplay, interruptions and resume. Responsive browser views and
  mocked media/input tests do not establish physical-device acceptance.

### Preserve flexibility / deferred until needed

- Per-move VFX overrides and editor tuning UI (P1), richer shaders or a dedicated
  effect runtime: revisit when a concrete effect exceeds current compositions.
- SSE/WebSockets and proactive Discord message synchronization: revisit based
  on traffic, latency or a feature needing push.
- Canvas for the whole board, shared UI tokens/components or a larger router/cache:
  revisit when measured rendering cost or a second real feature supplies evidence.
  Other bot web features are now in journey prioritization; their implementation
  remains future work. The board is DOM; tile effects already use canvas.
- Restore mode-specific result/replay buttons after losing local UI context.
- Historical log recovery across reconnect; current log is uncapped only within
  a session, and its in-memory entries still grow despite DOM virtualization.
- Long-battle replay/BSON profiling and VFX per-effect loading/lossless asset
  optimization. Current action entries omit snapshots, but replay remains linear
  and the single Mongo document still has a finite size limit.
- A broader semantic report/copy system shared with Discord. Client event copy
  lives in `eventPresentation.ts`, repeated battle UI wording in `copy.ts`, and
  server combat events remain semantic. Revisit app-wide localization when a
  specific language and translation workflow are in scope.

## Repository maintenance

The cleanup layer removes the superseded backend plan, feasibility study,
copy audit/research, feedback-tool research and dated SFX handoff. The client
plan becomes the browser/API contract; the music plan becomes the audio behavior
guide. Their current contracts, cutover gates and copy verification survive in
the sources above. Approval exports, browser evidence, runtime assets and their
editable recipes remain tracked. Untracked research, design and scratch files
are user work and remain untouched.

The 53 superseded PRs are closed and their 54 local/remote branches (including
the already-closed arena prototype) are deleted. Their heads were unchanged
and no old review threads or change-request reviews remained unresolved. The
replacement implementation PRs have since merged to `main`; the archive tags
retain historical VFX comparisons. Agent-setup PR #125 is refreshed separately
for the deployed Discord/web architecture and current workflow conventions.

Follow-ups for a separate repository change:

- Remote CI now passed the backend/client test and production-build matrix on
  `0870de6`: [Tests run](https://github.com/ewei068/pokestar/actions/runs/40455100597),
  Node 24.22.1 and temporary Node 18.20.4. This supersedes the earlier local-only
  CI status; it does not establish real-provider/device or recovery acceptance.
- Review static asset caching/hosting before public rollout: checked-in audio
  is 37,455,478 bytes and music is 56,094,812 bytes before HTTP compression.
  Music streams per visit; these totals are not the initial page transfer.
- Refresh the older public tutorial independently; its early feature-status
  claims predate this effort. The maintainer retired all 16 pre-existing issues
  as stale on 2026-10-26, including #16, #14, #44 and #13. Their closure is not
  evidence that their requests were implemented.

Deleting obsolete files and branches does not shrink historical Git objects.
History rewriting and unrelated branch/worktree removal are outside this task.

**Player/data proposal refinement · 2026-10-31 (proposed):** maintainer feedback
favors configured party geometry, current-state guarded single-document writes
and a focused migration over a replica-set/global-writer prerequisite. The
[proposal amendment](../design/owned-collection/architecture.md) recommends
TanStack Query with direct active-query polling first; push invalidations remain
optional. Durable grant/replay persistence still needs a concrete small design
before implementation. The earlier independent review covers the original
proposal, not this amendment. No runtime changes or new acceptance are claimed.

**Architecture approval · 2026-10-31:** maintainer approved the lighter reliability
scope and shared-service/client-cache direction. The approved amendment removes
durable interaction deduplication as an implementation prerequisite, accepts
documented existing race/partial-write gaps, and specifies pending controls and
refresh after ambiguous writes without automatic mutation retries. Implementation
can proceed with shared owned reads/party service paths, then query cache and the
approved UI. No production implementation or runtime acceptance is claimed here.


**Owned collection/party implementation checkpoint · 2026-11-01:** the approved
workspace now replaces Pokémon's availability screen. Compact tiles support
name/CP/IV%/no labels, search, sort, filters and viewport-sized pages. Reusable
party and Pokémon inspection views share the screen; phones expand one sheet
at a time. Drag and Manage support placement, swapping and removal, while Add
opens eligible party positions. Battle and owned inspection share move content.
Train remains a visibly unavailable future action.

Discord owned reads and single-member party operations now share service paths
with authenticated `/api/player` routes. Reads derive stats without saving whole
Pokémon snapshots. Party commands reread current state, validate ownership and
capacity, and guard a narrow party write against the observed layout. TanStack
Query owns account-scoped current-player data with visible polling, focus/reconnect
refresh and mutation reconciliation. Automatic GETs grant nothing; explicit
successful interactions grant participation rewards best effort. Ambiguous writes
are never automatically replayed. The approved existing cross-document/legacy
writer gaps remain; no transaction infrastructure or durable receipts were added.

The [verification record](../verification/owned-collection-2026-11-01.md) records
local tests, real disposable-Mongo guard checks, browser evidence and review
repairs. The design is separated in PR #245; implementation targets its branch.
No merge, deployment, live OAuth/Discord or physical-device acceptance is claimed.
NPC starts, training, presets and broader legacy-writer migration remain later work.


**Collection interaction refinement · 2026-11-01:** review feedback on PR #246
removed request-time opacity flashing and unrelated cache invalidation. First
inspection uses cached summary identity while details load; collection paging
retains the previous page during requests. Party placement uses the existing
44px toolbar, avoiding formation movement. Search debounces by 350 ms; menus
and responsive sheets dismiss on outside pointer input. Filter selects are
compact, drag previews use the Pokémon sprite, and initial sorting is acquisition
order (oldest first). One scoped independent review found and repaired a stale
summary fallback after authoritative 404. Client tests/build and desktop/short
phone verification are recorded in the existing verification record.
