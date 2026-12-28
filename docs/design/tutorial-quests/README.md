# Tutorial quests on web

Design study for [#217](https://github.com/ewei068/pokestar/issues/217), based on
local checkpoint `6ebeb8f` from `codex/web-catch`. The study is editable in this
directory. It uses fixture trainers, the first ten stages, and the game's
existing local art. The full stage mapping is below.

Run `node docs/design/tutorial-quests/serve.cjs` with Node 24 from the repository
root. Pick a scenario and switch designs to compare the same starting state.
Use the phone view to try the site's bottom navigation and narrow layout.
[Open the study](http://127.0.0.1:61821/).

## Pointer refinement

The maintainer approved the pointer on 2026-12-21. The revised [first visit](http://127.0.0.1:61821/?case=first&mode=point)
anchors an overlay to the existing control. It measures the visible space on
scroll and resize, keeps the arrow aimed at the control, and hides the cue if
the target leaves view or there is too little space. The page keeps its layout.
Dismiss hides this lesson’s cue. Skip asks for confirmation and explains where
to claim rewards and turn guidance back on. Cancel, Escape and backdrop dismissal
keep guidance active.

In Rewards, an unmet actionable lesson offers **Go**. For Daily Rewards this
opens the configured Pokestar Discord invite in a new tab, with the command
shown beside the action. A Ready lesson offers **Claim reward** alone.
The general lesson-count banner is removed. Explain the 25-claim gate at Darkrai.
The study resets preferences and progress when switching scenarios or reloading.

## Recommendation

Start with **Point to the action**, backed by a permanent **Rewards → Tutorial**
entry. Use one dismissible cue beside the current action, or a short link to the
screen where that action lives. Keep the main controls clickable and let a
player continue anywhere in the site. Keep the same tutorial detail, claim
controls, and receipt in Rewards across all three designs. The recommendation
concerns lesson discovery and placement.

| Approach | Where teaching happens | What to judge |
| --- | --- | --- |
| **A · Point to the action** | A small prompt names the next action, links to its screen, and points to the real control when available. | Gives a new player a clear starting point. Costs space around controls, especially next to Catch and the party action bar on a phone. Requires reliable targets and careful suppression. |
| **B · Rewards guide** | Players browse lessons, open an objective, and follow a link from its detail to the real action. | Returning players can inspect several claims and orient themselves quickly. The first-time player has to discover Rewards, and learning during play depends on remembering the instruction from the guide. |
| **C · Inline lessons** | The relevant feature explains a mechanic beside its native controls. Rewards tracks progress and links to the feature. | Good for mechanics with context, such as active party versus saved formations. Players have to reach the relevant page to see the lesson. Keep disclosure compact so the learning material doesn't push the action below the fold. |

Use A for the first supported loop, with short on-demand explanations in
Rewards for turn order, moves and targeting. Rewards keeps the destination link available when a cue cannot fit.
For unavailable actions, explain the requirement in Rewards with the exact
Discord command where useful. Opening Discord is optional. A player can still
play, inspect other stages, and claim other eligible rewards. When an
unavailable stage becomes claimable through Discord, offer its claim on web.

The decision for review is whether the prompt introduces the game at the right
moment without tracking the player around the site. Compare the first visit and
the five-of-six active party on a phone. Use the skipped and Discord scenarios
to judge whether Rewards is a clear enough recovery point. The pointer is the approved design.

## Compare the same journeys

| Scenario | What to try in each direction | Shared outcome |
| --- | --- | --- |
| First visit | Find the welcome reward and use Catch ×1. Inspect Rewards after the catch. | `welcome` pays 10 Poké Balls. Starting inventory already supports Catch. One owned Pokémon makes `useGacha` ready for ₽1,000. Both are separate claims. |
| Returning player | Start with five active and six saved. Use **Load & swap** in Pokémon → Your party → Presets, then revisit Rewards. | `buildParty` pays 5 Poké Balls when six are active. Saving a formation alone leaves the requirement unchanged. |
| Skip and claim | Try Dismiss and confirm Skip. Follow the Rewards dot from ordinary play and claim the ready lesson. Use the Tutorial entry to resume. | `useGacha` remains claimable for ₽1,000. Skipping affects guidance visibility and leaves the shared stage and receipt intact. |
| Resume from Discord | Inspect the already-claimed party stage and go to the turn lesson. Read about combat readiness and claim the lesson. | `buildParty` appears Claimed. `learnBattleTurns` is Ready for ₽100 because the party lesson was claimed. Claim the reward in Rewards. After claiming, move and target lessons use their existing prerequisites. |
| Web action unavailable | Inspect Daily Rewards and the Discord path. Compare before and after the fixture for returning from `/daily`. | Without today's daily gift, `dailyRewards` is unmet. Once the gift is claimed in Discord, the separate 3 Ultra Ball tutorial reward can be claimed on either surface. |

**Claim feedback.** The Tutorial list uses the same Ready and Claimed language
as Rewards. Show reward icon, quantity and name even before claiming. Use the
existing dismissible receipt feed with one confirmed payout at a time, paused
while hovered or focused. Leave navigation usable during a claim. **Working…**
prevents duplicate submission. A confirmed failure offers a retry. An
uncertain reply offers **Check result** for the same attempt. A reward already
claimed on Discord refreshes the row to Claimed without a second grant or
success toast.

## Shared progression and rewards contract

### Observed at the checkpoint

- [`newTutorialConfig` and `newTutorialStages`](../../../src/config/questConfig.js)
  define 42 reward-bearing IDs in order, followed by the unclaimable
  `completed` sentinel. No separate curriculum IDs exist. New trainers start
  at `welcome` with an empty `completedTutorialStages` map and their own
  [starting inventory](../../../src/config/trainerConfig.js).
- [The Discord tutorial](../../../src/elements/quest/TutorialStage.js) checks
  the selected stage and offers Proceed, Claim Rewards, or Completed.
  [The service](../../../src/services/quest.js) permits an out-of-order claim
  when its exact predicate passes. It grants the configured reward and sets
  `completedTutorialStages[id] = true`. The resume pointer moves when the
  current stage is claimed, skipping already-claimed IDs. An out-of-order claim leaves the active resume pointer
  in place. Several predicates check an
  explicit previous *claim*, and some references differ from list order.
- Eligibility is currently evaluated from trainer and owned Pokémon facts,
  without a persisted “requirements met” field. Counts can fall after release,
  a formation swap can remove an active slot, `claimedDaily` and
  `purchasedShopItemsToday` reset, and Dream Cards recharge. A ready stage
  can become unmet before claim. Previously claimed entries remain paid.
- [Darkrai](../../../src/services/mythic.js) counts keys in the existing
  `completedTutorialStages` map and requires at least 25 when obtaining an
  unowned Darkrai. `catchDarkrai` itself checks `hasDarkrai`. The acquisition
  and subsequent tutorial reward are separate operations. Preserve existing
  Darkrai ownership and the exact gate across all approaches.
- The legacy tutorial claim checks a loaded snapshot, then uses
  [`updateTrainer`](../../../src/services/trainer.js), which matches trainer ID
  and writes a broad snapshot. A competing operation can overwrite the
  claim or balance, and a lost reply has no recoverable receipt. The current
  [web Quest Rewards operation](../../../src/services/questRewards.js) has a
  guarded trainer write and receipt for daily quests/achievements. Its claim
  namespace and quest stages are distinct from the tutorial.

### Proposed for all three designs

1. **One stage, one payout.** Project the existing stage ID, shared pointer,
   exact predicate, reward preview, and claim state from the authenticated
   trainer. Claimed takes precedence over current eligibility and web feature
   availability. Ready means the shared requirement passes and the reward is
   unclaimed. An unavailable *destination* is a property of guidance for an
   unmet stage. Never hide a ready reward behind a missing web action or a
   guide preference. Show the same stage on Discord and web with native
   instructions for each surface.
2. **Same rules and saved facts.** Gameplay and reward actions count when
   their existing authoritative state is committed. For lessons
   based on a previous claim, the server still checks that previous ID.
   A web roster query or battle result hint can trigger a refresh and cannot
   decide entitlement. Refresh on resuming or returning from Discord, after
   relevant actions, and at the existing Rewards refresh boundary. Keep
   last-known detail if a refresh fails, flag it as stale, and require a fresh
   check before claiming.
3. **One shared claim operation.** Both adapters should use the same
   server-side operation with an allowed stage ID, authenticated trainer,
   fresh requirement and claim check, and exact configured reward. Guard and
   commit the claim key, pointer transition, resource deltas and recoverable
   receipt together, using the trainer document when possible. Match saved
   receipts by trainer and request identity, and use the stage claim key to
   reject repeats with another request identity. Recover from a lost response
   by looking up the original outcome. A competing claim returns the current
   Claimed state. Reconcile legacy writers that can replace stale tutorial
   data or balances on Discord and web before calling this safe. Specify how
   roster reads and concurrent release, training or swaps interact with the
   final eligibility check in the implementation effort. Apply [#235](https://github.com/ewei068/pokestar/issues/235) to the
   operation, refresh boundary and receipt shape.
4. **Separate the guide from the ledger.** Dismiss hides the current cue
   for this stage during the session. Skip suppresses automatic web guidance
   until the player chooses Resume guidance in Rewards. Keep both controls independent from
   eligibility, stage pointers, claim history and the gold Rewards dot. Limit
   the dot to the account's aggregate claim availability and give the Rewards
   nav link an accessible availability label.
   Honor the existing shared `enableQuestUpsell` suppression for unsolicited
   prompts, with [#219](https://github.com/ewei068/pokestar/issues/219) owning
   the shared preference editor. Store web-specific Skip separately from the
   Discord reminder setting. Allow explicitly opened guidance even when
   automatic reminders are off. Use stage plus destination to avoid repeating
   the same cue during navigation and background refresh.
5. **Keep onward links useful.** Use the shared pointer as the resume default,
   and keep out-of-order eligible stages browsable. Keep a web destination
   separate from the stage definition so delivery of Daily Rewards or Shop
   changes copy and links without producing another ID. Align destination and
   suppression vocabulary with [#218](https://github.com/ewei068/pokestar/issues/218),
   whose broader feature and recurring-objective reminders have their own
   scope. Preserve the existing Daily quests/Achievements bulk-claim scope
   for this study. Tutorial claims are explicitly by stage.

Preserve the inherited live-check semantics in the initial design. For example,
a gift claimed on Discord today qualifies for the tutorial claim until the daily
reset. If the intended product behavior is “once met, always claimable,” it
requires a shared entitlement policy for volatile predicates and corresponding
Discord behavior. Decide that explicitly before implementation. There is no
historical evidence to retrospectively latch expired eligibility from the
current trainer fields alone.

### Stage inventory and destination mapping

Web entries below are source mappings at `6ebeb8f`. “Later” means that
the lesson's action or destination is absent there. A later action can have a
ready, claimable reward on web because the same trainer met the predicate on
Discord. Read-only lessons can be claimable even when their example feature is
absent. Reward amounts come directly from the shared configuration.

| ID | Exact qualifying evidence | Native web lesson and gaps |
| --- | --- | --- |
| `welcome` | Always eligible. | Rewards → Tutorial. Give starter supplies through an explicit claim. Sign-in initializes the trainer independently (#216). |
| `useGacha` | Own at least 1 Pokémon. | Catch → choose ball → Catch ×1. Count the persisted owned Pokémon, including existing Discord catches. |
| `dailyRewards` | `claimedDaily` is true today. | Later #196 Daily gift. Discord `/daily` now. The predicate checks the gift specifically. |
| `backpack` | `dailyRewards` tutorial reward claimed. | Bag in the resource bar. Teach item categories without adding a Bag visit predicate. |
| `catchSixPokemon` | Own at least 6 Pokémon. | Catch singles or a batch within the available ball balance. |
| `buildParty` | At least 6 occupied active party slots. | Pokémon → Your party. Add Pokémon or **Load & swap** a six-member preset. Save active party only writes a preset. |
| `learnBattleTurns` | `buildParty` claimed. | Show the active Pokémon and readiness on Play/battle. Faster Pokémon fill readiness sooner. |
| `learnBattleMoves` | `learnBattleTurns` claimed. | In battle, select a move and inspect type, effect and cooldown. |
| `learnBattleTargets` | `learnBattleMoves` claimed. | Choose a valid target, review the highlighted area, then confirm. The three battle reading lessons use the existing prerequisite claims. |
| `winNpcBattle` | At least one key in `defeatedNPCs`. | Play → Trainers → Bug Catcher (Very Easy) is a suggested first win. Count the saved victory. |
| `buyPokeballs` | At least 5 purchases today of `shopItems.RANDOM_POKEBALL`. | Later #202 Shop. Discord `/pokemart` or `/buy itemid: 0 quantity: 5` now. The predicate reads the Shop purchase counter. |
| `listPokemon` | `winNpcBattle` claimed. | Pokémon → Collection. The dependency references the win stage, despite Shop appearing between them. |
| `viewPokemon` | `listPokemon` claimed. | Open any owned Pokémon from Collection. |
| `trainPokemon` | Own at least 1 Pokémon at level 12 or above. | Owned Pokémon → Train. Other sources of level gains can also satisfy the predicate. |
| `trainerInfo` | `trainPokemon` claimed. | Account panel shows own level, EXP and money. Full profile is later #220. |
| `trainerLevel` | Trainer level at least 3. | Check EXP/level in the account panel. Progress through saved trainer EXP (e.g. battles). Broader interaction grants follow #235. |
| `levelRewards` | At least one entry in `claimedLevelRewards`. | Later #196 Level rewards. Discord `/levelrewards` now. Claim the level reward after reaching the required level. |
| `locations` | Own Home at level 3 or above. | Later #202 location upgrades. Discord `/pokemart` now. Teach Home's training benefit from Train. |
| `beginnerLeveling` | Own 6 or more Pokémon at level 15 or above. | Train or level up through battles. Use Collection to inspect levels. |
| `winEasyDifficulty` | Easy recorded in a `defeatedNPCs` difficulty list. | Play → Trainers → Easy. Keep the exact difficulty check. |
| `quests` | A daily quest or achievement has `stage > 0`. | Claim an eligible Daily quest or Achievement in Rewards. A ready but unclaimed row is insufficient. |
| `events` | `winEasyDifficulty` claimed. | Explain limited-time events in the lesson. Discord `/events` now. Web events are later #232. |
| `voting` | `events` claimed. | Optional lesson. Discord `/vote` handles credits now. Web voting rewards are later #234. |
| `userSettings` | `events` claimed. | Web Settings currently covers audio. Discord `/settings` covers gameplay/reminder preferences pending #219. Teach only settings present on the destination. |
| `intermediateLeveling` | Own at least 6 Pokémon at level 30 or above. | Play and Train. Inspect levels in Collection. |
| `evolvePokemon` | `intermediateLeveling` claimed. | Open Evolution & forms on an owned Pokémon. The configured prerequisite is the leveling lesson claim. |
| `winMediumDifficulty` | Medium recorded in a `defeatedNPCs` difficulty list. | Play → Trainers → Medium. |
| `catchMorePokemon` | Own at least 50 Pokémon. | Catch and Collection. Count current ownership. |
| `catchDarkrai` | `hasDarkrai` is true. | Later #223. Discord `/mythic darkrai` now. Show the 25-claimed-stage gate for acquisition. |
| `autoBattle` | `hasDarkrai` and Dream Cards below current maximum. | Discord PvE Auto now. Web Auto is later #214, with recovery #186. Preserve the existing below-max check, which can lapse on recharge. |
| `advancedLeveling` | Own at least 6 Pokémon at level 50 or above. | Play and Train. Manual battles count. |
| `winHardDifficulty` | Hard recorded in a `defeatedNPCs` difficulty list. | Play → Trainers → Hard. |
| `battleTower` | `lastTowerStage > 0`. | Play → Battle Tower. Complete a floor and confirm saved progress. Tower cadence can reset the field. |
| `eliteLeveling` | Own at least 6 Pokémon at level 75 or above. | Play and Train. Tower is one source of gameplay. |
| `winVeryHardDifficulty` | Very Hard recorded in a `defeatedNPCs` difficulty list. | Play → Trainers → Very Hard. |
| `pvp` | `eliteLeveling` claimed. | Optional lesson. Discord `/pvp` now. Web challenge creation is later #225. Playing PvP is optional for this reward. |
| `leaderboards` | `winVeryHardDifficulty` claimed. | Discord `/leaderboards` now. Web standings are later #233. |
| `maximumLeveling` | Own at least 6 Pokémon at level 100 or above. | Play and Train. |
| `evTrainingLocation` | Own Track at level 3 or above. | Later #202 location upgrades. Discord `/pokemart` now. |
| `evTraining` | An owned Pokémon has Speed EVs ≥252 (`evs.5`). | Train at Track if already unlocked, and inspect stats in owned detail. Shop is missing for a new Track unlock. The code checks the stat, though the legacy requirement text says “Complete the previous stage.” |
| `dungeons` | `defeatedNPCs.newIsland` has at least one entry. | Play → Dungeons → New Island. Count the saved defeat. |
| `catchMew` | Own a Mew. | Later #222. Discord `/mythic mew` after New Island. Complete the Mew acquisition to unlock this reward. |
| `completed` | Always ineligible. | Terminal summary. No action, payout, or Darkrai credit. |

Existing web destinations come from the [route helpers](../../../web/src/navigation/routes.ts),
[Catch UI](../../../web/src/catch/CatchFeature.tsx),
[Party Presets UI](../../../web/src/collection/PartyPresetsFeature.tsx),
[Rewards UI](../../../web/src/rewards/RewardsFeature.tsx), and the
[shared player operations](../../../src/services/player.js). Presentation
should use real control and destination names. Several tutors currently describe
Discord commands as instructions even though their predicates are broader.
For example, training can count levels earned in battle, and a Catch lesson
counts Pokémon currently owned. Preserve the predicate in the web copy.

## Evidence and remaining decisions

Chrome rendered all three designs and all five scenarios at 1280, 390 and 320 px
with no page errors, failed asset requests, or horizontal overflow. The same
45 core journeys exercised the welcome and Catch receipts, the preset swap and
claim, claiming and resuming after skipping, the next lesson after a Discord
claim, and claiming on web after a simulated Discord daily gift. A second look
at the desktop preset screen confirmed the pointer and Load & swap were visible
together after the placement adjustment.

Targeted browser checks also covered dismissal expiring at the next stage,
Skip persisting through a claim, keyboard entry and return to the lesson list,
an out-of-order claim while the daily stage is unmet, definite failure and
retry, recovery of a saved receipt after a lost reply, and a competing Discord
claim appearing without a duplicate success toast.

## Implementation verification

The web player API exposes all 42 reward-bearing stages on Rewards → Tutorial.
Both adapters use the same requirement and claim operation. A single trainer
write saves the configured payout, completion key, resume pointer, and
receipt. A replay of the same web request returns that receipt. A different
request for the same stage reports it as claimed. Discord claims save the
same payout details so that in-flight legacy snapshot saves can carry them
forward. The claim gate checks time intervals against the trainer's last
refresh for daily gifts, Shop purchases, quest claims, Tower, and Dream Cards.

Trainer eligibility and the payout are guarded together. Collection eligibility
is observed by a bounded read of saved owned Pokémon immediately before the
trainer write. A concurrent collection operation can take effect after that
read on standalone MongoDB. The existing trainer write races unrelated to
tutorial payouts and the legacy multi-document operation risks remain tracked
in the [technical debt log](../../technical-debt.md).

Skip persists for each account in the browser. Dismiss lasts for the current
lesson in the mounted account, and the app honors the shared Discord reminder
preference. Rewards → Tutorial remains reachable from the Rewards tabs. The
Daily Rewards action uses the official Discord invite and explains `/daily`.

Standalone MongoDB and the authenticated local HTTP API were exercised with
a disposable database. Checks covered same-request concurrency, competing
web and Discord adapter claims, recovery after dropping the saved reply,
account and origin validation, a stale trainer save racing a tutorial grant,
daily rollover, out-of-order claims, and Darkrai acquisition at 25 claims
after rejection at 24. The built web client against that API was checked in
Chrome at 1280, 390, and 320 px for welcome guidance, Skip, reload and recovery
after a real saved claim, and a Daily Rewards stage claimed through the
Discord adapter. Production-component fixture checks also exercised the
actual Catch and Party Presets anchors and Resume. Real Discord login,
production accounts, and physical touch devices were outside these checks.

All 1,088 backend tests and 249 web tests passed. The web production build and
lint on the changed backend files passed. Backend checkJs still reports the
same 461 diagnostics as the checkpoint, with no new diagnostics.
