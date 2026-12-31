import { useState } from 'react';
import { ITEMS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

type InventoryTab =
  | 'ALL'
  | 'SEED'
  | 'CROP'
  | 'ANIMAL_PRODUCT'
  | 'FORAGE'
  | 'FISH'
  | 'ORE'
  | 'CRAFTED'
  | 'DECORATION'
  | 'MATERIAL';

const TABS: { id: InventoryTab; label: string }[] = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'SEED', label: 'Hạt giống' },
  { id: 'CROP', label: 'Nông sản' },
  { id: 'ANIMAL_PRODUCT', label: 'Trứng & Sữa' },
  { id: 'FORAGE', label: 'Thảo mộc' },
  { id: 'FISH', label: 'Cá hồ' },
  { id: 'ORE', label: 'Khoáng sản' },
  { id: 'CRAFTED', label: 'Thủ công' },
  { id: 'DECORATION', label: 'Trang trí' },
  { id: 'MATERIAL', label: 'Vật liệu' },
];

export function InventoryModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const inventory = useGameStore((s) => s.inventory);
  const shopBusy = useGameStore((s) => s.shopBusy);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const sellItem = useGameStore((s) => s.sellItem);
  const [tab, setTab] = useState<InventoryTab>('ALL');

  if (activeModal !== 'INVENTORY') return null;

  const enriched = inventory
    .map((entry) => ({
      ...entry,
      def: ITEMS_BY_ID.get(entry.itemId),
    }))
    .filter((entry) => entry.quantity > 0 && entry.def)
    .filter((entry) => tab === 'ALL' || entry.def?.category === tab);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-amber-200">Kho đồ trang trại</h2>
            <p className="text-xs text-stone-400">
              Nông sản, hạt giống, thảo mộc, cá, khoáng sản &amp; vật phẩm của trang trại
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openModal('SHOP')}
              className="rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30"
            >
              Sang Quầy Mia
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
            >
              Đóng
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-emerald-500 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {enriched.length === 0 ? (
            <div className="rounded-2xl border border-stone-800 bg-stone-950/50 py-10 text-center text-xs text-stone-400">
              Chưa có vật phẩm nào trong mục này. Hãy dọn đất, thu hoạch hoặc ghé Quầy hàng của Mia nhé!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {enriched.map(({ itemId, quantity, def }) => {
                if (!def) return null;
                return (
                  <div
                    key={itemId}
                    className="flex flex-col justify-between rounded-2xl border border-stone-700/80 bg-stone-800/75 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <ItemIcon itemId={itemId} size="md" />
                        <div>
                          <div className="text-sm font-bold text-amber-50">{def.name}</div>
                          <div className="text-[11px] text-stone-400">{def.description}</div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-stone-900 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                        ×{quantity}
                      </span>
                    </div>

                    {def.sellPrice !== null && (
                      <div className="mt-3 flex items-center justify-between border-t border-stone-700/70 pt-2.5">
                        <span className="text-[11px] text-amber-300">
                          Giá bán: {def.sellPrice}G / cái
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={shopBusy}
                            onClick={() => void sellItem(itemId, 1)}
                            className="rounded-lg bg-stone-700 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-stone-600 disabled:opacity-50"
                          >
                            Bán 1
                          </button>
                          {quantity > 1 && (
                            <button
                              type="button"
                              disabled={shopBusy}
                              onClick={() => void sellItem(itemId, quantity)}
                              className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-50"
                            >
                              Bán hết (+{def.sellPrice * quantity}G)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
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
