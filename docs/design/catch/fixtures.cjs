const { pokemonConfig } = require('../../../src/config/pokemonConfig');
const { bannerConfig } = require('../../../src/config/gachaConfig');
const { rarities } = require('../../../src/enums/pokemonEnums');
module.exports = {
  banners: bannerConfig.map(b => ({ name: b.name, description: b.description, image: b.image, kind: b.bannerType, featured: Object.values(b.rateUp() || {}).flat() })),
  pokemon: Object.fromEntries(Object.entries(pokemonConfig).map(([id, p]) => [id, {id, name:p.name, sprite:p.sprite, shinySprite:p.shinySprite, rarity:p.rarity, stats:p.baseStats}])),
};
