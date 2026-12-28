const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { collectionNames } = require("../../config/databaseConfig");
const { updateDocument } = require("../../database/mongoHandler");
const { timeEnum, upsellEnum } = require("../../enums/miscEnums");
const { getAsyncContext } = require("./asyncContext");

const WEB_UPSELL_LIMIT = 2;
const historyPath = `upsellData.${upsellEnum.WEB_UPSELL}`;

/** Resolve the same public origin and base path as the OAuth return page. */
const webHome = () => {
  if (process.env.WEB_BATTLER_ENABLED !== "true") return null;
  try {
    const site = new URL(process.env.WEB_SITE_ORIGIN);
    if (site.protocol !== "https:" && !(site.protocol === "http:" && site.hostname === "localhost")) {
      return null;
    }
    const home = new URL(process.env.WEB_BASE_PATH || "/", site.origin);
    if (home.origin !== site.origin || home.username || home.password || home.search || home.hash) {
      return null;
    }
    return home;
  } catch {
    return null;
  }
};

/**
 * @param {URL} url
 * @param {boolean} battle
 * @returns {import("discord.js").InteractionReplyOptions}
 */
const webPrompt = (url, battle) => {
  const button = new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel(battle ? "Open battle" : "Open Pokestar")
    .setURL(url.href);
  const row = /** @type {ActionRowBuilder<ButtonBuilder>} */ (new ActionRowBuilder());
  const intro = battle
    ? "Continue this battle on the web!"
    : "Pokestar is on the web! Sign in with Discord to play, manage your Pokémon and claim rewards.";
  return {
    ephemeral: true,
    content: `${intro}\n<${url.href}>\n\nTurn off **Enable Web Upsell** in \`/settings\` to disable both web reminders and battle links.`,
    components: [row.addComponents(button).toJSON()],
  };
};

/**
 * Claim the generic reminder before sending so overlapping interactions cannot
 * both use the same slot. Release only this claim if Discord rejects the send.
 * @param {Trainer} trainer
 * @param {import("discord.js").ChatInputCommandInteraction | import("discord.js").MessageComponentInteraction | import("discord.js").ModalSubmitInteraction} interaction
 * @param {URL} home
 * @returns {Promise<boolean>}
 */
const sendGenericWebUpsell = async (trainer, interaction, home) => {
  const previous = trainer.upsellData[upsellEnum.WEB_UPSELL];
  const timesSeen = previous?.timesSeen ?? 0;
  const now = Date.now();
  if (timesSeen >= WEB_UPSELL_LIMIT || (timesSeen && now - previous.lastSeen < timeEnum.DAY)) {
    return false;
  }
  const next = { timesSeen: timesSeen + 1, lastSeen: now };
  const { modifiedCount } = await updateDocument(collectionNames.USERS, {
    userId: trainer.userId,
    "settings.enableWebUpsell": { $ne: false },
    [historyPath]: previous ?? { $exists: false },
  }, { $set: { [historyPath]: next } });
  if (!modifiedCount) return false;
  try {
    await interaction.followUp(webPrompt(home, false));
    return true;
  } catch (error) {
    await updateDocument(collectionNames.USERS, {
      userId: trainer.userId,
      [historyPath]: next,
    }, previous ? { $set: { [historyPath]: previous } } : { $unset: { [historyPath]: "" } });
    throw error;
  }
};

/**
 * @param {Trainer} trainer
 * @param {import("discord.js").Message | import("discord.js").ChatInputCommandInteraction | import("discord.js").MessageComponentInteraction | import("discord.js").ModalSubmitInteraction} interaction
 * @param {boolean} tutorialShown
 * @returns {Promise<boolean>}
 */
const sendWebUpsell = async (trainer, interaction, tutorialShown) => {
  // A plain message cannot receive a private follow-up. A deferred reply must
  // also be finished before Discord can honor the follow-up's visibility.
  if (!("followUp" in interaction) || !interaction.replied || trainer.settings.enableWebUpsell === false) {
    return false;
  }
  const home = webHome();
  if (!home) return false;
  const { user, startedBattleId } = getAsyncContext();
  if (startedBattleId && user?.id === trainer.userId) {
    home.searchParams.set("battle", startedBattleId);
    await interaction.followUp(webPrompt(home, true));
    return true;
  }
  if (tutorialShown) return false;
  return sendGenericWebUpsell(trainer, interaction, home);
};

module.exports = { sendWebUpsell };
