# Signed-out homepage

[Open the study](http://localhost:5173/?previewHome=1) for
[#272](https://github.com/ewei068/pokestar/issues/272). Run `npm run dev:web`
from the primary checkout. The development preview uses a local battle and
simulated sign-in. The existing sign-in route remains available at
[localhost:5173](http://localhost:5173/).

## The first impression

Give a visitor one turn to see what makes Pokestar distinctive. Six Pokémon
can fight together on each side, and where they stand changes which ones a
move can reach. Let the visitor see that decision resolve on the battlefield
before asking them to sign in. The collection is the reason to come back
and build a different team.

[PokéMeow](https://pokemeow.com/) offers a practice action before login.
[Pokémon Showdown](https://pokemonshowdown.com/) puts an animated battle
beside its invitation to play. Pokestar can show the difference between a
single hit and a move that reaches through a formation with its own battle
renderer. The preview offers three moves against a fixed target. A real
battle also lets the player choose the target and review the affected tiles.

## Try a turn

Choose **Ember**, then **Flamethrower**, then **Eruption**. Each choice
replays the same Typhlosion turn against Snorlax with a different result.
Ember hits one opponent. Flamethrower reaches the Pokémon behind Snorlax.
Eruption sweeps the front row and plays the ultimate animation. The small
diagrams follow the board when the teams stack on a phone.
The tray says **Try a turn** before the first move and **Try again** after
each attack. Select a Pokémon to see its current HP.

The preview uses the [game's move definitions](../../../src/config/battleConfig.js)
and [Typhlosion's move set](../../../src/config/pokemonConfig.js) for the
choices. The demo's damage values are fixed. The [study source](../../../web/src/auth/dev/HomeStudy.tsx)
uses the battle grid and playback to show the effects and HP changes.

## Beyond the battlefield

Scroll down or choose **Explore Pokestar**. The second scene follows a
trainer from catching an Epic Dragonite to upgrading a Power Bracer with
Willpower Shards and earning a Masterball from Palmer on floor 5 of the
Battle Tower. These animated examples illustrate the web game with fixed
outcomes. Check the [Catch](../../../src/config/pokemonConfig.js),
[equipment](../../../src/config/equipmentConfig.js) and
[tower](../../../src/config/npcConfig.js) data for the underlying rules.

The page scrolls continuously, so a visitor can stop anywhere to watch a
scene. The [three illustrations](../../../web/src/auth/dev/HomeHighlights.tsx)
loop every eight seconds and pause individually offscreen. **Pause animations**
stops them together. Reduced motion shows their final states. The lower sign-in
button opens the same preview dialog as the hero.

## Sign-in and links

The proposed public home is for a signed-out visitor opening the root page.
For a direct battle or another game link, keep the return destination through
Discord sign-in. Preserve the existing recovery messages for cancelled,
expired or failed sign-in and keep signed-in navigation intact. The study
doesn't call the account API, award items or change a trainer's progress.

The primary action starts web play through Discord. The secondary links lead
to the [support server](https://discord.gg/ygVPUXeJXZ), the
[Top.gg listing](https://top.gg/bot/1093411444877439066) and the
[privacy section](https://github.com/ewei068/pokestar#privacy) used by About.
The header mark and indexing have separate decisions in #271 and #274.

## Review checks

Chrome and WebKit displayed the sign-in action and all three moves on the
first screen at 320 × 568, 390 × 844, 667 × 375, 768 × 1,024, 1,280 × 720
and 1,440 × 900. On the shortest screens, scroll to the footer for the
community and privacy links. The attack sequence, Skip, section link, pause,
resume, reduced motion and both sign-in buttons worked in both engines.
The study sent no account requests
or game actions. The preview uses remote sprite URLs and plays silently.

The regular app retained the signed-out screen, privacy link and battle
return path through a simulated login failure, cancellation and missing
session cookie. The production build and all 268 client tests passed.
