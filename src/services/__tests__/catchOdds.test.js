const { baseCatchOddsDenominator } = require("../catchOdds");

test("uses the raw upper IV tail and native Legendary guarantees", () => {
  const ivs = [31, 31, 31, 20, 22, 24];
  expect(Math.round(baseCatchOddsDenominator({ rarity: "Legendary", shiny: false, ivs }))).toBe(808);
  const perfect = Array(6).fill(31);
  expect(baseCatchOddsDenominator({ rarity: "Legendary", shiny: true, ivs: perfect })).toBe(3355443200);
  expect(baseCatchOddsDenominator({ rarity: "Legendary", shiny: false, ivs: perfect }))
    .toBeCloseTo(100 * 32 ** 3 * 1024 / 1023);
});

test("regular rolls use six IVs and standard rates regardless of development stage or boosts", () => {
  const ivs = Array(6).fill(0);
  for (const [rarity, rate] of Object.entries({ Common: 0.7, Rare: 0.25, Epic: 0.04 })) {
    expect(baseCatchOddsDenominator({ rarity, shiny: false, ivs })).toBeCloseTo(1 / (rate * 1023 / 1024));
  }
  const result = { rarity: "Epic", shiny: true, ivs: Array(6).fill(31) };
  expect(baseCatchOddsDenominator(result)).toBe(25 * 32 ** 6 * 1024);
  const boosted = { ...result, ball: "Masterball", pity: 100, rateUp: true, jirachi: true };
  expect(baseCatchOddsDenominator(boosted)).toBe(baseCatchOddsDenominator(result));
});

test("omits odds for unsupported tiers or invalid stored IVs", () => {
  expect(baseCatchOddsDenominator({ rarity: "Mythical", shiny: true, ivs: Array(6).fill(31) })).toBeNull();
  expect(baseCatchOddsDenominator({ rarity: "Common", shiny: false, ivs: [31] })).toBeNull();
});
