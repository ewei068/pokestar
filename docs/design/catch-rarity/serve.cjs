const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const { resolve } = require("node:path");

const root = resolve(__dirname, "../../..");
const assets = {
  "/": ["index.html", "text/html"],
  "/study.css": ["study.css", "text/css"],
  "/study.mjs": ["study.mjs", "text/javascript"],
  "/odds.mjs": ["odds.mjs", "text/javascript"],
  "/web/src/battles/arena/assets/battle-background.webp": ["../../../web/src/battles/arena/assets/battle-background.webp", "image/webp"],
};
for (const name of ["volo-giratina", "volo-giratina-shiny", "armored-mewtwo-resized", "cynthia-garchomp", "cynthia-garchomp-shiny"]) {
  const path = `/media/images/sprites/${name}.png`;
  assets[path] = [resolve(root, "." + path), "image/png"];
}

createServer(async (request, response) => {
  const route = new URL(request.url, "http://localhost").pathname;
  if (!Object.prototype.hasOwnProperty.call(assets, route)) { response.writeHead(404).end(); return; }
  const [file, type] = assets[route];
  try {
    const body = await readFile(resolve(__dirname, file));
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
  } catch { response.writeHead(404).end(); }
}).listen(61817, "127.0.0.1", () => console.log("Catch rarity study at http://127.0.0.1:61817/"));
