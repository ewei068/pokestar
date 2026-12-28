import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ToastNotice } from "../components/ToastFeed";
import { useDailyReset } from "../components/useDailyReset";
import { ApiError } from "../http";
import { PageBack } from "../navigation/PageBack";
import { catchHref, routeHref } from "../navigation/routes";
import { usePlayer } from "../player/PlayerProvider";
import type { Benefit, Location, ShopCatalog, ShopCommand, ShopItem } from "./types";
import "./shop.css";

const format = new Intl.NumberFormat("en-US").format;
const money = (amount: number) => `₽${format(amount)}`;
const stats = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];
const errors: Record<string, string> = {
  shop_changed: "The Pokemart changed. Check the updated price and try again.",
  shop_unavailable: "This purchase is unavailable. Check your balance and daily limit.",
  shop_id_conflict: "This request belongs to a different purchase. Check your Bag and locations.",
  invalid_purchase: "Choose an available item and quantity.",
};

function readPending(key: string): ShopCommand | null {
  try {
    const command = JSON.parse(sessionStorage.getItem(key) || "null") as ShopCommand | null;
    return command && typeof command.requestId === "string" && typeof command.itemId === "string" &&
      typeof command.version === "string" && Number.isInteger(command.quantity) ? command : null;
  } catch {
    return null;
  }
}

function forgetPending(key: string, command: ShopCommand) {
  try {
    if (readPending(key)?.requestId === command.requestId) sessionStorage.removeItem(key);
  } catch {
    // A retained command can only replay its saved result.
  }
}

function art(item: ShopItem) {
  const base = `${import.meta.env.BASE_URL}images/`;
  if (item.kind === "location") {
    return item.emoji ?? <img src={base + "quests/celebi.png"} alt="" />;
  }
  if ("icon" in item) return <img src={base + "items/" + item.icon} alt="" />;
  return <span className="shop-mix">{item.icons.slice(0, 3).reverse().map(icon =>
    <img key={icon} src={base + "items/" + icon} alt="" />)}</span>;
}

function badge(item: ShopItem) {
  if (item.kind === "supply") return `${item.remaining} / ${item.limit}`;
  if (item.maxTier === 1) return item.tier ? "Owned" : "Not owned";
  if (!item.tier) return item.current ? "Base" : "Not owned";
  return `Lv. ${item.tier}${item.price === null ? " · Max" : ""}`;
}

function benefitText(benefit: Benefit) {
  if ("capacity" in benefit) return `${format(benefit.capacity)} Pokémon`;
  const index = benefit.evs.findIndex(value => value !== 0);
  const ev = benefit.evs[index];
  const effect = !ev ? "" : ev < 0 ? ` · −${-ev} to all EVs` : ` · +${ev} ${stats[index]} EVs`;
  return `+${format(benefit.exp)} EXP${effect}`;
}

function locationLabel(item: Location) {
  const benefit = item.current ?? item.next;
  if (!benefit) return "Celebi";
  if ("capacity" in benefit) return "Storage";
  const index = benefit.evs.findIndex(value => value !== 0);
  if (index < 0) return "EXP";
  return benefit.evs[index] < 0 ? `−${-benefit.evs[index]} all EVs` : stats[index];
}

function trainingDescription(item: Location) {
  const stat = locationLabel(item);
  if (stat === "EXP") return "Gives the most EXP when training.";
  if (stat.startsWith("−")) return "Reduces all EVs when training.";
  return `Gives ${stat} EVs when training.`;
}

function Benefits({ item, catalog }: { item: ShopItem; catalog: ShopCatalog }) {
  if (item.kind === "supply") return <>
    <p>{"owned" in item ? "Use shards to upgrade equipment." : "Each ball can be a Poké Ball, Great Ball, Ultra Ball or Master Ball."}</p>
    {"owned" in item && <div className="shop-line">Owned <strong>{format(item.owned)}</strong></div>}
    <div className="shop-line">Daily limit <strong>{badge(item)}</strong></div>
  </>;
  const benefit = item.current ?? item.next;
  if (!benefit) return <>
    <p>{catalog.hasCelebi ? "You claimed Celebi. Training gives twice as much EXP." :
      `With the shrine, you can claim Celebi on Discord at trainer level ${catalog.celebiLevel}. Celebi doubles training EXP.`}</p>
    <div className="shop-line">Trainer level <strong>{catalog.level}</strong></div>
  </>;
  const label = (tier: number) => item.maxTier === 1 ? "Owned" : tier ? `Lv. ${tier}` : "Base";
  return <>
    <p>{"capacity" in benefit ? catalog.unlimitedStorage ? "Collection capacity · No storage limit in Alpha" : "Collection capacity" :
      trainingDescription(item)}</p>
    {item.current && <div className="shop-line">{label(item.tier)} <strong>{benefitText(item.current)}</strong></div>}
    {item.next && <div className="shop-line">{item.maxTier === 1 ? "After purchase" : label(item.tier + 1)}
      <strong>{benefitText(item.next)}</strong></div>}
  </>;
}

function Order({ item, balance, reset, disabled, buy }: {
  item: ShopItem; balance: number; reset: string; disabled: boolean; buy: (quantity: number) => void;
}) {
  const [quantity, setQuantity] = useState("1");
  const price = item.price;
  if (price === null) return <p>{item.kind === "location" && item.maxTier === 1 ? "Already owned" : "Max level reached"}</p>;
  const supply = item.kind === "supply";
  if (supply && !item.remaining) return <p>Daily limit reached. <small>{reset}</small></p>;
  const maximum = Math.min(supply ? item.remaining : 1, 10, Math.floor(balance / price));
  const amount = Number(quantity);
  const valid = /^\d+$/.test(quantity) && amount >= 1 && amount <= maximum;
  const total = amount * price;
  const action = supply ? "Buy" : item.tier || (item.current && "exp" in item.current) ? "Upgrade" : "Unlock";
  return <>
    {maximum < 1 ? <p>You need {money(price - balance)} more.</p> : <>
      {supply && <div className="shop-stepper ui-controls">
        <label htmlFor="shop-quantity">Quantity</label>
        <button aria-label="Decrease quantity" disabled={disabled || amount <= 1}
          onClick={() => setQuantity(String(Math.min(maximum, amount - 1)))}>−</button>
        <input id="shop-quantity" inputMode="numeric" value={quantity} disabled={disabled} maxLength={3}
          onChange={event => setQuantity(event.target.value)} />
        <button aria-label="Increase quantity" disabled={disabled || amount >= maximum}
          onClick={() => setQuantity(String((amount || 0) + 1))}>+</button>
        <button disabled={disabled} onClick={() => setQuantity(String(maximum))}>Max</button>
      </div>}
      {valid ? <div className="shop-line">Balance <strong>{money(balance)} → {money(balance - total)}</strong></div> :
        <p role="alert">Choose a whole number from 1 to {maximum}.</p>}
    </>}
    <button className="primary-button" disabled={disabled || !valid} onClick={() => buy(amount)}>
      {action}{valid || !maximum ? ` · ${money(valid ? total : price)}` : ""}
    </button>
  </>;
}

export function ShopFeature({ enqueue }: { enqueue: (notices: readonly ToastNotice[]) => void }) {
  const player = usePlayer();
  const catalog = useQuery(player.shop());
  const data = catalog.data;
  const reset = useDailyReset(data?.resetAt, catalog.refetch);
  const storageKey = `pokestar:shop:${player.userId}`;
  const [pending, setPending] = useState(() => readPending(storageKey));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const url = new URL(window.location.href);
  const [selected, setSelected] = useState(() => pending?.itemId ?? url.searchParams.get("shopItem"));
  const [locations, setLocations] = useState(url.searchParams.get("shopView") === "locations");
  const [detail, setDetail] = useState(Boolean(selected));
  const locked = useRef(false);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const previous = useRef(detail);
  const item = data?.items.find(entry => entry.id === selected);
  const kind = item?.kind ?? (locations ? "location" : "supply");
  const entries = data?.items.filter(entry => entry.kind === kind);
  const active = item ?? entries?.[0];
  const fromCatch = url.searchParams.get("from") === "catch";

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const row = shelf.current?.querySelector<HTMLButtonElement>("[aria-current]");
    if (matchMedia("(max-width: 760px)").matches) {
      if (detail) heading.current?.focus();
      else if (previous.current) row?.focus();
    } else if (row && shelf.current) {
      const top = row.getBoundingClientRect().top - shelf.current.getBoundingClientRect().top;
      if (top < 0 || top + row.offsetHeight > shelf.current.clientHeight) row.scrollIntoView({ block: "nearest" });
    }
    previous.current = detail;
  }, [detail, active?.id]);

  function choose(entry: ShopItem | null, showLocations: boolean) {
    setLocations(showLocations);
    setSelected(entry?.id ?? null);
    setDetail(Boolean(entry));
    setConfirmed(false);
    setMessage("");
  }

  async function submit(command: ShopCommand) {
    if (locked.current) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(command));
    } catch {
      setMessage("Allow browser storage to keep your purchase recoverable.");
      return;
    }
    locked.current = true;
    setBusy(true);
    setConfirmed(false);
    setMessage("");
    setPending(command);
    try {
      const result = await player.buyShopItem(command);
      forgetPending(storageKey, command);
      if (result.rewards.length) {
        enqueue([{ id: command.requestId, kind: "reward", title: "Items added to Bag!", rewards: result.rewards }]);
      }
      if (mounted.current) {
        setPending(null);
        setConfirmed(true);
      }
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "";
      if (Object.prototype.hasOwnProperty.call(errors, code)) {
        forgetPending(storageKey, command);
        if (mounted.current) {
          setPending(null);
          setMessage(errors[code]);
        }
        void catalog.refetch();
      } else if (mounted.current) {
        setMessage(code === "shop_busy" ? "Another action is in progress. Check the result in a moment." :
          "We couldn’t confirm your purchase. Check the result before buying again.");
      }
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const back = fromCatch ? catchHref(url, null) : routeHref(url, { page: "more", battleId: null });
  const disabled = Boolean(pending);
  const stale = catalog.isRefetchError || reset === "Refreshing…";
  return <main className="page-shell shop-page" data-detail={detail}>
    <div className="shop-header">
      <PageBack href={back} label={fromCatch ? "Back to Catch" : "More"} disabled={busy} />
      <h1>Pokemart</h1>
      <nav aria-label="Pokemart">
        {(["supply", "location"] as const).map(tab => <button key={tab} className="ui-button"
          aria-current={kind === tab ? "page" : undefined} disabled={disabled}
          onClick={() => choose(null, tab === "location")}>{tab === "supply" ? "Supplies" : "Locations"}</button>)}
        {kind === "supply" && <span>{reset}</span>}
      </nav>
    </div>
    {!data || !active ? catalog.isPending ? <p role="status">Loading Pokemart…</p> :
      <button className="ui-button" onClick={() => void catalog.refetch()}>Retry loading Pokemart</button> :
      <div className="shop-workspace">
        <div className="ui-panel shop-shelf" ref={shelf}>
          {entries?.map(entry => <button key={entry.id} aria-current={active.id === entry.id ? "true" : undefined}
            disabled={disabled} onClick={() => choose(entry, kind === "location")}>
            <span className="shop-art" aria-hidden="true">{art(entry)}</span>
            <span>{entry.name}<small>{badge(entry)}{entry.kind === "location" && ` · ${locationLabel(entry)}`}</small></span>
            <span className="shop-price">{entry.price === null ? "✓" : money(entry.price)}</span>
          </button>)}
        </div>
        <div className="shop-detail">
          <PageBack className="shop-back" label={kind === "supply" ? "All supplies" : "All locations"} disabled={disabled}
            onBack={() => { setDetail(false); setMessage(""); setConfirmed(false); }} />
          <section className="ui-panel shop-panel">
            <header data-item={active.id}>
              <span className="shop-art" aria-hidden="true">{art(active)}</span>
              <div><h2 ref={heading} tabIndex={-1}>{active.name}</h2>
                {active.kind === "supply" ? `${money(active.price)} each` : badge(active)}</div>
              {confirmed && <span className="shop-confirmed" role="status" aria-label="Purchase successful">✓</span>}
            </header>
            <div className="shop-benefits"><Benefits item={active} catalog={data} /></div>
            {message && <p role="alert" className="shop-message">{message}</p>}
            <div className="shop-order">
              {pending ? busy ? <p role="status">Buying…</p> : <>
                {!message && <p role="status">Check the result of your purchase of {pending.quantity} × {active.name}.</p>}
                <button className="primary-button" onClick={() => void submit(pending)}>Check result</button>
              </> :
                stale ? <button className="ui-button" onClick={() => void catalog.refetch()}>Refresh Pokemart</button> :
                <Order key={active.version + active.id} item={active} balance={data.money} reset={reset}
                  disabled={catalog.isFetching} buy={quantity => void submit({
                    itemId: active.id, version: active.version, quantity, requestId: crypto.randomUUID(),
                  })} />}
            </div>
            {fromCatch && <PageBack className="shop-return" href={back} label="Back to Catch" disabled={busy} />}
          </section>
        </div>
      </div>}
  </main>;
}
