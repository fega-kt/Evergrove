import { useEffect, useState } from 'react';
import { computeCropProgress, PlotState } from '@happy-valley/shared';
import { CROPS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

export function PlotInspector() {
  const selectedPlotIndex = useGameStore((s) => s.selectedPlotIndex);
  const plot = useGameStore((s) =>
    s.selectedPlotIndex === null
      ? null
      : s.plots.find((p) => p.plotIndex === s.selectedPlotIndex) ?? null,
  );
  const serverTimeOffsetMs = useGameStore((s) => s.serverTimeOffsetMs);
  const selectedCropId = useGameStore((s) => s.selectedCropId);
  const busyPlotIndex = useGameStore((s) => s.busyPlotIndex);
  const selectPlot = useGameStore((s) => s.selectPlot);
  const performPlotAction = useGameStore((s) => s.performPlotAction);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (selectedPlotIndex === null || !plot) return null;

  const crop = plot.cropId ? CROPS_BY_ID.get(plot.cropId) : null;
  const selectedCrop = CROPS_BY_ID.get(selectedCropId);
  const isBusy = busyPlotIndex === plot.plotIndex;

  const growth =
    plot.state === PlotState.GROWING && plot.plantedAt && plot.harvestableAt
      ? computeCropProgress(plot.plantedAt, plot.harvestableAt, nowMs + serverTimeOffsetMs)
      : null;

  return (
    <div className="pointer-events-auto fixed bottom-24 left-3 z-20 w-72 rounded-2xl border border-amber-200/30 bg-stone-900/90 p-3.5 shadow-xl backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-amber-200">
          Ô đất #{plot.plotIndex + 1}
        </span>
        <button
          type="button"
          onClick={() => selectPlot(null)}
          className="rounded-md px-2 py-0.5 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-100"
        >
          Đóng
        </button>
      </div>

      <div className="mt-2 space-y-2.5 text-xs text-stone-300">
        {plot.state === PlotState.WEEDS && (
          <>
            <p>
              Trạng thái: <strong className="text-lime-300">Cỏ dại</strong>
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void performPlotAction(plot.plotIndex, 'CLEAR')}
              className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-bold text-stone-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {isBusy ? 'Đang dọn...' : 'Dọn cỏ (+1 Gỗ, +1 Đá, +5 XP)'}
            </button>
          </>
        )}

        {plot.state === PlotState.EMPTY && (
          <>
            <p>
              Trạng thái: <strong className="text-amber-300">Đất trống</strong> — Sẵn sàng gieo hạt.
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void performPlotAction(plot.plotIndex, 'PLANT')}
              className="w-full rounded-xl bg-amber-400 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              {isBusy ? 'Đang gieo...' : `Gieo ${selectedCrop?.name ?? selectedCropId}`}
            </button>
          </>
        )}

        {plot.state === PlotState.GROWING && crop && growth && (
          <div className="space-y-2">
            <p>
              Đang trồng: <strong className="text-amber-200">{crop.name}</strong>
            </p>
            {growth.isReady ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void performPlotAction(plot.plotIndex, 'HARVEST')}
                className="w-full rounded-xl bg-yellow-400 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-yellow-300 disabled:opacity-50"
              >
                {isBusy ? 'Đang thu hoạch...' : `Thu hoạch ${crop.name} (+${crop.xpReward} XP)`}
              </button>
            ) : (
              <p>
                Còn khoảng <strong>{growth.remainingSec}s</strong> (Giai đoạn {growth.stage + 1}/4)
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
