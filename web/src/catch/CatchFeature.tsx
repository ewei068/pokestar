import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PokemonInspection } from "../collection/PokemonInspection";
import { useDismissDetails } from "../components/useDismissDetails";
import { CollectionArtwork } from "../collection/CollectionArtwork";
import { ApiError } from "../http";
import { pokemonHref, readCatchBall, shopHref } from "../navigation/routes";
import { usePlayer } from "../player/PlayerProvider";
import type { PokemonDetail } from "../player/types";
import landscape from "../battles/arena/assets/battle-background.webp";
import { OverlayDialog } from "../components/OverlayDialog";
import { CatchPlayback, CatchTile } from "./CatchPlayback";
import { buildReel } from "./reel";
import { randomReveal, type RevealVariant } from "./reveal";
import type { CatchArt, CatchBall, CatchBanner, CatchCatalog, CatchCommand, CatchResult } from "./types";
import "./catch.css";

const rarityOrder = ["Common", "Rare", "Epic", "Legendary", "Mythical"];
const errors: Record<string, string> = {
  banner_changed: "This banner has rotated. Review the new Pokémon before catching.",
  not_enough_balls: "You don't have enough of this ball.",
  collection_full: "Make room in your collection before catching Pokémon.",
  invalid_catch: "Choose a banner, a ball, and a quantity from 1 to 10.",
  catch_unconfirmed: "We couldn’t confirm what was saved. Check your collection before catching again.",
  catch_pending: "A catch is still in progress. Please wait a moment.",
};

function BallIcon({ ball }: { ball: CatchBall }) {
  return ball.icon && <img className="catch-ball-icon" alt=""
    src={`${import.meta.env.BASE_URL}images/items/${ball.icon}`} />;
}

function BallPicker({ selected, balls, onSelect }: {
  selected: CatchBall; balls: CatchBall[]; onSelect: (id: string) => void;
}) {
  const picker = useDismissDetails();
  const trigger = useRef<HTMLElement>(null);
  const close = () => {
    if (picker.current) picker.current.open = false;
    trigger.current?.focus({ preventScroll: true });
  };

  return <div className="catch-ball-field">
    <span>Ball · Owned: {selected.owned}</span>
    <details ref={picker} className="catch-ball-picker" onKeyDown={event => {
      if (event.key === "Escape" && picker.current?.open) {
        event.preventDefault();
        close();
      }
    }}>
      <summary ref={trigger} aria-label={`Ball, ${selected.name}. Owned ${selected.owned}`}>
        <span className="catch-ball-art"><BallIcon ball={selected} /></span>
        <span>{selected.name}</span><span className="catch-ball-chevron" aria-hidden="true" />
      </summary>
      <div className="catch-ball-options" role="group" aria-label="Choose a ball">
        {balls.map(ball => <button key={ball.id} type="button" aria-pressed={ball.id === selected.id} onClick={() => {
          onSelect(ball.id);
          close();
        }}>
          <span className="catch-ball-art"><BallIcon ball={ball} /></span>
          <span>{ball.name}</span>
          <span className="catch-ball-stock" aria-label={`${ball.owned} owned`}>{ball.owned}</span>
        </button>)}
      </div>
    </details>
  </div>;
}

function CatchOdds({ catalog, banner }: { catalog: CatchCatalog; banner: CatchBanner }) {
  return <>
    {catalog.balls.map(ball => <div className="catch-odds-row" key={ball.id}>
      <BallIcon ball={ball} /><div><strong>{ball.name}</strong>
        <div className="catch-rates">{ball.odds.map(odds => <span key={odds.rarity} data-rarity={odds.rarity}>
          {(odds.chance * 100).toLocaleString()}% {odds.rarity}
        </span>)}</div>
        <small>+{ball.pity} pity per catch unless a guarantee changes the outcome.</small>
      </div></div>)}
    <p>At {catalog.maxPity} pity, the next eligible catch is Legendary. Pity is shared by banners of the same kind.
      {banner.featured.length > 0 ? " The guarantee selects a featured Legendary when available." : ""}
      {" "}A Legendary resets pity when it comes from a featured pool or from a banner with no Legendary rate-up.</p>
    <p>Your first, fifth and tenth {catalog.balls.find(ball => ball.id === catalog.beginnerBallId)?.name} catches guarantee a starter, an Epic and a Legendary.
      {" "}Beginner progress {catalog.beginnerRolls} / 10.</p>
    <p>Shiny chance 1 in {catalog.shinyDenominator.toLocaleString()}{catalog.hasJirachi ? " with Jirachi's bonus" : ""}.</p>
    <h3>Pokémon in this banner</h3>
    {banner.pools.map(pool => <details key={pool.rarity}><summary data-rarity={pool.rarity}>{pool.rarity}</summary>
      {pool.featured.length > 0 && <p>Half of this rarity's regular rolls select a featured Pokémon.
        {" "}{pool.featured.map(id => catalog.pokemon[id]?.name).filter(Boolean).join(", ")}.</p>}
      <p>{pool.regular.map(id => catalog.pokemon[id]?.name).filter(Boolean).join(", ")}.</p>
    </details>)}
  </>;
}

export function CatchFeature() {
  const player = usePlayer();
  const catalog = useQuery(player.catchCatalog());
  const [ballId, setBallId] = useState(() => readCatchBall(new URL(window.location.href)) || "0");
  const [bannerIndex, setBannerIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showOdds, setShowOdds] = useState(false);
  const [featured, setFeatured] = useState<CatchBanner["featured"][number] | null>(null);
  const [inspected, setInspected] = useState<PokemonDetail | null>(null);
  const [lastCatch, setLastCatch] = useState<CatchCommand | null>(null);
  const [result, setResult] = useState<CatchResult | null>(null);
  const [playback, setPlayback] = useState<"reel" | "still" | null>(null);
  const [reel, setReel] = useState<CatchArt[]>([]);
  const [variant, setVariant] = useState<RevealVariant | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const mounted = useRef(false);
  const locked = useRef(false);
  const visit = useRef(0);
  const bannerStrip = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => {
    setLastCatch(null);
    setPlayback(null);
    setResult(null);
    setInspected(null);
    setReel([]);
  }, []);

  useEffect(() => {
    mounted.current = true;
    // A history restore can bring back an unfinished animation.
    const leave = () => { visit.current += 1; };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) dismiss();
    };
    const syncBall = () => setBallId(readCatchBall(new URL(window.location.href)) || "0");
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", restore);
    window.addEventListener("popstate", syncBall);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", restore);
      window.removeEventListener("popstate", syncBall);
      if (audio.current) { void audio.current.close(); audio.current = null; }
    };
  }, [dismiss]);

  useEffect(() => {
    const strip = bannerStrip.current;
    const tile = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (tile && strip && (tile.offsetLeft < strip.scrollLeft ||
      tile.offsetLeft + tile.offsetWidth > strip.scrollLeft + strip.clientWidth)) strip.scrollLeft = tile.offsetLeft;
  }, [bannerIndex, catalog.data]);

  const finishPlayback = useCallback(() => setPlayback(null), []);
  const data = catalog.data;
  const banner = data?.banners.find(item => item.index === bannerIndex) ?? data?.banners[0];
  const ball = data?.balls.find(item => item.id === ballId) ?? data?.balls[0];
  const submit = async (command: CatchCommand) => {
    if (locked.current) return;
    const currentVisit = visit.current;
    dismiss();
    locked.current = true;
    setBusy(true);
    setMessage("");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try { audio.current ||= new AudioContext(); void audio.current.resume().catch(() => {}); }
      catch { /* silent playback is supported */ }
    }
    try {
      const caught = await player.catchPokemon(command);
      if (!mounted.current || currentVisit !== visit.current) return;
      caught.pokemons.sort((a, b) => Number(b.shiny) - Number(a.shiny) ||
        rarityOrder.indexOf(b.rarity) - rarityOrder.indexOf(a.rarity));
      const winner = caught.pokemons[0];
      setBannerIndex(command.bannerIndex);
      setBallId(command.pokeballId);
      setResult(caught);
      setLastCatch(command);
      setVariant(winner.shiny || winner.rarity === "Legendary" ? randomReveal() : null);
      const mode = matchMedia("(prefers-reduced-motion: reduce)").matches ? "still" : "reel";
      if (mode === "reel" && banner && ball && data) setReel(buildReel(banner, ball, data.pokemon, winner));
      setPlayback(mode);
    } catch (error) {
      if (!mounted.current || currentVisit !== visit.current) return;
      setMessage((error instanceof ApiError && errors[error.code]) || errors.catch_unconfirmed);
      player.refreshProgress();
    } finally {
      if (mounted.current) setBusy(false);
      locked.current = false;
    }
  };

  if (!data || !banner || !ball) return <main className="page-shell catch-page"><h1>Catch</h1>
    {catalog.isPending ? <p role="status">Loading banners…</p> : <button onClick={() => void catalog.refetch()}>Retry loading banners</button>}
  </main>;

  const selection = { bannerIndex: banner.index, version: banner.version, pokeballId: ball.id };
  const batchQuantity = Math.min(10, ball.owned);
  const repeatQuantity = Math.min(lastCatch?.quantity ?? 1, ball.owned);
  const repeat = lastCatch && lastCatch.version === selection.version
    && lastCatch.bannerIndex === selection.bannerIndex && lastCatch.pokeballId === selection.pokeballId;
  const step = (direction: number) => {
    const index = data.banners.indexOf(banner);
    setBannerIndex(data.banners[(index + direction + data.banners.length) % data.banners.length].index);
  };
  return <main className="page-shell catch-page">
    <h1>Catch</h1>
    <div className="catch-strip" aria-label="Banners" ref={bannerStrip}>{data.banners.map(item =>
      <button key={item.index} disabled={busy} aria-pressed={item.index === banner.index}
        onClick={() => setBannerIndex(item.index)} className={item.image ? "" : "catch-strip-fallback"}
        style={{ backgroundImage: `url("${item.image || landscape}")` }}>
        {!item.image && <CollectionArtwork src={item.preview[0]?.spriteUrl || null} />}<span>{item.name}</span>
      </button>)}</div>
    <section className="catch-showcase">
      <div className="catch-hero" style={{ backgroundImage: `url("${banner.image || landscape}")` }}>
        <div><div className="catch-arrows"><button aria-label="Previous banner" onClick={() => step(-1)}>←</button>
          <button aria-label="Next banner" onClick={() => step(1)}>→</button></div>
          <p className="catch-kind">{banner.kind}</p><h2>{banner.name}</h2><p>{banner.description}</p>
          <button onClick={() => setShowOdds(true)}>Details &amp; odds</button></div>
        <div className="catch-hero-art" aria-hidden="true">{banner.preview.map(pokemon =>
          <CollectionArtwork key={pokemon.id} src={pokemon.spriteUrl} />)}</div>
      </div>
      {banner.featured.length > 0 && <div className="catch-featured">{banner.featured.map(pokemon =>
        <CatchTile key={pokemon.id} pokemon={pokemon} onClick={() => setFeatured(pokemon)} />)}</div>}
      <div className="catch-controls">
        <BallPicker selected={ball} balls={data.balls} onSelect={setBallId} />
        <div className="catch-submit">
          <button data-tutorial-anchor="catch-one" className="ui-button" disabled={busy || !batchQuantity}
            onClick={() => void submit({ ...selection, quantity: 1 })}>Catch ×1</button>
          <button className="primary-button" disabled={busy || !batchQuantity}
            onClick={() => void submit({ ...selection, quantity: batchQuantity })}>Catch ×{batchQuantity || 10}</button>
        </div>
      </div>
      <div className="catch-status">
        <p>Pity {banner.pity} / {data.maxPity}</p>
        {message ? <p role="status">{message} {message === errors.collection_full &&
          <><a className="ui-button" href={pokemonHref(new URL(window.location.href), null)}>Open collection</a>{" "}
            <a className="ui-button" href={shopHref(new URL(window.location.href), "locations", "13", true)}>Expand at the Computer Lab</a></>}</p>
          : ball.owned === 0 ? <p role="status">No balls left. <a className="ui-button" href={shopHref(new URL(window.location.href), "supplies", "0", true)}>Pokemart</a></p> : null}
      </div>
    </section>
    {showOdds && <OverlayDialog className="catch-dialog" label="Details & odds" onDismiss={() => setShowOdds(false)}>
      <section className="catch-details"><button onClick={() => setShowOdds(false)}>Close</button>
        <h2>Details &amp; odds</h2><CatchOdds catalog={data} banner={banner} /></section>
    </OverlayDialog>}
    {featured && <OverlayDialog className="catch-dialog" label={featured.name} onDismiss={() => setFeatured(null)}>
      <section className="catch-details"><button onClick={() => setFeatured(null)}>Close</button>
        <h2>{featured.name}</h2><CatchTile pokemon={featured} /></section></OverlayDialog>}
    {result && <OverlayDialog className="catch-dialog" label={playback ? "Catch" : "Your catch"} onDismiss={playback ? finishPlayback : dismiss}>
      {playback ? <CatchPlayback winner={result.pokemons[0]} tiles={reel} count={result.pokemons.length}
        audio={audio.current} variant={variant} reducedMotion={playback === "still"} onFinish={finishPlayback} /> :
        <section className="catch-results"><div><h2 tabIndex={-1} ref={heading => heading?.focus()}>Your catch</h2>
          <p>{result.pokemons.length} Pokémon · {result.bannerName}</p></div>
          <div className="catch-result-grid">{result.pokemons.map(pokemon =>
            <CatchTile key={pokemon.id} pokemon={pokemon} ivPercent={pokemon.ivPercent} onClick={() => setInspected(pokemon)} />)}</div>
          <div className="catch-result-actions"><button onClick={dismiss}>Back to banners</button>
            <button className="primary-button" disabled={busy || !repeatQuantity || catalog.isFetching || !repeat}
              onClick={() => { if (lastCatch) void submit({ ...lastCatch, quantity: repeatQuantity }); }}>Catch ×{repeatQuantity || lastCatch?.quantity || 1} again</button></div>
          {lastCatch && !repeat && <p>This banner has changed. Go back to review it before catching again.</p>}</section>}
    </OverlayDialog>}
    {inspected && <OverlayDialog className="catch-dialog" label={inspected.name} onDismiss={() => setInspected(null)}>
      <section className="catch-details"><button onClick={() => setInspected(null)}>Close</button>
        <PokemonInspection pokemon={inspected} pending={false} inParty={inspected.inParty} />
        <a className="ui-button" href={pokemonHref(new URL(window.location.href), inspected.id)}>Open in collection</a>
      </section>
    </OverlayDialog>}
  </main>;
}
