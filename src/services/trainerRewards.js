const { isDeepStrictEqual } = require("node:util");
const { backpackItemConfig, backpackItems } = require("../config/backpackConfig");
const { collectionNames } = require("../config/databaseConfig");
const { dailyRewardChances } = require("../config/gachaConfig");
const { stageNames } = require("../config/stageConfig");
const { levelConfig, NUM_DAILY_REWARDS, NUM_DAILY_SHARDS } = require("../config/trainerConfig");
const { findAndUpdateDocument } = require("../database/mongoHandler");
const { trainerEventEnum } = require("../enums/gameEnums");
const { drawDiscrete } = require("../utils/gachaUtils");
const { flattenRewards } = require("../utils/trainerUtils");
const { getFullUTCDate } = require("../utils/utils");
const { emitTrainerEventPure } = require("./game/gameEvent");

const alpha = process.env.STAGE === stageNames.ALPHA;

/** @param {boolean} celebi @returns {FlattenedRewards} */
const dailyRewards = (celebi) => {
  const multiplier = celebi ? 3 : 1;
  const shards = NUM_DAILY_SHARDS * multiplier;
  return {
    money: (alpha ? 100000 : 300) * multiplier,
    backpack: {
      [backpackItems.KNOWLEDGE_SHARD]: shards,
      [backpackItems.EMOTION_SHARD]: shards,
      [backpackItems.WILLPOWER_SHARD]: shards,
      ...(alpha ? { [backpackItems.MINT]: 10 } : {}),
    },
  };
};

/** @param {boolean} celebi */
const rollDaily = (celebi) => {
  const rewards = dailyRewards(celebi);
  for (const item of drawDiscrete(dailyRewardChances, NUM_DAILY_REWARDS)) {
    rewards.backpack[item] = (rewards.backpack[item] || 0) + 1;
  }
  return rewards;
};

/** @param {Trainer} trainer */
const levelRewards = (trainer) => {
  // Discord historically saved string keys. Level 1 has no payout.
  const claimed = new Set(trainer.claimedLevelRewards.map(Number));
  const available = [];
  /** @type {FlattenedRewards} */
  const rewards = { backpack: {} };
  for (const [key, config] of Object.entries(levelConfig)) {
    const level = Number(key);
    if (level > trainer.level || claimed.has(level) || !config.rewards) continue;
    const grant = flattenRewards(config.rewards);
    if (!grant.money && !Object.keys(grant.backpack ?? {}).length) continue;
    available.push(level);
    if (grant.money) rewards.money = (rewards.money || 0) + grant.money;
    for (const [item, count] of Object.entries(grant.backpack ?? {})) {
      rewards.backpack[item] = (rewards.backpack[item] || 0) + count;
    }
  }
  return { available, claimed: [...claimed].sort((a, b) => a - b), rewards };
};

/**
 * @param {Trainer} trainer
 * @param {number} day
 */
const trainerGifts = (trainer, day) => {
  const saved = trainer.giftClaimReceipts?.slice().reverse().find(entry => entry.kind === "daily" && entry.day === day);
  return {
    resetAt: (day + 1) * 86400000,
    daily: {
      claimed: trainer.claimedDaily || Boolean(saved),
      celebi: Boolean(trainer.hasCelebi),
      rewards: saved?.rewards ?? (trainer.claimedDaily ? {} : dailyRewards(Boolean(trainer.hasCelebi))),
    },
    levels: { level: trainer.level, ...levelRewards(trainer) },
  };
};

/**
 * Both adapters write the entitlement, payout, daily quest effects and receipt
 * together. A retry reads the original outcome before checking today's eligibility.
 * @param {WithId<Trainer>} initial
 * @param {"daily" | "levels"} kind
 * @param {(userId: string) => Promise<{data?: WithId<Trainer>}>} reload
 * @param {TrainerGiftCommand=} command
 * @returns {Promise<{data?: WithId<Trainer>, receipt?: TrainerGiftReceipt, code?: string}>}
 */
const claimTrainerGift = async (initial, kind, reload, command) => {
  let trainer = initial;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const history = trainer.giftClaimReceipts ?? [];
    if (command) {
      const saved = history.find(entry => entry.command?.requestId === command.requestId);
      if (saved) return isDeepStrictEqual(saved.command, command) ?
        { data: trainer, receipt: saved } : { code: "gift_id_conflict" };
    }
    const day = getFullUTCDate();
    if (command && command.day !== day) return { code: "gift_changed" };
    if (getFullUTCDate(new Date(trainer.lastCorrected)) === day) {
      const daily = kind === "daily";
      const celebi = Boolean(trainer.hasCelebi);
      const { available, rewards } = levelRewards(trainer);
      // The original Discord command also records the empty level 1 entry.
      // Keep that behavior, but never offer a zero-value web claim.
      const firstLevel = !daily && !trainer.claimedLevelRewards.map(Number).includes(1);
      const levels = daily ? [] : available;
      if (firstLevel && !command) levels.unshift(1);
      // Only the Discord ALPHA development command permits repeated draws.
      const dailyClaimed = trainer.claimedDaily || history.some(entry => entry.kind === "daily" && entry.day === day);
      if (daily && dailyClaimed && !(alpha && !command)) return { code: "gift_claimed" };
      if (!daily && !levels.length) return { code: "gift_claimed" };
      if (command && (daily ? command.celebi !== celebi : !isDeepStrictEqual(command.levels, levels))) {
        return { code: "gift_changed" };
      }
      /** @type {TrainerGiftReceipt} */
      const receipt = { kind, day, levels, rewards: daily ? rollDaily(celebi) : rewards,
        ...(command && { command }) };
      /** @type {Record<string, unknown>} */
      const filter = {
        userId: trainer.userId, lastCorrected: trainer.lastCorrected,
        [`giftClaimReceipts.${history.length}`]: { $exists: false },
      };
      /** @type {Record<string, unknown>} */
      const changes = {};
      if (daily) {
        const eventName = trainerEventEnum.CLAIMED_DAILY_REWARDS;
        const next = { ...trainer, claimedDaily: true, questData: structuredClone(trainer.questData) };
        await emitTrainerEventPure(eventName, { trainer: next, eventName });
        filter.claimedDaily = trainer.claimedDaily;
        filter.hasCelebi = trainer.hasCelebi ?? { $exists: false };
        filter.questData = trainer.questData;
        changes.claimedDaily = true;
        changes.questData = next.questData;
      } else {
        filter.level = trainer.level;
        filter.claimedLevelRewards = trainer.claimedLevelRewards;
        const keys = firstLevel && command ? [1, ...levels] : levels;
        changes.claimedLevelRewards = [...trainer.claimedLevelRewards, ...keys.map(String)];
      }
      /** @type {Record<string, number>} */
      const inc = {};
      if (receipt.rewards.money) inc.money = receipt.rewards.money;
      for (const [item, count] of Object.entries(receipt.rewards.backpack)) {
        inc[`backpack.${backpackItemConfig[item].category}.${item}`] = count;
      }
      if (day === getFullUTCDate()) {
        const result = await findAndUpdateDocument(collectionNames.USERS, filter, {
          $set: changes, ...(Object.keys(inc).length && { $inc: inc }), $push: { giftClaimReceipts: receipt },
        }, { upsert: false, returnDocument: "after" });
        if (result.value) return { data: /** @type {WithId<Trainer>} */ (result.value), receipt };
      }
    }
    const latest = await reload(trainer.userId);
    if (!latest.data) break;
    trainer = latest.data;
  }
  throw new Error("Couldn't confirm trainer reward.");
};

module.exports = { claimTrainerGift, trainerGifts };
