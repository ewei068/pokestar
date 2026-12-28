const express = require("express");
const path = require("node:path");
const { backpackItemConfig, craftableItemConfig } = require("../../../src/config/backpackConfig");

const app = express();
const root = path.resolve(__dirname, "../../..");
const item = id => ({ id, name: backpackItemConfig[id].name, icon: backpackItemConfig[id].icon || null });
app.get("/recipes.json", (_, res) => res.json(Object.entries(craftableItemConfig).map(([id, recipe]) => ({
  ...item(id), description: recipe.description,
  costs: [
    ...(recipe.cost.money ? [{ id: "money", name: "Pokédollars", amount: recipe.cost.money }] : []),
    ...Object.values(recipe.cost.backpack || {}).flatMap(category =>
      Object.entries(category).map(([costId, amount]) => ({ ...item(costId), amount }))),
  ],
}))));
app.use("/items", express.static(path.join(root, "web/public/images/items")));
app.get("/landscape.webp", (_, res) => res.sendFile(path.join(root, "web/src/battles/arena/assets/battle-background.webp")));
app.use(express.static(__dirname, { extensions: ["html"] }));
app.listen(61815, "127.0.0.1", () => console.log("Crafting study on http://127.0.0.1:61815/"));
