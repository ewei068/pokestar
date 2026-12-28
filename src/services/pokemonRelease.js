const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { collectionNames } = require("../config/databaseConfig");
const { pokemonConfig, rarities } = require("../config/pokemonConfig");
const { stageNames } = require("../config/stageConfig");
const { MAX_RELEASE } = require("../config/trainerConfig");
const { getCollection, updateDocument, findDocuments } = require("../database/mongoHandler");
const { calculateWorth } = require("../utils/pokemonUtils");
const { idFrom } = require("../utils/utils");
const { logger } = require("../log");

class ReleaseError extends Error {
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

// The gateway and API share one process. Exclude trades, lock changes and
// release reservations from one another through their final owned reads.
const running = new Set();

/**
 * @template T
 * @param {string[]} userIds
 * @param {() => Promise<T>} operation
 * @returns {Promise<T>}
 */
const withOwnership = async (userIds, operation) => {
  if (userIds.some(id => running.has(id))) throw new ReleaseError("ownership_busy", 409);
  for (const id of userIds) running.add(id);
  try {
    return await operation();
  } finally {
    for (const id of userIds) running.delete(id);
  }
};

/**
 * @param {Trainer} trainer
 * @param {WithId<Pokemon>} pokemon
 */
const releaseReasons = (trainer, pokemon) => {
  const id = pokemon._id.toString();
  const reasons = [];
  if (pokemon.rarity === rarities.MYTHICAL && process.env.STAGE !== stageNames.ALPHA) {
    reasons.push("Mythical Pokémon can’t be released.");
  }
  if (pokemon.locked) reasons.push("Locked. Unlock it in Inspect.");
  if (trainer.party.pokemonIds.includes(id)) reasons.push("In your active party. Remove it from the party first.");
  for (const [number, party] of Object.entries(trainer.savedParties ?? {})) {
    if (party.pokemonIds.includes(id)) reasons.push(`In preset ${number}. Remove it from the preset first.`);
  }
  return reasons;
};

/**
 * @param {string} userId
 * @param {string} id
 * @param {boolean} expectedLocked
 */
const setLock = (userId, id, expectedLocked) => withOwnership([userId], async () => {
  const filter = { userId, _id: idFrom(id), releaseId: { $exists: false },
    locked: expectedLocked ? true : { $in: [false, null] } };
  const saved = await updateDocument(collectionNames.USER_POKEMON, filter, { $set: { locked: !expectedLocked } });
  return saved.modifiedCount === 1;
});

// Bind the confirmation and the conditional reservation to the same stored
// build, including gear. Derived stats aren't saved inputs.
/** @type {readonly (keyof Pokemon)[]} */
const fields = ["name", "speciesId", "rarity", "level", "shiny", "locked", "heldItemId",
  "equipments", "natureId", "abilityId", "moveIds", "ivs", "evs", "exp", "originalOwner", "dateAcquired"];

/**
 * @param {Trainer} trainer
 * @param {string} id
 * @param {WithId<Pokemon>=} pokemon
 */
const describe = (trainer, id, pokemon) => {
  if (!pokemon) return { id, name: "Unavailable Pokémon", level: 0, shiny: false,
    reasons: ["No longer in your collection."], worth: 0, version: "" };
  const worth = calculateWorth([pokemon]);
  const version = createHash("sha256").update(JSON.stringify([
    trainer.userId, id, worth, fields.map(field => pokemon[field]),
  ])).digest("hex");
  return { id, name: pokemon.name || pokemonConfig[pokemon.speciesId].name, level: pokemon.level,
    shiny: Boolean(pokemon.shiny), worth, version, reasons: releaseReasons(trainer, pokemon) };
};

/**
 * @param {Trainer} trainer
 * @param {string[]} ids
 */
const review = async (trainer, ids) => {
  const store = await getCollection(collectionNames.USER_POKEMON);
  const records = /** @type {WithId<Pokemon>[]} */ (await store.find({
    userId: trainer.userId, _id: { $in: ids.map(idFrom) },
  }).toArray());
  const byId = new Map(records.map(p => [String(p._id), p]));
  const items = ids.map(id => {
    const pokemon = byId.get(id);
    const row = describe(trainer, id, pokemon);
    if (pokemon?.releaseId) row.reasons.push("A release is already in progress.");
    return row;
  });
  const total = items.reduce((sum, item) => sum + (item.reasons.length ? 0 : item.worth), 0);
  return { records, items, total };
};

/**
 * @param {Trainer} trainer
 * @param {string[]} ids
 */
const previewRelease = async (trainer, ids) => {
  const { items, total } = await review(trainer, ids);
  return { limit: MAX_RELEASE, items, total };
};

/** @param {Trainer} trainer */
const releaseGuard = (trainer) => ({
  pendingRelease: { $exists: false },
  [`releaseReceipts.${trainer.releaseReceipts?.length ?? 0}`]: { $exists: false },
});

/** @param {WithId<Pokemon>} pokemon */
const reservationFilter = (pokemon) => {
  /** @type {Record<string, unknown>} */
  const filter = { _id: pokemon._id, userId: pokemon.userId, releaseId: { $exists: false } };
  for (const field of fields) {
    filter[field] = pokemon[field] === undefined ? { $exists: false } : { $eq: pokemon[field] };
  }
  return filter;
};

/**
 * @param {Trainer} trainer
 * @param {PendingRelease} pending
 */
const reserve = async (trainer, pending) => {
  const { userId } = trainer;
  const { requestId, items } = pending;
  const { records } = await review(trainer, items.map(item => item.id));
  const store = await getCollection(collectionNames.USER_POKEMON);
  const valid = records.length === items.length && records.every(p => {
    const row = describe(trainer, String(p._id), p);
    return !row.reasons.length && (!p.releaseId || p.releaseId === requestId) &&
      items.some(item => item.id === row.id && item.version === row.version);
  });
  let reserved = valid;
  if (valid) {
    for (const pokemon of records) {
      if (pokemon.releaseId === requestId) continue;
      const write = await store.updateOne(reservationFilter(pokemon), { $set: { releaseId: requestId } });
      if (!write.matchedCount) {
        reserved = false;
        break;
      }
    }
  }
  const filter = { userId, "pendingRelease.requestId": requestId, "pendingRelease.phase": "checking" };
  if (!reserved) {
    await store.updateMany({ userId, releaseId: requestId }, { $unset: { releaseId: "" } });
    await updateDocument(collectionNames.USERS, filter, { $unset: { pendingRelease: "" } });
    throw new ReleaseError("release_changed");
  }
  // No deletion is permitted until every reviewed record is reserved.
  const write = await updateDocument(collectionNames.USERS, filter, { $set: { "pendingRelease.phase": "deleting" } });
  if (!write.matchedCount) throw new ReleaseError("release_unconfirmed", 503);
};

/**
 * @param {Trainer} trainer
 * @param {ReleaseCommand} command
 */
const applyRelease = async (trainer, command) => {
  const { userId } = trainer;
  const { requestId, items } = command;
  const ids = items.map(item => item.id);
  const receipt = trainer.releaseReceipts?.find(entry => entry.requestId === requestId);
  let pending = trainer.pendingRelease;
  const previous = receipt || (pending?.requestId === requestId && pending);
  if (previous && !isDeepStrictEqual(previous.items, items)) throw new ReleaseError("release_id_conflict");
  if (receipt) return { ids, money: receipt.money };
  if (pending && pending.requestId !== requestId) throw new ReleaseError("release_changed");

  if (!pending) {
    const preview = await previewRelease(trainer, ids);
    if (preview.items.some((row, index) => row.reasons.length || row.version !== items[index].version)) {
      throw new ReleaseError("release_changed");
    }
    pending = { ...command, money: preview.total, phase: "checking" };
    const started = await updateDocument(collectionNames.USERS, {
      userId, ...releaseGuard(trainer), party: trainer.party, savedParties: trainer.savedParties ?? { $exists: false },
    }, { $set: { pendingRelease: pending } });
    if (!started.matchedCount) throw new ReleaseError("release_changed");
  }
  if (pending.phase === "checking") await reserve(trainer, pending);
  const store = await getCollection(collectionNames.USER_POKEMON);
  const selected = { _id: { $in: ids.map(idFrom) } };
  await store.deleteMany({ ...selected, userId, releaseId: requestId, locked: { $ne: true } });
  // The durable deleting phase proves these exact IDs were reserved before a
  // retry. Never credit a partial deletion or a still-owned/changed record.
  if (await store.findOne(selected)) throw new ReleaseError("release_unconfirmed", 503);
  const { money } = pending;
  const paid = await updateDocument(collectionNames.USERS, {
    userId, "pendingRelease.requestId": requestId, "pendingRelease.phase": "deleting",
  }, { $inc: { money }, $push: { releaseReceipts: { ...command, money } }, $unset: { pendingRelease: "" } });
  if (!paid.matchedCount) throw new ReleaseError("release_unconfirmed", 503);
  return { ids, money };
};

/**
 * @param {Trainer} trainer
 * @param {ReleaseCommand} command
 */
const releasePokemon = async (trainer, command) => {
  try {
    return await withOwnership([trainer.userId], async () => {
      const [latest] = /** @type {WithId<Trainer>[]} */ (await findDocuments(collectionNames.USERS, { userId: trainer.userId }, 1));
      if (!latest) throw new ReleaseError("release_unconfirmed", 503);
      return applyRelease(latest, command);
    });
  } catch (error) {
    if (error instanceof ReleaseError && error.code !== "ownership_busy") throw error;
    logger.error(error);
    throw new ReleaseError("release_unconfirmed", 503);
  }
};

module.exports = { ReleaseError, previewRelease, releasePokemon, releaseReasons, releaseGuard, setLock, withOwnership };
