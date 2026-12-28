# Catch handoff — IV perfection and reveal odds

Add two readouts to the existing Catch UI. Keep the production banner, carousel
appearance and timing, all three special animations and their random selection,
and the results layout and styling. The study's banner and effects are placeholders.
Leave pull mechanics, rewards and featured Pokémon selection unchanged.

## What players see

- **Moving carousel** — No IVs or odds.
- **Featured Pokémon at reveal** — Show `IV 85.48%` on the tile and `1 in 808`
  beneath it. **Omit “Base odds”** per final feedback, even though the study
  still shows that label. Show odds for ordinary pulls too.
- **Legendary or Shiny** — Alongside the existing special effect, count from
  `1 in 1` to the final value once over 950 ms, easing through orders of magnitude.
  Hold the value for the rest of the reveal. Show the final value immediately for
  ordinary pulls and reduced motion. Announce only the final value to screen
  readers. Keep Skip and results available throughout.
- **Results** — Show each Pokémon's own IV percentage on every tile, including
  single and partial batches. No odds in results.

## Calculation

Use each saved catch's six raw IVs. Display 100 × sum / 186 with up to two
decimal places. For the featured catch, compute
`X = 1 / (tier probability × IV tail probability × shiny-status probability)`.

- Use standard Poké Ball rates for every ball. Common 70%, Rare 25%, Epic 4%,
  Legendary 1%. Omit odds for tiers without a defined baseline.
- Count the probability of a sum **at least as high as the raw sum**. Use six
  independent uniform integers from 0 through 31. For Legendary, including Shiny
  Legendary, use 93 plus three such rolls because three IVs are guaranteed perfect.
- Use production rates of 1/1,024 for Shiny and 1,023/1,024 otherwise.
  Exclude species odds, ball modifiers, pity, guarantees beyond the native
  Legendary IV rule, banner boosts, trainer bonuses, events and development overrides.
- Round only the displayed denominator, to one decimal at most below 10 and
  a whole number otherwise. Group thousands. Use shared server rules for baseline
  values. See [the study calculation](odds.mjs) for the discrete distribution.

## Acceptance checks

A non-shiny Legendary totaling 159 shows `IV 85.48%` and `1 in 808`. A perfect
Shiny Legendary shows `IV 100%` and `1 in 3,355,443,200`. Check the long value
on mobile, all three special effects, reduced motion, Skip, and a ten-catch
grid with ten IVs and no odds. Identical tier, IV sum and shiny status must
give identical odds across balls and boosts.
