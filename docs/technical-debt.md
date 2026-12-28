# Technical debt

Use this log for inherited gaps that are worth recognizing during feature work
and bug triage. Record the visible symptom, the underlying path, and what would
raise the priority. Link related issues or evidence when available. Update or
remove an entry when its cause is fixed. For Web Parity, carry existing Discord
behavior forward and ask the maintainer before expanding scope to address a
severe inherited problem.

## Indirect moves can bypass battle playback

**Deferred.** [Sleep Talk](../src/config/battleConfig.js#L8577) and some
counterattacks call [executeMoveId](../src/battle/engine/BattlePokemon.js#L562)
directly. The called move can change battle state without emitting
`moveStarted`, so web playback misses its move effects and any ultimate
cut-in. Revisit when adding observations for indirect moves. Preserve the
existing action and readiness rules when exposing the nested move.

## Catch can stop between debit and award

**Deferred.** A player can lose balls without receiving the full catch if
the process stops or a write fails between debiting the backpack and inserting
the Pokémon. Discord and web both use [the same save sequence](../src/services/gacha.js).
Web can retrieve a completed result after a lost response. If the server has
a request marker without a result, the UI directs the player to their collection.

Revisit if players report missing awards or if an acquisition flow introduces
higher stakes. Use the Catch issue to connect reports and decide whether
reconciliation or a change to how the catch is saved is warranted.
[Catch issue #203](https://github.com/ewei068/pokestar/issues/203)

## Trade settlement spans multiple writes

The [Discord trade service](../src/services/trade.js) saves ownership and
both trainers separately. The shared process excludes overlapping locks and
releases during settlement and reports failed writes. An interruption can
still leave one side saved. Revisit with the trade recovery work before
expanding the ownership operations to multiple processes.

## Older trainer snapshots can overwrite newer changes

**Deferred.** Some Discord commands save an entire backpack or trainer based on
an earlier read. When two actions overlap, the later save can overwrite a ball
spend, a reward or progress from the newer snapshot. Catch can encounter this
when another command runs concurrently. See
[trainer writes](../src/services/trainer.js) and
[the Catch writes](../src/services/gacha.js).
The same legacy pattern affects [Discord quest claims](../src/services/quest.js).
An already-running Discord write can overwrite newer quest progress or rewards.
Web claims compare their quest snapshot and save their own payout and receipt
together. Legacy snapshot saves check the web quest revision before writing.
[Shop purchases](../src/services/shopPurchase.js) save their debit, stock,
quota or location, quest effects and receipt together. Older snapshots carry
forward those purchases or reject conflicting shop quest stages. The receipt
history grows with purchases. Revisit retention as trainer documents grow,
preserving recovery for outstanding requests.
The shared [tutorial claim](../src/services/quest.js) saves the payout, ledger
and receipt together. [Trainer gifts](../src/services/trainerRewards.js)
also save the payout, eligibility, receipt and daily quest effects together.
When legacy trainer, vote or Catch snapshot saves overlap these claims,
they carry forward the intervening payouts. The protection applies when
both surfaces run the updated backend.
Existing snapshot races among other rewards and spends remain in scope for
their owning operations.
[Discord party load](../src/commands/battle/partyLoad.js) also writes an entire
trainer snapshot. An overlapping Discord command can overwrite a preset swap
saved by the web app. Sequential loads share the same presets.

Revisit when concurrent activity produces repeatable lost or restored
resources. Start with the commands implicated by the report and prioritize
fixes by player impact.

## Crafting can skip a missing ingredient on Discord

**Deferred for Discord.** The [existing craft check](../src/services/shop.js)
compares a missing backpack entry with the required quantity. JavaScript
doesn't treat that missing entry as zero in the comparison. The
[debit helper](../src/utils/trainerUtils.js) floors the resulting stock at zero.
The web Crafting design treats a missing entry as zero at its own boundary.
Revisit the Discord path if the gap is used repeatedly or reports point to
an effect on inventory balance.
