export type RewardEntry =
  | { kind: "money"; quantity: number }
  | { kind?: "item"; name: string; quantity: number; icon: string | null };

const number = new Intl.NumberFormat("en-US");

function rewardIcon(icon: string) {
  const base = import.meta.env?.BASE_URL || "/";
  return `${base}images/${icon.includes("/") ? icon : `items/${icon}`}`;
}

/** The same list serves expected payouts and saved rewards. */
export function RewardList({ rewards, label, status }: {
  rewards: RewardEntry[]; label: string; status?: string;
}) {
  return <section className="reward-panel" aria-label={label}>
    <header><h3>{label}</h3>{status && <small>{status}</small>}</header>
    <RewardRows rewards={rewards} />
  </section>;
}

export function RewardRows({ rewards }: { rewards: readonly RewardEntry[] }) {
  if (!rewards.length) return null;
  return <ul className="reward-list">{rewards.map((reward, index) => (
    <li className="reward-row" key={index}>
      {reward.kind === "money" ? <span className="reward-icon" aria-hidden="true">₽</span>
        : reward.icon ? <img className="reward-icon" src={rewardIcon(reward.icon)} alt="" />
          : <span className="reward-icon" aria-hidden="true">◆</span>}
      <span>{number.format(reward.quantity)}</span>
      <span>{reward.kind === "money" ? "Money" : reward.name}</span>
    </li>
  ))}</ul>;
}
