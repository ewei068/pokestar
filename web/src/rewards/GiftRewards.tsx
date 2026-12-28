import { RewardList } from "../components/RewardList";
import type { GiftCatalog, GiftClaim } from "./types";
import type { useQuestRewards } from "./useQuestRewards";

function levelLabel(levels: number[]) {
  const first = levels[0];
  const last = levels[levels.length - 1];
  if (levels.length === 1) return `Level ${first}`;
  return `Levels ${last - first + 1 === levels.length ? `${first}–${last}` : levels.join(", ")}`;
}

export function GiftRewards({ gifts, claims, stale, reset }: {
  gifts: GiftCatalog;
  claims: ReturnType<typeof useQuestRewards>["giftClaims"];
  stale: boolean;
  reset: string;
}) {
  const { daily, levels } = gifts;
  const hasLevels = levels.available.length > 0;
  function action(kind: GiftClaim["kind"], ready: boolean) {
    const checking = claims.pending?.kind === kind;
    if (!ready && !checking) return null;
    const label = kind === "daily" ? "Claim daily gift" : "Claim level rewards";
    return <button type="button" className="primary-button"
      disabled={claims.busy || (!checking && (stale || Boolean(claims.pending)))}
      onClick={() => void claims.claim(kind)}>
      {checking ? claims.busy ? "Working…" : "Check result" : label}
    </button>;
  }

  return <div className="gift-grid">
    <section className="ui-panel gift-card" aria-label="Daily gift">
      <header className="ui-panel-heading gift-heading" data-celebi={daily.celebi}>
        {daily.celebi ? <img src={`${import.meta.env?.BASE_URL || "/"}images/quests/celebi.png`} alt="" /> :
          <span aria-hidden="true">🎁</span>}
        <div><h2>Daily gift</h2><p>{reset}</p></div>
        <span data-ready={!daily.claimed}>{daily.claimed ? "Claimed" : "Ready"}</span>
      </header>
      <div className="gift-body">
        {daily.celebi && !daily.claimed && <p className="gift-bonus">Celebi triples your money and shards!</p>}
        {daily.rewards.length > 0 && <RewardList label={daily.claimed ? "Claimed today" : "Today’s rewards"} rewards={daily.rewards} />}
        {action("daily", !daily.claimed)}
      </div>
    </section>
    <section className="ui-panel gift-card" aria-label="Trainer levels">
      <header className="ui-panel-heading gift-heading">
        <img src={`${import.meta.env?.BASE_URL || "/"}images/quests/red.png`} alt="" />
        <div><h2>Trainer levels</h2><p>Trainer level {levels.level}</p></div>
        {hasLevels ? <span data-ready="true">Ready</span> : levels.claimed.length > 0 && <span data-ready="false">Claimed</span>}
      </header>
      <div className="gift-body">
        {hasLevels ? <RewardList label={levelLabel(levels.available)} rewards={levels.rewards} /> :
          <p>{levels.level === 1 ? "Reach trainer level 2 to earn rewards." : "No level rewards to claim."}</p>}
        {action("levels", hasLevels)}
      </div>
    </section>
  </div>;
}
