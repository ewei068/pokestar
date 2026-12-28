const { backpackItemConfig } = require("../config/backpackConfig");
const { collectionNames } = require("../config/databaseConfig");
const { questTypeEnum, newTutorialConfig, newTutorialStages } = require("../config/questConfig");
const { pokemonConfig } = require("../config/pokemonConfig");
const { findAndUpdateDocument, findDocuments } = require("../database/mongoHandler");
const { emojis } = require("../enums/emojis");
const { trainerEventEnum } = require("../enums/gameEnums");
const { pokemonIdEnum } = require("../enums/pokemonEnums");
const { flattenRewards } = require("../utils/trainerUtils");
const { getFullUTCDate } = require("../utils/utils");
const { emitTrainerEventPure } = require("./game/gameEvent");
const { trainerGifts } = require("./trainerRewards");
const { NUM_DAILY_REWARDS } = require("../config/trainerConfig");
const {
  getAchievements, getDailyQuests, getQuestConfigData, getAndSetQuestData,
  getCurrentQuestStageForDisplay, formatQuestDisplayData, checkAndProgressQuest,
  claimQuestRewardsForTrainer, tryCompleteAllQuestStagesForTrainer, collectQuestClaims,
} = require("./quest");

/** @typedef {{id: QuestEnum, type: QuestTypeEnum, stage: number}} QuestTarget */
/** @typedef {{requestId: string, day: number, revision: number, target: QuestTarget | null}} QuestClaim */
/** @typedef {{kind: "money", quantity: number} | {kind: "item", name: string, quantity: number, icon: string | null}} QuestRewardRow */
/** @typedef {{summary: string, rewards: QuestRewardRow[]}} QuestReceipt */
/** @typedef {{command: QuestClaim, receipt: QuestReceipt}} StoredQuestReceipt */
/** @typedef {WithId<Trainer> & {webQuestReceipts?: StoredQuestReceipt[]}} QuestTrainer */

class QuestRewardError extends Error {
  /**
   * @param {string} code
   * @param {number=} status
   */
  constructor(code, status = 409) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

const questIcons = {
  [emojis.POKEBALL]: "items/poke-ball.png",
  [emojis.POWER_WEIGHT]: "equipment/power-weight.png",
  [emojis.RED]: "quests/red.png",
  [emojis.DREAM_CARD]: "quests/dream-card.png",
  [emojis.ARMORED_MEWTWO]: "quests/armored-mewtwo.png",
  [pokemonConfig[pokemonIdEnum.DARKRAI].emoji]: "quests/darkrai.png",
  [pokemonConfig[pokemonIdEnum.MEW].emoji]: "quests/mew.png",
  [pokemonConfig[pokemonIdEnum.JIRACHI].emoji]: "quests/jirachi.png",
  [pokemonConfig[pokemonIdEnum.DEOXYS].emoji]: "quests/deoxys-normal.png",
  [pokemonConfig[pokemonIdEnum.CELEBI].emoji]: "quests/celebi.png",
  [pokemonConfig[pokemonIdEnum.ARCEUS].emoji]: "quests/arceus.png",
};

/** @type {Partial<Record<QuestEnum, {name: string, requirement: string}>>} */
const questCopy = {
  gachaPokemon: { name: "Catch Pokémon", requirement: "Catch Pokémon from any banner." },
  defeatTrainers: { name: "Defeat trainers", requirement: "Win battles against NPC trainers." },
  upgradeEquipment: { name: "Upgrade equipment", requirement: "Upgrade a Pokémon's equipment." },
  evolvePokemon: { name: "Evolve Pokémon", requirement: "Evolve your Pokémon." },
  evTrain: { name: "EV train", requirement: "Train your Pokémon to earn EVs." },
  claimDailyRewards: { name: "Claim daily rewards", requirement: "Claim your daily gift in Rewards." },
  completeDailyQuest: { name: "Complete daily quests", requirement: "Claim rewards from daily quests." },
};

/** @param {string} emoji */
const questArt = (emoji = "") => ({
  icon: questIcons[emoji] || null,
  emoji: !emoji || emoji.startsWith("<") ? null : emoji,
});

/** @param {FlattenedRewards} rewards @returns {QuestRewardRow[]} */
const rewardRows = (rewards) => {
  /** @type {QuestRewardRow[]} */
  const rows = [];
  if (rewards.money) rows.push({ kind: "money", quantity: rewards.money });
  if (rewards.dreamCards) {
    rows.push({ kind: "item", name: "Dream Cards", quantity: rewards.dreamCards, icon: questIcons[emojis.DREAM_CARD] });
  }
  for (const [id, quantity] of Object.entries(rewards.backpack || {})) {
    const item = backpackItemConfig[id];
    const name = item.name.replace(/^(Poke|Great|Ultra|Master)ball$/, "$1 Ball").replace("Poke Ball", "Poké Ball");
    rows.push({ kind: "item", name, quantity, icon: "icon" in item ? item.icon : null });
  }
  return rows;
};

/**
 * @param {QuestEnum} id
 * @param {string} name
 * @param {number} stage
 */
const questName = (id, name, stage) => questCopy[id]?.name ?? name.replace(new RegExp(`: ${stage + 1}$`), "")
  .replaceAll("Pokemon", "Pokémon")
  .replaceAll("Pokeballs", "Poké Balls").replaceAll("Pokémon Limit", "Pokémon limit");

/**
 * @param {QuestTrainer} trainer
 * @param {QuestEnum} id
 * @param {QuestTypeEnum} type
 */
const describeQuest = async (trainer, id, type) => {
  const config = getQuestConfigData(id, type);
  const entry = getAndSetQuestData(trainer, id, type);
  await checkAndProgressQuest(trainer, config, entry);
  const stage = getCurrentQuestStageForDisplay(config, entry);
  const detail = formatQuestDisplayData(trainer, id, type);
  return {
    id, type, stage, ...questArt(config.formatEmoji({ stage })),
    name: questName(id, detail.name, stage),
    requirement: questCopy[id]?.requirement ?? detail.requirementString.replace(/<a?:\w+:\d+>/g, "")
      .replace(/ with `\/(?:dungeons|battletower|equipment)`$/, "")
      .replace("with `/pokemart`", "in Pokemart")
      .replace(/ with `(\/\w+)`$/, " in Discord with $1")
      .replace(/[`*]/g, "").replace(/\s+/g, " ")
      .replaceAll("Pokemon", "Pokémon").replaceAll("Pokeballs", "Poké Balls").trim(),
    progress: detail.progress,
    target: detail.progressRequirement,
    state: detail.completionStatus,
    rewards: rewardRows(flattenRewards(detail.rewards)),
  };
};

/** @param {TutorialStageEnum} stage */
const tutorialName = (stage) => newTutorialConfig[stage].name
  .replaceAll("Pokeballs", "Poké Balls").replaceAll("Pokemon", "Pokémon");

/** @param {WithId<Trainer>} trainer */
const describeTutorial = async (trainer) => {
  const { currentTutorialStage: current, completedTutorialStages } = trainer.tutorialData;
  const stages = await Promise.all(newTutorialStages.filter(id => id !== "completed").map(async id => {
    const config = newTutorialConfig[id];
    /** @type {"fullyComplete" | "complete" | "incomplete"} */
    let state = "incomplete";
    if (completedTutorialStages[id]) state = "fullyComplete";
    else if (await config.checkRequirements(trainer)) state = "complete";
    return { id, state, name: tutorialName(id), ...questArt(config.emoji), rewards: rewardRows(flattenRewards(config.rewards)) };
  }));
  return { current, reminders: trainer.settings.enableQuestUpsell !== false,
    claimedCount: Object.keys(completedTutorialStages).length, stages };
};

/** @param {QuestTrainer} trainer */
const getQuestRewards = async (trainer) => {
  // Keep the countdown and eligibility on the same refreshed trainer day.
  const day = getFullUTCDate(new Date(trainer.lastCorrected));
  const [daily, achievements, tutorial] = await Promise.all([
    Promise.all(getDailyQuests().map(id => describeQuest(trainer, id, questTypeEnum.DAILY))),
    Promise.all(getAchievements().map(id => describeQuest(trainer, id, questTypeEnum.ACHIEVEMENT))),
    describeTutorial(trainer),
  ]);
  const gifts = trainerGifts(trainer, day);
  const dailyRows = rewardRows(gifts.daily.rewards);
  if (!gifts.daily.claimed) dailyRows.push({
    kind: "item", name: "Random Poké Balls", quantity: NUM_DAILY_REWARDS, icon: "poke-ball.png",
  });
  return { day, revision: trainer.webQuestClaimRevision ?? 0, daily, achievements, tutorial,
    gifts: {
      resetAt: gifts.resetAt,
      daily: { ...gifts.daily, rewards: dailyRows },
      levels: { ...gifts.levels, rewards: rewardRows(gifts.levels.rewards) },
    },
    available: [...daily, ...achievements].some(quest => quest.state === "complete") };
};

/**
 * @param {QuestTrainer} trainer
 * @param {QuestClaim} command
 */
const savedReceipt = (trainer, command) => {
  const found = trainer.webQuestReceipts?.find(saved => saved.command.requestId === command.requestId);
  if (!found) return null;
  const previous = found.command;
  if (command.day !== previous.day || command.revision !== previous.revision ||
      command.target?.type !== previous.target?.type || command.target?.id !== previous.target?.id ||
      command.target?.stage !== previous.target?.stage) {
    throw new QuestRewardError("quest_id_conflict");
  }
  return found.receipt;
};

/**
 * @param {QuestTrainer} trainer
 * @param {QuestTarget} target
 * @param {FlattenedRewards} accumulator
 */
const claimStage = async (trainer, target, accumulator) => {
  const entry = getAndSetQuestData(trainer, target.id, target.type);
  if (entry.stage !== target.stage) throw new QuestRewardError("quest_changed");
  await checkAndProgressQuest(trainer, getQuestConfigData(target.id, target.type), entry);
  const { err, completedStage } = await claimQuestRewardsForTrainer(
    trainer, target.id, target.type, { accumulator }
  );
  if (err) throw new QuestRewardError("quest_changed");
  return [{ questId: target.id, questType: target.type, stage: completedStage }];
};

/**
 * @param {QuestTrainer} trainer
 * @param {QuestClaim} command
 * @returns {Promise<QuestReceipt>}
 */
const claimQuestRewards = async (trainer, command) => {
  const previous = savedReceipt(trainer, command);
  if (previous) return previous;
  const { target, day, revision } = command;
  if (day !== getFullUTCDate() || revision !== (trainer.webQuestClaimRevision ?? 0)) {
    throw new QuestRewardError("quest_changed");
  }
  if (target?.type === questTypeEnum.DAILY && !getDailyQuests().some(id => id === target.id)) {
    throw new QuestRewardError("quest_changed");
  }

  const originalQuestData = structuredClone(trainer.questData);
  /** @type {FlattenedRewards} */
  const accumulator = {};
  const claimed = target ? await claimStage(trainer, target, accumulator) : await collectQuestClaims(trainer, accumulator);
  if (!claimed.length) throw new QuestRewardError("quest_changed");

  const eventName = trainerEventEnum.COMPLETED_QUESTS;
  await emitTrainerEventPure(eventName, { eventName, quests: claimed, trainer });
  if (!target) {
    const bonus = await tryCompleteAllQuestStagesForTrainer(trainer, "completeDailyQuest", questTypeEnum.DAILY, { accumulator });
    if (bonus.questsCompleted.length) {
      await emitTrainerEventPure(eventName, { eventName, quests: bonus.questsCompleted, trainer });
      claimed.push(...bonus.questsCompleted);
    }
  }
  if (day !== getFullUTCDate()) throw new QuestRewardError("quest_changed");

  const first = claimed[0];
  const config = getQuestConfigData(first.questId, first.questType);
  const name = questName(first.questId, config.formatName({ stage: first.stage }), first.stage);
  const stageLabel = first.questType === questTypeEnum.DAILY ? name : `${name} · Stage ${first.stage + 1}`;
  const summary = claimed.length > 1 ? `${claimed.length} quest and achievement rewards` : stageLabel;
  const receipt = { summary, rewards: rewardRows(accumulator) };
  const inc = { webQuestClaimRevision: 1 };
  if (accumulator.money) inc.money = accumulator.money;
  if (accumulator.dreamCards) inc.dreamCards = accumulator.dreamCards;
  for (const [id, quantity] of Object.entries(accumulator.backpack || {})) {
    inc[`backpack.${backpackItemConfig[id].category}.${id}`] = quantity;
  }
  // A trainer document contains both claim progress and the payout. Match the
  // snapshot that produced the receipt, and write all three together.
  const changed = await findAndUpdateDocument(collectionNames.USERS, {
    userId: trainer.userId, questData: originalQuestData,
    webQuestClaimRevision: trainer.webQuestClaimRevision ?? { $exists: false },
  }, {
    $set: { questData: trainer.questData },
    $inc: inc,
    $push: { webQuestReceipts: { $each: [{ command, receipt }], $slice: -20 } },
  }, { upsert: false, returnDocument: "after" });
  if (changed.value) return receipt;

  // A concurrent copy of the same request may have saved the receipt first.
  const [latest] = /** @type {QuestTrainer[]} */ (await findDocuments(collectionNames.USERS, { userId: trainer.userId }));
  const replay = latest && savedReceipt(latest, command);
  if (replay) return replay;
  throw new QuestRewardError("quest_changed");
};

module.exports = { getQuestRewards, claimQuestRewards, QuestRewardError, tutorialName, rewardRows };
