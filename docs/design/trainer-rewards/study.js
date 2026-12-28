const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${paths}</svg>`;
const icons = {
  Play:'<path d="m5 3 14 14-2 2L3 5V3h2Zm14 0L5 17m-2-3 7 7m4-18 7 7"/>',
  Pokémon:'<circle cx="12" cy="12" r="8"/><path d="M4 12h5m6 0h5"/><circle cx="12" cy="12" r="3"/>',
  Catch:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="5"/>',
  Rewards:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  More:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
};
const $ = selector => document.querySelector(selector);
const catalog = await fetch("catalog.json").then(reply => reply.json());
const params = new URLSearchParams(location.search);
const scenario = params.get("case");
const split = params.get("mode") === "tabs";
const preview = parent.document;
const runKey = "rewards-196-" + parent.history.state.run;
const number = value => value.toLocaleString("en-US");
const level = ({ ready:5, celebi:10, first:1, second:2, collected:5, history:12, max:100 })[scenario] || 5;
const celebi = scenario === "celebi";
const levels = Object.keys(catalog.levels).map(Number);
const earned = levels.filter(l => l <= level);
const channels = split ? { daily:"Daily gift", levels:"Levels" } : { gifts:"Gifts" };
const tabs = { ...channels, quests:"Daily quests", achievements:"Achievements", tutorial:"Tutorial" };
const home = Object.keys(tabs)[0];
const labels = {
  "money":"Money", "poke-ball":"Poké Ball", "great-ball":"Great Ball", "ultra-ball":"Ultra Ball",
  "master-ball":"Master Ball", "knowledge-shard":"Knowledge Shard", "emotion-shard":"Emotion Shard",
  "willpower-shard":"Willpower Shard", mixed:"Random Poké Balls",
};
const dailyBase = { money: celebi ? 900 : 300 };
for (const type of ["knowledge", "emotion", "willpower"]) dailyBase[type + "-shard"] = catalog.shards * (celebi ? 3 : 1);
const intro = {
  quests: { title:"Claim daily rewards", text:"Claim today’s daily gift.", items:{ money:200, "great-ball":1 } },
  achievements: { title:"Claim daily rewards", text:"Claim a daily gift.", items:{ money:250, "great-ball":1 } },
  dailyLesson: { title:"Daily Rewards", text:"Claim today’s daily gift.", items:{ "ultra-ball":3 } },
  levelLesson: { title:"Level Rewards", text:"Claim a trainer level reward.", items:{ money:31000 } },
};
const sampleRolls = [
  { "poke-ball":3, "great-ball":1, "ultra-ball":1 },
  { "poke-ball":4, "great-ball":1 },
  { "poke-ball":2, "great-ball":3 },
];
function sum(ids) {
  const total = {};
  for (const id of ids) for (const [key, quantity] of Object.entries(catalog.levels[id])) {
    total[key] = (total[key] || 0) + quantity;
  }
  return total;
}
function fresh() {
  const collected = scenario === "collected";
  const missing = { ready:[4,5], celebi:[9,10], first:[], second:[2], history:[3,7,11,12], max:[100], collected:[] }[scenario];
  const claimed = earned.filter(id => !missing.includes(id));
  return {
    tab:home, money:level === 1 ? 1000 : 12840, claimed, day:0, pending:null,
    daily:collected ? { items:{ ...dailyBase, ...sampleRolls[0] }, title:"Daily gift" } : null,
    batch:collected ? { items:sum([4,5]), ids:[4,5], title:"Levels 4–5" } : null,
    done:{ quests:collected, achievements:collected, dailyLesson:collected, levelLesson:claimed.length > 0 },
    achievementProgress:collected ? 1 : 0,
  };
}
let state = JSON.parse(sessionStorage.getItem(runKey)) || fresh();
function remember() { sessionStorage.setItem(runKey, JSON.stringify(state)); }
const unclaimed = () => earned.filter(id => !state.claimed.includes(id));
const isReady = id => {
  if (id === "daily") return !state.daily;
  if (id === "levels") return unclaimed().length > 0;
  if (state.done[id]) return false;
  if (id === "levelLesson") return Boolean(state.claimed.length);
  if (id === "achievements") return state.achievementProgress >= 1;
  return Boolean(state.daily);
};
function dot(id) {
  if (id === "gifts") return isReady("daily") || isReady("levels");
  if (id === "tutorial") return isReady("dailyLesson") || isReady("levelLesson");
  return isReady(id);
}
function levelLabel(ids) {
  if (ids.length === 1) return "Level " + ids[0];
  return "Levels " + (ids.at(-1) - ids[0] === ids.length - 1 ? ids[0] + "–" + ids.at(-1) : ids.join(", "));
}
const img = (path, cls = "") => `<img src="images/${path}.png" class="${cls}" alt="">`;
function icon(key) {
  if (key === "money") return '<span class="reward-icon coin">₽</span>';
  if (key === "mixed") return '<span class="reward-icon mix">' + img("items/great-ball") + img("items/poke-ball") + '</span>';
  return img("items/" + key, "reward-icon");
}
function rows(items) {
  return `<ul class="reward-list">${Object.entries(items).map(([id, n]) =>
    `<li class="reward-row">${icon(id)}<span>${number(n)}</span><span>${labels[id]}</span></li>`).join("")}</ul>`;
}
const panel = (title, items) => `<section class="reward-panel"><header><h3>${title}</h3></header>${rows(items)}</section>`;
const disclosure = (id, label, body) => `<details id="${id}"><summary>${label}</summary>${body}</details>`;
function byLevel(ids) {
  return `<div class="per-level">${ids.map(id => `<section><h3>Level ${id}</h3>${rows(catalog.levels[id])}</section>`).join("")}</div>`;
}
let busy = null;
let error = null;
let note = "";
function claimButton(id, label) {
  const check = state.pending?.id === id;
  const text = busy === id ? "Working…" : check ? "Check result" : error === id ? "Retry" : label;
  const problem = error === id ? "Couldn't claim this reward. Try again." : check && busy !== id ? "We couldn’t confirm your claim." : "";
  return `<div class="claim">${problem ? `<p role="alert">${problem}</p>` : ""}
    <button class="primary-button" data-claim="${id}" ${busy || (state.pending && !check) ? "disabled" : ""}>${text}</button></div>`;
}
function heading(art, title, subtitle, status, style) {
  return `<header class="gift-heading ${style}">${art}
    <div><h2>${title}</h2><p>${subtitle}</p></div>
    <span class="state" data-state="${status}">${status}</span></header>`;
}
function dailyCard() {
  const art = celebi ? img("quests/celebi","hero") : '<span class="hero parcel" aria-hidden="true">🎁</span>';
  const odds = catalog.odds.map(([key, chance]) => `<li>${icon(key)} ${labels[key]} <span>${Math.round(chance * 100)}%</span></li>`).join("");
  const receipt = state.daily;
  return `<section class="ui-panel gift" aria-label="Daily gift">
    ${heading(art,"Daily gift","Resets at 00:00 UTC",receipt ? "Claimed" : "Ready",celebi ? "green" : "blue")}
    <div class="body">
      ${celebi ? '<p class="bonus">Celebi triples your money and shards!</p>' : ""}
      ${panel(receipt ? "Claimed today" : "Today’s rewards", receipt?.items || { ...dailyBase, mixed:catalog.balls })}
      ${receipt ? "" : claimButton("daily","Claim daily gift")}
      ${disclosure("odds","Ball odds",`<p>Each of the five balls has these odds.</p><ul class="odds">${odds}</ul>`)}
    </div></section>`;
}
function levelsCard() {
  const ids = unclaimed();
  const next = level + 1;
  const batch = state.batch;
  const history = [...state.claimed].sort((a,b) => b-a);
  const status = ids.length ? "Ready" : history.length ? "Claimed" : "";
  const art = img("quests/red","hero");
  return `<section class="ui-panel gift" aria-label="Trainer levels">
    ${heading(art,"Trainer levels","Trainer level " + level,status,"purple")}
    <div class="body">
      ${ids.length ? panel(levelLabel(ids),sum(ids)) + claimButton("levels","Claim level rewards") :
        batch ? panel("Claimed · " + batch.title, batch.items) : ""}
      ${ids.length > 1 ? disclosure("breakdown","Rewards by level",byLevel(ids)) : ""}
      ${level < 100 ? (!ids.length && !batch ? panel("Next reward at level " + next,catalog.levels[next]) :
          disclosure("next-level","Next reward at level " + next,rows(catalog.levels[next]))) : '<p class="cap">You’ve reached the highest trainer level!</p>'}
      ${history.length ? disclosure("history","Claimed levels",`<ul class="history">${history.map(id => `<li>Lv. ${id}</li>`).join("")}</ul>`) : ""}
    </div></section>`;
}
function relatedCard(id) {
  const { title, text, items } = intro[id];
  const ready = isReady(id);
  const done = state.done[id];
  const page = id === "levelLesson" ? "levels" : "daily";
  const label = id === "quests" ? "Daily quest" : id === "achievements" ? "Achievement · Stage 1" : "Tutorial";
  return `<section class="ui-panel gift">
    ${heading(img(id === "levelLesson" ? "quests/red" : "items/ultra-ball","hero"),title,label,done ? "Claimed" : ready ? "Ready" : "","purple")}
    <div class="body"><p>${text}</p>${panel(done ? "Claimed rewards" : "Rewards",items)}
    ${done ? "" : ready ? claimButton(id,"Claim reward") : id === "levelLesson" && level === 1 ? '<p class="cap">Reach trainer level 2 first.</p>' : `<a class="ui-button go" href="#${split ? page : "gifts"}" data-go="${page}">Go</a>`}
    </div></section>`;
}
function destination(id) {
  if (["daily","levels"].includes(id)) return split ? id : "gifts";
  return id.endsWith("Lesson") ? "tutorial" : id;
}
function render(focusId = "") {
  const openIds = [...document.querySelectorAll("details[open]")].map(x => x.id);
  $(".trainer-money").innerHTML = '<span class="trainer-money-label">Money</span>₽ ' + number(state.money);
  for (const el of document.querySelectorAll(".trainer-level")) el.textContent = "Lv. " + level;
  const available = Object.keys(tabs).some(dot);
  $(".system-bar").innerHTML = Object.entries(icons).map(([name, path]) => {
    const rewards = name === "Rewards";
    const show = available && rewards;
    return `<a ${rewards ? 'aria-current="page" href="#' + home + '"' : 'aria-disabled="true"'}
      ${show ? 'aria-label="Rewards, rewards available"' : ""}>${svg(path)}<span class="nav-label">${name}${show ? '<span class="nav-rewards-dot"></span>' : ""}</span><span class="nav-arrow">›</span></a>`;
  }).join("");
  const tab = state.tab;
  const navigation = Object.entries(tabs).map(([id, name]) =>
    `<a class="ui-button" href="#${id}" ${tab === id ? 'aria-current="page"' : ""} ${dot(id) ? 'aria-label="' + name + ', rewards available"' : ""}>
       ${name}${dot(id) ? '<i aria-hidden="true"></i>' : ""}</a>`).join("");
  let content;
  if (tab === "gifts") content = dailyCard() + levelsCard();
  else if (tab === "daily") content = dailyCard();
  else if (tab === "levels") content = levelsCard();
  else if (tab === "tutorial") content = relatedCard("dailyLesson") + relatedCard("levelLesson");
  else content = relatedCard(tab);
  const pendingTab = state.pending && destination(state.pending.id);
  const recovery = pendingTab && tab !== pendingTab && !busy ?
    `<a href="#${pendingTab}" data-go="${state.pending.id}">Check your last claim in ${tabs[pendingTab]}.</a>` : "";
  $(".site-content").innerHTML = `<div class="page-shell quests-page">
    <div class="quests-heading"><h1>Rewards</h1></div>
    <nav class="quest-tabs ${split ? "split" : ""}" aria-label="Rewards views">${navigation}</nav>
    <div class="quest-feedback" role="status">${recovery || note}</div>
    <div class="gift-grid ${tab === "gifts" || tab === "tutorial" ? "" : "single"}">${content}</div>
  </div>`;
  for (const id of openIds) document.getElementById(id)?.setAttribute("open","");
  if (focusId) {
    const el = document.querySelector(`[data-claim="${focusId}"]`) || $(".quest-tabs [aria-current]");
    el.focus({preventScroll:true});
  }
  preview.querySelector("#next").disabled = Boolean(busy || state.pending);
  remember();
}
function receiptFor(id) {
  if (id === "daily") return { title:"Daily gift",items:{ ...dailyBase, ...sampleRolls[state.day % sampleRolls.length] } };
  if (id === "levels") {
    const ids = unclaimed();
    return { title:levelLabel(ids), ids, items:sum(ids) };
  }
  return intro[id];
}
function apply(id, receipt) {
  if (id === "daily") {
    state.daily = receipt;
    state.achievementProgress++;
  } else if (id === "levels") {
    state.batch = receipt;
    state.claimed.push(...receipt.ids);
  } else state.done[id] = true;
  state.money += receipt.items.money || 0;
  state.pending = null;
}
async function claim(id) {
  if (busy || !isReady(id) || (state.pending && state.pending.id !== id)) return;
  const picker = preview.querySelector("#result");
  const result = state.pending ? "success" : picker.value;
  picker.value = "success";
  busy = id;
  note = "";
  error = null;
  // Preserve the exact simulated result across page reloads, even mid-request.
  const receipt = state.pending?.receipt || receiptFor(id);
  state.pending = { id, receipt, result };
  render();
  await new Promise(resolve => setTimeout(resolve,result === "slow" ? 4200 : 650));
  busy = null;
  if (result === "failure") {
    error = id;
    state.pending = null;
  } else if (result !== "unknown") {
    apply(id, receipt);
    if (result === "other") note = receipt.title + " already claimed on Discord.";
    else toast(receipt);
  }
  render(destination(id) === state.tab ? id : "");
}
function nextDay() {
  if (busy || state.pending) return;
  state.day++;
  state.daily = null;
  state.done.quests = false;
  state.tab = home;
  note = "A new daily gift is ready!";
  error = null;
  render();
  window.scrollTo(0,0);
}
window.addEventListener("message", e => {
  if (e.source === parent && e.data === "tomorrow") nextDay();
});
document.addEventListener("click", event => {
  const button = event.target.closest("[data-claim]");
  if (button) return void claim(button.dataset.claim);
  const link = event.target.closest("a[href]");
  if (!link || !Object.hasOwn(tabs,link.hash.slice(1))) return;
  event.preventDefault();
  state.tab = link.hash.slice(1);
  note = "";
  render();
  const target = link.dataset.go && document.querySelector(`[data-claim="${link.dataset.go}"]`);
  (target || $(".quest-tabs [aria-current]")).focus({preventScroll:true});
  if (target) target.scrollIntoView({block:"center"});
  else window.scrollTo(0,0);
});
const queue = [];
function toast(receipt) {
  queue.push(receipt);
  if (queue.length === 1) showToast();
}
function showToast() {
  if (!queue.length) return;
  const receipt = queue[0];
  $("#receipts").innerHTML = `<aside class="site-toast"><header><div><h2>Rewards claimed!</h2><p>${receipt.title}</p></div>
    <button class="ui-button" aria-label="Dismiss reward receipt">×</button></header>${rows(receipt.items)}</aside>`;
  const item = $(".site-toast");
  let timer;
  function close() {
    clearTimeout(timer);
    if (item.contains(document.activeElement)) $(".site-content").focus({preventScroll:true});
    item.remove();
    queue.shift();
    showToast();
  }
  function schedule() {
    clearTimeout(timer);
    if (!item.matches(":hover,:focus-within")) timer = setTimeout(close,3200);
  }
  item.onfocusin = item.onpointerenter = () => clearTimeout(timer);
  item.onfocusout = item.onpointerleave = () => setTimeout(schedule,0);
  item.onkeydown = event => { if (event.key === "Escape") close(); };
  item.querySelector("button").onclick = close;
  schedule();
}
if (state.pending?.result === "failure") {
  error = state.pending.id;
  state.pending = null;
} else if (state.pending?.result === "other") {
  apply(state.pending.id, state.pending.receipt);
  note = "Already claimed on Discord.";
}
render();
