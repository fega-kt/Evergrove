export const PlotState = {
  WEEDS: 'WEEDS',
  EMPTY: 'EMPTY',
  GROWING: 'GROWING',
} as const;
export type PlotState = (typeof PlotState)[keyof typeof PlotState];

export const ItemCategory = {
  SEED: 'SEED',
  CROP: 'CROP',
  MATERIAL: 'MATERIAL',
  DECORATION: 'DECORATION',
  TOOL: 'TOOL',
} as const;
export type ItemCategory = (typeof ItemCategory)[keyof typeof ItemCategory];

export const GameplayEventType = {
  CLEAR_PLOT: 'CLEAR_PLOT',
  PLANT: 'PLANT',
  HARVEST: 'HARVEST',
  SELL: 'SELL',
  BUY: 'BUY',
  COLLECT: 'COLLECT',
  REPAIR: 'REPAIR',
  TALK_NPC: 'TALK_NPC',
  CRAFT: 'CRAFT',
} as const;
export type GameplayEventType =
  (typeof GameplayEventType)[keyof typeof GameplayEventType];

export const QuestStatus = {
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CLAIMED: 'CLAIMED',
} as const;
export type QuestStatus = (typeof QuestStatus)[keyof typeof QuestStatus];

export const QuestType = {
  STORY: 'STORY',
  SIDE: 'SIDE',
  DAILY: 'DAILY',
  EVENT: 'EVENT',
} as const;
export type QuestType = (typeof QuestType)[keyof typeof QuestType];

export interface WorldStateDto {
  houseRepaired: boolean;
  villageUnlocked: boolean;
  marketRestored: boolean;
  unlockedZones: string[];
  flags: Record<string, boolean>;
}

export interface PlayerDto {
  id: string;
  username: string;
  email?: string | null;
  isGuest: boolean;
  gold: number;
  xp: number;
  level: number;
  worldState: WorldStateDto;
}

export interface FarmPlotDto {
  plotIndex: number;
  x: number;
  y: number;
  state: PlotState;
  cropId: string | null;
  plantedAt: string | null;
  harvestableAt: string | null;
}

export interface InventoryItemDto {
  itemId: string;
  quantity: number;
}

export interface PlayerQuestDto {
  questId: string;
  chapterId: string;
  status: QuestStatus;
  progress: Record<string, number>;
  completedAt: string | null;
  claimedAt: string | null;
}

export interface GameStateSnapshotDto {
  player: PlayerDto;
  plots: FarmPlotDto[];
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface GameplayEventPayload {
  playerId: string;
  type: GameplayEventType;
  targetId?: string;
  quantity: number;
  metadata?: Record<string, unknown>;
}

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  service: string;
  serverTime: string;
  database: {
    connected: boolean;
    state: string;
  };
  gameData: {
    crops: number;
    items: number;
    chapters: number;
    quests: number;
    characters: number;
  };
}
