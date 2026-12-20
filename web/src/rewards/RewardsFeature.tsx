import { useEffect, useRef, useState } from "react";
import { RewardList } from "../components/RewardList";
import { PageBack } from "../navigation/PageBack";
import { readRewardsRoute, rewardsHref } from "../navigation/routes";
import type { Quest } from "./types";
import type { useQuestRewards } from "./useQuestRewards";

const format = new Intl.NumberFormat().format;
const counts = (quest: Quest) => `${format(quest.progress)} / ${format(quest.target)}`;

function QuestArt({ quest }: { quest: Quest }) {
  return quest.icon
    ? <img className="quest-art" src={`${import.meta.env.BASE_URL}images/${quest.icon}`} alt="" />
    : <span className="quest-art" aria-hidden="true">{quest.emoji || "◆"}</span>;
}

const readLocation = () => readRewardsRoute(new URL(window.location.href));

export function RewardsFeature({ rewards }: { rewards: ReturnType<typeof useQuestRewards> }) {
  const { catalog, pending, busy, message, claim } = rewards;
  const [route, setRoute] = useState(readLocation);
  const heading = useRef<HTMLHeadingElement>(null);
  const rowList = useRef<HTMLUListElement>(null);
  const previous = useRef(route);

  useEffect(() => {
    const sync = () => setRoute(readLocation());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  const quests = catalog.data?.[route.view];
  const selected = quests?.find(quest => quest.id === route.questId);
  const quest = selected || quests?.[0];
  useEffect(() => {
    const previousId = previous.current.questId;
    if (matchMedia("(max-width: 760px)").matches) {
      if (selected && selected.id !== previousId) heading.current?.focus();
      if (!selected && !route.questId && previousId) {
        rowList.current?.querySelector<HTMLAnchorElement>(`[data-quest-id="${CSS.escape(previousId)}"]`)?.focus();
      }
    }
    previous.current = route;
  }, [selected?.id, route]);

  const url = new URL(window.location.href);
  const disabled = busy || catalog.isRefetchError;
  const claimLabel = busy ? "Working…" : pending ? "Check result" : "Claim all";
  const viewLabel = route.view === "daily" ? "Daily quests" : "Achievements";

  return <main className="page-shell quests-page">
    <div className="quests-heading">
      <h1>Rewards</h1>
      <button type="button" className="primary-button"
        disabled={busy || (!pending && (catalog.isRefetchError || !catalog.data?.available))}
        onClick={() => void claim(null)}>{claimLabel}</button>
    </div>
    <nav className="quest-tabs" aria-label="Rewards views">
      <a className="ui-button" href={rewardsHref(url, "daily")}
        aria-current={route.view === "daily" ? "page" : undefined}>Daily quests</a>
      <a className="ui-button" href={rewardsHref(url, "achievements")}
        aria-current={route.view === "achievements" ? "page" : undefined}>Achievements</a>
    </nav>
    <p className="quest-feedback" role="status">{message ||
      (pending && !busy ? "Check the result of your last claim." : "")}</p>
    {catalog.isError && <div className="quest-load-error">
      <p>Couldn't {catalog.data ? "refresh" : "load"} quest progress.</p>
      <button type="button" className="ui-button" onClick={() => void catalog.refetch()}>Retry</button>
    </div>}
    {!quests && catalog.isPending && <p role="status">Loading quests…</p>}
    {quests && <div className="quest-workspace" data-detail={Boolean(selected)}>
      <section className="ui-panel quest-catalog" aria-label={viewLabel}>
        <h2>{viewLabel}</h2>
        <p>{route.view === "daily" ? "Resets at 00:00 UTC" : "Progress carries across stages"}</p>
        <ul className="quest-list" ref={rowList}>{quests.map(entry =>
          <li key={entry.id}><a href={rewardsHref(url, route.view, entry.id)} data-quest-id={entry.id}
            aria-current={quest?.id === entry.id ? "true" : undefined}>
            <QuestArt quest={entry} />
            <span>{entry.name}{entry.type === "achievement" && <small>Stage {entry.stage + 1}</small>}</span>
            <span className="quest-row-status" data-state={entry.state}>
              {entry.state === "fullyComplete" ? "Claimed" : entry.state === "complete" ? "Ready" : counts(entry)}
            </span>
          </a></li>)}
        </ul>
      </section>
      {quest && <section className="ui-panel quest-detail" aria-label="Quest details">
        <PageBack className="quest-back" href={rewardsHref(url, route.view)} label="All quests" />
        <header className="quest-identity">
          <QuestArt quest={quest} />
          <div><h2 ref={heading} tabIndex={-1}>{quest.name}</h2>
            <p>{quest.type === "achievement" ? `Stage ${quest.stage + 1}` : "Daily quest"}</p>
          </div>
        </header>
        <p className="quest-requirement">{quest.requirement}</p>
        <div className="quest-progress"><span>Progress</span><strong>{counts(quest)}</strong></div>
        <progress aria-label="Quest progress" value={Math.min(quest.progress, quest.target)} max={quest.target} />
        <RewardList label={quest.state === "fullyComplete" ? "Claimed rewards" : "Rewards"} rewards={quest.rewards} />
        <div className="quest-actions">
          {quest.state === "fullyComplete" ? <p>✓ Reward claimed</p> :
            <button type="button" className="primary-button"
              disabled={disabled || Boolean(pending) || quest.state !== "complete"}
              onClick={() => void claim({ id: quest.id, type: quest.type, stage: quest.stage })}>Claim reward</button>}
        </div>
      </section>}
    </div>}
  </main>;
}
