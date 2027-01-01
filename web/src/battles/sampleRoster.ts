import type { PokemonView } from "./types";

export const own = "Star Team";
export const rival = "Rival Team";
const sprite = (id: string) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const speciesRows: [string, string, string, string?][] = [
  ["157", "Typhlosion", "fire"], ["448", "Lucario", "fighting", "steel"],
  ["149", "Dragonite", "dragon", "flying"], ["282", "Gardevoir", "psychic", "fairy"],
  ["131", "Lapras", "water", "ice"], ["197", "Umbreon", "dark"],
  ["94", "Gengar", "ghost", "poison"], ["59", "Arcanine", "fire"],
  ["248", "Tyranitar", "rock", "dark"], ["407", "Roserade", "grass", "poison"],
  ["350", "Milotic", "water"], ["143", "Snorlax", "normal"],
];
export const sampleSpecies = Object.fromEntries(speciesRows.map(([id, name, first, second]) => [id,
    { name, type: [first, second].filter((type): type is string => !!type), sprite: sprite(id), shinySprite: sprite(id) }]));

export const makePokemon = (id: string, teamName: string, position: number, hp: number,
  maxHp: number, readiness: number, extra: Partial<PokemonView> = {}): PokemonView => {
  const species = sampleSpecies[id];
  return { id: `${teamName}-${id}`, speciesId: id, name: species.name, shiny: false,
    hp, maxHp, level: 55, isFainted: hp === 0, combatReadiness: readiness,
    position, teamName, type1: species.type[0], type2: species.type[1], status: {}, effectIds: {}, ...extra };
};
