/* eslint-disable no-param-reassign */
const { v4: uuidv4 } = require("uuid");
const { Battle } = require("../battle/engine/Battle");
const { buildButtonActionRow } = require("../components/buttonActionRow");
const { buildIdConfigSelectRow } = require("../components/idConfigSelectRow");
const {
  backpackItems,
  backpackItemConfig,
} = require("../config/backpackConfig");
const { collectionNames } = require("../config/databaseConfig");
const { eventNames } = require("../config/eventConfig");
const { raids, raidConfig, difficultyConfig } = require("../config/npcConfig");
const {
  QueryBuilder,
  deleteDocuments,
  updateDocument,
} = require("../database/mongoHandler");
const {
  buildRaidListEmbed,
  buildRaidEmbed,
  buildRaidInstanceEmbed,
  buildRaidWinEmbed,
} = require("../embeds/battleEmbeds");
const { logger } = require("../log");
const { drawIterable } = require("../utils/gachaUtils");
const { recordBattleRewards } = require("../battle/service/battleCompletionNotices");
const { addRewards, flattenRewards, getItems, removeItems } = require("../utils/trainerUtils");
const { idFrom, errorlessAsync } = require("../utils/utils");
const {
  RaidNPC,
  getStartTurnSend,
  getCanTrainerAutoBattle,
  getDoesTrainerHaveAutoBattle,
} = require("./battle");
const {
  getDurableBattleService,
  isDurableRaidEnabled,
} = require("./durableBattle");
const { renderBattle } = require("../battle/discord/durableBattleMessages");
const { startDiscordBattle } = require("../battle/discord/startDiscordBattle");
const { generateRandomPokemon, giveNewPokemons } = require("./gacha");
const { validatePartyForBattle } = require("./party");
const { getState, setTtl, setState, deleteState } = require("./state");
const {
  getTrainer,
  updateTrainer,
  getTrainerFromId,
  emitTrainerEvent,
} = require("./trainer");
const { trainerEventEnum } = require("../enums/gameEnums");

/**
 * @param {WithId<Raid>} raid
 */
const updateRaid = async (raid) =>
  updateDocument(
    collectionNames.RAIDS,
    {
      _id: raid._id,
    },
    {
      $set: raid,
    },
  );

/**
 * @param {WithId<Raid>} raid
 */
const deleteRaid = async (raid) => {
  // delete all state IDs
  const stateIds = raid.stateIds || [];
  for (const stateId of stateIds) {
    deleteState(stateId);
  }
  await deleteDocuments(collectionNames.RAIDS, {
    _id: raid._id,
  });
};

/**
 * Return true if TTL not expired
 * @param {WithId<Raid>} raid
 * @returns {Promise<boolean>}
 */
const checkTtl = async (raid) => {
  if (!raid) {
    return false;
  }
  const { ttl } = raid;
  if (ttl < Date.now()) {
    // delete raid
    await deleteRaid(raid);
    return false;
  }
  return true;
};

/**
 * @param {object} param0
 * @param {DiscordUser?=} param0.user
 * @returns {Promise<WithId<Raid>?>}
 */
const getRaidForUser = async ({ user = null } = {}) => {
  const query = new QueryBuilder(collectionNames.RAIDS).setFilter({
    userId: user.id,
  });
  const raid = await query.findOne();

  if (!(await checkTtl(raid))) {
    return null;
  }

  return raid;
};

/**
 * @param {object} param0
 * @param {string?=} param0.raidInstanceId
 * @returns {Promise<WithId<Raid>?>}
 */
const getRaidByInstanceId = async ({ raidInstanceId = null } = {}) => {
  const query = new QueryBuilder(collectionNames.RAIDS).setFilter({
    _id: idFrom(raidInstanceId),
  });
  const raid = await query.findOne();

  if (!(await checkTtl(raid))) {
    return null;
  }

  return raid;
};

/**
 * @param {WithId<Trainer>} trainer
 * @returns {boolean}
 */
const canStartRaid = (trainer) => {
  const numRaidPasses = getItems(trainer, backpackItems.RAID_PASS);
  return numRaidPasses > 0;
};

const onRaidStart = async ({ stateId = null, user = null } = {}) => {
  // get state
  const state = getState(stateId);

  // get raid data
  const { raidId } = state;
  const raidData = raidConfig[raidId];
  if (!raidData) {
    return { send: null, err: "Invalid raid selection" };
  }

  // get difficulty data
  const { difficulty } = state;
  const difficultyData = raidData.difficulties[difficulty];
  if (!difficultyData) {
    return { send: null, err: "Invalid difficulty selection" };
  }

  // get trainer
  const trainer = await getTrainer(user);
  if (trainer.err) {
    return { send: null, err: trainer.err };
  }

  const existingRaid = await getRaidForUser({ user });
  if (existingRaid) {
    return {
      send: null,
      err: "You already have an active raid. Use `/raid` again to view it.",
    };
  }

  if (!canStartRaid(trainer.data)) {
    return {
      send: null,
      err: "You don't have any raid passes. You can get them by beating Professor Willow in `/pve`.",
    };
  }

  // create boss pokemon
  const bossId = raidData.boss;
  const bossData = difficultyData.pokemons.filter(
    (p) => p.speciesId === bossId,
  )[0];
  const raidUserId = uuidv4(); // placeholder ID for raid enemy
  const boss = generateRandomPokemon(raidUserId, bossId, bossData.level, {
    heldItemChance: 0,
    betterIvs: true,
  });
  [boss.remainingHp] = boss.stats;
  boss._id = uuidv4();

  // remove a raid pass
  removeItems(trainer.data, backpackItems.RAID_PASS, 1);
  const updateRes = await updateTrainer(trainer.data);
  if (updateRes.err) {
    return { send: null, err: "Error updating trainer." };
  }

  // create raid
  const raid = {
    userId: user.id,
    raidId,
    raidUserId,
    bossPokemonId: boss._id,
    difficulty,
    boss,
    ttl: Date.now() + difficultyData.ttl,
    participants: {},
    stateIds: [stateId],
  };
  const query = new QueryBuilder(collectionNames.RAIDS).setInsert(raid);
  const res = await query.insertOne();
  if (!res) {
    return { send: null, err: "Failed to create raid" };
  }

  // update state ttl
  setTtl(stateId, Math.floor(difficultyData.ttl / 1000));
  state.raidInstanceId = res.insertedId;
  state.view = "instance";

  return {};
};

/**
 * @param {object} param0
 * @param {string} param0.userId
 * @param {number} param0.damage
 * @param {RaidConfigData} param0.raidData
 * @param {any} param0.difficultyData
 * @param {NpcDifficultyEnum} param0.difficulty
 * @param {any} param0.raid
 * @returns {Promise<{ err?: string, data?: WithId<Trainer>, rewards?: any }>}
 */
const giveRaidRewards = async ({
  userId,
  damage,
  raidData,
  difficultyData,
  difficulty,
  raid,
}) => {
  const trainer = await getTrainerFromId(userId);
  if (trainer.err) {
    return { err: trainer.err };
  }
  const percentDamage = damage / raid.boss.stats[0];

  const backpack = {};
  for (const [backpackCategory, items] of Object.entries(
    difficultyData.backpackPerPercent,
  )) {
    backpack[backpackCategory] = {};
    for (const [itemId, count] of Object.entries(items)) {
      backpack[backpackCategory][itemId] = Math.max(
        Math.floor(count * percentDamage * 100),
        1,
      );
    }
  }
  const rewardsForTrainer = {
    money: Math.max(
      Math.floor(difficultyData.moneyPerPercent * percentDamage * 100),
      1,
    ),
    backpack,
  };
  addRewards(trainer.data, rewardsForTrainer);

  // update trainer
  const updateRes = await updateTrainer(trainer.data);
  if (updateRes.err) {
    return { err: updateRes.err };
  }

  // emit trainer event
  const eventRes = await emitTrainerEvent(trainerEventEnum.DEFEATED_NPC, {
    npcId: raid.raidId,
    difficulty,
    type: "raid",
    trainer: updateRes.data,
  });
  if (eventRes.err) {
    return { err: eventRes.err };
  }

  // if damage >= 10%, shinyChance chance of shiny
  const shinyChance = trainer.data.hasJirachi
    ? difficultyData.shinyChance * 2
    : difficultyData.shinyChance;
  const receivedShiny = percentDamage >= 0.1 && Math.random() < shinyChance;
  if (!receivedShiny) {
    return { data: eventRes.data, rewards: rewardsForTrainer };
  }

  // give shiny
  // get random shiny pokemon
  const speciesId = drawIterable(raidData.shinyRewards, 1)[0];
  const giveRes = await giveNewPokemons(trainer.data, [speciesId]);
  if (giveRes.err) {
    return { err: giveRes.err };
  }
  rewardsForTrainer.shiny = speciesId;

  return {
    data: eventRes.data,
    rewards: rewardsForTrainer,
  };
};

/**
 * @param {any} raid
 * @param {{strict?: boolean, grants?: import("../battle/service/battleCompletionNotices").BattleGrants}=} options
 */
const onRaidWin = async (raid, { strict = false, grants } = {}) => {
  // ensure raid is valid
  const { raidId } = raid;
  const raidData = /** @type {RaidConfigData?} */ (raidConfig[raidId]);
  if (!raidData) {
    return;
  }
  const { difficulty } = /** @type {{difficulty: NpcDifficultyEnum}} */ (raid);
  const difficultyData = raidData.difficulties[difficulty];
  if (!difficultyData) {
    return;
  }

  // add 10% damage to owner
  const ownerId = raid.userId;
  raid.participants[ownerId] =
    (raid.participants[ownerId] || 1) + raid.boss.stats[0] * 0.1;

  // calculate rewards
  const rewards = {};
  const promiseData = Object.entries(raid.participants).map(
    ([userId, damage]) => ({
      userId,
      promise: giveRaidRewards({
        userId,
        damage,
        raidData,
        difficultyData,
        difficulty,
        raid,
      }),
    }),
  );

  const promiseResults = await Promise.allSettled(
    promiseData.map((p) => p.promise),
  );
  const failedRecipients = [];
  for (const [index, promiseResult] of promiseResults.entries()) {
    if (promiseResult.status === "fulfilled" && !promiseResult.value?.err) {
      const { userId } = promiseData[index];
      rewards[userId] = promiseResult.value.rewards;
    } else {
      failedRecipients.push(promiseData[index].userId);
      logger.error(
        "Error giving raid rewards",
        promiseResult.status === "rejected"
          ? promiseResult.reason
          : promiseResult.value?.err,
      );
    }
  }

  // hacky: remove 10% damage from owner
  raid.participants[ownerId] -= raid.boss.stats[0] * 0.1;
  if (strict && failedRecipients.length > 0) {
    throw new Error(`Failed raid rewards for ${failedRecipients.join(", ")}`);
  }

  if (grants) {
    for (const [userId, payout] of Object.entries(rewards)) {
      recordBattleRewards(grants, userId, flattenRewards(payout));
    }
  }

  // reply to all messages
  const stateIds = raid.stateIds || [];
  for (const stateId of stateIds) {
    try {
      const state = getState(stateId, false);
      const embed = buildRaidWinEmbed(raid, rewards);
      errorlessAsync(async () => {
        await state.messageRef.reply({
          embeds: [embed],
        });
      });
    } catch (err) {
      // pass
    }
  }

  // delete raid
  await deleteRaid(raid);
};

const getBattleEndCallbacks = (
  raidInstanceId,
  user,
  remainingHp,
  { strict = false, grants = undefined } = {},
) => {
  const raidCallback = async (battle) => {
    const raid = await getRaidByInstanceId({ raidInstanceId });
    if (!raid) {
      if (strict) throw new Error("Raid instance expired before completion");
      battle.addToLog("**This raid has expired.**");
      return;
    }

    // validate raid
    // if user is participant, return
    if (raid.participants[user.id]) {
      if (strict) throw new Error("Raid participant already recorded");
      battle.addToLog("**You have already participated in this raid.**");
      return;
    }

    // check if raid defeated (this should never happen)
    if (raid.boss.remainingHp <= 0) {
      if (strict) throw new Error("Raid already defeated before completion");
      // raid defeated
      battle.addToLog("**The raid has already been defeated!**");
      await deleteRaid(raid);
      return;
    }

    // get info of boss
    const bossPokemon = battle.allPokemon[raid.bossPokemonId];
    const newRemainingInstanceHp = Math.min(remainingHp, bossPokemon.hp);
    let damageDealt = remainingHp - newRemainingInstanceHp;
    const newRemainingHp = Math.max(raid.boss.remainingHp - damageDealt, 0);
    // adjust damage dealt in case of overflow
    damageDealt = Math.max(raid.boss.remainingHp - newRemainingHp, 1);
    const percentRemainingHp = Math.floor(
      (newRemainingHp / bossPokemon.maxHp) * 100,
    );
    const percentDamageDealt = Math.floor(
      (damageDealt / bossPokemon.maxHp) * 100,
    );
    battle.addToLog(
      `**You dealt ${damageDealt} (${percentDamageDealt}%) damage to ${bossPokemon.name}! ${bossPokemon.name} has ${newRemainingHp} (${percentRemainingHp}%) HP remaining.**`,
    );

    // update boss hp
    raid.boss.remainingHp = newRemainingHp;
    // update participants
    raid.participants[user.id] = damageDealt;
    const update = await updateRaid(raid);
    if (strict && update.modifiedCount !== 1) {
      throw new Error("Failed to update raid instance");
    }

    // update state messages
    const stateIds = raid.stateIds || [];
    for (const stateId of stateIds) {
      try {
        const state = getState(stateId, false);
        // view existing raid
        const embed = buildRaidInstanceEmbed(raid);
        errorlessAsync(
          async () =>
            await state.messageRef.edit({
              embeds: [embed],
            }),
        );
      } catch (err) {
        // pass
      }
    }

    // check if raid defeated
    if (raid.boss.remainingHp <= 0) {
      // raid defeated
      battle.addToLog("**The raid has been defeated!**");
      if (strict) {
        await onRaidWin(raid, { strict: true, grants });
      } else {
        onRaidWin(raid);
      }
    }
  };

  return {
    loseCallback: raidCallback,
    winCallback: raidCallback,
  };
};

/**
 * Reconstruct the raid completion action from data stored with the battle.
 * @param {Battle} battle
 * @param {{participantId: string, raidInstanceId: string, startingHp: number}} mode
 * @param {import("../battle/service/battleCompletionNotices").BattleGrants=} grants
 */
const applyDurableRaidCompletion = async (battle, mode, grants) => {
  const user = battle.users[mode.participantId];
  if (!user) throw new Error("Stored raid participant is missing");
  const before = battle.log.length;
  const { winCallback } = getBattleEndCallbacks(
    mode.raidInstanceId,
    user,
    mode.startingHp,
    { strict: true, grants },
  );
  await winCallback(battle);
  return battle.log.slice(before).join("\n");
};

const createRaidBattle = ({ raid, state, user, trainer, party, durable }) => {
  const { raidId, difficulty, raidUserId, boss } = raid;
  const raidData = raidConfig[raidId];
  const raidDifficultyData = raidData.difficulties[difficulty];
  const npc = new RaidNPC(raidData, difficulty, raidUserId, boss, state);
  npc.setPokemon(raidData, difficulty);
  const rewardMultipliers =
    raidDifficultyData.rewardMultipliers ||
    difficultyConfig[difficulty].rewardMultipliers;
  const autoBattleCost = 20;
  const battle = new Battle({
    ...rewardMultipliers,
    npcId: raidId,
    difficulty,
    canAuto: !getCanTrainerAutoBattle(trainer, autoBattleCost).err,
    autoBattleCost,
    shouldShowAutoBattle: !getDoesTrainerHaveAutoBattle(trainer).err,
    ...(durable
      ? {}
      : getBattleEndCallbacks(state.raidInstanceId, user, boss.remainingHp)),
  });
  battle.addTeam("Raid", true);
  battle.addTrainer(npc, npc.party.pokemons, "Raid", npc.party.rows, npc.party.cols);
  battle.addTeam("Player", false);
  battle.addTrainer(trainer, party, "Player");
  return {
    battle,
    mode: {
      type: "raid",
      raidInstanceId: String(state.raidInstanceId),
      participantId: user.id,
      startingHp: boss.remainingHp,
    },
  };
};

const onRaidAccept = async ({ stateId = null, user = null } = {}) => {
  // get state
  const state = getState(stateId, false);

  // get raid
  const raid = await getRaidByInstanceId({
    raidInstanceId: state.raidInstanceId,
  });
  if (!raid) {
    deleteState(stateId);
    return { send: null, err: "This raid has expired." };
  }
  const { raidId, difficulty, participants } = raid;

  // validate raid
  // if user is participant, return
  if (participants[user.id]) {
    return { send: null, err: "You have already participated in this raid." };
  }
  const raidData = raidConfig[raidId];
  if (!raidData) {
    return { send: null, err: "Invalid raid selection" };
  }
  const raidDifficultyData = raidData.difficulties[difficulty];
  if (!raidDifficultyData) {
    return { send: null, err: "Invalid difficulty selection" };
  }

  // get trainer
  const trainer = await getTrainer(user);
  if (trainer.err) {
    return { send: null, err: trainer.err };
  }

  // validate party
  const validate = await validatePartyForBattle(trainer.data);
  if (validate.err) {
    return { err: validate.err };
  }

  const durable = isDurableRaidEnabled();
  const { battle, mode } = createRaidBattle({
    raid,
    state,
    user,
    trainer: trainer.data,
    party: validate.data,
    durable,
  });

  if (durable) {
    const service = await getDurableBattleService();
    const started = await startDiscordBattle(service, user.id, {
      battle,
      mode,
      modeDeadlineAt: new Date(raid.ttl),
    });
    return {
      send: await renderBattle(service, started.battleId, user.id),
      err: null,
    };
  }

  battle.start();
  const raidStateId = setState({ battle, userId: user.id }, 300);
  return { send: await getStartTurnSend(battle, raidStateId), err: null };
};

const buildRaidSend = async ({ stateId = null, user = null } = {}) => {
  // get state
  const state = getState(stateId);

  // get trainer
  let trainer = await getTrainer(user);
  if (trainer.err) {
    return { send: null, err: trainer.err };
  }
  trainer = trainer.data;

  // check if trainer has active raid
  const existingRaid = await getRaidForUser({ user });

  const send = {
    content: "",
    embeds: [],
    components: [],
  };
  if (existingRaid) {
    // attempt to append state Ids
    const stateIds = existingRaid.stateIds || [];
    if (!stateIds.includes(stateId)) {
      if (stateIds.length >= 10) {
        // remove oldest state
        const removeStateId = stateIds.shift();
        deleteState(removeStateId);
      }
      stateIds.push(stateId);
    }
    existingRaid.stateIds = stateIds;
    await updateRaid(existingRaid);

    // set state ttl
    const newStateTtl = existingRaid.ttl - Date.now();
    if (newStateTtl > 0) {
      setTtl(stateId, Math.floor(newStateTtl / 1000));
    }

    state.raidInstanceId = existingRaid._id;
    state.view = "instance";

    // view existing raid
    const embed = buildRaidInstanceEmbed(existingRaid);
    send.embeds.push(embed);

    // add accept button
    const acceptButtonData = {
      stateId,
    };
    const acceptButtonConfigs = [
      {
        label: "Battle!",
        disabled: false,
        data: acceptButtonData,
      },
    ];
    const acceptButtonRow = buildButtonActionRow(
      acceptButtonConfigs,
      eventNames.RAID_ACCEPT,
    );
    send.components.push(acceptButtonRow);
  } else if (state.view === "list") {
    // list raids
    const embed = buildRaidListEmbed();
    send.embeds.push(embed);

    // build raid list select
    const raidSelectRowData = {
      stateId,
    };
    const raidSelectRow = buildIdConfigSelectRow(
      Object.values(raids),
      raidConfig,
      "Select a Raid to battle:",
      raidSelectRowData,
      eventNames.RAID_SELECT,
      false,
    );
    send.components.push(raidSelectRow);
  } else if (state.view === "raid") {
    // view raid
    const { raidId } = state;
    const raidData = raidConfig[raidId];
    if (!raidData) {
      return { send: null, err: "Invalid raid selection" };
    }

    const embed = buildRaidEmbed(raidId);
    send.embeds.push(embed);

    const raidPassData = backpackItemConfig[backpackItems.RAID_PASS];
    send.content = `You have ${getItems(trainer, backpackItems.RAID_PASS)} ${
      raidPassData.emoji
    }.`;

    // build difficulty select
    const difficultySelectData = {
      stateId,
    };
    const difficultyButtonConfigs = Object.keys(raidData.difficulties).map(
      (difficulty) => ({
        label: difficultyConfig[difficulty].name,
        disabled: !canStartRaid(trainer),
        data: {
          ...difficultySelectData,
          difficulty,
        },
        emoji: raidPassData.emoji,
      }),
    );
    const difficultyRow = buildButtonActionRow(
      difficultyButtonConfigs,
      eventNames.RAID_START,
    );
    send.components.push(difficultyRow);

    // build return button
    const returnData = {
      stateId,
    };
    const returnButtonConfigs = [
      {
        label: "Return",
        disabled: false,
        data: returnData,
      },
    ];
    const returnRow = buildButtonActionRow(
      returnButtonConfigs,
      eventNames.RAID_RETURN,
    );

    send.components.push(returnRow);
  }

  return { send, err: null };
};

const cleanupRaids = async () => {
  const query = new QueryBuilder(collectionNames.RAIDS).setFilter({
    ttl: { $lt: Date.now() },
  });

  let numRaidsCleaned = 0;
  const existingRaids = await query.find();
  for (const raid of existingRaids) {
    try {
      await checkTtl(raid);
      numRaidsCleaned += 1;
    } catch (err) {
      // pass
    }
  }
  logger.info(`Cleaned ${numRaidsCleaned} raids`);
};

module.exports = {
  onRaidStart,
  onRaidAccept,
  applyDurableRaidCompletion,
  createRaidBattle,
  onRaidWin,
  buildRaidSend,
  cleanupRaids,
};
