import { baseBattle, baseCatalog, own, rival } from '@web/battles/dev/baseBattleFixture';
import { storyFootprint } from '@web/battles/dev/storyFootprint';
import { soundConfig } from '@web/battles/audio/soundConfig';
import groudon from '@sprites/magma-groudon.png';
import kyogre from '@sprites/aqua-kyogre.png';
import garchomp from '@sprites/cynthia-garchomp.png';
import camerupt from '@sprites/magma-camerupt.png';
import sharpedo from '@sprites/aqua-sharpedo.png';
import giratina from '@sprites/volo-giratina.png';
import lugia from '@sprites/shadow-lugia.png';
import snorlax from '@sprites/sleeping-snorlax.png';
import mewtwo from '@sprites/armored-mewtwo.png';
import sableye from '@sprites/billionaire-sableye.png';

// Reuse the board fixture's slots, levels and meters with Pokestar's local art.
const lineup = [
  ['323-1', 'Camerupt', camerupt, 'fire', 'ground'],
  ['383-1', 'Groudon', groudon, 'ground', 'fire'],
  ['445-1', 'Garchomp', garchomp, 'dragon', 'ground'],
  ['143-1', 'Snorlax', snorlax, 'normal'],
  ['150-1', 'Mewtwo', mewtwo, 'psychic', 'steel'],
  ['319-2', 'Sharpedo', sharpedo, 'water', 'dark'],
  ['382-1', 'Kyogre', kyogre, 'water', 'dark'],
  ['249-1', 'Lugia', lugia, 'ghost', 'flying'],
  ['487-1', 'Giratina', giratina, 'ghost', 'dragon'],
  ['302-1', 'Sableye', sableye, 'normal', 'ghost'],
];

export const catalog = structuredClone(baseCatalog);
const view = structuredClone(baseBattle.view);
const members = Object.values(view.pokemon);
view.teams[own].displayName = 'You';
view.teams[rival].displayName = 'Archie';
view.pokemon = {};
lineup.forEach(([id, name, sprite, type1, type2], index) => {
  const slot = members[index < 5 ? index : index + 1];
  catalog.species[id] = { name, type: [type1, type2].filter(Boolean), sprite, shinySprite: sprite };
  view.pokemon[id] = { ...slot, id, speciesId: id, name, type1, type2,
    position: [1, 2, 3, 6, 7][index % 5], status: {}, effectIds: {}, combatReadiness: 82 - index * 5 };
});

const moves = [
  { id: 'm619-1', name: 'Magma Impact', actor: '383-1', target: '382-1',
    kind: 'physical', type: 'fire', palette: ['#200f2b', '#6d1734', '#cb2632', '#ff631e', '#ffbf36', '#fff3ab'],
    // Horizontal size and top framing are art direction for these three portraits.
    framing: { width: .475, top: .10, center: .175 } },
  { id: 'm618-1', name: 'Aqua Impact', actor: '382-1', target: '383-1',
    kind: 'special', type: 'water', palette: ['#0e1138', '#22226a', '#1554c8', '#129cf0', '#45f4ff', '#edffff'],
    framing: { width: .65, top: .224, center: .205 } },
  { id: 'm89-1', name: 'Cataclysmic Quake', actor: '445-1', target: '382-1',
    kind: 'physical', type: 'ground', palette: ['#160f30', '#321875', '#6631c7', '#a464ff', '#f5a9ff', '#fff1c1'],
    framing: { width: .50, top: .04, center: .164 } },
];

export const examples = moves.map(move => {
  const pokemon = view.pokemon[move.actor];
  const ally = pokemon.teamName === own;
  const footprint = storyFootprint(view, move.target, 'All');
  // Square centered on front slot 2 reaches positions 1–3 and 5–7.
  const tiles = footprint.patternTiles.filter(tile => move.type !== 'ground' || tile.position % 4);
  const event = {
    type: 'moveStarted', sequence: 1, pokemonId: move.actor, moveId: move.id,
    moveType: move.type, damageType: move.kind === 'physical' ? 'Physical' : 'Special',
    primaryTargetId: move.target, patternTiles: tiles,
    targetIds: footprint.affectedPokemonIds.filter(id => tiles.some(tile => tile.position === view.pokemon[id].position)),
  };
  return { ...move, ally, pokemon, event, sprite: catalog.species[move.actor].sprite,
    view: { ...view, activePokemonId: move.actor, pokemon: { ...view.pokemon,
      [move.actor]: { ...pokemon, combatReadiness: 100 } } },
    cry: soundConfig.cry(move.actor), attack: soundConfig.moves[move.type][move.kind] };
});
export const ownTeamNames = [own];
