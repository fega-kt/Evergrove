import { describe, expect, it } from 'vitest';
import {
  ANIMALS_BY_ID,
  CROPS_BY_ID,
  GAME_DATA,
  ITEMS_BY_ID,
  QUESTS_BY_ID,
  validateGameData,
} from './index';

describe('@happy-valley/game-data', () => {
  it('loads and validates Chapter 1 & Chapter 2 data with referential integrity', () => {
    expect(GAME_DATA.crops.length).toBeGreaterThanOrEqual(5);
    expect(GAME_DATA.animals.length).toBe(2);
    expect(ANIMALS_BY_ID.get('chicken')?.produceItemId).toBe('egg');
    expect(ANIMALS_BY_ID.get('cow')?.produceItemId).toBe('milk');
    expect(GAME_DATA.chapters.map((c) => c.id)).toEqual(['chapter_01', 'chapter_02']);
    expect(GAME_DATA.quests.length).toBe(15);
    expect(CROPS_BY_ID.get('wheat')?.seedItemId).toBe('seed_wheat');
    expect(ITEMS_BY_ID.get('egg')?.category).toBe('ANIMAL_PRODUCT');
    expect(QUESTS_BY_ID.get('quest_010')?.nextQuestIds).toEqual(['quest_011']);
    expect(QUESTS_BY_ID.get('quest_013')?.rewards.unlockFeatures).toContain(
      'resident_jack_return',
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
