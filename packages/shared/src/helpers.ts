export interface CropProgressInfo {
  /** 0..1 clamped growth ratio */
  progress: number;
  /** Visual stage: 0 (seed), 1 (sprout), 2 (growing), 3 (ready to harvest) */
  stage: 0 | 1 | 2 | 3;
  /** Remaining seconds until ready (0 when ready) */
  remainingSec: number;
  isReady: boolean;
}

export interface LevelThreshold {
  level: number;
  minXp: number;
}

/**
 * Computes client/server crop growth progress from authoritative timestamps.
 */
export function computeCropProgress(
  plantedAtIso: string | Date,
  harvestableAtIso: string | Date,
  nowMs: number = Date.now(),
): CropProgressInfo {
  const plantedMs =
    plantedAtIso instanceof Date ? plantedAtIso.getTime() : Date.parse(plantedAtIso);
  const harvestableMs =
    harvestableAtIso instanceof Date
      ? harvestableAtIso.getTime()
      : Date.parse(harvestableAtIso);

  const totalMs = Math.max(1, harvestableMs - plantedMs);
  const elapsedMs = nowMs - plantedMs;
  const progress = Math.max(0, Math.min(1, elapsedMs / totalMs));
  const remainingMs = Math.max(0, harvestableMs - nowMs);
  const isReady = remainingMs <= 0;

  let stage: 0 | 1 | 2 | 3 = 0;
  if (isReady) {
    stage = 3;
  } else if (progress >= 0.66) {
    stage = 2;
  } else if (progress >= 0.33) {
    stage = 1;
  }

  return {
    progress,
    stage,
    remainingSec: Math.ceil(remainingMs / 1000),
    isReady,
  };
}

/**
 * Resolves player level and progress inside current level from sorted thresholds.
 */
export function computeLevelProgress(
  xp: number,
  thresholds: readonly LevelThreshold[],
): {
  level: number;
  currentLevelMinXp: number;
  nextLevelMinXp: number | null;
  xpInLevel: number;
  xpRequiredForNext: number | null;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const sorted = [...thresholds].sort((a, b) => a.level - b.level);

  let current: LevelThreshold = sorted[0] ?? { level: 1, minXp: 0 };
  let next: LevelThreshold | null = null;

  for (let i = 0; i < sorted.length; i++) {
    if (safeXp >= sorted[i].minXp) {
      current = sorted[i];
      next = sorted[i + 1] ?? null;
    } else {
      break;
    }
  }

  return {
    level: current.level,
    currentLevelMinXp: current.minXp,
    nextLevelMinXp: next ? next.minXp : null,
    xpInLevel: safeXp - current.minXp,
    xpRequiredForNext: next ? next.minXp - current.minXp : null,
  };
}

/**
 * Canonical objective key used to store quest progress maps deterministically.
 */
export function makeObjectiveKey(type: string, targetId?: string): string {
  return `${type}:${targetId ?? '*'}`;
}
