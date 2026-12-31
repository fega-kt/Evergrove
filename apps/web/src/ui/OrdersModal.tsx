import { CHARACTERS_BY_ID, ITEMS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

const PORTRAITS: Record<string, string> = {
  henry: '/assets/sprites/npc-henry.png',
  mia: '/assets/sprites/npc-mia.png',
  jack: '/assets/sprites/npc-jack.png',
};

export function OrdersModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const orders = useGameStore((s) => s.orders);
  const inventory = useGameStore((s) => s.inventory);
  const orderBusySlot = useGameStore((s) => s.orderBusySlot);
  const closeModal = useGameStore((s) => s.closeModal);
  const deliverOrder = useGameStore((s) => s.deliverOrder);
  const refreshOrder = useGameStore((s) => s.refreshOrder);

  if (activeModal !== 'ORDERS') return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[84vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/30 bg-amber-500/15 p-1">
              <img
                src="/assets/sprites/market-stall.png"
                alt="Bảng đơn hàng"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-200">Bảng đơn hàng của Mia</h2>
              <p className="text-xs text-stone-300">
                Giao nông sản & trứng/sữa để nhận thưởng vàng cao hơn, XP và điểm thân thiết cư dân
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl bg-stone-800 px-3.5 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
          >
            Đóng
          </button>
        </div>

        <div className="mt-4 grid flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-3">
          {orders.map((order) => {
            const customer = CHARACTERS_BY_ID.get(order.customerNpcId);
            const portrait = PORTRAITS[order.customerNpcId] ?? PORTRAITS.mia;
            const canDeliver = order.items.every(
              (req) => (ownedMap.get(req.itemId) ?? 0) >= req.quantity,
            );
            const isBusy = orderBusySlot === order.slotIndex;

            return (
              <div
                key={order.slotIndex}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  canDeliver
                    ? 'border-emerald-400/60 bg-emerald-950/35'
                    : 'border-stone-700/80 bg-stone-800/80'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-12 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-200/25 bg-stone-900/70 p-0.5">
                      <img
                        src={portrait}
                        alt={customer?.name ?? order.customerNpcId}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-amber-200">
                        {customer?.name ?? order.customerNpcId}
                      </div>
                      <div className="line-clamp-2 text-[11px] leading-snug text-stone-300">
                        {order.title}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    {order.items.map((req) => {
                      const def = ITEMS_BY_ID.get(req.itemId);
                      const owned = ownedMap.get(req.itemId) ?? 0;
                      const ok = owned >= req.quantity;
                      return (
                        <div
                          key={req.itemId}
                          className="flex items-center justify-between rounded-xl bg-stone-900/80 px-2.5 py-1.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3.5 w-3.5 rounded-full border border-white/25"
                              style={{ backgroundColor: def?.colorHex ?? '#facc15' }}
                            />
                            <span className="text-stone-100">{def?.name ?? req.itemId}</span>
                          </div>
                          <span
                            className={`font-mono font-bold ${
                              ok ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {owned}/{req.quantity}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-stone-700/70 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span className="font-bold text-amber-300">+{order.rewardGold}G</span>
                    <span className="font-semibold text-lime-300">+{order.rewardXp} XP</span>
                    <span className="font-semibold text-rose-300">
                      +{order.rewardFriendship} ♥
                    </span>
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={!canDeliver || orderBusySlot !== null}
                      onClick={() => void deliverOrder(order.slotIndex)}
                      className="flex-1 rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 py-2 text-xs font-bold text-stone-950 shadow transition hover:brightness-105 disabled:opacity-40"
                    >
                      {isBusy ? 'Đang giao...' : 'Giao đơn'}
                    </button>
                    <button
                      type="button"
                      disabled={orderBusySlot !== null}
                      onClick={() => void refreshOrder(order.slotIndex)}
                      className="rounded-xl bg-stone-700 px-2.5 py-2 text-[11px] font-semibold text-stone-200 hover:bg-stone-600 disabled:opacity-40"
                    >
                      Đổi
                    </button>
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
