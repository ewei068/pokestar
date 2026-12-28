const { backpackItemConfig } = require("../config/backpackConfig");
const { collectionNames } = require("../config/databaseConfig");
const { dailyRewardChances } = require("../config/gachaConfig");
const { locations, locationConfig } = require("../config/locationConfig");
const { shopItems, shopItemConfig, shopCategories, shopCategoryConfig } = require("../config/shopConfig");
const { stageNames } = require("../config/stageConfig");
const { CELEBI_LEVEL } = require("../config/trainerConfig");
const { findAndUpdateDocument } = require("../database/mongoHandler");
const { trainerEventEnum } = require("../enums/gameEnums");
const { collectionCapacity } = require("../utils/collectionCapacity");
const { drawDiscrete } = require("../utils/gachaUtils");
const { trainingExp, getTrainingYield } = require("../utils/trainingUtils");
const { getFullUTCDate } = require("../utils/utils");
const { emitTrainerEventPure } = require("./game/gameEvent");
const { getTrainerFromId } = require("./trainer");
const { withOwnership, ReleaseError } = require("./pokemonRelease");
const { getAsyncContext, runWithContext } = require("./bot/asyncContext");

// map item id to location id
const itemIdToLocationId = {
  [shopItems.HOME]: locations.HOME,
  [shopItems.RESTAURANT]: locations.RESTAURANT,
  [shopItems.GYM]: locations.GYM,
  [shopItems.DOJO]: locations.DOJO,
  [shopItems.TEMPLE]: locations.TEMPLE,
  [shopItems.SCHOOL]: locations.SCHOOL,
  [shopItems.TRACK]: locations.TRACK,
  [shopItems.BERRY_BUSH]: locations.BERRY_BUSH,
  [shopItems.BERRY_FARM]: locations.BERRY_FARM,
  [shopItems.COMPUTER_LAB]: locations.COMPUTER_LAB,
  [shopItems.ILEX_SHRINE]: locations.ILEX_SHRINE,
};

/**
 * @param {Trainer} trainer
 * @param {ShopItemEnum} itemId
 */
const offer = (trainer, itemId) => {
  const item = shopItemConfig[itemId];
  const locationId = itemIdToLocationId[itemId];
  const tier = locationId ? trainer.locations?.[locationId] ?? 0 : 0;
  const used = trainer.purchasedShopItemsToday?.[itemId] ?? 0;
  const price = item.price[tier] ?? null;
  const remaining = item.limit ? item.limit - used : 1;
  const day = getFullUTCDate(new Date(trainer.lastCorrected));
  const version = JSON.stringify([day, price, tier, item.limit, remaining, trainer.money]);
  return { item, locationId, tier, price, remaining, day, version };
};

/**
 * @param {Trainer} trainer
 * @param {ShopItemEnum} itemId
 * @param {number} quantity
 */
const canBuyItem = (trainer, itemId, quantity) => {
  if (!Object.prototype.hasOwnProperty.call(shopItemConfig, itemId)) return { data: null, err: "Item does not exist." };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    return { data: null, err: "Choose a quantity from 1 to 10." };
  }
  const { locationId, price, remaining } = offer(trainer, itemId);
  if (locationId && quantity !== 1) return { data: null, err: "You can only purchase one location at a time." };
  if (price === null) return { data: null, err: "You have already purchased the maximum level for this location." };
  if (remaining <= 0) return { data: null, err: "You have reached the daily limit for this item." };
  if (quantity > remaining) return { data: null, err: `You can only purchase ${remaining} more of this item today.` };
  if (trainer.money < price * quantity) return { data: null, err: "You do not have enough money." };
  return { data: null, err: null };
};

/**
 * @param {Trainer} trainer
 * @param {LocationEnum} locationId
 * @param {number} tier
 */
const benefit = (trainer, locationId, tier) => {
  const preview = { ...trainer, locations: { [locationId]: tier } };
  if (locationId === locations.COMPUTER_LAB) return { capacity: collectionCapacity(preview) };
  const gain = getTrainingYield(preview, locationId);
  return gain ? { exp: trainingExp(trainer, gain.exp), evs: gain.evs } : null;
};

/** @param {Trainer} trainer */
const shopCatalog = (trainer) => {
  const supplies = [...shopCategoryConfig[shopCategories.GACHA].items, ...shopCategoryConfig[shopCategories.MATERIALS].items];
  const locationsList = shopCategoryConfig[shopCategories.LOCATIONS].items;
  const items = [...supplies, shopItems.COMPUTER_LAB, ...locationsList.filter(id => id !== shopItems.COMPUTER_LAB)]
    .map(id => {
      const { item, locationId, price, tier, remaining, version } = offer(trainer, id);
      const base = { id, name: item.name, price, version };
      if (!locationId) {
        const material = item.backpackItem;
        const config = material && backpackItemConfig[material];
        return {
          ...base, kind: "supply", limit: item.limit, remaining,
          ...(config ? { icon: config.icon, owned: trainer.backpack?.[config.category]?.[material] ?? 0 } : {
            name: "Random Poké Ball", icons: Object.keys(dailyRewardChances).map(key => backpackItemConfig[key].icon),
          }),
        };
      }
      const location = locationConfig[locationId];
      return {
        ...base, kind: "location", tier, maxTier: item.price.length,
        emoji: location.emoji.startsWith("<") ? null : location.emoji,
        current: benefit(trainer, locationId, tier),
        next: price === null ? null : benefit(trainer, locationId, tier + 1),
      };
    });
  return {
    items, money: trainer.money, level: trainer.level, hasCelebi: Boolean(trainer.hasCelebi),
    celebiLevel: CELEBI_LEVEL, unlimitedStorage: process.env.STAGE === stageNames.ALPHA,
    resetAt: (getFullUTCDate(new Date(trainer.lastCorrected)) + 1) * 86400000,
  };
};

/**
 * @param {ShopItemEnum} itemId
 * @param {number} quantity
 * @returns {FlattenedRewards}
 */
const rollSupplies = (itemId, quantity) => {
  const { backpackItem } = shopItemConfig[itemId];
  if (backpackItem) return { backpack: { [backpackItem]: quantity } };
  if (itemId !== shopItems.RANDOM_POKEBALL) return {};
  const backpack = {};
  for (const id of drawDiscrete(dailyRewardChances, quantity)) {
    backpack[id] = (backpack[id] || 0) + 1;
  }
  return { backpack };
};

/**
 * A single trainer write commits the spend, stock, quest effects and receipt.
 * Check the receipt first so even a retry after midnight returns the original draw.
 * @param {WithId<Trainer>} initial
 * @param {ShopItemEnum} itemId
 * @param {number} quantity
 * @param {ShopCommand=} command
 * @returns {Promise<{data?: WithId<Trainer>, receipt?: ShopReceipt, err?: string, code?: string}>}
 */
const purchase = async (initial, itemId, quantity, command) => {
  if (!Object.prototype.hasOwnProperty.call(shopItemConfig, itemId)) return { err: "Item does not exist.", code: "shop_unavailable" };
  const original = offer(initial, itemId);
  let trainer = initial;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const history = trainer.shopReceipts ?? [];
    if (command) {
      const saved = history.find(entry => entry.command?.requestId === command.requestId);
      if (saved) {
        const same = saved.command.itemId === itemId && saved.command.quantity === quantity
          && saved.command.version === command.version;
        return same ? { data: trainer, receipt: saved } : { code: "shop_id_conflict" };
      }
    }
    const { locationId, tier, price, day, version } = offer(trainer, itemId);
    if (command && (day !== getFullUTCDate() || version !== command.version)) return { code: "shop_changed" };
    if (tier !== original.tier || day !== original.day) {
      return { err: "The Shop changed. Check the price and try again.", code: "shop_changed" };
    }
    const { err } = canBuyItem(trainer, itemId, quantity);
    if (err) return { err, code: "shop_unavailable" };
    if (day === getFullUTCDate()) {
      const cost = price * quantity;
      const rewards = rollSupplies(itemId, quantity);
      const field = locationId ? `locations.${locationId}` : `purchasedShopItemsToday.${itemId}`;
      const previous = locationId ? trainer.locations[locationId] : trainer.purchasedShopItemsToday[itemId];
      const filter = {
        userId: trainer.userId, lastCorrected: trainer.lastCorrected,
        money: trainer.money, questData: trainer.questData, [field]: previous ?? { $exists: false },
        [`shopReceipts.${history.length}`]: { $exists: false },
      };
      const inc = { money: -cost, [field]: quantity };
      for (const [id, count] of Object.entries(rewards.backpack ?? {})) {
        inc[`backpack.${backpackItemConfig[id].category}.${id}`] = count;
      }
      const next = { ...trainer, questData: structuredClone(trainer.questData) };
      const eventName = trainerEventEnum.MADE_PURCHASE;
      const context = getAsyncContext();
      const attemptContext = { ...context };
      await runWithContext(() => emitTrainerEventPure(eventName, { eventName, trainer: next, itemId, quantity,
        level: locationId ? tier : undefined }), attemptContext);
      const receipt = { cost, rewards, ...(command && { command }) };
      if (day === getFullUTCDate()) {
        // Keep the debit outside the trade settlement window in the shared process.
        try {
          const changed = await withOwnership([trainer.userId], () => findAndUpdateDocument(collectionNames.USERS, filter, {
            $inc: inc, $set: { questData: next.questData }, $push: { shopReceipts: receipt },
          }, { upsert: false, returnDocument: "after" }));
          if (changed.value) {
            if (attemptContext.completedQuest) context.completedQuest = attemptContext.completedQuest;
            return { data: /** @type {WithId<Trainer>} */ (changed.value), receipt };
          }
        } catch (error) {
          if (!(error instanceof ReleaseError) || error.code !== "ownership_busy") throw error;
          return { err: "Another action is in progress. Check the result in a moment.", code: "shop_busy" };
        }
      }
    }
    const latest = await getTrainerFromId(trainer.userId);
    if (!latest.data) break;
    trainer = latest.data;
  }
  throw new Error("Could not confirm purchase.");
};

module.exports = { canBuyItem, itemIdToLocationId, purchase, shopCatalog };
