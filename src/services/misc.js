// im really not sure where to put these sorry

const { ButtonStyle } = require("discord.js");
const { buildButtonActionRow } = require("../components/buttonActionRow");
const { collectionNames } = require("../config/databaseConfig");
const { newTutorialStages } = require("../config/questConfig");
const { updateDocument } = require("../database/mongoHandler");
const { timeEnum, upsellEnum } = require("../enums/miscEnums");
const { logger } = require("../log");
const { generateTutorialStateId } = require("../utils/questUtils");
const { attemptToReply } = require("../utils/utils");
const {
  hasTrainerMetCurrentTutorialStageRequirements,
  hasTrainerMetTutorialStageRequirements,
} = require("./quest");
const { getState, deleteState } = require("./state");
const { getTrainer } = require("./trainer");
const { eventNames } = require("../config/eventConfig");
const { getAsyncContext } = require("./bot/asyncContext");
const { sendWebUpsell } = require("./bot/webUpsell");

const TUTORIAL_UPSELL_TIME_1 = timeEnum.DAY;
const TUTORIAL_UPSELL_TIME_2 = 3 * timeEnum.DAY;

/**
 * @param {object} param0
 * @param {DiscordUser} param0.user
 * @returns {Promise<{
 *  hasCompletedCurrentTutorialStage?: boolean,
 *  hasCompletedCurrentTutorialStateStage?: boolean,
 *  currentTutorialStateStage?: TutorialStageEnum,
 * }>}
 */
const getPreInteractionUpsellData = async ({ user }) => {
  const { data: trainer, err } = await getTrainer(user);
  if (err || !trainer) {
    return {};
  }

  const hasCompletedCurrentTutorialStage =
    await hasTrainerMetCurrentTutorialStageRequirements(trainer);

  const tutorialStateId = generateTutorialStateId(user.id);
  const tutorialState = getState(tutorialStateId);
  let currentTutorialStateStage;
  let hasCompletedCurrentTutorialStateStage = false;
  if (tutorialState) {
    const rootState = getState(tutorialState.rootStateId);
    if (!rootState) {
      deleteState(tutorialStateId); // delete state if root state is missing and proceed
    } else {
      currentTutorialStateStage = tutorialState.currentStage;
      hasCompletedCurrentTutorialStateStage =
        await hasTrainerMetTutorialStageRequirements(
          trainer,
          currentTutorialStateStage
        );
    }
  }

  return {
    hasCompletedCurrentTutorialStage, // has completed current stage trainer is "on"
    hasCompletedCurrentTutorialStateStage, // has completed current stage trainer has open in /tutorial
    currentTutorialStateStage,
  };
};

const tutorialButtonComponent = buildButtonActionRow(
  [
    {
      emoji: "👉",
      label: "Go to Tutorial",
      data: {},
      style: ButtonStyle.Success,
      disabled: false,
    },
  ],
  eventNames.TUTORIAL_UPSELL_BUTTON
);

const makeQuestButtonComponent = (questType, questId) =>
  buildButtonActionRow(
    [
      {
        emoji: "👉",
        label: "Go to Quest",
        data: { type: questType, questId },
        style: ButtonStyle.Success,
        disabled: false,
      },
    ],
    eventNames.QUEST_UPSELL_BUTTON
  );

/**
 * @param {WithId<Trainer>} trainer
 * @param {import("discord.js").Message | import("discord.js").ChatInputCommandInteraction | import("discord.js").MessageComponentInteraction | import("discord.js").ModalSubmitInteraction} interaction
 * @param {Awaited<ReturnType<getPreInteractionUpsellData>>} preInteractionUpsellData
 * @returns {Promise<boolean>} Whether a tutorial prompt took priority.
 */
const sendTutorialUpsell = async (trainer, interaction, preInteractionUpsellData) => {
  const { hasCompletedCurrentTutorialStage } = preInteractionUpsellData;
  const { upsellData } = trainer;
  const currentTime = Date.now();

  // tutorial completion upsell
  const { lastSeen = 0, timesSeen = 0 } =
    upsellData[upsellEnum.TUTORIAL_UPSELL] || {};
  const tutorialStateId = generateTutorialStateId(trainer.userId);
  const tutorialState = getState(tutorialStateId);
  const shouldShowUpsellBasedOnTutorialStateStage =
    tutorialState?.currentStage &&
    tutorialState.currentStage ===
      preInteractionUpsellData.currentTutorialStateStage &&
    preInteractionUpsellData.hasCompletedCurrentTutorialStateStage === false &&
    (await hasTrainerMetTutorialStageRequirements(
      trainer,
      tutorialState.currentStage
    ));
  if (
    shouldShowUpsellBasedOnTutorialStateStage ||
      (hasCompletedCurrentTutorialStage === false &&
        (await hasTrainerMetCurrentTutorialStageRequirements(trainer)))
  ) {
    // attempt to update tutorial state
    if (tutorialState?.refreshTutorialState) {
      await tutorialState.refreshTutorialState();
    }

    // skip if haven't yet seen first tutorial upsell
    if (timesSeen !== 0) {
      // A stored tutorial response can be edited but cannot send a private reply.
      await attemptToReply(interaction, {
        content: "🎉 You have completed a tutorial stage! 🎉 **Press the button** or use `/tutorial` to claim your **rewards.**\n\nYou can disable this notification in your `/settings`.",
        ephemeral: true,
        components: [tutorialButtonComponent],
      });
      return true;
    }
  }

  // tutorial upsell
  let shouldShowTutorialUpsell = false;
  let shouldComputeTutorialUpsell = false;
  if (timesSeen === 0) {
    shouldShowTutorialUpsell = true;
    shouldComputeTutorialUpsell = true;
  } else if (
    timesSeen === 1 &&
    currentTime - lastSeen >= TUTORIAL_UPSELL_TIME_1
  ) {
    shouldComputeTutorialUpsell = true;
  } else if (
    timesSeen < 4 &&
    currentTime - lastSeen >= TUTORIAL_UPSELL_TIME_2
  ) {
    shouldComputeTutorialUpsell = true;
  }
  if (shouldComputeTutorialUpsell) {
    let upsellToShow;
    if (timesSeen === 0) {
      upsellToShow = {
        content:
          "New to Pokestar? **Press the button** and take the tutorial to learn the bot and get **a ton of 🎉 rewards!** Or, use `/tutorial` to begin.\n\nYou can disable this notification in your `/settings`.",
        ephemeral: true,
        components: [tutorialButtonComponent],
      };
    } else {
      // compute if upsell should be shown
      const promises = [];
      for (const tutorialStage of newTutorialStages) {
        if (trainer.tutorialData.completedTutorialStages[tutorialStage]) {
          continue;
        }

        promises.push(
          hasTrainerMetTutorialStageRequirements(trainer, tutorialStage)
        );
      }
      if ((await Promise.all(promises)).some((x) => x)) {
        upsellToShow = {
          content:
            "You have unclaimed tutorial **🎉 rewards!** Press the button or use `/tutorial` to claim them.\n\nYou can disable this notification in your `/settings`.",
          ephemeral: true,
          components: [tutorialButtonComponent],
        };
        shouldShowTutorialUpsell = true;
      }
    }

    if (shouldShowTutorialUpsell) {
      await attemptToReply(interaction, upsellToShow);
    }

    // update upsell data
    const history = {
      lastSeen: currentTime, // update last seen so we don't constantly recompute tutorial completions
      timesSeen: shouldShowTutorialUpsell ? timesSeen + 1 : timesSeen,
    };

    await updateDocument(collectionNames.USERS, { userId: trainer.userId }, {
      $set: { [`upsellData.${upsellEnum.TUTORIAL_UPSELL}`]: history },
    }).catch((error) => logger.error(error));
  }
  return shouldShowTutorialUpsell;
};

/**
 * A new battle gets its link even when a tutorial prompt is due. Otherwise
 * send just the first eligible prompt: tutorial, web, then quest.
 * @param {object} param0
 * @param {import("discord.js").Message | import("discord.js").ChatInputCommandInteraction | import("discord.js").MessageComponentInteraction | import("discord.js").ModalSubmitInteraction} param0.interaction
 * @param {DiscordUser} param0.user
 * @param {Awaited<ReturnType<getPreInteractionUpsellData>>} param0.preInteractionUpsellData
 */
const sendUpsells = async ({
  interaction,
  user,
  preInteractionUpsellData = {},
}) => {
  const { data: trainer, err } = await getTrainer(user);
  if (err || !trainer) return;
  const { enableQuestUpsell } = trainer.settings;
  const tutorialShown = enableQuestUpsell && await sendTutorialUpsell(
    trainer, interaction, preInteractionUpsellData
  ).catch((error) => {
    logger.error(error);
    return false;
  });
  const webShown = await sendWebUpsell(trainer, interaction, tutorialShown);
  if (tutorialShown || webShown) return;

  const asyncContext = getAsyncContext();
  if (asyncContext.completedQuest && enableQuestUpsell) {
    const upsellToShow = {
      content:
        "🎉 You have **completed** a quest! 🎉 Click the **button** or use `/quest` to claim your **🎁 rewards.**\n\nYou can disable this notification in your `/settings`.",
      ephemeral: true,
      components: [
        makeQuestButtonComponent(
          asyncContext.completedQuest.questType,
          asyncContext.completedQuest.questId
        ),
      ],
    };
    await attemptToReply(interaction, upsellToShow);
  }
};

module.exports = {
  getPreInteractionUpsellData,
  sendUpsells,
};
