import { strict as assert } from "node:assert";
import { it } from "node:test";
import { buildReel, landingIndex } from "./reel";
import type { CatchArt, CatchBall, CatchBanner } from "./types";

const art = (id: string, rarity: string): CatchArt => ({ id, name: id, rarity, spriteUrl: id });
const pokemon = Object.fromEntries([
  art("common", "Common"), art("epic", "Epic"), art("rate-up", "Epic"),
  art("featured", "Legendary"), art("legendary", "Legendary"), art("peer", "Legendary"),
  art("other-banner", "Legendary"),
].map(entry => [entry.id, entry]));
const banner: CatchBanner = {
  index: 0, version: "0", name: "Banner", kind: "Event", description: "", image: null,
  pity: 0, featured: [pokemon["rate-up"], pokemon.featured], preview: [], pools: [
    { rarity: "Common", featured: [], regular: ["common"] },
    { rarity: "Epic", featured: ["rate-up"], regular: ["epic"] },
    { rarity: "Legendary", featured: ["featured"], regular: ["legendary", "peer"] },
  ],
};
const ball: CatchBall = {
  id: "3", name: "Masterball", icon: null, owned: 10, pity: 0,
  odds: [{ rarity: "Epic", chance: 0.99 }, { rarity: "Legendary", chance: 0.01 }],
};

it("samples this banner and ball and surrounds the landing with comparable Pokémon", () => {
  const reel = buildReel(banner, ball, pokemon, {
    ...pokemon.featured, speciesId: "featured", spriteUrl: "shiny sprite",
  }, () => 0);
  const ids = reel.map(tile => tile.id);
  assert.deepEqual(new Set(ids), new Set(["epic", "rate-up", "featured", "legendary", "peer"]));
  assert.equal(ids[landingIndex], "featured");
  assert.equal(reel[landingIndex].spriteUrl, "featured");
  assert.notEqual(ids[landingIndex - 2], ids[landingIndex + 2]);
});
