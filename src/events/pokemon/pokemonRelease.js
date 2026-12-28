const { getTrainer } = require("../../services/trainer");
const { releasePokemon, previewRelease } = require("../../services/pokemonRelease");
const { getState, deleteState } = require("../../services/state");

const pokemonRelease = async (interaction, data) => {
  // get state
  const state = getState(data.stateId);
  if (!state) {
    await interaction.update({
      components: [],
    });
    return { err: "This interaction has expired." };
  }

  // if data has userId component, verify interaction was done by that user
  if (state.userId && interaction.user.id !== state.userId) {
    return { err: "This interaction was not initiated by you." };
  }
  if (!data.yes) {
    await interaction.update({
      content: "Pokemon release cancelled.",
      components: [],
    });
    deleteState(data.stateId);
    return;
  }

  const trainer = await getTrainer(interaction.user);
  if (trainer.err) {
    return { err: trainer.err };
  }

  try {
    await releasePokemon(trainer.data, state.command);
  } catch (error) {
    if (error.code === "release_changed") {
      deleteState(data.stateId);
      const review = await previewRelease(trainer.data, state.command.items.map(item => item.id));
      const blocked = review.items.find(item => item.reasons.length);
      return { err: blocked ? `${blocked.name} (${blocked.id}) ${blocked.reasons.join(" ")}` :
        "Pokémon changed. Review your selection again." };
    }
    return { err: "Couldn’t confirm the release. Check the result in Collection before trying again." };
  }

  await interaction.update({
    content: "Pokemon released. Bye-bye!",
    components: [],
  });
  deleteState(data.stateId);
};

module.exports = pokemonRelease;
