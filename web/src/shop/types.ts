import type { RewardEntry } from "../components/RewardList";
import type { TrainerProfile } from "../trainer/types";

type Offer = { id: string; name: string; version: string };
export type Supply = Offer & { kind: "supply"; price: number; limit: number; remaining: number } &
  ({ icon: string; owned: number } | { icons: string[] });
export type Benefit = { capacity: number } | { exp: number; evs: number[] };
export type Location = Offer & {
  kind: "location"; price: number | null; tier: number; maxTier: number;
  emoji: string | null; current: Benefit | null; next: Benefit | null;
};
export type ShopItem = Supply | Location;
export type ShopCatalog = {
  items: ShopItem[]; money: number; level: number; resetAt: number; hasCelebi: boolean;
  celebiLevel: number; unlimitedStorage: boolean;
};
export type ShopCommand = { itemId: string; quantity: number; version: string; requestId: string };
export type ShopResult = { catalog: ShopCatalog; rewards: RewardEntry[]; trainer: TrainerProfile };
