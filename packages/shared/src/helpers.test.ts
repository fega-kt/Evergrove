import { describe, expect, it } from 'vitest';
import { computeCropProgress, computeLevelProgress, makeObjectiveKey } from './helpers';

describe('computeCropProgress', () => {
  it('computes stages 0, 1, 2, 3 accurately', () => {
    const planted = new Date('2026-01-01T00:00:00.000Z');
    const harvestable = new Date('2026-01-01T00:01:00.000Z'); // 60s

    const s0 = computeCropProgress(planted, harvestable, planted.getTime() + 5_000);
    expect(s0.stage).toBe(0);
    expect(s0.isReady).toBe(false);
    expect(s0.remainingSec).toBe(55);

    const s1 = computeCropProgress(planted, harvestable, planted.getTime() + 25_000);
    expect(s1.stage).toBe(1);
    expect(s1.isReady).toBe(false);

    const s2 = computeCropProgress(planted, harvestable, planted.getTime() + 45_000);
    expect(s2.stage).toBe(2);
    expect(s2.isReady).toBe(false);

    const s3 = computeCropProgress(planted, harvestable, planted.getTime() + 60_000);
    expect(s3.stage).toBe(3);
    expect(s3.isReady).toBe(true);
    expect(s3.remainingSec).toBe(0);
  });
});

describe('computeLevelProgress', () => {
  const levels = [
    { level: 1, minXp: 0 },
    { level: 2, minXp: 100 },
    { level: 3, minXp: 250 },
  ];

  it('resolves intermediate and max levels properly', () => {
    expect(computeLevelProgress(140, levels)).toEqual({
      level: 2,
      currentLevelMinXp: 100,
      nextLevelMinXp: 250,
      xpInLevel: 40,
      xpRequiredForNext: 150,
    });

    expect(computeLevelProgress(500, levels)).toEqual({
      level: 3,
      currentLevelMinXp: 250,
      nextLevelMinXp: null,
      xpInLevel: 250,
      xpRequiredForNext: null,
    });
  });

  it('builds deterministic objective keys', () => {
    expect(makeObjectiveKey('HARVEST', 'wheat')).toBe('HARVEST:wheat');
    expect(makeObjectiveKey('CLEAR_PLOT')).toBe('CLEAR_PLOT:*');
  });
});
