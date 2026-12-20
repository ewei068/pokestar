import type { PokemonDetail } from "../player/types";
import type { CatchArt, CatchBall, CatchBanner } from "./types";

export const landingIndex = 28;
const reelLength = 34;

export function buildReel(banner: CatchBanner, ball: CatchBall, art: Record<string, CatchArt>,
  winner: Pick<PokemonDetail, "speciesId" | "name" | "rarity" | "spriteUrl">, random = Math.random) {
  const landed = art[winner.speciesId] ?? { ...winner, id: winner.speciesId };
  const pick = <T,>(values: readonly T[]): T => values[Math.floor(random() * values.length)];
  const groups = banner.pools.flatMap(pool => {
    const chance = ball.odds.find(odds => odds.rarity === pool.rarity)?.chance || 0;
    const getArt = (ids: string[]) => ids.map(id => art[id]).filter(Boolean);
    const featured = getArt(pool.featured);
    const regular = getArt(pool.regular);
    return chance && (featured.length || regular.length) ? [{ weight: Math.sqrt(chance), featured, regular }] : [];
  });
  const sampleGroup = ({ featured, regular }: typeof groups[number]) =>
    pick(featured.length && (!regular.length || random() < 0.5) ? featured : regular);

  // Give every eligible rarity screen time. The reel is a visual sample while
  // the server still rolls using the ball's exact odds and guarantees.
  const total = groups.reduce((sum, group) => sum + group.weight, 0);
  const tiles = Array.from({ length: reelLength }, () => {
    if (!groups.length) return landed;
    let remaining = random() * total;
    const group = groups.find(candidate => (remaining -= candidate.weight) < 0) ?? groups[groups.length - 1];
    return sampleGroup(group);
  });
  const examples = groups.flatMap(group => [
    ...(group.featured.length ? [pick(group.featured)] : []),
    ...(group.regular.length ? [pick(group.regular)] : []),
  ]);
  // Spread the examples through the approach to the landing tile.
  examples.forEach((pokemon, i) => {
    tiles[Math.floor((i + 0.5) * (landingIndex - 2) / examples.length)] = pokemon;
  });

  // Let other catches of the same rarity pass the marker near the end, so
  // a rare winner isn't the first obvious standout in the reel.
  const peers = groups.flatMap(group => [...group.featured, ...group.regular])
    .filter(pokemon => pokemon.rarity === landed.rarity && pokemon.id !== landed.id);
  if (peers.length) {
    const near = pick(peers);
    tiles[landingIndex - 2] = near;
    const others = peers.filter(pokemon => pokemon.id !== near.id);
    if (others.length) tiles[landingIndex + 2] = pick(others);
  }
  tiles[landingIndex] = landed;
  return tiles;
}
