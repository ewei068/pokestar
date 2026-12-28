// Proposed use language for backpack items. The live backpackItemConfig does not
// carry this yet. A Discord adapter can bind the same action ids later.
const { backpackCategories, backpackItems } = require("../../../src/config/backpackConfig");

/** @typedef {"catch" | "change-nature" | "equip"} ItemUseAction */

/**
 * One destination a Use button can name. The bag does not debit.
 * @typedef {{
 *   label: string,
 *   closed: string,
 * }} ItemUseActionData
 */

/** @type {Record<ItemUseAction, ItemUseActionData>} */
const itemUseActions = Object.freeze({
  catch: {
    label: "Catch",
    closed: "Catch isn't on the web yet. This ball stays in your bag.",
  },
  "change-nature": {
    label: "Change nature",
    closed: "Nature changes aren't on the web yet. This Mint stays in your bag.",
  },
  equip: {
    label: "Equip",
    closed: "Equipping isn't on the web yet. This item stays in your bag.",
  },
});

/**
 * Category default, used when an item has no override.
 * Materials and consumables have no default. A Mint is the only material with a use.
 * @type {Partial<Record<string, ItemUseAction>>}
 */
const categoryUse = Object.freeze({
  [backpackCategories.POKEBALLS]: "catch",
  [backpackCategories.HELD_ITEMS]: "equip",
});

/**
 * Item override. Replaces the category default, including giving a use to an
 * item whose category has none.
 * @type {Partial<Record<string, ItemUseAction>>}
 */
const itemUseOverrides = Object.freeze({
  [backpackItems.MINT]: "change-nature",
});

/**
 * @param {string} itemId
 * @param {string} category
 * @returns {{ action: ItemUseAction, label: string, closed: string } | null}
 */
const resolveItemUse = (itemId, category) => {
  const action = itemUseOverrides[itemId] || categoryUse[category] || null;
  if (!action) return null;
  return { action, ...itemUseActions[action] };
};

module.exports = {
  itemUseActions,
  categoryUse,
  itemUseOverrides,
  resolveItemUse,
};
