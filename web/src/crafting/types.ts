export type CraftItem = { id: string; name: string; icon: string | null };
export type CraftQuantity = 1 | 10;
export type CraftRecipe = CraftItem & {
  description: string;
  money: number;
  materials: (CraftItem & { amount: number })[];
  version: string;
};
export type CraftCatalog = {
  recipes: CraftRecipe[];
  owned: Record<string, number>;
  money: number;
};
export type CraftCommand = {
  itemId: string;
  version: string;
  quantity: CraftQuantity;
  requestId: string;
};
export type CraftResult = {
  item: CraftItem;
  quantity: number;
  owned: number;
  money: number;
  spent: { id: string; amount: number; remaining: number }[];
};
