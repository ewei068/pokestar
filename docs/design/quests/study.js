const fixtures = await fetch("/quests.json").then(response => response.json());
const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat().format;
const escape = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
let quests = structuredClone(fixtures);
let view = "daily";
let showPlay = false;
let selected = null;
let balance = 12450;
let working = false;
let unresolved = null;
let message = "";
let opener = null;

const stage = quest => quest.stages[quest.offset];
const ready = quest => !quest.claimed && quest.progress >= stage(quest).target;
const operationPending = () => working || Boolean(unresolved);
const allQuests = () => [...quests.daily, ...quests.achievements];
const icon = (item, css = "") => item.icon
  ? `<img class="${css}" src="/images/${escape(item.icon)}" alt="">`
  : `<span class="symbol ${css}" aria-hidden="true">${escape(item.emoji || (item.id === "money" ? "₽" : "◆"))}</span>`;

function viewportIsNarrow() { return matchMedia("(max-width: 650px)").matches; }

function rewardRows(items) {
  return items.map(item => `<li class="reward-row">${icon(item, "reward-icon")}
    <span>${format(item.amount)}</span><span>${escape(item.id === "money" ? "Money" : item.name)}</span></li>`).join("");
}

function renderNavigation() {
  const available = allQuests().some(ready);
  $("rewards-view").hidden = showPlay;
  $("play-view").hidden = !showPlay;
  $("reward-dot").hidden = !available;
  $("nav-rewards").setAttribute("aria-label", available ? "Rewards, rewards available" : "Rewards");
  $("nav-rewards").setAttribute("aria-current", showPlay ? "false" : "page");
  $("nav-play").setAttribute("aria-current", showPlay ? "page" : "false");
}

function render() {
  renderNavigation();
  $("money").textContent = `₽${format(balance)}`;
  $("group-title").textContent = view === "daily" ? "Daily quests" : "Achievements";
  $("reset-time").textContent = view === "daily" ? "Resets at 00:00 UTC" : "Progress carries across stages";
  document.querySelectorAll("[data-view]").forEach(button =>
    button.setAttribute("aria-pressed", String(button.dataset.view === view)));
  $("feedback").textContent = message;
  const claimAll = $("claim-all");
  claimAll.textContent = working ? "Claiming…" : unresolved ? "Check result" : "Claim all";
  claimAll.disabled = working || (!unresolved && !allQuests().some(ready));

  const current = quests[view].find(quest => quest.id === selected);
  const quest = current || (!viewportIsNarrow() ? quests[view][0] : undefined);
  $("workspace").dataset.detail = String(Boolean(current));
  $("quests").innerHTML = quests[view].map(entry => {
    const activeStage = stage(entry);
    return `<button data-quest="${escape(entry.id)}" aria-pressed="${entry.id === quest?.id}">
      ${icon(entry)}
      <span class="quest-name">${escape(entry.name)}${entry.kind === "achievements" ? `<small>Stage ${activeStage.stage}</small>` : ""}</span>
      <span class="quest-state ${ready(entry) ? "ready" : ""}">
        ${entry.claimed ? "Claimed" : ready(entry) ? "Ready" : `${format(entry.progress)} / ${format(activeStage.target)}`}</span>
      </button>`;
  }).join("");
  if (!quest) { $("detail").replaceChildren(); return; }
  const activeStage = stage(quest);
  const progress = quest.claimed ? activeStage.target : quest.progress;
  $("detail").innerHTML = `<button class="back" id="all-quests">← All quests</button>
    <header class="identity">${icon(quest)}<div><h2 id="quest-title" tabindex="-1">${escape(quest.name)}</h2>
      <p class="muted">${quest.kind === "achievements" ? `Stage ${activeStage.stage}` : "Daily quest"}</p></div></header>
    <p>${escape(quest.description)}</p>
    <div class="progress-label"><span>Progress</span><strong>${format(progress)} / ${format(activeStage.target)}</strong></div>
    <progress aria-label="Quest progress" value="${progress}" max="${activeStage.target}"></progress>
    <section class="reward-panel">
      <header><h3>${quest.claimed ? "Claimed rewards" : "Rewards"}</h3></header>
      <ul class="reward-list">${rewardRows(activeStage.rewards)}</ul>
    </section>
    ${quest.claimed ? '<p class="claimed">✓ Reward claimed</p>' : `<button id="claim-one" class="primary"
      data-id="${escape(quest.id)}" ${operationPending() || !ready(quest) ? "disabled" : ""}>Claim reward</button>`}`;
}

function setView(next, push = true) {
  showPlay = false;
  view = next;
  selected = null;
  if (push) history.pushState(null, "", view === "daily" ? "#daily" : "#achievements");
  render();
}

let toastTimer;
let toastExit;
const toast = $("receipt");
const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function dismissReceipt(restoreFocus = false) {
  clearTimeout(toastTimer);
  clearTimeout(toastExit);
  if (toast.hidden) return;
  const hadFocus = toast.contains(document.activeElement);
  toast.classList.add("is-leaving");
  toastExit = setTimeout(() => {
    toast.hidden = true;
    toast.classList.remove("is-leaving");
    if (restoreFocus && hadFocus) {
      const control = $(opener);
      if (!showPlay && control && !control.disabled) control.focus();
      else if (!showPlay && $("quest-title")) $("quest-title").focus();
      else (showPlay ? $("nav-play") : $("nav-rewards")).focus();
    }
  }, prefersReducedMotion.matches ? 0 : 220);
}

function scheduleDismissal() {
  clearTimeout(toastTimer);
  if (!toast.hidden && !toast.matches(":hover, :focus-within")) toastTimer = setTimeout(dismissReceipt, 4500);
}

function showReceipt(receipt) {
  clearTimeout(toastExit);
  toast.classList.remove("is-leaving");
  const total = receipt.claimed.length;
  $("receipt-summary").textContent = total === 1 ? receipt.claimed[0]
    : `${total} quest and achievement rewards`;
  $("receipt-rewards").innerHTML = rewardRows(receipt.rewards);
  toast.hidden = false;
  $("receipt-announcement").textContent = `Rewards claimed. ${receipt.rewards.map(item =>
    item.id === "money" ? `${format(item.amount)} Pokédollars` : `${format(item.amount)} ${item.name}`
  ).join(", ")}.`;
  scheduleDismissal();
}

function applyClaim(target) {
  const gains = new Map();
  const claimed = [];
  const advance = quest => {
    const activeStage = stage(quest);
    claimed.push(quest.kind === "daily" ? quest.name : `${quest.name} · Stage ${activeStage.stage}`);
    for (const item of activeStage.rewards) {
      const previous = gains.get(item.id)?.amount || 0;
      gains.set(item.id, {...item, amount: previous + item.amount});
    }
    if (quest.kind === "daily") {
      quest.claimed = true;
      if (quest.id !== "daily:completeDailyQuest") quests.daily.find(entry => entry.id === "daily:completeDailyQuest").progress += 1;
    } else if (quest.stages[quest.offset + 1]) quest.offset += 1;
    else quest.claimed = true;
  };
  if (target) advance(allQuests().find(quest => quest.id === target));
  else for (const quest of allQuests()) while (ready(quest)) advance(quest);
  const rewards = [...gains.values()];
  balance += gains.get("money")?.amount || 0;
  return {rewards, claimed};
}

async function claim(target, returnFocus) {
  if (working) return;
  opener = returnFocus;
  if (unresolved) {
    const saved = unresolved;
    unresolved = null;
    quests = saved.quests;
    balance = saved.balance;
    message = "";
    render();
    showReceipt(saved.receipt);
    return;
  }
  const quest = target && allQuests().find(entry => entry.id === target);
  if (target ? !quest || !ready(quest) : !allQuests().some(ready)) return;
  const outcome = $("outcome").value;
  $("outcome").value = "saved";
  working = true;
  message = "";
  $("receipt-announcement").textContent = "";
  render();
  await new Promise(resolve => setTimeout(resolve, 320));
  working = false;
  if (outcome === "failed") {
    message = "The claim didn't save. Try again.";
    render();
    ($(opener) || $("claim-all")).focus();
    return;
  }
  const previousQuests = quests;
  const previousBalance = balance;
  quests = structuredClone(quests);
  const saved = applyClaim(target);
  if (outcome === "unknown") {
    unresolved = {receipt: saved, quests, balance};
    quests = previousQuests;
    balance = previousBalance;
    message = "Connection lost. Check the result of your claim.";
    render();
    $("claim-all").focus();
    return;
  }
  render();
  showReceipt(saved);
}

document.querySelector(".views").addEventListener("click", event => {
  const button = event.target.closest("[data-view]");
  if (button && button.dataset.view !== view) setView(button.dataset.view);
});
$("quests").addEventListener("click", event => {
  const row = event.target.closest("[data-quest]");
  if (!row) return;
  selected = row.dataset.quest;
  render();
  if (viewportIsNarrow()) $("quest-title").focus();
  else $("quests").querySelector('[aria-pressed="true"]').focus();
});
$("detail").addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.id === "all-quests") {
    const previous = selected;
    selected = null;
    render();
    $("quests").querySelector(`[data-quest="${CSS.escape(previous)}"]`)?.focus();
  } else if (button?.id === "claim-one") void claim(button.dataset.id, "claim-one");
});
$("claim-all").addEventListener("click", () => void claim(null, "claim-all"));
$("close-receipt").onclick = () => dismissReceipt(true);
toast.addEventListener("pointerenter", () => clearTimeout(toastTimer));
toast.addEventListener("pointerleave", scheduleDismissal);
toast.addEventListener("focusin", () => clearTimeout(toastTimer));
toast.addEventListener("focusout", () => queueMicrotask(scheduleDismissal));
toast.addEventListener("keydown", event => {
  if (event.key === "Escape") dismissReceipt(true);
});
$("reset").onclick = () => {
  if (working) return;
  dismissReceipt();
  quests = structuredClone(fixtures);
  balance = 12450;
  unresolved = null;
  message = "";
  render();
};
function readLocation() {
  if (location.hash === "#play") {
    showPlay = true;
    renderNavigation();
  } else setView(location.hash === "#achievements" ? "achievements" : "daily", false);
}
document.querySelector(".site-nav").addEventListener("click", event => {
  if (event.target.closest("a")) {
    const link = event.target.closest("a");
    if (link.hash === location.hash) readLocation();
  }
});
window.addEventListener("hashchange", readLocation);
matchMedia("(max-width: 650px)").addEventListener("change", render);
render();
readLocation();
