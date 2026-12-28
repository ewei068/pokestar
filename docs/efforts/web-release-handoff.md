# Web release handoff

The [Pokestar project](https://github.com/users/ewei068/projects/3/views/2)
tracks 33 P0 and P1 release tickets. Of those, 20 have an implementation for
the agreed scope and 13 still need feature or acceptance work. The P2 tickets
#187, #191, and #239 are outside this count.

## Historical GitHub status reconciliation

The later board reset returned local work to Todo and kept open PRs In Review.
Use the project board for current status.

- **In Review** means the agreed scope is covered by an open implementation
  PR. The release tickets are #197, #201, #204, #205, #206, #208, #210, #211,
  #212, and #216. The parity-only Bag entries #250 and #251 are both covered
  by [PR #261](https://github.com/ewei068/pokestar/pull/261).
- **In Progress** includes implemented local work awaiting a PR (#199, #203,
  #209, #215, #236 and the related Bag entry #249), substantive partial work
  (#235 and #237), and local tutorial implementation (#217).
  The local stack also includes #196, #198 and #202. The project status snapshot predates them.
- **Todo** is the remaining queued work. Some of those tickets have supporting
  code, but their own scope is still queued. Existing Done statuses and issue
  open/closed states were preserved. The [release PR](https://github.com/ewei068/pokestar/pull/240)
  is the draft integration PR.

## Resume the stack

The maintainer authorized merging the integrated stack through
[PR #240](https://github.com/ewei068/pokestar/pull/240). Use the resulting
`main` commit for the separate [deployment procedure](../../runbook.md#subsequent-backend-updates).
The combined stack builds on `c21be7b`. The `codex/web-player-journeys` checkpoint
(`f53203f`) captures #217, #196, #198 and #202 from `caf2`. The Catch
study from `f84c` and the battle, polling and Discord changes follow it.
The source worktrees retain their local edits. Use the merged history for
further work to avoid applying the same changes twice.

The preceding `codex/web-catch` checkout used for verification was
`/Users/elviswei/.codex/worktrees/d66b/pokestar`. Commit `7f9c13e` preserves
the Catch, Crafting, Quests, battle notifications, and related Bag checkpoint.
Merge `0be6fce` incorporates `origin/main` at `6e6a171` and the workflow
from [PR #265](https://github.com/ewei068/pokestar/pull/265). Party Presets
and this status reconciliation are in the subsequent local checkpoint.

The existing desktop app and API use the localhost site origin and OAuth
callback documented in the [web setup](../../web/README.md#local-development).
The worktree's ignored env file also has older LAN HTTPS settings. Reuse
the verified localhost settings if restarting the desktop API.

After the sync, 1,084 backend tests, 248 web tests, and the production web build
passed. The profile files match `origin/main`, and the merge preserved the
feature checkpoint tree.

## Implemented in the stack

| Priority | Issue | Where to verify |
| --- | --- | --- |
| P0 | [#195](https://github.com/ewei068/pokestar/issues/195) Discord promotion | [Private web prompts, battle links and opt-out](web-battler.md) |
| P0 | [#197](https://github.com/ewei068/pokestar/issues/197) Owned collection and build identity | [PR #246](https://github.com/ewei068/pokestar/pull/246), plus the subsequent build panels |
| P0 | [#199](https://github.com/ewei068/pokestar/issues/199) Party formations and presets | Active editing plus nine shared presets. [Party preset verification](../design/party-presets/README.md#implementation-verification) covers standalone MongoDB, Discord round-trip, and browser recovery. |
| P0 | [#201](https://github.com/ewei068/pokestar/issues/201) Owned resources and Bag | [PR #257](https://github.com/ewei068/pokestar/pull/257). The conditional Dream Card balance follows #214, which is outside the web-release label. |
| P0 | [#203](https://github.com/ewei068/pokestar/issues/203) Catch banners, roll and results | Local checkpoint and [Catch verification](../design/catch/README.md). Completed results can be recovered. Interrupted legacy debit and award remain in the [debt log](../technical-debt.md). |
| P0 | [#204](https://github.com/ewei068/pokestar/issues/204) Training and EV reduction | [PR #259](https://github.com/ewei068/pokestar/pull/259) |
| P0 | [#206](https://github.com/ewei068/pokestar/issues/206) Equipment upgrades and rerolls | [PR #263](https://github.com/ewei068/pokestar/pull/263) |
| P0 | [#208](https://github.com/ewei068/pokestar/issues/208) Give and recover held items | [PR #261](https://github.com/ewei068/pokestar/pull/261) |
| P0 | [#209](https://github.com/ewei068/pokestar/issues/209) Crafting | Local checkpoint and [Crafting verification](../design/crafting/README.md) |
| P0 | [#210](https://github.com/ewei068/pokestar/issues/210) NPC battles and daily progress | [PR #247](https://github.com/ewei068/pokestar/pull/247) |
| P0 | [#211](https://github.com/ewei068/pokestar/issues/211) Multiphase dungeons | [PR #248](https://github.com/ewei068/pokestar/pull/248) |
| P0 | [#215](https://github.com/ewei068/pokestar/issues/215) Quests and achievement claims | Local checkpoint and [Rewards verification](../design/quests/README.md) |
| P0 | [#216](https://github.com/ewei068/pokestar/issues/216) Trainer initialization | [PR #243](https://github.com/ewei068/pokestar/pull/243) |
| P0 | [#236](https://github.com/ewei068/pokestar/issues/236) Battle rewards | Local checkpoint and [approved transient toast scope](../design/battle-receipt/README.md). The issue body still describes the superseded saved receipt. |
| P1 | [#205](https://github.com/ewei068/pokestar/issues/205) Evolution, forms and nature | [PR #264](https://github.com/ewei068/pokestar/pull/264) and [PR #261](https://github.com/ewei068/pokestar/pull/261) |
| P1 | [#212](https://github.com/ewei068/pokestar/issues/212) Battle Tower | [PR #248](https://github.com/ewei068/pokestar/pull/248) |
| P1 | [#196](https://github.com/ewei068/pokestar/issues/196) Daily gift and trainer-level rewards | [Gifts verification](../design/trainer-rewards/README.md#implementation-verification) |
| P1 | [#198](https://github.com/ewei068/pokestar/issues/198) Lock and release | [Collection verification](../design/lock-release/README.md#implementation-verification) |
| P1 | [#202](https://github.com/ewei068/pokestar/issues/202) Pokemart | [Purchase and location verification](../design/shop/README.md#implementation-verification) |
| P1 | [#217](https://github.com/ewei068/pokestar/issues/217) Tutorial | [Tutorial verification](../design/tutorial-quests/README.md#implementation-verification) |

These statuses describe implementation in the stack. The feature verification
records document remaining production or physical-device acceptance.

## P0 still open in substance

| Issue | What remains |
| --- | --- |
| [#194](https://github.com/ewei068/pokestar/issues/194) Icons | Existing battle, Bag, Catch, and quest assets cover much of the need. Check remaining release screens against configured Discord item, type, Pokémon, and NPC icons. |
| [#244](https://github.com/ewei068/pokestar/issues/244) Site-wide sound | [Menu, reward and Pokémon level-up cues](../battle-audio.md#site-effects) are implemented. Check the mix on physical devices. The ticket also mentions Pokémon cries on interaction and optional background music. |
| [#255](https://github.com/ewei068/pokestar/issues/255) Web copy pass 2 | Battle copy and style guidance exist. Review the complete set of release screens. The ticket has no acceptance details or linked completion. |
| [#235](https://github.com/ewei068/pokestar/issues/235) Shared operation proof | Authentication, projections, and consumer effects exist. Reconcile the original contract with the accepted lighter reliability scope and prove collection → party → NPC → reward and progress across both surfaces. |
| [#237](https://github.com/ewei068/pokestar/issues/237) Release navigation and responsive design | The Jewel shell and shared patterns are in [PR #242](https://github.com/ewei068/pokestar/pull/242) onward. Finish navigation and the narrow/keyboard/empty-state pass once the remaining release destinations, learning, and reward flows are available. |

## P1 still open in substance

| Issue | What remains |
| --- | --- |
| [#218](https://github.com/ewei068/pokestar/issues/218) Contextual guidance | Add a coherent set of relevant objectives and return links with persisted suppression. Existing feature guides cover individual screens. |
| [#219](https://github.com/ewei068/pokestar/issues/219) Shared preferences | Add cross-surface privacy and reminder preferences. Site audio preferences already work locally. |
| [#190](https://github.com/ewei068/pokestar/issues/190) Touch target confirmation | Current code and tests cover tap/pen confirmation. Recheck the original intermittent report on physical devices before treating it as fixed. |
| [#192](https://github.com/ewei068/pokestar/issues/192) Polling and traffic | Conditional battle responses, visibility gating, and polling intervals are in place. Measure the full app, including player and quest polling, and decide what remaining traffic to reduce. |
| [#260](https://github.com/ewei068/pokestar/issues/260) Dropdowns clear on poll | Local checks covered Item & Nature, Equipment and the Bag editor. Confirm the original symptom across other polling-backed controls. |
| [#185](https://github.com/ewei068/pokestar/issues/185) Real-environment battler acceptance | Maintainer-owned real Discord, OAuth, enabled battle modes, Auto, and physical-device checks. The issue carries `ready-for-human`. |
| [#186](https://github.com/ewei068/pokestar/issues/186) Battle reward and Auto recovery | The current completion claim and review markers provide a baseline. Define the actual release recovery policy for partial awards and uncertain charges, then execute isolated failure checks. Keep inherited debt in scope only as agreed. |
| [#238](https://github.com/ewei068/pokestar/issues/238) Full release acceptance and rollout boundary | Walk the connected player journey after the remaining features land. Reuse the owning tickets' evidence and record remaining defects and rollout scope. |

## Tutorial quests

The approved pointer and shared claim flow are implemented locally. The
[study and verification](../design/tutorial-quests/README.md#implementation-verification)
record the selected design, stage mapping and local cross-surface evidence.
The following brief records the original design scope.

The [#217 brief](https://github.com/ewei068/pokestar/issues/217) calls for three
or four distinct approaches to teaching Pokestar's systems, progression, and
gameplay mechanics. Web presentation can point to native UI where Discord uses
commands. Include a nonblocking prompt that points to the next action and offers
dismissal or a way to skip guidance.

Hiding guidance is a presentation preference. The player can still meet
requirements, find unclaimed tutorial rewards in Rewards, and claim them
once. Use the existing shared Rewards rows and toast vocabulary. Decide in the
study how to discover or resume optional guidance after dismissal.

Inventory the stages in [questConfig.js](../../src/config/questConfig.js) and
map web and Discord actions to the same stage IDs. Read the existing
[requirement and claim path](../../src/services/quest.js) and use the trainer's
`tutorialData.currentTutorialStage` and `completedTutorialStages` as the
starting contract. Distinguish an unmet requirement, a met requirement with
rewards available, and a claimed stage. The web and Discord should reflect
progress made from either surface and a claim from either surface should
consume the same entitlement. Preserve existing earned rewards and the
[25-stage Darkrai gate](../../src/services/mythic.js). The daily and trainer
level lessons now lead to Gifts. Coordinate broader contextual guidance with #218.

Show the same first-play and return-to-game scenarios across the options on
desktop and phone. Include dismiss and skip, claiming after skipping, resuming
existing Discord progress, and stages whose feature is unavailable on the web.
Retain an editable preview and give the maintainer a way to compare the options
before production implementation.
