const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${paths}</svg>`;
const icons = {
  Play:'<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/>',
  Pokémon:'<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
  Catch:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/>',
  Rewards:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  More:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const $ = selector => document.querySelector(selector);
import { loadSpriteOffset } from "./sprite-layout.js";
const params = new URLSearchParams(location.search);
const mode = params.get("mode");
const scenario = params.get("case");
const roster = [
  ["cynthia-garchomp","Garchomp"], ["aqua-sharpedo","Sharpedo"], ["magma-camerupt","Camerupt"],
  ["sleeping-snorlax-resized","Snorlax"], ["scammer-thievul-resized","Thievul"], ["billionaire-sableye-resized","Sableye"],
];
const image = (src, cls = "") => `<img src="${src}.png" class="${cls}" alt="">`;
const sprite = i => image("sprites/" + roster[i][0]);
const ball = (quantity, type = "Poké") => [quantity, type + " Ball", (type === "Poké" ? "poke" : type.toLowerCase()) + "-ball"];
const money = quantity => [quantity, "Money"];
const lessons = [
  { id:"welcome", title:"Welcome to Pokestar!", icon:"items/poke-ball", rewards:[ball(10)],
    text:"Catch Pokémon, build a party of six and challenge other Trainers. Pick up 10 extra Poké Balls to get started!",
    condition:"Your welcome gift is ready.", met:() => true },
  { id:"useGacha", title:"Catching Pokémon", icon:"items/poke-ball", rewards:[money(1000)],
    text:"Choose a banner and a ball. Catch ×1 uses one ball. Rarer balls give you better odds of catching rare Pokémon.",
    condition:"Catch a Pokémon.", met:() => owned > 0, route:"Catch" },
  { id:"dailyRewards", title:"Daily Rewards", icon:"items/ultra-ball", rewards:[ball(3,"Ultra")],
    text:"Use /daily in Discord for today’s money and Poké Balls. Come back here today for your tutorial reward.",
    condition:"Claim today’s daily gift.", met:() => daily },
  { id:"backpack", title:"Backpack Management", icon:"items/great-ball", rewards:[money(100)],
    text:"Open the Bag beside your money to check your items. Choose a ball there to go straight to Catch.",
    condition:"Claim the Daily Rewards lesson.", met:() => claimed.has("dailyRewards") },
  { id:"catchSixPokemon", title:"Catch More Pokémon", icon:"items/great-ball", rewards:[ball(5,"Great")],
    text:"Build a team with six Pokémon. Check how many balls you have before catching a whole batch.",
    condition:"Own six Pokémon.", met:() => owned >= 6, route:"Catch" },
  { id:"buildParty", title:"Building Your Party", icon:"sprites/cynthia-garchomp", rewards:[ball(5)],
    text:"All six Pokémon fight together. Put sturdy Pokémon up front. Load a full preset or add Pokémon from your collection.",
    condition:"Fill all six spots in your active party.", met:() => active === 6, route:"Pokémon" },
  { id:"learnBattleTurns", title:"Taking Turns", icon:"quests/red", rewards:[money(100)],
    text:"All six Pokémon fight at once. Faster Pokémon fill their combat readiness bar sooner. When it fills, look for the highlighted Pokémon. It’s their turn!",
    condition:"Claim Building Your Party.", met:() => claimed.has("buildParty") },
  { id:"learnBattleMoves", title:"Using Moves", icon:"quests/red", rewards:[money(100)],
    text:"Choose a move to check its type, power and effects. Check its cooldown to see how long you’ll wait to use it again.",
    condition:"Claim Taking Turns.", met:() => claimed.has("learnBattleTurns") },
  { id:"learnBattleTargets", title:"Selecting Targets", icon:"quests/red", rewards:[money(100)],
    text:"Choose a highlighted target. Some moves hit several Pokémon. On touchscreens, check the area, then tap Confirm.",
    condition:"Claim Using Moves.", met:() => claimed.has("learnBattleMoves") },
  { id:"winNpcBattle", title:"Battle an NPC!", icon:"quests/red", rewards:[money(1000),ball(10),ball(1,"Master")],
    text:"Try the Bug Catcher on Very Easy. Look at your opponent’s level and Pokémon before starting a battle.",
    condition:"Win a Trainer battle.", met:() => false, route:"Play" },
];
const starts = { first:0, return:5, skipped:1, discord:6, daily:2 };
let index = starts[scenario];
const claimed = new Set(lessons.slice(0, index).map(stage => stage.id));
let owned = index >= 5 ? 6 : Math.min(index, 1);
let active = index === 5 ? 5 : index > 5 ? 6 : 0;
let preset = index >= 5 ? 11 - active : 0;
let balls = index >= 5 ? 14 : index ? 19 : 10;
let balance = index >= 5 ? 5840 : index > 1 ? 2000 : 1000;
let daily = index > 2;
let skipped = scenario === "skipped";
let dismissed = false;
let page = (mode === "guide" && !skipped) || scenario === "daily" ? "Rewards" : scenario === "return" ? "Pokémon" : "Play";
let selected = index;
let list = false;
let status = "";

let caught = 0;
let answer = "";
const current = () => lessons[index];
const availableReward = lesson => !claimed.has(lesson.id) && lesson.met();
const guiding = () => !skipped && !dismissed;
const btn = (action, text, primary = false, disabled = false) =>
  `<button class="${primary ? "primary-button" : "ui-button"}" data-action="${action}" ${disabled ? "disabled" : ""}>${text}</button>`;
const rows = lesson => `<ul class="reward-list">${lesson.rewards.map(([count,name,icon]) =>
  `<li class="reward-row">${icon ? image("items/"+icon,"reward-icon") : '<span class="reward-icon">₽</span>'}
    <span>${count.toLocaleString("en-US")}</span><span>${name}</span></li>`).join("")}</ul>`;
const guideActions = () => `<div class="options">${guiding() ? btn("dismiss","Dismiss") + btn("skip","Skip") : btn("resume","Resume guidance")}</div>`;
function nav() {
  $(".system-bar").innerHTML = Object.entries(icons).map(([name, path]) => {
    const available = name === "Rewards" && lessons.some(availableReward);
    return `<a ${page === name ? 'aria-current="page"' : ""} ${name === "More" ? 'aria-disabled="true"' : `href="#" data-action="${name}"`}
      ${available ? 'aria-label="Rewards, rewards available"' : ""}>
      ${svg(path)}<span class="nav-label">${name}${available ? '<span class="nav-rewards-dot"></span>' : ""}</span><span class="nav-arrow">›</span></a>`;
  }).join("");
}
function prompt() {
  const lesson = current();
  const ready = lesson.met();
  const destination = ready ? "Rewards" : lesson.route || "Rewards";
  let instruction = ready ? "Claim your reward in Rewards." : lesson.condition;
  if (lesson.id === "welcome") instruction = "Open Rewards for 10 extra Poké Balls.";
  if (lesson.id === "dailyRewards" && !ready) instruction = "Use /daily in Discord, then check Rewards today.";
  if (lesson.id === "learnBattleTurns") instruction = "Your party is ready! Open Rewards to learn who moves first.";
  const local = destination === page && !ready;
  if (local && page === "Catch") instruction = "Catch ×1 uses one Poké Ball. Try it here!";
  if (local && page === "Pokémon") instruction = preset === 6 ? "Load & swap puts all six in play. Your five move to Preset 1." : "Add Pokémon to fill all six spots.";
  return `<aside class="pointer" data-destination="${destination}">
    <strong>${lesson.title}</strong><p>${instruction}</p>${guideActions()}</aside>`;
}
function inlineLesson() {
  const stage = current();
  const route = stage.met() ? "Rewards" : stage.route || "Rewards";
  const label = route === "Rewards" && stage.met() ? "View reward" : "Go to " + route;
  return `<section class="inline-lesson ui-panel">
    ${image(stage.icon)}<div><strong>${stage.title}</strong><p>${stage.text}</p>
    ${stage.id === "buildParty" && active < 6 ? '<p>Save copies your current party. Load & swap brings the saved party into play.</p>' : ""}
    ${route !== page ? btn(route,label) : ""}</div>${guideActions()}</section>`;
}
function contextual() {
  if (!guiding()) return "";
  if (mode === "inline") return inlineLesson();
  if (mode === "guide") return `<div class="return-link">${btn("Rewards","← Tutorial · " + current().title + (current().met() ? " · Ready" : ""))}</div>`;
  return "";
}
function readiness() {
  return `<div class="readiness">${["Garchomp","Snorlax"].map((name,i) =>
    `<div>${sprite(i ? 3 : 0)}<span>${name} · ${i ? "65%" : "100%"}<progress value="${i ? 65 : 100}" max="100"></progress></span></div>`).join("")}</div>
    <p>Who moves now?</p><div class="practice">${btn("fast","Garchomp")}${btn("slow","Snorlax")}</div>
    <p role="status">${answer}</p>`;
}
function rewards() {
  const lesson = lessons[selected];
  const done = claimed.has(lesson.id);
  const ready = !done && lesson.met();
  const pending = status === "pending";
  const unavailable = lesson.id === "dailyRewards" && !done && !ready;
  const count = lesson.id === "buildParty" ? active + " / 6" : lesson.id === "catchSixPokemon" ? owned + " / 6" : "";
  const state = done ? "Claimed" : ready ? "Ready" : unavailable ? "Discord" : count || "In progress";
  const isGuide = guiding() && mode === "guide";
  const visible = lessons.map((row,i)=>i).filter(i=> i===index || claimed.has(lessons[i].id) || availableReward(lessons[i]));
  visible.sort((a,b)=>Number(b===index)-Number(a===index) || Number(availableReward(lessons[b]))-Number(availableReward(lessons[a])) || b-a);
  const history = visible.map(i => {
    const row = lessons[i];
    const state = claimed.has(row.id) ? "Claimed" : row.met() ? "Ready" : row.id === "dailyRewards" ? "Discord" : "In progress";
    return `<li><a href="#" data-action="lesson-${i}" ${selected === i ? 'aria-current="true"' : ""}>
      ${image(row.icon,"quest-art")}<span>${row.title}${isGuide ? `<small>${i===index ? "Current lesson" : claimed.has(row.id) ? "Review" : "Also available"}</small>` : ""}</span>
      <span class="quest-row-status" data-state="${availableReward(row) ? "complete" : ""}">${state}</span></a></li>`;
  }).join("");
  let action = "";
  if (unresolved && unresolved.stage !== lesson) {
    action = btn("lesson-" + lessons.indexOf(unresolved.stage),"Return to " + unresolved.stage.title);
  } else if (unresolved) action = btn("claim","Check result",true,pending);
  else if (done) action = `<p>✓ Reward claimed</p>${btn("Rewards","Current lesson")}`;
  else if (ready) action = btn("claim",pending ? "Working…" : status === "failure" ? "Try again" : "Claim reward",true,pending);
  else if (lesson.route) action = btn(lesson.route,"Go",true);
  else if (unavailable) action = '<a class="primary-button" href="https://discord.gg/ygVPUXeJXZ" target="_blank" rel="noopener noreferrer" aria-label="Go to the Pokestar Discord server (opens in a new tab)">Go ↗</a>';
  else action = btn("refresh","Check progress");
  const description = guiding() || unavailable || done ? lesson.text : "";
  const details = isGuide ? `<div class="field">
    <strong>${lesson.id.startsWith("learnBattle") ? "Battle basics" : "Getting started"} · Lesson ${selected+1}</strong>
    <p>${description}</p>
    ${selected === 6 ? readiness() : ""}
    ${selected === 5 ? `<p>Compare the teams before you swap. Preset 1 holds ${preset} Pokémon. Your active party has ${active}.</p>` : ""}
    ${selected === 0 ? "<p>Next, use a ball in Catch. Choose a banner to see which Pokémon it features.</p>" : ""}
    </div>` : description ? `<p class="lesson-copy">${description}</p>` : "";
  const feedback = {
    failure:"Couldn’t save your claim. Try again.",
    unknown:`The reply was lost. Check the result for “${unresolved?.stage.title}” before trying again.`,
    other:"Already claimed. Your progress is up to date.",
    waiting:"Today’s daily gift hasn’t been claimed yet.",
    daily:"Daily gift claimed in Discord. Your tutorial reward is ready.",
  };
  return `<div class="page-shell quests-page">
    <div class="quests-heading"><h1>Rewards</h1>${btn("none","Claim all",true,true)}</div>
    <nav class="quest-tabs"><a class="ui-button" aria-disabled="true">Daily quests</a><a class="ui-button" aria-disabled="true">Achievements</a>
    <a class="ui-button" href="#" data-action="Rewards" aria-current="page">Tutorial</a></nav>
    ${!guiding() || mode === "guide" ? `<div class="tutorial-tools">${guideActions()}</div>` : ""}
    <p class="quest-feedback" role="status">${feedback[status] || ""}</p>
    <div class="quest-workspace" data-detail="${!list}">
      <section class="ui-panel quest-catalog"><h2>${isGuide ? "Trainer’s guide" : "Tutorial"}</h2>
        <p>Review a lesson at any time.</p><ul class="quest-list">${history}</ul>
        ${isGuide && index < 9 ? `<p class="upcoming">Up next · ${lessons[index+1].title}</p>` : ""}</section>
      <section class="ui-panel quest-detail">
        <button class="quest-back ui-button" data-action="list">← All lessons</button>
        <header class="quest-identity">${image(lesson.icon,"quest-art")}<div><h2>${lesson.title}</h2><p>${state}</p></div></header>
        ${details}
        <div class="requirement">${ready || done ? "✓ " : ""}${lesson.condition} ${count}</div>
        ${unavailable ? '<p class="dependency">Go opens the Pokestar Discord server in a new tab.</p>' : ""}
        <section class="reward-panel"><header><h3>${done ? "Claimed rewards" : "Tutorial reward"}</h3></header>${rows(lesson)}</section>
        <div class="quest-actions">${action}</div>
        ${!guiding() ? `<p class="off">${skipped ? "Guidance is off." : "Guidance is hidden for this lesson."} You can still earn and claim rewards.</p>` : ""}
      </section>
    </div></div>`;
}
function play() {
  const trainers = [["Bug Catcher","🐛"],["Youngster","🧢"],["Lass","🎀"],["Fisherman","🎣"],["Hiker","⛰"],["Red",image("quests/red")]];
  return `<div class="page-shell npc-page"><h1 class="npc-page-heading">Play</h1>
    <nav class="npc-tabs"><button aria-current="page">Trainer battles</button><button disabled>Dungeons</button><button disabled>Battle Tower</button></nav>
    ${contextual()}
    ${!active ? '<p class="npc-notice">Add a Pokémon to your party to start. ' + btn("Pokémon","Edit party") + '</p>' : ""}
    <div class="npc-encounters">
      <section class="ui-panel npc-panel npc-trainers">
       <header class="ui-panel-heading npc-panel-head"><h2>Trainers</h2><small>6 opponents</small></header>
       <div class="npc-search"><input type="search" aria-label="Search trainers" placeholder="Search trainers"></div>
       <div class="npc-trainer-rows">${trainers.map(([name,art],i)=>`<div class="npc-trainer-row" aria-pressed="${!i}"><span class="trainer-art">${art}</span><span>${name}</span></div>`).join("")}</div>
      </section>
      <section class="ui-panel npc-panel npc-detail">
        <header class="npc-encounter-header"><div class="npc-portrait">🐛</div><div><h2>Bug Catcher</h2><p>“I caught a bunch of bugs! Let's battle with them!”</p></div></header>
        <div class="npc-encounter-content"><h3>Difficulty</h3><div class="npc-difficulties">
          ${["Very Easy","Easy","Medium","Hard"].map((label,i)=>`<button disabled aria-pressed="${!i}">${label}</button>`).join("")}</div>
          <div class="npc-facts"><span>4 Pokémon</span><span>Levels 3–4</span></div>
          <h3>Possible Pokémon</h3><ul class="npc-species">${["Caterpie","Weedle","Ledyba","Spinarak","Wurmple","Kricketot","Kakuna"].map(name=>`<li>${name}</li>`).join("")}</ul>
        </div>
        <footer class="npc-start-bar">${btn("none","Start battle",true,true)}</footer>
      </section>
      <aside class="ui-panel npc-panel npc-party-preview"><header class="ui-panel-heading npc-panel-head"><h2>Your party</h2><small>${active} / 6</small></header>
        <div class="party-strip">${active ? roster.slice(0,active).map((_,i)=>sprite(i)).join("") : "Your party is empty."}</div>
        ${btn("Pokémon","Edit party")}</aside>
    </div></div>`;
}
function catchPage() {
  const many = Math.min(10, balls);
  return `<div class="page-shell catch-page"><h1>Catch</h1>
    <div class="catch-strip"><button aria-pressed="true" style="background-image:url(events/pokestar-gen4-banner.png)"><span>Volo’s Giratina</span></button>
    <button disabled style="background-image:url(events/pokestar-aqua-magma-banner.png)"><span>Team Aqua</span></button></div>
    <section class="catch-showcase">
     <div class="catch-hero" style="background-image:url(events/pokestar-gen4-banner.png)">
       <div><p class="catch-kind">Special</p><h2>Volo’s Giratina</h2><p>Featuring Volo’s Giratina and Cynthia’s Garchomp!</p></div>
       <div class="catch-hero-art">${image("sprites/volo-giratina")}${sprite(0)}</div>
     </div>
     ${mode === "inline" ? contextual() : ""}
     <div class="catch-controls"><div class="catch-ball-field">Ball · Owned: ${balls}
      <div class="catch-ball-picker"><summary><span class="catch-ball-art">${image("items/poke-ball","catch-ball-icon")}</span>Poké Ball</summary></div></div>
      <div class="catch-submit">${btn("one","Catch ×1",false,!balls)}${btn("many","Catch ×"+(many || 10),true,!balls)}</div>
     </div></section>
     ${caught ? `<div class="capture ui-panel">${sprite(0)}${caught === 1 ? "You caught Garchomp!" : "You caught "+caught+" Pokémon!"} ${btn("Rewards","Rewards")}</div>` : ""}
     ${mode !== "inline" ? contextual() : ""}
    </div>`;
}
function board(title,count,compact) {
  return `<section class="party-preset-board ui-panel" data-compact="${compact}">
    <header class="ui-panel-heading"><h2>${title}</h2><small>${count} / 6</small></header>
    ${compact ? `<div class="party-preset-mini">${roster.slice(0,count).map((_,i)=>sprite(i)).join("")}</div>` : ""}
    <div class="collection-workspace"><div class="collection-formation" style="--rows:3;--cols:4">
    ${Array.from({length:12},(_,slot)=>{
      const i = [0,1,3,4,6,10].indexOf(slot);
      return `<div class="collection-slot" style="--row:${Math.floor(slot/4)};--col:${slot%4}">
        <span class="collection-slot-number">${slot+1}</span>
        ${i>=0 && i<count ? `<span class="collection-slot-name">${roster[i][1]}</span>
        <small>Lv. ${12-i}</small><span class="collection-party-sprite">${sprite(i)}</span>` : ""}</div>`;
    }).join("")}</div></div></section>`;
}
let collection = false;
function party() {
  if (collection || !preset) return `<div class="page-shell"><h1>Pokémon</h1>
    <div class="party-presets"><div class="party-preset-boards">${board("Your party",active,false)}
    <section class="ui-panel collection-preview"><h2>Collection · ${owned}</h2>
    ${roster.slice(0,owned).map(([,name],i)=>`<div>${sprite(i)}${name}${i===active ? btn("add","Add to party") : ""}</div>`).join("")}
    ${owned ? "" : btn("Catch","Catch Pokémon")}${preset ? btn("presets","Presets") : ""}
    </section></div>${contextual()}</div></div>`;
  return `<div class="page-shell"><div class="party-presets ui-controls">${btn("collection","← Pokémon")}<h1>Party presets</h1>
    <div class="party-preset-picker">${Array.from({length:9},(_,i)=>`<button aria-pressed="${!i}" ${i ? "disabled" : ""}><strong>${i+1}</strong><small>${i ? "Empty" : preset+"/6"}</small>${i ? "" : sprite(0)}</button>`).join("")}</div>
    <div class="party-preset-boards">${board("Active party",active,true)}${board("Preset 1",preset,false)}</div>
    ${mode === "inline" ? contextual() : ""}
    <div class="ui-panel party-preset-actions"><span>${active === 6 ? "Preset 1 loaded. Your previous party is now in Preset 1." : "Load swaps the two parties. Save copies your active party into this preset."}</span>
      <div class="party-preset-buttons">${btn("save","Save active party",false,active===preset)}${btn("swap","Load &amp; swap",true,active===preset)}</div></div>
    ${mode !== "inline" ? contextual() : ""}</div></div>`;
}
function focusView(selector) {
  const el = $(selector) || $(".site-content");
  if (!el.matches("a,button")) el.tabIndex = -1;
  el.focus({preventScroll:true});
}
function positionPointer() {
  const pointer = $(".pointer");
  const target = $(".target");
  if (!pointer || !target) return;
  const rect = target.getBoundingClientRect();
  const edge = 12;
  const gap = 14;
  const nav = $(".system-bar").getBoundingClientRect();
  const inNav = target.closest(".system-bar");
  const bottom = !inNav && matchMedia("(max-width:760px)").matches ? nav.top : innerHeight;
  pointer.hidden = rect.bottom <= 0 || rect.top >= bottom;
  if (pointer.hidden) return;

  const width = pointer.offsetWidth;
  const height = pointer.offsetHeight;
  const clamp = (value, max) => Math.max(edge, Math.min(value, max - edge));
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let x, y, tip, side;
  if (inNav && rect.right + gap + width + edge <= innerWidth && nav.width < innerWidth / 2) {
    side = "right";
    x = rect.right + gap;
    y = clamp(centerY - height / 2, bottom - height);
    tip = clamp(centerY - y, height);
  } else {
    const above = rect.top - gap - edge;
    const below = bottom - rect.bottom - gap - edge;
    side = above >= height || above >= below ? "above" : "below";
    x = clamp(centerX - width / 2, innerWidth - width);
    y = side === "above" ? rect.top - gap - height : rect.bottom + gap;
    tip = clamp(centerX - x, width);
    if (Math.max(above, below) < height) {
      pointer.hidden = true;
      return;
    }
  }
  pointer.dataset.side = side;
  pointer.style.left = x + "px";
  pointer.style.top = y + "px";
  pointer.style.setProperty("--tip", tip + "px");
}
function showPointer() {
  $(".pointer")?.remove();
  if (mode !== "point" || !guiding() || page === "Rewards") return;
  document.body.insertAdjacentHTML("beforeend", prompt());
  const pointer = $(".pointer");
  const destination = pointer.dataset.destination;
  let target = $(`.system-bar [data-action="${destination}"]`);
  if (page === destination) {
    target = $('.site-content [data-action="one"]:enabled, .site-content [data-action="swap"]:enabled, .site-content [data-action="add"]:enabled');
  }
  if (!target) return pointer.remove();
  pointer.querySelector("p").id = "tutorial-instruction";
  target.classList.add("target");
  target.setAttribute("aria-describedby","tutorial-instruction");
  positionPointer();
}
window.addEventListener("resize", positionPointer);
window.addEventListener("scroll", positionPointer, true);
new ResizeObserver(positionPointer).observe($(".app"));

const skipDialog = $("#skip-dialog");
let pressedBackdrop = false;
skipDialog.onpointerdown = event => { pressedBackdrop = event.target === skipDialog; };
skipDialog.onclick = event => {
  if (pressedBackdrop && event.target === skipDialog) skipDialog.close("cancel");
};
function hideGuidance(skip) {
  if (skip) skipped = true;
  else dismissed = true;
  const target = $(".target");
  if (target) {
    $(".pointer").remove();
    target.classList.remove("target");
    target.removeAttribute("aria-describedby");
    target.focus({preventScroll:true});
  } else {
    render();
    focusView('[data-action="resume"]');
  }
}
skipDialog.onclose = () => {
  if (skipDialog.returnValue === "skip") hideGuidance(true);
};
function render() {
  $(".trainer-money").innerHTML = '<span class="trainer-money-label">Money</span>₽ ' + balance.toLocaleString("en-US");
  for (const el of document.querySelectorAll(".trainer-level")) el.textContent = "Lv. " + (owned>=6 ? 8 : 1);
  nav();
  $(".site-content").innerHTML = ({Play:play, "Pokémon":party, Catch:catchPage, Rewards:rewards})[page]();
  parent.postMessage({daily: current().id === "dailyRewards" && !daily}, location.origin);
  for (const el of document.querySelectorAll(".collection-party-sprite img")) {
    loadSpriteOffset(el.src).then(({x,y})=>{ el.style.translate = `${-x}% ${y}%`; });
  }
  showPointer();
  if (page === "Play") $(".npc-search input").oninput = event => {
    for (const row of document.querySelectorAll(".npc-trainer-row")) {
      row.style.display = row.textContent.toLowerCase().includes(event.target.value.toLowerCase()) ? "" : "none";
    }
  };
}
const notices = [];
function toast(lesson) {
  notices.push(lesson);
  if (notices.length > 1) return;
  showToast();
}
function showToast() {
  const lesson = notices[0];
  if (!lesson) return;
  $("#receipts").innerHTML = `<aside class="site-toast"><header><div class="site-toast-heading">
    <div><h2>Reward claimed!</h2><p>${lesson.title}</p></div></div>
    <button class="ui-button" aria-label="Dismiss reward receipt">×</button></header>${rows(lesson)}</aside>`;
  const item = $(".site-toast");
  let timer;
  function close() {
    clearTimeout(timer);
    if (item.contains(document.activeElement)) $(".site-content").focus({preventScroll:true});
    item.remove();
    notices.shift();
    showToast();
  }
  function schedule() {
    clearTimeout(timer);
    if (!item.matches(":hover,:focus-within")) timer = setTimeout(close,3200);
  }
  item.onfocusin = item.onpointerenter = () => clearTimeout(timer);
  item.onfocusout = item.onpointerleave = schedule;
  item.onkeydown = event => { if (event.key==="Escape") close(); };
  item.querySelector("button").onclick = close;
  schedule();
}
let unresolved = null;
// Simulated server commit. The UI can lose this reply and retrieve it later.
function saveClaim(i) {
  const stage = lessons[i];
  const completed = new Set(claimed).add(stage.id);
  let next = index;
  if (i===index) while (completed.has(lessons[next].id)) next++;
  return {
    stage, next,
    balls: balls + (i===0 || i===5 ? stage.rewards[0][0] : 0),
    balance: balance + (stage.rewards[0][1] === "Money" ? stage.rewards[0][0] : 0),
  };
}
function submit() {
  const i = selected;
  if (status === "pending" || (!unresolved && !availableReward(lessons[i]))) return;
  const result = unresolved || status === "failure" ? "success" : parent.document.querySelector("#result").value;
  status = "pending";
  render();
  setTimeout(()=>{
    if (result === "failure") {
      status = "failure";
      render();
      focusView('[data-action="claim"]');
      return;
    }
    const saved = unresolved || saveClaim(i);
    if (result === "unknown") {
      status = "unknown";
      unresolved = saved;
      render();
      focusView('[data-action="claim"]');
      return;
    }
    unresolved = null;
    claimed.add(saved.stage.id);
    if (index!==saved.next) dismissed = false;
    index = saved.next;
    selected = index;
    answer = "";
    list = false;
    status = result === "other" ? "other" : "";
    balls = saved.balls;
    balance = saved.balance;
    if (result!=="other") toast(saved.stage);
    render();
    if (page === "Rewards") {
      window.scrollTo(0,0);
      focusView(".quest-identity h2");
    }
  },650);
}
document.addEventListener("click",event=>{
  const trigger = event.target.closest("[data-action]");
  if (!trigger) return;
  event.preventDefault();
  const action = trigger.dataset.action;
  if (action === "claim") return submit();
  if (status !== "pending" && status !== "unknown") status = "";

  if (Object.hasOwn(icons,action)) {
    page = action;
    collection = false;
    selected = unresolved ? lessons.indexOf(unresolved.stage) : index;
    list = false;
    window.scrollTo(0,0);
  }
  if (action === "list") list = true;
  if (action.startsWith("lesson-")) {
    selected = Number(action.slice(7));
    list = false;
  }
  if (action === "dismiss") return hideGuidance(false);
  if (action === "skip") {
    skipDialog.returnValue = "cancel";
    skipDialog.showModal();
    return;
  }
  if (action === "resume") dismissed = skipped = false;
  if (action === "refresh" && status !== "pending") status = "waiting";
  if (action === "collection") collection = true;
  if (action === "presets") collection = false;
  if (action === "swap") [active,preset] = [preset,active];
  if (action === "save" && confirm("Replace Preset 1 with your active party?")) preset = active;
  if (action === "add" && active<6 && active<owned) active++;
  if (action === "one" || action === "many") {
    caught = Math.min(balls,action==="one" ? 1 : 10);
    balls -= caught;
    if (unresolved) unresolved.balls -= caught;
    owned += caught;
  }
  if (action === "fast") answer = "Right! Garchomp’s bar is full.";
  if (action === "slow") answer = "Snorlax needs another 35%. Look for the full bar.";
  render();
  if ((action === "Pokémon" || action === "Catch") && $(".site-content .target")) $(".site-content .target").scrollIntoView({block:"center"});
  if (action === "list") focusView(".quest-list [aria-current]");
  else if (action.startsWith("lesson-")) focusView(".quest-identity h2");
  else if (Object.hasOwn(icons,action)) focusView(".page-shell h1");
  else focusView(`[data-action="${action}"]:not(:disabled)`);
});
window.onmessage = event=>{
  if (event.source !== parent || event.data !== "daily" || daily) return;
  daily = true;
  if (!unresolved && status !== "pending") status = "daily";
  render();
};
render();

if ($(".site-content .target")) $(".site-content .target").scrollIntoView({block:"center"});
