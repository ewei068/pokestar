const { collectionNames } = require("../config/databaseConfig");
const { backpackItems, backpackCategories, backpackItemConfig } = require("../config/backpackConfig");
const { bannerConfig, bannerTypes, pokeballConfig, MAX_PITY } = require("../config/gachaConfig");
const { pokemonConfig, rarityBins } = require("../config/pokemonConfig");
const { jirachiMythicConfig } = require("../config/mythicConfig");
const { getCollection } = require("../database/mongoHandler");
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
/**
 * @typedef {object} CatchReceipt
 * @property {string} _id
 * @property {CatchSelection} selection
 * @property {string} bannerName
 * @property {WithId<Pokemon>[]=} pokemons
 * @property {string=} rejection
 * @property {Date} createdAt
 */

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

// Web runs in the bot's single HTTP process. The durable request ID also
// prevents a retry from running the spend after a restart.
const runningUsers = new Set();

/**
 * @param {CatchReceipt} receipt
 * @param {CatchSelection} selection
 * @param {boolean} running
 */
const readReceipt = (receipt, selection, running) => {
  const saved = receipt.selection;
  if (saved.pokeballId !== selection.pokeballId || saved.bannerIndex !== selection.bannerIndex
    || saved.quantity !== selection.quantity || saved.version !== selection.version) {
    throw new CatchError("catch_id_conflict", "This catch has a different selection.", 409);
  }
  if (receipt.pokemons) return { bannerName: receipt.bannerName, pokemons: receipt.pokemons };
  if (receipt.rejection) throw new CatchError(receipt.rejection, "This catch was rejected.", 409);
  if (running) throw new CatchError("catch_pending", "This catch is still in progress.", 409);
  throw new CatchError("catch_unconfirmed", "Check your collection before trying again.", 409);
};

/**
 * Reuse Discord's catch and save a receipt when it returns. The request marker
 * keeps a retry from spending again if the legacy write sequence is interrupted.
 * @param {string} userId
 * @param {string} requestId
 * @param {CatchSelection} selection
 */
const catchPokemon = async (userId, requestId, selection) => {
  const { pokeballId, bannerIndex, quantity } = selection;
  const receipts = /** @type {import("mongodb").Collection<CatchReceipt>} */ (
    /** @type {unknown} */ (await getCollection(collectionNames.CATCH_RECEIPTS))
  );
  const id = `${userId}:${requestId}`;
  const previous = await receipts.findOne({ _id: id });
  if (previous) return readReceipt(previous, selection, runningUsers.has(userId));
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
    try {
      await receipts.insertOne({ _id: id, selection, bannerName, createdAt: new Date() });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const saved = await receipts.findOne({ _id: id });
      if (!saved) throw error;
      return readReceipt(saved, selection, false);
    }
    const result = await usePokeball(trainer, pokeballId, bannerIndex, quantity);
    if (!result.data) {
      const reason = String(result.err || "");
      let rejection;
      if (reason.startsWith("Not enough Pokeballs")) rejection = "not_enough_balls";
      if (reason.startsWith("Max pokemon reached")) rejection = "collection_full";
      if (!rejection) throw new CatchError("catch_unconfirmed", "Check your collection before trying again.", 409);
      await receipts.updateOne({ _id: id }, { $set: { rejection } });
      throw new CatchError(rejection, reason, 409);
    }
    const { pokemons } = result.data;
    await receipts.updateOne({ _id: id }, { $set: { pokemons } });
    return { bannerName, pokemons };
  } finally {
    runningUsers.delete(userId);
  }
};

module.exports = { catchCatalog, catchPokemon, CatchError };
