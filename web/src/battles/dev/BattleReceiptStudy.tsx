import { useMemo, useState } from "react";
import { ToastFeed, useToastQueue } from "../../components/ToastFeed";
import type { ToastNotice } from "../../components/ToastFeed";
import { BattleScreen } from "../BattleScreen";
import { battleCopy } from "../copy";
import type { BattleSession } from "../useBattleSession";
import { useBattlePlayback } from "../useBattlePlayback";
import { baseCatalog, own, rival } from "./baseBattleFixture";
import { makeBattleStory } from "./battleStories";
import "./battle-receipt-study.css";

const scenarioLabels = {
  saved: "Victory",
  failed: "Failed save",
  partial: "Partial save",
  empty: "No payout",
  pvp: "PvP defeat",
};
type Scenario = keyof typeof scenarioLabels;

const greatballs = { name: "Greatball", quantity: 2, icon: "great-ball.png" };

const noticesFor: Record<Scenario, ToastNotice[]> = {
  saved: [
    { id: "battle-grant", kind: "reward", title: "Battle rewards", rewards: [{ kind: "money", quantity: 360 }, greatballs] },
    { id: "typhlosion-level", kind: "levelUp", name: "Typhlosion", fromLevel: 26, toLevel: 27, sprite: baseCatalog.species["157"].sprite },
    { id: "lucario-level", kind: "levelUp", name: "Lucario", fromLevel: 25, toLevel: 26, sprite: baseCatalog.species["448"].sprite },
  ],
  failed: [{ id: "battle-failure", kind: "error", title: battleCopy.rewardsFailed }],
  partial: [{ id: "battle-failure", kind: "error", title: battleCopy.rewardsFailed }],
  empty: [],
  pvp: [{ id: "battle-grant", kind: "reward", title: "Battle rewards", rewards: [{ kind: "money", quantity: 180 }] }],
};
const questReward: ToastNotice = {
  id: "quest-grant", kind: "reward", title: "Rewards claimed", summary: "Catch Pokémon",
  rewards: [{ kind: "money", quantity: 200 }, { ...greatballs, quantity: 1 }],
};

const params = new URLSearchParams(window.location.search);
const selected = params.get("receipt");
const scenario = selected && Object.prototype.hasOwnProperty.call(scenarioLabels, selected) ? selected as Scenario : "saved";

function scenarioHref(value: Scenario) {
  const query = new URLSearchParams({ previewBattle: "1", story: "receipt", receipt: value });
  return `${window.location.pathname}?${query}`;
}

function fixtureBattle(finished: boolean) {
  const { battle } = makeBattleStory(finished ? "completed" : "ready");
  const lost = scenario === "empty" || scenario === "pvp";
  battle.isMyTurn = false;
  battle.availableActions = { canSkip: false, moves: [] };
  battle.mode.type = scenario === "pvp" ? "PvP" : "Trainer battle";
  battle.view.turn = 9;
  battle.view.weather = { duration: 0 };
  battle.view.teams[own].displayName = "You";
  battle.view.teams[rival].displayName = scenario === "pvp" ? "Morgan" : "Blue";
  if (finished && lost) {
    battle.view.winner = rival;
    for (const pokemon of Object.values(battle.view.pokemon)) {
      pokemon.isFainted = pokemon.teamName === own;
      pokemon.hp = pokemon.isFainted ? 0 : Math.ceil(pokemon.maxHp * .4);
    }
  }
  return battle;
}

export function BattleReceiptStudy() {
  const playback = useBattlePlayback(baseCatalog);
  const [finished, setFinished] = useState(params.get("finished") === "1");
  const { notices, enqueue, dismiss } = useToastQueue();
  const [inspectedPokemonId, inspectPokemon] = useState<string | null>(null);
  const battle = useMemo(() => fixtureBattle(finished), [finished]);

  function finishBattle() {
    window.history.replaceState(null, "", `${scenarioHref(scenario)}&finished=1`);
    setFinished(true);
    enqueue(noticesFor[scenario]);
  }

  const session: BattleSession = {
    battle, loading: false, busy: false, error: null, notice: null,
    selectedMoveId: null, inspectedPokemonId, playing: playback.playing, history: [],
    skipPlayback: playback.skipPlayback, waitingForArt: playback.waitingForArt, reducedMotion: playback.reducedMotion,
    refresh: async () => {}, selectMove: () => {}, inspectPokemon,
    targetPokemon: () => {}, skipTurn: () => {},
  };

  return <div className="receipt-study-page">
    <header className="receipt-study-controls" aria-label="Design study controls">
      <div><strong>Battle reward notifications</strong><small>Simulated results</small></div>
      <nav aria-label="Battle scenarios">
        {(Object.entries(scenarioLabels) as [Scenario, string][]).map(([value, label]) =>
          <a className="ui-button ui-button--small" key={value} href={scenarioHref(value)}
            aria-current={scenario === value ? "page" : undefined}>{label}</a>)}
      </nav>
      <div>
        {finished ? <a className="ui-button" href={scenarioHref(scenario)}>Reset battle</a> :
          <button type="button" className="primary-button" onClick={finishBattle}>Finish battle</button>}
        <button type="button" className="ui-button" disabled={notices.some(notice => notice.id === questReward.id)}
          onClick={() => enqueue([questReward])}>Claim sample quest</button>
      </div>
    </header>
    <BattleScreen catalog={baseCatalog} session={session} />
    <ToastFeed notices={notices} dismiss={dismiss} />
  </div>;
}
