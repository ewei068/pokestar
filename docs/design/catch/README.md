# Catch design study

Proposed interactive review for the Catch journey. Start with
`node docs/design/catch/serve.cjs` and open http://127.0.0.1:61814/.
Edit index.html, study.css and study.js. Restart after fixture/server changes.

The top strip and arrows select configured banners. Image-free banners use
featured sprites. Catch plays one 3.1-second reel followed by a 1.3-second
highlight. Skip opens all results. Results sort shiny first, then rarity.
Cards open a simplified inspection dialog. Repeat and return preserve selection.
Design study controls select legendary, shiny, ordinary, empty-stock, failure
and uncertain-response fixtures. Sound is optional. Reduced motion skips playback.

All catches, inventory, pity and outcomes are in-memory fixtures. The inspector
is a placeholder for the existing collection panel. Full pool/rate-up and beginner
rule presentation, authoritative persistence and final audio/VFX remain unfinished.
The Standard thumbnail currently uses Pikachu as a representative sprite.

Observed browser checks on 2026-11-14 covered desktop at 1280×900 and phone at
390×844, reel completion, Skip to ten results, inspection open/close and return.
Custom event assets initially failed remotely and now load from repository files.
Module syntax passes. This evidence establishes prototype interaction only.

### Batch review · 2026-12-18

Moved Design study into the header, restored focus across selection changes
and reset scroll for playback and results so Skip stays visible on narrow phones.
Chrome at 1280×900, 390×844 and 320×568 covered banner switching, odds,
ten catches, Skip, inspection, repeat, return, Connection lost → Check result,
failure, empty stock, interruption and reduced motion. Used keyboard, mouse and
emulated touch. Checked the long Gen 4 event and controls with blocked sprites.
Reviewed timed frames through shiny playback and listened to captured Web Audio
cues. Muted playback and Skip produced no new cue. Physical phones, speaker
balance, live navigation and real recovery remain unverified. Approval pending.

### Feedback revision

The strip uses a transparent track. Banners without art use the arena landscape
in both sizes. The selected ball and odds use inventory art. Rarity tints follow
Collection across featured cards, reel and results. The reel and result dialog
keep the banner underneath. Escape skips playback or dismisses completed results.
The grid scrolls separately from the actions so the last row clears the buttons.
Verified the last tile, inspection, repeat, Escape and uncertain recovery at
320×568, 390×844 and 1280×900 in Chrome. Also checked full shiny playback and
reduced-motion single catch on desktop. Revised study pending approval.

### Rare reveal comparison

Choose Legendary or Shiny under Design study. Catch once and use the Replay
buttons under the results to compare Eclipse, Storm and Prism with the same
outcome and no inventory change. The 3.1s reel now leads into a 3.55s special
reveal for either rarity. Ordinary outcomes retain the short highlight.
Sound defaults off. The optional synthesized rise and chord, canvas timing and
palettes are editable in reveal.js. Reduced motion goes directly to results.

A backdrop press and release dismisses the top dialog. During playback it
skips to results. Dismissing Connection lost leaves Check result on the banner.
See the [overlay guidance](../../web-ui-style-guide.md#dismissing-overlays).

Chrome checks covered nested dismissal, touch dismissal of an uncertain
outcome, replay stock, Skip, Escape and reduced motion. Reviewed sampled
frames through Shiny Eclipse at 320×568, Storm at 390×844 and Prism at
1280×900, plus Legendary Eclipse with captured audio. Other audio variants,
physical device performance and production persistence remain unverified.

### Approved direction

Use all three rare reveals in the player flow. Pick one at random for each
Legendary or Shiny highlight. The reel takes 3.6 seconds, including the slower
final approach. The study defaults to random and keeps its comparison controls.

### IVs and reveal odds

The production reveal shows the saved Pokémon's IV perfection and its reference
odds. The reel carries neither readout, and results show each Pokémon's own IV
percentage. The odds use standard Poké Ball rarity rates, the upper tail of the
raw IV total, and the production shiny rate. Native Legendary rolls have three
guaranteed perfect IVs. Species odds, ball modifiers, banner boosts, pity,
trainer bonuses, and development rates are excluded.

Eclipse, Storm, and Prism keep their existing timing. The odds count runs once
over 950 ms as the prize appears and announces only the final value. Ordinary
and reduced-motion reveals show the finished value immediately. The
reduced-motion reveal stays visible until View results. Skip still opens
results directly.

Chrome fixture checks covered the three rare reveals, 10-, 7-, and 1-catch
grids, ordinary and reduced-motion reveals, unsupported tiers, and Skip.
The perfect Shiny Legendary reference fit at 320px. Saved-receipt projection
on disposable standalone MongoDB returned identical odds for Pokeball and
Masterball under ALPHA.
