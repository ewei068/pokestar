const { backpackItemConfig } = require("../../config/backpackConfig");

/** @typedef {{id: string, name: string, speciesId: string, shiny: boolean, fromLevel: number, toLevel: number}} BattleLevelUp */
/** @typedef {{money: number, items: Record<string, number>, levelUps: BattleLevelUp[]}} ParticipantBattleGrants */
/** @typedef {Map<string, ParticipantBattleGrants>} BattleGrants */

/**
 * @param {BattleGrants} grants
 * @param {string} userId
 * @returns {ParticipantBattleGrants}
 */
const getParticipantGrants = (grants, userId) => {
  if (!grants.has(userId)) grants.set(userId, { money: 0, items: {}, levelUps: [] });
  return grants.get(userId);
};

/**
 * @param {BattleGrants} grants
 * @param {string} userId
 * @param {FlattenedRewards} rewards
 */
const recordBattleRewards = (grants, userId, rewards) => {
  const participant = getParticipantGrants(grants, userId);
  participant.money += rewards.money || 0;
  for (const [id, quantity] of Object.entries(rewards.backpack || {})) {
    participant.items[id] = (participant.items[id] || 0) + quantity;
  }
};

/** @param {ParticipantBattleGrants} grants */
const projectBattleGrants = ({ money, items, levelUps }) => {
  const rewards = [
    ...(money > 0 ? [{ kind: "money", quantity: money }] : []),
    ...Object.entries(items).filter(([, quantity]) => quantity > 0).map(([id, quantity]) => {
      const item = backpackItemConfig[id];
      return { kind: "item", name: item.name, quantity, icon: "icon" in item ? item.icon : null };
    }),
  ];
  return { rewards, levelUps };
};

module.exports = { getParticipantGrants, recordBattleRewards, projectBattleGrants };
