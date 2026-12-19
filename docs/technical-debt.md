# Technical debt

Use this log for inherited gaps that are worth recognizing during feature work
and bug triage. Record the visible symptom, the underlying path, and what would
raise the priority. Link related issues or evidence when available. Update or
remove an entry when its cause is fixed. For Web Parity, carry existing Discord
behavior forward and ask the maintainer before expanding scope to address a
severe inherited problem.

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

## Older trainer snapshots can overwrite newer changes

**Deferred.** Some Discord commands save an entire backpack or trainer based on
an earlier read. When two actions overlap, the later save can overwrite a ball
spend, a reward or progress from the newer snapshot. Catch can encounter this
when another command runs concurrently. See
[trainer writes](../src/services/trainer.js) and
[the daily reward and Catch writes](../src/services/gacha.js).

Revisit when concurrent activity produces repeatable lost or restored
resources. Start with the commands implicated by the report and prioritize
fixes by player impact.
