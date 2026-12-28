import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RewardRows } from "./RewardList";
import type { RewardEntry } from "./RewardList";
import { useSiteSound } from "../settings/AudioSettings";

export type ToastNotice = { id: string } & (
  | { kind: "reward"; title: string; summary?: string; rewards: RewardEntry[] }
  | { kind: "levelUp"; name: string; fromLevel: number; toLevel: number; sprite?: string }
  | { kind: "error"; title: string }
);

export function useToastQueue() {
  const [notices, setNotices] = useState<ToastNotice[]>([]);
  const enqueue = useCallback((next: readonly ToastNotice[]) => {
    setNotices(current => [...current, ...next.filter(notice => !current.some(queued => queued.id === notice.id))]);
  }, []);
  const dismiss = useCallback((id: string) => setNotices(current => current.filter(notice => notice.id !== id)), []);
  return { notices, enqueue, dismiss };
}

const number = new Intl.NumberFormat();
const toastDuration = 3200;
const exitDuration = 180;

const titleOf = (notice: ToastNotice) => notice.kind === "levelUp" ? `${notice.name} leveled up!` : notice.title;

function Toast({ notice, dismiss }: { notice: ToastNotice; dismiss: (id: string) => void }) {
  const titleId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const toast = useRef<HTMLElement>(null);
  const playSound = useSiteSound();

  useEffect(() => {
    const { kind } = notice;
    if (kind === "error" || !playSound) return;
    // Cancel Strict Mode's probe before it can play the first toast twice.
    const timer = window.setTimeout(() => { void playSound(kind); }, 0);
    return () => window.clearTimeout(timer);
  }, [notice.id, notice.kind, playSound]);

  useEffect(() => {
    if (hovered || focused || leaving) return;
    const timeout = window.setTimeout(() => setLeaving(true), toastDuration);
    return () => window.clearTimeout(timeout);
  }, [hovered, focused, leaving]);

  useEffect(() => {
    if (!leaving) return;
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : exitDuration;
    const timeout = window.setTimeout(() => {
      if (toast.current?.contains(document.activeElement)) {
        const previous = returnFocus.current;
        if (previous?.isConnected && !previous.matches(":disabled")) previous.focus();
        else document.getElementById("site-content")?.focus();
      }
      dismiss(notice.id);
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [dismiss, leaving, notice.id]);

  return <aside className="site-toast" ref={toast} data-kind={notice.kind} data-leaving={leaving || undefined} aria-labelledby={titleId}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) returnFocus.current = event.relatedTarget as HTMLElement | null;
      setFocused(true);
    }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onKeyDown={event => { if (event.key === "Escape") setLeaving(true); }}>
    <header>
      <div className="site-toast-heading">
        {notice.kind === "levelUp" && notice.sprite && <img src={notice.sprite} alt="" />}
        <div><h2 id={titleId}>{titleOf(notice)}</h2>
          {notice.kind === "reward" && notice.summary && <p>{notice.summary}</p>}
          {notice.kind === "levelUp" && <p>Lv. {notice.fromLevel} → {notice.toLevel}</p>}
        </div>
      </div>
      <button type="button" className="ui-button" onClick={() => setLeaving(true)}
        aria-label={notice.kind === "reward" ? "Dismiss reward receipt" : "Dismiss notification"}>×</button>
    </header>
    {notice.kind === "reward" && <RewardRows rewards={notice.rewards} />}
  </aside>;
}

/** A single toast owns the viewport and reading time while later notices wait their turn. */
export function ToastFeed({ notices, dismiss }: {
  notices: readonly ToastNotice[]; dismiss: (id: string) => void;
}) {
  const notice = notices[0];
  let announcement = notice ? titleOf(notice) : "";
  if (notice?.kind === "reward") {
    const amounts = notice.rewards.map(reward =>
      `${number.format(reward.quantity)} ${reward.kind === "money" ? "Pokédollars" : reward.name}`).join(", ");
    announcement += `. ${amounts}.`;
  }
  if (notice?.kind === "levelUp") announcement += ` Level ${notice.toLevel}.`;

  return <>
    <span className="site-toast-live" role="status" aria-atomic="true">{announcement}</span>
    {notice && <Toast key={notice.id} notice={notice} dismiss={dismiss} />}
  </>;
}
