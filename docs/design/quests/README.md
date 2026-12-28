# Quests and Achievements study

Editable Rewards study for [#215](https://github.com/ewei068/pokestar/issues/215).
Start it with `node docs/design/quests/serve.cjs` and open
[Rewards](http://127.0.0.1:61816/). It uses the existing Discord config for
quest thresholds, icons, and reward amounts. The set of daily quests, progress,
balance, and outcomes are fixtures. The server has no gameplay or database writes.

## Proposed flow

- Rewards opens on Daily quests. Achievements show the current stage. The detail
  panel shows the requirement, progress, and rewards. On a phone, All quests
  returns from the selected quest to the list.
- Claim reward claims the displayed stage. Claim all uses the current Discord
  scope across daily quests and achievements. Both use the same reward rows as
  Play and show a dismissible receipt above the bottom navigation. It slides out
  after 4.5 seconds, with the timer paused while hovered or focused.
- A gold dot on Rewards indicates that at least one reward is claimable. Open
  the sample Play view to see the indicator outside the Rewards page.
- A claim failure leaves progress and inventory unchanged. If the response is
  lost, Check result shows the saved receipt in the study and updates the view
  once. The live flow checks the saved claim with the same request ID.

Try Catch Pokémon under Daily quests, claim its reward, and switch to Play
while the receipt is visible. Then open Rewards and claim all to see the
combined payout and the navigation dot clear. The Design study controls
simulate a failed or lost response. Reset progress restores the fixtures.

## Assets and implementation notes

The study reuses the Poké Ball and Power Weight images in `web/public/images/`
and displays configured Unicode emoji directly. The local
[Red sprite](../../../web/public/images/quests/red.png) comes from the
[configured Discord emoji](https://cdn.discordapp.com/emojis/1117871509185249280.png).
See the [Rewards design guideline](../../web-ui-style-guide.md#rewards) for the
shared list, receipt, and indicator.

The signed-in [live Rewards page](http://localhost:5173/#rewards) shares
claim availability with the site navigation. It refreshes after web claims,
Catch, training and equipment or evolution actions, and checks other changes
and the UTC daily rollover on the background refresh. A web claim saves its
receipt with the payout and stage change in the trainer document. Bulk claims
also use Discord's completion event. An achievement newly unlocked by this
event can be claimed as a follow-up. The separate daily gift and trainer-level
claim flow belongs to #196. Tutorial rewards belong to #217.

Dream Cards, Armored Mewtwo, and all six Mythic achievement stages use local
copies of their configured Discord artwork.

## Verification

Chrome at 320px, 390px, and 1280px confirmed that the configured icons load,
achievement details show the current stage, a receipt stays open during
navigation and subsequent claims, and the dot clears after the last claim.
The study also exercised timed and manual dismissal, definite failure, and lost
response recovery. The client test suite and production build passed.


Live Chrome verification at 320px and 1280px used a disposable standalone
MongoDB and the authenticated player API with a fixture session. It covered the
navigation indicator, scrolling detail, timed and manual toast dismissal, whole
receipt rows, and switching pages while the toast was visible. Dropping the
successful HTTP response, reloading, and checking the result yielded the
original receipt and one payout. The disposable server also checked duplicate
and distinct concurrent web requests, sequential claims on Discord and the
web, the daily completion bonus, and UTC rollover.
