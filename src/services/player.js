const { createHash } = require("node:crypto");
const { ObjectId } = require("mongodb");
const { craftingCatalog, craftForWeb, CraftingError } = require("./crafting");
const { shopCatalog, purchase } = require("./shopPurchase");
const { shopItemConfig } = require("../config/shopConfig");
const { getQuestRewards, claimQuestRewards, QuestRewardError, tutorialName, rewardRows } = require("./questRewards");
const { claimTutorialStage, isTutorialRewardStage } = require("./quest");
const { achievementConfig, dailyQuestConfig, questTypeEnum } = require("../config/questConfig");
const { baseCatchOddsDenominator } = require("./catchOdds");
const { catchCatalog, catchPokemon, CatchError } = require("./pokemonCatch");
const { getCollection, updateDocument } = require("../database/mongoHandler");
const { collectionNames } = require("../config/databaseConfig");
const { trainerFields, MAX_RELEASE } = require("../config/trainerConfig");
const { pokemonConfig, natureConfig, typeConfig, rarities } = require("../config/pokemonConfig");
const { calculatePokemonStats, transformPokemon, findOwnedPokemon, findOwnedPokemons, changeHeldItem, removeHeldItem, collectionCapacity } = require("./pokemon");
const { ReleaseError, previewRelease, releasePokemon, releaseGuard, setLock } = require("./pokemonRelease");
const { getTrainer, getTrainerFromId, addExpAndMoneyTrainer } = require("./trainer");
const { claimTrainerGift } = require("./trainerRewards");
const { canAddOrMovePokemonToParty, executePartyCommand, validatePartyLayout } = require("./party");
const { projectTrainerProfile } = require("../web/trainerProfile");
const { getMoves } = require("../battle/data/moveRegistry");
const { getAbilities } = require("../battle/data/abilityRegistry");
const { getHeldItems } = require("../battle/data/heldItemRegistry");
const { getPokemonExpNeeded, getMoveIds, getEquipmentSlotValue } = require("../utils/pokemonUtils");
const { logger } = require("../log");
const { projectNpcCatalog, buildNpcBattle } = require("./npcBattle");
const { projectDungeonCatalog, projectTowerCatalog, startDungeon, startTower } = require("./playModes");
const { backpackCategoryConfig, backpackItemConfig, backpackCategories, backpackItems } = require("../config/backpackConfig");
const { getDurableBattleService, isDurableBattleEnabled } = require("./durableBattle");
const { TrainingError, getOwnedTrainingContext, trainOwnedPokemon } = require("./training");
const { getNatureChoices, changePokemonNature } = require("./pokemonNature");
const { eventConfig, eventNames } = require("../config/eventConfig");
const { equipmentConfig, modifierConfig, modifierSlotConfig, MAX_EQUIPMENT_LEVEL,
  levelUpCost, STAT_REROLL_COST, POKEDOLLAR_MULTIPLIER } = require("../config/equipmentConfig");
const { getTransformChoices, getTransformVersion, changePokemonSpecies } = require("./pokemonTransform");
const { isEquipmentAvailable, upgradeEquipmentLevel, rerollStatSlot } = require("./pokemonEquipment");

class PlayerError extends Error {
  /**
   * @param {string} code
   * @param {number} status
   */
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

/**
 * @typedef {object} CollectionQuery
 * @property {number} page
 * @property {number} pageSize
 * @property {string} search
 * @property {string} sort
 * @property {string} order
 * @property {string=} rarity
 * @property {string=} type
 * @property {boolean=} shiny
 * @property {boolean=} inParty
 * @property {number} minIv
 */
/**
 * @param {Record<string, unknown>} input
 * @returns {CollectionQuery}
 */
const parseCollectionQuery = (input = {}) => {
  const allowed = ["page", "pageSize", "search", "sort", "order", "rarity", "type", "shiny", "inParty", "minIv"];
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).some((key) => !allowed.includes(key)) ||
      Object.values(input).some((value) => !["string", "number", "boolean"].includes(typeof value))) {
    throw new PlayerError("invalid_collection_query");
  }
  const page = Number(input.page ?? 1);
  const pageSize = Number(input.pageSize ?? 24);
  const minIv = Number(input.minIv ?? 0);
  const search = String(input.search ?? "").trim();
  const sort = String(input.sort ?? "name");
  const order = String(input.order ?? "asc");
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
      !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
      !Number.isFinite(minIv) || minIv < 0 || minIv > 100 || search.length > 80 ||
      !["name", "cp", "iv", "level", "recent"].includes(sort) || !["asc", "desc"].includes(order)) {
    throw new PlayerError("invalid_collection_query");
  }
  const rarity = input.rarity === undefined ? undefined : String(input.rarity);
  const type = input.type === undefined ? undefined : String(input.type);
  if ((rarity !== undefined && !Object.values(rarities).some((value) => value === rarity)) ||
      (type !== undefined && !Object.values(typeConfig).some((value) => value.name === type))) {
    throw new PlayerError("invalid_collection_query");
  }
  /** @param {unknown} value @returns {boolean | undefined} */
  const boolean = (value) => {
    if (value === undefined) return undefined;
    if (value === true || value === "true") return true;
    if (value === false || value === "false") return false;
    throw new PlayerError("invalid_collection_query");
  };
  return { page, pageSize, search, sort, order, rarity, type, shiny: boolean(input.shiny), inParty: boolean(input.inParty), minIv };
};

/**
 * @param {string} userId
 * @returns {Promise<WithId<Trainer>>}
 */
/**
 * Owned rows in category order, then catalog order. A quantity counts only in
 * the item's configured category.
 * @param {Record<string, any>} trainer
 */
const projectBag = (trainer) => {
  const backpack = trainer.backpack && typeof trainer.backpack === "object" ? trainer.backpack : {};
  /** @type {Record<string, [string, { name: string, description: string, category: string, icon?: string }][]>} */
  const byCategory = {};
  for (const [id, item] of Object.entries(backpackItemConfig)) {
    (byCategory[item.category] ||= []).push([id, item]);
  }
  const items = [];
  for (const category of Object.keys(backpackCategoryConfig)) {
    for (const [id, item] of byCategory[category] || []) {
      const bucket = backpack[category];
      const quantity = bucket && typeof bucket === "object" ? bucket[id] : undefined;
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      items.push({
        id, name: item.name, description: item.description, category,
        categoryName: backpackCategoryConfig[category].name, quantity,
        icon: Object.prototype.hasOwnProperty.call(item, "icon") ? item.icon : null,
      });
    }
  }
  return { items };
};

const requireTrainer = async (userId) => {
  const result = await getTrainer({ id: userId }, false);
  if (result.err || !result.data) throw new PlayerError("trainer_unavailable", 503);
  return result.data;
};

/**
 * @param {WithId<Pokemon>} stored
 * @param {Trainer} trainer
 */
const projectPokemon = (stored, trainer) => {
  const species = pokemonConfig[stored.speciesId];
  const pokemon = calculatePokemonStats({ ...stored }, species);
  return {
    id: stored._id.toString(), speciesId: stored.speciesId,
    name: stored.name || species.name, speciesName: species.name,
    level: stored.level, shiny: Boolean(stored.shiny), rarity: species.rarity,
    types: species.type.map((type) => typeConfig[type].name),
    combatPower: pokemon.combatPower,
    ivPercent: Math.round((pokemon.ivTotal / 186) * 10000) / 100,
    inParty: trainer.party.pokemonIds?.includes(stored._id.toString()) ?? false,
    locked: Boolean(stored.locked),
    spriteUrl: stored.shiny ? species.shinySprite : species.sprite,
    battleEligible: Boolean(species.battleEligible),
  };
};

/**
 * @param {WithId<Pokemon>} stored
 * @param {Trainer} trainer
 */
const projectPokemonDetail = (stored, trainer) => {
  const species = pokemonConfig[stored.speciesId];
  const pokemon = calculatePokemonStats({ ...stored }, species);
  const nature = natureConfig[stored.natureId];
  const moves = getMoves({});
  const moveIds = getMoveIds(stored) || [];
  const ability = getAbilities({})[stored.abilityId];
  const heldItem = getHeldItems({})[stored.heldItemId];
  const baseExp = getPokemonExpNeeded(stored.level, species.growthRate);
  return {
    ...projectPokemon(stored, trainer), stats: pokemon.stats, ivs: [...stored.ivs], evs: [...stored.evs],
    nature: { id: String(stored.natureId), name: nature.name, raisedStat: nature.stats.findIndex((value) => value > 0) < 0 ? null : nature.stats.findIndex((value) => value > 0),
      loweredStat: nature.stats.findIndex((value) => value < 0) < 0 ? null : nature.stats.findIndex((value) => value < 0) },
    exp: stored.level >= 100 ? null : { current: stored.exp - baseExp, required: getPokemonExpNeeded(stored.level + 1, species.growthRate) - baseExp },
    moveIds: [...moveIds],
    moves: moveIds.filter((id) => moves[id]).map((id) => {
      const move = moves[id];
      return { id, name: move.name, type: typeConfig[move.type].name, damageType: move.damageType,
        power: move.power, accuracy: move.accuracy, cooldown: move.cooldown, description: move.description };
    }),
    abilityId: stored.abilityId,
    ability: ability ? { name: ability.name, description: ability.description } : null,
    heldItemId: stored.heldItemId || null,
    heldItem: heldItem ? { name: heldItem.name, description: heldItem.description } : null,
  };
};

/**
 * Web projection composed from Pokemon nature and held-item domain capabilities.
 * @param {WithId<Pokemon>} pokemon
 * @param {WithId<Trainer>} trainer
 * @param {ReturnType<typeof projectBag>["items"]=} items
 */
const projectBuild = (pokemon, trainer, items = projectBag(trainer).items) => ({ pokemon: projectPokemonDetail(pokemon, trainer), natures: getNatureChoices(pokemon),
    heldItems: items.filter(item => item.category === backpackCategories.HELD_ITEMS),
    mintQuantity: items.find(item => item.id === backpackItems.MINT)?.quantity || 0, mintCost: 1 });

/**
 * @typedef {{money: number, shards: number}} EquipmentSpend
 * @typedef {{id: EquipmentTypeEnum, name: string, icon: string, primaryStat: number,
 * materialId: BackpackItemEnum, slots: Record<string, EquipmentModifierEnum[]>}} EquipmentTypeView
 * @typedef {{id: EquipmentModifierEnum, name: string, description: string,
 * type: EquipmentModifierTypeEnum, stat: number, min: number, max: number}} EquipmentModifierView
 * @typedef {{maxLevel: number, moneyPerShard: number, rerollCost: EquipmentSpend,
 * types: EquipmentTypeView[], slots: Array<{id: EquipmentModifierSlotEnum, name: string, scalesWithLevel: boolean}>,
 * modifiers: EquipmentModifierView[]}} EquipmentCatalog
 * @typedef {{id: EquipmentTypeEnum, level: number, expectedEquipment: Equipment,
 * slots: Array<{id: EquipmentModifierSlotEnum, modifier: EquipmentModifierEnum, quality: number, value: number, nextValue: number}>,
 * upgradeCost: EquipmentSpend | null}} EquipmentPieceView
 * @typedef {{pokemon: ReturnType<typeof projectPokemonDetail>, money: number,
 * pieces: EquipmentPieceView[], materials: ReturnType<typeof projectBag>["items"], catalog: EquipmentCatalog,
 * trainer: ReturnType<typeof projectTrainerProfile>}} PokemonEquipmentContext
 * @typedef {PokemonEquipmentContext & {items: ReturnType<typeof projectBag>["items"], changed: boolean,
 * change: {kind: "upgrade" | "reroll", equipmentType: EquipmentTypeEnum, previousEquipment: Equipment,
 * slotId?: EquipmentModifierSlotEnum}, warning?: string}} PokemonEquipmentViewResult
 */

/** @returns {EquipmentCatalog} */
const projectEquipmentCatalog = () => ({
  maxLevel: MAX_EQUIPMENT_LEVEL, moneyPerShard: POKEDOLLAR_MULTIPLIER,
  rerollCost: { money: STAT_REROLL_COST * POKEDOLLAR_MULTIPLIER, shards: STAT_REROLL_COST },
  types: Object.entries(equipmentConfig).map(([typeId, type]) => ({ id: /** @type {EquipmentTypeEnum} */ (typeId),
    name: type.name, icon: `${typeId.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}.png`,
    primaryStat: modifierConfig[type.slots.primary.modifiers[0]].stat, materialId: type.material,
    slots: Object.fromEntries(Object.entries(type.slots).map(([slotId, slot]) => [slotId, [...slot.modifiers]])) })),
  slots: Object.entries(modifierSlotConfig).map(([slotId, slot]) => ({ id: /** @type {EquipmentModifierSlotEnum} */ (slotId),
    name: slot.name, scalesWithLevel: slot.level })),
  modifiers: Object.entries(modifierConfig).map(([modifierId, modifier]) => ({ id: /** @type {EquipmentModifierEnum} */ (modifierId), ...modifier })),
});

/**
 * Equipment display is composed from domain availability and canonical config.
 * No new equipment is synthesized by this read.
 * @param {WithId<Pokemon>} pokemon
 * @param {WithId<Trainer>} trainer
 * @returns {PokemonEquipmentContext}
 */
const projectEquipment = (pokemon, trainer) => {
  const catalog = projectEquipmentCatalog();
  /** @type {EquipmentPieceView[]} */
  const pieces = [];
  for (const type of catalog.types) {
    const equipment = pokemon.equipments?.[type.id];
    if (!isEquipmentAvailable(equipment, type.id)) continue;
    const shards = levelUpCost(equipment.level);
    pieces.push({ id: type.id, level: equipment.level, expectedEquipment: structuredClone(equipment),
      upgradeCost: equipment.level >= MAX_EQUIPMENT_LEVEL ? null : { money: shards * POKEDOLLAR_MULTIPLIER, shards },
      slots: catalog.slots.map(slot => ({ id: slot.id, modifier: equipment.slots[slot.id].modifier,
        quality: equipment.slots[slot.id].quality, value: getEquipmentSlotValue(slot.id, equipment.slots[slot.id], equipment.level),
        nextValue: getEquipmentSlotValue(slot.id, equipment.slots[slot.id], Math.min(MAX_EQUIPMENT_LEVEL, equipment.level + 1)) })) });
  }
  const materials = [...new Set(catalog.types.map(type => type.materialId))].map(id => {
    const item = backpackItemConfig[id];
    const quantity = trainer.backpack?.[item.category]?.[id];
    return { id, name: item.name, description: item.description, category: item.category,
      categoryName: backpackCategoryConfig[item.category].name,
      quantity: Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 0, icon: item.icon || null };
  });
  return { pokemon: projectPokemonDetail(pokemon, trainer), money: trainer.money, pieces, materials, catalog,
    trainer: projectTrainerProfile(trainer) };
};

/**
 * @param {WithId<Pokemon>} pokemon
 * @param {WithId<Trainer>} trainer
 */
const projectTransformation = (pokemon, trainer) => ({
  pokemon: projectPokemonDetail(pokemon, trainer),
  expectedVersion: getTransformVersion(pokemon),
  money: trainer.money,
  trainer: projectTrainerProfile(trainer),
  choices: getTransformChoices(pokemon.speciesId).map(choice => ({
    ...choice, preview: projectPokemonDetail(transformPokemon({ ...pokemon }, choice.targetSpeciesId), trainer),
  })),
});

const emptyFormation = /** @type {PartyInfo} */ (trainerFields.party.default);
const presetNumbers = Object.keys(trainerFields.savedParties.default).map(Number);
const pokemonIdPattern = /^[a-f\d]{24}$/i;

/** @param {PartyInfo} formation */
const hasFormationSlots = (formation) => formation?.rows === emptyFormation.rows &&
  formation.cols === emptyFormation.cols && Array.isArray(formation.pokemonIds) &&
  formation.pokemonIds.length === emptyFormation.pokemonIds.length;

/** @param {PartyInfo} formation */
const formationVersion = (formation) => createHash("sha256").update(JSON.stringify(
  hasFormationSlots(formation) ? [formation.rows, formation.cols, formation.pokemonIds] : formation
)).digest("hex");

/**
 * @param {string} userId
 * @param {PartyInfo[]} formations
 */
const findPartyMembers = async (userId, formations) => {
  const ids = new Set(formations.flatMap(formation => Array.isArray(formation?.pokemonIds) ?
    formation.pokemonIds.filter(id => typeof id === "string" && pokemonIdPattern.test(id)) : []));
  const store = await getCollection(collectionNames.USER_POKEMON);
  const records = /** @type {WithId<Pokemon>[]} */ (await store.find({
    userId, _id: { $in: [...ids].map(id => new ObjectId(id)) },
  }).toArray());
  return new Map(records.filter(pokemon => pokemonConfig[pokemon.speciesId]).map(pokemon => [pokemon._id.toString(), pokemon]));
};

/**
 * @param {PartyInfo} formation
 * @param {Awaited<ReturnType<typeof findPartyMembers>>} records
 */
const isValidFormation = (formation, records) => hasFormationSlots(formation) &&
  !validatePartyLayout(formation).err && formation.pokemonIds.every(id => {
    if (id === null) return true;
    const pokemon = records.get(id);
    return pokemon && pokemonConfig[pokemon.speciesId].battleEligible;
  });

/**
 * @param {Awaited<ReturnType<typeof findPartyMembers>>} records
 * @param {Trainer} trainer
 */
const projectPartyMembers = (records, trainer) =>
  new Map([...records].map(([id, pokemon]) => [id, projectPokemon(pokemon, trainer)]));

/**
 * @param {PartyInfo} formation
 * @param {ReturnType<typeof projectPartyMembers>} members
 */
const projectFormation = (formation, members) => ({
  rows: formation.rows, cols: formation.cols, capacity: 6, slots: formation.pokemonIds.map(id => members.get(id) || null),
});

/**
 * @param {PartyInfo} formation
 * @param {ReturnType<typeof projectPartyMembers>} members
 */
const projectPreset = (formation, members) => ({
  ...projectFormation(hasFormationSlots(formation) ? formation : emptyFormation, members),
  version: formationVersion(formation),
  empty: hasFormationSlots(formation) && formation.pokemonIds.every(id => id === null),
});

/** @param {PartyInfo} party */
const projectPartyTargets = (party) => {
  /** @type {Record<string, Array<{kind: string, reason?: string}>>} */
  const targets = {};
  for (const candidate of ["new", ...party.pokemonIds.filter(Boolean)]) {
    targets[candidate] = party.pokemonIds.map((occupant, index) => {
      const result = canAddOrMovePokemonToParty(party, candidate, index);
      if (result.err) return { kind: "disabled", reason: result.err };
      if (candidate === "new") return { kind: occupant ? "replace" : "add" };
      return { kind: occupant ? "swap" : "move" };
    });
  }
  return targets;
};

/** Owned reads and explicit interactions. Discord keeps its existing grant policy. */
const createPlayerService = () => {
  /**
   * @param {string} userId
   * @param {Record<string, unknown>=} input
   */
  const collection = async (userId, input = {}) => {
    const query = parseCollectionQuery(input);
    const trainer = await requireTrainer(userId);
    // Current account capacity is 500. Compute before sorting so historical stored
    // CP cannot misorder results. API pages are bounded; account scans are not capped.
    const records = await findOwnedPokemons(userId);
    const items = records.map((pokemon) => projectPokemon(pokemon, trainer)).filter((pokemon) =>
      (!query.search || `${pokemon.name} ${pokemon.speciesName}`.toLowerCase().includes(query.search.toLowerCase())) &&
      (query.rarity === undefined || pokemon.rarity === query.rarity) &&
      (query.type === undefined || pokemon.types.includes(query.type)) &&
      (query.shiny === undefined || pokemon.shiny === query.shiny) &&
      (query.inParty === undefined || pokemon.inParty === query.inParty) && pokemon.ivPercent >= query.minIv);
    items.sort((a, b) => {
      let comparison;
      if (query.sort === "name") comparison = a.name.localeCompare(b.name);
      else if (query.sort === "recent") comparison = a.id.localeCompare(b.id);
      else if (query.sort === "cp") comparison = a.combatPower - b.combatPower;
      else if (query.sort === "iv") comparison = a.ivPercent - b.ivPercent;
      else comparison = a.level - b.level;
      return (query.order === "desc" ? -comparison : comparison) || a.id.localeCompare(b.id);
    });
    const pending = trainer.pendingRelease;
    return { items: items.slice((query.page - 1) * query.pageSize, query.page * query.pageSize),
      capacity: collectionCapacity(trainer), ownedCount: records.length,
      ...(pending && { pendingRelease: { requestId: pending.requestId, items: pending.items } }),
      page: query.page, pageSize: query.pageSize, total: items.length, totalPages: Math.max(1, Math.ceil(items.length / query.pageSize)) };
  };
  /** @param {unknown} id */
  const validId = id => typeof id === "string" && /^[a-f\d]{24}$/.test(id);

  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   */
  const lockPokemon = async (userId, id, input) => {
    if (!validId(id) || !input || Object.keys(input).length !== 2 ||
        typeof input.expectedLocked !== "boolean" || input.locked !== !input.expectedLocked) {
      throw new PlayerError("invalid_lock");
    }
    try {
      if (await setLock(userId, id, input.expectedLocked)) return { locked: input.locked };
      if (!await findOwnedPokemon(userId, id)) throw new PlayerError("pokemon_not_found", 404);
      throw new PlayerError("lock_changed", 409);
    } catch (error) {
      if (error instanceof PlayerError) throw error;
      throw new PlayerError("lock_unconfirmed", 503);
    }
  };

  /**
   * @param {unknown} ids
   * @param {number} limit
   */
  const validateReleaseIds = (ids, limit) => {
    if (!Array.isArray(ids) || !ids.length || ids.length > limit ||
        !ids.every(validId) || new Set(ids).size !== ids.length) throw new PlayerError("invalid_release");
    return ids;
  };

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const releasePreview = async (userId, input) => {
    if (!input || Object.keys(input).length !== 1) throw new PlayerError("invalid_release");
    const ids = validateReleaseIds(input.ids, 100);
    return previewRelease(await requireTrainer(userId), ids);
  };

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const release = async (userId, input) => {
    if (!input || Object.keys(input).length !== 2 || typeof input.requestId !== "string" ||
        !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId) ||
        !Array.isArray(input.items) || input.items.some(item => !item || typeof item !== "object" ||
          Object.keys(item).length !== 2 || typeof item.version !== "string" || !/^[a-f\d]{64}$/.test(item.version))) {
      throw new PlayerError("invalid_release");
    }
    validateReleaseIds(input.items.map(item => item.id), MAX_RELEASE);
    const items = input.items.map(({ id, version }) => ({ id, version }));
    try {
      return await releasePokemon(await requireTrainer(userId), { requestId: input.requestId, items });
    } catch (error) {
      if (error instanceof ReleaseError) throw new PlayerError(error.code, error.status);
      throw error;
    }
  };

  /**
   * @param {string} userId
   * @param {string} id
   */
  const detail = async (userId, id) => {
    if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) throw new PlayerError("pokemon_not_found", 404);
    const trainer = await requireTrainer(userId);
    const pokemon = await findOwnedPokemon(userId, id);
    if (!pokemon) throw new PlayerError("pokemon_not_found", 404);
    return { pokemon: projectPokemonDetail(pokemon, trainer) };
  };
  /**
   * @param {string} userId
   * @param {string} id
   */
  const training = async (userId, id) => {
    try {
      const context = await getOwnedTrainingContext({ id: userId }, id);
      return { pokemon: projectPokemonDetail(context.pokemon, context.trainer), locations: context.locations };
    } catch (error) {
      if (error instanceof TrainingError) throw new PlayerError(error.code, error.status);
      throw error;
    }
  };
  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   */
  const train = async (userId, id, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).length !== 1 || !Object.prototype.hasOwnProperty.call(input, "locationId") || typeof input.locationId !== "string") {
      throw new PlayerError("invalid_training_request");
    }
    let result;
    try {
      result = await trainOwnedPokemon({ id: userId }, id, input.locationId);
    } catch (error) {
      if (error instanceof TrainingError) throw new PlayerError(error.code, error.status);
      throw error;
    }
    let context = /** @type {import("./training").OwnedTrainingContext} */ (result);
    let { warning } = result;
    if (result.trained) {
      // This command's policy replaces the generic interaction grant. A saved
      // Pokemon operation is never replayed when a later effect/read fails.
      try {
        // Discord command configuration needs STAGE; load it only for this grant.
        // eslint-disable-next-line global-require
        const { commandConfig } = require("../config/commandConfig");
        const grant = await addExpAndMoneyTrainer(await requireTrainer(userId), commandConfig.train.exp, commandConfig.train.money);
        if (grant.err) throw new Error(grant.err);
      } catch (error) {
        logger.warn("Player training grant failed", error);
        warning = "Training saved, but participation rewards could not be confirmed. Refresh before training again.";
      }
      try {
        context = await getOwnedTrainingContext({ id: userId }, id);
      } catch (error) {
        logger.warn("Player training refresh failed", error);
        warning = "Training saved, but refreshed state could not be confirmed. Refresh before training again.";
      }
    }
    return { pokemon: projectPokemonDetail(context.pokemon, context.trainer), locations: context.locations,
      trainer: projectTrainerProfile(context.trainer), trained: result.trained, gains: result.gains,
      ...(warning ? { warning } : {}) };
  };
  /**
   * @param {string} userId
   * @param {string} id
   */
  const build = async (userId, id) => {
    if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) throw new PlayerError("pokemon_not_found", 404);
    const trainer = await requireTrainer(userId);
    const pokemon = await findOwnedPokemon(userId, id);
    if (!pokemon) throw new PlayerError("pokemon_not_found", 404);
    return projectBuild(pokemon, trainer);
  };
  /**
   * The domain change is not replayed when a later grant/read fails.
   * @param {string} userId
   * @param {import("./pokemonNature").PokemonNatureResult} result
   * @param {{exp: number, money: number}} grant
   */
  const finishBuildChange = async (userId, result, grant) => {
    if (result.err || !result.data) throw new PlayerError(result.code || "build_change_failed", result.status || 400);
    let { trainer, pokemon } = result.data;
    const { changed } = result.data;
    let warning;
    if (changed) {
      try {
        const awarded = await addExpAndMoneyTrainer(await requireTrainer(userId), grant.exp, grant.money);
        if (awarded.err) throw new Error(awarded.err);
      } catch (error) {
        logger.warn("Pokemon build participation grant failed", error);
        warning = "Change saved, but participation rewards could not be confirmed. Refresh Pokemon and Bag.";
      }
      try {
        trainer = await requireTrainer(userId);
        const refreshed = await findOwnedPokemon(userId, pokemon._id.toString());
        if (!refreshed) throw new Error("pokemon_not_found");
        pokemon = refreshed;
      } catch (error) {
        logger.warn("Pokemon build refresh failed", error);
        warning = "Change saved, but refreshed state could not be confirmed. Refresh Pokemon and Bag.";
      }
    }
    const { items } = projectBag(trainer);
    return { ...projectBuild(pokemon, trainer, items), items, trainer: projectTrainerProfile(trainer),
      changed, ...(warning ? { warning } : {}) };
  };
  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   */
  const changeNature = async (userId, id, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 2 ||
        typeof input.natureId !== "string" || typeof input.expectedNatureId !== "string" ||
        Object.keys(input).some(key => !["natureId", "expectedNatureId"].includes(key))) throw new PlayerError("invalid_nature_request");
    const result = await changePokemonNature({ id: userId }, id, input.natureId, input.expectedNatureId);
    const { exp, money } = eventConfig[eventNames.NATURE_CONFIRM];
    return finishBuildChange(userId, result, { exp, money });
  };
  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   */
  const changeHeld = async (userId, id, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 2 ||
        !(input.heldItemId === null || typeof input.heldItemId === "string") ||
        !(input.expectedHeldItemId === null || typeof input.expectedHeldItemId === "string") ||
        Object.keys(input).some(key => !["heldItemId", "expectedHeldItemId"].includes(key))) throw new PlayerError("invalid_held_item_request");
    const { heldItemId, expectedHeldItemId } = /** @type {{heldItemId: HeldItemIdEnum | null, expectedHeldItemId: HeldItemIdEnum | null}} */ (input);
    const result = heldItemId === null
      ? await removeHeldItem({ id: userId }, id, expectedHeldItemId)
      : await changeHeldItem({ id: userId }, id, heldItemId, expectedHeldItemId);
    return finishBuildChange(userId, result, { exp: 5, money: 10 });
  };

  /**
   * @param {string} userId
   * @param {string} id
   * @returns {Promise<PokemonEquipmentContext>}
   */
  const equipment = async (userId, id) => {
    if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) throw new PlayerError("pokemon_not_found", 404);
    const trainer = await requireTrainer(userId);
    const pokemon = await findOwnedPokemon(userId, id);
    if (!pokemon) throw new PlayerError("pokemon_not_found", 404);
    return projectEquipment(pokemon, trainer);
  };

  /**
   * Confirmed equipment changes are never replayed for failed later effects.
   * @param {string} userId
   * @param {import("./pokemonEquipment").PokemonEquipmentResult} result
   * @param {"upgrade" | "reroll"} kind
   * @returns {Promise<PokemonEquipmentViewResult>}
   */
  const finishEquipmentChange = async (userId, result, kind) => {
    if (result.err || !result.data) throw new PlayerError(result.code || "equipment_change_failed", result.status || 400);
    let { trainer, pokemon } = result.data;
    const warnings = result.warning ? [result.warning] : [];
    const policy = eventConfig[eventNames.EQUIPMENT_UPGRADE];
    try {
      const awarded = await addExpAndMoneyTrainer(await requireTrainer(userId), policy.exp || 0, policy.money || 0);
      if (awarded.err) throw new Error(awarded.err);
    } catch (error) {
      logger.warn("Equipment participation grant failed", error);
      warnings.push("Equipment saved, but participation rewards could not be confirmed. Refresh Pokemon and Bag.");
    }
    try {
      trainer = await requireTrainer(userId);
      const refreshed = await findOwnedPokemon(userId, pokemon._id.toString());
      if (!refreshed) throw new Error("pokemon_not_found");
      pokemon = refreshed;
    } catch (error) {
      logger.warn("Equipment refresh failed", error);
      warnings.push("Equipment saved, but refreshed state could not be confirmed. Refresh Pokemon and Bag.");
    }
    return { ...projectEquipment(pokemon, trainer), items: projectBag(trainer).items, changed: result.data.changed,
      change: { kind, equipmentType: result.data.equipmentType, previousEquipment: result.data.previousEquipment,
        ...(result.data.slotId ? { slotId: result.data.slotId } : {}) },
      ...(warnings.length ? { warning: warnings.join(" ") } : {}) };
  };

  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   * @param {"upgrade" | "reroll"} kind
   * @returns {Promise<PokemonEquipmentViewResult>}
   */
  const changeEquipment = async (userId, id, input, kind) => {
    const fields = kind === "upgrade" ? ["equipmentType", "expectedEquipment"] : ["equipmentType", "expectedEquipment", "slotId"];
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== fields.length
      || Object.keys(input).some(key => !fields.includes(key)) || typeof input.equipmentType !== "string"
      || !input.expectedEquipment || typeof input.expectedEquipment !== "object" || Array.isArray(input.expectedEquipment)
      || (kind === "reroll" && typeof input.slotId !== "string")) throw new PlayerError("invalid_equipment_request");
    const type = /** @type {EquipmentTypeEnum} */ (input.equipmentType);
    const expected = /** @type {Equipment} */ (input.expectedEquipment);
    const result = kind === "upgrade" ? await upgradeEquipmentLevel({ id: userId }, id, type, expected)
      : await rerollStatSlot({ id: userId }, id, type, /** @type {EquipmentModifierSlotEnum} */ (input.slotId), expected);
    return finishEquipmentChange(userId, result, kind);
  };
  /**
   * @param {string} userId
   * @param {string} id
   */
  const transformation = async (userId, id) => {
    const pokemon = await findOwnedPokemon(userId, id);
    if (!pokemon) throw new PlayerError("pokemon_not_found", 404);
    return projectTransformation(pokemon, await requireTrainer(userId));
  };

  /**
   * @param {string} userId
   * @param {string} id
   * @param {Record<string, unknown>} input
   */
  const confirmTransformation = async (userId, id, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input) || Object.keys(input).length !== 3
      || Object.keys(input).some(key => !["kind", "targetSpeciesId", "expectedVersion"].includes(key))
      || (input.kind !== "evolve" && input.kind !== "form")
      || typeof input.targetSpeciesId !== "string" || typeof input.expectedVersion !== "string") {
      throw new PlayerError("invalid_transformation_request");
    }
    const { kind, targetSpeciesId, expectedVersion } = input;
    const result = await changePokemonSpecies({ id: userId }, id, { kind, targetSpeciesId, expectedVersion });
    if (!result.data) throw new PlayerError(result.code || "transformation_failed", result.status || 400);
    let { trainer, pokemon } = result.data;
    const warnings = result.warning ? [result.warning] : [];
    const grant = kind === "evolve" ? eventConfig[eventNames.POKEMON_EVOLVE_CONFIRM] : { exp: 5, money: 10 };
    try {
      const awarded = await addExpAndMoneyTrainer(await requireTrainer(userId), grant.exp || 0, grant.money || 0);
      if (awarded.err) throw new Error(awarded.err);
    } catch (error) {
      logger.warn("Transformation participation grant failed", error);
      warnings.push("Participation rewards could not be confirmed.");
    }
    try {
      trainer = await requireTrainer(userId);
      const refreshed = await findOwnedPokemon(userId, id);
      if (!refreshed) throw new Error("pokemon_not_found");
      pokemon = refreshed;
    } catch (error) {
      logger.warn("Transformation refresh failed", error);
      warnings.push("Refreshed Pokémon and money could not be confirmed.");
    }
    return {
      ...projectTransformation(pokemon, trainer),
      items: projectBag(trainer).items,
      change: { kind, previousName: result.data.previousName, targetName: pokemonConfig[result.data.targetSpeciesId].name },
      ...(warnings.length ? { warning: warnings.join(" ") } : {}),
    };
  };

  /** @param {string} userId */
  const party = async (userId) => {
    const trainer = await requireTrainer(userId);
    const records = await findPartyMembers(userId, [trainer.party]);
    return { party: { ...projectFormation(trainer.party, projectPartyMembers(records, trainer)), targets: projectPartyTargets(trainer.party) } };
  };

  /** @param {string} userId */
  const partyPresets = async (userId) => {
    const trainer = await requireTrainer(userId);
    const saved = presetNumbers.map(number => trainer.savedParties?.[number] === undefined ? emptyFormation : trainer.savedParties[number]);
    const records = await findPartyMembers(userId, [trainer.party, ...saved]);
    const members = projectPartyMembers(records, trainer);
    return {
      active: { ...projectPreset(trainer.party, members),
        canSave: isValidFormation(trainer.party, records) && trainer.party.pokemonIds.some(Boolean) },
      presets: saved.map((formation, index) => ({ number: presetNumbers[index], ...projectPreset(formation, members) })),
    };
  };

  /**
   * @param {string} userId
   * @param {{kind?: unknown, number?: unknown, expectedActive?: unknown, expectedPreset?: unknown} | undefined} input
   */
  const changePartyPreset = async (userId, input) => {
    if (!input || (input.kind !== "save" && input.kind !== "swap") ||
        typeof input.number !== "number" || !presetNumbers.includes(input.number) ||
        typeof input.expectedActive !== "string" || typeof input.expectedPreset !== "string") {
      throw new PlayerError("invalid_party_preset_command");
    }
    const trainer = await requireTrainer(userId);
    const slot = trainer.savedParties?.[input.number];
    const saved = slot === undefined ? emptyFormation : slot;
    const activeVersion = formationVersion(trainer.party);
    const savedVersion = formationVersion(saved);
    if (input.expectedActive !== activeVersion || input.expectedPreset !== savedVersion) {
      throw new PlayerError("party_presets_changed", 409);
    }

    const saving = input.kind === "save";
    const source = saving ? trainer.party : saved;
    if (!isValidFormation(source, await findPartyMembers(userId, [source])) ||
        (saving && !source.pokemonIds.some(Boolean))) {
      throw new PlayerError(saving ? "invalid_active_party" : "invalid_saved_party");
    }
    if (activeVersion !== savedVersion) {
      const path = `savedParties.${input.number}`;
      // A swap is one guarded update to the trainer document on standalone MongoDB.
      const result = await updateDocument(collectionNames.USERS, {
        _id: trainer._id, userId, party: { $eq: trainer.party }, ...releaseGuard(trainer),
        [path]: slot === undefined ? { $exists: false } : { $eq: slot },
      }, { $set: { [path]: trainer.party, ...(saving ? {} : { party: saved }) } });
      if (!result.matchedCount) throw new PlayerError("party_presets_changed", 409);
    }
    return partyPresets(userId);
  };

  /** @param {string} userId */
  const npcs = async (userId) => ({ npcs: projectNpcCatalog(await requireTrainer(userId)) });
  const dungeons = async (userId) => {
    await requireTrainer(userId);
    return { dungeons: projectDungeonCatalog() };
  };
  const tower = async (userId) => {
    const trainer = await requireTrainer(userId);
    return { ...projectTowerCatalog(), lastTowerStage: trainer.lastTowerStage };
  };
  /** @param {string} userId */
  const profile = async (userId) => ({ trainer: projectTrainerProfile(await requireTrainer(userId)) });
  /** @param {string} userId */
  const bag = async (userId) => projectBag(await requireTrainer(userId));
  /**
   * @param {string} userId
   * @param {Record<string, any>} input
   */
  const interact = async (userId, input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new PlayerError("invalid_interaction");
    let result;
    if (input.kind === "collection" && Object.keys(input).every((key) => ["kind", "query"].includes(key))) {
      result = await collection(userId, input.query);
    } else if (input.kind === "inspect" && Object.keys(input).every((key) => ["kind", "pokemonId"].includes(key))) {
      result = await detail(userId, input.pokemonId);
    } else if (["party.place", "party.remove"].includes(input.kind) &&
        Object.keys(input).every((key) => ["kind", "pokemonId", "index", "expectedOccupant"].includes(key)) &&
        Object.prototype.hasOwnProperty.call(input, "expectedOccupant")) {
      const command = await executePartyCommand({ id: userId }, { kind: input.kind, pokemonId: input.pokemonId, index: input.index, expectedOccupant: input.expectedOccupant });
      if (command.err) throw new PlayerError(command.code || "invalid_party_command", command.code === "party_changed" ? 409 : 400);
      result = await party(userId);
    } else if (input.kind === "npc.start" && typeof input.npcId === "string" && typeof input.difficulty === "string" &&
        Object.keys(input).every((key) => ["kind", "npcId", "difficulty"].includes(key))) {
      if (!isDurableBattleEnabled()) throw new PlayerError("battle_unavailable", 503);
      const prepared = await buildNpcBattle({ user: { id: userId }, npcId: input.npcId, difficulty: input.difficulty, refreshIdentity: false });
      if (prepared.err) throw new PlayerError(prepared.code, prepared.code === "trainer_unavailable" ? 503 : 400);
      const started = await (await getDurableBattleService()).start({ battle: prepared.data,
        mode: { type: "pve", npcId: input.npcId, difficulty: input.difficulty } });
      result = { battleId: started.battleId };
    } else if (input.kind === "dungeon.start" && typeof input.dungeonId === "string" && typeof input.difficulty === "string" &&
        Object.keys(input).every((key) => ["kind", "dungeonId", "difficulty"].includes(key))) {
      if (!isDurableBattleEnabled()) throw new PlayerError("battle_unavailable", 503);
      const durable = await getDurableBattleService();
      const started = await startDungeon({ userId, dungeonId: input.dungeonId, difficulty: input.difficulty, start: (battle) => durable.start(battle) });
      if (started.err) throw new PlayerError(started.code, started.code === "trainer_unavailable" ? 503 : 400);
      result = { battleId: started.battleId };
    } else if (input.kind === "tower.start" && Number.isInteger(input.stage) &&
        Object.keys(input).every((key) => ["kind", "stage"].includes(key))) {
      if (!isDurableBattleEnabled()) throw new PlayerError("battle_unavailable", 503);
      const durable = await getDurableBattleService();
      const started = await startTower({
        userId, stage: input.stage, listActive: (id) => durable.listActive(id), start: (battle) => durable.start(battle),
      });
      if (started.err) throw new PlayerError(started.code, started.code === "trainer_unavailable" ? 503 : 400);
      result = { battleId: started.battleId };
    } else throw new PlayerError("invalid_interaction");
    // Participation rewards are best effort. Never replay a completed command
    // because its grant failed; duplicates across separate requests are accepted.
    try {
      const grant = await addExpAndMoneyTrainer(await requireTrainer(userId), 5, 10);
      if (grant.err) logger.warn("Player interaction grant failed", grant.err);
    } catch (error) { logger.warn("Player interaction grant failed", error); }
    return { ...result, ...await profile(userId) };
  };
  /** @param {string} userId */
  const getCatch = async (userId) => catchCatalog(await requireTrainer(userId));

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const makeCatch = async (userId, input) => {
    if (!input || typeof input.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(input.requestId)
        || typeof input.pokeballId !== "string" || typeof input.bannerIndex !== "number"
        || typeof input.quantity !== "number" || typeof input.version !== "string" || input.version.length > 4096
        || Object.keys(input).some(key => !["requestId", "pokeballId", "bannerIndex", "quantity", "version"].includes(key))) {
      throw new PlayerError("invalid_catch");
    }
    try {
      const receipt = await catchPokemon(userId, input.requestId, {
        pokeballId: input.pokeballId, bannerIndex: input.bannerIndex, quantity: input.quantity, version: input.version,
      });
      const trainer = await requireTrainer(userId);
      return {
        bannerName: receipt.bannerName,
        pokemons: receipt.pokemons.map(pokemon => {
          const caught = projectPokemonDetail(pokemon, trainer);
          return { ...caught, baseOddsDenominator: baseCatchOddsDenominator(caught) };
        }),
      };
    } catch (error) {
      if (error instanceof CatchError) throw new PlayerError(error.code, error.status);
      throw error;
    }
  };
  /** @param {string} userId */
  const getShop = async (userId) => shopCatalog(await requireTrainer(userId));

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const buyShopItem = async (userId, input) => {
    if (!input || Object.keys(input).length !== 4 ||
        typeof input.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId) ||
        typeof input.itemId !== "string" || !Object.prototype.hasOwnProperty.call(shopItemConfig, input.itemId) ||
        typeof input.quantity !== "number" || !Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 10 ||
        typeof input.version !== "string" || input.version.length > 128) {
      throw new PlayerError("invalid_purchase");
    }
    const { itemId, requestId, quantity, version } = /** @type {ShopCommand} */ (input);
    const result = await purchase(await requireTrainer(userId), itemId, quantity, { requestId, itemId, quantity, version });
    if (result.code) throw new PlayerError(result.code, 409);
    return { catalog: shopCatalog(result.data), trainer: projectTrainerProfile(result.data),
      rewards: rewardRows(result.receipt.rewards) };
  };

  /** @param {string} userId */
  const getCrafting = async (userId) => craftingCatalog(await requireTrainer(userId));

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const makeCraft = async (userId, input) => {
    if (!input || typeof input.requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(input.requestId)
      || typeof input.itemId !== "string" || typeof input.version !== "string" || input.version.length > 2048
      || (input.quantity !== 1 && input.quantity !== 10)
      || Object.keys(input).some(key => !["requestId", "itemId", "version", "quantity"].includes(key))) {
      throw new PlayerError("invalid_craft");
    }
    try {
      const { requestId, itemId, version, quantity } = input;
      return await craftForWeb(userId, { requestId, itemId, version, quantity });
    } catch (error) {
      if (error instanceof CraftingError) throw new PlayerError(error.code, error.status);
      throw error;
    }
  };
  /** @param {string} userId */
  const quests = async (userId) => getQuestRewards(await requireTrainer(userId));

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const claimGift = async (userId, input) => {
    if (!input || Object.keys(input).length !== 5 ||
        typeof input.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId) ||
        (input.kind !== "daily" && input.kind !== "levels") ||
        typeof input.day !== "number" || !Number.isSafeInteger(input.day) ||
        typeof input.celebi !== "boolean" || !Array.isArray(input.levels) ||
        (input.kind === "daily" ? input.levels.length !== 0 : !input.levels.length) ||
        input.levels.length > 99 || input.levels.some((n, i, list) =>
          !Number.isInteger(n) || n < 2 || n > 100 || (i > 0 && n <= list[i - 1]))) {
      throw new PlayerError("invalid_gift_claim");
    }
    const { requestId, kind, day, levels, celebi } = input;
    const result = await claimTrainerGift(await requireTrainer(userId), kind, getTrainerFromId,
      { requestId, kind, day, levels, celebi });
    if (result.code) throw new PlayerError(result.code, 409);
    const { receipt } = result;
    const summary = kind === "daily" ? "Daily gift" :
      `Level${receipt.levels.length === 1 ? "" : "s"} ${receipt.levels.join(", ")}`;
    return { summary, rewards: rewardRows(receipt.rewards) };
  };

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const claimQuests = async (userId, input) => {
    if (!input || Object.keys(input).length !== 4 ||
        typeof input.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId) ||
        typeof input.day !== "number" || !Number.isSafeInteger(input.day) ||
        typeof input.revision !== "number" || !Number.isSafeInteger(input.revision) || input.revision < 0 ||
        !Object.prototype.hasOwnProperty.call(input, "target")) throw new PlayerError("invalid_quest_claim");

    let target = null;
    if (input.target !== null) {
      const value = /** @type {Record<string, unknown>} */ (input.target);
      if (!value || typeof value !== "object" || Object.keys(value).length !== 3 ||
          typeof value.id !== "string" || typeof value.stage !== "number" || !Number.isSafeInteger(value.stage) || value.stage < 0 ||
          !((value.type === questTypeEnum.DAILY && Object.prototype.hasOwnProperty.call(dailyQuestConfig, value.id)) ||
          (value.type === questTypeEnum.ACHIEVEMENT && Object.prototype.hasOwnProperty.call(achievementConfig, value.id)))) {
        throw new PlayerError("invalid_quest_claim");
      }
      target = { id: /** @type {QuestEnum} */ (value.id), stage: value.stage, type: value.type };
    }
    try {
      return await claimQuestRewards(await requireTrainer(userId), {
        requestId: input.requestId, day: input.day, revision: input.revision, target,
      });
    } catch (error) {
      if (error instanceof QuestRewardError) throw new PlayerError(error.code, error.status);
      throw error;
    }
  };

  /**
   * @param {string} userId
   * @param {Record<string, unknown>} input
   */
  const claimTutorial = async (userId, input) => {
    if (!input || Object.keys(input).length !== 2 || !isTutorialRewardStage(input.stage) ||
        typeof input.requestId !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId)) {
      throw new PlayerError("invalid_tutorial_claim");
    }
    const result = await claimTutorialStage(await requireTrainer(userId), input.stage, input.requestId);
    if (result.code) throw new PlayerError(result.code, 409);
    return { summary: tutorialName(input.stage), rewards: rewardRows(result.rewards) };
  };

  return { collection, detail, lockPokemon, releasePreview, release, training, train, build, changeNature, changeHeldItem: changeHeld, equipment,
    /**
     * @param {string} userId
     * @param {string} id
     * @param {Record<string, unknown>} input
     * @returns {Promise<PokemonEquipmentViewResult>}
     */
    upgradeEquipment: (userId, id, input) => changeEquipment(userId, id, input, "upgrade"),
    /**
     * @param {string} userId
     * @param {string} id
     * @param {Record<string, unknown>} input
     * @returns {Promise<PokemonEquipmentViewResult>}
     */
    rerollEquipment: (userId, id, input) => changeEquipment(userId, id, input, "reroll"),
    transformation, confirmTransformation, party, partyPresets, changePartyPreset, profile, npcs, dungeons, tower, bag, interact, getCatch, makeCatch, getCrafting, makeCraft, getShop, buyShopItem, quests, claimQuests, claimTutorial, claimGift };
};

module.exports = { createPlayerService, parseCollectionQuery, projectPokemon, projectPokemonDetail, projectPartyTargets, PlayerError };
