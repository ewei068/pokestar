// Serve the local study and read-only game configuration, with no database connection.
const path = require("node:path");
const express = require("express");
const root = path.resolve(__dirname, "../../..");
const app = express();
require.cache[require.resolve("../../../src/database/mongoHandler")] = {
  exports: new Proxy({}, { get: () => () => { throw new Error("Offline study"); } }),
};
process.env.STAGE = "PROD";
const { shopItems, shopItemConfig } = require("../../../src/config/shopConfig");
const { locations, locationConfig } = require("../../../src/config/locationConfig");
const { getTrainingYield } = require("../../../src/utils/trainingUtils");
const { expMultiplier, MAX_POKEMON } = require("../../../src/config/trainerConfig");
const { backpackItemConfig } = require("../../../src/config/backpackConfig");
const { dailyRewardChances } = require("../../../src/config/gachaConfig");
const balls = Object.entries(dailyRewardChances).map(([id,weight]) => ({
  icon: backpackItemConfig[id].icon, weight,
}));
app.get("/catalog.json", (req, res) => {
  const boosted = req.query.case === "max";
  const level = boosted ? 78 : req.query.case === "shrine" ? 72 : 32;
  const items = {};
  for (const [key,id] of Object.entries(shopItems)) {
    const {name, emoji, price, limit, backpackItem} = shopItemConfig[id];
    const location = locations[key];
    const levels = Array.from({length:price.length+1}, (_,tier)=>{
      const gain = getTrainingYield({locations:{[location]:tier}},location);
      if (!gain) return null;
      return {exp: Math.max(1,Math.floor(gain.exp * expMultiplier(level) * (boosted ? 2 : 1))), evs:gain.evs};
    });
    items[id] = {name: id === "0" ? "Random Poké Ball" : name, emoji, price, limit, levels,
      icon: backpackItemConfig[backpackItem]?.icon};
  }
  const capacities = [MAX_POKEMON, ...Object.values(locationConfig[locations.COMPUTER_LAB].levelConfig).map(row=>row.storage)];
  res.json({items, balls, level, boosted, capacities});
});
for (const file of ["style.css", "ui.css", "components/reward-list.css", "components/toast-feed.css",
  "rewards/rewards.css", "battles/arena/assets/battle-background.webp"]) {
  app.get("/" + file, (_, res) => res.sendFile(path.join(root, "web/src", file)));
}
app.use("/images", express.static(path.join(root, "web/public/images")));
app.use(express.static(__dirname));
app.listen(61825, "127.0.0.1", () => console.log("http://127.0.0.1:61825/"));
