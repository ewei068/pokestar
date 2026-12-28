/* eslint-disable no-param-reassign */
/**
 * @file
 * @author Elvis Wei
 *
 * shop.js runs all base level shop items, logic and interactions.
 */
const {
  shopItems,
  shopItemConfig,
  shopCategories,
  shopCategoryConfig,
} = require("../config/shopConfig");
const { formatMoney } = require("../utils/utils");
const { logger } = require("../log");
const { locationConfig } = require("../config/locationConfig");

const { getTrainer, updateTrainer } = require("./trainer");
const { getState } = require("./state");
const {
  buildShopEmbed,
  buildShopCategoryEmbed,
  buildShopItemEmbed,
} = require("../embeds/shopEmbeds");
const { buildIdConfigSelectRow } = require("../components/idConfigSelectRow");
const { eventNames } = require("../config/eventConfig");
const { buildButtonActionRow } = require("../components/buttonActionRow");
const { buildBackButtonRow } = require("../components/backButtonRow");
const {
  getFlattenedRewardsString,
  getPokeballsString,
  addItems,
  getItems,
  removeCost,
} = require("../utils/trainerUtils");
const { craftableItemConfig } = require("../config/backpackConfig");
const { getItemDisplay } = require("../utils/itemUtils");

const { canBuyItem, purchase, itemIdToLocationId } = require("./shopPurchase");

/**
 * @param {WithId<Trainer>} trainer
 * @param {ShopItemEnum} itemId
 * @param {number} quantity
 * @returns {Promise<{data: string?, err: string?}>}
 */
const buyItem = async (trainer, itemId, quantity) => {
  try {
    const result = await purchase(trainer, itemId, quantity);
    if (!result.data) return { data: null, err: result.err };
    const { data, receipt: { cost, rewards } } = result;
    const item = shopItemConfig[itemId];
    if (itemId === shopItems.RANDOM_POKEBALL) {
      const text = `You purchased ${quantity} random pokeballs for ${formatMoney(cost)}.\n${getFlattenedRewardsString(rewards)}`
        + `\n\n**You now own:**\n${formatMoney(data.money)}${getPokeballsString(data)}`;
      return { data: text, err: null };
    }
    if (item.category === shopCategories.LOCATIONS) {
      const locationId = itemIdToLocationId[itemId];
      const text = `You purchased a level ${data.locations[locationId]} ${locationConfig[locationId].name}`
        + ` for ${formatMoney(cost)}. View your locations with \`/locations\`.`;
      return { data: text, err: null };
    }
    const text = `You purchased ${quantity} ${item.name}s for ${formatMoney(cost)}.\n`
      + `**You now own: ${getItems(data, item.backpackItem)} ${item.name}s.**`;
    return { data: text, err: null };
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Could not confirm purchase. Check your Shop before buying again." };
  }
};

/**
 *
 * @param {object} param0
 * @param {string?=} param0.stateId
 * @param {DiscordUser?=} param0.user
 * @param {string?=} param0.view
 * @param {string?=} param0.option
 * @param {boolean?=} param0.back
 */
const buildShopSend = async ({
  stateId = null,
  user = null,
  view = "shop",
  option = null,
  back = true,
} = {}) => {
  // get state
  const state = getState(stateId);

  // get trainer
  const trainerRes = await getTrainer(user);
  if (trainerRes.err) {
    return { send: null, err: trainerRes.err };
  }
  const trainer = trainerRes.data;

  const send = {
    embeds: [],
    components: [],
  };

  if (view === "shop") {
    // build shop embed
    const embed = buildShopEmbed(trainer);

    const categorySelectRowData = {
      stateId,
      select: "category",
    };
    const categorySelectRow = buildIdConfigSelectRow(
      Object.keys(shopCategoryConfig),
      shopCategoryConfig,
      "Select a category:",
      categorySelectRowData,
      eventNames.SHOP_SELECT
    );

    send.embeds.push(embed);
    send.components.push(categorySelectRow);
  } else if (view === "category") {
    // if select is category, update embed to selected category
    const embed = buildShopCategoryEmbed(trainer, option);
    send.embeds.push(embed);

    const categorySelectRowData = {
      stateId,
      select: "item",
    };
    const categorySelectRow = buildIdConfigSelectRow(
      shopCategoryConfig[option].items,
      shopItemConfig,
      "Select an item:",
      categorySelectRowData,
      eventNames.SHOP_SELECT
    );
    send.components.push(categorySelectRow);
    // get back button
    const backButton = buildBackButtonRow(stateId);
    send.components.push(backButton);
  } else if (view === "item") {
    // if select is item, update embed to selected item
    const embed = buildShopItemEmbed(trainer, option);
    send.embeds.push(embed);

    const isLocation =
      shopItemConfig[option].category === shopCategories.LOCATIONS;
    const locationId = itemIdToLocationId[option];
    const isUpgrade = isLocation && (trainer.locations?.[locationId] ?? 0) > 0;

    const buttonData = {
      stateId,
      itemId: option,
      quantity: 1,
    };
    // create buy button
    const buttonConfigs = [
      {
        label: isUpgrade ? "Upgrade" : "Buy",
        disabled: canBuyItem(trainer, option, 1).err !== null,
        data: buttonData,
        emoji: shopItemConfig[option].emoji,
      },
    ];
    // get max quantity trainer can buy, up to 10
    let maxQuantity = 0;
    for (let i = 1; i <= 10; i += 1) {
      if (canBuyItem(trainer, option, i).err !== null) {
        break;
      }
      maxQuantity = i;
    }
    if (maxQuantity > 2) {
      buttonConfigs.push({
        label: `Buy ${maxQuantity}`,
        disabled: false,
        data: { ...buttonData, quantity: maxQuantity },
        emoji: shopItemConfig[option].emoji,
      });
    }
    const buyButton = buildButtonActionRow(buttonConfigs, eventNames.SHOP_BUY);
    send.components.push(buyButton);
    // get back button
    const backButton = buildBackButtonRow(stateId);
    send.components.push(backButton);
  }

  if (back) {
    state.messageStack.push({
      execute: buildShopSend,
      args: {
        stateId,
        user,
        view,
        option,
        back: false,
      },
    });
  }

  return { send, err: null };
};

/**
 * @param {Trainer} trainer
 * @param {CraftableItemEnum} itemId
 * @param {number=} quantity
 */
const canCraftItem = (trainer, itemId, quantity = 1) => {
  const item = craftableItemConfig[itemId];
  if (!item) {
    return { data: null, err: "Item does not exist." };
  }

  const { cost } = item;
  const { backpack } = trainer;
  if (cost.money) {
    if (trainer.money < cost.money * quantity) {
      return { data: null, err: "You do not have enough money." };
    }
  }
  if (cost.backpack) {
    for (const [categoryId, category] of Object.entries(cost.backpack)) {
      for (const [costItemId, itemCost] of Object.entries(category)) {
        if (backpack[categoryId]?.[costItemId] < itemCost * quantity) {
          return {
            data: null,
            // @ts-ignore
            err: `You do not have enough ${getItemDisplay(costItemId)}.`,
          };
        }
      }
    }
  }

  return { data: null, err: null };
};

/**
 * @param {CompactUser} user
 * @param {CraftableItemEnum} itemId
 * @param {number=} quantity
 */
const craftItem = async (user, itemId, quantity = 1) => {
  const item = craftableItemConfig[itemId];
  if (!item) {
    return { data: null, err: "Item does not exist." };
  }

  const { data: trainer, err: trainerErr } = await getTrainer(user);
  if (trainerErr) {
    return { data: null, err: trainerErr };
  }

  const { err: canCraftErr } = canCraftItem(trainer, itemId, quantity);
  if (canCraftErr) {
    return { data: null, err: canCraftErr };
  }

  removeCost(trainer, item.cost, {
    quantity,
  });
  addItems(trainer, itemId, quantity);

  return await updateTrainer(trainer);
};

module.exports = {
  canBuyItem,
  buyItem,
  buildShopSend,
  canCraftItem,
  craftItem,
};
