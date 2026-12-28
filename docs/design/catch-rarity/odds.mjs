// Standard Pokeball rarity probabilities and the production shiny rate.
export const rarityChance = { Common: .70, Rare: .25, Epic: .04, Legendary: .01 };
const shinyChance = 1 / 1024;

function ivCounts(rolled) {
  let counts = [1];
  for (let i = 0; i < rolled; i++) {
    const next = Array(counts.length + 31).fill(0);
    counts.forEach((count, sum) => {
      for (let iv = 0; iv <= 31; iv++) next[sum + iv] += count;
    });
    counts = next;
  }
  return counts;
}
const counts = { 3: ivCounts(3), 6: ivCounts(6) };

export const ivTotal = pokemon => pokemon.ivs.reduce((a, b) => a + b, 0);
export const ivLabel = pokemon => `IV ${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(ivTotal(pokemon) / 186 * 100)}%`;

export function ivTail(total, rarity) {
  const fixed = rarity === "Legendary" ? 3 : 0;
  const rolled = 6 - fixed;
  return counts[rolled].slice(Math.max(0, total - 31 * fixed)).reduce((a, b) => a + b, 0) / 32 ** rolled;
}

export function baseDenominator(pokemon) {
  return 1 / (rarityChance[pokemon.rarity] * ivTail(ivTotal(pokemon), pokemon.rarity) *
    (pokemon.shiny ? shinyChance : 1 - shinyChance));
}

export const formatOdds = denominator => new Intl.NumberFormat("en-US", {
  maximumFractionDigits: denominator < 10 ? 1 : 0,
}).format(denominator);
