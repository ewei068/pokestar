const express = require("express");
const path = require("node:path");
// This config also imports legacy services. The fixture server never opens MongoDB.
require.cache[require.resolve("../../../src/database/mongoHandler")] = {
  exports: new Proxy({}, { get: () => () => { throw new Error("Database access is unavailable in this study."); } }),
};
const { dailyQuestConfig, achievementConfig } = require("../../../src/config/questConfig");
const { emojis } = require("../../../src/enums/emojis");
const { backpackItemConfig } = require("../../../src/config/backpackConfig");

const app = express();
const root = path.resolve(__dirname, "../../..");
const questIcons = {
  [emojis.POKEBALL]: "items/poke-ball.png",
  [emojis.POWER_WEIGHT]: "equipment/power-weight.png",
  [emojis.RED]: "quests/red.png",
};
const daily = [
  ["gachaPokemon", "Catch Pokémon", "Catch Pokémon from any banner.", 5],
  ["upgradeEquipment", "Upgrade equipment", "Upgrade a Pokémon's equipment.", 3],
  ["defeatTrainers", "Defeat trainers", "Win battles against NPC trainers.", 2, true],
  ["claimDailyRewards", "Claim daily rewards", "Pick up your daily rewards.", 0],
  ["completeDailyQuest", "Complete daily quests", "Claim rewards from three other daily quests.", 1],
];
const achievements = [
  ["gachaPokemon", "Catch Pokémon", "Catch Pokémon from any banner.", 19, 1],
  ["evTrain", "EV train", "Train your Pokémon to earn EVs.", 34, 0],
  ["upgradeEquipment", "Upgrade equipment", "Upgrade a Pokémon's equipment.", 2, 0],
  ["evolvePokemon", "Evolve Pokémon", "Evolve your Pokémon.", 1, 1],
  ["defeatTrainers", "Defeat trainers", "Win battles against NPC trainers.", 6, 1],
];
const rewardItems = rewards => [
  ...(rewards.money ? [{id:"money",name:"Pokédollars",amount:rewards.money}] : []),
  ...Object.values(rewards.backpack || {}).flatMap(category =>
    Object.entries(category).map(([id, amount]) => ({
      id, name: backpackItemConfig[id].name, icon: backpackItemConfig[id].icon ? `items/${backpackItemConfig[id].icon}` : null, amount,
    }))),
];
const describe = (entry, kind) => {
  const [key, name, description, progress, stageOrClaimed = 0] = entry;
  const data = (kind === "daily" ? dailyQuestConfig : achievementConfig)[key];
  const first = kind === "daily" ? 0 : stageOrClaimed;
  const stages = Array.from({length: kind === "daily" ? 1 : 3}, (_, step) => {
    const stage = first + step;
    return {stage:stage + 1, target:Math.max(1, data.computeProgressRequirement?.({stage}) || 1),
      rewards:rewardItems(data.computeRewards({stage}))};
  });
  const configured = data.formatEmoji({ stage: first });
  const icon = questIcons[configured] || null;
  const emoji = icon || configured.startsWith("<") ? "" : configured;
  return {id:`${kind}:${key}`, kind, name, description, icon, emoji, progress, stages, offset:0,
    claimed:kind === "daily" && Boolean(stageOrClaimed)};
};
app.get("/quests.json", (_, res) => res.json({
  daily: daily.map(entry => describe(entry, "daily")),
  achievements: achievements.map(entry => describe(entry, "achievements")),
}));
app.use("/images", express.static(path.join(root, "web/public/images")));
app.get("/reward-list.css", (_, res) => res.sendFile(path.join(root, "web/src/components/reward-list.css")));
app.get("/landscape.webp", (_, res) => res.sendFile(path.join(root, "web/src/battles/arena/assets/battle-background.webp")));
app.use(express.static(__dirname, {extensions:["html"]}));
app.listen(61816, "127.0.0.1", () => console.log("Quests study on http://127.0.0.1:61816/"));
