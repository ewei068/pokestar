# Battle reward notifications

[Open the battle reward study](http://localhost:5173/?previewBattle=1&story=receipt)
and choose **Finish battle**. The study uses the real arena and simulated
outcomes. The original saved receipt design would have let a player reopen a
battle link and see an itemized payout. The revised design shows the payout
when the battle finishes and keeps the notification feed in memory.

## Notifications

- A successful item or Pokédollar payout uses the same dismissible toast and
  reward rows as quest claims. A zero payout needs no toast.
- Each Pokémon that gained one or more levels gets one notice with its name,
  sprite, and before/after level. The same component can be used later in
  training. Routine EXP gains and trainer or quest progress stay out of the feed.
- Show one toast at a time in arrival order. It stays up for 3.2 seconds, pauses
  on hover or keyboard focus, and can be dismissed to advance the queue.
  Choose **Claim sample quest** during the victory sequence to see the shared
  queue accept another notification.
- A failed or partial save shows one **Rewards failed to save.** toast.
  The study never reports a partial payout as a confirmed success.
- A reload of a finished study shows the final board without replaying toasts.
  The URL retains only the simulated battle's completion. The notifications
  expire independently.

## Battle persistence

The store saves active battles so they can be resumed across Discord, the web,
and a server restart. The Play list contains only active battles. A successful
completed battle is already retained for seven days by default. Its original
link can still open the final board and log. Discord consumes the existing
completion text from that record. Pending completion can settle on a later
authorized read, and failed or interrupted records are kept for reconciliation.
See [durable battle records](../../durable-battle-records.md).

Keep the existing completion claim and retention behavior for this scope.
Ephemeral presentation removes the need for a reward history on the web.
Removing completed records sooner is a separate choice about old battle links,
final state recovery, and Discord.

## Live implementation boundary

[#236](https://github.com/ewei068/pokestar/issues/236) originally asked for a
durable itemized view. The current direction replaces that view with toast
notifications. The reward writes to inventory and progression remain durable.
The completion write path collects the participant's actual items, money,
and level changes. Successful grants stay in memory in the completing API
process for two minutes so the action response or follow-up poll can deliver
them. The current browser session waits for battle playback to end before
announcing them. Reopening shows the final state without announcing the payout.

A restart or a different process can miss the notification while the reward
remains saved. Failed completions discard any collected payout details. The
existing Discord completion path and recovery policy continue to own the
underlying results.

## Verification

Chrome at 320px, 390px, and 1280px exercised the reward and level-up queue,
manual and automatic dismissal, reload without toast replay, failure-only
notifications, and no-payout defeats. A separate browser check of the quest
feature with fixture API responses queued two rapid claims in order. The web
test suite and production build passed.

Live verification used the real battle API and disposable standalone MongoDB.
It compared a battle's item, money, and level-up fields with the saved trainer
and Pokémon. It exercised action and poll delivery, a partial save with a
missing Pokémon, and reopening without a stored reward payload. Desktop and
phone Chrome rendered the reward then level-up after playback, and Chrome
rendered one failure toast after the partial save. The backend and web suites
and the build passed. Backend checkJs reports 461 existing diagnostics, down
from 473.
