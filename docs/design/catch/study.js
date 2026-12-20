import { celebrate, playCue } from "./reveal.js";
const variant = document.querySelector("#variant");
let cancelAudio,
  cancelEffect,
  pending = false;
const variations = ["Eclipse", "Storm", "Prism"];
let activeReveal;
const data = await fetch("/fixtures.json").then((r) => r.json());
const roll = document.querySelector("#roll");
const landscape = "/battles/arena/assets/battle-background.webp";
const odds = {
  Pokeball: [70, 25, 4, 1],
  Greatball: [30, 55, 12, 3],
  Ultraball: [0, 45, 50, 5],
  Masterball: [0, 0, 90, 10],
};
const ballIcon = (name) =>
  `/images/items/${name.slice(0, -4).toLowerCase()}-ball.png`;
const app = document.querySelector("#app");
let banner = 0,
  quantity = 10,
  ball = "Pokeball",
  stock = 40,
  results = [],
  animation,
  timer;
const names = ["Common", "Rare", "Epic", "Legendary"];
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const species = (id) => data.pokemon[id] || data.pokemon["25"];
const art = (p) =>
  `<img src="${escape(p.shiny ? p.shinySprite : p.sprite)}" alt="${escape(p.name)}">`;
const card = (p, index) =>
  `<button class="pokemon ${p.shiny ? "shiny-card" : p.rarity === "Legendary" ? "legend-card" : ""}" data-rarity="${p.rarity}" data-inspect="${index}">${art(p)}<span>${escape(p.name)}</span><small>${p.shiny ? "✦ Shiny · " : ""}${p.rarity}</small></button>`;
function inspect(p) {
  document.querySelector("#detail").innerHTML =
    `${art(p)}<h2>${escape(p.name)}</h2><p>${p.shiny ? "✦ Shiny · " : ""}${p.rarity}</p><p>Lv. 5</p><p class="muted">Collection inspection preview</p><p>Full stats, moves, and owned Pokémon actions use the collection panel in production.</p>`;
  document.querySelector("#inspect").showModal();
}
document.querySelector("#close").onclick = () =>
  document.querySelector("#inspect").close();
function wireCards(list, root = app) {
  root
    .querySelectorAll("[data-inspect]")
    .forEach(
      (b) => (b.onclick = () => inspect(list[Number(b.dataset.inspect)])),
    );
}
function enterScreen(selector) {
  window.scrollTo(0, 0);
  const target = app.querySelector(selector);
  if (target.matches("h1")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
function renderBanner(changedSelect) {
  const previous = document.activeElement;
  const control =
    app.contains(previous) &&
    ["ball", "quantity", "prev", "next"].includes(previous.id)
      ? previous.id
      : null;
  const b = data.banners[banner];
  const featured = (b.featured.length ? b.featured : ["6", "9", "3", "25"]).map(
    species,
  );
  app.innerHTML = `<div class="strip" aria-label="Banners">${data.banners.map((item, i) => `<button class="thumb ${i === banner ? "selected" : ""} ${item.image ? "" : "fallback"}" data-banner="${i}" aria-pressed="${i === banner}"><img alt="" src="${escape(item.image || species(item.featured[0] || "25").sprite)}"><span>${escape(item.name)}</span></button>`).join("")}</div><section class="showcase"><div class="hero"><img class="scenery" src="${escape(b.image || landscape)}" alt=""><div class="hero-copy"><div class="arrows"><button id="prev" aria-label="Previous banner">←</button><button id="next" aria-label="Next banner">→</button></div><div class="eyebrow">${b.kind === "rotating" ? "DAILY ROTATION" : b.kind === "special" ? "EVENT" : "STANDARD"}</div><h1>${escape(b.name.replace("[EVENT] ", ""))}</h1><p>${escape(b.description.replace(" For more information, use `/events`.", ""))}</p><button id="details">Details & odds</button></div><div class="stars">${featured.slice(0, 3).map(art).join("")}</div></div><div class="featured">${featured.map(card).join("")}</div><div class="controls"><label><span>Ball · Owned: <span id="stock">${stock}</span></span><select id="ball" style="background-image:url(${ballIcon(ball)})">${Object.keys(
    odds,
  )
    .map((x) => `<option ${x === ball ? "selected" : ""}>${x}</option>`)
    .join(
      "",
    )}</select></label><label>Quantity<select id="quantity">${Array.from({ length: 10 }, (_, i) => `<option ${quantity === i + 1 ? "selected" : ""}>${i + 1}</option>`).join("")}</select></label><button class="primary" id="catch" ${stock < quantity ? "disabled" : ""}>Catch ×${quantity}</button></div><p class="note">${!stock ? "No balls left." : stock < quantity ? "Not enough balls. Choose a smaller quantity." : "Pity: 42 / 100"}</p></section>`;
  app.querySelectorAll("[data-banner]").forEach(
    (el) =>
      (el.onclick = () => {
        banner = Number(el.dataset.banner);
        renderBanner();
      }),
  );
  const selected = app.querySelector(".selected");
  if (typeof changedSelect === "string")
    app.querySelector("#" + changedSelect).focus();
  else if (control)
    app.querySelector("#" + control).focus({ preventScroll: true });
  else if (previous.matches("[data-banner], #back, #recover"))
    enterScreen(".selected");
  selected.parentElement.scrollLeft =
    selected.offsetLeft - selected.parentElement.offsetLeft - 4;
  app.querySelector("#prev").onclick = () => {
    banner = (banner + data.banners.length - 1) % data.banners.length;
    renderBanner();
  };
  app.querySelector("#next").onclick = () => {
    banner = (banner + 1) % data.banners.length;
    renderBanner();
  };
  app.querySelector("#quantity").onchange = (e) => {
    quantity = Number(e.target.value);
    renderBanner("quantity");
  };
  app.querySelector("#ball").onchange = (e) => {
    ball = e.target.value;
    renderBanner("ball");
  };
  app.querySelector("#catch").onclick = catchPokemon;
  app.querySelector("#details").onclick = () => {
    document.querySelector("#detail").innerHTML = `<h2>Banner details</h2>
   ${Object.entries(odds)
     .map(
       ([name, rates]) => `
    <div class="odds">
     <img src="${ballIcon(name)}" alt="">
     <div>${name}<div class="rates">${rates
       .map((rate, i) =>
         rate
           ? `<span data-rarity="${names[i]}">${rate}% ${names[i]}</span>`
           : "",
       )
       .join("")}</div></div>
    </div>`,
     )
     .join("")}
   <p class="muted">Study pity and inventory are fixtures. Full rate-up and beginner rules will be presented here.</p>`;
    document.querySelector("#inspect").showModal();
  };
  wireCards(featured);
  syncControls();
}
function focusRoll(selector) {
  const target = roll.querySelector(selector);
  if (target.matches("h1")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  roll.scrollTop = 0;
}
function stopPlayback() {
  cancelAudio?.();
  cancelAudio = null;
  cancelEffect?.();
  cancelEffect = null;
  clearTimeout(timer);
  if (animation) {
    animation.onfinish = null;
    animation.cancel();
    animation = null;
  }
}
function closeRoll() {
  stopPlayback();
  roll.close();
  roll.replaceChildren();
  (
    app.querySelector("#catch:not(:disabled)") || app.querySelector("#quantity")
  ).focus({ preventScroll: true });
}
for (const dialog of document.querySelectorAll("dialog")) {
  function outside(event) {
    const r = dialog.getBoundingClientRect();
    return (
      event.target === dialog &&
      (event.clientX < r.left ||
        event.clientX >= r.right ||
        event.clientY < r.top ||
        event.clientY >= r.bottom)
    );
  }
  let startedOutside = false;
  dialog.onpointerdown = (e) => {
    startedOutside = outside(e);
  };
  dialog.onclick = (e) => {
    if (startedOutside && outside(e)) {
      if (dialog !== roll) dialog.close();
      else if (roll.querySelector(".stage")) showResults();
      else closeRoll();
    }
    startedOutside = false;
  };
}
roll.oncancel = (event) => {
  event.preventDefault();
  if (roll.querySelector(".stage")) showResults();
  else closeRoll();
};
function syncControls() {
  const button = app.querySelector("#catch");
  button.textContent = pending ? "Check result" : `Catch ×${quantity}`;
  for (const input of app.querySelectorAll("select, .thumb, #prev, #next"))
    input.disabled = pending;
}
function catchPokemon() {
  if (!roll.open) roll.showModal();
  const outcome = document.querySelector("#outcome").value;
  if (pending) {
    pending = false;
    syncControls();
    makeResults();
    showResults();
    return;
  }
  if (outcome === "error" || outcome === "unknown") {
    pending = outcome === "unknown";
    syncControls();
    roll.innerHTML = `<section class="showcase error"><h1>${outcome === "error" ? "Catch failed" : "Checking your catch"}</h1><p>${outcome === "error" ? "Your balls are still available." : "Connection lost. Check the result before catching again."}</p><button id="recover">${outcome === "error" ? "Back to banners" : "Check result"}</button></section>`;
    focusRoll("#recover");
    roll.querySelector("#recover").onclick =
      outcome === "error"
        ? closeRoll
        : () => {
            pending = false;
            syncControls();
            makeResults();
            showResults();
          };
    return;
  }
  makeResults();
  playRoll();
}
function playRoll(reveal = variant.value === "Random" ? variations[Math.floor(Math.random() * variations.length)] : variant.value) {
  activeReveal = reveal;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showResults();
    return;
  }
  const winner = results[0];
  roll.innerHTML = `<section class="showcase stage"><div class="stage-top"><span>${quantity} Pokémon caught</span><button id="skip">Skip</button></div><div class="viewport"><div class="reel"></div></div></section>`;
  focusRoll("#skip");
  roll.querySelector("#skip").onclick = showResults;
  const pool = ["16", "19", "25", "133", "6", "9", "3", "94", "149"].map(
    species,
  );
  const reel = roll.querySelector(".reel");
  reel.innerHTML = Array.from({ length: 34 }, (_, i) =>
    card(i === 28 ? winner : pool[i % pool.length], i),
  ).join("");
  reel.querySelectorAll("button").forEach((b) => {
    b.disabled = true;
    b.tabIndex = -1;
  });
  animation = reel.animate(
    [
      { transform: "translateX(-66px)", offset: 0, easing: "cubic-bezier(.15,.65,.22,.78)" },
      { transform: `translateX(-${28 * 144 + 66 - 75}px)`, offset: 3100 / 3600, easing: "cubic-bezier(.2,.48,.35,1)" },
      { transform: `translateX(-${28 * 144 + 66}px)`, offset: 1 },
    ],
    { duration: 3600, fill: "forwards" },
  );
  animation.onfinish = () => {
    if (document.querySelector("#sound").checked) {
      try {
        cancelAudio = playCue(
          winner.shiny || winner.rarity === "Legendary" ? reveal : null,
          winner.shiny,
        );
      } catch {}
    }
    if (winner.shiny || winner.rarity === "Legendary") {
      const stage = roll.querySelector(".stage");
      stage.classList.add("jackpot");
      stage.querySelector("#skip").textContent = "View results";
      stage.insertAdjacentHTML(
        "beforeend",
        `<canvas aria-hidden="true"></canvas>
        <div class="prize ${winner.shiny ? "iridescent" : ""}">
        ${art(winner)}
        <div class="title"><strong>✦ ${winner.shiny ? "SHINY" : "LEGENDARY"} ✦</strong>
        <h1>${escape(winner.name)}</h1></div></div>`,
      );
      cancelEffect = celebrate(
        stage.querySelector("canvas"),
        reveal,
        winner.shiny,
        showResults,
      );
      return;
    }
    roll.querySelector(".stage").innerHTML =
      `<div class="stage-top"><span>${quantity} Pokémon caught</span><button id="skip">View results</button></div><div class="reveal ${winner.shiny ? "shiny" : winner.rarity === "Legendary" ? "legendary" : ""}">${art(winner)}<div class="eyebrow">${winner.shiny ? "✦ SHINY ✦" : winner.rarity.toUpperCase()}</div><h1>${escape(winner.name)}</h1></div>`;
    focusRoll("#skip");
    roll.querySelector("#skip").onclick = showResults;
    timer = setTimeout(showResults, 1300);
  };
}
function makeResults() {
  const outcome = document.querySelector("#outcome").value;
  const ids = ["25", "16", "19", "133", "6", "9", "3", "94", "129", "149"];
  results = Array.from({ length: quantity }, (_, i) => ({
    ...species(i === 0 && outcome !== "ordinary" ? "150" : ids[i]),
    shiny: i === 0 && outcome === "shiny",
  }));
  results.sort(
    (a, b) =>
      Number(b.shiny) - Number(a.shiny) ||
      names.indexOf(b.rarity) - names.indexOf(a.rarity),
  );
  stock = Math.max(0, stock - quantity);
  app.querySelector("#stock").textContent = stock;
  app.querySelector("#catch").disabled = stock < quantity;
  if (stock < quantity)
    app.querySelector(".note").textContent = stock
      ? "Not enough balls. Choose a smaller quantity."
      : "No balls left.";
}
function showResults() {
  stopPlayback();
  roll.innerHTML = `<section class="showcase results"><h1>Your catch</h1><p>${results.length} Pokémon · ${escape(data.banners[banner].name)}</p><div class="grid">${results.map(card).join("")}</div><div class="result-actions"><button id="back">← Back to banners</button><button class="primary" id="again" ${stock < quantity ? "disabled" : ""}>Catch ×${quantity} again</button></div><p class="muted">${escape(ball)} · Owned: ${stock}${stock < quantity ? " · Not enough balls for another batch." : ""}</p></section>`;
  if (
    (results[0].shiny || results[0].rarity === "Legendary") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const replay = document.createElement("div");
    replay.className = "replays";
    replay.innerHTML = "<span>Replay</span>";
    for (const name of variations) {
      const button = document.createElement("button");
      button.textContent = name;
      button.setAttribute(
        "aria-pressed",
        String(name === activeReveal),
      );
      button.onclick = () => {
        playRoll(name);
      };
      replay.append(button);
    }
    roll.querySelector(".results").append(replay);
  }
  focusRoll("h1");
  wireCards(results, roll);
  roll.querySelector("#back").onclick = closeRoll;
  roll.querySelector("#again").onclick = catchPokemon;
}
document.querySelector("#reset").onclick = () => {
  pending = false;
  stopPlayback();
  stock = document.querySelector("#outcome").value === "empty" ? 0 : 40;
  document.querySelector(".review").open = false;
  renderBanner();
  enterScreen(".selected");
};
document.querySelector("#outcome").onchange = (e) => {
  pending = false;
  stopPlayback();
  stock = e.target.value === "empty" ? 0 : 40;
  document.querySelector(".review").open = false;
  renderBanner();
  enterScreen(".selected");
};
renderBanner();
