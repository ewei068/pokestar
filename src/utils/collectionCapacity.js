const { locations, locationConfig } = require("../config/locationConfig");
const { MAX_POKEMON } = require("../config/trainerConfig");

/** @param {Trainer} trainer */
const collectionCapacity = (trainer) => {
  const labLevel = trainer.locations?.[locations.COMPUTER_LAB];
  return labLevel ? locationConfig[locations.COMPUTER_LAB].levelConfig[labLevel].storage : MAX_POKEMON;
};

module.exports = { collectionCapacity };
