import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "../http";
import { DiscordLink } from "../navigation/DiscordLink";
import { PageBack } from "../navigation/PageBack";
import { aboutHref, craftingHref, isAboutRoute, readCraftRecipe, routeHref, shopHref } from "../navigation/routes";
import { privacyHref, repositoryHref } from "../navigation/projectLinks";
import { SiteIcon } from "../navigation/SiteIcon";
import { usePlayer } from "../player/PlayerProvider";
import type { CraftCommand, CraftItem, CraftQuantity, CraftResult } from "./types";
import "./crafting.css";

const number = new Intl.NumberFormat();
const format = (amount: number) => number.format(amount);
const pokedollars = (amount: number) => `₽${format(amount)}`;

const errors: Record<string, string> = {
  craft_materials_changed: "Your materials changed. Review what you own and try again.",
  craft_recipe_changed: "This recipe changed. Review the updated cost before crafting.",
  invalid_craft: "This recipe or quantity is unavailable.",
  craft_id_conflict: "That request was saved for a different craft. Review your Bag before trying again.",
  craft_unconfirmed: "We couldn't confirm this craft. Check your Bag before crafting again.",
};

function ItemArt({ item }: { item: CraftItem }) {
  const [failed, setFailed] = useState(false);
  return item.icon && !failed
    ? <img className="craft-art" src={`${import.meta.env.BASE_URL}images/items/${item.icon}`} alt="" onError={() => setFailed(true)} />
    : <span className="craft-art craft-art--fallback" aria-hidden="true">◆</span>;
}

function loadPending(prefix: string): CraftCommand | null {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      const request = JSON.parse(localStorage.getItem(key) || "null") as CraftCommand | null;
      if (request?.requestId && key === prefix + request.requestId) return request;
    }
  } catch { /* new writes will report unavailable storage */ }
  return null;
}

export function MorePage() {
  const url = new URL(window.location.href);
  if (isAboutRoute(url)) return <main className="page-shell destination-page">
    <PageBack href={routeHref(url, { page: "more", battleId: null })} label="More" />
    <h1>About Pokestar</h1>
    <section className="ui-panel craft-entry">
      <DiscordLink />
      <a className="ui-button" href="https://top.gg/bot/1093411444877439066" target="_blank" rel="noopener noreferrer">
        <span>Pokestar on Top.gg</span><span aria-hidden="true">↗</span>
      </a>
      <a className="ui-button" href={repositoryHref} target="_blank" rel="noopener noreferrer">
        <span>Pokestar on GitHub</span><span aria-hidden="true">↗</span>
      </a>
      <a className="ui-button" href={privacyHref} target="_blank" rel="noopener noreferrer">
        <span>Privacy Policy</span><span aria-hidden="true">↗</span>
      </a>
    </section>
  </main>;
  return <main className="page-shell destination-page">
    <h1>More</h1>
    <section className="ui-panel craft-entry">
      <a className="ui-button" href={craftingHref(url)}><SiteIcon name="crafting" /><span>Crafting</span><span aria-hidden="true">→</span></a>
      <a className="ui-button" data-tutorial-anchor="shop" href={shopHref(url)}>
        <SiteIcon name="shop" /><span>Pokemart</span><span aria-hidden="true">→</span>
      </a>
      <DiscordLink />
      <a className="ui-button" href={aboutHref(url)}><span>About</span><span aria-hidden="true">→</span></a>
    </section>
  </main>;
}

export function CraftingFeature() {
  const player = usePlayer();
  const catalog = useQuery(player.crafting());
  const storageKey = `pokestar:craft:${player.userId}:`;
  const [pending, setPending] = useState(() => loadPending(storageKey));
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState(() => readCraftRecipe(new URL(window.location.href)));
  const [quantity, setQuantity] = useState<CraftQuantity>(() => pending?.quantity ?? 1);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<CraftResult | null>(null);
  const locked = useRef(false);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mounted.current = true;
    const sync = () => {
      setSelection(readCraftRecipe(new URL(window.location.href)));
      setQuantity(1);
      setResult(null);
      setMessage("");
    };
    const syncPending = () => { if (!locked.current) setPending(loadPending(storageKey)); };
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    window.addEventListener("storage", syncPending);
    return () => {
      mounted.current = false;
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("storage", syncPending);
    };
  }, [storageKey]);

  const active = pending?.itemId ?? selection ?? result?.item.id;
  const data = catalog.data;
  const recipe = data?.recipes.find(item => item.id === active) || (active ? undefined : data?.recipes[0]);
  const hasDetail = Boolean(pending || (recipe && active) || (!recipe && (result || message)));
  const wasDetail = useRef(false);
  useEffect(() => {
    if (matchMedia("(max-width: 650px)").matches) {
      if (hasDetail) heading.current?.focus({ preventScroll: true });
      else if (wasDetail.current) input.current?.focus({ preventScroll: true });
    }
    wasDetail.current = hasDetail;
  }, [active, hasDetail]);

  const submit = async (command: CraftCommand) => {
    if (locked.current) return;
    const outstanding = loadPending(storageKey);
    if (outstanding && outstanding.requestId !== command.requestId) {
      setPending(outstanding);
      setQuantity(outstanding.quantity);
      return;
    }
    try { localStorage.setItem(storageKey + command.requestId, JSON.stringify(command)); }
    catch { setMessage("Allow browser storage to keep your craft recoverable."); return; }
    locked.current = true;
    setBusy(true);
    setPending(command);
    setMessage("");
    setResult(null);
    let settle = false;
    try {
      const saved = await player.craftItem(command);
      if (mounted.current) {
        settle = true;
        window.history.replaceState(null, "", craftingHref(new URL(window.location.href), saved.item.id));
        setSelection(saved.item.id);
        setResult(saved);
      }
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "";
      settle = Object.prototype.hasOwnProperty.call(errors, code);
      if (mounted.current) {
        if (settle) {
          setMessage(errors[code]);
          void catalog.refetch();
        } else setMessage(code === "craft_pending" ? "Crafting is still in progress. Check the result in a moment."
          : "Connection lost. Check the result before crafting again.");
      }
    } finally {
      if (settle) {
        try { localStorage.removeItem(storageKey + command.requestId); } catch { /* the saved request remains safe to check */ }
      }
      if (mounted.current) {
        setPending(loadPending(storageKey));
        setBusy(false);
      }
      locked.current = false;
    }
  };

  const url = new URL(window.location.href);
  const visible = data?.recipes.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const amount = pending?.quantity ?? quantity;
  const affordable = Boolean(recipe && data && data.money >= recipe.money * amount &&
    recipe.materials.every(item => (data.owned[item.id] || 0) >= item.amount * amount));

  return <main className="page-shell crafting-page">
    <PageBack href={routeHref(url, { page: "more", battleId: null })} label="More" />
    <h1>Crafting</h1>
    {!data ? catalog.isPending ? <p role="status">Loading recipes…</p>
      : <button className="ui-button" onClick={() => void catalog.refetch()}>Retry loading recipes</button> :
      <div className="craft-workspace" data-detail={hasDetail || undefined}>
        <section className="ui-panel craft-catalog" aria-label="Recipes">
          <label htmlFor="craft-search">Recipes</label>
          <input id="craft-search" type="search" ref={input} placeholder="Find a recipe" value={search}
            onChange={event => setSearch(event.target.value)} />
          <div className="craft-recipes">
            {visible?.length ? visible.map(item => {
              const content = <><ItemArt item={item} /><span>{item.name}</span><small>Owned {format(data.owned[item.id] || 0)}</small></>;
              const disabled = busy || Boolean(pending);
              return <a key={item.id} className="craft-row" aria-current={item.id === recipe?.id ? "true" : undefined}
                aria-disabled={disabled || undefined} tabIndex={disabled ? -1 : undefined}
                onClick={disabled ? event => event.preventDefault() : undefined}
                href={craftingHref(url, item.id)}>{content}</a>;
            }) : <p>No matching recipes.</p>}
          </div>
        </section>
        <section className="ui-panel craft-detail" aria-label="Selected recipe">
          {!recipe ? <>
            <PageBack className="craft-back" href={craftingHref(url)} label="All recipes" disabled={busy || Boolean(pending)} />
            <p role="status">{message || (result ? `Crafted ${result.quantity} × ${result.item.name}.`
              : pending ? "Check the result of your last craft." : "Choose a recipe.")}</p>
            {pending && <button className="primary-button" disabled={busy}
              onClick={() => void submit(pending)}>{busy ? "Checking…" : "Check result"}</button>}
          </> : <>
            <PageBack className="craft-back" href={craftingHref(url)} label="All recipes" disabled={busy || Boolean(pending)} />
            <div className="craft-identity"><ItemArt key={recipe.id} item={recipe} /><div>
              <h2 ref={heading} tabIndex={-1}>{recipe.name}</h2>
              <p>Owned {format(data.owned[recipe.id] || 0)}</p>
            </div></div>
            <p className="craft-description">{recipe.description}</p>
            <div className="craft-heading"><h3>Materials &amp; cost</h3>
              <div className="craft-quantities" role="group" aria-label="Quantity">
                {([1, 10] as const).map(value => <button key={value} type="button" className="ui-button"
                  aria-pressed={amount === value} disabled={busy || Boolean(pending)}
                  onClick={() => setQuantity(value)}>×{value}</button>)}
              </div>
            </div>
            <div className="craft-materials">
              {recipe.money > 0 && <div className="craft-material"><span className="craft-money-icon"><SiteIcon name="money" /></span>
                <span>Pokédollars</span>
                <span className={data.money < recipe.money * amount ? "craft-short" : undefined}>
                  {pokedollars(recipe.money * amount)} required <small>{pokedollars(data.money)} owned</small>
                </span>
              </div>}
              {recipe.materials.map(item => {
                const owned = data.owned[item.id] || 0;
                return <div key={item.id} className="craft-material"><ItemArt item={item} /><span>{item.name}</span>
                  <span className={owned < item.amount * amount ? "craft-short" : undefined}>
                    {format(item.amount * amount)} required <small>{format(owned)} owned</small>
                  </span>
                </div>;
              })}
            </div>
            <div className="craft-actions">
              <p role="status">{message || (result ? `Crafted ${result.quantity} × ${result.item.name}.`
                : pending && !busy ? "Check the result of your last craft."
                  : !pending && !affordable ? "You don't have enough for this quantity." : "")}</p>
              <button className="primary-button" disabled={busy || (!pending && (!affordable || (Boolean(result) && catalog.isFetching)))}
                onClick={() => void submit(pending ?? { itemId: recipe.id, version: recipe.version, quantity, requestId: crypto.randomUUID() })}>
                {busy ? "Working…" : pending ? "Check result" : `Craft ×${quantity}`}
              </button>
            </div>
          </>}
        </section>
      </div>}
  </main>;
}
