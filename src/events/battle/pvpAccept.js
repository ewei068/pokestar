/**
 * @file
 * @author Elvis Wei
 * @date 2023
 * @section Description
 *
 * pvpAccept.js Builds the battle with the given users after the second user accepts the battle.
 */
const {
  getDurableBattleService,
  isDurableBattleEnabled,
} = require("../../services/durableBattle");
const { renderBattle } = require("../../battle/discord/durableBattleMessages");
const { startDiscordBattle } = require("../../battle/discord/startDiscordBattle");
const { getStartTurnSend } = require("../../services/battle");
const { validatePartyForBattle } = require("../../services/party");
const { getState } = require("../../services/state");
const { getTrainer } = require("../../services/trainer");

/**
 * Builds the battle with the given users after the second user accepts the battle.
 * @param {*} interaction the interaction from the second user to start the battle.
 * @param {*} data the data with the relevant state information for building the battle.
 * @returns
 */
const pvpAccept = async (interaction, data) => {
  // get state
  const state = getState(data.stateId);
  if (!state) {
    await interaction.update({
      components: [],
    });
    return { err: "This interaction has expired." };
  }

  // if state.opponentUserId does not match interaction.user.id, return error
  if (state.opponentUserId && state.opponentUserId !== interaction.user.id) {
    return { err: "You can't accept this battle!" };
  }

  // if data has userId component, verify interaction was NOT done by that user
  if (state.userId && interaction.user.id === state.userId) {
    return { err: "You can't accept your own battle!" };
  }

  if (!isDurableBattleEnabled()) {
    const { battle } = state;
    if (!battle) return { err: "No battle data." };
    if (!battle.hasStarted) {
      const trainer = await getTrainer(interaction.user);
      if (trainer.err) return { err: trainer.err };
      const validate = await validatePartyForBattle(trainer.data);
      if (validate.err) return { err: validate.err };
      battle.addTeam("Team2", false);
      battle.addTrainer(trainer.data, validate.data, "Team2");
      battle.start();
    }
    await interaction.update(await getStartTurnSend(battle, data.stateId));
    return null;
  }

  const service = await getDurableBattleService();
  if (state.durableBattleId) {
    await interaction.update(
      await renderBattle(service, state.durableBattleId, interaction.user.id),
    );
    return null;
  }

  // get trainer
  const trainer = await getTrainer(interaction.user);
  if (trainer.err) {
    return { err: trainer.err };
  }

  // validate party
  const validate = await validatePartyForBattle(trainer.data);
  if (validate.err) {
    return { err: validate.err };
  }

  // add trainer to battle
  const { battle } = state;
  if (!battle) {
    return { err: "No battle data." };
  }

  battle.addTeam("Team2", false);
  battle.addTrainer(trainer.data, validate.data, "Team2");
  const started = await startDiscordBattle(service, interaction.user.id, {
    battle,
    mode: { type: "pvp" },
  });
  state.durableBattleId = started.battleId;
  state.battle = null;

  await interaction.update(
    await renderBattle(service, state.durableBattleId, interaction.user.id),
  );
};

module.exports = pvpAccept;
