import { GAME_DATA, ITEMS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

export function BuildingModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const inventory = useGameStore((s) => s.inventory);
  const repairBusyId = useGameStore((s) => s.repairBusyId);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const repairBuilding = useGameStore((s) => s.repairBuilding);

  if (activeModal !== 'BUILDINGS' || !player) return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[84vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-amber-200">Khôi phục công trình thung lũng</h2>
            <p className="text-xs text-stone-400">
              Sửa công trình sẽ thay đổi trực tiếp diện mạo Happy Valley và lưu vĩnh viễn
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openModal('SHOP')}
              className="rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              Mua gỗ/đá
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl bg-stone-800 px-3.5 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
            >
              Đóng
            </button>
          </div>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {GAME_DATA.buildings.map((building) => {
            const isRepaired = Boolean(player.worldState[building.worldFlagKey]);
            const levelOk = player.level >= building.requiredLevel;
            const goldOk = player.gold >= building.costGold;
            const itemsOk = building.costItems.every(
              (c) => (ownedMap.get(c.itemId) ?? 0) >= c.quantity,
            );
            const canRepair = !isRepaired && levelOk && goldOk && itemsOk;
            const previewImg =
              building.id === 'farmhouse'
                ? isRepaired
                  ? '/assets/sprites/house-repaired.png'
                  : '/assets/sprites/house-damaged.png'
                : building.id === 'livestock_barn'
                  ? '/assets/sprites/barn-coop.png'
                  : building.id === 'forest_bridge'
                    ? '/assets/sprites/forest-bridge.png'
                    : building.id === 'blacksmith_forge'
                      ? '/assets/sprites/blacksmith-forge.png'
                      : building.id === 'festival_stage'
                        ? '/assets/sprites/festival-stage.png'
                        : '/assets/sprites/market-stall.png';

            return (
              <div
                key={building.id}
                className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  isRepaired
                    ? 'border-emerald-400/50 bg-emerald-950/35'
                    : 'border-stone-700/80 bg-stone-800/80'
                }`}
              >
                <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/25 bg-stone-950/60 p-2">
                  <img
                    src={previewImg}
                    alt={building.name}
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-amber-100">{building.name}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isRepaired
                          ? 'bg-emerald-400/20 text-emerald-300'
                          : 'bg-amber-400/20 text-amber-200'
                      }`}
                    >
                      {isRepaired ? 'Đã khôi phục' : `Yêu cầu Lv.${building.requiredLevel}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-stone-300">{building.description}</p>

                  {!isRepaired && (
                    <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                      <span
                        className={`rounded-lg px-2.5 py-1 font-medium ${
                          goldOk
                            ? 'bg-emerald-950/70 text-emerald-200'
                            : 'bg-rose-950/70 text-rose-200'
                        }`}
                      >
                        Vàng: {player.gold}/{building.costGold}G
                      </span>
                      {building.costItems.map((cost) => {
                        const owned = ownedMap.get(cost.itemId) ?? 0;
                        const ok = owned >= cost.quantity;
                        const name = ITEMS_BY_ID.get(cost.itemId)?.name ?? cost.itemId;
                        return (
                          <span
                            key={cost.itemId}
                            className={`rounded-lg px-2.5 py-1 font-medium ${
                              ok
                                ? 'bg-emerald-950/70 text-emerald-200'
                                : 'bg-rose-950/70 text-rose-200'
                            }`}
                          >
                            {name}: {owned}/{cost.quantity}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-3 flex items-center justify-end">
                    {isRepaired ? (
                      <span className="text-xs font-semibold text-emerald-300">
                        Công trình đang hoạt động tốt trên thung lũng!
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canRepair || Boolean(repairBusyId)}
                        onClick={() => void repairBuilding(building.id)}
                        className="rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-xs font-bold text-stone-950 shadow transition hover:brightness-105 disabled:opacity-40"
                      >
                        {repairBusyId === building.id
                          ? 'Đang sửa chữa...'
                          : !levelOk
                            ? `Cần đạt Lv.${building.requiredLevel}`
                            : canRepair
                              ? `Sửa ${building.name} ngay!`
                              : 'Chưa đủ vật liệu / vàng'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
