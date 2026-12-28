import { baseDenominator, formatOdds, ivLabel } from "./odds.mjs";

const byId = id => document.getElementById(id);
const dialog = byId("catch");
const screen = byId("screen");
const sprite = file => `/media/images/sprites/${file}.png`;
const pokemon = (name, rarity, file, ivs, shiny = false) =>
  ({ name, rarity, image: sprite(file), ivs, shiny });

const giratina = pokemon("Volo’s Giratina", "Legendary", "volo-giratina", [31,31,31,25,24,17]);
const mewtwo = pokemon("Armored Mewtwo", "Legendary", "armored-mewtwo-resized", [31,31,31,8,20,17]);
const garchomp = pokemon("Cynthia’s Garchomp", "Epic", "cynthia-garchomp", [28,22,27,30,25,26]);
const shiny = pokemon("Cynthia’s Garchomp", "Epic", "cynthia-garchomp-shiny", [24,30,16,22,25,28], true);
const perfect = pokemon("Volo’s Giratina", "Legendary", "volo-giratina-shiny", [31,31,31,31,31,31], true);
const pool = [garchomp, mewtwo, giratina, { ...garchomp, ivs: [4,27,31,2,20,4] },
  { ...mewtwo, ivs: [31,31,31,0,31,1] }, { ...garchomp, ivs: [16,15,20,25,28,31] }];
const examples = { ordinary: [garchomp], legendary: [giratina], shiny: [shiny], perfect: [perfect] };
for (const key of ["legendary", "shiny"]) examples[key].push(...Array.from({length:9}, (_, i)=>pool[i % pool.length]));

let roll, timer, counter, results, phase;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const artwork = p => `<img src="${p.image}" alt="">`;
const rarity = p => `${p.shiny ? "✦ Shiny · " : ""}${p.rarity}`;
const tile = (p, showIV) => `<article class="tile" data-rarity="${p.rarity}">${artwork(p)}<strong>${p.name}</strong>
  <small>${rarity(p)}</small>${showIV ? `<span class="iv">${ivLabel(p)}</span>` : ""}</article>`;
const stop = () => {
  if (roll) { roll.onfinish = null; roll.cancel(); roll = null; }
  clearTimeout(timer);
  cancelAnimationFrame(counter);
};
function showResults() {
  stop();
  phase = "results";
  screen.innerHTML = `<div class="results"><h2 tabindex="-1">Your catch</h2><p>${results.length} Pokémon</p>
    <div class="grid">${results.map(p => tile(p, true)).join("")}</div><button id="done">Back to banner</button></div>`;
  screen.querySelector("h2").focus();
  byId("done").onclick = () => dialog.close();
}
function reveal() {
  stop();
  phase = "reveal";
  const winner = results[0];
  const special = winner.shiny || winner.rarity === "Legendary";
  const final = baseDenominator(winner);
  const animate = special && !reduced.matches;
  screen.innerHTML = `<div class="stage ${animate ? "special" : ""} ${winner.shiny ? "shiny" : ""}">
    <button class="skip" id="skip">View results</button>
    <div class="prize">${artwork(winner)}<p class="eyebrow">${rarity(winner)}</p><h2 tabindex="-1">${winner.name}</h2>
      <span class="iv">${ivLabel(winner)}</span>
      <div class="odds" aria-label="Base odds, 1 in ${formatOdds(final)}"><small>Base odds</small>
        <span aria-hidden="true">1 in <strong id="denominator">${animate ? "1" : formatOdds(final)}</strong></span></div>
    </div></div>`;
  screen.querySelector("h2").focus({preventScroll:true});
  byId("skip").onclick = showResults;
  if (animate) {
    const start = performance.now();
    const value = byId("denominator");
    function tick(now) {
      const progress = Math.min(1, (now - start) / 950);
      const number = progress === 1 ? final : Math.exp(Math.log(final) * (1 - (1 - progress) ** 2));
      value.textContent = formatOdds(number);
      if (progress < 1) counter = requestAnimationFrame(tick);
    }
    counter = requestAnimationFrame(tick);
  }
  if (!reduced.matches) timer = setTimeout(showResults, special ? 3550 : 2100);
}

byId("example").onchange = event => { byId("start").textContent = `Catch ×${examples[event.target.value].length}`; };
byId("start").onclick = () => {
  results = examples[byId("example").value];
  dialog.showModal();
  if (reduced.matches) { reveal(); return; }
  phase = "reel";
  const winner = { ...results[0], shiny: false, image: results[0].shiny ?
    results[0].image.replace("-shiny", "") : results[0].image };
  const landing = 22;
  screen.innerHTML = `<div class="stage"><button class="skip" id="skip">Skip</button><div class="viewport" aria-hidden="true">
    <div class="reel">${Array.from({ length: 28 }, (_, i) => tile(i === landing ? winner : pool[i % pool.length], false)).join("")}</div>
    </div></div>`;
  byId("skip").onclick = showResults;
  byId("skip").focus();
  const end = landing * 144 + 66;
  roll = screen.querySelector(".reel").animate([
    { transform: "translateX(-66px)", easing: "cubic-bezier(.15,.65,.22,.77)" },
    { transform: `translateX(-${end - 65}px)`, offset: 3100/3600, easing: "cubic-bezier(.2,.48,.35,1)" },
    { transform: `translateX(-${end}px)` },
  ], { duration: 3600, fill: "forwards" });
  roll.onfinish = reveal;
};
dialog.addEventListener("cancel", event => {
  if (phase !== "results") { event.preventDefault(); showResults(); }
});
dialog.addEventListener("close", stop);
