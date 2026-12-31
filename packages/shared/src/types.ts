export const PlotState = {
  WEEDS: 'WEEDS',
  EMPTY: 'EMPTY',
  GROWING: 'GROWING',
} as const;
export type PlotState = (typeof PlotState)[keyof typeof PlotState];

export const ItemCategory = {
  SEED: 'SEED',
  CROP: 'CROP',
  ANIMAL_PRODUCT: 'ANIMAL_PRODUCT',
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
  COLLECT_ANIMAL: 'COLLECT_ANIMAL',
  DELIVER_ORDER: 'DELIVER_ORDER',
  GIFT_NPC: 'GIFT_NPC',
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

export const AnimalState = {
  HUNGRY: 'HUNGRY',
  PRODUCING: 'PRODUCING',
} as const;
export type AnimalState = (typeof AnimalState)[keyof typeof AnimalState];

export interface WorldStateDto {
  houseRepaired: boolean;
  barnBuilt: boolean;
  villageUnlocked: boolean;
  marketRestored: boolean;
  jackReturned: boolean;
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

export interface PlayerAnimalDto {
  slotIndex: number;
  animalType: string;
  state: AnimalState;
  fedAt: string | null;
  readyAt: string | null;
}

export interface OrderRequirementDto {
  itemId: string;
  quantity: number;
}

export interface PlayerOrderDto {
  slotIndex: number;
  customerNpcId: string;
  title: string;
  items: OrderRequirementDto[];
  rewardGold: number;
  rewardXp: number;
  rewardFriendship: number;
}

export interface NpcRelationshipDto {
  npcId: string;
  points: number;
  level: number;
  title: string;
  nextLevelPoints: number | null;
}

export interface GameStateSnapshotDto {
  player: PlayerDto;
  plots: FarmPlotDto[];
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  animals: PlayerAnimalDto[];
  orders: PlayerOrderDto[];
  relationships: NpcRelationshipDto[];
  serverTime: string;
}

export interface AuthResponseDto {
  accessToken: string;
  snapshot: GameStateSnapshotDto;
}

export interface ClearPlotResponseDto {
  plot: FarmPlotDto;
  droppedItems: InventoryItemDto[];
  xpGained: number;
  leveledUp: boolean;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface PlantPlotResponseDto {
  plot: FarmPlotDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface HarvestPlotResponseDto {
  plot: FarmPlotDto;
  harvested: InventoryItemDto;
  xpGained: number;
  leveledUp: boolean;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface ShopTradeResponseDto {
  itemId: string;
  quantity: number;
  totalGold: number;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface ClaimQuestResponseDto {
  questId: string;
  rewards: {
    gold: number;
    exp: number;
    items: InventoryItemDto[];
    unlockFeatures: string[];
  };
  unlockedQuestIds: string[];
  leveledUp: boolean;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface RepairBuildingResponseDto {
  buildingId: string;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface NpcDialogueResponseDto {
  npcId: string;
  dialogueId: string;
  context: string;
  questId: string | null;
  lines: string[];
  quests: PlayerQuestDto[];
  relationships: NpcRelationshipDto[];
  serverTime: string;
}

export interface LivestockActionResponseDto {
  animals: PlayerAnimalDto[];
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  collected?: InventoryItemDto;
  xpGained?: number;
  leveledUp?: boolean;
  serverTime: string;
}

export interface OrderActionResponseDto {
  orders: PlayerOrderDto[];
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  relationships: NpcRelationshipDto[];
  deliveredGold?: number;
  xpGained?: number;
  leveledUp?: boolean;
  serverTime: string;
}

export interface GiftNpcResponseDto {
  npcId: string;
  itemId: string;
  pointsGained: number;
  isFavorite: boolean;
  relationships: NpcRelationshipDto[];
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
    animals: number;
    chapters: number;
    quests: number;
    characters: number;
  };
}
