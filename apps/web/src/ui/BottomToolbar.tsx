import { GAME_DATA } from '@happy-valley/game-data';
import { useGameStore, type FarmTool } from '../store/useGameStore';

const TOOLS: { id: FarmTool; label: string }[] = [
  { id: 'INSPECT', label: 'Xem ô đất' },
  { id: 'CLEAR', label: 'Dọn cỏ' },
  { id: 'PLANT', label: 'Gieo hạt' },
  { id: 'HARVEST', label: 'Thu hoạch' },
];

export function BottomToolbar() {
  const selectedTool = useGameStore((s) => s.selectedTool);
  const selectedCropId = useGameStore((s) => s.selectedCropId);
  const houseRepaired = useGameStore((s) => s.worldState.houseRepaired);
  const setTool = useGameStore((s) => s.setTool);
  const setSelectedCropId = useGameStore((s) => s.setSelectedCropId);
  const toggleHouseRepairedPreview = useGameStore((s) => s.toggleHouseRepairedPreview);

  return (
    <footer className="pointer-events-none fixed right-3 bottom-3 left-3 z-20 flex flex-col items-center gap-2">
      {selectedTool === 'PLANT' && (
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-200/30 bg-stone-900/90 px-3 py-1.5 shadow-lg backdrop-blur">
          <span className="mr-1 text-xs text-stone-400">Giống cây:</span>
          {GAME_DATA.crops.map((crop) => (
            <button
              key={crop.id}
              type="button"
              onClick={() => setSelectedCropId(crop.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                selectedCropId === crop.id
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
              }`}
            >
              {crop.name} ({crop.growthDurationSec}s)
            </button>
          ))}
        </div>
      )}

      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-200/30 bg-stone-900/90 px-3 py-2 shadow-xl backdrop-blur">
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => setTool(tool.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              selectedTool === tool.id
                ? 'bg-emerald-500 text-stone-950 shadow'
                : 'bg-stone-800 text-stone-200 hover:bg-stone-700'
            }`}
          >
            {tool.label}
          </button>
        ))}

        <div className="mx-1 h-6 w-px bg-stone-700" />

        <button
          type="button"
          onClick={toggleHouseRepairedPreview}
          className="rounded-xl border border-amber-300/40 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
        >
          {houseRepaired ? 'Thử: Nhà cũ' : 'Thử: Sửa nhà'}
        </button>

        <span className="hidden pl-2 text-[11px] text-stone-400 md:inline">
          Chuột phải kéo camera · Cuộn để zoom · Bấm Bác Henry / Mia để nói chuyện
        </span>
      </div>
    </footer>
  );
}
