// Local review only. Use the game's actual rarity values and local sprite art.
const express = require("express");
const path = require("node:path");
const fs = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");
const root = path.resolve(__dirname, "../../..");
require.cache[require.resolve("../../../src/database/mongoHandler")] = {
  exports: new Proxy({}, { get: () => () => { throw new Error("Offline study"); } }),
};
const { pokemonConfig, typeConfig } = require("../../../src/config/pokemonConfig");
const { calculateWorth } = require("../../../src/utils/pokemonUtils");
const { MAX_RELEASE, MAX_POKEMON } = require("../../../src/config/trainerConfig");
const app = express();
for (const file of ["style.css", "ui.css", "components/reward-list.css", "components/toast-feed.css",
  "rewards/rewards.css", "collection/collection.css", "battles/arena/assets/battle-background.webp",
  "battles/arena/assets/grass-base.png"]) {
  app.get("/" + file, (_, res) => res.sendFile(path.join(root, "web/src", file)));
}
const spriteLayout = fs.readFileSync(path.join(root, "web/src/battles/arena/spriteLayout.ts"), "utf8");
app.get("/sprite-layout.js", (_, res) => res.type("js").send(stripTypeScriptTypes(spriteLayout)));
app.use("/sprites", express.static(path.join(root, "media/images/sprites")));
app.use("/images", express.static(path.join(root, "web/public/images")));
const art = [
  ["725-1","littenyan"], ["143-1","sleeping-snorlax"], ["151","/images/quests/mew"],
  ["445-1","cynthia-garchomp"], ["302-1","billionaire-sableye"], ["319-2","aqua-sharpedo"],
  ["249-1","shadow-lugia",true], ["323-1","magma-camerupt"], ["139-1","lord-helix"],
  ["123-1","zoro"], ["828-1","scammer-thievul"], ["487-1","volo-giratina"],
  ["150-1","armored-mewtwo"], ["382-1","aqua-kyogre"], ["383-1","magma-groudon"],
  ["392-1","luffy"], ["384-1","kaido"], ["237-1","sanji"], ["319-1","arlong"],
  ["289-1","garp"], ["34-1","fonz",true], ["131-1","air",true], ["49-1","atv",true],
  ["136-1","false-prophet",true], ["145-1","aaj",true], ["18-1","bjs",true],
  ["150-2","shanks"], ["302-1","billionaire-sableye",true],
];
const catalog = art.map(([speciesId, name, shiny = false]) => {
  const entry = pokemonConfig[speciesId];
  return { speciesId, name: entry.name, rarity: entry.rarity, shiny,
    types: entry.type.map(type => typeConfig[type].name),
    sprite: (name.startsWith("/") ? name : "/sprites/" + name + (shiny ? "-shiny" : "")) + ".png",
    worth: calculateWorth([{speciesId, shiny}]),
  };
});
app.get("/catalog.json", (_, res) => res.json({ catalog, limit: MAX_RELEASE, capacity: MAX_POKEMON }));
app.use(express.static(__dirname));
app.listen(61824, "127.0.0.1", () => console.log("Lock and release on http://127.0.0.1:61824/"));
