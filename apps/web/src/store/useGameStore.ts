import { create } from 'zustand';
import { PlotState, type FarmPlotDto, type WorldStateDto } from '@happy-valley/shared';
import { CROPS_BY_ID } from '@happy-valley/game-data';
import { gameEventBus } from '../game/eventBus';

export type FarmTool = 'INSPECT' | 'CLEAR' | 'PLANT' | 'HARVEST';

interface GameStoreState {
  playerName: string;
  gold: number;
  xp: number;
  worldState: WorldStateDto;
  plots: FarmPlotDto[];
  selectedPlotIndex: number | null;
  selectedTool: FarmTool;
  selectedCropId: string;
  activeDialogueNpcId: string | null;

  selectPlot: (plotIndex: number | null) => void;
  setTool: (tool: FarmTool) => void;
  setSelectedCropId: (cropId: string) => void;
  openDialogue: (npcId: string) => void;
  closeDialogue: () => void;
  toggleHouseRepairedPreview: () => void;
  applyPreviewToolOnPlot: (plotIndex: number) => void;
}

function createInitialPreviewPlots(): FarmPlotDto[] {
  const now = Date.now();
  const plots: FarmPlotDto[] = [];

  for (let i = 0; i < 12; i++) {
    const x = i % 4;
    const y = Math.floor(i / 4);

    if (i < 3) {
      plots.push({
        plotIndex: i,
        x,
        y,
        state: PlotState.WEEDS,
        cropId: null,
        plantedAt: null,
        harvestableAt: null,
      });
    } else if (i === 4) {
      plots.push({
        plotIndex: i,
        x,
        y,
        state: PlotState.GROWING,
        cropId: 'wheat',
        plantedAt: new Date(now - 25_000).toISOString(),
        harvestableAt: new Date(now - 5_000).toISOString(),
      });
    } else if (i === 5) {
      plots.push({
        plotIndex: i,
        x,
        y,
        state: PlotState.GROWING,
        cropId: 'carrot',
        plantedAt: new Date(now - 10_000).toISOString(),
        harvestableAt: new Date(now + 35_000).toISOString(),
      });
    } else {
      plots.push({
        plotIndex: i,
        x,
        y,
        state: PlotState.EMPTY,
        cropId: null,
        plantedAt: null,
        harvestableAt: null,
      });
    }
  }

  return plots;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  playerName: 'Nông dân mới',
  gold: 50,
  xp: 20,
  worldState: {
    houseRepaired: false,
    villageUnlocked: false,
    marketRestored: false,
    unlockedZones: ['farm'],
    flags: {},
  },
  plots: createInitialPreviewPlots(),
  selectedPlotIndex: null,
  selectedTool: 'INSPECT',
  selectedCropId: 'wheat',
  activeDialogueNpcId: null,

  selectPlot: (plotIndex) => set({ selectedPlotIndex: plotIndex }),

  setTool: (selectedTool) => set({ selectedTool }),

  setSelectedCropId: (selectedCropId) => set({ selectedCropId }),

  openDialogue: (npcId) => {
    gameEventBus.emit('input:lock', { locked: true });
    set({ activeDialogueNpcId: npcId });
  },

  closeDialogue: () => {
    gameEventBus.emit('input:lock', { locked: false });
    set({ activeDialogueNpcId: null });
  },

  toggleHouseRepairedPreview: () =>
    set((state) => ({
      worldState: {
        ...state.worldState,
        houseRepaired: !state.worldState.houseRepaired,
      },
    })),

  applyPreviewToolOnPlot: (plotIndex) => {
    const state = get();
    const plot = state.plots.find((p) => p.plotIndex === plotIndex);
    if (!plot) return;

    const now = Date.now();

    if (state.selectedTool === 'CLEAR' && plot.state === PlotState.WEEDS) {
      set({
        plots: state.plots.map((p) =>
          p.plotIndex === plotIndex ? { ...p, state: PlotState.EMPTY } : p,
        ),
        xp: state.xp + 5,
      });
      return;
    }

    if (state.selectedTool === 'PLANT' && plot.state === PlotState.EMPTY) {
      const crop = CROPS_BY_ID.get(state.selectedCropId);
      if (!crop) return;
      set({
        plots: state.plots.map((p) =>
          p.plotIndex === plotIndex
            ? {
                ...p,
                state: PlotState.GROWING,
                cropId: crop.id,
                plantedAt: new Date(now).toISOString(),
                harvestableAt: new Date(now + crop.growthDurationSec * 1000).toISOString(),
              }
            : p,
        ),
      });
      return;
    }

    if (
      state.selectedTool === 'HARVEST' &&
      plot.state === PlotState.GROWING &&
      plot.harvestableAt &&
      Date.parse(plot.harvestableAt) <= now
    ) {
      const crop = plot.cropId ? CROPS_BY_ID.get(plot.cropId) : undefined;
      set({
        plots: state.plots.map((p) =>
          p.plotIndex === plotIndex
            ? {
                ...p,
                state: PlotState.EMPTY,
                cropId: null,
                plantedAt: null,
                harvestableAt: null,
              }
            : p,
        ),
        gold: state.gold + (crop ? 22 : 10),
        xp: state.xp + (crop?.xpReward ?? 10),
      });
    }
  },
}));
