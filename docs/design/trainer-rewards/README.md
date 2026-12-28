# Daily gifts and trainer levels

The approved implementation is at [Rewards → Gifts](http://localhost:5173/?rewardsView=gifts#rewards).
The comparison below preserves the original study. The web app uses the
combined view with a relative reset countdown and no expandable sections.

Design study for [#196](https://github.com/ewei068/pokestar/issues/196),
journeys J02 and J19. Run `node docs/design/trainer-rewards/serve.cjs` with
Node 24 from the repository root. These are local scenarios with simulated
claims, not changes to a signed-in trainer.

## Review path

Start with [Gifts](http://127.0.0.1:61823/?mode=gifts&case=ready&size=desktop).
The proposal groups the two trainer grants in one Rewards tab. Claim the daily
gift, then collect the available trainer levels. Compare the same starting
point with [separate tabs](http://127.0.0.1:61823/?mode=tabs&case=ready&size=desktop).
Gifts keeps both claims visible and saves a tab. Separate tabs give the
level list more room and make each destination explicit.

Try [Celebi on a phone](http://127.0.0.1:61823/?mode=gifts&case=celebi&size=phone)
and [gaps in the level history](http://127.0.0.1:61823/?mode=gifts&case=history&size=phone).
Compare the [new trainer](http://127.0.0.1:61823/?mode=gifts&case=first&size=desktop),
the [first level reward](http://127.0.0.1:61823/?mode=gifts&case=second&size=phone)
with [all rewards collected](http://127.0.0.1:61823/?mode=gifts&case=collected&size=desktop).
Use Next day to check which grant becomes available again. The [level cap](http://127.0.0.1:61823/?mode=gifts&case=max&size=narrow)
shows the final grant and a long history on a narrow screen.

Choose an outcome for the next claim in the study controls. A confirmed
failure permits a retry. A lost reply calls for **Check result** on the same
attempt. A competing claim in Discord updates availability without a second
grant or a web success toast. The receipt should show exactly what was saved,
including the random ball mix and the levels collected in that batch.

## Source rules

- [Daily draw](../../../src/services/gacha.js) and [draw weights](../../../src/config/gachaConfig.js)
  give ₽300, five each of Knowledge, Emotion and Willpower Shards, and five
  random balls. Each draw has a 70% Poké Ball, 25% Great Ball, 4% Ultra Ball
  and 1% Master Ball chance. Owning Celebi raises money to ₽900 and each
  shard to 15. The ball count stays at five. The study uses regular rewards.
  ALPHA allows repeat draws and gives larger grants and Mints.
- [Trainer configuration](../../../src/config/trainerConfig.js) resets daily
  eligibility at 00:00 UTC. [Level claims](../../../src/services/trainer.js)
  collect every reached, unclaimed level together. Levels 4 and 5 together
  pay ₽1,400, three Ultra Balls and one Master Ball. The level 1 entry has an
  empty backpack. Discord can record that key, so preserve it in existing
  history without inventing a payout. Level 100 is the final configured grant.
- [Quest configuration](../../../src/config/questConfig.js) listens for a
  successful daily claim. A matching daily quest and achievement can advance.
  The daily gift and the first level claim can also unlock separate tutorial
  rewards of three Ultra Balls and ₽31,000 respectively. The proposal routes
  those lessons to their web actions. Quest and tutorial payouts stay separate.

## Implementation boundary

The study demonstrates the intended interaction. The existing Discord services
write trainer state and format a reply. A production claim needs a shared
guarded write for the eligibility change, payout and original receipt. Recheck
the trainer, current UTC day or eligible level set and Celebi ownership at
claim time. A replay must return the saved result, even after a day change,
without rolling again or re-emitting progress. Old claim keys establish history
but cannot reconstruct an old random draw. Verify competing Discord and web
claims, stale previews, lost responses and reload with the real API before
release. Coordinate refresh and balance behavior with #235 and #201.

## Study checks

Chrome exercised both layouts across all seven scenarios at 1280, 390 and
320 px. The initial desktop receipt covered the next claim button. Moving it
to the top allowed both claims in sequence at all three widths. The study
also passed checks for a slow reply during navigation, confirmed failure and
retry, a competing Discord claim, and recovery after a lost reply and reload.
The Celebi receipt showed ₽900, 15 of each shard and five balls. The level
100 scenario showed 98 previously claimed levels. The related tabs demonstrate
only the matching daily quest, first achievement stage and two tutorial lessons.
These checks used simulated outcomes and browser viewports.

## Implementation verification

The daily gift and trainer-level batch share a guarded trainer write across
web and Discord. The saved receipt includes the exact draw or level set and
the web request when present. Daily quest and achievement effects commit
with the gift. The browser can check an uncertain result after reloading.
The level history remains in the trainer record. Discord still records an
empty level 1 claim, while the web offers the first payout at level 2.
ALPHA retains its larger amounts and repeatable Discord command. Web claims
are limited to one gift per UTC day, including in ALPHA.

The local standalone MongoDB and authenticated HTTP checks used a disposable
trainer. Eight concurrent copies of a request returned one exact Celebi
grant. Competing Discord and web level claims paid once. Checks covered
invalid inputs, changed previews, mixed historical keys, a stale trainer
save across midnight, replay after rollover, and separate tutorial eligibility.
Chrome exercised the built client at 1280, 390 and 320 px. After dropping
a successful reply, reload and Check result recovered the saved grant.
The following level claim paid the expected batch. The desktop startup
check verified the page, API and Discord login URL. The browser checks used
fixture sign-in and the regular reward amounts. Live Discord, OAuth and
physical devices remain separate acceptance steps.

All 1,092 backend tests and 250 web tests passed, along with changed-file
lint and the web build. Backend checkJs reports 457 existing diagnostics,
four fewer than the starting checkpoint, with no new diagnostics.
