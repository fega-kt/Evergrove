import itemsRaw from './data/items.json';
import cropsRaw from './data/crops.json';
import animalsRaw from './data/animals.json';
import buildingsRaw from './data/buildings.json';
import forageablesRaw from './data/forageables.json';
import fishRaw from './data/fish.json';
import oresRaw from './data/ores.json';
import recipesRaw from './data/recipes.json';
import toolTiersRaw from './data/tool-tiers.json';
import achievementsRaw from './data/achievements.json';
import levelsRaw from './data/levels.json';
import charactersRaw from './data/story/characters/characters.json';
import chaptersRaw from './data/story/chapters/chapters.json';
import chapter01QuestsRaw from './data/story/quests/chapter_01.json';
import chapter02QuestsRaw from './data/story/quests/chapter_02.json';
import chapter03QuestsRaw from './data/story/quests/chapter_03.json';
import chapter04QuestsRaw from './data/story/quests/chapter_04.json';
import chapter05QuestsRaw from './data/story/quests/chapter_05.json';
import dialoguesRaw from './data/story/dialogues/dialogues.json';
import {
  GameDataBundleSchema,
  type AchievementDef,
  type AnimalDef,
  type BuildingDef,
  type ChapterDef,
  type CharacterDef,
  type CropDef,
  type DialogueEntryDef,
  type FishEntryDef,
  type ForageEntryDef,
  type GameDataBundle,
  type ItemDef,
  type LevelDef,
  type MineOreEntryDef,
  type QuestDef,
  type RecipeDef,
  type ToolTierDef,
} from './schemas/game-data.schema';

export * from './schemas/game-data.schema';

export const BOTANICAL_ITEM_IDS = [
  'wild_mushroom',
  'silver_fern',
  'golden_herb',
  'moon_orchid',
  'lavender',
  'blueberry',
] as const;

export const LAKE_FISH_ITEM_IDS = [
  'river_carp',
  'silver_trout',
  'emerald_perch',
  'golden_koi',
] as const;

export const MOUNTAIN_ORE_ITEM_IDS = [
  'copper_ore',
  'iron_ore',
  'silver_ore',
  'mountain_crystal',
] as const;

export const DECORATION_ITEM_IDS = [
  'deco_lantern',
  'deco_flower_arch',
  'deco_fountain',
  'deco_windmill',
] as const;

export const FOREST_SPOTS = [
  { spotIndex: 0, name: 'Gốc thông rêu phong' },
  { spotIndex: 1, name: 'Bụi dương xỉ sương sớm' },
  { spotIndex: 2, name: 'Bờ suối ánh trăng' },
] as const;

export const MINE_NODES = [
  { nodeIndex: 0, name: 'Vách đá thạch anh' },
  { nodeIndex: 1, name: 'Hầm đồng cũ' },
  { nodeIndex: 2, name: 'Mạch sắt tinh khiết' },
] as const;

export function validateGameData(raw: unknown): GameDataBundle {
  const parsed = GameDataBundleSchema.parse(raw);

  const itemIds = new Set(parsed.items.map((i) => i.id));
  const chapterIds = new Set(parsed.chapters.map((c) => c.id));
  const characterIds = new Set(parsed.characters.map((c) => c.id));
  const questIds = new Set(parsed.quests.map((q) => q.id));

  for (const crop of parsed.crops) {
    if (!itemIds.has(crop.seedItemId)) {
      throw new Error(`Crop "${crop.id}" references missing seedItemId "${crop.seedItemId}"`);
    }
    if (!itemIds.has(crop.harvestItemId)) {
      throw new Error(
        `Crop "${crop.id}" references missing harvestItemId "${crop.harvestItemId}"`,
      );
    }
  }

  for (const animal of parsed.animals) {
    if (!itemIds.has(animal.feedItemId)) {
      throw new Error(
        `Animal "${animal.id}" references missing feedItemId "${animal.feedItemId}"`,
      );
    }
    if (!itemIds.has(animal.produceItemId)) {
      throw new Error(
        `Animal "${animal.id}" references missing produceItemId "${animal.produceItemId}"`,
      );
    }
  }

  for (const building of parsed.buildings) {
    for (const cost of building.costItems) {
      if (!itemIds.has(cost.itemId)) {
        throw new Error(
          `Building "${building.id}" references missing cost itemId "${cost.itemId}"`,
        );
      }
    }
  }

  for (const forage of parsed.forageables) {
    if (!itemIds.has(forage.itemId)) {
      throw new Error(`Forageable references missing itemId "${forage.itemId}"`);
    }
  }

  for (const fish of parsed.fish) {
    if (!itemIds.has(fish.itemId)) {
      throw new Error(`Fish references missing itemId "${fish.itemId}"`);
    }
  }

  for (const ore of parsed.ores) {
    if (!itemIds.has(ore.itemId)) {
      throw new Error(`Ore references missing itemId "${ore.itemId}"`);
    }
  }

  for (const recipe of parsed.recipes) {
    if (!itemIds.has(recipe.outputItemId)) {
      throw new Error(
        `Recipe "${recipe.id}" references missing outputItemId "${recipe.outputItemId}"`,
      );
    }
    for (const ing of recipe.ingredients) {
      if (!itemIds.has(ing.itemId)) {
        throw new Error(
          `Recipe "${recipe.id}" references missing ingredient itemId "${ing.itemId}"`,
        );
      }
    }
  }

  for (const tier of parsed.toolTiers) {
    for (const cost of tier.costItems) {
      if (!itemIds.has(cost.itemId)) {
        throw new Error(
          `ToolTier ${tier.tier} references missing cost itemId "${cost.itemId}"`,
        );
      }
    }
  }

  for (const character of parsed.characters) {
    for (const fav of character.favoriteItemIds) {
      if (!itemIds.has(fav)) {
        throw new Error(
          `Character "${character.id}" references missing favoriteItemId "${fav}"`,
        );
      }
    }
  }

  for (const quest of parsed.quests) {
    if (!chapterIds.has(quest.chapterId)) {
      throw new Error(`Quest "${quest.id}" references missing chapterId "${quest.chapterId}"`);
    }
    if (!characterIds.has(quest.giverNpcId)) {
      throw new Error(
        `Quest "${quest.id}" references missing giverNpcId "${quest.giverNpcId}"`,
      );
    }
    for (const rewardItem of quest.rewards.items) {
      if (!itemIds.has(rewardItem.itemId)) {
        throw new Error(
          `Quest "${quest.id}" references missing reward itemId "${rewardItem.itemId}"`,
        );
      }
    }
    for (const nextId of quest.nextQuestIds) {
      if (!questIds.has(nextId)) {
        throw new Error(`Quest "${quest.id}" references missing nextQuestId "${nextId}"`);
      }
    }
  }

  for (const dialogue of parsed.dialogues) {
    if (!characterIds.has(dialogue.npcId)) {
      throw new Error(
        `Dialogue "${dialogue.id}" references missing npcId "${dialogue.npcId}"`,
      );
    }
    if (dialogue.questId && !questIds.has(dialogue.questId)) {
      throw new Error(
        `Dialogue "${dialogue.id}" references missing questId "${dialogue.questId}"`,
      );
    }
  }

  return parsed;
}

export const GAME_DATA: GameDataBundle = validateGameData({
  items: itemsRaw,
  crops: cropsRaw,
  animals: animalsRaw,
  buildings: buildingsRaw,
  forageables: forageablesRaw,
  fish: fishRaw,
  ores: oresRaw,
  recipes: recipesRaw,
  toolTiers: toolTiersRaw,
  achievements: achievementsRaw,
  levels: levelsRaw,
  characters: charactersRaw,
  chapters: chaptersRaw,
  quests: [
    ...chapter01QuestsRaw,
    ...chapter02QuestsRaw,
    ...chapter03QuestsRaw,
    ...chapter04QuestsRaw,
    ...chapter05QuestsRaw,
  ],
  dialogues: dialoguesRaw,
});

export const ITEMS_BY_ID: ReadonlyMap<string, ItemDef> = new Map(
  GAME_DATA.items.map((item) => [item.id, item]),
);
export const CROPS_BY_ID: ReadonlyMap<string, CropDef> = new Map(
  GAME_DATA.crops.map((crop) => [crop.id, crop]),
);
export const ANIMALS_BY_ID: ReadonlyMap<string, AnimalDef> = new Map(
  GAME_DATA.animals.map((animal) => [animal.id, animal]),
);
export const BUILDINGS_BY_ID: ReadonlyMap<string, BuildingDef> = new Map(
  GAME_DATA.buildings.map((building) => [building.id, building]),
);
export const FORAGEABLES_BY_ID: ReadonlyMap<string, ForageEntryDef> = new Map(
  GAME_DATA.forageables.map((f) => [f.itemId, f]),
);
export const FISH_BY_ID: ReadonlyMap<string, FishEntryDef> = new Map(
  GAME_DATA.fish.map((f) => [f.itemId, f]),
);
export const ORES_BY_ID: ReadonlyMap<string, MineOreEntryDef> = new Map(
  GAME_DATA.ores.map((o) => [o.itemId, o]),
);
export const RECIPES_BY_ID: ReadonlyMap<string, RecipeDef> = new Map(
  GAME_DATA.recipes.map((r) => [r.id, r]),
);
export const TOOL_TIERS_BY_TIER: ReadonlyMap<number, ToolTierDef> = new Map(
  GAME_DATA.toolTiers.map((t) => [t.tier, t]),
);
export const ACHIEVEMENTS_BY_ID: ReadonlyMap<string, AchievementDef> = new Map(
  GAME_DATA.achievements.map((a) => [a.id, a]),
);
export const CHAPTERS_BY_ID: ReadonlyMap<string, ChapterDef> = new Map(
  GAME_DATA.chapters.map((chapter) => [chapter.id, chapter]),
);
export const CHARACTERS_BY_ID: ReadonlyMap<string, CharacterDef> = new Map(
  GAME_DATA.characters.map((character) => [character.id, character]),
);
export const QUESTS_BY_ID: ReadonlyMap<string, QuestDef> = new Map(
  GAME_DATA.quests.map((quest) => [quest.id, quest]),
);
export const DIALOGUES_BY_ID: ReadonlyMap<string, DialogueEntryDef> = new Map(
  GAME_DATA.dialogues.map((dialogue) => [dialogue.id, dialogue]),
);
export const LEVELS: readonly LevelDef[] = GAME_DATA.levels;
