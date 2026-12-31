import { z } from 'zod';

export const ItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum([
    'SEED',
    'CROP',
    'ANIMAL_PRODUCT',
    'FORAGE',
    'FISH',
    'ORE',
    'CRAFTED',
    'MATERIAL',
    'DECORATION',
    'TOOL',
  ]),
  buyPrice: z.number().int().min(0).nullable(),
  sellPrice: z.number().int().min(0).nullable(),
  unlockLevel: z.number().int().min(1).default(1),
  description: z.string().min(1),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type ItemDef = z.infer<typeof ItemSchema>;

export const CropSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  seedItemId: z.string().min(1),
  harvestItemId: z.string().min(1),
  harvestQuantity: z.number().int().min(1).default(1),
  growthDurationSec: z.number().int().min(5),
  xpReward: z.number().int().min(1),
  unlockLevel: z.number().int().min(1).default(1),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type CropDef = z.infer<typeof CropSchema>;

export const AnimalSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  buyPrice: z.number().int().min(1),
  unlockLevel: z.number().int().min(1),
  feedItemId: z.string().min(1),
  feedQuantity: z.number().int().min(1).default(1),
  produceItemId: z.string().min(1),
  produceQuantity: z.number().int().min(1).default(1),
  productionDurationSec: z.number().int().min(10),
  xpReward: z.number().int().min(1),
  description: z.string().min(1),
});
export type AnimalDef = z.infer<typeof AnimalSchema>;

export const BuildingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  worldFlagKey: z.enum([
    'houseRepaired',
    'barnBuilt',
    'villageUnlocked',
    'marketRestored',
    'bridgeRepaired',
    'forgeRestored',
    'festivalHeld',
  ]),
  requiredLevel: z.number().int().min(1),
  costGold: z.number().int().min(0),
  costItems: z.array(
    z.object({
      itemId: z.string().min(1),
      quantity: z.number().int().min(1),
    }),
  ),
  unlocksFeature: z.string().nullable(),
  description: z.string().min(1),
});
export type BuildingDef = z.infer<typeof BuildingSchema>;

export const LevelSchema = z.object({
  level: z.number().int().min(1),
  minXp: z.number().int().min(0),
  title: z.string().min(1),
});
export type LevelDef = z.infer<typeof LevelSchema>;

export const CharacterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: z.string().min(1),
  personality: z.string().min(1),
  unlockChapterId: z.string().min(1),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  favoriteItemIds: z.array(z.string().min(1)).default([]),
});
export type CharacterDef = z.infer<typeof CharacterSchema>;

export const ChapterSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().min(1),
  title: z.string().min(1),
  recommendedLevelRange: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  summary: z.string().min(1),
  status: z.enum(['COMPLETE', 'SKELETON']),
  mainQuestIds: z.array(z.string().min(1)),
  milestoneDescription: z.string().min(1),
});
export type ChapterDef = z.infer<typeof ChapterSchema>;

export const QuestObjectiveSchema = z.object({
  type: z.enum([
    'CLEAR_PLOT',
    'PLANT',
    'HARVEST',
    'SELL',
    'BUY',
    'COLLECT',
    'COLLECT_ANIMAL',
    'DELIVER_ORDER',
    'GIFT_NPC',
    'REPAIR',
    'TALK_NPC',
    'CRAFT',
    'FORAGE',
    'FISH',
    'DISCOVER_BOTANICAL',
    'MINE',
    'UPGRADE_TOOL',
    'PLACE_DECORATION',
    'CLAIM_DAILY',
  ]),
  targetId: z.string().min(1).optional(),
  quantity: z.number().int().min(1),
  label: z.string().min(1),
});
export type QuestObjectiveDef = z.infer<typeof QuestObjectiveSchema>;

export const QuestRewardSchema = z.object({
  gold: z.number().int().min(0).default(0),
  exp: z.number().int().min(0).default(0),
  items: z
    .array(
      z.object({
        itemId: z.string().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .default([]),
  unlockFeatures: z.array(z.string().min(1)).default([]),
});
export type QuestRewardDef = z.infer<typeof QuestRewardSchema>;

export const QuestSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  chapterId: z.string().min(1),
  questType: z.enum(['STORY', 'SIDE', 'DAILY', 'EVENT']).default('STORY'),
  giverNpcId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  objectives: z.array(QuestObjectiveSchema).min(1),
  rewards: QuestRewardSchema,
  nextQuestIds: z.array(z.string().min(1)).default([]),
});
export type QuestDef = z.infer<typeof QuestSchema>;

export const DialogueEntrySchema = z.object({
  id: z.string().min(1),
  npcId: z.string().min(1),
  context: z.string().min(1),
  questId: z.string().min(1).nullable(),
  lines: z.array(z.string().min(1)).min(1),
});
export type DialogueEntryDef = z.infer<typeof DialogueEntrySchema>;

export const ForageEntrySchema = z.object({
  itemId: z.string().min(1),
  rarity: z.enum(['COMMON', 'UNCOMMON', 'RARE']),
  weight: z.number().int().min(1),
  xpReward: z.number().int().min(1),
  habitat: z.string().min(1),
});
export type ForageEntryDef = z.infer<typeof ForageEntrySchema>;

export const FishEntrySchema = z.object({
  itemId: z.string().min(1),
  rarity: z.enum(['COMMON', 'UNCOMMON', 'RARE']),
  weight: z.number().int().min(1),
  xpReward: z.number().int().min(1),
  sizeRangeCm: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
});
export type FishEntryDef = z.infer<typeof FishEntrySchema>;

export const MineOreEntrySchema = z.object({
  itemId: z.string().min(1),
  rarity: z.enum(['COMMON', 'UNCOMMON', 'RARE']),
  weight: z.number().int().min(1),
  xpReward: z.number().int().min(1),
  veinNote: z.string().min(1),
});
export type MineOreEntryDef = z.infer<typeof MineOreEntrySchema>;

export const RecipeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  outputItemId: z.string().min(1),
  outputQuantity: z.number().int().min(1).default(1),
  requiredLevel: z.number().int().min(1).default(1),
  requiresForge: z.boolean().default(true),
  xpReward: z.number().int().min(1),
  ingredients: z
    .array(
      z.object({
        itemId: z.string().min(1),
        quantity: z.number().int().min(1),
      }),
    )
    .min(1),
  description: z.string().min(1),
});
export type RecipeDef = z.infer<typeof RecipeSchema>;

export const ToolTierSchema = z.object({
  tier: z.number().int().min(1),
  name: z.string().min(1),
  growthSpeedBonusPct: z.number().int().min(0).max(60),
  doubleHarvestChancePct: z.number().int().min(0).max(100),
  costGold: z.number().int().min(0),
  costItems: z.array(
    z.object({
      itemId: z.string().min(1),
      quantity: z.number().int().min(1),
    }),
  ),
  description: z.string().min(1),
});
export type ToolTierDef = z.infer<typeof ToolTierSchema>;

export const AchievementSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  metric: z.enum([
    'totalHarvests',
    'totalForages',
    'totalFishCaught',
    'totalMines',
    'totalCrafts',
    'totalOrdersDelivered',
    'discoveredCount',
    'decorationsPlaced',
    'festivalHeld',
  ]),
  target: z.number().int().min(1),
  rewardGold: z.number().int().min(0),
  rewardXp: z.number().int().min(0),
});
export type AchievementDef = z.infer<typeof AchievementSchema>;

export const GameDataBundleSchema = z.object({
  items: z.array(ItemSchema),
  crops: z.array(CropSchema),
  animals: z.array(AnimalSchema),
  buildings: z.array(BuildingSchema),
  forageables: z.array(ForageEntrySchema),
  fish: z.array(FishEntrySchema),
  ores: z.array(MineOreEntrySchema),
  recipes: z.array(RecipeSchema),
  toolTiers: z.array(ToolTierSchema),
  achievements: z.array(AchievementSchema),
  levels: z.array(LevelSchema),
  characters: z.array(CharacterSchema),
  chapters: z.array(ChapterSchema),
  quests: z.array(QuestSchema),
  dialogues: z.array(DialogueEntrySchema),
});
export type GameDataBundle = z.infer<typeof GameDataBundleSchema>;
