import { useEffect, useRef, useState } from "react";
import { CollectionArtwork } from "../collection/CollectionArtwork";
import { useAudioSettings } from "../settings/AudioSettings";
import { celebrate, playCue, type RevealVariant } from "./reveal";
import { landingIndex } from "./reel";
import { CatchRevealOdds, formatCatchOdds, formatCatchIv } from "./CatchRevealOdds";
import type { CatchArt, CaughtPokemon } from "./types";

export function CatchTile({ pokemon, onClick, eager, ivPercent }: {
  pokemon: Pick<CatchArt, "name" | "rarity" | "spriteUrl"> & { shiny?: boolean }; onClick?: () => void; eager?: boolean; ivPercent?: number;
}) {
  const content = <><CollectionArtwork src={pokemon.spriteUrl} loading={eager ? "eager" : "lazy"} /><strong>{pokemon.name}</strong>
    <small>{pokemon.shiny ? "✦ Shiny · " : ""}{pokemon.rarity}</small>
    {ivPercent !== undefined && <small className="catch-iv">{formatCatchIv(ivPercent)}</small>}</>;
  return onClick ? <button type="button" className="catch-tile" data-rarity={pokemon.rarity}
    data-shiny={pokemon.shiny || undefined} onClick={onClick}>{content}</button>
    : <div className="catch-tile" data-rarity={pokemon.rarity} data-shiny={pokemon.shiny || undefined}>{content}</div>;
}

export function CatchPlayback({ winner, tiles, count, variant, audio, reducedMotion, onFinish }: {
  winner: CaughtPokemon; tiles: CatchArt[]; count: number; variant: RevealVariant | null;
  audio: AudioContext | null; reducedMotion: boolean; onFinish: () => void;
}) {
  const reel = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const [landed, setLanded] = useState(reducedMotion);
  const [oddsStarted, setOddsStarted] = useState(false);
  const [oddsFinished, setOddsFinished] = useState(false);
  const special = reducedMotion ? null : variant;
  const denominator = winner.baseOddsDenominator;
  const { settings } = useAudioSettings();

  useEffect(() => {
    skip.current?.focus({ preventScroll: true });
    if (reducedMotion) return;
    const target = reel.current;
    if (!target?.animate) { setLanded(true); return; }
    const landing = landingIndex * 144 + 66;
    const motion = target.animate([
      { transform: "translateX(-66px)", offset: 0, easing: "cubic-bezier(.15,.65,.22,.78)" },
      { transform: `translateX(-${landing - 75}px)`, offset: 3100 / 3600, easing: "cubic-bezier(.2,.48,.35,1)" },
      { transform: `translateX(-${landing}px)`, offset: 1 },
    ], { duration: 3600, fill: "forwards" });
    motion.onfinish = () => setLanded(true);
    return () => { motion.onfinish = null; motion.cancel(); };
  }, [reducedMotion]);

  useEffect(() => {
    if (!landed || reducedMotion) return;
    if (special && canvas.current) return celebrate(canvas.current, special, winner.shiny, onFinish);
    const timeout = setTimeout(onFinish, 1300);
    return () => clearTimeout(timeout);
  }, [landed, reducedMotion, special, winner.shiny, onFinish]);

  useEffect(() => {
    if (!landed || reducedMotion || !audio || settings.muted || !settings.sfxVolume) return;
    try { return playCue(audio, settings.sfxVolume, special, winner.shiny); }
    catch { return; }
  }, [landed, reducedMotion, audio, settings.muted, settings.sfxVolume, special, winner.shiny]);

  useEffect(() => {
    if (landed && !special) setOddsFinished(true);
  }, [landed, special]);

  const announceOdds = landed && denominator != null && oddsFinished;

  return <div className={special && landed ? "catch-stage catch-stage--rare" : "catch-stage"}>
    <div className="catch-stage-top"><span>{count} Pokémon caught</span>
      <button ref={skip} onClick={onFinish}>{landed ? "View results" : "Skip"}</button></div>
    <span className="catch-odds-announcement" role="status" aria-atomic="true">
      {announceOdds ? formatCatchOdds(denominator) : ""}
    </span>
    {(!landed || special) && <div className="catch-viewport" aria-hidden="true"><div ref={reel} className="catch-reel">
      {tiles.map((pokemon, index) => <CatchTile key={index} eager pokemon={landed && index === landingIndex ? winner : pokemon} />)}
    </div></div>}
    {landed && <>{special && <canvas ref={canvas} aria-hidden="true" />}
      <div className={special ? "catch-prize catch-prize--rare" : "catch-prize"}
        data-shiny={winner.shiny || undefined}
        onAnimationStart={event => {
          if (event.target === event.currentTarget && event.animationName === "catch-veil") setOddsStarted(true);
        }}>
        <CollectionArtwork src={winner.spriteUrl} loading="eager" />
        <div><strong>{winner.shiny ? "✦ Shiny ✦" : winner.rarity}</strong><h2>{winner.name}</h2>
          <span className="catch-iv">{formatCatchIv(winner.ivPercent)}</span>
          {denominator != null && <CatchRevealOdds denominator={denominator} animate={Boolean(special)}
            started={oddsStarted} onDone={setOddsFinished} />}
        </div>
      </div></>}
  </div>;
}
