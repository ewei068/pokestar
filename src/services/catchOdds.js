const { pokemonRollRules, pokeballConfig } = require("../config/gachaConfig");
const { backpackItems } = require("../config/backpackConfig");
const { rarities } = require("../config/pokemonConfig");

const { ivCount, maxIv, legendaryPerfectIvs, productionShinyDenominator } = pokemonRollRules;
const standardRates = pokeballConfig[backpackItems.POKEBALL].chances;

/** @param {number} rolls */
const buildIvTails = (rolls) => {
  let counts = [1];
  for (let roll = 0; roll < rolls; roll += 1) {
    const next = Array(counts.length + maxIv).fill(0);
    counts.forEach((count, sum) => {
      for (let iv = 0; iv <= maxIv; iv += 1) next[sum + iv] += count;
    });
    counts = next;
  }
  let tail = 0;
  const outcomes = (maxIv + 1) ** rolls;
  const probabilities = Array(counts.length);
  for (let sum = counts.length - 1; sum >= 0; sum -= 1) {
    tail += counts[sum];
    probabilities[sum] = tail / outcomes;
  }
  return probabilities;
};

const regularTails = buildIvTails(ivCount);
const legendaryTails = buildIvTails(ivCount - legendaryPerfectIvs);

/**
 * Fixed reference odds of this rarity, at least this strong an IV total, and
 * this shiny status. This display estimate excludes species and draw modifiers.
 * @param {{rarity: string, shiny: boolean, ivs: number[]}} pokemon
 * @returns {number | null}
 */
const baseCatchOddsDenominator = ({ rarity, shiny, ivs }) => {
  const rarityChance = standardRates[rarity];
  if (typeof rarityChance !== "number" || rarityChance <= 0 || ivs.length !== ivCount ||
    ivs.some(iv => !Number.isInteger(iv) || iv < 0 || iv > maxIv)) return null;
  const sum = ivs.reduce((total, iv) => total + iv, 0);
  const tail = rarity === rarities.LEGENDARY
    ? legendaryTails[Math.max(0, sum - legendaryPerfectIvs * maxIv)]
    : regularTails[sum];
  const shinyChance = (shiny ? 1 : productionShinyDenominator - 1) / productionShinyDenominator;
  return 1 / (rarityChance * tail * shinyChance);
};

module.exports = { baseCatchOddsDenominator };
