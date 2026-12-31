import { baseBattle, baseCatalog, makePokemon, own, rival } from "../../battles/dev/baseBattleFixture";
import { applyEventView } from "../../battles/results/events";
import type { BattleCatalog, BattleEvent, BattleResponse } from "../../battles/types";

// Three alternate takes of one turn. Fixed opponent and outcomes, no battle session.
const roster = [
  makePokemon("157", own, 2, 168, 204, 100), makePokemon("448", own, 4, 126, 180, 72),
  makePokemon("149", own, 5, 190, 220, 61), makePokemon("282", own, 7, 151, 190, 46),
  makePokemon("131", own, 10, 182, 205, 35), makePokemon("197", own, 12, 176, 188, 28),
  makePokemon("94", rival, 1, 145, 175, 89), makePokemon("143", rival, 2, 255, 301, 70),
  makePokemon("248", rival, 4, 224, 244, 59), makePokemon("407", rival, 6, 141, 160, 54),
  makePokemon("350", rival, 10, 178, 220, 42), makePokemon("59", rival, 11, 176, 202, 78),
];
export const opening: BattleResponse = {
  ...baseBattle, found: true, stateId: "home", updates: [],
  view: { ...baseBattle.view, pokemon: Object.fromEntries(roster.map(mon => [mon.id, mon])),
    teams: { [own]: { rows: 3, cols: 4, displayName: "You" }, [rival]: { rows: 3, cols: 4, displayName: "Rival" } } },
};
export const catalog: BattleCatalog = {
  ...baseCatalog, moves: {
    m52: { ...baseCatalog.moves.flamethrower, name: "Ember", tier: "Basic", power: 50 },
    m53: { ...baseCatalog.moves.flamethrower, tier: "Power", power: 65, targetPattern: "Column" },
    m284: { ...baseCatalog.moves.eruption, tier: "Ultimate", accuracy: 90, targetPattern: "Row" },
  },
};

function take(moveId: string, label: string, result: string, positions: number[], damage: number[]) {
  const targets = roster.filter(mon => mon.teamName === rival && positions.includes(mon.position));
  const patternTiles = positions.map(position => ({ teamName: rival, position }));
  const primaryTargetId = rival + "-143";
  const targetIds = targets.map(mon => mon.id);
  const events: BattleEvent[] = [
    { type: "moveStarted", sequence: 0, pokemonId: opening.view.activePokemonId!, moveId,
      primaryTargetId, targetIds, patternTiles },
    ...targets.map((mon, i) => ({ type: "hpChanged", sequence: i + 1, pokemonId: mon.id,
      previousHp: mon.hp, hp: mon.hp - damage[i], amount: -damage[i] })),
  ];
  const revision = opening.revision + 1;
  const response: BattleResponse = { ...opening, revision, stateId: moveId, view: events.reduce(applyEventView, opening.view),
    updates: [{ revision, action: { action: "useMove", moveId, targetPokemonId: primaryTargetId }, events, log: [] }] };
  return { moveId, name: catalog.moves[moveId].name, label, result, positions, patternTiles, targetIds, primaryTargetId, response };
}

export const takes = [
  take("m52", "One target", "Ember hit only Snorlax!", [2], [44]),
  take("m53", "One column", "All 3 in Snorlax’s column were hit!", [2, 6, 10], [58, 117, 28]),
  take("m284", "Front row", "All 3 in the front row were hit!", [1, 2, 3, 4], [126, 94, 51]),
];
