const { backpackItemConfig, craftableItemConfig } = require("../config/backpackConfig");
const { collectionNames } = require("../config/databaseConfig");
const { getCollection } = require("../database/mongoHandler");

class CraftingError extends Error {
  /**
   * @param {string} code
   * @param {number} status
   */
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/** @typedef {{itemId: string, quantity: 1 | 10, version: string, requestId: string}} CraftCommand */
/** @typedef {{id: string, name: string, icon: string | null}} CraftItem */
/** @typedef {{item: CraftItem, quantity: number, owned: number, money: number, spent: Array<{id: string, amount: number, remaining: number}>}} CraftResult */
/** @typedef {{_id: string, command: CraftCommand, createdAt: Date, result?: CraftResult, rejected?: boolean}} CraftReceipt */

/**
 * @param {string} id
 * @returns {CraftItem}
 */
const itemView = (id) => {
  const { name, icon = null } = backpackItemConfig[id];
  return { id, name, icon };
};

/** @param {string} id */
const recipeView = (id) => {
  const { description, cost } = craftableItemConfig[id];
  const materials = Object.values(cost.backpack || {}).flatMap(entries =>
    Object.entries(entries).map(([itemId, amount]) => ({ ...itemView(itemId), amount })));
  return {
    ...itemView(id), description, materials, money: cost.money || 0, version: JSON.stringify(cost),
  };
};

/**
 * @param {Trainer} trainer
 * @param {string} id
 */
const quantityOwned = (trainer, id) => trainer.backpack?.[backpackItemConfig[id].category]?.[id] || 0;

/** @param {string} id */
const stockPath = (id) => `backpack.${backpackItemConfig[id].category}.${id}`;

/** @param {Trainer} trainer */
const craftingCatalog = (trainer) => {
  const recipes = Object.keys(craftableItemConfig).map(recipeView);
  const ids = new Set(recipes.flatMap(recipe => [recipe.id, ...recipe.materials.map(material => material.id)]));
  return { recipes, money: trainer.money, owned: Object.fromEntries([...ids].map(id => [id, quantityOwned(trainer, id)])) };
};

const running = new Set();

/**
 * @param {CraftReceipt} receipt
 * @param {CraftCommand} command
 */
const readReceipt = (receipt, command) => {
  const saved = receipt.command;
  if (saved.itemId !== command.itemId || saved.version !== command.version || saved.quantity !== command.quantity) {
    throw new CraftingError("craft_id_conflict", 409);
  }
  if (receipt.result) return receipt.result;
  if (receipt.rejected) throw new CraftingError("craft_materials_changed", 409);
  if (running.has(receipt._id)) throw new CraftingError("craft_pending", 409);
  throw new CraftingError("craft_unconfirmed", 409);
};

/**
 * Save costs and items in one guarded trainer update. The attempt marker
 * prevents repeating the update if the result could not be recorded.
 * @param {string} userId
 * @param {CraftCommand} command
 * @returns {Promise<CraftResult>}
 */
const craftForWeb = async (userId, command) => {
  const receipts = /** @type {import("mongodb").Collection<CraftReceipt>} */ (
    /** @type {unknown} */ (await getCollection(collectionNames.CRAFT_RECEIPTS))
  );
  const id = `${userId}:${command.requestId}`;
  const existing = await receipts.findOne({ _id: id });
  if (existing) return readReceipt(existing, command);
  if (running.has(id)) throw new CraftingError("craft_pending", 409);
  if (!Object.prototype.hasOwnProperty.call(craftableItemConfig, command.itemId)) {
    throw new CraftingError("invalid_craft");
  }

  const recipe = recipeView(command.itemId);
  if (recipe.version !== command.version) throw new CraftingError("craft_recipe_changed", 409);
  const materials = recipe.materials.map(material => ({ ...material, amount: material.amount * command.quantity }));
  const money = recipe.money * command.quantity;
  const filter = {
    userId,
    ...(money ? { money: { $gte: money } } : {}),
    ...Object.fromEntries(materials.map(material => [stockPath(material.id), { $gte: material.amount }])),
  };
  const delta = Object.fromEntries(materials.map(material => [stockPath(material.id), -material.amount]));
  if (money) delta.money = -money;
  const outputPath = stockPath(recipe.id);
  delta[outputPath] = (delta[outputPath] || 0) + command.quantity;

  running.add(id);
  try {
    try {
      await receipts.insertOne({ _id: id, command, createdAt: new Date() });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const saved = await receipts.findOne({ _id: id });
      if (!saved) throw error;
      return readReceipt(saved, command);
    }
    const trainers = /** @type {import("mongodb").Collection<Trainer>} */ (
      /** @type {unknown} */ (await getCollection(collectionNames.USERS))
    );
    const changed = await trainers.findOneAndUpdate(filter, { $inc: delta }, { returnDocument: "after" });
    const trainer = changed.value;
    if (!trainer) {
      await receipts.updateOne({ _id: id }, { $set: { rejected: true } });
      throw new CraftingError("craft_materials_changed", 409);
    }
    const result = {
      item: itemView(recipe.id), quantity: command.quantity, owned: quantityOwned(trainer, recipe.id),
      money: trainer.money,
      spent: [
        ...(money ? [{ id: "money", amount: money, remaining: trainer.money }] : []),
        ...materials.map(material => ({ id: material.id, amount: material.amount, remaining: quantityOwned(trainer, material.id) })),
      ],
    };
    await receipts.updateOne({ _id: id }, { $set: { result } });
    return result;
  } finally {
    running.delete(id);
  }
};

module.exports = { craftingCatalog, craftForWeb, CraftingError };
