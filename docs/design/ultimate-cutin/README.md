# Ultimate move cut-in

Proposed for [#239](https://github.com/ewei068/pokestar/issues/239). With the
web dependencies installed, run `node docs/design/ultimate-cutin/serve.mjs`
from the repository root. Open [the study](http://127.0.0.1:5249/) and press
**Play**. Select Kyogre for the reverse direction or Garchomp for a long name.
Selecting a Pokémon holds the portrait frame for inspection. **Replay** runs
the sequence again. **Skip**, Escape, changing Pokémon or hiding the tab
cancels playback. Pass a different port as the script’s first argument if needed.

## Choreography

| Time | Action |
| --- | --- |
| 0–210 ms | Dim the field. A stepped wipe exposes a stationary diagonal panel from the ally’s left or the rival’s right. A rising sweep leads into a low impact. |
| 185–340 ms | The portrait rises through the top edge, overshoots and settles. The cry starts at 222 ms with a brief jolt. The lower rule clips the body. |
| 340–1,280 ms | The small Ultimate label and move title land together. A slow push, drifting sparks and speed lines maintain movement during the reading beat. |
| 1,280–1,520 ms | The trailing edge erases the panel in the direction of the initial wipe. The arena brightens. |
| 1,520–3,020 ms | The live board component gets the fixture move event. Its existing 420 ms approach, 760 ms tile effect and 320 ms return run with the configured move sound. |

**Reduce motion** holds the still illustration for 1.1 seconds with the cry,
then returns to the board with the move sound. The study starts with the
browser’s motion preference. **Mute** applies to the entire sequence.

## Editable sources and scope

- [examples.js](examples.js) supplies arena fixtures, portrait framing and
  palettes. The three Pokémon use stills from [Pokestar’s sprite folder](../../../media/images/sprites/).
  Maxie’s Groudon uses a Fire palette for Magma Impact, Archie’s Kyogre uses Water
  for Aqua Impact, and Cynthia’s Garchomp uses Dragon for Cataclysmic Quake.
  The latter shows a Ground attack following a Dragon-colored panel.
- [cutin.js](cutin.js) owns the timing, cropping, motion and canvas layers.
  [lettering.js](lettering.js) draws the pixel glyphs needed by these examples.
  On narrow screens the two words stack. A general sprite crop and full glyph
  coverage would be needed for the full roster.
- [sweep.js](sweep.js) synthesizes the reveal cue. [study.jsx](study.jsx)
  uses the battle sound player, species cry mapping and move clips. The study
  starts at the ultimate and ends on the actor’s return. Turn announcements,
  music, damage and the live battle session are outside this preview.

## Review

Chrome playback checks covered both directions, the physical and special
approaches, occupied and empty tile effects, and return. The three poses fit
320, 390, 768 and 1,280 px widths. The upper border now runs behind the
portrait and the narrower phone band gives the head more clearance. Checks at
390 px also covered reduced motion, Escape and changing samples mid-play.
Listening to the captured browser mix for all three sequences confirmed that
the sweep and low hit lead into audible cries, with a pause before the attack.
Physical phone audio, music balance and live event delivery remain untested.
Design approval is pending.
