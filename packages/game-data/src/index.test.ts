import { describe, expect, it } from 'vitest';
import {
  CROPS_BY_ID,
  GAME_DATA,
  ITEMS_BY_ID,
  QUESTS_BY_ID,
  validateGameData,
} from './index';

describe('@happy-valley/game-data', () => {
  it('loads and validates all MVP Chapter 1 data with referential integrity', () => {
    expect(GAME_DATA.crops.length).toBeGreaterThanOrEqual(5);
    expect(GAME_DATA.crops.length).toBeLessThanOrEqual(8);
    expect(GAME_DATA.chapters.map((c) => c.id)).toContain('chapter_01');
    expect(GAME_DATA.quests.map((q) => q.id)).toEqual([
      'quest_001',
      'quest_002',
      'quest_003',
      'quest_004',
    ]);
    expect(CROPS_BY_ID.get('wheat')?.seedItemId).toBe('seed_wheat');
    expect(ITEMS_BY_ID.get('wood')?.category).toBe('MATERIAL');
    expect(QUESTS_BY_ID.get('quest_001')?.nextQuestIds).toEqual(['quest_002']);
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
