const seedrandom = require("seedrandom");
const {
  backpackItems,
  backpackItemConfig,
  backpackHeldItemConfig,
} = require("./backpackConfig");
const { rarities, rarityBins, getGeneration } = require("./pokemonConfig");
const { drawIterable } = require("../utils/gachaUtils");
const { getFullUTCDate, formatMoney } = require("../utils/utils");
const { pokemonIdEnum } = require("../enums/pokemonEnums");
const { celebiMythicConfig } = require("./mythicConfig");
const { emojis } = require("../enums/emojis");

const pokemonRollRules = Object.freeze({
  ivCount: 6,
  maxIv: 31,
  legendaryPerfectIvs: 3,
  productionShinyDenominator: 1024,
});

const dailyRewardChances = Object.freeze({
  [backpackItems.POKEBALL]: 0.7,
  [backpackItems.GREATBALL]: 0.25,
  [backpackItems.ULTRABALL]: 0.04,
  [backpackItems.MASTERBALL]: 0.01,
});

const pokeballConfig = Object.freeze({
  [backpackItems.POKEBALL]: {
    chances: {
      [rarities.COMMON]: 0.7,
      [rarities.RARE]: 0.25,
      [rarities.EPIC]: 0.04,
      [rarities.LEGENDARY]: 0.01,
    },
    pity: 1,
  },
  [backpackItems.GREATBALL]: {
    chances: {
      [rarities.COMMON]: 0.3,
      [rarities.RARE]: 0.55,
      [rarities.EPIC]: 0.12,
      [rarities.LEGENDARY]: 0.03,
    },
    pity: 3,
  },
  [backpackItems.ULTRABALL]: {
    chances: {
      [rarities.RARE]: 0.45,
      [rarities.EPIC]: 0.5,
      [rarities.LEGENDARY]: 0.05,
    },
    pity: 5,
  },
  [backpackItems.MASTERBALL]: {
    chances: {
      [rarities.EPIC]: 0.9,
      [rarities.LEGENDARY]: 0.1,
    },
    pity: 10,
  },
});

/** @typedef {Enum<bannerTypes>} BannerTypeEnum */
const bannerTypes = Object.freeze({
  STANDARD: "standard",
  ROTATING: "rotating",
  SPECIAL: "special",
});

const bannerTypeConfig = Object.freeze({
  [bannerTypes.STANDARD]: {
    name: "Standard",
    description: "Standard banner with all currently available gacha Pokemon.",
  },
  [bannerTypes.ROTATING]: {
    name: "Rotating",
    description: "Banner which rotates rate-up Pokemon randomly every day.",
  },
  [bannerTypes.SPECIAL]: {
    name: "Special",
    description:
      "Special banner with a limited-time or hand-chosen rate-up Pokemon.",
  },
});

/**
 * @typedef {object} BannerData
 * @property {BannerTypeEnum} bannerType
 * @property {string} name
 * @property {string} description
 * @property {function(): PartialRecord<RarityEnum, Array<PokemonIdEnum>> } rateUp
 * @property {string=} image
 */

/**
 * @type {Array<BannerData>}
 */
const bannerConfigRaw = [
  {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Volo's Giratina",
    description:
      "The legendary Volo's Giratina and Cynthia's Garchomp are available for a limited time as we wrap up Gen 4! For more information, use `/events`.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [pokemonIdEnum.VOLO_GIRATINA_ALTERED],
      [rarities.EPIC]: [pokemonIdEnum.CYNTHIA_GARCHOMP],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-gen4-banner.png",
  },
  {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Gen 4 Wrap-up New Pokemon",
    description:
      "Pull for the new Pokemon released during the Gen 4 Wrap-up Event! These Pokemon are NOT limited and are available in all banners.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [
        pokemonIdEnum.DIALGA,
        pokemonIdEnum.PALKIA,
        pokemonIdEnum.GIRATINA_ALTERED,
      ],
      [rarities.EPIC]: [
        pokemonIdEnum.DITTO,
        pokemonIdEnum.KINGDRA,
        pokemonIdEnum.SMEARGLE,
        pokemonIdEnum.MEDICHAM,
        pokemonIdEnum.ABSOL,
      ],
      [rarities.RARE]: [
        pokemonIdEnum.KANGASKHAN,
        pokemonIdEnum.XATU,
        pokemonIdEnum.UNOWN,
        pokemonIdEnum.PLUSLE,
        pokemonIdEnum.MINUN,
      ],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-gen4-banner.png",
  },
  /**
     {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Pokestar Anniversary",
    description:
      "To celebrate Pokestar's anniversary, the mascot of Pokestar, PokeStarmie, is available for a limited time! For more information, use `/events`.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [pokemonIdEnum.POKESTARMIE],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-main-banner.png",
  },
  {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Pokestar Launch Re-Run",
    description:
      "The launch celebration is being re-run to celebrate Pokestar's anniversary! Pull for the limited Gary's Blastoise and Ash's Pikachu! For more information, use `/events`.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [
        pokemonIdEnum.GARYS_BLASTOISE,
        pokemonIdEnum.ASHS_PIKACHU,
      ],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-main-banner.png",
  },
  {
    bannerType: bannerTypes.SPECIAL,
    name: "[GEN 4] Pokemon of Myth",
    description:
      "Gen 4 has arrived! Pull for the legendary Dialga, Palkia, and Giratina, as well as other Gen 4 Pokemon! NOTE: These Pokemon are NOT limited and are available in all banners.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [
        pokemonIdEnum.DIALGA,
        pokemonIdEnum.PALKIA,
        pokemonIdEnum.GIRATINA_ALTERED,
      ],
      [rarities.EPIC]: [
        pokemonIdEnum.GASTRODON,
        pokemonIdEnum.LUCARIO,
        pokemonIdEnum.HIPPOWDON,
        pokemonIdEnum.TOXICROAK,
        pokemonIdEnum.MAMOSWINE,
        pokemonIdEnum.PORYGON_Z,
        pokemonIdEnum.GALLADE,
        pokemonIdEnum.DUSKNOIR,
        pokemonIdEnum.FROSLASS,
        pokemonIdEnum.ROTOM,
      ],
      [rarities.RARE]: [
        pokemonIdEnum.TURTWIG,
        pokemonIdEnum.CHIMCHAR,
        pokemonIdEnum.PIPLUP,
        pokemonIdEnum.WORMADAM_PLANT,
        pokemonIdEnum.MOTHIM,
        pokemonIdEnum.MUNCHLAX,
      ],
    }),
  },
  /**
     {
    bannerType: bannerTypes.SPECIAL,
    name: "[GEN 4] Lake Trio Banner",
    description:
      "Gen 4 has arrived! Pull for the legendary Uxie, Azelf, and Mesprit as well as other Gen 4 Pokemon! NOTE: These Pokemon are NOT limited and are available in all banners.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [
        pokemonIdEnum.UXIE,
        pokemonIdEnum.MESPRIT,
        pokemonIdEnum.AZELF,
      ],
      [rarities.EPIC]: [
        pokemonIdEnum.TORTERRA,
        pokemonIdEnum.INFERNAPE,
        pokemonIdEnum.EMPOLEON,
        pokemonIdEnum.STARAPTOR,
        pokemonIdEnum.LUXRAY,
        pokemonIdEnum.ROSERADE,
        pokemonIdEnum.RAMPARDOS,
        pokemonIdEnum.BASTIODON,
        pokemonIdEnum.VESPIQUEN,
        pokemonIdEnum.FLOATZEL,
        pokemonIdEnum.AMBIPOM,
        pokemonIdEnum.DRIFBLIM,
        pokemonIdEnum.LOPUNNY,
        pokemonIdEnum.HONCHKROW,
        pokemonIdEnum.SKUNTANK,
        pokemonIdEnum.BRONZONG,
        pokemonIdEnum.SPIRITOMB,
        pokemonIdEnum.GARCHOMP,
        pokemonIdEnum.ABOMASNOW,
        pokemonIdEnum.WEAVILE,
        pokemonIdEnum.MAGNEZONE,
        pokemonIdEnum.LICKILICKY,
        pokemonIdEnum.RHYPERIOR,
        pokemonIdEnum.ELECTIVIRE,
        pokemonIdEnum.MAGMORTAR,
        pokemonIdEnum.TOGEKISS,
        pokemonIdEnum.YANMEGA,
        pokemonIdEnum.LEAFEON,
        pokemonIdEnum.GLACEON,
        pokemonIdEnum.GLISCOR,
      ],
      [rarities.RARE]: [
        pokemonIdEnum.TURTWIG,
        pokemonIdEnum.CHIMCHAR,
        pokemonIdEnum.PIPLUP,
        pokemonIdEnum.BIBAREL,
        pokemonIdEnum.KRICKETUNE,
        pokemonIdEnum.PACHIRISU,
        pokemonIdEnum.PURUGLY,
      ],
    }),
  },
   */
  /**
     {
    bannerType: bannerTypes.SPECIAL,
    name: "[GEN 4] VGC Legends Banner",
    description:
      "Gen 4 has arrived! Pull for the legendary Heatran, Cresselia, Regiggas, as well as other Gen 4 Pokemon! NOTE: These Pokemon are NOT limited and are available in all banners.",
    rateUp: () => ({
      [rarities.LEGENDARY]: [
        pokemonIdEnum.REGIGIGAS,
        pokemonIdEnum.HEATRAN,
        pokemonIdEnum.CRESSELIA,
      ],
      [rarities.EPIC]: [
        pokemonIdEnum.GASTRODON,
        pokemonIdEnum.LUCARIO,
        pokemonIdEnum.HIPPOWDON,
        pokemonIdEnum.TOXICROAK,
        pokemonIdEnum.MAMOSWINE,
        pokemonIdEnum.PORYGON_Z,
        pokemonIdEnum.GALLADE,
        pokemonIdEnum.DUSKNOIR,
        pokemonIdEnum.FROSLASS,
        pokemonIdEnum.ROTOM,
      ],
      [rarities.RARE]: [
        pokemonIdEnum.TURTWIG,
        pokemonIdEnum.CHIMCHAR,
        pokemonIdEnum.PIPLUP,
        pokemonIdEnum.WORMADAM_PLANT,
        pokemonIdEnum.MOTHIM,
        pokemonIdEnum.MUNCHLAX,
      ],
    }),
  },
  /* {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Twitch Plays Pokemon Anniversary",
    description:
      "The Twitch Plays Pokemon banner is back for its anniversary! Pull to get the limited-time iconic Pokemon from the original Twitch Plays Pokemon Red! For more information, use `/events`.",
    rateUp: () => ({
      [rarities.LEGENDARY]: ["139-1", "145-1", "136-1"],
      [rarities.EPIC]: ["18-1", "34-1", "49-1", "131-1"],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-tpp-banner.png",
  },
  /* {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Team Aqua Banner",
    description:
      "Team Aqua is here to conquer the seas! Pull for the limited Aqua Leader Archie's Kyogre and Team Aqua's Sharpedo!",
    rateUp: () => ({
      [rarities.LEGENDARY]: [pokemonIdEnum.ARCHIES_KYOGRE],
      [rarities.EPIC]: [pokemonIdEnum.AQUAS_SHARPEDO],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-aqua-magma-banner.png",
  },
  {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Team Magma Banner",
    description:
      "Team Magma is here to conquer the land! Pull for the limited Magma Leader Maxie's Groudon and Team Magma's Camerupt!",
    rateUp: () => ({
      [rarities.LEGENDARY]: [pokemonIdEnum.MAXIES_GROUDON],
      [rarities.EPIC]: [pokemonIdEnum.MAGMAS_CAMERUPT],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-aqua-magma-banner.png",
  },
  /* {
    bannerType: bannerTypes.SPECIAL,
    name: "[EVENT] Launch Celebration Re-Run",
    description:
      "The launch celebration is being re-run! Pull for the limited Gary's Blastoise and Ash's Pikachu, who have also received buffs! For more information, use `/events`.",
    rateUp: () => ({
      [rarities.LEGENDARY]: ["9-1", "25-1"],
      [rarities.EPIC]: ["3", "6", "9", "131", "143"],
      [rarities.RARE]: ["1", "4", "7", "133"],
    }),
    image:
      "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-launch-banner.png",
  },
  /* {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Rubber Infernape",
        "description": "The One Piece Gear 5 event is here! Pull for the limited-time Rubber Infernape, a powerful attacker who can awaken, as well as other event Epics!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["392-1"],
                [rarities.EPIC]: ["123-1", "237-1", "289-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-op-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Raykaido",
        "description": "The One Piece Gear 5 event is here! Pull for the limited-time Raykaido, a bruiser tank with lots of healing, as well as other event Epics!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["384-1"],
                [rarities.EPIC]: ["123-1", "237-1", "289-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-op-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Red Hair Mewtwo",
        "description": "The One Piece Gear 5 event is here! Pull for the limited-time Red Hair Mewtwo, a super speedy AoE attacker, as well as other event Epics!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["150-2"],
                [rarities.EPIC]: ["123-1", "237-1", "289-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-op-banner.png"
    },
    /*{
        "bannerType": bannerTypes.SPECIAL,
        "name": "[GEN 3] Legendary Golems Banner",
        "description": "Gen 3 has arrived! Pull for the legendary Regirock, Regice, Registeel, as well as other Gen 3 Pokemon! NOTE: The Golems are NOT limited and are available in all banners.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["377", "378", "379"],
                [rarities.EPIC]: ["254", "257", "260", "272", "275", "282", "286", "289", "297", "306", "310", "319", "321", "330", "334", "344", "346", "348", "350", "365", "373", "376"],
                [rarities.RARE]: ["264", "267", "269", "277", "279", "302", "303", "324"]
            }
        }
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[GEN 3] Eon Banner",
        "description": "Gen 3 has arrived! Pull for the legendary Latias, Latios, as well as other Gen 3 Pokemon! NOTE: The Eon Pokemon are NOT limited and are available in all banners.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["380", "381"],
                [rarities.EPIC]: ["254", "257", "260", "272", "275", "282", "286", "289", "297", "306", "310", "319", "321", "330", "334", "344", "346", "348", "350", "365", "373", "376"],
                [rarities.RARE]: ["264", "267", "269", "277", "279", "302", "303", "324"]
            }
        }
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[GEN 3] Weather Trio Banner",
        "description": "Gen 3 has arrived! Pull for the legendary Kyogre, Groudon, Rayquaza, as well as other Gen 3 Pokemon! NOTE: The Weather Trio are NOT limited and are available in all banners.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["382", "383", "384"],
                [rarities.EPIC]: ["254", "257", "260", "272", "275", "282", "286", "289", "297", "306", "310", "319", "321", "330", "334", "344", "346", "348", "350", "365", "373", "376"],
                [rarities.RARE]: ["264", "267", "269", "277", "279", "302", "303", "324"]
            }
        }
    },
    /*{
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Billionaire Sableye",
        "description": "Trading has arrived! Pull for the rich Sableye who made a fortune trading Pokemon!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["302-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-trade-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Scammer Thievul",
        "description": "Trading has arrived! Pull for the devious Thievul who tricks trainers into taking unfavorable deals!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["828-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-trade-banner.png"
    },
    /*{
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Shadow Lugia",
        "description": "Shadow Lugia has arrived! Pull for the legendary Shadow Lugia, as well as powerful limited variations of other Gen 2 Pokemon!",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["249-1"],
                [rarities.EPIC]: ["157-1", "248-1"],
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-gen2-banner.png"
    },
    /*{
        "bannerType": bannerTypes.SPECIAL,
        "name": "[GEN 2] Lugia's Banner",
        "description": "Gen 2 has arrived! Pull for the legendary Lugia, as well as other Gen 2 Pokemon! NOTE: Lugia is NOT limited and is available in all banners.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["249"],
                [rarities.EPIC]: ["123", "186", "202", "213", "227", "241", "248"],
                [rarities.RARE]: ["166", "168", "184", "192", "195", "204", "228", "231"]
            }
        }
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[GEN 2] Ho-oh's Banner",
        "description": "Gen 2 has arrived! Pull for the legendary Ho-oh, as well as other Gen 2 Pokemon! NOTE: Ho-oh is NOT limited and is available in all banners.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["250"],
                [rarities.EPIC]: ["123", "186", "202", "213", "227", "241", "248"],
                [rarities.RARE]: ["166", "168", "184", "192", "195", "204", "228", "231"]
            }
        }
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Team Rocket Trio",
        "description": "Prepare for trouble... and make it double! Pull for the Team Rocket Trio's limited signature Pokemon as well as the limited legendary Meowth! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["52-1"],
                [rarities.EPIC]: ["24-1", "110-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-rocket-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Mewtwo Strikes Back",
        "description": "Mewtwo has returned to Pokestar! Pull for the powerful limited Armored Mewtwo, as well as the (non-limited) other clones! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["150-1"],
                [rarities.EPIC]: ["3", "6", "9"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-rocket-banner.png"
    },
    /*{
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] God of Anarchy",
        "description": "The Lord Helix has graced Pokestar with its presence! Pull for the powerful limited Lord Helix, as well as Twitch Plays Red's other Pokemon! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["139-1"],
                [rarities.EPIC]: ["18-1", "34-1", "49-1", "131-1"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-tpp-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] False Prophet",
        "description": "To rival the Lord Helix, the False Prophet of Democracy comes to challenge! Pull for the powerful limited False Prophet, as well as the Eeveelutions who could have been! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["136-1"],
                [rarities.EPIC]: ["134", "135", "136"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-tpp-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Bloody Sunday",
        "description": "Sacrifices must be made to gain powerful Pokemon! Pull for the powerful limited AA-j Zapdos, as well as those who passed in Bloody Sunday! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["145-1"],
                [rarities.EPIC]: ["34", "45", "76", "103"],
                [rarities.RARE]: ["20", "47", "49"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-tpp-banner.png"
    },
    /* {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Ash's Banner",
        "description": "The launch celebration has arrived! Pull for some of Ash and Red's best Pokemon, as well as a powerful limited Pikachu variant! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["25-1"],
                [rarities.EPIC]: ["3", "6", "9", "131", "143"],
                [rarities.RARE]: ["1", "4", "7"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-launch-banner.png"
    },
    {
        "bannerType": bannerTypes.SPECIAL,
        "name": "[EVENT] Gary's Banner",
        "description": "The launch celebration has arrived! Pull for some of Gary and Blue's best Pokemon, as well as a powerful limited Blastoise variant! For more information, use `/events`.",
        "rateUp": () => {
            return {
                [rarities.LEGENDARY]: ["9-1"],
                [rarities.EPIC]: ["18", "59", "65", "103"],
                [rarities.RARE]: ["7", "112", "133"]
            }
        },
        "image": "https://raw.githubusercontent.com/ewei068/pokestar/main/media/images/events/pokestar-launch-banner.png"
    },
   */
  {
    bannerType: bannerTypes.ROTATING,
    name: "[GEN 1] Rotating",
    description:
      "Banner which rotates rate-up Generation I Pokemon randomly every day.",
    rateUp: () => {
      // seedrandom using date
      const date = getFullUTCDate();
      const rng = seedrandom(date);
      const gen1Legendaries = rarityBins[rarities.LEGENDARY].filter(
        (p) => getGeneration(p) === 1
      );
      const gen1Epics = rarityBins[rarities.EPIC].filter(
        (p) => getGeneration(p) === 1
      );
      return {
        [rarities.LEGENDARY]: drawIterable(gen1Legendaries, 1, {
          replacement: false,
          rng,
        }),
        [rarities.EPIC]: drawIterable(gen1Epics, 3, {
          replacement: false,
          rng,
        }),
      };
    },
  },
  {
    bannerType: bannerTypes.ROTATING,
    name: "[GEN 2] Rotating",
    description:
      "Banner which rotates rate-up Generation II Pokemon randomly every day.",
    rateUp: () => {
      // seedrandom using date
      const date = getFullUTCDate();
      const rng = seedrandom(date);
      const gen2Legendaries = rarityBins[rarities.LEGENDARY].filter(
        (p) => getGeneration(p) === 2
      );
      const gen2Epics = rarityBins[rarities.EPIC].filter(
        (p) => getGeneration(p) === 2
      );
      return {
        [rarities.LEGENDARY]: drawIterable(gen2Legendaries, 1, {
          replacement: false,
          rng,
        }),
        [rarities.EPIC]: drawIterable(gen2Epics, 3, {
          replacement: false,
          rng,
        }),
      };
    },
  },
  {
    bannerType: bannerTypes.ROTATING,
    name: "[GEN 3] Rotating",
    description:
      "Banner which rotates rate-up Generation III Pokemon randomly every day.",
    rateUp: () => {
      // seedrandom using date
      const date = getFullUTCDate();
      const rng = seedrandom(date);
      const gen3Legendaries = rarityBins[rarities.LEGENDARY].filter(
        (p) => getGeneration(p) === 3
      );
      const gen3Epics = rarityBins[rarities.EPIC].filter(
        (p) => getGeneration(p) === 3
      );
      return {
        [rarities.LEGENDARY]: drawIterable(gen3Legendaries, 1, {
          replacement: false,
          rng,
        }),
        [rarities.EPIC]: drawIterable(gen3Epics, 3, {
          replacement: false,
          rng,
        }),
      };
    },
  },
  {
    bannerType: bannerTypes.ROTATING,
    name: "[GEN 4] Rotating",
    description:
      "Banner which rotates rate-up Generation IV Pokemon randomly every day.",
    rateUp: () => {
      // seedrandom using date
      const date = getFullUTCDate();
      const rng = seedrandom(date);
      const gen4Legendaries = rarityBins[rarities.LEGENDARY].filter(
        (p) => getGeneration(p) === 4
      );
      const gen4Epics = rarityBins[rarities.EPIC].filter(
        (p) => getGeneration(p) === 4
      );
      return {
        [rarities.LEGENDARY]: drawIterable(gen4Legendaries, 1, {
          replacement: false,
          rng,
        }),
        [rarities.EPIC]: drawIterable(gen4Epics, 3, {
          replacement: false,
          rng,
        }),
      };
    },
  },
  {
    bannerType: bannerTypes.STANDARD,
    name: "Standard",
    description: "Standard banner with all currently available gacha Pokemon.",
    // @ts-ignore
    rateUp: () => {},
  },
];
const bannerConfig = Object.freeze(bannerConfigRaw);

const getCelebiPool = () => {
  // seedrandom using date
  const date = getFullUTCDate();
  const rng = seedrandom(date);
  return {
    [rarities.LEGENDARY]: drawIterable(
      celebiMythicConfig[rarities.LEGENDARY],
      3,
      {
        replacement: false,
        rng,
      }
    ),
    [rarities.EPIC]: drawIterable(celebiMythicConfig[rarities.EPIC], 3, {
      replacement: false,
      rng,
    }),
  };
};

const MAX_PITY = 100;

const voteRewardsProbabilityDistribution = Object.freeze({
  [rarities.LEGENDARY]: 0.02,
  [rarities.EPIC]: 0.05,
  [rarities.RARE]: 0.26,
  [rarities.COMMON]: 0.67,
});

/** @typedef {Keys<rewardTypesConfigRaw>} RewardTypeEnum */

const defaultDisplayFunction = (displayName) => (quantity) =>
  `${displayName} x${quantity}`;

const defaultBackpackItemRewards = (itemId) => (quantity) => ({
  backpack: {
    [itemId]: quantity,
  },
});

/**
 * @satisfies {Record<string, {
 *  emoji: string,
 *  display: (quantity: number) => string,
 *  getRewards: (quantity: number) => FlattenedRewards,
 * }>}
 */
const rewardTypesConfigRaw = {
  masterball: {
    emoji: backpackItemConfig[backpackItems.MASTERBALL].emoji,
    display: defaultDisplayFunction("Masterball"),
    getRewards: defaultBackpackItemRewards(backpackItems.MASTERBALL),
  },
  greatball: {
    emoji: backpackItemConfig[backpackItems.GREATBALL].emoji,
    display: defaultDisplayFunction("Greatball"),
    getRewards: defaultBackpackItemRewards(backpackItems.GREATBALL),
  },
  ultraball: {
    emoji: backpackItemConfig[backpackItems.ULTRABALL].emoji,
    display: defaultDisplayFunction("Ultraball"),
    getRewards: defaultBackpackItemRewards(backpackItems.ULTRABALL),
  },
  pokeball: {
    emoji: backpackItemConfig[backpackItems.POKEBALL].emoji,
    display: defaultDisplayFunction("Pokeball"),
    getRewards: defaultBackpackItemRewards(backpackItems.POKEBALL),
  },
  knowledgeShard: {
    emoji: backpackItemConfig[backpackItems.KNOWLEDGE_SHARD].emoji,
    display: defaultDisplayFunction("Knowledge Shard"),
    getRewards: defaultBackpackItemRewards(backpackItems.KNOWLEDGE_SHARD),
  },
  emotionShard: {
    emoji: backpackItemConfig[backpackItems.EMOTION_SHARD].emoji,
    display: defaultDisplayFunction("Emotion Shard"),
    getRewards: defaultBackpackItemRewards(backpackItems.EMOTION_SHARD),
  },
  willpowerShard: {
    emoji: backpackItemConfig[backpackItems.WILLPOWER_SHARD].emoji,
    display: defaultDisplayFunction("Willpower Shard"),
    getRewards: defaultBackpackItemRewards(backpackItems.WILLPOWER_SHARD),
  },
  mint: {
    emoji: backpackItemConfig[backpackItems.MINT].emoji,
    display: defaultDisplayFunction("Mint"),
    getRewards: defaultBackpackItemRewards(backpackItems.MINT),
  },
  raidPass: {
    emoji: backpackItemConfig[backpackItems.RAID_PASS].emoji,
    display: defaultDisplayFunction("Raid Pass"),
    getRewards: defaultBackpackItemRewards(backpackItems.RAID_PASS),
  },
  dreamCard: {
    emoji: emojis.DREAM_CARD,
    display: defaultDisplayFunction("Dream Card"),
    getRewards: (quantity) => ({
      dreamCards: quantity,
    }),
  },
  money: {
    emoji: emojis.MONEY,
    display: formatMoney,
    getRewards: (quantity) => ({
      money: quantity,
    }),
  },
  randomHeldItem: {
    emoji: emojis.LEFTOVERS,
    display: defaultDisplayFunction("Random Held Item"),
    getRewards: (quantity) => {
      const heldItemsDrawn = drawIterable(
        Object.keys(backpackHeldItemConfig),
        quantity,
        {
          replacement: true,
        }
      );
      const backpack = {};
      for (const heldItem of heldItemsDrawn) {
        backpack[heldItem] = (backpack[heldItem] || 0) + 1;
      }
      return {
        backpack,
      };
    },
  },
};

const rewardTypesConfig = Object.freeze(rewardTypesConfigRaw);

// TODO: make some reusable util to display this stuff
/**
 * @type {Record<RarityEnum, PartialRecord<RewardTypeEnum, number>>}
 */
// @ts-ignore
const voteRewardsConfigRaw = {
  [rarities.LEGENDARY]: {
    masterball: 2,
    ultraball: 5,
    money: 20000,
    randomHeldItem: 2,
    raidPass: 3,
  },
  [rarities.EPIC]: {
    masterball: 1,
    ultraball: 2,
    money: 5000,
    randomHeldItem: 1,
    raidPass: 1,
    mint: 3,
    dreamCard: 30,
  },
  [rarities.RARE]: {
    greatball: 2,
    pokeball: 8,
    money: 2500,
    mint: 1,
    dreamCard: 15,
    knowledgeShard: 7,
    emotionShard: 7,
    willpowerShard: 7,
  },
  [rarities.COMMON]: {
    pokeball: 3,
    money: 1000,
    knowledgeShard: 3,
    emotionShard: 3,
    willpowerShard: 3,
  },
};

const voteRewardsConfig = Object.freeze(voteRewardsConfigRaw);

module.exports = {
  pokemonRollRules,
  dailyRewardChances,
  pokeballConfig,
  bannerTypes,
  bannerTypeConfig,
  bannerConfig,
  MAX_PITY,
  getCelebiPool,
  voteRewardsProbabilityDistribution,
  rewardTypesConfig,
  voteRewardsConfig,
};
