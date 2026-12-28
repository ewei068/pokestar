# Catch IVs and base odds

This design study uses fixture catches. Run `node docs/design/catch-rarity/serve.cjs`
and open [the study](http://127.0.0.1:61817/). The existing Catch implementation
and its effects are outside this study.

Try **Legendary · ten catches** and let the reel land. The featured Pokémon
gets one IV badge and one **Base odds** readout. The result grid shows IVs on
all ten tiles. The moving reel carries neither metric. Try **Epic · single
catch** for a static readout, and **Shiny · ten catches** for a count-up with
the shiny factor applied. **Perfect Shiny Legendary** stresses long values.

## Odds definition

Use the regular Poké Ball rarity rates as the reference for all balls. Those
rates are 70% Common, 25% Rare, 4% Epic and 1% Legendary. Use the production
shiny chance of 1 in 1,024. A non-shiny result uses the complement, 1,023 in
1,024. Ignore the chosen ball, pity, beginner guarantees, rate-ups and temporary
or trainer-specific luck, including Jirachi. These are rarity-tier odds and
exclude the chance of selecting a specific species.

Sum the six raw IVs and divide by 186 to display IV perfection. Use the raw
integer sum for the probability threshold. Count sums at or above that value
with the discrete distribution of independent uniform integers from 0 to 31.
The base Legendary rule fixes three IVs at 31, so for Legendary use three
random rolls plus 93. Apply that rule by rarity even for a Shiny Legendary.
The other three IVs are still independent. Exclude any optional boosted IV rules.

Multiply the rarity probability, the IV tail probability and the shiny-status
probability. Display the reciprocal as **1 in X**, rounded only for display.
Examples in this study include about 1 in 808 for an 85.48% non-shiny Legendary
and exactly 1 in 3,355,443,200 for a perfect Shiny Legendary under the baseline.

## Timing and integration guidance

Keep the existing reel timing and rare effect selection. Start the special
count at the reveal and ease through orders of magnitude over 950 ms, then
hold the finished number through the rest of the reveal. Present the final text
immediately on ordinary reveals and under reduced motion. Give assistive
technology the final odds once. Keep results and Skip available without waiting
for the count. This study uses a simple light effect to demonstrate the number
placement and timing alongside the sprite.

For eventual integration, use the featured Pokémon and raw IVs in the saved
catch, and share baseline constants with the rules on the server so development
settings don't affect the readout. Treat unsupported rarity tiers as having no
baseline odds until the game defines one. Keep the actual pull rules separate
from the display calculation.
