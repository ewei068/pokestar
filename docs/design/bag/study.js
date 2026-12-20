// Design-only interactions. Use names a destination and does not spend an item.
const params = new URLSearchParams(location.search);
const study = window.bagStudy;
let scenario = params.get("state") || "ready";
let screen = params.get("screen") === "detail" ? "detail" : "browse";
let filter = "all";
let usedId = null;
const initial = study.scenarios[scenario] || study.scenarios.ready;
let selected = params.get("item") || initial.selected;
const page = document.querySelector("#page");
const nav = [
  ["play", "Play"],
  ["pokemon", "Pokémon"],
  ["catch", "Catch"],
  ["rewards", "Rewards"],
  ["more", "More"],
];
const icon = (name) => {
  const paths = {
    play: '<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/><path d="m4 20 2-2m12 0 2 2"/>',
    pokemon: '<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
    catch: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/><path d="M7 12h10"/>',
    rewards: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    more: '<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
};
document.querySelector("#navigation").innerHTML = nav.map(([id, label]) =>
  `<a href="#${id}" data-boundary="${label}">${icon(id)}<span>${label}</span><span class="nav-arrow" aria-hidden="true">›</span></a>`).join("");

const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));
const countFor = (id) => Number((study.scenarios[scenario] || initial).quantities[id] || 0);
const ownedItems = () => study.items.filter(item => countFor(item.id) > 0);
const visibleItems = () => ownedItems().filter(item => filter === "all" || item.category === filter);
const findItem = (id) => study.items.find(item => item.id === id) || null;

function art(item, detail = false) {
  const missing = scenario === "long" && item.id === selected;
  if (!item.icon || missing) {
    return `<span class="${detail ? "item-detail-fallback" : "item-art-fallback"}" aria-hidden="true">◆</span>`;
  }
  const src = `../../../web/public/images/items/${encodeURIComponent(item.icon)}`;
  return `<img class="${detail ? "item-detail-art" : "item-art"}" src="${src}" alt="">`;
}

function filters() {
  const chips = [{ id: "all", name: "All" }, ...study.categories];
  return `<div class="bag-filters" role="toolbar" aria-label="Item categories">${chips.map(chip =>
    `<button type="button" data-filter="${chip.id}" aria-pressed="${filter === chip.id}">${escape(chip.name)}</button>`).join("")}</div>`;
}

function list() {
  const items = visibleItems();
  const groups = [];
  for (const item of items) {
    const group = groups.find(entry => entry.category === item.category);
    if (group) group.items.push(item);
    else groups.push({ category: item.category, name: item.categoryName, items: [item] });
  }
  const body = groups.length ? groups.map(group => `<section class="item-group"><h3>${escape(group.name)}</h3>${group.items.map(item =>
    `<button type="button" class="item-row" data-item="${item.id}" aria-pressed="${item.id === selected}">${art(item)}<strong>${escape(item.name)}</strong><span class="item-qty">${countFor(item.id).toLocaleString()}</span></button>`).join("")}</section>`).join("")
    : `<div class="empty-panel"><h2>No ${filter === "all" ? "items" : "items in this category"}.</h2><p>${filter === "all" ? "Balls, materials and held items from Discord will show up here." : "Try another category."}</p></div>`;
  const owned = ownedItems().length;
  return `<section class="panel item-list-panel" aria-label="Owned items"><header class="panel-head"><h2>Items</h2><small>${owned} owned</small></header><div class="item-rows">${body}</div></section>`;
}

function detail() {
  const item = findItem(selected);
  if (!item || countFor(item.id) <= 0) {
    return `<section class="panel item-detail-panel"><div class="empty-panel"><h2>Select an item.</h2><p>Its description and use stay with the quantity.</p></div></section>`;
  }
  const use = item.use ? `<div class="use-bar">${usedId === item.id ? `<p class="use-note" role="status">${escape(item.use.closed)}</p>` : ""}<button type="button" class="primary-button" data-action="use" data-item="${item.id}">${escape(item.use.label)}</button></div>` : "";
  return `<section class="panel item-detail-panel" aria-label="Selected item"><div class="item-detail"><div class="item-detail-head">${art(item, true)}<div><p class="item-kind">${escape(item.categoryName)}</p><h2>${escape(item.name)}</h2></div></div><p class="item-owned">Owned <b>${countFor(item.id).toLocaleString()}</b></p><p class="item-description">${escape(item.description)}</p>${use}</div></section>`;
}

function status() {
  if (scenario === "stale") return `<div class="callout" role="alert"><p>Couldn't refresh your bag. These quantities may be out of date.</p><button type="button" class="secondary" data-action="retry">Try again</button></div>`;
  return "";
}

function render() {
  const blocked = scenario === "loading" || scenario === "error";
  page.className = `page-shell${screen === "detail" && !blocked && scenario !== "empty" ? " is-detail" : ""}`;
  if (scenario === "loading") {
    page.innerHTML = `<div class="bag-heading"><h1>Bag</h1></div><section class="panel empty-panel" aria-busy="true"><h2>Loading your bag…</h2><div class="loading-line"></div><div class="loading-line"></div><div class="loading-line"></div></section>`;
    return;
  }
  if (scenario === "error") {
    page.innerHTML = `<div class="bag-heading"><h1>Bag</h1></div><section class="panel empty-panel"><h2>Couldn't load your bag.</h2><p>Your items are still in Discord.</p><button type="button" class="secondary" data-action="retry">Try again</button></section>`;
    return;
  }
  if (scenario === "empty") {
    page.innerHTML = `<div class="bag-heading"><h1>Bag</h1></div><section class="panel empty-panel"><h2>Your bag is empty.</h2><p>Catch, raid and shop rewards will land here.</p></section>`;
    return;
  }
  const visible = visibleItems();
  if (!visible.some(item => item.id === selected)) selected = visible[0]?.id || null;
  const back = screen === "detail" ? `<button type="button" class="mobile-back" data-action="back">‹ All items</button>` : "";
  page.innerHTML = `<div class="bag-heading"><h1>Bag</h1></div>${status()}${filters()}${back}<div class="bag-layout">${list()}${detail()}</div>`;
  page.querySelectorAll("img").forEach(image => image.addEventListener("error", () => {
    const fallback = document.createElement("span");
    fallback.className = image.classList.contains("item-detail-art") ? "item-detail-fallback" : "item-art-fallback";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = "◆";
    image.replaceWith(fallback);
  }, { once: true }));
}

function boundary(name) {
  document.querySelector("#boundary-title").textContent = name;
  document.querySelector("#boundary-copy").textContent = `${name} is outside this bag study.`;
  document.querySelector("#boundary").showModal();
}

render();
document.addEventListener("click", (event) => {
  const target = event.target.closest("button,a");
  if (!target) return;
  if (target.dataset.boundary) {
    event.preventDefault();
    boundary(target.dataset.boundary);
    return;
  }
  if (target.dataset.filter) {
    filter = target.dataset.filter;
    screen = "browse";
    usedId = null;
    render();
    document.querySelector(`[data-filter="${filter}"]`)?.focus();
    return;
  }
  if (target.dataset.item && target.classList.contains("item-row")) {
    selected = target.dataset.item;
    screen = "detail";
    usedId = null;
    render();
    if (matchMedia("(max-width:760px)").matches) document.querySelector(".mobile-back")?.focus();
    else document.querySelector(`[data-item="${selected}"]`)?.focus();
    return;
  }
  if (target.dataset.action === "use") {
    usedId = target.dataset.item;
    render();
    document.querySelector("[data-action=use]")?.focus();
    return;
  }
  if (target.dataset.action === "back") {
    screen = "browse";
    usedId = null;
    render();
    document.querySelector(`[data-item="${selected}"]`)?.focus();
    return;
  }
  if (target.dataset.action === "retry") {
    scenario = "ready";
    selected = study.scenarios.ready.selected;
    screen = "browse";
    render();
  }
});
