import { AnimalState, QuestStatus } from '@happy-valley/shared';
import { GAME_DATA } from '@happy-valley/game-data';
import { useGameStore, type FarmTool } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

const TOOLS: { id: FarmTool; label: string }[] = [
  { id: 'CLEAR', label: 'Dọn cỏ' },
  { id: 'PLANT', label: 'Gieo hạt' },
  { id: 'HARVEST', label: 'Thu hoạch' },
  { id: 'INSPECT', label: 'Xem ô đất' },
];

export function BottomToolbar() {
  const player = useGameStore((s) => s.player);
  const inventory = useGameStore((s) => s.inventory);
  const quests = useGameStore((s) => s.quests);
  const animals = useGameStore((s) => s.animals);
  const orders = useGameStore((s) => s.orders);
  const forest = useGameStore((s) => s.forest);
  const mountain = useGameStore((s) => s.mountain);
  const dailyQuests = useGameStore((s) => s.dailyQuests);
  const serverTimeOffsetMs = useGameStore((s) => s.serverTimeOffsetMs);
  const selectedTool = useGameStore((s) => s.selectedTool);
  const selectedCropId = useGameStore((s) => s.selectedCropId);
  const setTool = useGameStore((s) => s.setTool);
  const setSelectedCropId = useGameStore((s) => s.setSelectedCropId);
  const openModal = useGameStore((s) => s.openModal);

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));
  const totalItems = inventory.reduce((sum, i) => sum + i.quantity, 0);
  const playerLevel = player?.level ?? 1;
  const nowMs = Date.now() + serverTimeOffsetMs;

  const claimableCount = quests.filter((q) => q.status === QuestStatus.COMPLETED).length;
  const deliverableOrdersCount = orders.filter((o) =>
    o.items.every((req) => (ownedMap.get(req.itemId) ?? 0) >= req.quantity),
  ).length;
  const readyAnimalsCount = animals.filter(
    (a) => a.state === AnimalState.PRODUCING && a.readyAt && Date.parse(a.readyAt) <= nowMs,
  ).length;
  const forestUnlocked =
    Boolean(player?.worldState.forestUnlocked) ||
    Boolean(player?.worldState.bridgeRepaired) ||
    playerLevel >= 5;
  const readyForestSpotsCount = forestUnlocked
    ? forest.spots.filter((s) => !s.readyAt || Date.parse(s.readyAt) <= nowMs).length
    : 0;
  const mountainUnlocked =
    Boolean(player?.worldState.mountainUnlocked) ||
    Boolean(player?.worldState.forgeRestored) ||
    playerLevel >= 6;
  const readyMineNodesCount = mountainUnlocked
    ? mountain.nodes.filter((n) => !n.readyAt || Date.parse(n.readyAt) <= nowMs).length
    : 0;
  const claimableDailiesCount = dailyQuests.filter(
    (d) => !d.claimed && d.progress >= d.targetQuantity,
  ).length;

  const anyBuildingRepairable =
    player !== null &&
    GAME_DATA.buildings.some(
      (b) =>
        !player.worldState[b.worldFlagKey] &&
        player.level >= b.requiredLevel &&
        player.gold >= b.costGold &&
        b.costItems.every((c) => (ownedMap.get(c.itemId) ?? 0) >= c.quantity),
    );

  return (
    <footer className="pointer-events-none fixed right-3 bottom-3 left-3 z-20 flex flex-col items-center gap-2">
      {selectedTool === 'PLANT' && (
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200/30 bg-stone-900/90 px-3 py-2 shadow-lg backdrop-blur">
          <span className="mr-1 text-xs text-stone-400">Hạt giống:</span>
          {GAME_DATA.crops.map((crop) => {
            const count = ownedMap.get(crop.seedItemId) ?? 0;
            const locked = playerLevel < crop.unlockLevel;
            return (
              <button
                key={crop.id}
                type="button"
                disabled={locked}
                onClick={() => setSelectedCropId(crop.id)}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  locked
                    ? 'cursor-not-allowed bg-stone-900 text-stone-500'
                    : selectedCropId === crop.id
                      ? 'bg-amber-400 font-bold text-stone-950'
                      : count > 0
                        ? 'bg-stone-800 text-stone-100 hover:bg-stone-700'
                        : 'bg-stone-800/70 text-stone-400 hover:bg-stone-700'
                }`}
              >
                <ItemIcon itemId={crop.seedItemId} size="xs" />
                <span>
                  {crop.name} {locked ? `(Lv.${crop.unlockLevel})` : `×${count}`}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => openModal('SHOP')}
            className="ml-1 rounded-lg border border-amber-300/40 bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
          >
            + Mua hạt
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-amber-200/30 bg-stone-900/90 px-3 py-2 shadow-xl backdrop-blur">
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => setTool(tool.id)}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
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
          onClick={() => openModal('INVENTORY')}
          className="rounded-xl border border-emerald-300/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
        >
          Kho ({totalItems})
        </button>

        <button
          type="button"
          onClick={() => openModal('SHOP')}
          className="rounded-xl border border-amber-300/40 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
        >
          Quầy Mia
        </button>

        <button
          type="button"
          onClick={() => openModal('ORDERS')}
          className="rounded-xl border border-orange-300/40 bg-orange-500/20 px-3 py-2 text-xs font-semibold text-orange-200 transition hover:bg-orange-500/30"
        >
          Đơn hàng
          {deliverableOrdersCount > 0 && (
            <span className="ml-1.5 rounded-full bg-emerald-400 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {deliverableOrdersCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('LIVESTOCK')}
          className="rounded-xl border border-lime-300/40 bg-lime-500/15 px-3 py-2 text-xs font-semibold text-lime-200 transition hover:bg-lime-500/25"
        >
          Chuồng trại
          {readyAnimalsCount > 0 && (
            <span className="ml-1.5 rounded-full bg-yellow-300 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {readyAnimalsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('FOREST')}
          className="rounded-xl border border-teal-300/40 bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 transition hover:bg-teal-500/25"
        >
          Khu rừng
          {readyForestSpotsCount > 0 && (
            <span className="ml-1.5 rounded-full bg-teal-300 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {readyForestSpotsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('MOUNTAIN')}
          className="rounded-xl border border-orange-300/40 bg-orange-500/15 px-3 py-2 text-xs font-semibold text-orange-200 transition hover:bg-orange-500/25"
        >
          Mỏ &amp; Lò rèn
          {readyMineNodesCount > 0 && (
            <span className="ml-1.5 rounded-full bg-orange-300 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {readyMineNodesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('FESTIVAL')}
          className="rounded-xl border border-pink-300/40 bg-pink-500/15 px-3 py-2 text-xs font-semibold text-pink-200 transition hover:bg-pink-500/25"
        >
          Lễ hội
          {claimableDailiesCount > 0 && (
            <span className="ml-1.5 rounded-full bg-pink-300 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {claimableDailiesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('BUILDINGS')}
          className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            anyBuildingRepairable
              ? 'border-yellow-300 bg-yellow-400/25 text-yellow-200 shadow'
              : 'border-sky-300/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
          }`}
        >
          Công trình
          {anyBuildingRepairable && (
            <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-yellow-300" />
          )}
        </button>

        <button
          type="button"
          onClick={() => openModal('QUESTS')}
          className="rounded-xl border border-purple-300/35 bg-purple-500/15 px-3 py-2 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25"
        >
          Nhiệm vụ
          {claimableCount > 0 && (
            <span className="ml-1.5 rounded-full bg-lime-400 px-1.5 py-0.5 text-[10px] font-bold text-stone-950">
              {claimableCount}
            </span>
          )}
        </button>
      </div>
    </footer>
  );
}
