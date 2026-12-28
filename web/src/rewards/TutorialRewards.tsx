import { useEffect, useRef } from "react";
import { RewardList } from "../components/RewardList";
import { PageBack } from "../navigation/PageBack";
import { rewardsHref } from "../navigation/routes";
import { tutorialDestination, tutorialLessons } from "./tutorialLessons";
import type { TutorialCatalog, TutorialStage } from "./types";
import type { useQuestRewards } from "./useQuestRewards";

export function QuestArt({ quest }: { quest: Pick<TutorialStage, "icon" | "emoji"> }) {
  return quest.icon
    ? <img className="quest-art" src={`${import.meta.env.BASE_URL}images/${quest.icon}`} alt="" />
    : <span className="quest-art" aria-hidden="true">{quest.emoji || "◆"}</span>;
}

export function TutorialRewards({ tutorial, selectedId, claims, stale, skipped, resume }: {
  tutorial: TutorialCatalog; selectedId: string | null; claims: ReturnType<typeof useQuestRewards>["tutorial"];
  stale: boolean; skipped: boolean; resume: () => void;
}) {
  const url = new URL(window.location.href);
  const { current, claimedCount, stages } = tutorial;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const prior = useRef<string | null>(null);
  const selected = stages.find(stage => stage.id === selectedId);
  const stage = selected || stages.find(entry => entry.id === current);
  const lesson = stage && tutorialLessons[stage.id];
  const destination = tutorialDestination(lesson, url);
  const pending = claims.pending && stages.find(entry => entry.id === claims.pending?.stage);
  const rank = (entry: TutorialStage) => entry.id === current ? 0 : entry.state === "complete" ? 1 : 2;
  const ordered = [...stages].sort((a, b) => rank(a) - rank(b));
  const status = (entry: TutorialStage) =>
    entry.state === "fullyComplete" ? "Claimed" : entry.state === "complete" ? "Ready" :
      tutorialLessons[entry.id]?.command ? "Discord" : "In progress";

  useEffect(() => {
    if (selectedId !== prior.current && matchMedia("(max-width: 760px)").matches) {
      if (selectedId) heading.current?.focus();
      else list.current?.querySelector<HTMLElement>(`[data-quest-id="${CSS.escape(prior.current ?? "")}"]`)?.focus();
    }
    prior.current = selectedId;
  }, [selectedId]);

  return <>
    {skipped && <div className="tutorial-resume">
      <button type="button" className="ui-button" onClick={resume}>Resume guidance</button>
    </div>}
    <div className="quest-workspace" data-detail={Boolean(selected)}>
      <section className="ui-panel quest-catalog" aria-label="Tutorial lessons">
        <h2>Tutorial lessons</h2>
        {current === "completed" && <p>Tutorial complete! You can revisit lessons below.</p>}
        <ul className="quest-list" ref={list}>
          {ordered.map(entry => <li key={entry.id}>
            <a href={rewardsHref(url, "tutorial", entry.id)} data-quest-id={entry.id}
              aria-current={stage?.id === entry.id ? "true" : undefined}>
              <QuestArt quest={entry} />
              <span>{entry.name}{entry.id === current && <small>Current lesson</small>}</span>
              <span className="quest-row-status" data-state={entry.state}>{status(entry)}</span>
            </a>
          </li>)}
        </ul>
      </section>
      {stage && <section className="ui-panel quest-detail" aria-label="Tutorial lesson details">
        <PageBack className="quest-back" href={rewardsHref(url, "tutorial")} label="All lessons" />
        <header className="quest-identity">
          <QuestArt quest={stage} />
          <div><h2 ref={heading} tabIndex={-1}>{stage.name}</h2><p>{status(stage)}</p></div>
        </header>
        {lesson && <p className="quest-requirement">{lesson.text}</p>}
        {stage.id === "catchDarkrai" && <p>{Math.min(25, claimedCount)} / 25 tutorial rewards claimed</p>}
        <RewardList label={stage.state === "fullyComplete" ? "Claimed rewards" : "Rewards"} rewards={stage.rewards} />
        <div className="quest-actions">
          {pending && pending.id !== stage.id ?
            <a className="ui-button" href={rewardsHref(url, "tutorial", pending.id)}>Return to {pending.name}</a> :
            pending || stage.state === "complete" ? <button type="button" className="primary-button"
              disabled={claims.busy || (!pending && stale)}
              onClick={() => void claims.claim(stage.id)}>
              {claims.busy ? "Working…" : pending ? "Check result" : "Claim reward"}
            </button> : stage.state === "fullyComplete" ? <p>✓ Reward claimed</p> :
              destination && <a className="primary-button tutorial-go" href={destination.href}
                aria-label={destination.label} target={destination.external ? "_blank" : undefined}
                rel={destination.external ? "noopener noreferrer" : undefined}>Go{destination.external ? " ↗" : ""}</a>}
        </div>
      </section>}
    </div>
  </>;
}
