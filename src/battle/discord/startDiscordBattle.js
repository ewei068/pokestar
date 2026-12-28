const { getAsyncContext } = require("../../services/bot/asyncContext");

/**
 * Capture only a new, playable battle in the acting player's Discord interaction.
 * @param {import("../service/BattleService").BattleService} service
 * @param {string} userId
 * @param {Parameters<import("../service/BattleService").BattleService["start"]>[0]} options
 */
const startDiscordBattle = async (service, userId, options) => {
  const started = await service.start(options);
  const context = getAsyncContext();
  if (context.user?.id === userId && started.status === "active") {
    context.startedBattleId = started.battleId;
  }
  return started;
};

module.exports = { startDiscordBattle };
