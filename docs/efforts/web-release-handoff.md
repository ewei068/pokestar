# Web release handoff

Audited on 2026-12-19 in America/Los_Angeles. The
[Pokestar project](https://github.com/users/ewei068/projects/3/views/2) and the
`web-release` issues yield 19 P0 and 14 P1 tickets. All 33 are open and marked
Todo. The implementation status below comes from the checked-out code, linked
PRs, and the recorded verification. Of these tickets, 14 have an implementation
for the current agreed scope and 19 still need work or acceptance. The P2
tickets #187, #191, and #239 fall outside this release cut.

## Resume the stack

Use `codex/web-catch` in
`/Users/elviswei/.codex/worktrees/d66b/pokestar`, or branch from that local tip
in the same repository. Commit `7f9c13e` preserves the previously uncommitted
Catch, Crafting, Quests, battle notifications, and related Bag work. Merge
`0be6fce` includes `origin/main` at `6e6a171`, the merged agent profiles and
guidance from [PR #265](https://github.com/ewei068/pokestar/pull/265).
The [release PR](https://github.com/ewei068/pokestar/pull/240) is still a draft.
The published feature stack is open, and the four checkpoint features have no
feature PR yet. No GitHub ticket, status, assignment, or branch was changed by
the handoff.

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
| P0 | [#197](https://github.com/ewei068/pokestar/issues/197) Owned collection and build identity | [PR #246](https://github.com/ewei068/pokestar/pull/246), plus the subsequent build panels |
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

These statuses describe implementation in the stack. The feature verification
records document remaining production or physical-device acceptance.

## P0 still open in substance

| Issue | What remains |
| --- | --- |
| [#199](https://github.com/ewei068/pokestar/issues/199) Party formations and presets | Editing the active party exists. Add save/load for the nine presets, including Discord's swap behavior and handling for stale or unavailable team members. |
| [#195](https://github.com/ewei068/pokestar/issues/195) Discord promotion | Add capped web promotion, battle-start links, and an opt-out. Existing Discord tutorial promotion serves a different purpose. |
| [#194](https://github.com/ewei068/pokestar/issues/194) Icons | Existing battle, Bag, Catch, and quest assets cover much of the need. Check remaining release screens against configured Discord item, type, Pokémon, and NPC icons. |
| [#244](https://github.com/ewei068/pokestar/issues/244) Site-wide sound | Battle music, effects, and settings are in place. The wider menu interactions, Pokémon cries, and level-up or training sounds still need a scoped pass. Optional background music is identified in the ticket. |
| [#255](https://github.com/ewei068/pokestar/issues/255) Web copy pass 2 | Battle copy and style guidance exist. Review the complete set of release screens. The ticket has no acceptance details or linked completion. |
| [#235](https://github.com/ewei068/pokestar/issues/235) Shared operation proof | Authentication, projections, and consumer effects exist. Reconcile the original contract with the accepted lighter reliability scope and prove collection → party → NPC → reward and progress across both surfaces. |
| [#237](https://github.com/ewei068/pokestar/issues/237) Release navigation and responsive design | The Jewel shell and shared patterns are in [PR #242](https://github.com/ewei068/pokestar/pull/242) onward. Finish navigation and the narrow/keyboard/empty-state pass once the remaining release destinations, learning, and reward flows are available. |

## P1 still open in substance

| Issue | What remains |
| --- | --- |
| [#196](https://github.com/ewei068/pokestar/issues/196) Daily gift and trainer-level rewards | Add both claim flows with Celebi's daily bonus, level-claim history, and the shared reward toast. Quest claims already exist independently. |
| [#198](https://github.com/ewei068/pokestar/issues/198) Lock and release | Add single and bulk selections, the reviewed release confirmation, and the capacity escape path. |
| [#202](https://github.com/ewei068/pokestar/issues/202) Shop | Add supply purchases and location upgrades. More currently exposes Crafting. |
| [#217](https://github.com/ewei068/pokestar/issues/217) Tutorial | Define the web lesson path and map it to the existing completion IDs, earned rewards, and 25-stage Darkrai gate. |
| [#218](https://github.com/ewei068/pokestar/issues/218) Contextual guidance | Add a coherent set of relevant objectives and return links with persisted suppression. Existing feature guides cover individual screens. |
| [#219](https://github.com/ewei068/pokestar/issues/219) Shared preferences | Add cross-surface privacy and reminder preferences. Site audio preferences already work locally. |
| [#190](https://github.com/ewei068/pokestar/issues/190) Touch target confirmation | Current code and tests cover tap/pen confirmation. Recheck the original intermittent report on physical devices before treating it as fixed. |
| [#192](https://github.com/ewei068/pokestar/issues/192) Polling and traffic | Conditional battle responses, visibility gating, and polling intervals are in place. Measure the full app, including player and quest polling, and decide what remaining traffic to reduce. |
| [#260](https://github.com/ewei068/pokestar/issues/260) Dropdowns clear on poll | The ticket has no reproduction details or verified fix. Reproduce across polling-backed controls. Individual stabilization fixes do not establish coverage for this symptom. |
| [#185](https://github.com/ewei068/pokestar/issues/185) Real-environment battler acceptance | Maintainer-owned real Discord, OAuth, enabled battle modes, Auto, and physical-device checks. The issue carries `ready-for-human`. |
| [#186](https://github.com/ewei068/pokestar/issues/186) Battle reward and Auto recovery | The current completion claim and review markers provide a baseline. Define the actual release recovery policy for partial awards and uncertain charges, then execute isolated failure checks. Keep inherited debt in scope only as agreed. |
| [#238](https://github.com/ewei068/pokestar/issues/238) Full release acceptance and rollout boundary | Walk the connected player journey after the remaining features land. Reuse the owning tickets' evidence and record remaining defects and rollout scope. |

For a successor starting implementation, #199 is the clearest unfinished P0
player feature. It extends the existing party editor and does not depend on
tutorial design or a live environment. This handoff starts no new feature work.
