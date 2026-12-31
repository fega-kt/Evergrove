import { create } from 'zustand';
import {
  DEFAULT_AUTO_FARM_CONFIG,
  FeatureKey,
  PlotState,
  QuestStatus,
  type AutoFarmActionCategory,
  type AutoFarmConfigDto,
  type DailyQuestDto,
  type FarmPlotDto,
  type ForestStateDto,
  type GameStateSnapshotDto,
  type InventoryItemDto,
  type MountainStateDto,
  type NpcDialogueResponseDto,
  type NpcRelationshipDto,
  type PlayerAnimalDto,
  type PlayerDto,
  type PlayerOrderDto,
  type PlayerQuestDto,
} from '@happy-valley/shared';
import {
  ACHIEVEMENTS_BY_ID,
  ANIMALS_BY_ID,
  BUILDINGS_BY_ID,
  CHARACTERS_BY_ID,
  CROPS_BY_ID,
  FOREST_SPOTS,
  ITEMS_BY_ID,
  MINE_NODES,
  QUESTS_BY_ID,
  RECIPES_BY_ID,
  TOOL_TIERS_BY_TIER,
} from '@happy-valley/game-data';
import { ApiError, gameApi, getStoredToken, setStoredToken } from '../api/client';
import { gameEventBus } from '../game/eventBus';
import { soundFx } from '../game/sound';

export type FarmTool = 'INSPECT' | 'CLEAR' | 'PLANT' | 'HARVEST';
export type ActiveModal =
  | null
  | 'INVENTORY'
  | 'SHOP'
  | 'ACCOUNT'
  | 'QUESTS'
  | 'BUILDINGS'
  | 'LIVESTOCK'
  | 'ORDERS'
  | 'FOREST'
  | 'MOUNTAIN'
  | 'FESTIVAL'
  | 'AUTO_FARM';

export interface AutoFarmLogItem {
  id: number;
  category: AutoFarmActionCategory;
  message: string;
  timeText: string;
}

export interface ForestFindRecord {
  kind: 'FORAGE' | 'FISH';
  itemId: string;
  xpGained: number;
  isNewDiscovery: boolean;
  at: number;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface GameStoreState {
  authStatus: 'loading' | 'unauthenticated' | 'authenticated';
  authBusy: boolean;
  authError: string | null;

  player: PlayerDto | null;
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
  serverTimeOffsetMs: number;

  selectedPlotIndex: number | null;
  selectedTool: FarmTool;
  selectedCropId: string;
  activeModal: ActiveModal;
  activeDialogue: NpcDialogueResponseDto | null;
  busyPlotIndex: number | null;
  shopBusy: boolean;
  questBusyId: string | null;
  repairBusyId: string | null;
  livestockBusy: boolean;
  orderBusySlot: number | null;
  giftBusy: boolean;
  forestBusy: boolean;
  mountainBusy: boolean;
  festivalBusy: boolean;
  autoFarmEnabled: boolean;
  autoFarmBusy: boolean;
  autoFarmConfig: AutoFarmConfigDto;
  autoFarmConfigBusy: boolean;
  autoFarmLogs: AutoFarmLogItem[];
  autoFarmSessionGold: number;
  autoFarmSessionXp: number;
  autoFarmNextDueSec: number | null;
  lastForestFind: ForestFindRecord | null;
  toast: ToastMessage | null;

  bootstrapSession: () => Promise<void>;
  startAsGuest: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (username: string, email: string, password: string) => Promise<void>;
  linkGuestAccount: (email: string, password: string, username?: string) => Promise<boolean>;
  logout: () => void;
  clearAuthError: () => void;

  selectPlot: (plotIndex: number | null) => void;
  setTool: (tool: FarmTool) => void;
  setSelectedCropId: (cropId: string) => void;
  openModal: (modal: ActiveModal) => void;
  closeModal: () => void;
  talkToNpc: (npcId: string) => Promise<void>;
  closeDialogue: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: () => void;

  performPlotAction: (plotIndex: number, explicitTool?: FarmTool) => Promise<boolean>;
  buyItem: (itemId: string, quantity: number) => Promise<boolean>;
  sellItem: (itemId: string, quantity: number) => Promise<boolean>;
  claimQuest: (questId: string) => Promise<boolean>;
  repairBuilding: (buildingId: string) => Promise<boolean>;
  buyAnimal: (animalType: string) => Promise<boolean>;
  feedAnimal: (slotIndex: number) => Promise<boolean>;
  collectAnimal: (slotIndex: number) => Promise<boolean>;
  deliverOrder: (slotIndex: number) => Promise<boolean>;
  refreshOrder: (slotIndex: number) => Promise<boolean>;
  giftNpc: (npcId: string, itemId: string) => Promise<boolean>;
  forageSpot: (spotIndex: number) => Promise<boolean>;
  fishAtLake: () => Promise<boolean>;
  mineNode: (nodeIndex: number) => Promise<boolean>;
  craftRecipe: (recipeId: string) => Promise<boolean>;
  upgradeTool: () => Promise<boolean>;
  toggleDecoration: (decorationId: string) => Promise<boolean>;
  claimAchievement: (achievementId: string) => Promise<boolean>;
  claimDailyQuest: (dailyId: string) => Promise<boolean>;
  toggleAutoFarm: () => void;
  runAutoFarmCycle: (manual?: boolean) => Promise<void>;
  loadAutoFarmConfig: () => Promise<void>;
  updateAutoFarmConfig: (patch: Partial<AutoFarmConfigDto>) => Promise<void>;
  resetAutoFarmLogs: () => void;
}

function createEmptyMountainState(): MountainStateDto {
  return {
    nodes: MINE_NODES.map((n) => ({
      nodeIndex: n.nodeIndex,
      name: n.name,
      readyAt: null,
    })),
  };
}

function createEmptyForestState(): ForestStateDto {
  return {
    spots: FOREST_SPOTS.map((s) => ({
      spotIndex: s.spotIndex,
      name: s.name,
      readyAt: null,
    })),
    fishingReadyAt: null,
  };
}

function createBackdropPlots(): FarmPlotDto[] {
  return Array.from({ length: 12 }, (_, i) => ({
    plotIndex: i,
    x: i % 4,
    y: Math.floor(i / 4),
    state: i < 5 ? PlotState.WEEDS : PlotState.EMPTY,
    cropId: null,
    plantedAt: null,
    harvestableAt: null,
  }));
}

let toastTimer: number | undefined;
let toastSeq = 0;
let autoLogSeq = 0;

function computeOffset(serverTimeIso: string): number {
  const parsed = Date.parse(serverTimeIso);
  return Number.isNaN(parsed) ? 0 : parsed - Date.now();
}

function syncCanvasInputLock(state: {
  authStatus: GameStoreState['authStatus'];
  activeModal: ActiveModal;
  activeDialogue: NpcDialogueResponseDto | null;
}) {
  const locked =
    state.authStatus !== 'authenticated' ||
    state.activeModal !== null ||
    state.activeDialogue !== null;
  gameEventBus.emit('input:lock', { locked });
}

function applySnapshot(snapshot: GameStateSnapshotDto) {
  return {
    authStatus: 'authenticated' as const,
    authBusy: false,
    authError: null,
    player: snapshot.player,
    enabledFeatures: snapshot.enabledFeatures ?? [],
    plots: snapshot.plots,
    inventory: snapshot.inventory,
    quests: snapshot.quests,
    animals: snapshot.animals ?? [],
    orders: snapshot.orders ?? [],
    relationships: snapshot.relationships ?? [],
    forest: snapshot.forest ?? createEmptyForestState(),
    mountain: snapshot.mountain ?? createEmptyMountainState(),
    dailyQuests: snapshot.dailyQuests ?? [],
    serverTimeOffsetMs: computeOffset(snapshot.serverTime),
  };
}

function findNewlyCompletedQuest(
  prevQuests: PlayerQuestDto[],
  nextQuests: PlayerQuestDto[],
): PlayerQuestDto | null {
  const prevStatus = new Map(prevQuests.map((q) => [q.questId, q.status]));
  return (
    nextQuests.find(
      (q) =>
        q.status === QuestStatus.COMPLETED &&
        prevStatus.get(q.questId) !== QuestStatus.COMPLETED,
    ) ?? null
  );
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  authStatus: 'loading',
  authBusy: false,
  authError: null,

  player: null,
  enabledFeatures: [],
  plots: createBackdropPlots(),
  inventory: [],
  quests: [],
  animals: [],
  orders: [],
  relationships: [],
  forest: createEmptyForestState(),
  mountain: createEmptyMountainState(),
  dailyQuests: [],
  serverTimeOffsetMs: 0,

  selectedPlotIndex: null,
  selectedTool: 'CLEAR',
  selectedCropId: 'wheat',
  activeModal: null,
  activeDialogue: null,
  busyPlotIndex: null,
  shopBusy: false,
  questBusyId: null,
  repairBusyId: null,
  livestockBusy: false,
  orderBusySlot: null,
  giftBusy: false,
  forestBusy: false,
  mountainBusy: false,
  festivalBusy: false,
  autoFarmEnabled: false,
  autoFarmBusy: false,
  autoFarmConfig: DEFAULT_AUTO_FARM_CONFIG,
  autoFarmConfigBusy: false,
  autoFarmLogs: [],
  autoFarmSessionGold: 0,
  autoFarmSessionXp: 0,
  autoFarmNextDueSec: null,
  lastForestFind: null,
  toast: null,

  showToast: (text, tone = 'info') => {
    const id = ++toastSeq;
    set({ toast: { id, text, tone } });
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3600);
  },

  dismissToast: () => set({ toast: null }),

  clearAuthError: () => set({ authError: null }),

  bootstrapSession: async () => {
    const token = getStoredToken();
    if (!token) {
      set({ authStatus: 'unauthenticated' });
      syncCanvasInputLock(get());
      return;
    }

    try {
      const snapshot = await gameApi.fetchGameState();
      set(applySnapshot(snapshot));
      syncCanvasInputLock(get());
      if (snapshot.enabledFeatures?.includes(FeatureKey.AUTO_FARM)) {
        void get().loadAutoFarmConfig();
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setStoredToken(null);
      }
      set({
        authStatus: 'unauthenticated',
        authError:
          error instanceof ApiError && error.status !== 401 ? error.message : null,
      });
      syncCanvasInputLock(get());
    }
  },

  startAsGuest: async () => {
    set({ authBusy: true, authError: null });
    try {
      const res = await gameApi.guestAuth();
      setStoredToken(res.accessToken);
      set({ ...applySnapshot(res.snapshot), activeModal: null });
      syncCanvasInputLock(get());
      get().showToast(
        `Chào mừng ${res.snapshot.player.username}! Bấm vào Bác Henry hoặc bắt đầu dọn cỏ cho Q001 nhé.`,
        'success',
      );
    } catch (error) {
      set({
        authBusy: false,
        authError:
          error instanceof Error ? error.message : 'Không thể tạo tài khoản chơi ngay.',
      });
    }
  },

  loginWithEmail: async (email, password) => {
    set({ authBusy: true, authError: null });
    try {
      const res = await gameApi.login(email, password);
      setStoredToken(res.accessToken);
      set({ ...applySnapshot(res.snapshot), activeModal: null });
      syncCanvasInputLock(get());
      if (res.snapshot.enabledFeatures?.includes(FeatureKey.AUTO_FARM)) {
        void get().loadAutoFarmConfig();
      }
      get().showToast(`Đã tải trang trại của ${res.snapshot.player.username}!`, 'success');
    } catch (error) {
      set({
        authBusy: false,
        authError: error instanceof Error ? error.message : 'Đăng nhập thất bại.',
      });
    }
  },

  registerWithEmail: async (username, email, password) => {
    set({ authBusy: true, authError: null });
    try {
      const res = await gameApi.register(username, email, password);
      setStoredToken(res.accessToken);
      set({ ...applySnapshot(res.snapshot), activeModal: null });
      syncCanvasInputLock(get());
      get().showToast(`Tạo tài khoản ${res.snapshot.player.username} thành công!`, 'success');
    } catch (error) {
      set({
        authBusy: false,
        authError: error instanceof Error ? error.message : 'Đăng ký thất bại.',
      });
    }
  },

  linkGuestAccount: async (email, password, username) => {
    set({ authBusy: true, authError: null });
    try {
      const res = await gameApi.linkAccount(email, password, username);
      setStoredToken(res.accessToken);
      set({ ...applySnapshot(res.snapshot), activeModal: null });
      syncCanvasInputLock(get());
      get().showToast(
        'Đã lưu tài khoản vĩnh viễn! Bạn có thể đăng nhập trên mọi thiết bị.',
        'success',
      );
      return true;
    } catch (error) {
      set({
        authBusy: false,
        authError: error instanceof Error ? error.message : 'Liên kết tài khoản thất bại.',
      });
      return false;
    }
  },

  logout: () => {
    setStoredToken(null);
    set({
      authStatus: 'unauthenticated',
      player: null,
      enabledFeatures: [],
      plots: createBackdropPlots(),
      inventory: [],
      quests: [],
      animals: [],
      orders: [],
      relationships: [],
      forest: createEmptyForestState(),
      mountain: createEmptyMountainState(),
      dailyQuests: [],
      autoFarmEnabled: false,
      autoFarmBusy: false,
      autoFarmConfig: DEFAULT_AUTO_FARM_CONFIG,
      autoFarmLogs: [],
      autoFarmSessionGold: 0,
      autoFarmSessionXp: 0,
      autoFarmNextDueSec: null,
      lastForestFind: null,
      selectedPlotIndex: null,
      activeModal: null,
      activeDialogue: null,
      authError: null,
    });
    syncCanvasInputLock(get());
  },

  selectPlot: (selectedPlotIndex) => set({ selectedPlotIndex }),

  setTool: (selectedTool) => set({ selectedTool }),

  setSelectedCropId: (selectedCropId) => set({ selectedCropId }),

  openModal: (activeModal) => {
    set({ activeModal, activeDialogue: null, authError: null });
    syncCanvasInputLock(get());
  },

  closeModal: () => {
    set({ activeModal: null, authError: null });
    syncCanvasInputLock(get());
  },

  talkToNpc: async (npcId) => {
    if (get().authStatus !== 'authenticated') return;
    const prevQuests = get().quests;
    try {
      const dialogue = await gameApi.talkToNpc(npcId);
      set({
        activeDialogue: dialogue,
        activeModal: null,
        quests: dialogue.quests,
        relationships: dialogue.relationships,
        serverTimeOffsetMs: computeOffset(dialogue.serverTime),
      });
      syncCanvasInputLock(get());

      const completed = findNewlyCompletedQuest(prevQuests, dialogue.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Hoàn thành ${def?.code ?? completed.questId} – ${def?.title ?? ''}! Hãy bấm Nhận thưởng.`,
          'success',
        );
      }
    } catch (error) {
      get().showToast(
        error instanceof Error ? error.message : 'Không thể trò chuyện lúc này.',
        'error',
      );
    }
  },

  closeDialogue: () => {
    set({ activeDialogue: null });
    syncCanvasInputLock(get());
  },

  performPlotAction: async (plotIndex, explicitTool) => {
    const state = get();
    if (state.authStatus !== 'authenticated') return false;
    if (state.busyPlotIndex === plotIndex) return false;

    const tool = explicitTool ?? state.selectedTool;
    if (tool === 'INSPECT') return false;

    const plot = state.plots.find((p) => p.plotIndex === plotIndex);
    if (!plot) return false;

    const prevQuests = state.quests;
    set({ busyPlotIndex: plotIndex });
    try {
      if (tool === 'CLEAR') {
        const res = await gameApi.clearPlot(plotIndex);
        soundFx.playClear();
        gameEventBus.emit('farm:fx', {
          kind: 'CLEAR',
          plotIndex,
          xpGained: res.xpGained,
        });
        set((s) => ({
          plots: s.plots.map((p) => (p.plotIndex === plotIndex ? res.plot : p)),
          player: res.player,
          inventory: res.inventory,
          quests: res.quests,
          serverTimeOffsetMs: computeOffset(res.serverTime),
          busyPlotIndex: null,
        }));
        const completed = findNewlyCompletedQuest(prevQuests, res.quests);
        if (completed) {
          const def = QUESTS_BY_ID.get(completed.questId);
          get().showToast(
            `Hoàn thành ${def?.code} – ${def?.title}! Bấm Nhận thưởng ở bảng nhiệm vụ.`,
            'success',
          );
        } else {
          const dropText = res.droppedItems
            .map((d) => `+${d.quantity} ${ITEMS_BY_ID.get(d.itemId)?.name ?? d.itemId}`)
            .join(', ');
          get().showToast(
            res.leveledUp
              ? `Dọn sạch đất (${dropText}) · Lên cấp ${res.player.level}!`
              : `Dọn sạch đất: ${dropText}, +${res.xpGained} XP`,
            'success',
          );
        }
        return true;
      }

      if (tool === 'PLANT') {
        const crop = CROPS_BY_ID.get(state.selectedCropId);
        const res = await gameApi.plantCrop(plotIndex, state.selectedCropId);
        soundFx.playPlant();
        gameEventBus.emit('farm:fx', {
          kind: 'PLANT',
          plotIndex,
          cropId: state.selectedCropId,
          itemName: crop?.name ?? state.selectedCropId,
        });
        set((s) => ({
          plots: s.plots.map((p) => (p.plotIndex === plotIndex ? res.plot : p)),
          inventory: res.inventory,
          quests: res.quests,
          serverTimeOffsetMs: computeOffset(res.serverTime),
          busyPlotIndex: null,
        }));
        const completed = findNewlyCompletedQuest(prevQuests, res.quests);
        if (completed) {
          const def = QUESTS_BY_ID.get(completed.questId);
          get().showToast(`Hoàn thành ${def?.code} – ${def?.title}! Bấm Nhận thưởng.`, 'success');
        } else {
          get().showToast(
            `Đã gieo ${crop?.name ?? state.selectedCropId} (${crop?.growthDurationSec ?? 0}s chín)`,
            'success',
          );
        }
        return true;
      }

      if (tool === 'HARVEST') {
        const harvestedCropId = plot.cropId;
        const res = await gameApi.harvestPlot(plotIndex);
        soundFx.playHarvest();
        const harvestedItemName =
          ITEMS_BY_ID.get(res.harvested.itemId)?.name ?? res.harvested.itemId;
        gameEventBus.emit('farm:fx', {
          kind: 'HARVEST',
          plotIndex,
          cropId: harvestedCropId ?? res.harvested.itemId,
          itemName: harvestedItemName,
          quantity: res.harvested.quantity,
          xpGained: res.xpGained,
        });
        set((s) => ({
          plots: s.plots.map((p) => (p.plotIndex === plotIndex ? res.plot : p)),
          player: res.player,
          inventory: res.inventory,
          quests: res.quests,
          serverTimeOffsetMs: computeOffset(res.serverTime),
          busyPlotIndex: null,
        }));
        const completed = findNewlyCompletedQuest(prevQuests, res.quests);
        if (completed) {
          const def = QUESTS_BY_ID.get(completed.questId);
          get().showToast(
            `Hoàn thành ${def?.code} – ${def?.title}! Bấm Nhận thưởng ngay.`,
            'success',
          );
        } else {
          const itemName = ITEMS_BY_ID.get(res.harvested.itemId)?.name ?? res.harvested.itemId;
          get().showToast(
            res.leveledUp
              ? `Thu hoạch +${res.harvested.quantity} ${itemName} · Chúc mừng lên cấp ${res.player.level}!`
              : `Thu hoạch +${res.harvested.quantity} ${itemName}, +${res.xpGained} XP`,
            'success',
          );
        }
        return true;
      }

      set({ busyPlotIndex: null });
      return false;
    } catch (error) {
      set({ busyPlotIndex: null });
      if (error instanceof ApiError && error.status === 401) {
        get().logout();
      }
      get().showToast(
        error instanceof Error ? error.message : 'Thao tác thất bại, vui lòng thử lại.',
        'error',
      );
      return false;
    }
  },

  buyItem: async (itemId, quantity) => {
    if (get().shopBusy) return false;
    const prevQuests = get().quests;
    set({ shopBusy: true });
    try {
      const res = await gameApi.buyItem(itemId, quantity);
      soundFx.playCoin();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        shopBusy: false,
      });
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      const itemName = ITEMS_BY_ID.get(itemId)?.name ?? itemId;
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(`Đã mua ${quantity} ${itemName} · Hoàn thành ${def?.code}!`, 'success');
      } else {
        get().showToast(`Đã mua ${quantity} ${itemName} (-${res.totalGold}G)`, 'success');
      }
      return true;
    } catch (error) {
      set({ shopBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể mua vật phẩm.',
        'error',
      );
      return false;
    }
  },

  sellItem: async (itemId, quantity) => {
    if (get().shopBusy) return false;
    const prevQuests = get().quests;
    set({ shopBusy: true });
    try {
      const res = await gameApi.sellItem(itemId, quantity);
      soundFx.playCoin();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        shopBusy: false,
      });
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      const itemName = ITEMS_BY_ID.get(itemId)?.name ?? itemId;
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Đã bán ${quantity} ${itemName} (+${res.totalGold}G) · Hoàn thành ${def?.code}!`,
          'success',
        );
      } else {
        get().showToast(`Đã bán ${quantity} ${itemName} (+${res.totalGold}G)`, 'success');
      }
      return true;
    } catch (error) {
      set({ shopBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể bán vật phẩm.',
        'error',
      );
      return false;
    }
  },

  claimQuest: async (questId) => {
    if (get().questBusyId) return false;
    set({ questBusyId: questId });
    try {
      const res = await gameApi.claimQuest(questId);
      soundFx.playCoin();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        questBusyId: null,
      });
      const def = QUESTS_BY_ID.get(questId);
      const parts: string[] = [];
      if (res.rewards.gold > 0) parts.push(`+${res.rewards.gold}G`);
      if (res.rewards.exp > 0) parts.push(`+${res.rewards.exp} XP`);
      for (const item of res.rewards.items) {
        parts.push(`+${item.quantity} ${ITEMS_BY_ID.get(item.itemId)?.name ?? item.itemId}`);
      }
      if (res.rewards.unlockFeatures.includes('resident_jack_return')) {
        parts.push('Thợ rèn Jack đã trở về thung lũng!');
      }
      if (res.rewards.unlockFeatures.includes('chapter_03_forest')) {
        parts.push('Mở khóa Khu rừng phía Đông & gặp Luna!');
      }
      const nextMsg =
        res.unlockedQuestIds.length > 0
          ? ` · Mở ${res.unlockedQuestIds.map((id) => QUESTS_BY_ID.get(id)?.code ?? id).join(', ')}`
          : '';
      get().showToast(
        `Nhận thưởng ${def?.code ?? questId}: ${parts.join(', ')}${nextMsg}`,
        'success',
      );
      return true;
    } catch (error) {
      set({ questBusyId: null });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể nhận thưởng nhiệm vụ.',
        'error',
      );
      return false;
    }
  },

  repairBuilding: async (buildingId) => {
    if (get().repairBusyId) return false;
    set({ repairBusyId: buildingId });
    try {
      const res = await gameApi.repairBuilding(buildingId);
      soundFx.playCoin();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        repairBusyId: null,
        activeModal: null,
      });
      syncCanvasInputLock(get());
      const def = BUILDINGS_BY_ID.get(buildingId);
      get().showToast(
        `Đã khôi phục ${def?.name ?? buildingId}! Hãy nhìn sự thay đổi trên trang trại!`,
        'success',
      );
      return true;
    } catch (error) {
      set({ repairBusyId: null });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể sửa công trình.',
        'error',
      );
      return false;
    }
  },

  buyAnimal: async (animalType) => {
    if (get().livestockBusy) return false;
    set({ livestockBusy: true });
    try {
      const res = await gameApi.buyAnimal(animalType);
      soundFx.playAnimalSound(animalType, 0.95);
      const newestSlot = res.animals[res.animals.length - 1]?.slotIndex ?? 0;
      gameEventBus.emit('animal:fx', {
        kind: 'BUY',
        slotIndex: newestSlot,
        animalType,
      });
      set({
        animals: res.animals,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        livestockBusy: false,
      });
      const def = ANIMALS_BY_ID.get(animalType);
      get().showToast(`Chào đón ${def?.name ?? animalType} về chuồng trại!`, 'success');
      return true;
    } catch (error) {
      set({ livestockBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể mua vật nuôi.',
        'error',
      );
      return false;
    }
  },

  feedAnimal: async (slotIndex) => {
    if (get().livestockBusy) return false;
    set({ livestockBusy: true });
    try {
      const animalBefore = get().animals.find((a) => a.slotIndex === slotIndex);
      const res = await gameApi.feedAnimal(slotIndex);
      soundFx.playAnimalSound(animalBefore?.animalType ?? 'chicken', 0.85);
      gameEventBus.emit('animal:fx', {
        kind: 'FEED',
        slotIndex,
        animalType: animalBefore?.animalType ?? 'chicken',
      });
      set({
        animals: res.animals,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        livestockBusy: false,
      });
      get().showToast('Đã cho vật nuôi ăn! Chờ một chút để thu hoạch nhé.', 'success');
      return true;
    } catch (error) {
      set({ livestockBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể cho ăn lúc này.',
        'error',
      );
      return false;
    }
  },

  collectAnimal: async (slotIndex) => {
    if (get().livestockBusy) return false;
    const prevQuests = get().quests;
    set({ livestockBusy: true });
    try {
      const animalBefore = get().animals.find((a) => a.slotIndex === slotIndex);
      const res = await gameApi.collectAnimal(slotIndex);
      soundFx.playHarvest();
      soundFx.playAnimalSound(animalBefore?.animalType ?? 'chicken', 0.85);
      if (res.collected) {
        gameEventBus.emit('animal:fx', {
          kind: 'COLLECT',
          slotIndex,
          animalType: animalBefore?.animalType ?? 'chicken',
          itemName: ITEMS_BY_ID.get(res.collected.itemId)?.name ?? res.collected.itemId,
          quantity: res.collected.quantity,
          xpGained: res.xpGained,
        });
      }
      set({
        animals: res.animals,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        livestockBusy: false,
      });
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(`Hoàn thành ${def?.code} – ${def?.title}! Bấm Nhận thưởng.`, 'success');
      } else if (res.collected) {
        const itemName = ITEMS_BY_ID.get(res.collected.itemId)?.name ?? res.collected.itemId;
        get().showToast(
          `Thu hoạch +${res.collected.quantity} ${itemName}, +${res.xpGained ?? 0} XP!`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ livestockBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể thu hoạch sản phẩm.',
        'error',
      );
      return false;
    }
  },

  deliverOrder: async (slotIndex) => {
    if (get().orderBusySlot !== null) return false;
    const prevQuests = get().quests;
    set({ orderBusySlot: slotIndex });
    try {
      const res = await gameApi.deliverOrder(slotIndex);
      soundFx.playCoin();
      set({
        orders: res.orders,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        relationships: res.relationships,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        orderBusySlot: null,
      });
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Giao đơn +${res.deliveredGold ?? 0}G · Hoàn thành ${def?.code}!`,
          'success',
        );
      } else {
        get().showToast(
          `Giao đơn thành công! +${res.deliveredGold ?? 0}G, +${res.xpGained ?? 0} XP, +15 Thân thiết`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ orderBusySlot: null });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể giao đơn hàng.',
        'error',
      );
      return false;
    }
  },

  refreshOrder: async (slotIndex) => {
    if (get().orderBusySlot !== null) return false;
    set({ orderBusySlot: slotIndex });
    try {
      const res = await gameApi.refreshOrder(slotIndex);
      set({
        orders: res.orders,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        orderBusySlot: null,
      });
      get().showToast('Đã làm mới đơn hàng mới trên bảng của Mia!', 'info');
      return true;
    } catch (error) {
      set({ orderBusySlot: null });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể đổi đơn hàng.',
        'error',
      );
      return false;
    }
  },

  giftNpc: async (npcId, itemId) => {
    if (get().giftBusy) return false;
    const prevQuests = get().quests;
    set({ giftBusy: true });
    try {
      const res = await gameApi.giftNpc(npcId, itemId);
      set({
        relationships: res.relationships,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        giftBusy: false,
      });
      const npcName = CHARACTERS_BY_ID.get(npcId)?.name ?? npcId;
      const itemName = ITEMS_BY_ID.get(itemId)?.name ?? itemId;
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `${npcName} rất thích ${itemName} (+${res.pointsGained} tim) · Hoàn thành ${def?.code}!`,
          'success',
        );
      } else {
        get().showToast(
          res.isFavorite
            ? `${npcName} cực kỳ thích ${itemName}! (+${res.pointsGained} Thân thiết ♥)`
            : `${npcName} cảm ơn món quà ${itemName} (+${res.pointsGained} Thân thiết)`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ giftBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể tặng quà lúc này.',
        'error',
      );
      return false;
    }
  },

  forageSpot: async (spotIndex) => {
    if (get().forestBusy) return false;
    const prevQuests = get().quests;
    set({ forestBusy: true });
    try {
      const res = await gameApi.forageSpot(spotIndex);
      soundFx.playForage();
      set({
        forest: res.forest,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        forestBusy: false,
        lastForestFind: {
          kind: 'FORAGE',
          itemId: res.foundItem.itemId,
          xpGained: res.xpGained,
          isNewDiscovery: res.isNewDiscovery,
          at: Date.now(),
        },
      });
      const itemName = ITEMS_BY_ID.get(res.foundItem.itemId)?.name ?? res.foundItem.itemId;
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Hái được ${itemName} · Hoàn thành ${def?.code} – ${def?.title}!`,
          'success',
        );
      } else {
        get().showToast(
          res.isNewDiscovery
            ? `Khám phá mới! +1 ${itemName} (Ghi vào Sổ tay Luna, +${res.xpGained} XP)`
            : `Hái được +1 ${itemName}, +${res.xpGained} XP`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ forestBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể hái thực vật tại điểm này.',
        'error',
      );
      return false;
    }
  },

  fishAtLake: async () => {
    if (get().forestBusy) return false;
    const prevQuests = get().quests;
    set({ forestBusy: true });
    try {
      const res = await gameApi.fishAtLake();
      soundFx.playFishCatch();
      set({
        forest: res.forest,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        forestBusy: false,
        lastForestFind: {
          kind: 'FISH',
          itemId: res.caughtFish.itemId,
          xpGained: res.xpGained,
          isNewDiscovery: res.isNewDiscovery,
          at: Date.now(),
        },
      });
      const fishName = ITEMS_BY_ID.get(res.caughtFish.itemId)?.name ?? res.caughtFish.itemId;
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Câu được ${fishName} · Hoàn thành ${def?.code} – ${def?.title}!`,
          'success',
        );
      } else {
        get().showToast(
          res.isNewDiscovery
            ? `Loài cá mới! Câu được ${fishName} (+${res.xpGained} XP)`
            : `Câu được 1 ${fishName}, +${res.xpGained} XP`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ forestBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể câu cá lúc này.',
        'error',
      );
      return false;
    }
  },

  mineNode: async (nodeIndex) => {
    if (get().mountainBusy) return false;
    const prevQuests = get().quests;
    set({ mountainBusy: true });
    try {
      const res = await gameApi.mineNode(nodeIndex);
      soundFx.playClear();
      set({
        mountain: res.mountain,
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        dailyQuests: res.dailyQuests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        mountainBusy: false,
      });
      const oreName = ITEMS_BY_ID.get(res.foundOre.itemId)?.name ?? res.foundOre.itemId;
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Đào được ${oreName} · Hoàn thành ${def?.code} – ${def?.title}!`,
          'success',
        );
      } else {
        get().showToast(`Khai thác được +1 ${oreName} (+${res.xpGained} XP)`, 'success');
      }
      return true;
    } catch (error) {
      set({ mountainBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể khai thác mạch này.',
        'error',
      );
      return false;
    }
  },

  craftRecipe: async (recipeId) => {
    if (get().mountainBusy) return false;
    const prevQuests = get().quests;
    set({ mountainBusy: true });
    try {
      const res = await gameApi.craftRecipe(recipeId);
      soundFx.playCoin();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        dailyQuests: res.dailyQuests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        mountainBusy: false,
      });
      const recipe = RECIPES_BY_ID.get(recipeId);
      const completed = findNewlyCompletedQuest(prevQuests, res.quests);
      if (completed) {
        const def = QUESTS_BY_ID.get(completed.questId);
        get().showToast(
          `Chế tác ${recipe?.name ?? recipeId} · Hoàn thành ${def?.code}!`,
          'success',
        );
      } else {
        get().showToast(
          `Chế tác thành công +1 ${recipe?.name ?? recipeId} (+${res.xpGained} XP)!`,
          'success',
        );
      }
      return true;
    } catch (error) {
      set({ mountainBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể chế tác công thức này.',
        'error',
      );
      return false;
    }
  },

  upgradeTool: async () => {
    if (get().mountainBusy) return false;
    set({ mountainBusy: true });
    try {
      const res = await gameApi.upgradeTool();
      soundFx.playHarvest();
      set({
        player: res.player,
        inventory: res.inventory,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        mountainBusy: false,
      });
      const tierDef = TOOL_TIERS_BY_TIER.get(res.newTier);
      get().showToast(
        `Nâng cấp thành công: ${tierDef?.name ?? `Cấp ${res.newTier}`}!`,
        'success',
      );
      return true;
    } catch (error) {
      set({ mountainBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể nâng cấp công cụ.',
        'error',
      );
      return false;
    }
  },

  toggleDecoration: async (decorationId) => {
    if (get().festivalBusy) return false;
    set({ festivalBusy: true });
    try {
      const res = await gameApi.toggleDecoration(decorationId);
      soundFx.playPlant();
      set({
        player: res.player,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        festivalBusy: false,
      });
      const name = ITEMS_BY_ID.get(decorationId)?.name ?? decorationId;
      get().showToast(
        res.placed ? `Đã đặt ${name} lên trang trại!` : `Đã cất ${name} vào kho.`,
        'success',
      );
      return true;
    } catch (error) {
      set({ festivalBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể thay đổi trang trí.',
        'error',
      );
      return false;
    }
  },

  claimAchievement: async (achievementId) => {
    if (get().festivalBusy) return false;
    set({ festivalBusy: true });
    try {
      const res = await gameApi.claimAchievement(achievementId);
      soundFx.playCoin();
      set({
        player: res.player,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        festivalBusy: false,
      });
      const def = ACHIEVEMENTS_BY_ID.get(achievementId);
      get().showToast(
        `Nhận thành tựu "${def?.title ?? achievementId}": +${res.rewardGold}G, +${res.rewardXp} XP!`,
        'success',
      );
      return true;
    } catch (error) {
      set({ festivalBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể nhận thành tựu này.',
        'error',
      );
      return false;
    }
  },

  claimDailyQuest: async (dailyId) => {
    if (get().festivalBusy) return false;
    set({ festivalBusy: true });
    try {
      const res = await gameApi.claimDailyQuest(dailyId);
      soundFx.playCoin();
      set({
        player: res.player,
        dailyQuests: res.dailyQuests,
        quests: res.quests,
        serverTimeOffsetMs: computeOffset(res.serverTime),
        festivalBusy: false,
      });
      get().showToast(
        `Hoàn thành Nhiệm vụ Ngày! +${res.rewardGold}G, +${res.rewardXp} XP`,
        'success',
      );
      return true;
    } catch (error) {
      set({ festivalBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Chưa thể nhận thưởng nhiệm vụ ngày.',
        'error',
      );
      return false;
    }
  },

  loadAutoFarmConfig: async () => {
    if (!get().enabledFeatures.includes(FeatureKey.AUTO_FARM)) return;
    try {
      const cfg = await gameApi.getAutoFarmConfig();
      set({ autoFarmConfig: cfg });
    } catch {
      // ignore
    }
  },

  updateAutoFarmConfig: async (patch) => {
    if (!get().enabledFeatures.includes(FeatureKey.AUTO_FARM)) return;
    set({ autoFarmConfigBusy: true });
    try {
      const updated = await gameApi.updateAutoFarmConfig(patch);
      set({ autoFarmConfig: updated, autoFarmConfigBusy: false });
    } catch (error) {
      set({ autoFarmConfigBusy: false });
      get().showToast(
        error instanceof Error ? error.message : 'Không thể lưu cấu hình Auto-Cày.',
        'error',
      );
    }
  },

  resetAutoFarmLogs: () =>
    set({ autoFarmLogs: [], autoFarmSessionGold: 0, autoFarmSessionXp: 0 }),

  toggleAutoFarm: () => {
    const state = get();
    if (!state.enabledFeatures.includes(FeatureKey.AUTO_FARM)) return;
    const next = !state.autoFarmEnabled;
    set({ autoFarmEnabled: next });
    if (next) {
      void get().loadAutoFarmConfig();
      get().showToast('Đã bật Auto-Cày thông minh!', 'info');
      void get().runAutoFarmCycle();
    } else {
      get().showToast('Đã tắt Auto-Cày.', 'info');
    }
  },

  runAutoFarmCycle: async (manual = false) => {
    const state = get();
    if (
      state.authStatus !== 'authenticated' ||
      !state.enabledFeatures.includes(FeatureKey.AUTO_FARM) ||
      state.autoFarmBusy
    ) {
      return;
    }
    set({ autoFarmBusy: true });
    const prevPlots = state.plots;
    try {
      const res = await gameApi.runAutoFarm(state.selectedCropId);
      const nowLabel = new Date().toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const newLogs: AutoFarmLogItem[] = (res.actionEntries ?? []).map((entry) => ({
        id: ++autoLogSeq,
        category: entry.category,
        message: entry.message,
        timeText: nowLabel,
      }));

      // Emit flying crop animations for any plot harvested during Auto-Farm
      const nextByIdx = new Map(res.snapshot.plots.map((p) => [p.plotIndex, p]));
      for (const prev of prevPlots) {
        const next = nextByIdx.get(prev.plotIndex);
        if (
          prev.state === PlotState.GROWING &&
          prev.cropId &&
          next &&
          (next.state !== PlotState.GROWING || next.plantedAt !== prev.plantedAt)
        ) {
          const cropDef = CROPS_BY_ID.get(prev.cropId);
          gameEventBus.emit('farm:fx', {
            kind: 'HARVEST',
            plotIndex: prev.plotIndex,
            cropId: prev.cropId,
            itemName: cropDef?.name ?? prev.cropId,
            quantity: 1,
            xpGained: cropDef?.xpReward,
          });
        }
      }

      set((s) => ({
        ...applySnapshot(res.snapshot),
        autoFarmBusy: false,
        autoFarmSessionGold: s.autoFarmSessionGold + (res.deltaGold ?? 0),
        autoFarmSessionXp: s.autoFarmSessionXp + (res.deltaXp ?? 0),
        autoFarmNextDueSec: res.nextDueInSec ?? null,
        autoFarmLogs:
          newLogs.length > 0
            ? [...newLogs.reverse(), ...s.autoFarmLogs].slice(0, 24)
            : s.autoFarmLogs,
      }));

      if (res.affectedPlotIndices && res.affectedPlotIndices.length > 0) {
        gameEventBus.emit('autofarm:plots', { plotIndices: res.affectedPlotIndices });
      }

      if (res.actionsTaken.length > 0) {
        soundFx.playHarvest();
        get().showToast(`⚡ Auto-Cày: ${res.actionsTaken.slice(0, 3).join(' · ')}`, 'success');
      } else if (manual) {
        get().showToast(
          res.nextDueInSec
            ? `Mọi việc đã xong — hoạt động kế tiếp sau ~${res.nextDueInSec}s.`
            : 'Chưa có hành động nào cần chạy lúc này.',
          'info',
        );
      }
    } catch (error) {
      const revoked = error instanceof ApiError && error.status === 403;
      set((s) => ({
        autoFarmBusy: false,
        autoFarmEnabled: false,
        enabledFeatures: revoked
          ? s.enabledFeatures.filter((f) => f !== FeatureKey.AUTO_FARM)
          : s.enabledFeatures,
      }));
      get().showToast(
        error instanceof Error ? error.message : 'Auto-Cày tạm dừng do lỗi kết nối.',
        'error',
      );
    }
  },
}));
