import { useState } from 'react';
import {
  DECORATION_ITEM_IDS,
  GAME_DATA,
  ITEMS_BY_ID,
} from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

type FestivalTab = 'DAILY' | 'DECOR' | 'ACHIEVEMENTS';

export function FestivalModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const inventory = useGameStore((s) => s.inventory);
  const dailyQuests = useGameStore((s) => s.dailyQuests);
  const festivalBusy = useGameStore((s) => s.festivalBusy);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const toggleDecoration = useGameStore((s) => s.toggleDecoration);
  const claimAchievement = useGameStore((s) => s.claimAchievement);
  const claimDailyQuest = useGameStore((s) => s.claimDailyQuest);

  const [tab, setTab] = useState<FestivalTab>('DAILY');

  if (activeModal !== 'FESTIVAL' || !player) return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));
  const placedSet = new Set(player.placedDecorations ?? []);
  const claimedAchSet = new Set(player.claimedAchievements ?? []);

  const getMetricValue = (metric: (typeof GAME_DATA.achievements)[number]['metric']): number => {
    switch (metric) {
      case 'totalHarvests':
        return player.stats?.totalHarvests ?? 0;
      case 'totalForages':
        return player.stats?.totalForages ?? 0;
      case 'totalFishCaught':
        return player.stats?.totalFishCaught ?? 0;
      case 'totalMines':
        return player.stats?.totalMines ?? 0;
      case 'totalCrafts':
        return player.stats?.totalCrafts ?? 0;
      case 'totalOrdersDelivered':
        return player.stats?.totalOrdersDelivered ?? 0;
      case 'discoveredCount':
        return (player.discoveredItems ?? []).length;
      case 'decorationsPlaced':
        return (player.placedDecorations ?? []).length;
      case 'festivalHeld':
        return player.worldState.festivalHeld ? 1 : 0;
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-pink-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-pink-300/40 bg-pink-950/50 p-1">
              <img
                src="/assets/sprites/festival-stage.png"
                alt="Lễ hội mùa màng"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-200">
                Lễ hội Mùa màng · Trang trí &amp; Thành tựu
              </h2>
              <p className="text-xs text-stone-300">
                Chapter 5 ·{' '}
                {player.worldState.festivalHeld ? (
                  <strong className="text-pink-300">Lễ hội Mùa màng đang rực sáng!</strong>
                ) : (
                  'Hoàn thành Quảng trường Lễ hội để khai mạc đêm hội Happy Valley'
                )}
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

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-stone-800 p-1">
          <button
            type="button"
            onClick={() => setTab('DAILY')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'DAILY' ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Nhiệm vụ ngày
          </button>
          <button
            type="button"
            onClick={() => setTab('DECOR')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'DECOR' ? 'bg-pink-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Trang trí ({placedSet.size}/{DECORATION_ITEM_IDS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('ACHIEVEMENTS')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'ACHIEVEMENTS'
                ? 'bg-emerald-400 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Thành tựu ({claimedAchSet.size}/{GAME_DATA.achievements.length})
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'DAILY' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-amber-300/30 bg-amber-950/30 p-3.5 text-xs text-amber-100">
                Nhiệm vụ Hàng ngày tự động làm mới mỗi ngày (theo giờ Việt Nam) — giúp bạn kiếm
                thêm Vàng &amp; XP đều đặn cả trong hậu truyện!
              </div>
              {dailyQuests.map((dq) => {
                const done = dq.progress >= dq.targetQuantity;
                const pct = Math.min(100, Math.round((dq.progress / dq.targetQuantity) * 100));
                return (
                  <div
                    key={dq.dailyId}
                    className={`rounded-2xl border p-4 ${
                      dq.claimed
                        ? 'border-stone-800 bg-stone-950/50 opacity-70'
                        : done
                          ? 'border-emerald-400/60 bg-emerald-950/35'
                          : 'border-stone-700/80 bg-stone-800/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-amber-50">{dq.title}</div>
                        <div className="mt-0.5 text-[11px] text-amber-300">
                          Thưởng: +{dq.rewardGold}G · +{dq.rewardXp} XP
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-emerald-300">
                        {dq.progress}/{dq.targetQuantity}
                      </span>
                    </div>

                    <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-stone-900">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex justify-end">
                      {dq.claimed ? (
                        <span className="text-xs font-semibold text-emerald-300">
                          Đã nhận thưởng hôm nay
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={!done || festivalBusy}
                          onClick={() => void claimDailyQuest(dq.dailyId)}
                          className="rounded-xl bg-emerald-400 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-emerald-300 disabled:opacity-40"
                        >
                          {done ? 'Nhận thưởng' : 'Chưa hoàn thành'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'DECOR' && (
            <div className="space-y-3">
              {!player.worldState.festivalHeld && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-pink-300/35 bg-pink-950/30 p-3.5 text-xs">
                  <span className="text-pink-100">
                    Dự án cộng đồng <strong>Quảng trường Lễ hội Mùa màng</strong> đang chờ bạn khôi
                    phục trong bảng Công trình!
                  </span>
                  <button
                    type="button"
                    onClick={() => openModal('BUILDINGS')}
                    className="shrink-0 rounded-xl bg-pink-400 px-3 py-1.5 font-bold text-stone-950 hover:bg-pink-300"
                  >
                    Xem Công trình
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {DECORATION_ITEM_IDS.map((decoId) => {
                  const def = ITEMS_BY_ID.get(decoId);
                  const owned = ownedMap.get(decoId) ?? 0;
                  const placed = placedSet.has(decoId);
                  return (
                    <div
                      key={decoId}
                      className={`flex flex-col justify-between rounded-2xl border p-4 ${
                        placed
                          ? 'border-pink-400/60 bg-pink-950/30'
                          : 'border-stone-700/80 bg-stone-800/75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <ItemIcon itemId={decoId} size="md" />
                            <div>
                              <div className="text-sm font-bold text-amber-50">
                                {def?.name ?? decoId}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                Sở hữu: ×{owned} · Giá shop: {def?.buyPrice ?? 0}G
                              </div>
                            </div>
                          </div>
                          {placed && (
                            <span className="rounded-full bg-pink-400/20 px-2 py-0.5 text-[10px] font-bold text-pink-200">
                              Đang đặt
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-[11px] text-stone-300">{def?.description}</p>
                      </div>

                      <div className="mt-3 flex gap-2">
                        {owned > 0 || placed ? (
                          <button
                            type="button"
                            disabled={festivalBusy}
                            onClick={() => void toggleDecoration(decoId)}
                            className={`flex-1 rounded-xl py-2 text-xs font-bold transition disabled:opacity-40 ${
                              placed
                                ? 'bg-stone-700 text-stone-200 hover:bg-stone-600'
                                : 'bg-gradient-to-r from-pink-400 to-amber-300 text-stone-950 hover:brightness-105'
                            }`}
                          >
                            {placed ? 'Cất khỏi trang trại' : 'Đặt lên trang trại'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openModal('SHOP')}
                            className="flex-1 rounded-xl bg-amber-400/25 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/35"
                          >
                            Mua tại Quầy Mia
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'ACHIEVEMENTS' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GAME_DATA.achievements.map((ach) => {
                const current = getMetricValue(ach.metric);
                const claimed = claimedAchSet.has(ach.id);
                const ready = !claimed && current >= ach.target;
                const pct = Math.min(100, Math.round((current / ach.target) * 100));

                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                      claimed
                        ? 'border-stone-800 bg-stone-950/55 opacity-75'
                        : ready
                          ? 'border-amber-300/70 bg-amber-950/35'
                          : 'border-stone-700/80 bg-stone-800/75'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-bold text-amber-100">{ach.title}</div>
                        <span className="shrink-0 font-mono text-xs font-bold text-emerald-300">
                          {Math.min(current, ach.target)}/{ach.target}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-stone-300">{ach.description}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-900">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-stone-700/60 pt-2.5 text-[11px]">
                      <span className="text-amber-300">
                        +{ach.rewardGold}G · +{ach.rewardXp} XP
                      </span>
                      {claimed ? (
                        <span className="font-semibold text-emerald-300">Đã nhận ✓</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!ready || festivalBusy}
                          onClick={() => void claimAchievement(ach.id)}
                          className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-stone-950 hover:bg-amber-300 disabled:opacity-40"
                        >
                          Nhận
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
