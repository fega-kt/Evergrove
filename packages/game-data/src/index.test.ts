import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS_BY_ID,
  ANIMALS_BY_ID,
  BUILDINGS_BY_ID,
  CROPS_BY_ID,
  FISH_BY_ID,
  FORAGEABLES_BY_ID,
  GAME_DATA,
  ITEMS_BY_ID,
  ORES_BY_ID,
  QUESTS_BY_ID,
  RECIPES_BY_ID,
  TOOL_TIERS_BY_TIER,
  validateGameData,
} from './index';

describe('@happy-valley/game-data', () => {
  it('loads and validates all 5 Chapters (30 quests) with referential integrity', () => {
    expect(GAME_DATA.crops.length).toBe(8);
    expect(GAME_DATA.animals.length).toBe(2);
    expect(ANIMALS_BY_ID.get('chicken')?.produceItemId).toBe('egg');
    expect(ANIMALS_BY_ID.get('cow')?.produceItemId).toBe('milk');
    expect(GAME_DATA.chapters.map((c) => c.id)).toEqual([
      'chapter_01',
      'chapter_02',
      'chapter_03',
      'chapter_04',
      'chapter_05',
    ]);
    expect(GAME_DATA.quests.length).toBe(30);
    expect(CROPS_BY_ID.get('wheat')?.seedItemId).toBe('seed_wheat');
    expect(CROPS_BY_ID.get('lavender')?.seedItemId).toBe('seed_lavender');
    expect(CROPS_BY_ID.get('blueberry')?.seedItemId).toBe('seed_blueberry');
    expect(ITEMS_BY_ID.get('egg')?.category).toBe('ANIMAL_PRODUCT');
    expect(ITEMS_BY_ID.get('moon_orchid')?.category).toBe('FORAGE');
    expect(ITEMS_BY_ID.get('golden_koi')?.category).toBe('FISH');
    expect(ITEMS_BY_ID.get('mountain_crystal')?.category).toBe('ORE');
    expect(ITEMS_BY_ID.get('lavender_oil')?.category).toBe('CRAFTED');
    expect(ITEMS_BY_ID.get('deco_lantern')?.category).toBe('DECORATION');
    expect(FORAGEABLES_BY_ID.size).toBe(4);
    expect(FISH_BY_ID.size).toBe(4);
    expect(ORES_BY_ID.size).toBe(4);
    expect(RECIPES_BY_ID.size).toBe(5);
    expect(TOOL_TIERS_BY_TIER.size).toBe(3);
    expect(ACHIEVEMENTS_BY_ID.size).toBe(8);
    expect(BUILDINGS_BY_ID.get('forest_bridge')?.worldFlagKey).toBe('bridgeRepaired');
    expect(BUILDINGS_BY_ID.get('blacksmith_forge')?.worldFlagKey).toBe('forgeRestored');
    expect(BUILDINGS_BY_ID.get('festival_stage')?.worldFlagKey).toBe('festivalHeld');
    expect(QUESTS_BY_ID.get('quest_010')?.nextQuestIds).toEqual(['quest_011']);
    expect(QUESTS_BY_ID.get('quest_015')?.nextQuestIds).toEqual(['quest_016']);
    expect(QUESTS_BY_ID.get('quest_020')?.nextQuestIds).toEqual(['quest_021']);
    expect(QUESTS_BY_ID.get('quest_025')?.nextQuestIds).toEqual(['quest_026']);
    expect(QUESTS_BY_ID.get('quest_030')?.rewards.unlockFeatures).toContain(
      'happy_valley_legend',
    );
  });

  it('throws when a crop references a non-existent seed item', () => {
    expect(() =>
      validateGameData({
        ...GAME_DATA,
        crops: [
          ...GAME_DATA.crops,
          {
            id: 'broken_crop',
            name: 'Broken',
            seedItemId: 'does_not_exist',
            harvestItemId: 'wheat',
            harvestQuantity: 1,
            growthDurationSec: 30,
            xpReward: 5,
            unlockLevel: 1,
            colorHex: '#ffffff',
          },
        ],
      }),
    ).toThrow(/missing seedItemId/);
  });
});
