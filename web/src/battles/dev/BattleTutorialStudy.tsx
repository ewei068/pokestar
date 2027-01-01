import { useMemo, useState } from "react";
import { pageScroller } from "../../components/viewport";
import { SiteShell } from "../../navigation/SiteShell";
import { BattleScreen } from "../BattleScreen";
import { resetStudyTutorial } from "../useBattleTutorial";
import { useBattlePlayback } from "../useBattlePlayback";
import type { BattleSession } from "../useBattleSession";
import { makeBattleStory } from "./battleStories";
import "./battle-tutorial-study.css";

const seenKey = "pokestar:study:battle-tutorial:seen";
const scenarios = { ready: "Your turn", waiting: "Opponent’s turn", completed: "Battle over" };
type Scenario = keyof typeof scenarios;

export function BattleTutorialStudy() {
  const initial = new URLSearchParams(location.search).get("turn");
  const [scenario, setScenario] = useState<Scenario>(initial === "waiting" || initial === "completed" ? initial : "ready");
  const [iteration, setIteration] = useState(0);
  const [selectedMoveId, select] = useState<string | null>(null);
  const [inspectedPokemonId, inspect] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { battle, catalog, history } = useMemo(() => makeBattleStory(scenario), [scenario]);
  const playback = useBattlePlayback(catalog);
  function reset(next: Scenario, replay: boolean) {
    if (replay) resetStudyTutorial(seenKey);
    setScenario(next);
    setIteration(value => value + 1);
    inspect(null);
    select(null);
    setNotice(null);
    const url = new URL(location.href);
    url.searchParams.set("turn", next);
    window.history.replaceState(null, "", url);
    pageScroller().scrollTo(0, 0);
  }
  const session: BattleSession = {
    battle, selectedMoveId, inspectedPokemonId, loading: false, busy: false, error: null, notice,
    playing: playback.playing, waitingForArt: playback.waitingForArt, reducedMotion: playback.reducedMotion,
    skipPlayback: playback.skipPlayback, skipTurn() {}, refresh: async () => {},
    history: history.map((text, index) => ({ id: String(index), revision: battle.revision, turn: battle.view.turn, text })),
    selectMove: select, inspectPokemon: inspect,
    targetPokemon(id) {
      setNotice(`Preview · ${catalog.moves[selectedMoveId!].name} on ${battle.view.pokemon[id].name}`);
      select(null);
    },
  };
  return <div className="battle-tutorial-study">
    <SiteShell resources={<div className="trainer-resources battle-study-tools">
      <span>Study</span>
      <select aria-label="Battle state" value={scenario} onChange={event => reset(event.target.value as Scenario, false)}>
        {Object.entries(scenarios).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
      <button type="button" className="ui-button ui-button--small" onClick={() => reset(scenario, true)}>Replay tutorial</button>
    </div>}>
      <BattleScreen key={iteration} catalog={catalog} session={session} tutorialKey={seenKey} />
    </SiteShell>
  </div>;
}
