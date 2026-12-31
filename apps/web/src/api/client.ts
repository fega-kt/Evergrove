import type {
  AuthResponseDto,
  AutoFarmConfigDto,
  AutoFarmRunResponseDto,
  ClaimAchievementResponseDto,
  ClaimDailyQuestResponseDto,
  ClaimQuestResponseDto,
  ClearPlotResponseDto,
  CraftActionResponseDto,
  FishActionResponseDto,
  ForageActionResponseDto,
  GameStateSnapshotDto,
  GiftNpcResponseDto,
  HarvestPlotResponseDto,
  LivestockActionResponseDto,
  MineActionResponseDto,
  NpcDialogueResponseDto,
  OrderActionResponseDto,
  PlantPlotResponseDto,
  RepairBuildingResponseDto,
  ShopTradeResponseDto,
  ToggleDecorationResponseDto,
  ToolUpgradeResponseDto,
} from '@happy-valley/shared';

const TOKEN_STORAGE_KEY = 'hv_access_token';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getStoredToken(): string | null {
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

async function requestJson<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    auth?: boolean;
    idempotent?: boolean;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.auth !== false) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  if (options.idempotent) {
    headers['X-Idempotency-Key'] = makeIdempotencyKey();
  }

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    let message = `Lỗi máy chủ (${res.status})`;
    if (payload && typeof payload === 'object' && 'message' in payload) {
      const rawMsg = (payload as { message?: unknown }).message;
      if (Array.isArray(rawMsg) && rawMsg.length > 0) {
        message = String(rawMsg[0]);
      } else if (typeof rawMsg === 'string') {
        message = rawMsg;
      }
    }
    throw new ApiError(res.status, message);
  }

  return payload as T;
}

export const gameApi = {
  guestAuth: () =>
    requestJson<AuthResponseDto>('/api/auth/guest', { method: 'POST', auth: false }),

  register: (username: string, email: string, password: string) =>
    requestJson<AuthResponseDto>('/api/auth/register', {
      method: 'POST',
      auth: false,
      body: { username, email, password },
    }),

  login: (email: string, password: string) =>
    requestJson<AuthResponseDto>('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    }),

  linkAccount: (email: string, password: string, username?: string) =>
    requestJson<AuthResponseDto>('/api/auth/link-account', {
      method: 'POST',
      body: { email, password, ...(username ? { username } : {}) },
    }),

  fetchGameState: () => requestJson<GameStateSnapshotDto>('/api/game/state'),

  clearPlot: (plotIndex: number) =>
    requestJson<ClearPlotResponseDto>(`/api/farm/plots/${plotIndex}/clear`, {
      method: 'POST',
    }),

  plantCrop: (plotIndex: number, cropId: string) =>
    requestJson<PlantPlotResponseDto>(`/api/farm/plots/${plotIndex}/plant`, {
      method: 'POST',
      body: { cropId },
    }),

  harvestPlot: (plotIndex: number) =>
    requestJson<HarvestPlotResponseDto>(`/api/farm/plots/${plotIndex}/harvest`, {
      method: 'POST',
    }),

  buyItem: (itemId: string, quantity: number) =>
    requestJson<ShopTradeResponseDto>('/api/shop/buy', {
      method: 'POST',
      idempotent: true,
      body: { itemId, quantity },
    }),

  sellItem: (itemId: string, quantity: number) =>
    requestJson<ShopTradeResponseDto>('/api/shop/sell', {
      method: 'POST',
      idempotent: true,
      body: { itemId, quantity },
    }),

  claimQuest: (questId: string) =>
    requestJson<ClaimQuestResponseDto>(`/api/quests/${questId}/claim`, {
      method: 'POST',
      idempotent: true,
    }),

  talkToNpc: (npcId: string) =>
    requestJson<NpcDialogueResponseDto>(`/api/story/dialogues/${npcId}`, {
      method: 'POST',
    }),

  repairBuilding: (buildingId: string) =>
    requestJson<RepairBuildingResponseDto>(`/api/world/buildings/${buildingId}/repair`, {
      method: 'POST',
      idempotent: true,
    }),

  buyAnimal: (animalType: string) =>
    requestJson<LivestockActionResponseDto>('/api/livestock/buy', {
      method: 'POST',
      idempotent: true,
      body: { animalType },
    }),

  feedAnimal: (slotIndex: number) =>
    requestJson<LivestockActionResponseDto>(`/api/livestock/${slotIndex}/feed`, {
      method: 'POST',
    }),

  collectAnimal: (slotIndex: number) =>
    requestJson<LivestockActionResponseDto>(`/api/livestock/${slotIndex}/collect`, {
      method: 'POST',
    }),

  deliverOrder: (slotIndex: number) =>
    requestJson<OrderActionResponseDto>(`/api/orders/${slotIndex}/deliver`, {
      method: 'POST',
      idempotent: true,
    }),

  refreshOrder: (slotIndex: number) =>
    requestJson<OrderActionResponseDto>(`/api/orders/${slotIndex}/refresh`, {
      method: 'POST',
    }),

  giftNpc: (npcId: string, itemId: string) =>
    requestJson<GiftNpcResponseDto>(`/api/relationships/${npcId}/gift`, {
      method: 'POST',
      idempotent: true,
      body: { itemId },
    }),

  forageSpot: (spotIndex: number) =>
    requestJson<ForageActionResponseDto>(`/api/forest/spots/${spotIndex}/forage`, {
      method: 'POST',
    }),

  fishAtLake: () =>
    requestJson<FishActionResponseDto>('/api/forest/fish', {
      method: 'POST',
    }),

  mineNode: (nodeIndex: number) =>
    requestJson<MineActionResponseDto>(`/api/mountain/mine/${nodeIndex}`, {
      method: 'POST',
    }),

  craftRecipe: (recipeId: string) =>
    requestJson<CraftActionResponseDto>('/api/mountain/craft', {
      method: 'POST',
      idempotent: true,
      body: { recipeId },
    }),

  upgradeTool: () =>
    requestJson<ToolUpgradeResponseDto>('/api/mountain/tools/upgrade', {
      method: 'POST',
      idempotent: true,
    }),

  toggleDecoration: (decorationId: string) =>
    requestJson<ToggleDecorationResponseDto>(
      `/api/festival/decorations/${decorationId}/toggle`,
      { method: 'POST' },
    ),

  claimAchievement: (achievementId: string) =>
    requestJson<ClaimAchievementResponseDto>(
      `/api/festival/achievements/${achievementId}/claim`,
      { method: 'POST' },
    ),

  claimDailyQuest: (dailyId: string) =>
    requestJson<ClaimDailyQuestResponseDto>(`/api/festival/daily/${dailyId}/claim`, {
      method: 'POST',
    }),

  getAutoFarmConfig: () =>
    requestJson<AutoFarmConfigDto>('/api/game/auto-farm/config'),

  updateAutoFarmConfig: (patch: Partial<AutoFarmConfigDto>) =>
    requestJson<AutoFarmConfigDto>('/api/game/auto-farm/config', {
      method: 'PATCH',
      body: patch,
    }),

  runAutoFarm: (preferredCropId?: string) =>
    requestJson<AutoFarmRunResponseDto>('/api/game/auto-farm-run', {
      method: 'POST',
      body: preferredCropId ? { preferredCropId } : {},
    }),
};
