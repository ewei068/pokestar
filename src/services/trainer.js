/**
 * @file
 * @author Elvis Wei
 *
 * trainer.js Creates trainers and handles all logic relating to trainers and interactions involving them.
 */
const { isDeepStrictEqual } = require("node:util");
const {
  findDocuments,
  insertDocument,
  updateDocument,
  QueryBuilder,
  findAndUpdateDocument,
} = require("../database/mongoHandler");
const { collectionNames } = require("../config/databaseConfig");
const {
  trainerFields,
  getTrainerLevelExp,
  MAX_TRAINER_LEVEL,
} = require("../config/trainerConfig");
const { logger } = require("../log");
const {
  formatMoney,
  setDefaultFields,
  getNumIntervalsBetweenDates,
} = require("../utils/utils");
const {
  getFlattenedRewardsString,
  getPokeballsString,
  addFlattenedRewards,
  getRewardRaritiesString,
} = require("../utils/trainerUtils");
const { claimTrainerGift } = require("./trainerRewards");
const { getPartyPokemonIds } = require("../utils/pokemonUtils");
const { getVoteMultiplier } = require("../config/socialConfig");
const { emitTrainerEventPure } = require("./game/gameEvent");
const { trainerEventEnum } = require("../enums/gameEnums");
const {
  voteRewardsProbabilityDistribution,
  voteRewardsConfig,
  rewardTypesConfig,
} = require("../config/gachaConfig");
const { drawIterable, drawDiscrete } = require("../utils/gachaUtils");

/* 
"user": {
    "username": "Mason",
    "public_flags": 131141,
    "discriminator": "1337",
    "avatar": "a_d5efa99b3eeaa7dd43acca82f5692432"
} 
*/

/**
 * Trusted acting-user identity from Discord or an authenticated session.
 * @typedef {Pick<DiscordUser, "id"> & Partial<Pick<DiscordUser, "username" | "discriminator" | "avatar">>} TrainerIdentity
 */

/**
 * @param {DefaultFieldConfig<Trainer>} config
 * @returns {DefaultFieldConfig<Trainer>}
 */
const cloneTrainerFieldConfig = (config) =>
  Object.fromEntries(
    Object.entries(config).map(([field, entry]) => [
      field,
      {
        ...entry,
        default: structuredClone(entry.default),
        ...(entry.config && { config: cloneTrainerFieldConfig(entry.config) }),
      },
    ])
  );

/**
 * @param {TrainerIdentity} user
 * @returns {Promise<WithId<Trainer>>}
 */
const initTrainer = async (user) => {
  const trainer = { userId: user.id, user };
  for (const [field, entry] of Object.entries(trainerFields)) {
    if (entry.default !== undefined) {
      trainer[field] = structuredClone(entry.default);
    }
  }

  const res = await insertDocument(collectionNames.USERS, trainer);
  if (res.insertedCount === 0) {
    logger.error(`Failed to insert trainer ${user.id}.`);
    return null;
  }

  logger.info(`Trainer ${user.id} created at ID ${res.insertedId}.`);
  return /** @type {WithId<Trainer>} */ ({ ...trainer, _id: res.insertedId });
};

/**
 * @param {Record<string, any>} previous
 * @param {Record<string, any>} next
 * @param {Record<string, any>} changes
 * @param {Record<string, any>} filter
 * @param {string} prefix
 */
const collectTrainerFieldChanges = (
  previous,
  next,
  changes,
  filter,
  prefix = ""
) => {
  for (const [field, value] of Object.entries(next)) {
    const original = previous[field];
    if (isDeepStrictEqual(original, value)) {
      continue;
    }
    const path = `${prefix}${field}`;
    if (
      original &&
      value &&
      Object.getPrototypeOf(original)?.constructor?.name === "Object" &&
      Object.getPrototypeOf(value)?.constructor?.name === "Object" &&
      Object.keys(value).length > 0
    ) {
      collectTrainerFieldChanges(original, value, changes, filter, `${path}.`);
    } else {
      // eslint-disable-next-line no-param-reassign
      changes[path] = value;
      // eslint-disable-next-line no-param-reassign
      filter[path] = original === undefined ? { $exists: false } : original;
    }
  }
};

/**
 * @param {WithId<Trainer>} initialTrainer
 * @param {TrainerIdentity=} user
 * @returns {Promise<{data?: WithId<Trainer>, err?: string}>}
 */
const tryUpdateTrainerFields = async (initialTrainer, user) => {
  let trainer = initialTrainer;
  try {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const next = { ...trainer };
      for (const field of Object.keys(trainerFields)) {
        next[field] = structuredClone(trainer[field]);
      }
      if (user) {
        next.user = structuredClone({ ...next.user, ...user });
      }
      const lastCorrectedDate = new Date(trainer.lastCorrected);
      const newCorrectedDate = new Date();
      const refreshed = setDefaultFields(
        next,
        cloneTrainerFieldConfig(trainerFields),
        lastCorrectedDate,
        newCorrectedDate
      );
      if (refreshed || !isDeepStrictEqual(trainer.user, next.user)) {
        next.lastCorrected = newCorrectedDate.getTime();
      }
      const changes = {};
      /** @type {Record<string, any>} */
      const filter = { userId: trainer.userId };
      collectTrainerFieldChanges(trainer, next, changes, filter);
      // MongoDB preserves insertion order for numeric keys, while JS sorts
      // them. Guard the reset by the purchase ledger and individual counts.
      if (trainer.purchasedShopItemsToday && "purchasedShopItemsToday" in changes) {
        delete filter.purchasedShopItemsToday;
        filter[`shopReceipts.${trainer.shopReceipts?.length ?? 0}`] = { $exists: false };
        for (const [id, count] of Object.entries(trainer.purchasedShopItemsToday)) {
          filter[`purchasedShopItemsToday.${id}`] = count;
        }
      }
      if (Object.keys(changes).length === 0) {
        return { data: trainer, err: null };
      }

      filter.lastCorrected =
        trainer.lastCorrected === undefined
          ? { $exists: false }
          : trainer.lastCorrected;
      // The regeneration callback also reads level and dreamCards, even when
      // an over-cap balance produces no change in its returned value.
      if (
        getNumIntervalsBetweenDates(
          trainerFields.dreamCards.refreshInterval,
          newCorrectedDate,
          lastCorrectedDate
        ) > 0
      ) {
        for (const field of ["level", "dreamCards"]) {
          filter[field] =
            trainer[field] === undefined
              ? { $exists: false }
              : trainer[field];
        }
      }
      const res = await updateDocument(
        collectionNames.USERS,
        filter,
        { $set: changes }
      );
      const trainers = /** @type {Array<WithId<Trainer>>} */ (
        await findDocuments(collectionNames.USERS, { userId: trainer.userId })
      );
      if (!trainers.length) {
        break;
      }
      [trainer] = trainers;
      if (res.matchedCount > 0 || res.modifiedCount > 0) {
        return { data: trainer, err: null };
      }
    }
  } catch (error) {
    logger.error(error);
  }
  return { data: null, err: "Error updating trainer." };
};

/**
 * Gets a trainer from a user ID; does not initiate a trainer but will update time-interval fields
 * @param {string} userId
 * @returns {Promise<{data?: WithId<Trainer>, err?: string}>}
 */
const getTrainerFromId = async (userId) => {
  try {
    // check if trainer exists
    const trainers = /** @type {Array<import("mongodb").WithId<Trainer>>} */ (
      await findDocuments(collectionNames.USERS, { userId })
    );
    if (trainers.length === 0) {
      return { data: null, err: "Error finding trainer." };
    }
    const [trainer] = trainers;
    return await tryUpdateTrainerFields(trainer);
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error finding trainer." };
  }
};

/**
 * Initializes only the trusted acting user; omitted profile fields are preserved.
 * @param {TrainerIdentity} discordUser
 * @param {boolean?} refresh
 * @returns {Promise<{data?: WithId<Trainer>, err?: string}>}
 */
const getTrainer = async (discordUser, refresh = true) => {
  const user = /** @type {TrainerIdentity} */ ({ id: discordUser.id });
  for (const field of ["username", "discriminator", "avatar"]) {
    if (discordUser[field] !== undefined) {
      user[field] = discordUser[field];
    }
  }

  let trainers;
  try {
    trainers = /** @type {Array<WithId<Trainer>>} */ (
      await findDocuments(collectionNames.USERS, { userId: user.id })
    );
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error finding trainer." };
  }

  let trainer;
  if (trainers.length === 0) {
    try {
      trainer = await initTrainer(user);
      if (trainer === null) {
        return { data: null, err: "Error creating trainer." };
      }
    } catch (error) {
      if (
        error.code === 11000 &&
        (!error.keyPattern || error.keyPattern.userId)
      ) {
        try {
          [trainer] = /** @type {Array<WithId<Trainer>>} */ (
            await findDocuments(collectionNames.USERS, { userId: user.id })
          );
        } catch (readError) {
          logger.error(readError);
        }
      } else {
        logger.error(error);
      }
      if (!trainer) {
        return { data: null, err: "Error creating trainer." };
      }
    }
  } else {
    [trainer] = trainers;
  }

  return await tryUpdateTrainerFields(trainer, refresh ? user : undefined);
};

/**
 * @param {Trainer} trainer
 */
const refreshTrainer = async (trainer) => await getTrainer(trainer.user);

/**
 * Given a trainer, retrieve extra info for that trainer
 * @param {WithId<Trainer>} trainer
 * @returns {Promise<{data?: Trainer & {totalPower: number, totalWorth: number, totalShiny: number, numPokemon: number}, err?: string}>}
 */
const getExtraTrainerInfo = async (trainer) => {
  // get extra info
  try {
    const numPokemonQuery = new QueryBuilder(
      collectionNames.USER_POKEMON
    ).setFilter({ userId: trainer.userId });

    const numPokemonRes = await numPokemonQuery.countDocuments();

    const aggQuery = new QueryBuilder(
      collectionNames.POKEMON_AND_USERS
    ).setFilter({ userId: trainer.userId });

    let pokemonRes = await aggQuery.findOne();
    if (pokemonRes === null) {
      // set default values, TODO: fix this probably https://www.mongodb.com/community/forums/t/how-can-i-do-a-left-outer-join-in-mongodb/189735/2
      pokemonRes = {
        pokemon: {
          _id: trainer.userId,
          totalWorth: 0,
          totalShiny: 0,
          totalPower: 0,
        },
      };
    }

    const extraInfo = {
      ...pokemonRes.pokemon,
      numPokemon: numPokemonRes,
    };

    return {
      data: {
        ...trainer,
        ...extraInfo,
      },
      err: null,
    };
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error finding trainer." };
  }
};

/**
 *
 * @param {DiscordUser} user
 * @returns {Promise<{data?: Trainer & {pokemon: object, numPokemon: number}, err?: string}>}
 */
const getTrainerWithExtraInfo = async (user) => {
  const trainer = await getTrainer(user);
  if (trainer.err) {
    return { data: null, err: trainer.err };
  }

  return await getExtraTrainerInfo(trainer.data);
};

/**
 * TODO: caching?
 * @param {DiscordUser} user
 * @returns {Promise<{data?: UserSettings, err?: string}>}
 */
const getUserSettings = async (user) => {
  const trainer = await getTrainer(user);
  if (trainer.err) {
    return { data: null, err: trainer.err };
  }

  return { data: trainer.data.settings, err: null };
};

/**
 * @template {UserSettingsEnum} T
 * @param {DiscordUser} user
 * @param {T} setting
 * @param {UserSettingsOptions<T>} newValue
 * @returns {Promise<{data?: null, err?: string}>}
 */
const setUserSetting = async (user, setting, newValue) => {
  const { err } = await getUserSettings(user);
  if (err) {
    return { data: null, err };
  }

  try {
    const result = await updateDocument(
      collectionNames.USERS,
      { userId: user.id },
      { $set: { [`settings.${setting}`]: newValue } }
    );
    if (!result.matchedCount) return { data: null, err: "Error updating settings." };
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error updating settings." };
  }

  return { data: null, err: null };
};

/**
 * @param {WithId<Trainer>} trainer
 * @param {number} exp
 * @param {number} money
 * @returns {Promise<{level?: number, money?: number, err?: string}>}
 */
const addExpAndMoneyTrainer = async (trainer, exp, money) => {
  // levelup/exp
  const newExp = trainer.exp + exp;
  let { level } = trainer;
  while (newExp >= getTrainerLevelExp(level + 1)) {
    if (level >= MAX_TRAINER_LEVEL) {
      break;
    }
    level += 1;
  }

  // money
  const newMoney = trainer.money + money;
  try {
    const res = await updateDocument(
      collectionNames.USERS,
      { userId: trainer.userId },
      {
        $set: { level },
        $inc: { exp, money },
      }
    );
    if (res.modifiedCount === 0) {
      logger.error(
        `Failed to add exp and money to trainer ${trainer.user.username}.`
      );
      return { level: 0, err: "Error updating trainer." };
    }
    return {
      level: level > trainer.level ? level : 0,
      money: newMoney,
      err: null,
    };
  } catch (error) {
    logger.error(error);
    return { level: 0, err: "Error updating trainer." };
  }
};

/**
 * @param {DiscordUser} user
 * @param {number} exp
 * @param {number} money
 */
const addExpAndMoney = async (user, exp, money) => {
  const trainer = await getTrainer(user);
  if (trainer.err) {
    return { level: 0, err: trainer.err };
  }

  return await addExpAndMoneyTrainer(trainer.data, exp, money);
};

/**
 * Save an existing absolute snapshot without dropping rewards that
 * landed after its read. Rebase only known grants, then retry
 * against that ledger. Legacy operations may already have saved other data.
 * @template {Trainer} T
 * @template R
 * @param {T} original
 * @param {(trainer: T, filter: object) => Promise<R | null>} write
 * @returns {Promise<R | null>}
 */
const saveTrainerSnapshot = async (original, write) => {
  let trainer = original;
  for (;;) {
    const result = await write(trainer, {
      userId: trainer.userId,
      [`releaseReceipts.${trainer.releaseReceipts?.length ?? 0}`]: { $exists: false },
      tutorialData: trainer.tutorialData ?? { $exists: false },
      [`giftClaimReceipts.${trainer.giftClaimReceipts?.length ?? 0}`]: { $exists: false },
      [`shopReceipts.${trainer.shopReceipts?.length ?? 0}`]: { $exists: false },
      webQuestClaimRevision: trainer.webQuestClaimRevision ?? { $exists: false },
    });
    if (result !== null) return result;
    const [latest] = /** @type {Array<WithId<Trainer>>} */ (
      await findDocuments(collectionNames.USERS, { userId: trainer.userId }, 1)
    );
    if (!latest || latest.webQuestClaimRevision !== original.webQuestClaimRevision) return null;
    const tutorialAdvanced = Object.keys(latest.tutorialData.completedTutorialStages).length >
      Object.keys(trainer.tutorialData?.completedTutorialStages ?? {}).length;
    const giftsAdvanced = (latest.giftClaimReceipts?.length ?? 0) > (trainer.giftClaimReceipts?.length ?? 0);
    const releasesAdvanced = (latest.releaseReceipts?.length ?? 0) > (trainer.releaseReceipts?.length ?? 0);
    const shopAdvanced = (latest.shopReceipts?.length ?? 0) > (trainer.shopReceipts?.length ?? 0);
    if (!tutorialAdvanced && !giftsAdvanced && !releasesAdvanced && !shopAdvanced) return null;

    // Keep the caller's intended changes and carry forward each intervening
    // payout exactly once, even when more claims land during the retry.
    trainer = { ...original, backpack: structuredClone(original.backpack), tutorialData: latest.tutorialData };
    trainer.giftClaimReceipts = latest.giftClaimReceipts;
    trainer.releaseReceipts = latest.releaseReceipts;
    trainer.shopReceipts = latest.shopReceipts;
    const releases = latest.releaseReceipts?.slice(original.releaseReceipts?.length ?? 0) ?? [];
    for (const receipt of releases) trainer.money += receipt.money;
    // A stale snapshot must never restore a reference to a deleted Pokémon.
    if (releases.length) {
      const partyIds = getPartyPokemonIds(original);
      if (releases.some(receipt => receipt.items.some(item => partyIds.includes(item.id)))) return null;
    }
    const gifts = latest.giftClaimReceipts?.slice(original.giftClaimReceipts?.length ?? 0) ?? [];
    for (const receipt of gifts) addFlattenedRewards(trainer, receipt.rewards);
    if (gifts.some(receipt => receipt.kind === "levels")) trainer.claimedLevelRewards = latest.claimedLevelRewards;
    // A save started before midnight must not restore yesterday's reset
    // timestamp or allowances over a gift claimed after the refresh.
    const before = new Date(original.lastCorrected);
    const after = new Date(latest.lastCorrected);
    const purchases = latest.shopReceipts?.slice(original.shopReceipts?.length ?? 0) ?? [];
    if ((gifts.length || purchases.length) && after > before) {
      trainer.lastCorrected = latest.lastCorrected;
      for (const [field, config] of Object.entries(trainerFields)) {
        if (config.refreshInterval && getNumIntervalsBetweenDates(config.refreshInterval, after, before) > 0) {
          trainer[field] = latest[field];
        }
      }
      if (getNumIntervalsBetweenDates(trainerFields.claimedDaily.refreshInterval, after, before) > 0) {
        trainer.questData = { ...original.questData, dailyQuests: latest.questData.dailyQuests };
      }
    }
    if (gifts.some(receipt => receipt.kind === "daily")) {
      trainer.claimedDaily = latest.claimedDaily;
      trainer.questData = structuredClone(trainer.questData);
      for (const section of ["dailyQuests", "achievements"]) {
        const progress = latest.questData[section].claimDailyRewards;
        if (progress) trainer.questData[section].claimDailyRewards = progress;
        else delete trainer.questData[section].claimDailyRewards;
      }
    }
    if (purchases.length) {
      // A late snapshot must keep the purchased tier, quota and quest progress
      // as well as the actual draw. Never save a conflicting spend below zero.
      for (const receipt of purchases) {
        trainer.money -= receipt.cost;
        addFlattenedRewards(trainer, receipt.rewards);
      }
      if (trainer.money < 0) return null;
      trainer.locations = latest.locations;
      trainer.purchasedShopItemsToday = latest.purchasedShopItemsToday;
      trainer.questData = structuredClone(trainer.questData);
      for (const [section, id] of [["dailyQuests", "buyPokeballs"], ["achievements", "pokemonLimit"]]) {
        const entry = latest.questData[section][id];
        // A concurrent claim cannot keep its payout while losing its stage.
        if ((original.questData[section][id]?.stage ?? 0) !== (entry?.stage ?? 0)) return null;
        if (entry) trainer.questData[section][id] = entry;
        else delete trainer.questData[section][id];
      }
    }
    for (const [stage, receipt] of Object.entries(latest.tutorialClaimReceipts ?? {})) {
      if (!original.tutorialData?.completedTutorialStages[stage]) {
        addFlattenedRewards(trainer, receipt.rewards);
      }
    }
  }
};

/**
 * @param {WithId<Trainer>} trainer
 * @returns {Promise<{data?: WithId<Trainer>, err?: string}>}
 */
const updateTrainer = async (trainer) => {
  try {
    const saved = await saveTrainerSnapshot(trainer, async (next, filter) => {
      // Settings and prompt history have their own writes. A late game save
      // must never undo an opt-out or reset a reminder counter.
      const { settings, upsellData, tutorialClaimReceipts, giftClaimReceipts, pendingRelease, releaseReceipts, shopReceipts, ...changes } = next;
      const partyIds = getPartyPokemonIds(next).filter(Boolean);
      const result = await findAndUpdateDocument(collectionNames.USERS, {
        ...filter, "pendingRelease.items.id": { $nin: partyIds },
      }, { $set: changes },
        { upsert: false, returnDocument: "after" });
      return result.value;
    });
    if (!saved) {
      logger.error(`Failed to update trainer ${trainer.user.username}.`);
      return { data: null, err: "Error updating trainer." };
    }
    return { data: /** @type {WithId<Trainer>} */ (saved), err: null };
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error updating trainer." };
  }
};

/**
 * @param {DiscordUser} user
 * @returns {Promise<{data?: string, err?: string}>}
 */
const getLevelRewards = async (user) => {
  const { data, err } = await getTrainer(user);
  if (err) {
    return { data: null, err };
  }

  let result;
  try {
    result = await claimTrainerGift(data, "levels", getTrainerFromId);
  } catch (error) {
    logger.error(error);
    return { err: "Error updating trainer." };
  }
  if (!result.receipt) return { err: "No rewards to claim! Keep playing to level up!" };
  const { data: trainer, receipt: { rewards: allRewards, levels: currentClaimedLevels } } = result;

  // build itemized rewards string
  let rewardsString = `You claimed rewards for levels: ${currentClaimedLevels.join(
    ", "
  )}. **Thank you for playing Pokestar!**\n\n`;
  rewardsString += getFlattenedRewardsString(allRewards);
  rewardsString += "\n\n**You now own:**";
  if (allRewards.money) {
    rewardsString += `\n${formatMoney(trainer.money)}`;
  }
  rewardsString += getPokeballsString(trainer);
  rewardsString +=
    "\nSpend your Pokedollars at the `/pokemart` | Use `/gacha` to use your Pokeballs";

  return { data: rewardsString, err: null };
};

/**
 * @param {DiscordUser} user
 * @param {number} votes
 * @returns {Promise<{data?: null, err?: string}>}
 */
const addVote = async (user, votes = 1) => {
  const trainer = await getTrainer(user, false);
  if (trainer.err) {
    return { data: null, err: trainer.err };
  }

  // { lastVoted, streak, rewards }
  const { voting } = trainer.data;
  const now = Date.now();
  // if last voted 48 hours ago, reset streak
  if (voting.lastVoted && voting.lastVoted < now - 48 * 60 * 60 * 1000) {
    voting.streak = 0;
  }
  voting.streak += 1;
  voting.lastVoted = now;

  // add rewards based on streak
  voting.rewards += votes * getVoteMultiplier(voting.streak);

  try {
    const res = await updateDocument(
      collectionNames.USERS,
      { userId: user.id },
      { $set: { voting } }
    );
    if (res.modifiedCount === 0) {
      logger.error(`Failed to add vote to trainer ${user.username}.`);
      return { data: null, err: "Error updating trainer." };
    }
    return { data: null, err: null };
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error updating trainer." };
  }
};

/**
 * @param {PartialRecord<RarityEnum, number>} rarityDistribution
 * @param {number} quantity
 * @returns {PartialRecord<RarityEnum, number>}
 */
const drawRewardRarities = (rarityDistribution, quantity) => {
  const drawnRewardRarities = drawDiscrete(
    /** @type {Record<RarityEnum, number>} */ (rarityDistribution),
    quantity
  );
  // reduce it to rarity : quantity
  const reducedResults = drawnRewardRarities.reduce((acc, curr) => {
    if (acc[curr] === undefined) {
      acc[curr] = 1;
    } else {
      acc[curr] += 1;
    }
    return acc;
  }, {});
  return reducedResults;
};

/**
 * @param {Trainer} trainer
 * @param {PartialRecord<RarityEnum, number>} drawnRewardRarities
 * @param {PartialRecord<RarityEnum, PartialRecord<RewardTypeEnum, number>>} rewardTypeDistribution
 * @returns {FlattenedRewards} receivedRewards
 */
const addRewardsForDrawnRarities = (
  trainer,
  drawnRewardRarities,
  rewardTypeDistribution
) => {
  const receivedRewards = {};
  for (const [rarity, rarityQuantity] of Object.entries(drawnRewardRarities)) {
    const rarityRewards = voteRewardsConfig[rarity];
    if (!rarityRewards) {
      logger.error(
        `No rewards found for rarity ${rarity} in ${rewardTypeDistribution}.`
      );
      continue;
    }
    const drawnRewardsForRarity = /** @type {Array<RewardTypeEnum>} */ (
      drawIterable(Object.keys(rarityRewards), rarityQuantity, {
        replacement: true,
      })
    );
    for (const rewardType of drawnRewardsForRarity) {
      const rewardQuantity = rarityRewards[rewardType];
      const rewardConfig = rewardTypesConfig[rewardType];
      addFlattenedRewards(
        trainer,
        rewardConfig.getRewards(rewardQuantity),
        receivedRewards
      );
    }
  }

  return receivedRewards;
};

/**
 * @param {DiscordUser} user
 * @returns {Promise<{data?: string, err?: string}>}
 */
const getVoteRewards = async (user) => {
  const trainerRes = await getTrainer(user);
  if (trainerRes.err) {
    return { data: null, err: trainerRes.err };
  }
  let trainer = trainerRes.data;

  const { rewards: numRewards } = trainer.voting;
  if (numRewards < 1) {
    return {
      data: null,
      err: "You have no Reward Boxes to open! Use `/vote` to vote and try again!",
    };
  }

  const drawnRewardRarities = drawRewardRarities(
    voteRewardsProbabilityDistribution,
    numRewards
  );
  const rewardsReceived = addRewardsForDrawnRarities(
    trainer,
    drawnRewardRarities,
    voteRewardsConfig
  );

  // reset rewards
  trainer.voting.rewards = 0;

  // update trainer
  try {
    const saved = await saveTrainerSnapshot(trainer, async (next, filter) => {
      const result = await updateDocument(collectionNames.USERS, filter, {
        $set: { backpack: next.backpack, voting: next.voting, money: next.money },
      });
      return result.modifiedCount > 0 ? next : null;
    });
    if (!saved) {
      logger.error(`Failed to get vote rewards for ${trainer.user.username}.`);
      return { data: null, err: "Error claiming vote rewards." };
    }
    trainer = saved;
  } catch (error) {
    logger.error(error);
    return { data: null, err: "Error claiming vote rewards." };
  }

  // build itemized rewards string
  let rewardsString = `You claimed **${numRewards}** 🎁 Reward Boxes! **Thank you for voting!** Remember to vote again in 12 hours!\n\n`;
  rewardsString += getRewardRaritiesString(drawnRewardRarities, true);
  rewardsString += "\n";
  rewardsString += getFlattenedRewardsString(rewardsReceived);
  rewardsString +=
    "\nSpend your Pokedollars at the `/pokemart` | Use `/gacha` to use your Pokeballs";

  return { data: rewardsString, err: null };
};

/**
 * Emit a trainer event. Trainer events expect a trainer argument, and will mutate and update the trainer in the process.
 * @template {TrainerEventEnum} K
 * @param {K} eventName
 * @param {TrainerEventArgsWithoutEventName<K>} args
 * @returns {Promise<{data?: WithId<Trainer>, err?: string}>}
 */
const emitTrainerEvent = async (eventName, args) => {
  try {
    const { trainer } = args;
    const questOnly = eventName === trainerEventEnum.TRAINED_POKEMON
      || eventName === trainerEventEnum.EVOLVED_POKEMON
      || eventName === trainerEventEnum.UPGRADED_EQUIPMENT || eventName === trainerEventEnum.REROLLED_EQUIPMENT;
    const before = questOnly ? structuredClone(trainer.questData || {}) : null;
    // @ts-ignore
    await emitTrainerEventPure(eventName, args);
    if (before) {
      // These listeners own quests, never resource snapshots.
      const patch = {};
      const filter = { userId: trainer.userId };
      for (const [category, entries] of Object.entries(trainer.questData || {})) {
        for (const [questId, entry] of Object.entries(entries)) {
          const previous = before[category]?.[questId];
          if (isDeepStrictEqual(previous, entry)) continue;
          const path = `questData.${category}.${questId}`;
          patch[path] = entry;
          filter[path] = previous === undefined ? { $exists: false } : { $eq: previous };
        }
      }
      if (!Object.keys(patch).length) return { data: trainer, err: null };
      const saved = await updateDocument(collectionNames.USERS, filter, { $set: patch });
      if (!saved.modifiedCount) return { data: null, err: "Quest progress changed during this action." };
      return { data: trainer, err: null };
    }
    return await updateTrainer(trainer);
  } catch (error) {
    logger.error(error);
  }

  return { data: null, err: "Error emitting trainer event." };
};

module.exports = {
  getTrainer,
  getTrainerFromId,
  refreshTrainer,
  getExtraTrainerInfo,
  getTrainerWithExtraInfo,
  getUserSettings,
  setUserSetting,
  addExpAndMoneyTrainer,
  addExpAndMoney,
  getLevelRewards,
  addVote,
  getVoteRewards,
  updateTrainer,
  saveTrainerSnapshot,
  emitTrainerEvent,
};
