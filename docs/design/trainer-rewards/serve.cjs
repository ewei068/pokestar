// Serve the local study and read-only game configuration, with no database connection.
const path = require("node:path");
const express = require("express");
const root = path.resolve(__dirname, "../../..");
const app = express();
require.cache[require.resolve("../../../src/database/mongoHandler")] = {
  exports: new Proxy({}, { get: () => () => { throw new Error("Offline study"); } }),
};
process.env.STAGE = "PROD";
const { levelConfig, NUM_DAILY_SHARDS, NUM_DAILY_REWARDS } = require("../../../src/config/trainerConfig");
const { backpackItemConfig } = require("../../../src/config/backpackConfig");
const { dailyRewardChances } = require("../../../src/config/gachaConfig");
const key = id => backpackItemConfig[id].icon.replace(".png", "");
const levels = {};
for (const [level, { rewards }] of Object.entries(levelConfig)) {
  if (!rewards?.money && !Object.keys(rewards?.backpack || {}).length) continue;
  const row = { money: rewards.money };
  for (const category of Object.values(rewards.backpack)) {
    for (const [id, count] of Object.entries(category)) row[key(id)] = count;
  }
  levels[level] = row;
}
app.get("/catalog.json", (_, res) => res.json({
  levels, shards: NUM_DAILY_SHARDS, balls: NUM_DAILY_REWARDS,
  odds: Object.entries(dailyRewardChances).map(([id, chance]) => [key(id), chance]),
}));
for (const file of ["style.css", "ui.css", "components/reward-list.css", "components/toast-feed.css",
  "rewards/rewards.css", "battles/arena/assets/battle-background.webp"]) {
  app.get("/" + file, (_, res) => res.sendFile(path.join(root, "web/src", file)));
}
app.use("/images", express.static(path.join(root, "web/public/images")));
app.use(express.static(__dirname));
app.listen(61823, "127.0.0.1", () => console.log("http://127.0.0.1:61823/"));
