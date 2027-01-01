import { useEffect, useId, useRef, useState } from "react";
import { OverlayDialog } from "../components/OverlayDialog";
import { TutorialCallout } from "../components/TutorialCallout";
import { visibleBounds } from "../components/viewport";
import type { SiteRoute } from "../navigation/routes";
import { tutorialLessons } from "./tutorialLessons";
import type { TutorialCatalog } from "./types";

export function useTutorialGuidance(userId: string, tutorial: TutorialCatalog | undefined) {
  const storageKey = `pokestar:tutorial-skip:${userId}`;
  const [skipped, setSkipped] = useState(() => {
    try { return localStorage.getItem(storageKey) === "true"; } catch { return false; }
  });
  const [dismissed, setDismissed] = useState<string | null>(null);
  const current = tutorial?.stages.find(stage => stage.id === tutorial.current);
  const cue = tutorial?.reminders && !skipped && current?.id !== dismissed ? current : undefined;
  function setSkip(skip: boolean) {
    setSkipped(skip);
    setDismissed(null);
    try { localStorage.setItem(storageKey, String(skip)); } catch { /* The current visit keeps the preference. */ }
  }
  return { cue, skipped: skipped || (Boolean(current) && dismissed === current?.id),
    skip: () => setSkip(true), resume: () => setSkip(false),
    dismiss: () => setDismissed(current?.id ?? null) };
}

export function TutorialPointer({ route, guidance }: {
  route: SiteRoute; guidance: ReturnType<typeof useTutorialGuidance>;
}) {
  const { cue } = guidance;
  const lesson = cue && tutorialLessons[cue.id];
  const review = cue?.state === "complete" || !lesson?.page;
  const page = review ? "rewards" : lesson?.page;
  const active = Boolean(cue && cue.state !== "fullyComplete" && route.page !== "rewards" &&
    !route.battleId && (route.page === "play" || route.page === lesson?.page));
  const id = useId();
  const panel = useRef<HTMLElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const overlay = panel.current;
    if (!active || !overlay) return;
    const shell = document.querySelector(".app");
    const nav = document.querySelector<HTMLElement>(".system-bar");
    let target: HTMLElement | null = null;
    let frame = 0;
    function clearTarget() {
      target?.removeAttribute("data-tutorial-highlight");
      const descriptions = target?.getAttribute("aria-describedby")?.split(/\s+/);
      if (!target || !descriptions?.includes(id)) return;
      const remaining = descriptions.filter(description => description !== id);
      if (remaining.length) target.setAttribute("aria-describedby", remaining.join(" "));
      else target.removeAttribute("aria-describedby");
    }
    function update() {
      if (!overlay) return;
      clearTarget();
      const selector = route.page === page && lesson?.anchor ?
        `[data-tutorial-anchor="${lesson.anchor}"]:not(:disabled)` :
        `[data-tutorial-nav="${page}"]`;
      target = document.querySelector<HTMLElement>(selector);
      if (!target && cue?.id === "buildParty" && route.page === "pokemon") {
        target = document.querySelector<HTMLElement>('[data-tutorial-anchor="party-presets"]:not(:disabled)');
      }
      targetRef.current = target;
      if (!target || !target.getClientRects().length || document.querySelector("dialog[open]:not(.tutorial-skip-dialog)")) {
        overlay.hidden = true;
        return;
      }
      const rect = target.getBoundingClientRect();
      const { left, top, right, bottom } = visibleBounds();
      const inNav = Boolean(target.closest(".system-bar"));
      const floor = !inNav && nav && getComputedStyle(nav).position === "fixed" ?
        Math.min(bottom, nav.getBoundingClientRect().top) : bottom;
      const edge = 12;
      const gap = 14;
      overlay.hidden = false;
      const { offsetWidth: width, offsetHeight: height } = overlay;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const above = rect.top - gap - edge - top;
      const below = floor - rect.bottom - gap - edge;
      const fitsRight = target.hasAttribute("data-tutorial-nav") && rect.right + gap + width + edge <= right;
      if (rect.top < top || rect.bottom > floor || rect.left < left || rect.right > right ||
        (!fitsRight && Math.max(above, below) < height) || height > floor - top - 2 * edge) {
        overlay.hidden = true;
        return;
      }
      const fitsAbove = above >= height && (below < height || target.hasAttribute("data-tutorial-nav"));
      const side = fitsRight ? "right" : fitsAbove ? "above" : "below";
      const x = fitsRight ? rect.right + gap : Math.max(left + edge, Math.min(centerX - width / 2, right - width - edge));
      const y = fitsRight ? Math.max(top + edge, Math.min(centerY - height / 2, floor - height - edge)) :
        fitsAbove ? rect.top - gap - height : rect.bottom + gap;
      overlay.dataset.side = side;
      overlay.style.left = `${x}px`;
      overlay.style.top = `${y}px`;
      overlay.style.setProperty("--tutorial-tip", `${Math.max(edge, Math.min(
        fitsRight ? centerY - y : centerX - x, (fitsRight ? height : width) - edge,
      ))}px`);
      target.setAttribute("data-tutorial-highlight", "");
      const describedBy = target.getAttribute("aria-describedby");
      target.setAttribute("aria-describedby", describedBy ? `${describedBy} ${id}` : id);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    const observer = new MutationObserver(records => {
      if (records.some(record => !overlay.contains(record.target))) schedule();
    });
    if (shell) observer.observe(shell, { childList: true, subtree: true, attributes: true,
      attributeFilter: ["disabled", "class", "hidden", "open", "data-tutorial-anchor"] });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    if (shell) resize?.observe(shell);
    resize?.observe(overlay);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    schedule();
    return () => {
      clearTarget();
      targetRef.current = null;
      observer.disconnect();
      resize?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [active, id, route, page, lesson, cue?.id]);

  if (!active || !cue) return null;
  function hide(skip: boolean) {
    const target = targetRef.current;
    if (skip) requestAnimationFrame(() => target?.focus({ preventScroll: true }));
    else target?.focus({ preventScroll: true });
    if (skip) guidance.skip();
    else guidance.dismiss();
    setConfirm(false);
  }
  const copy = cue.id === "welcome" ? "Open Rewards for 10 extra Poké Balls." :
    cue.state === "complete" ? "Claim your tutorial reward in Rewards." :
    lesson?.text || "Open Rewards to see this lesson.";
  return <><TutorialCallout panel={panel} label="Tutorial guidance" title={cue.name} text={copy} id={id}>
      <button className="ui-button" type="button" onClick={() => hide(false)}>Dismiss</button>
      <button className="ui-button" type="button" onClick={() => setConfirm(true)}>Skip</button>
  </TutorialCallout>
  {confirm && <OverlayDialog label="Skip tutorial guidance?" className="ui-panel tutorial-skip-dialog" onDismiss={() => setConfirm(false)}>
    <h2>Skip tutorial guidance?</h2>
    <p>We’ll stop showing pointers. You can still earn and claim tutorial rewards in Rewards → Tutorial, where you can also resume guidance.</p>
    <div className="tutorial-buttons">
      <button className="ui-button" type="button" onClick={() => setConfirm(false)}>Cancel</button>
      <button className="primary-button" type="button" onClick={() => hide(true)}>Skip</button>
    </div>
  </OverlayDialog>}</>;
}
