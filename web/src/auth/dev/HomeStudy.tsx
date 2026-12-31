import { useRef, useState } from "react";
import { BattleGrid } from "../../battles/BattleGrid";
import { useBattlePlayback } from "../../battles/useBattlePlayback";
import { privacyHref } from "../../navigation/projectLinks";
import { DiscordLink } from "../../navigation/DiscordLink";
import { Chevron } from "../../components/Chevron";
import { HomeHighlights } from "./HomeHighlights";
import { catalog, opening, takes } from "./turn";
import "../../battles/battle-ui.css";
import "./home-study.css";

const discord = new URL("../../navigation/discord.svg", import.meta.url).href;
type Take = typeof takes[number];

function TryTurn() {
  const playback = useBattlePlayback(catalog, opening);
  const [last, setLast] = useState<Take | null>(null);
  const [preview, setPreview] = useState<Take | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const round = useRef(0);
  const frame = playback.playing;
  const motion = frame?.stage === "event" && frame.event.type === "moveStarted" ? frame.event : undefined;
  const view = frame?.view ?? playback.battle!.view;
  const mon = inspect && view.pokemon[inspect];
  const footprint = frame ? motion && last : preview;
  function play(take: Take) {
    if (frame) return;
    // A fresh battle identity lets each replay begin with the same HP.
    const battleId = "demo-" + ++round.current;
    playback.receive({ ...opening, battleId });
    playback.receive({ ...take.response, battleId });
    setLast(take);
    setPreview(null);
    setInspect(null);
  }
  const prompt = playback.waitingForArt ? "Loading the attack…" : frame ? "Typhlosion used " + last?.name + "!"
    : mon ? mon.name + "  ·  " + mon.hp + "/" + mon.maxHp + " HP"
    : last ? "Try again" : "Try a turn";
  return <section className="home-turn" aria-label="Try a turn">
    <div className="home-field">
      {!frame && <span className="home-vs" aria-hidden="true">VS</span>}
      <BattleGrid view={view} ownTeamNames={opening.myTeamNames} catalog={catalog}
        patternTiles={footprint?.patternTiles ?? []} primaryTargetId={footprint?.primaryTargetId ?? null}
        targetIds={[]} affectedIds={footprint?.targetIds ?? []} highlightedId={inspect}
        playback={!!frame} motionEvent={motion} resultFrame={frame ?? undefined} reducedMotion={playback.reducedMotion}
        onChooseTarget={() => {}} onInspect={id => setInspect(id === inspect ? null : id)} onHover={() => {}} />
    </div>
    <div className="home-tray ui-panel">
      <div className="home-prompt">
        <strong role="status">{prompt}</strong>
        {frame && <button className="ui-button ui-button--small" onClick={playback.skipPlayback}>Skip</button>}
      </div>
      <div className="home-choices">
        {takes.map(take => <button className="ui-button" key={take.moveId} disabled={!!frame}
          onFocus={() => setPreview(take)} onBlur={() => setPreview(null)}
          onMouseEnter={() => setPreview(take)} onMouseLeave={() => setPreview(null)}
          onClick={() => play(take)}>
          <span className="home-pattern" aria-hidden="true">{Array.from({ length: 12 }, (_, i) =>
            <i key={i} data-hit={take.positions.includes(i + 1)} />)}</span>
          <span>{take.name}<small>{take.label}</small></span>
        </button>)}
      </div>
    </div>
  </section>;
}

export function HomeStudy() {
  const signIn = useRef<HTMLDialogElement>(null);
  const openSignIn = () => signIn.current?.showModal();
  return <div className="home-study">
    <main>
      <div className="home-hero">
        <header>
          <h1>Pokestar<span aria-hidden="true">✦</span></h1>
          <p>Catch rare Pokémon and battle with all six at once!</p>
          <button className="ui-button ui-button--primary" onClick={openSignIn}>
            <img src={discord} alt="" width="24" />Sign in with Discord to play
          </button>
        </header>
        <TryTurn />
        <a className="home-more" href="#highlights">Explore Pokestar <Chevron /></a>
      </div>
      <HomeHighlights onSignIn={openSignIn} />
    </main>
    <footer>
      <span>Prefer the Discord bot?</span>
      <DiscordLink />
      <a href="https://top.gg/bot/1093411444877439066" target="_blank" rel="noopener noreferrer">Top.gg ↗</a>
      <a href={privacyHref} target="_blank" rel="noopener noreferrer">Privacy Policy ↗</a>
    </footer>
    <dialog className="ui-panel" ref={signIn} onClick={e => { if (e.target === e.currentTarget) signIn.current?.close(); }}>
      <form method="dialog">
        <h2>Sign in with Discord</h2>
        <p>This preview stops here. In the game, Discord would open to sign you in.</p>
        <button className="ui-button">Back to Pokestar</button>
      </form>
    </dialog>
  </div>;
}
