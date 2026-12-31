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
  FORAGE: 'FORAGE',
  FISH: 'FISH',
  ORE: 'ORE',
  CRAFTED: 'CRAFTED',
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
  FORAGE: 'FORAGE',
  FISH: 'FISH',
  DISCOVER_BOTANICAL: 'DISCOVER_BOTANICAL',
  MINE: 'MINE',
  UPGRADE_TOOL: 'UPGRADE_TOOL',
  PLACE_DECORATION: 'PLACE_DECORATION',
  CLAIM_DAILY: 'CLAIM_DAILY',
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

export const FeatureKey = {
  AUTO_FARM: 'AUTO_FARM',
} as const;
export type FeatureKey = (typeof FeatureKey)[keyof typeof FeatureKey];

export interface WorldStateDto {
  houseRepaired: boolean;
  barnBuilt: boolean;
  villageUnlocked: boolean;
  marketRestored: boolean;
  jackReturned: boolean;
  forestUnlocked: boolean;
  bridgeRepaired: boolean;
  mountainUnlocked: boolean;
  forgeRestored: boolean;
  festivalHeld: boolean;
  unlockedZones: string[];
  flags: Record<string, boolean>;
}

export interface PlayerStatsDto {
  totalHarvests: number;
  totalForages: number;
  totalFishCaught: number;
  totalMines: number;
  totalCrafts: number;
  totalOrdersDelivered: number;
  totalGiftsGiven: number;
}

export interface PlayerDto {
  id: string;
  username: string;
  email?: string | null;
  isGuest: boolean;
  gold: number;
  xp: number;
  level: number;
  toolTier: number;
  worldState: WorldStateDto;
  discoveredItems: string[];
  placedDecorations: string[];
  claimedAchievements: string[];
  stats: PlayerStatsDto;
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

export interface ForestSpotDto {
  spotIndex: number;
  name: string;
  readyAt: string | null;
}

export interface ForestStateDto {
  spots: ForestSpotDto[];
  fishingReadyAt: string | null;
}

export interface MineNodeDto {
  nodeIndex: number;
  name: string;
  readyAt: string | null;
}

export interface MountainStateDto {
  nodes: MineNodeDto[];
}

export interface DailyQuestDto {
  dailyId: string;
  dateKey: string;
  title: string;
  type: GameplayEventType;
  targetQuantity: number;
  progress: number;
  rewardGold: number;
  rewardXp: number;
  claimed: boolean;
}

export interface GameStateSnapshotDto {
  player: PlayerDto;
  enabledFeatures: string[];
  plots: FarmPlotDto[];
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  animals: PlayerAnimalDto[];
  orders: PlayerOrderDto[];
  relationships: NpcRelationshipDto[];
  forest: ForestStateDto;
  mountain: MountainStateDto;
  dailyQuests: DailyQuestDto[];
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

export interface ForageActionResponseDto {
  spotIndex: number;
  foundItem: InventoryItemDto;
  isNewDiscovery: boolean;
  xpGained: number;
  leveledUp: boolean;
  forest: ForestStateDto;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface FishActionResponseDto {
  caughtFish: InventoryItemDto;
  isNewDiscovery: boolean;
  xpGained: number;
  leveledUp: boolean;
  forest: ForestStateDto;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface MineActionResponseDto {
  nodeIndex: number;
  foundOre: InventoryItemDto;
  isNewDiscovery: boolean;
  xpGained: number;
  leveledUp: boolean;
  mountain: MountainStateDto;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  dailyQuests: DailyQuestDto[];
  serverTime: string;
}

export interface CraftActionResponseDto {
  recipeId: string;
  craftedItem: InventoryItemDto;
  xpGained: number;
  leveledUp: boolean;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  dailyQuests: DailyQuestDto[];
  serverTime: string;
}

export interface ToolUpgradeResponseDto {
  newTier: number;
  player: PlayerDto;
  inventory: InventoryItemDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface ToggleDecorationResponseDto {
  decorationId: string;
  placed: boolean;
  player: PlayerDto;
  quests: PlayerQuestDto[];
  serverTime: string;
}

export interface ClaimAchievementResponseDto {
  achievementId: string;
  rewardGold: number;
  rewardXp: number;
  leveledUp: boolean;
  player: PlayerDto;
  serverTime: string;
}

export interface ClaimDailyQuestResponseDto {
  dailyId: string;
  rewardGold: number;
  rewardXp: number;
  leveledUp: boolean;
  player: PlayerDto;
  dailyQuests: DailyQuestDto[];
  quests: PlayerQuestDto[];
  serverTime: string;
}

export type AutoFarmCropStrategy =
  | 'QUEST_FIRST'
  | 'MAX_PROFIT'
  | 'MAX_XP'
  | 'FEED_ANIMALS'
  | 'FIXED';

export interface AutoFarmModulesConfigDto {
  farm: boolean;
  livestock: boolean;
  forest: boolean;
  mountain: boolean;
  orders: boolean;
  craft: boolean;
  claimRewards: boolean;
  upgrades: boolean;
  buyAnimals: boolean;
  socialQuests: boolean;
}

export interface AutoFarmConfigDto {
  enabledModules: AutoFarmModulesConfigDto;
  cropStrategy: AutoFarmCropStrategy;
  fixedCropId: string;
  autoBuySeeds: boolean;
  minGoldReserve: number;
  autoSellSurplus: boolean;
  keepStockPerItem: number;
  autoRefreshStuckOrders: boolean;
  intervalSec: 3 | 5 | 10;
}

export type AutoFarmActionCategory =
  | 'FARM'
  | 'SHOP'
  | 'LIVESTOCK'
  | 'FOREST'
  | 'MINE'
  | 'CRAFT'
  | 'ORDER'
  | 'QUEST'
  | 'UPGRADE'
  | 'SOCIAL';

export interface AutoFarmActionEntryDto {
  category: AutoFarmActionCategory;
  message: string;
}

export interface AutoFarmRunResponseDto {
  actionsTaken: string[];
  actionEntries: AutoFarmActionEntryDto[];
  deltaGold: number;
  deltaXp: number;
  nextDueInSec: number | null;
  affectedPlotIndices: number[];
  snapshot: GameStateSnapshotDto;
}

export const DEFAULT_AUTO_FARM_CONFIG: AutoFarmConfigDto = {
  enabledModules: {
    farm: true,
    livestock: true,
    forest: true,
    mountain: true,
    orders: true,
    craft: true,
    claimRewards: true,
    upgrades: true,
    buyAnimals: true,
    socialQuests: true,
  },
  cropStrategy: 'QUEST_FIRST',
  fixedCropId: 'wheat',
  autoBuySeeds: true,
  minGoldReserve: 100,
  autoSellSurplus: true,
  keepStockPerItem: 3,
  autoRefreshStuckOrders: false,
  intervalSec: 5,
};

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
