import type { RewardEntry } from "../components/RewardList";

export type QuestTarget = { id: string; type: "daily" | "achievement"; stage: number };

export type Quest = QuestTarget & {
  name: string;
  requirement: string;
  icon: string | null;
  emoji: string | null;
  target: number;
  progress: number;
  state: "incomplete" | "complete" | "fullyComplete";
  rewards: RewardEntry[];
};

export type QuestCatalog = {
  day: number;
  revision: number;
  daily: Quest[];
  achievements: Quest[];
  available: boolean;
};

export type QuestClaim = { requestId: string; day: number; revision: number; target: QuestTarget | null };

export type QuestReceipt = { summary: string; rewards: RewardEntry[] };
