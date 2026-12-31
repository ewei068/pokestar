import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { baseCatalog } from "../../battles/dev/baseBattleFixture";
import "./home-highlights.css";

const asset = (path: string) => import.meta.env.BASE_URL + "images/" + path + ".png";
const discord = new URL("../../navigation/discord.svg", import.meta.url).href;

// Short, silent illustrations. Only the sprites and item icons are shared with gameplay.
function CatchReel() {
  return <div className="trail-reel">
    <div>{["448", "131", "407", "197", "94", "350", "149", "248"].map(id =>
      <img key={id} src={baseCatalog.species[id].sprite} alt="" loading="lazy"
        onError={event => { if (!event.currentTarget.src.endsWith("poke-ball.png")) event.currentTarget.src = asset("items/poke-ball"); }} />)}
    </div>
  </div>;
}

function Forge() {
  return <>
    <div className="trail-shards">
      {Array.from({ length: 6 }, (_, i) => <span key={i} style={{ rotate: i * 60 + "deg" }}>
        <img src={asset("items/willpower-shard")} alt="" loading="lazy" /></span>)}
    </div>
    <img className="trail-bracer" src={asset("equipment/power-bracer")} alt="" loading="lazy" />
    <div className="trail-gauge">{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</div>
  </>;
}

function Tower() {
  return <>
    <svg className="trail-tower" viewBox="0 0 100 100" shapeRendering="crispEdges">
      <path fill="#39325e" d="M15 98V60h16V25h38v35h16v38z" />
      <path fill="#827aa5" d="M18 98V58h14v40zm64 0V58H68v40zM34 98V24h32v74z" />
      <path fill="#bfbad8" d="M36 98V24h4v74zm24 0V24h4v74zM20 98V58h4v40zm60 0V58h-4v40z" />
      {[0, 1, 2, 3, 4].map(floor => <g key={floor} transform={"translate(0 " + (78 - floor * 15) + ")"}>
        <path fill="#3c3865" d="M29 3h42v6H29zM43 9h14v8H43z"/>
        <path fill="#7dbaeb" d="M29 1h42v3H29z" />
        <path className="trail-light" style={{ animationDelay: "calc(var(--phase) - " + (4 - floor) * .3 + "s)" }} fill="#ffe491" d="M44 10h4v5h-4zm8 0h4v5h-4z"/>
      </g>)}
      <path fill="#38598d" d="M12 60v-5h3v-4h3v-4h3v-5h4v5h3v4h3v4h3v5zm54 0v-5h3v-4h3v-4h3v-5h4v5h3v4h3v4h3v5zM28 19v-6h6V9h7V5h18v4h7v4h6v6z" />
      <path fill="#ffe096" d="M12 59h22v3H12zm54 0h22v3H66zM28 17h44v3H28z" />
    </svg>
    <img className="trail-prize" src={asset("items/master-ball")} alt="" loading="lazy" />
  </>;
}

const moments = [
  { id: "catch", title: "Catch rare Pokémon", scene: CatchReel, outcome: "Epic · Dragonite",
    text: "Throw a Poké Ball and see who joins your team. You might even find a Shiny!" },
  { id: "forge", title: "Upgrade equipment", scene: Forge, outcome: "Power Bracer · Lv. 10",
    text: "Spend Willpower Shards on a Power Bracer to boost your Pokémon’s Attack." },
  { id: "climb", title: "Climb the Battle Tower", scene: Tower, outcome: "Floor 5 cleared!",
    text: "Beat Palmer on the fifth floor to earn a Masterball. Think you can clear all 20?" },
];

export function HomeHighlights({ onSignIn }: { onSignIn: () => void }) {
  const section = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const root = section.current!;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const showing = entry.intersectionRatio >= .01;
        if (entry.target === root) setVisible(showing);
        else entry.target.toggleAttribute("data-offscreen", !showing);
      }
    }, { threshold: .01 });
    observer.observe(root);
    root.querySelectorAll(".trail-scene").forEach(scene => observer.observe(scene));
    return () => observer.disconnect();
  }, []);
  return <section className="home-highlights" id="highlights" ref={section} aria-labelledby="trail-title"
    data-paused={paused || !visible}>
    <h2 id="trail-title">Beyond the battlefield</h2>
    <button type="button" className="trail-toggle ui-button" onClick={() => setPaused(!paused)}>
      <span aria-hidden="true">{paused ? "▶" : "Ⅱ"}</span>{paused ? "Play animations" : "Pause animations"}
    </button>
    <div className="trail-stops">
      {moments.map(({ id, scene: Scene, outcome, title, text }) => <div className={"trail-stop trail-" + id} key={id}>
        <div className="trail-scene" aria-hidden="true">
          <div className="trail-stage">
            <div className="trail-burst" />
            <Scene />
            <div className="trail-stars">{Array.from({ length: 10 }, (_, i) =>
              <i key={i} style={{ "--angle": i * 36 + "deg" } as CSSProperties}>✦</i>)}</div>
          </div>
          <b className="trail-outcome">{outcome}</b>
        </div>
        <div><h3>{title}</h3><p>{text}</p></div>
      </div>)}
    </div>
    <button type="button" className="trail-login ui-button ui-button--primary" onClick={onSignIn}>
      <img src={discord} alt="" width="24" />Sign in with Discord to play
    </button>
  </section>;
}
