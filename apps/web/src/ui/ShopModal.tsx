import { useState } from 'react';
import { CROPS_BY_ID, GAME_DATA, ITEMS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

export function ShopModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const inventory = useGameStore((s) => s.inventory);
  const shopBusy = useGameStore((s) => s.shopBusy);
  const closeModal = useGameStore((s) => s.closeModal);
  const buyItem = useGameStore((s) => s.buyItem);
  const sellItem = useGameStore((s) => s.sellItem);
  const [tab, setTab] = useState<'BUY' | 'SELL'>('BUY');

  if (activeModal !== 'SHOP' || !player) return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));
  const cropBySeedId = new Map(
    Array.from(CROPS_BY_ID.values()).map((c) => [c.seedItemId, c]),
  );

  const buyableItems = GAME_DATA.items.filter((item) => item.buyPrice !== null);
  const sellableOwned = inventory
    .map((entry) => ({ ...entry, def: ITEMS_BY_ID.get(entry.itemId) }))
    .filter((entry) => entry.quantity > 0 && entry.def && entry.def.sellPrice !== null);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[84vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/30 bg-amber-500/15 p-1">
              <img
                src="/assets/sprites/npc-mia.png"
                alt="Mia"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-200">Quầy hàng của Mia</h2>
              <p className="text-xs text-stone-300">
                Vàng hiện có: <strong className="text-amber-300">{player.gold}G</strong> · Cấp{' '}
                <strong>{player.level}</strong>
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

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-stone-800 p-1">
          <button
            type="button"
            onClick={() => setTab('BUY')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'BUY' ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Mua hạt giống & vật liệu
          </button>
          <button
            type="button"
            onClick={() => setTab('SELL')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'SELL' ? 'bg-emerald-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Bán nông sản ({sellableOwned.length})
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'BUY' ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {buyableItems.map((item) => {
                const price = item.buyPrice ?? 0;
                const locked = player.level < item.unlockLevel;
                const owned = ownedMap.get(item.id) ?? 0;
                const crop = cropBySeedId.get(item.id);

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl border p-3.5 ${
                      locked
                        ? 'border-stone-800 bg-stone-950/60 opacity-65'
                        : 'border-stone-700/80 bg-stone-800/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-7 w-7 shrink-0 rounded-xl border border-white/20"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-amber-50">{item.name}</span>
                            {locked && (
                              <span className="rounded bg-stone-700 px-1.5 py-0.5 text-[10px] text-amber-300">
                                Mở ở Lv.{item.unlockLevel}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400">
                            {crop
                              ? `Lớn ${crop.growthDurationSec}s · Bán nông sản ${ITEMS_BY_ID.get(crop.harvestItemId)?.sellPrice ?? 0}G · +${crop.xpReward} XP`
                              : item.description}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-stone-900 px-2 py-0.5 font-mono text-[11px] text-stone-300">
                        Có: {owned}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-stone-700/70 pt-2.5">
                      <span className="text-xs font-bold text-amber-300">{price}G</span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={locked || shopBusy || player.gold < price}
                          onClick={() => void buyItem(item.id, 1)}
                          className="rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-40"
                        >
                          Mua 1
                        </button>
                        <button
                          type="button"
                          disabled={locked || shopBusy || player.gold < price * 5}
                          onClick={() => void buyItem(item.id, 5)}
                          className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-stone-950 hover:bg-emerald-300 disabled:opacity-40"
                        >
                          Mua 5 ({price * 5}G)
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : sellableOwned.length === 0 ? (
            <div className="rounded-2xl border border-stone-800 bg-stone-950/50 py-10 text-center text-xs text-stone-400">
              Bạn chưa có nông sản nào để bán. Hãy thu hoạch cây chín trên ruộng trước nhé!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {sellableOwned.map(({ itemId, quantity, def }) => {
                if (!def || def.sellPrice === null) return null;
                return (
                  <div
                    key={itemId}
                    className="flex flex-col justify-between rounded-2xl border border-stone-700/80 bg-stone-800/80 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-7 w-7 shrink-0 rounded-xl border border-white/20"
                          style={{ backgroundColor: def.colorHex }}
                        />
                        <div>
                          <div className="text-sm font-bold text-amber-50">{def.name}</div>
                          <div className="text-[11px] text-amber-300">
                            {def.sellPrice}G / cái
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-stone-900 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                        ×{quantity}
                      </span>
                    </div>

                    <div className="mt-3 flex justify-end gap-1.5 border-t border-stone-700/70 pt-2.5">
                      <button
                        type="button"
                        disabled={shopBusy}
                        onClick={() => void sellItem(itemId, 1)}
                        className="rounded-lg bg-stone-700 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-stone-600 disabled:opacity-40"
                      >
                        Bán 1 (+{def.sellPrice}G)
                      </button>
                      {quantity > 1 && (
                        <button
                          type="button"
                          disabled={shopBusy}
                          onClick={() => void sellItem(itemId, quantity)}
                          className="rounded-lg bg-emerald-400 px-3 py-1 text-[11px] font-bold text-stone-950 hover:bg-emerald-300 disabled:opacity-40"
                        >
                          Bán hết (+{def.sellPrice * quantity}G)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
