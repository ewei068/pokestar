const recipes = await fetch("/recipes.json").then(response => response.json());
const get = id => document.getElementById(id);
const format = new Intl.NumberFormat().format;
const escape = value => String(value ?? "").replace(/[&<>"']/g, character =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
const startingStock = { money: 80000, "4": 600, "5": 750, "6": 460 };
let stock = { ...startingStock };
let recipe = recipes.find(entry => entry.name === "Heavy-Duty Boots") || recipes[0];
let quantity = 1;
let message = "";
let pending = false;
let working = false;

function art(item) {
  return item.icon ? `<img src="/items/${escape(item.icon)}" alt="">` : '<span class="fallback" aria-hidden="true">◆</span>';
}
function renderList() {
  const term = get("search").value.trim().toLowerCase();
  get("recipes").innerHTML = recipes.filter(entry => entry.name.toLowerCase().includes(term))
    .map(entry => `<button data-recipe="${escape(entry.id)}" aria-pressed="${entry.id === recipe.id}" ${pending || working ? "disabled" : ""}>
      ${art(entry)}<span>${escape(entry.name)}</span><small>Owned ${format(stock[entry.id] || 0)}</small></button>`)
    .join("") || "<p>No matching recipes.</p>";
}
function render() {
  const detail = get("detail");
  const focus = detail.contains(document.activeElement) ? document.activeElement.id : "";
  const affordable = recipe.costs.every(cost => (stock[cost.id] || 0) >= cost.amount * quantity);
  get("money").textContent = `₽ ${format(stock.money)}`;
  renderList();
  detail.innerHTML = `<button id="back" class="back" ${pending || working ? "disabled" : ""}>← All recipes</button>
    <div class="identity">${art(recipe)}<div><h2 id="recipe-title" tabindex="-1">${escape(recipe.name)}</h2>
      <p>Owned ${format(stock[recipe.id] || 0)}</p></div></div>
    <p class="description">${escape(recipe.description)}</p>
    <div class="heading"><h3>Materials &amp; cost</h3><div class="quantities" role="group" aria-label="Quantity">
      ${[1, 10].map(value => `<button id="quantity-${value}" data-quantity="${value}" aria-pressed="${quantity === value}" ${pending || working ? "disabled" : ""}>×${value}</button>`).join("")}
    </div></div>
    <div class="materials">
      ${recipe.costs.map(cost => {
        const have = stock[cost.id] || 0;
        const needed = cost.amount * quantity;
        return `<div class="material">${art(cost)}<span>${escape(cost.name)}</span>
          <span class="amount ${have < needed ? "short" : ""}">${format(needed)} required <small>${format(have)} owned</small></span></div>`;
      }).join("")}
    </div>
    <div class="actions"><p role="status">${escape(message || (!affordable ? "You don't have enough materials for this quantity." : ""))}</p>
      <button id="craft" class="primary" ${working || (!pending && !affordable) ? "disabled" : ""}>
        ${working ? "Crafting…" : pending ? "Check result" : `Craft ×${quantity}`}</button></div>`;
  if (focus && get(focus) && !get(focus).disabled) get(focus).focus({ preventScroll: true });
  for (const icon of detail.querySelectorAll("img")) icon.onerror = () => {
    const fallback = document.createElement("span");
    fallback.className = "fallback";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = "◆";
    icon.replaceWith(fallback);
  };
}
get("search").addEventListener("input", renderList);
get("recipes").addEventListener("click", event => {
  const button = event.target.closest("[data-recipe]");
  if (!button || pending || working) return;
  recipe = recipes.find(entry => entry.id === button.dataset.recipe);
  quantity = 1;
  message = "";
  get("workspace").dataset.view = "detail";
  render();
  if (matchMedia("(max-width: 650px)").matches) get("recipe-title").focus();
  else get("recipes").querySelector('[aria-pressed="true"]')?.focus();
});
get("recipes").addEventListener("error", event => {
  if (event.target instanceof HTMLImageElement) {
    const fallback = document.createElement("span");
    fallback.className = "fallback";
    fallback.setAttribute("aria-hidden", "true");
    fallback.textContent = "◆";
    event.target.replaceWith(fallback);
  }
}, true);
get("detail").addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "back") {
    get("workspace").dataset.view = "catalog";
    get("recipes").querySelector('[aria-pressed="true"]')?.focus();
  } else if (button.dataset.quantity) {
    quantity = Number(button.dataset.quantity);
    message = "";
    render();
  } else if (button.id === "craft" && pending) {
    pending = false;
    message = `Crafted ${quantity} × ${recipe.name}.`;
    render();
  } else if (button.id === "craft" && !working) {
    working = true;
    message = "";
    render();
    await new Promise(resolve => setTimeout(resolve, 300));
    working = false;
    const outcome = get("outcome").value;
    get("outcome").value = "saved";
    if (outcome === "stale") {
      const material = recipe.costs.find(cost => cost.id !== "money") || recipe.costs[0];
      stock[material.id] = Math.max(0, material.amount * quantity - 1);
      message = "Your materials changed. Review the updated cost and try again.";
    } else {
      for (const cost of recipe.costs) stock[cost.id] -= cost.amount * quantity;
      stock[recipe.id] = (stock[recipe.id] || 0) + quantity;
      pending = outcome === "unknown";
      message = pending ? "Connection lost. Check the result before crafting again."
        : `Crafted ${quantity} × ${recipe.name}.`;
    }
    render();
    if (!get("craft").disabled) get("craft").focus({ preventScroll: true });
  }
});
get("reset").addEventListener("click", () => {
  if (working) return;
  stock = { ...startingStock };
  pending = false;
  quantity = 1;
  message = "";
  render();
});
render();
