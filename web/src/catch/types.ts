import type { PokemonDetail } from "../player/types";

export type CatchArt = { id: string; name: string; rarity: string; spriteUrl: string | null };
export type CatchBanner = {
  index: number; version: string; name: string; kind: string; description: string;
  image: string | null; pity: number; featured: CatchArt[]; preview: CatchArt[];
  pools: { rarity: string; featured: string[]; regular: string[] }[];
};
export type CatchBall = {
  id: string; name: string; icon: string | null; owned: number; pity: number;
  odds: { rarity: string; chance: number }[];
};
export type CatchCatalog = {
  banners: CatchBanner[]; balls: CatchBall[]; pokemon: Record<string, CatchArt>;
  maxPity: number; beginnerRolls: number; beginnerBallId: string;
  shinyDenominator: number; hasJirachi: boolean;
};
export type CatchCommand = {
  requestId: string; bannerIndex: number; version: string; pokeballId: string; quantity: number;
};
export type CaughtPokemon = PokemonDetail & { baseOddsDenominator: number | null };
export type CatchReceipt = { bannerName: string; pokemons: CaughtPokemon[] };
