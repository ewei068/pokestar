const { backpackItems, backpackCategories, backpackItemConfig } = require("../config/backpackConfig");
const { bannerConfig, bannerTypes, pokeballConfig, MAX_PITY } = require("../config/gachaConfig");
const { pokemonConfig, rarityBins } = require("../config/pokemonConfig");
const { jirachiMythicConfig } = require("../config/mythicConfig");
const { getTrainer } = require("./trainer");
const { BASE_SHINY_CHANCE, usePokeball } = require("./gacha");

class CatchError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} status
   */
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

/** @typedef {{pokeballId: string, bannerIndex: number, quantity: number, version?: string}} CatchSelection */
const bannerKinds = {
  [bannerTypes.STANDARD]: "Standard",
  [bannerTypes.ROTATING]: "Daily rotation",
  [bannerTypes.SPECIAL]: "Event",
};

/** @param {Trainer} trainer */
const shinyDenominator = (trainer) => trainer.hasJirachi
  ? Math.floor(BASE_SHINY_CHANCE / jirachiMythicConfig.shinyChanceMultiplier)
  : BASE_SHINY_CHANCE;

/** @param {string} id */
const preview = (id) => {
  const p = pokemonConfig[id];
  return { id, name: p.name, rarity: p.rarity, spriteUrl: p.sprite };
};

/** @param {number} index */
const bannerSnapshot = (index) => {
  const banner = bannerConfig[index];
  const rates = banner.rateUp() || {};
  const version = JSON.stringify([banner.name, banner.bannerType, rates]);
  const name = banner.name.replace(/^\[EVENT\] /, "");
  return { banner, rates, version, name };
};

/** @param {Trainer} trainer */
const catchCatalog = (trainer) => {
  const banners = bannerConfig.map((_, index) => {
    const { banner, rates, version, name } = bannerSnapshot(index);
    const featured = Object.values(rates).flat();
    return {
      index, version, name, kind: bannerKinds[banner.bannerType],
      description: banner.description.replace(/ For more information, use `\/events`\./, ""),
      image: banner.image || null, pity: trainer.banners?.[banner.bannerType]?.pity || 0,
      featured: featured.map(preview),
      preview: (featured.length ? featured : ["6", "9", "3", "25"]).slice(0, 3).map(preview),
      pools: Object.entries(rarityBins).filter(([rarity]) =>
        Object.values(pokeballConfig).some(ball => ball.chances[rarity] > 0))
        .map(([rarity, ids]) => {
          const rateUp = rates[rarity] || [];
          return { rarity, featured: rateUp, regular: ids.filter(id => !rateUp.includes(id)) };
        }),
    };
  });
  const speciesIds = new Set(banners.flatMap(banner =>
    banner.pools.flatMap(pool => [...pool.featured, ...pool.regular])));
  return {
    banners,
    balls: Object.entries(pokeballConfig).map(([id, config]) => ({
      id, name: backpackItemConfig[id].name, icon: "icon" in backpackItemConfig[id] ? String(backpackItemConfig[id].icon) : null,
      owned: trainer.backpack?.[backpackCategories.POKEBALLS]?.[id] || 0,
      odds: Object.entries(config.chances).map(([rarity, chance]) => ({ rarity, chance })),
      pity: config.pity,
    })),
    maxPity: MAX_PITY, beginnerRolls: trainer.beginnerRolls || 0,
    beginnerBallId: backpackItems.POKEBALL, shinyDenominator: shinyDenominator(trainer),
    hasJirachi: Boolean(trainer.hasJirachi),
    pokemon: Object.fromEntries([...speciesIds].map(id => [id, preview(id)])),
  };
};

// Reserve the user before the first await so concurrent tabs cannot both spend.
const runningUsers = new Set();

/**
 * @param {string} userId
 * @param {CatchSelection} selection
 */
const catchPokemon = async (userId, selection) => {
  const { pokeballId, bannerIndex, quantity } = selection;
  if (runningUsers.has(userId)) throw new CatchError("catch_pending", "A catch is still in progress.", 409);

  if (!Object.prototype.hasOwnProperty.call(pokeballConfig, pokeballId)
    || !Number.isInteger(bannerIndex) || !bannerConfig[bannerIndex]
    || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new CatchError("invalid_catch", "Choose a banner, a ball, and a quantity from 1 to 10.");
  }
  const { name: bannerName, version } = bannerSnapshot(bannerIndex);
  if (selection.version !== version) {
    throw new CatchError("banner_changed", "This banner has rotated. Review the new Pokémon before catching.", 409);
  }

  runningUsers.add(userId);
  try {
    const { data: trainer } = await getTrainer({ id: userId }, false);
    if (!trainer) throw new CatchError("trainer_unavailable", "Your trainer is unavailable.", 503);
    const result = await usePokeball(trainer, pokeballId, bannerIndex, quantity);
    if (!result.data) {
      const reason = String(result.err || "");
      let rejection;
      if (reason.startsWith("Not enough Pokeballs")) rejection = "not_enough_balls";
      if (reason.startsWith("Max pokemon reached")) rejection = "collection_full";
      if (!rejection) throw new CatchError("catch_unconfirmed", "Check your collection before trying again.", 409);
      throw new CatchError(rejection, reason, 409);
    }
    return { bannerName, pokemons: result.data.pokemons };
  } finally {
    runningUsers.delete(userId);
  }
};

module.exports = { catchCatalog, catchPokemon, CatchError };
