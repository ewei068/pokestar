# Web client

When changing a web screen, its CSS, or a development story, read
[`docs/web-ui-style-guide.md`](../docs/web-ui-style-guide.md). It defines the
current visual direction, interaction rules, and review scenarios for Pokestar.

For interface copy, battle narration or error wording, read its
[Copy voice](../docs/web-ui-style-guide.md#copy-voice) section and linked approved
review before editing. It owns the author's voice and copy source boundaries.

For battlefield layout, floating HUDs, sprite anchoring or event labels, also
read [`docs/arena-design-guide.md`](../docs/arena-design-guide.md).

When creating or promoting battle tile VFX, read
[`docs/battle-vfx-guide.md`](../docs/battle-vfx-guide.md) for the art,
timing, variation, and review workflow.

## Design review

For new UI, group related interactions into one editable study. Check desktop
and phone layouts, including pending and failure states. Present one path to
try and obtain design sign-off before production UI. Apply clear feedback
across the batch and continue authorized implementation without a plan approval
step. Reopen only material departures or unresolved product decisions.

## Ownership and evidence

- Keep authoritative rules on the server. Feature code coordinates data,
  navigation and mutations. Put reusable timing, retries and cache lifetimes
  in the appropriate hook, session or data layer. Panels render state and
  emit intent through callbacks. Local focus and disclosure state belong
  with the view. Avoid empty wrappers.
  Test behavior at the boundary that owns it.
- The battle session owns server communication and action timing. Development
  stories render production components with fixtures outside the production bundle.
- Before presenting a [design batch](#design-review),
  exercise it yourself. For motion, watch the complete sequence at actual size,
  including skip, interruption and reduced motion where applicable. For sound,
  listen in context for timing, balance, overlap and repetition, and check mute.
  See [battle audio](../docs/battle-audio.md) and [move timing](../docs/battle-move-audio-guide.md).
  Retain editable sources and settings. Identify any unobserved playback or
  device behavior separately from verified results.
