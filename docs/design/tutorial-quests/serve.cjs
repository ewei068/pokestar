// Node 24. Keep the study isolated from the application and local settings.
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");

const root = path.resolve(__dirname, "../../..");
const types = {html:"text/html; charset=utf-8", js:"text/javascript", css:"text/css", webp:"image/webp", png:"image/png"};
const shared = [
  "style.css", "ui.css", "components/reward-list.css", "components/toast-feed.css",
  "rewards/rewards.css", "play/play.css", "catch/catch.css", "collection/collection.css",
  "collection/partyPresets.css", "battles/arena/assets/grass-base.png", "battles/arena/assets/battle-background.webp",
];

http.createServer((req, res) => {
  const location = new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  if (location === "sprite-layout.js") {
    const source = fs.readFileSync(path.join(root, "web/src/battles/arena/spriteLayout.ts"), "utf8");
    res.setHeader("Content-Type", types.js);
    return res.end(stripTypeScriptTypes(source));
  }
  let file;
  if (/^[\w.-]+\.(html|css|js)$/.test(location)) file = path.join(__dirname, location);
  if (shared.includes(location)) file = path.join(root, "web/src", location);
  if (/^(sprites|events)\/[\w-]+\.png$/.test(location)) file = path.join(root, "media/images", location);
  if (/^(items|quests)\/[\w-]+\.png$/.test(location)) file = path.join(root, "web/public/images", location);
  if (!file || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader("Content-Type", types[path.extname(file).slice(1)]);
  fs.createReadStream(file).pipe(res);
}).listen(61821, "127.0.0.1", () => console.log("http://127.0.0.1:61821/"));
