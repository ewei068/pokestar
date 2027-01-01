import { useId, useLayoutEffect, useRef, useState } from "react";
import { TutorialCallout } from "../components/TutorialCallout";
import { pageScroller, visibleBounds } from "../components/viewport";
import type { Step } from "./useBattleTutorial";
import "./battle-tutorial.css";

const anchors: Record<Step, string> = {
  team: ".arena-team.is-own", opponent: ".arena-team.is-enemy", moves: ".arena-move-grid",
  inspect: ".arena-inspector", target: ".arena-board",
};

export function BattleTip({ step, actor, move, onNext, onSkip, markSeen }: {
  step: Step; actor: string; move: string; onNext: () => void; onSkip: () => void; markSeen: () => void;
}) {
  const tip = useRef<HTMLElement>(null);
  const id = useId();
  const keyboard = useRef(false);
  const [collapsed, setCollapsed] = useState(false);
  const advance = step === "team" || step === "opponent" || step === "inspect";
  const copy = {
    team: ["Your team", `It’s ${actor}’s turn.`],
    opponent: ["Your opponent", "Select a Pokémon to inspect it."],
    moves: [collapsed ? "Expand battle actions" : "Choose a move", collapsed ? "Open the tray to see your moves." : `Pick a move for ${actor}.`],
    inspect: ["Inspect panel", `See details about Pokémon and moves here. For ${move}, check its power, accuracy and effects.`],
    target: ["Choose a target", "Select a highlighted Pokémon. Moves vary in who they can target and how much area they cover."],
  }[step];

  useLayoutEffect(() => {
    const panel = tip.current!;
    const surface = panel.closest(".battle-surface")!;
    const commands = surface.querySelector<HTMLElement>(".arena-commands")!;
    const anchor = surface.querySelector<HTMLElement>(anchors[step])!;
    const nav = document.querySelector<HTMLElement>(".system-bar");
    const title = surface.querySelector<HTMLElement>(".arena-title")!;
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
        target.setAttribute("aria-describedby", id);
      }
      const { left, top: visibleTop, right, bottom } = visibleBounds();
      const top = visibleTop + 8;
      const tray = commands.getBoundingClientRect();
      const fixed = getComputedStyle(commands).position === "fixed";
      const floor = Math.min(bottom, nav && getComputedStyle(nav).position !== "static" ? nav.getBoundingClientRect().top : bottom,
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
        pageScroller().scrollBy({ top: rect.top - y, behavior: "instant" });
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
      const visible = !document.hidden && rect.bottom > top && rect.top < floor &&
        y >= top - 1 && y + height <= floor + 1;
      target.toggleAttribute("data-tutorial-highlight", visible);
      // Keep the battle heading from peeking out behind a pointer in the title strip.
      for (const item of title.children) {
        const bounds = item.getBoundingClientRect();
        const overlap = bounds.right > x && bounds.left < x + width && bounds.bottom > y && bounds.top < y + height;
        item.toggleAttribute("data-tutorial-covered", visible && overlap);
      }
      if (visible) {
        panel.style.visibility = "visible";
        markSeen();
      }
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => place(false));
    };
    const align = () => place(true);
    let layoutWidth = innerWidth;
    const onResize = () => {
      // A height-only change during a scroll should not scroll the player back.
      if (innerWidth === layoutWidth && getComputedStyle(commands).position === "fixed") {
        update();
      } else {
        layoutWidth = innerWidth;
        align();
      }
    };
    const resize = new ResizeObserver(align);
    [anchor, panel, commands].forEach(element => resize.observe(element));
    window.addEventListener("scroll", update, true);
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", onResize);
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
      for (const item of title.children) item.removeAttribute("data-tutorial-covered");
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update, true);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", align);
    };
  }, [step, id, advance, markSeen]);

  return <TutorialCallout panel={tip} label="Battle tutorial" title={copy[0]} text={copy[1]} id={id} step={step}>
    <button type="button" className="ui-button" onClick={onSkip}>Skip</button>
    {advance && <button type="button" className="ui-button ui-button--primary" onClick={event => {
      keyboard.current = event.detail === 0;
      onNext();
    }}>Next</button>}
  </TutorialCallout>;
}
