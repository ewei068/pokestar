# Party presets study

Open [Party presets](http://127.0.0.1:61819/) and use the **Presets**
entry in Pokémon. Run `node docs/design/party-presets/serve.cjs` from the
repository root to start the study. The preview uses simulated formations,
writes, and responses.

## Rules the study carries forward

- Discord's [Party Load command](../../../src/commands/battle/partyLoad.js)
  swaps the entire active party with one of nine numbered presets. Each
  formation keeps its occupied positions and empty spaces. It can swap with
  an empty preset. An empty active party can be edited before a battle.
- The [current party editor](../../../web/src/collection/PartyView.tsx)
  uses a 3×4 formation with at most six Pokémon. Saved parties refer to the
  player's owned Pokémon; a preset is a formation, without copies of its
  members or their builds.
- A battle already underway uses the party captured when it started. The
  next battle validates the current active formation.
  [Durable battle records](../../durable-battle-records.md)

## Approved web behavior

- Open Presets from Your party. Choose a numbered slot to compare it
  with the active formation. On a phone, use View formation to expand the
  active party alongside the selected preset.
- **Load & swap** brings in the preset and stores the previous active
  formation in the same slot. Give an explicit confirmation before leaving
  the active party empty.
- **Save active party** copies the current formation into the selected
  slot while keeping it active. Confirm before replacing a saved formation.
  This copy action is a web shortcut. Discord saves a formation
  through the existing swap workflow.
- Preset previews use the normal formation styling. If loading uncovers
  missing, duplicate, or battle-ineligible Pokémon, show one error and keep
  both formations in place. A valid active party can replace the preset
  through Save. The legacy Discord load can report a missing member after
  writing the swap. The web action rejects invalid incoming formations before it changes either party.
- Keep both formations visible while a change is pending. After an edit
  elsewhere or a lost reply, refresh before offering another swap.
  Checking a result reads the two formations, since submitting a second swap
  could exchange them again. A failed save keeps the last confirmed formations.

## Implementation

In the [local app](http://localhost:5173/#pokemon), open Pokémon → Your party →
Presets. On a phone, open Party from the collection dock first. The
[fixture study](http://127.0.0.1:61819/#presets) remains available for trying
simulated failures without an account.

Reads project the active formation and all nine preset slots for the signed-in
trainer. Mutations compare both previewed formations and write only the active
party and selected preset as needed on the trainer document. The same update
works on standalone MongoDB. The [inherited writer limitation](../../technical-debt.md#older-trainer-snapshots-can-overwrite-newer-changes)
also applies to overlapping Discord commands.

## Try it in the study

1. Select preset 1 and use **Load & swap**. Both sets of numbered positions
   exchange places.
2. Select empty preset 2 and use **Save active party**. It fills with a copy.
3. Select preset 4 and choose **Load & swap** to see the plain load error.
   **Save active party** can replace it after confirmation.
4. Open **Design study** and select **Connection lost** before a swap.
   **Refresh parties** reveals the simulated result without swapping again.

## Verification

Chrome at 320px, 390px, 768px, and 1280px exercised the formation entry,
nine preset controls, exact swap and copy, a denied load and replacement of
preset 4, the empty-preset confirmation, and Escape and backdrop dismissal. It also
checked that pending, failed, stale, and lost-response scenarios keep the last
confirmed state until the appropriate response or refresh. The study loaded
its local sprites and made no game API requests. All 248 web tests and the
production build passed.

The original study used a fixed image-box offset. It rendered visible feet
up to 11.25 CSS pixels from their platform center. The revised study serves
the live editor's [placement module](../../../web/src/battles/arena/spriteLayout.ts)
and [party styles](../../../web/src/collection/collection.css) directly. A
browser check measured the bottom and horizontal center of the opaque
sprite pixels against the platform center. At the same four widths, both
the study and the real party editor with local fixture sprites stayed within
one CSS pixel.


## Implementation verification

Standalone MongoDB preserved occupied and empty positions through a web swap
and a Discord load back. The local check rejected concurrent repeated swaps and
presets with missing or duplicate members, replaced an invalid preset, and
swapped with a legacy empty slot. API tests verified account and origin checks.

Chrome exercised the actual client and local fixture API at 320px, 390px,
768px, and 1280px. The preview boards held their sprite anchors within one
CSS pixel. Browser checks covered the nine slots, saved selection on reload,
swap, copy, replacing an invalid preset, empty-party confirmation, backdrop
click, Escape, and return focus. Refocusing the browser tab picked up a
formation changed in another session. After the API committed a swap and the
response was dropped, leaving and reopening the screen preserved the refresh
action. Refresh recovered both formations through a read.

All 1,087 backend tests and 249 web tests passed, along with the production
web build. Backend type checking reported the same 461 pre-existing diagnostics.
