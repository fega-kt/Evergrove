import itemsRaw from './data/items.json';
import cropsRaw from './data/crops.json';
import animalsRaw from './data/animals.json';
import buildingsRaw from './data/buildings.json';
import levelsRaw from './data/levels.json';
import charactersRaw from './data/story/characters/characters.json';
import chaptersRaw from './data/story/chapters/chapters.json';
import chapter01QuestsRaw from './data/story/quests/chapter_01.json';
import chapter02QuestsRaw from './data/story/quests/chapter_02.json';
import dialoguesRaw from './data/story/dialogues/dialogues.json';
import {
  GameDataBundleSchema,
  type AnimalDef,
  type BuildingDef,
  type ChapterDef,
  type CharacterDef,
  type CropDef,
  type DialogueEntryDef,
  type GameDataBundle,
  type ItemDef,
  type LevelDef,
  type QuestDef,
} from './schemas/game-data.schema';

export * from './schemas/game-data.schema';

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
  levels: levelsRaw,
  characters: charactersRaw,
  chapters: chaptersRaw,
  quests: [...chapter01QuestsRaw, ...chapter02QuestsRaw],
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
