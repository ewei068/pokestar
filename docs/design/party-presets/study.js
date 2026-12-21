import { loadSpriteOffset } from "./sprite-layout.js";

const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${paths}</svg>`;
const icons = {
  Play:'<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/>',
  Pokémon:'<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
  Catch:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/>',
  Rewards:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  More:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const $ = selector => document.querySelector(selector);
$(".system-bar").innerHTML = Object.entries(icons).map(([name, path]) =>
  `<a ${name === "Pokémon" ? 'aria-current="page" href="#party"' : 'aria-disabled="true"'}>${svg(path)}${name}<span class="nav-arrow">›</span></a>`
).join("");

// Illustrative owned Pokémon, indexed by their fixture ID. Numbers in each
// formation are 1-based engine positions, independent of screen orientation.
const roster = [
  ["cynthia-garchomp", "Garchomp", 71],
  ["armored-mewtwo", "Mewtwo", 78],
  ["shadow-lugia", "Lugia", 81],
  ["sleeping-snorlax-resized", "Snorlax", 65],
  ["aqua-kyogre", "Kyogre", 82],
  ["magma-groudon", "Groudon", 80],
  ["magma-camerupt", "Camerupt", 69],
  ["volo-giratina", "Giratina", 75],
  ["aqua-sharpedo", "Sharpedo", 62],
  ["billionaire-sableye-resized", "Sableye", 53],
  ["scammer-thievul-resized", "Thievul", 49],
];
const formation = (positions, issues = {}) => ({ positions, issues });
const initial = () => ({
  active: formation({1:0, 2:3, 4:5, 6:1, 7:6, 11:9}),
  presets: [
    formation({2:8, 3:4, 5:2, 8:7, 10:10}),
    formation({}),
    formation({1:5, 6:6, 12:0}),
    formation({1:8, 2:null, 5:8, 7:10}, {2:"Unavailable", 5:"Duplicate", 7:"Ineligible"}),
    formation({2:7, 3:0, 6:4, 7:2, 9:5, 12:1}),
    formation({}), formation({1:9, 4:10}), formation({}), formation({}),
  ]
});
let { active, presets } = initial();
let selected = 0;
let pending = false;
let refresh = null;
let message = "";
let expanded = false;
const members = team => Object.values(team.positions).filter(id => id != null);
const count = team => members(team).length;
const occupied = team => Object.keys(team.positions).length > 0;
const invalid = team => Object.keys(team.issues).length > 0;
const art = id => id == null ? "" : `<img src="sprites/${roster[id][0]}.png" alt="">`;
const strip = team => members(team).map(art).join("");
const inPresets = () => location.hash === "#presets";

function grid(team, id) {
  return `<div class="formation"${id ? ` id="${id}"` : ""}>${Array.from({ length: 12 }, (_, i) => {
    const position = i + 1;
    const id = team.positions[position];
    const member = roster[id];
    return `<div class="slot collection-slot" style="--r:${Math.floor(i / 4)};--c:${i % 4}">
      <span class="collection-slot-number">${position}</span>
      ${member ? `<span class="collection-slot-name">${member[1]}</span>
        <span class="collection-party-sprite">${art(id)}</span><em>Lv. ${member[2]}</em>` : ""}
    </div>`;
  }).join("")}</div>`;
}

function board(team, title, activeBoard = false) {
  return `<section class="ui-panel board ${activeBoard ? "active" : "preview"}" aria-label="${title}" data-expanded="${expanded}">
    <header class="ui-panel-heading">
      <h2>${title} <small>${count(team) ? count(team) + " / 6" : "Empty"}</small></h2>
      ${!inPresets() ? '<a class="ui-button" href="#presets">Presets</a>' :
      activeBoard ? `<button id="expand" class="ui-button" aria-expanded="${expanded}" aria-controls="active-formation">${expanded ? "Hide" : "View formation"}</button>` : ""}
    </header>
    ${activeBoard && !expanded && count(team) ? `<div class="mini" aria-hidden="true">${strip(team)}</div>` : ""}
    ${grid(team, activeBoard ? "active-formation" : undefined)}
  </section>`;
}

function entry() {
  return `<h1 tabindex="-1">Pokémon</h1><div class="entry">
    ${board(active, "Your party")}
    <section class="ui-panel collection">
      <header class="ui-panel-heading"><h2>Collection <small>${roster.length}</small></h2></header>
      <div>${roster.map(([, name, level], id) =>
        `<div>${art(id)}${name}<small>Lv. ${level}</small></div>`).join("")}</div>
    </section>
  </div>`;
}

function workspace() {
  const team = presets[selected];
  const same = JSON.stringify(team) === JSON.stringify(active);
  const blocked = pending || refresh || same;
  const empty = !occupied(team);
  const hint = same ? "These parties match." : empty ? "Save a copy here, or swap to an empty party." :
    !count(active) ? "Loading moves this party into play and leaves the preset empty." :
    "Load swaps the two parties. Save copies your active party into this preset.";
  return `<a href="#party" class="page-back">← Pokémon</a>
    <h1 tabindex="-1">Party presets</h1>
    <div class="picker" role="group" aria-label="Presets">${presets.map((p, i) =>
      `<button class="ui-button" data-index="${i}" aria-label="Preset ${i+1}" aria-description="${count(p) ? `${count(p)} of 6 Pokémon` : "Empty"}" aria-pressed="${i === selected}" ${pending || refresh ? "disabled" : ""}>
        <strong>${i+1}</strong>
        ${count(p) ? art(members(p)[0]) + `<small>${count(p)}/6</small>` : "<small>Empty</small>"}
      </button>`).join("")}
    </div>
    <div class="boards">
      ${board(active, "Active party", true)}
      ${board(team, "Preset " + (selected + 1))}
    </div>
    <section class="ui-panel actions" data-busy="${pending}">
      <div role="status">${message || hint}</div>
      ${refresh ? '<button class="ui-button ui-button--primary" id="refresh">Refresh parties</button>' :
      `<div class="buttons">
        <button id="save" class="ui-button ${empty ? "ui-button--primary" : ""}" ${blocked || !count(active) || invalid(active) ? "disabled" : ""}>Save active party</button>
        <button id="load" class="ui-button ${empty ? "" : "ui-button--primary"}" ${blocked ? "disabled" : ""}>${empty ? "Load empty" : "Load & swap"}</button>
      </div>`}
    </section>`;
}

function render(focus) {
  $("#view").innerHTML = inPresets() ? workspace() : entry();
  for (const image of $("#view").querySelectorAll(".collection-party-sprite img")) {
    void loadSpriteOffset(image.src).then(({ x, y }) => {
      if (!image.isConnected) return;
      image.style.scale = "-1 1";
      image.style.translate = `${-x}% ${y}%`;
    });
  }
  $("#reset").disabled = $("#outcome").disabled = pending;
  if (focus) $(focus)?.focus({ preventScroll:true });
}

function submit(action) {
  const save = action === "save";
  const team = presets[selected];
  const outcome = $("#outcome").value;
  $("#outcome").value = "success";
  pending = true;
  message = save ? "Saving…" : "Swapping parties…";
  render();
  setTimeout(() => {
    pending = false;
    if (!save && invalid(team)) {
      message = `Couldn’t load Preset ${selected + 1}. Save your active party to replace it.`;
    } else if (outcome === "failure") {
      message = `Couldn’t ${action} preset ${selected+1}. Nothing changed. Try again.`;
    } else if (outcome === "stale") {
      message = "Your party changed elsewhere. Refresh before trying again.";
      refresh = () => { active = formation({2:3, 6:9}); };
    } else {
      const apply = () => {
        presets[selected] = active;
        if (!save) active = team;
      };
      if (outcome === "unknown") {
        refresh = apply;
        message = "Connection lost. Refresh to check whether your parties changed.";
      } else {
        apply();
        message = save ? `Saved a copy to preset ${selected+1}!` :
          `Preset ${selected+1} loaded! ${count(presets[selected]) ? "Your previous party is in its place." : "This preset is now empty."}`;
      }
    }
    render(refresh ? "#refresh" : "#"+action);
  }, 1400);
}

const dialog = $("dialog");
function review(action) {
  const save = action === "save";
  if (save !== occupied(presets[selected])) return submit(action);
  const number = selected + 1;
  $("#question").textContent = save ? `Replace preset ${number}?` : "Load an empty party?";
  $("#consequence").textContent = save ?
    `Your current party will override the saved formation in Preset ${number}.` :
    `Your active party will move to preset ${number}. You’ll need to add Pokémon or load a party before battling.`;
  $("#confirm").textContent = save ? "Replace preset" : "Load empty";
  $("#confirm").onclick = () => { dialog.close(); submit(action); };
  dialog.showModal();
}
let backdrop;
dialog.onpointerdown = e => { backdrop = e.target === dialog; };
dialog.onclick = e => { if (backdrop && e.target === dialog) dialog.close(); };
$("#view").onclick = e => {
  const button = e.target.closest("button");
  if (!button || button.disabled) return;
  if (button.id === "expand") {
    expanded = !expanded;
    render("#expand");
  } else if (button.hasAttribute("data-index")) {
    selected = Number(button.dataset.index);
    message = "";
    render('[aria-pressed="true"]');
  } else if (button.id === "refresh") {
    refresh();
    refresh = null;
    message = "Parties refreshed. Check both formations before continuing.";
    render('[aria-pressed="true"]');
  } else review(button.id);
};
$("#reset").onclick = () => {
  ({ active, presets } = initial());
  selected = 0;
  expanded = false;
  message = "";
  refresh = null;
  $("#outcome").value = "success";
  render();
};
window.onhashchange = () => {
  dialog.close();
  render();
  window.scrollTo(0,0);
  $("#view h1")?.focus({ preventScroll: true });
};
render();
