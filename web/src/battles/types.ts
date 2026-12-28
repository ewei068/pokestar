import type { RewardEntry } from "../components/RewardList";

export type PokemonView = {
  id: string;
  speciesId: string;
  name: string;
  shiny: boolean;
  hp: number;
  maxHp: number;
  level: number;
  isFainted: boolean;
  combatReadiness: number;
  position: number;
  teamName: string;
  type1: string | number;
  type2?: string | number | null;
  status: { statusId?: string | null; turns?: number };
  effectIds: Record<string, { duration?: number }>;
  moveIds?: Record<string, { cooldown: number; disabledCounter: number }>;
  abilityId?: string;
  heldItemId?: string | null;
};

export type BattleView = {
  battleId: string;
  ended: boolean;
  winner: string | null;
  turn: number;
  activePokemonId: string | null;
  weather: { weatherId?: string | null; duration: number };
  teams: Record<string, { rows: number; cols: number; displayName?: string }>;
  pokemon: Record<string, PokemonView>;
};

export type BattleEvent = {
  type: string;
  sequence: number;
  action?: string;
  pokemonId?: string;
  sourcePokemonId?: string | null;
  targetPokemonId?: string;
  moveId?: string;
  moveType?: string | number;
  damageType?: string;
  targetPattern?: string;
  primaryTargetId?: string;
  targetIds?: string[];
  missedTargetIds?: string[];
  patternTiles?: BattleTile[];
  amount?: number;
  hp?: number;
  previousHp?: number;
  shield?: number;
  duration?: number;
  turn?: number;
  turns?: number;
  teamName?: string;
  position?: number;
  previousSpeciesId?: string;
  speciesId?: string;
  weatherId?: string | null;
  previousWeatherId?: string | null;
  combatReadiness?: number;
  previousCombatReadiness?: number;
  statusId?: string;
  effectId?: string;
  winner?: string | null;
};

export type BattleTile = { teamName: string; position: number };

export type TargetPreview = {
  primaryTargetPokemonId: string;
  targetPattern: string;
  random: boolean;
  patternTiles: BattleTile[];
  affectedPokemonIds: string[];
  emptyTileTargets: BattleTile[];
};

export type BattleAction = { action: "skipTurn" } | {
  action: "useMove";
  moveId: string;
  targetPokemonId: string;
};

export type BattleUpdate = {
  revision: number;
  action: BattleAction;
  events: BattleEvent[];
  log: string[];
  view?: BattleView;
};

export type BattleCompletionGrants = {
  rewards: RewardEntry[];
  levelUps: { id: string; name: string; speciesId: string; shiny: boolean; fromLevel: number; toLevel: number }[];
};

export type BattleResponse = {
  found: true;
  battleId: string;
  stateId: string;
  rulesetVersion: number;
  revision: number;
  status: string;
  completionStatus: string;
  completionGrants?: BattleCompletionGrants;
  mode: { type?: string };
  presentation?: { musicThemeId: string | null };
  myTeamNames: string[];
  isMyTurn: boolean;
  view: BattleView;
  availableActions: {
    canSkip: boolean;
    moves: { moveId: string; targetPokemonIds: string[]; targetPreviews?: TargetPreview[] }[];
  };
  updates: BattleUpdate[];
  accepted?: boolean;
  duplicate?: boolean;
  reason?: string;
};

/** The participant projection the screen needs; transport metadata stays in the session. */
export type BattleDisplay = Pick<BattleResponse,
  "battleId" | "rulesetVersion" | "revision" | "status" | "completionStatus" |
  "mode" | "presentation" | "myTeamNames" | "isMyTurn" | "view" | "availableActions">;

export type BattleSummary = {
  battleId: string;
  revision: number;
  mode: { type?: string; npcId?: string; difficulty?: string; dungeonId?: string; stage?: number };
  turn: number;
  updatedAt: string;
  expiresAt: string;
};

export type BattleCatalog = {
  rulesetVersion: number;
  species: Record<string, {
    name: string;
    type: (string | number)[];
    sprite: string;
    shinySprite: string;
  }>;
  moves: Record<string, {
    name: string;
    type: string | number;
    tier?: "Basic" | "Power" | "Ultimate";
    power?: number;
    accuracy?: number;
    cooldown?: number;
    damageType?: string;
    targetPattern?: string;
    description?: string;
  }>;
  effects: Record<string, { name?: string; description?: string; type?: string }>;
  types?: Record<number, { name: string }>;
  abilities: Record<string, { name?: string; description?: string }>;
  heldItems: Record<string, { name?: string; description?: string }>;
  statuses?: Record<string, { name: string; description: string }>;
};
