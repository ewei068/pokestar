// Design study only. Serve local artwork and the shared Jewel styles.
const express = require("express");
const path = require("node:path");
const fs = require("node:fs");
const ts = require("typescript");
const app = express();
const root = path.resolve(__dirname, "../../..");
for (const file of ["style.css", "ui.css", "components/reward-list.css", "components/toast-feed.css", "rewards/rewards.css", "collection/collection.css", "battles/arena/assets/battle-background.webp", "battles/arena/assets/grass-base.png"]) {
  app.get('/' + file, (_, res) => res.sendFile(path.join(root, "web/src", file)));
}
const spriteLayout = path.join(root, "web/src/battles/arena/spriteLayout.ts");
app.get("/sprite-layout.js", (_, res) => {
  const source = fs.readFileSync(spriteLayout, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
  });
  res.type("js").send(outputText);
});
app.use("/sprites", express.static(path.join(root, "media/images/sprites")));
app.use(express.static(__dirname));
app.listen(61819, "127.0.0.1", () => console.log("Party presets study on http://127.0.0.1:61819/"));
