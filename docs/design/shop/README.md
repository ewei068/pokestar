# Pokemart and locations

Editable study for [#202](https://github.com/ewei068/pokestar/issues/202)
covering J13, J28 and J49. Run `node docs/design/shop/serve.cjs` with Node 24
from the repository root. The catalog uses the game's configuration. The
trainer, stock, purchases and outcomes are simulated locally.

## Review path

Open [More](http://127.0.0.1:61825/?case=more&size=desktop) and choose **Pokemart**.
The web app keeps supplies and permanent location upgrades in one workspace
with separate tabs. Crafting keeps its own entry. Try the same flow on a
[phone](http://127.0.0.1:61825/?case=supplies&size=phone).

- [Supplies](http://127.0.0.1:61825/?case=supplies&size=desktop) shows today's
  remaining quota, the cost for the chosen quantity and the resulting balance.
  Buy random balls and check the mix in the Rewards toast. Switch to a shard to
  compare its separate quota and owned count. Advance the day to reset limits.
- [Locations](http://127.0.0.1:61825/?case=locations&size=desktop) shows the
  current tier and what one upgrade changes. Compare Home and Track, then
  inspect the Berry locations. [Maxed locations](http://127.0.0.1:61825/?case=max&size=narrow)
  show the benefit without another purchase.
- [Full collection](http://127.0.0.1:61825/?case=full&size=phone) starts at
  Catch. Buy the Computer Lab to make room. [Low balance](http://127.0.0.1:61825/?case=low&size=phone)
  starts with ₽620. Max selects two Knowledge Shards. Try a third to see
  the quantity limit, or select a location to see how much more you need.
- [Ilex Shrine](http://127.0.0.1:61825/?case=shrine&size=desktop) illustrates
  the difference between buying the location and obtaining Celebi.

Use **Next action** to simulate a slow response, a failed purchase, changed
terms or a lost reply. Check the saved result of the same purchase before
trying again. Reset restores the starting scenario.

## Game rules

The [shop catalog](../../../src/config/shopConfig.js) and [purchase service](../../../src/services/shopPurchase.js)
define four supplies and eleven locations. Pokemart item IDs differ from location
IDs. Random Poké Balls cost ₽200 each with a daily limit of five. Each shard
costs ₽250 with its own limit of ten. The maximum order is ten, further
limited by money and remaining quota. The [draw weights](../../../src/config/gachaConfig.js)
are 70% Poké Ball, 25% Great Ball, 4% Ultra Ball and 1% Master Ball. Supply
quotas reset at midnight UTC. A location purchase advances exactly one tier.

The [location configuration](../../../src/config/locationConfig.js) and
[training rules](../../../src/utils/trainingUtils.js) define the benefits.
Home starts usable at base EXP 2. Its three upgrades raise that to 4, 7 and
10. The six stat locations give 4, 8 or 12 EVs and base EXP 3, 4.5 or 6.
Berry Bush and Berry Farm reduce each EV by up to 1 or 10 respectively.
Training EXP scales with trainer level and doubles with Celebi. The selected
Pokémon's EV limits can reduce the actual gains. The Pokemart preview describes
the location, while Train can show the specific Pokémon's next gains.

Computer Lab raises the [collection limit](../../../src/services/pokemon.js)
from 500 to 1,000, 1,500 and 2,000. [Ilex Shrine](../../../src/services/mythic.js)
is a prerequisite for obtaining Celebi at trainer level 75. The level check
applies to obtaining Celebi. ALPHA uses level 40 and bypasses the storage
cap. The study uses regular rules.

## Implementation

[More → Pokemart](http://localhost:5173/?moreView=shop&shopView=supplies#more) uses
the storefront icon beside Crafting. The selected row remains highlighted
when returning from detail on a phone. Supply limits show remaining / daily
maximum. Shards show Owned. Random Poké Ball omits the combined Bag count.
Computer Lab shows capacity by tier without querying collection size.

A check appears beside a successful purchase. The next action shows the
new price and resulting balance, or the applicable daily limit, ownership
or max level. Supplies use [ToastFeed](../../../web/src/components/ToastFeed.tsx)
and [RewardRows](../../../web/src/components/RewardList.tsx) for the exact
saved items. The three tutorial lessons link directly to Random Poké Ball,
Home and Track. A full collection in Catch links to the Computer Lab.

The authenticated Pokemart endpoints and [Discord adapter](../../../src/services/shop.js)
share a guarded trainer update. It commits the debit, items or tier, quota,
MADE_PURCHASE quest effects and receipt together. A web retry matches account,
request ID, item, quantity and offer before returning the original items and
current catalog. A new purchase checks the day, price, tier, quantity, quota
and balance. Discord keeps its existing command and button grants. Web
participation EXP is tracked separately under #235.

The browser keeps a pending request in account-scoped session storage and
offers Check result after a lost reply. The server keeps purchase receipts
on the trainer for replay and for rebasing older snapshots. Trade settlement
and purchasing share the same process guard. Legacy multi-document recovery
remains separate.

## Study verification

Chrome checks covered all seven scenarios at 1280, 390 and 320 px. At each
width, buying five balls used the daily quota, advancing the day restored
it, and upgrading Home raised the preview from 116 to 203 EXP. Buying the
first Computer Lab tier from Catch opened 500 spaces on return.

The two-shard order retained its quantity after a failed purchase. After a
lost reply and reload, checking the result showed ₽120 remaining. A second
reload preserved that balance. Other checks covered a slow purchase, changed
terms, the Shrine, fully upgraded locations and the Celebi bonus. These
checks exercise the local simulation.

The revised study kept the selected row highlighted after returning from
detail on both phone widths. Desktop and phone checks covered the ball
mix toast, the next Home upgrade, the max level state and the daily limit.


## Implementation verification

On 2026-12-26, 1,101 backend tests and 252 client tests passed. The web build
and affected backend lint passed. Backend checkJs reported 453 existing
diagnostics, one fewer than before the change.

A disposable standalone MongoDB and the real HTTP routes with an isolated
session verified session, account and origin checks, invalid quantities,
daily limits, stale offers, eight simultaneous copies of one request, exact
ball replay after rollover, and competing web and Discord tier purchases.
The checks covered late trainer snapshots, a quest payout racing a shard
purchase, the Computer Lab achievement and the Home and Track lessons.
The Shrine purchase alone did not grant Celebi. The acquisition service
required level 75 and the training preview then reflected the bonus.

Chrome at 1280, 390 and 320 px exercised More, the selected row, daily limits,
shard ownership, consecutive purchases, toasts, Home upgrades through max
level, and recovery of a dropped response after reload. At 390 px a full
500-Pokémon collection blocked Catch. The Computer Lab link opened the
upgrade, increased the limit to 1,000 and returned to Catch with space.

Desktop startup verified the local app, API proxy and Discord login URL.
Live OAuth, Discord gateway interaction and physical devices remain untested.
