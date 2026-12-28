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
  tutorial?: TutorialCatalog;
  gifts?: GiftCatalog;
};

export type QuestClaim = { requestId: string; day: number; revision: number; target: QuestTarget | null };

export type QuestReceipt = { summary: string; rewards: RewardEntry[] };

export type TutorialStage = Pick<Quest, "id" | "name" | "icon" | "emoji" | "state" | "rewards">;
export type TutorialCatalog = { current: string; reminders: boolean; claimedCount: number; stages: TutorialStage[] };
export type TutorialClaim = { stage: string; requestId: string };

export type GiftCatalog = {
  resetAt: number;
  daily: { claimed: boolean; celebi: boolean; rewards: RewardEntry[] };
  levels: { level: number; available: number[]; claimed: number[]; rewards: RewardEntry[] };
};
export type GiftClaim = {
  kind: "daily" | "levels";
  requestId: string;
  day: number;
  levels: number[];
  celebi: boolean;
};
