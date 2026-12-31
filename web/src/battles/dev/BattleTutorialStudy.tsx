import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SiteShell } from "../../navigation/SiteShell";
import { BattleScreen } from "../BattleScreen";
import { useBattlePlayback } from "../useBattlePlayback";
import type { BattleSession } from "../useBattleSession";
import { makeBattleStory } from "./battleStories";
import "./battle-tutorial-study.css";

const seenKey = "pokestar:study:battle-tutorial:seen";
const scenarios = { ready: "Your turn", waiting: "Opponent’s turn", completed: "Battle over" };
type Scenario = keyof typeof scenarios;
type Step = "team" | "opponent" | "moves" | "inspect" | "target";
const anchors: Record<Step, string> = {
  team: ".arena-team.is-own", opponent: ".arena-team.is-enemy", moves: ".arena-move-grid",
  inspect: ".arena-inspector", target: ".arena-board",
};

function firstVisit() {
  try { return !localStorage.getItem(seenKey); } catch { return true; }
}

function BattleTip({ step, actor, move, onNext, onSkip }: {
  step: Step; actor: string; move: string; onNext: () => void; onSkip: () => void;
}) {
  const tip = useRef<HTMLElement>(null);
  const id = useId();
  const shown = useRef(false);
  const keyboard = useRef(false);
  const [collapsed, setCollapsed] = useState(false);
  const advance = step === "team" || step === "opponent" || step === "inspect";
  const copy = {
    team: ["Your team", `It’s ${actor}’s turn.`],
    opponent: ["Your opponent", "Select one to inspect it."],
    moves: [collapsed ? "Expand battle actions" : "Choose a move", collapsed ? "Open the tray to see your moves." : `Pick a move for ${actor}.`],
    inspect: [`Inspect ${move}`, "Check its power and accuracy here. Some moves hit one Pokémon, while others affect a whole area."],
    target: ["Choose a target", "Select a highlighted Pokémon."],
  }[step];

  useLayoutEffect(() => {
    const panel = tip.current!;
    const commands = document.querySelector<HTMLElement>(".arena-commands")!;
    const anchor = document.querySelector<HTMLElement>(anchors[step])!;
    const nav = document.querySelector<HTMLElement>(".system-bar")!;
    const title = document.querySelector<HTMLElement>(".arena-title")!;
    let highlighted: HTMLElement | null = null;
    let frame = 0;
    const place = (align: boolean) => {
      const shut = step === "moves" && !anchor.getClientRects().length;
      setCollapsed(shut);
      const target = shut ? commands.querySelector<HTMLElement>(".arena-collapse")! : anchor;
      if (highlighted !== target) {
        highlighted?.removeAttribute("data-tutorial-highlight");
        highlighted?.removeAttribute("aria-describedby");
        highlighted = target;
        target.setAttribute("data-tutorial-highlight", "");
        target.setAttribute("aria-describedby", id);
      }
      const visual = window.visualViewport;
      const left = visual?.offsetLeft ?? 0;
      const top = (visual?.offsetTop ?? 0) + 8;
      const right = left + (visual?.width ?? innerWidth);
      const bottom = (visual?.offsetTop ?? 0) + (visual?.height ?? innerHeight);
      const tray = commands.getBoundingClientRect();
      const fixed = getComputedStyle(commands).position === "fixed";
      const floor = Math.min(bottom, getComputedStyle(nav).position === "fixed" ? nav.getBoundingClientRect().top : bottom,
        fixed && step !== "moves" ? tray.top : bottom) - 8;
      const gap = 15;
      panel.style.visibility = "hidden";
      const width = panel.offsetWidth, height = panel.offsetHeight;
      let rect = target.getBoundingClientRect();
      const self = step === "target" && !!anchor.querySelector(".is-own .is-targetable");
      const inspectBelow = step === "inspect" && !fixed;
      const below = inspectBelow || fixed && (step === "opponent" || self);
      const side = below ? "below" : "above";
      const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
      if (align && !(fixed && step === "moves")) {
        const reserve = height + gap + (step === "moves" ? rect.top - tray.top : 0);
        const start = top + (below ? 0 : reserve);
        const end = floor - (below ? reserve : 0);
        // Anchor the nearest legal team when the full field is taller than the viewport.
        const y = rect.height <= end - start ? clamp(rect.top, start, end - rect.height) :
          below ? end - rect.height : start;
        window.scrollBy({ top: rect.top - y, behavior: "instant" });
        rect = target.getBoundingClientRect();
      }
      const cx = rect.left + rect.width / 2;
      const line = title.getBoundingClientRect();
      const x = width <= line.width ? clamp(cx - width / 2, line.left, line.right - width) :
        clamp(cx - width / 2, left + 8, right - width - 8);
      const y = below ? rect.bottom + gap : (step === "moves" ? commands.getBoundingClientRect().top : rect.top) - height - gap;
      const arrow = clamp(cx - x, 14, width - 14);
      panel.dataset.side = side;
      panel.style.left = `${x}px`;
      panel.style.top = `${y}px`;
      panel.style.setProperty("--tutorial-tip", `${arrow}px`);
      const visible = rect.bottom > top && rect.top < floor && y >= top - 1 && y + height <= floor + 1;
      // Keep the battle heading from peeking out behind a pointer in the title strip.
      for (const item of title.children) {
        const bounds = item.getBoundingClientRect();
        const overlap = bounds.right > x && bounds.left < x + width && bounds.bottom > y && bounds.top < y + height;
        item.toggleAttribute("data-study-covered", visible && overlap);
      }
      if (visible && !document.hidden) {
        panel.style.visibility = "visible";
        if (!shown.current) {
          shown.current = true;
          try { localStorage.setItem(seenKey, "1"); } catch { /* Keep this visit in memory. */ }
        }
      }
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(false));
    };
    const align = () => place(true);
    const resize = new ResizeObserver(align);
    [anchor, panel, commands].forEach(element => resize.observe(element));
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", align);
    window.addEventListener("resize", align);
    document.addEventListener("visibilitychange", align);
    align();
    const focus = step === "moves" ? commands.querySelector<HTMLElement>(".arena-move:not(:disabled), .arena-collapse[aria-expanded=false]") :
      step === "target" ? anchor.querySelector<HTMLElement>(".is-targetable") :
        panel.querySelector<HTMLElement>(".ui-button--primary");
    if (advance || keyboard.current) {
      focus?.focus({ preventScroll: true });
    }
    return () => {
      highlighted?.removeAttribute("data-tutorial-highlight");
      highlighted?.removeAttribute("aria-describedby");
      for (const item of title.children) item.removeAttribute("data-study-covered");
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", align);
      window.removeEventListener("resize", align);
      document.removeEventListener("visibilitychange", align);
    };
  }, [step, id, advance]);

  return <aside className="ui-panel tutorial-pointer battle-tip" ref={tip} data-step={step} aria-label="Battle tutorial">
    <div id={id} aria-live="polite" aria-atomic="true"><strong>{copy[0]}</strong><p>{copy[1]}</p></div>
    <div className="tutorial-buttons">
      <button type="button" className="ui-button" onClick={onSkip}>Skip</button>
      {advance && <button type="button" className="ui-button ui-button--primary" onClick={event => { keyboard.current = event.detail === 0; onNext(); }}>Next</button>}
    </div>
  </aside>;
}

export function BattleTutorialStudy() {
  const initial = new URLSearchParams(location.search).get("turn");
  const [scenario, setScenario] = useState<Scenario>(initial === "waiting" || initial === "completed" ? initial : "ready");
  const [iteration, setIteration] = useState(0);
  const [step, setStep] = useState<Step | null>(() => firstVisit() ? "team" : null);
  const [selectedMoveId, select] = useState<string | null>(null);
  const [inspectedPokemonId, inspect] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { battle, catalog, history } = useMemo(() => makeBattleStory(scenario), [scenario]);
  const playback = useBattlePlayback(catalog);
  const active = battle.view.pokemon[battle.view.activePokemonId ?? ""];
  const eligible = battle.isMyTurn && battle.status === "active" && battle.availableActions.moves.length > 0;
  function reset(next: Scenario, replay: boolean) {
    if (replay) {
      try { localStorage.removeItem(seenKey); } catch { /* Replay also works without storage. */ }
      setStep("team");
    } else if (eligible) setStep(null);
    setScenario(next);
    setIteration(value => value + 1);
    inspect(null);
    select(null);
    setNotice(null);
    const url = new URL(location.href);
    url.searchParams.set("turn", next);
    window.history.replaceState(null, "", url);
    window.scrollTo(0, 0);
  }
  const session: BattleSession = {
    battle, selectedMoveId, inspectedPokemonId, loading: false, busy: false, error: null, notice,
    playing: playback.playing, waitingForArt: playback.waitingForArt, reducedMotion: playback.reducedMotion,
    skipPlayback: playback.skipPlayback, skipTurn() {}, refresh: async () => {},
    history: history.map((text, index) => ({ id: String(index), revision: battle.revision, turn: battle.view.turn, text })),
    selectMove(id) {
      select(id);
      setNotice(null);
      if (step) setStep(id ? "inspect" : "moves");
    },
    inspectPokemon(id) {
      inspect(id);
      if (step && selectedMoveId && typeof id === "string") {
        const choice = battle.availableActions.moves.find(option => option.moveId === selectedMoveId);
        setStep(choice?.targetPokemonIds.includes(id) ? null : "target");
      }
    },
    targetPokemon(id) {
      setStep(null);
      setNotice(`Preview · ${catalog.moves[selectedMoveId!].name} on ${battle.view.pokemon[id].name}`);
      select(null);
    },
  };
  return <div className="battle-tutorial-study">
    <SiteShell resources={<div className="trainer-resources battle-study-tools">
      <span>Study</span>
      <select aria-label="Battle state" value={scenario} onChange={event => reset(event.target.value as Scenario, false)}>
        {Object.entries(scenarios).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
      <button type="button" className="ui-button ui-button--small" onClick={() => reset(scenario, true)}>Replay tutorial</button>
    </div>}>
      <BattleScreen key={iteration} catalog={catalog} session={session} />
      {step && eligible && <BattleTip key={iteration} step={step} actor={active.name} move={catalog.moves[selectedMoveId ?? ""]?.name ?? ""}
        onSkip={() => setStep(null)}
        onNext={() => setStep(step === "team" ? "opponent" : step === "opponent" ? "moves" : "target")} />}
    </SiteShell>
  </div>;
}
