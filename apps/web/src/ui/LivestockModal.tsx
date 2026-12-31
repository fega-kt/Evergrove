import { useEffect, useState } from 'react';
import { AnimalState, computeCropProgress } from '@happy-valley/shared';
import { ANIMALS_BY_ID, GAME_DATA, ITEMS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

const ANIMAL_SPRITES: Record<string, string> = {
  chicken: '/assets/sprites/animal-chicken.png',
  cow: '/assets/sprites/animal-cow.png',
};

export function LivestockModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const animals = useGameStore((s) => s.animals);
  const inventory = useGameStore((s) => s.inventory);
  const serverTimeOffsetMs = useGameStore((s) => s.serverTimeOffsetMs);
  const livestockBusy = useGameStore((s) => s.livestockBusy);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const buyAnimal = useGameStore((s) => s.buyAnimal);
  const feedAnimal = useGameStore((s) => s.feedAnimal);
  const collectAnimal = useGameStore((s) => s.collectAnimal);

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (activeModal !== 'LIVESTOCK' || !player) return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));
  const barnBuilt = player.worldState.barnBuilt;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/30 bg-emerald-500/15 p-1">
              <img
                src="/assets/sprites/barn-coop.png"
                alt="Chuồng trại"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-200">
                Chuồng trại chăn nuôi ({animals.length}/4)
              </h2>
              <p className="text-xs text-stone-300">
                Nuôi Gà lấy Trứng tươi và Bò sữa lấy Sữa tươi · Vàng hiện có:{' '}
                <strong className="text-amber-300">{player.gold}G</strong>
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

        {!barnBuilt ? (
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-amber-300/30 bg-stone-950/60 p-6 text-center">
            <img
              src="/assets/sprites/barn-coop.png"
              alt="Chuồng trại"
              className="h-32 w-32 object-contain drop-shadow-lg"
            />
            <h3 className="mt-3 text-base font-bold text-amber-200">
              Chuồng trại chưa được dựng
            </h3>
            <p className="mt-1 max-w-md text-xs text-stone-300">
              Đạt cấp 2 và chuẩn bị 120G, 4 Gỗ, 2 Đá để dựng Chuồng trại chăn nuôi ở bãi cỏ phía Nam nhé!
            </p>
            <button
              type="button"
              onClick={() => openModal('BUILDINGS')}
              className="mt-4 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-stone-950 shadow hover:bg-amber-300"
            >
              Mở Công trình để dựng Chuồng trại
            </button>
          </div>
        ) : (
          <div className="mt-4 flex-1 space-y-5 overflow-y-auto pr-1">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Đàn vật nuôi hiện tại
              </h3>
              {animals.length === 0 ? (
                <div className="mt-2 rounded-2xl border border-stone-800 bg-stone-950/50 py-6 text-center text-xs text-stone-400">
                  Chuồng trại đang trống! Hãy mua chú Gà mái hoặc Bò sữa đầu tiên bên dưới nhé.
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {animals.map((animal) => {
                    const def = ANIMALS_BY_ID.get(animal.animalType);
                    if (!def) return null;
                    const feedDef = ITEMS_BY_ID.get(def.feedItemId);
                    const produceDef = ITEMS_BY_ID.get(def.produceItemId);
                    const feedOwned = ownedMap.get(def.feedItemId) ?? 0;

                    const prodInfo =
                      animal.state === AnimalState.PRODUCING && animal.fedAt && animal.readyAt
                        ? computeCropProgress(
                            animal.fedAt,
                            animal.readyAt,
                            nowMs + serverTimeOffsetMs,
                          )
                        : null;

                    return (
                      <div
                        key={animal.slotIndex}
                        className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                          prodInfo?.isReady
                            ? 'border-yellow-400/60 bg-amber-950/40'
                            : 'border-stone-700/80 bg-stone-800/80'
                        }`}
                      >
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-900/70 p-1">
                          <img
                            src={ANIMAL_SPRITES[animal.animalType] ?? ANIMAL_SPRITES.chicken}
                            alt={def.name}
                            className="h-full w-full object-contain"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-amber-100">{def.name}</span>
                            <span className="text-[10px] text-stone-400">
                              Ô #{animal.slotIndex + 1}
                            </span>
                          </div>

                          {animal.state === AnimalState.HUNGRY ? (
                            <div className="mt-2 space-y-1.5">
                              <div className="text-[11px] text-stone-300">
                                Đang đói · Cần {def.feedQuantity} {feedDef?.name} (Có: {feedOwned})
                              </div>
                              <button
                                type="button"
                                disabled={livestockBusy || feedOwned < def.feedQuantity}
                                onClick={() => void feedAnimal(animal.slotIndex)}
                                className="w-full rounded-xl bg-emerald-500 py-1.5 text-xs font-bold text-stone-950 hover:bg-emerald-400 disabled:opacity-40"
                              >
                                Cho ăn {def.feedQuantity} {feedDef?.name}
                              </button>
                            </div>
                          ) : prodInfo?.isReady ? (
                            <div className="mt-2">
                              <button
                                type="button"
                                disabled={livestockBusy}
                                onClick={() => void collectAnimal(animal.slotIndex)}
                                className="w-full rounded-xl bg-gradient-to-r from-yellow-400 to-amber-300 py-1.5 text-xs font-bold text-stone-950 shadow hover:brightness-105 disabled:opacity-40"
                              >
                                Thu hoạch +{def.produceQuantity} {produceDef?.name}
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 space-y-1">
                              <div className="flex justify-between text-[11px] text-sky-200">
                                <span>Đang tạo {produceDef?.name}...</span>
                                <span>{prodInfo?.remainingSec ?? 0}s</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-900">
                                <div
                                  className="h-full rounded-full bg-sky-400 transition-all"
                                  style={{
                                    width: `${Math.round((prodInfo?.progress ?? 0) * 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {animals.length < 4 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Mua thêm vật nuôi (còn {4 - animals.length} chỗ trống)
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {GAME_DATA.animals.map((def) => {
                    const locked = player.level < def.unlockLevel;
                    const canAfford = player.gold >= def.buyPrice;
                    return (
                      <div
                        key={def.id}
                        className={`flex items-center gap-3 rounded-2xl border p-3.5 ${
                          locked
                            ? 'border-stone-800 bg-stone-950/60 opacity-65'
                            : 'border-stone-700/80 bg-stone-800/75'
                        }`}
                      >
                        <img
                          src={ANIMAL_SPRITES[def.id] ?? ANIMAL_SPRITES.chicken}
                          alt={def.name}
                          className="h-14 w-14 shrink-0 object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-amber-50">{def.name}</span>
                            {locked && (
                              <span className="rounded bg-stone-700 px-1.5 py-0.5 text-[10px] text-amber-300">
                                Mở ở Lv.{def.unlockLevel}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-stone-400">{def.description}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-amber-300">
                              {def.buyPrice}G · {def.productionDurationSec}s
                            </span>
                            <button
                              type="button"
                              disabled={locked || !canAfford || livestockBusy}
                              onClick={() => void buyAnimal(def.id)}
                              className="rounded-lg bg-amber-400 px-3 py-1 text-xs font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-40"
                            >
                              Mua ngay
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
