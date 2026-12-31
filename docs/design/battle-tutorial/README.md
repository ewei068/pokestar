# First battle walkthrough

[Open the study](http://localhost:5173/?previewBattle=1&story=tutorial) for
[#276](https://github.com/ewei068/pokestar/issues/276). Run the web development
server from the primary checkout with Node 24 and `npm run dev:web`.
The study uses the web battle screen with a local fixture. Actions and
confirmation stay in the preview. The production game and the
[main tutorial](../tutorial-quests/README.md) have separate progress.

## Try the first turn

1. Look for your team on the left or below the opponent on a phone. Choose
   **Next** to see the opposition, then **Next** again to find the moves.
2. Pick a move. Compare the details in **Inspect** with the highlighted
   targets. **Next** points to the field.
3. Choose a highlighted Pokémon. A mouse click or keyboard activation acts
   immediately. On touch, review the pattern and tap the same Pokémon again
   or press **Confirm**. The walkthrough ends at target selection.

Try choosing a move as soon as you see your team. The walkthrough jumps
straight to Inspect. **Skip** ends guidance immediately. The first visible
cue marks the browser as having seen the walkthrough, even if you leave
midway. Scroll to the top for **Replay tutorial**. Use **Battle state** in the
same header to try an opponent's turn or a finished battle. On a fresh visit
you can [start on the opponent's turn](http://localhost:5173/?previewBattle=1&story=tutorial&turn=waiting)
and switch to **Your turn** to see the first cue appear.

Compare **Flamethrower** with **Eruption** to see a single target and an area
of effect. **Sunny Day** points back to the active Pokémon. On a short phone,
the study scrolls to the relevant part of the field. You can scroll to see
the rest of the board.

## Implementation

- Wait for a playable turn. An opponent's turn, playback, a finished battle
  or a turn with no usable move should leave the first opportunity available.
- Record the first visible pointer or highlight once per browser. Keep the
  current walkthrough in memory through the next steps. Reloading or entering
  another battle after that first cue starts ordinary play.
- Follow the player's input. Cancel returns to choosing a move. An early
  target selection ends guidance. Inspection and targeting depend on the
  chosen move, including moves that affect allies or the user.
- Keep battle availability, action timing, rewards and quest progress under
  their existing owners. The walkthrough observes the screen and the player's
  choices. It never submits a move on its own.

## Review checks

Chrome and WebKit completed all five steps at 320 × 568, 390 × 844,
768 × 1024, 1,024 × 600 and 1,280 × 800. Checks included keyboard activation,
touch confirmation, immediate Skip, early selection, Cancel, self-targeting,
waiting for a turn and reloading after the first cue. The preview sent no API
requests during the walkthrough. The web build and all 265 client tests passed.
The study and battle page share the same callout, steps and positioning. The
study uses its own marker so replaying it leaves the live preference alone.
The Inspect panel keeps the chosen move visible during the explanation, even
when the pointer passes over a Pokémon. The target cue explains reach and
area of effect.

The normal battle route passed Chrome and WebKit checks with simulated HTTP
responses at 320 × 568, 390 × 844 and 1,280 × 800. Waiting, completed and
skip-only turns left the marker unset. Choosing Quick Attack showed its stats.
Touch submitted one action after Confirm. Mouse selection submitted one action
directly. Reloading and entering another battle left guidance off. The main
tutorial still supported Cancel and Dismiss. Short landscape checks covered
568 × 320 and 640 × 360. Physical devices and real battle timing remain open.
