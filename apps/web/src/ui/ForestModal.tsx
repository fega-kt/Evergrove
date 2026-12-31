import { useEffect, useState } from 'react';
import {
  BOTANICAL_ITEM_IDS,
  FISH_BY_ID,
  FORAGEABLES_BY_ID,
  GAME_DATA,
  ITEMS_BY_ID,
  LAKE_FISH_ITEM_IDS,
} from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

type ForestTab = 'FORAGE' | 'FISH' | 'CODEX';

const RARITY_BADGE: Record<'COMMON' | 'UNCOMMON' | 'RARE', { label: string; cls: string }> = {
  COMMON: { label: 'Phổ biến', cls: 'bg-stone-700/80 text-stone-200' },
  UNCOMMON: { label: 'Hiếm', cls: 'bg-teal-500/25 text-teal-200' },
  RARE: { label: 'Cực hiếm', cls: 'bg-fuchsia-500/25 text-fuchsia-200' },
};

function formatCountdown(readyAt: string | null, nowMs: number): number {
  if (!readyAt) return 0;
  const diff = Date.parse(readyAt) - nowMs;
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export function ForestModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const forest = useGameStore((s) => s.forest);
  const inventory = useGameStore((s) => s.inventory);
  const serverTimeOffsetMs = useGameStore((s) => s.serverTimeOffsetMs);
  const forestBusy = useGameStore((s) => s.forestBusy);
  const lastForestFind = useGameStore((s) => s.lastForestFind);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const forageSpot = useGameStore((s) => s.forageSpot);
  const fishAtLake = useGameStore((s) => s.fishAtLake);

  const [tab, setTab] = useState<ForestTab>('FORAGE');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (activeModal !== 'FOREST') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeModal]);

  if (activeModal !== 'FOREST' || !player) return null;

  void tick;
  const nowMs = Date.now() + serverTimeOffsetMs;
  const forestUnlocked =
    Boolean(player.worldState.forestUnlocked) ||
    Boolean(player.worldState.bridgeRepaired) ||
    player.level >= 5;
  const bridgeRepaired = Boolean(player.worldState.bridgeRepaired);
  const discoveredSet = new Set(player.discoveredItems ?? []);
  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));

  const discoveredBotanicals = BOTANICAL_ITEM_IDS.filter((id) => discoveredSet.has(id)).length;
  const discoveredFish = LAKE_FISH_ITEM_IDS.filter((id) => discoveredSet.has(id)).length;
  const fishRemainingSec = formatCountdown(forest.fishingReadyAt, nowMs);

  const lastFoundDef = lastForestFind ? ITEMS_BY_ID.get(lastForestFind.itemId) : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-teal-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-teal-300/40 bg-teal-950/60 p-1">
              <img
                src="/assets/sprites/npc-luna.png"
                alt="Luna"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-teal-200">
                Khu rừng bí ẩn &amp; Hồ câu cá
              </h2>
              <p className="text-xs text-stone-300">
                Chapter 3 cùng Luna · Bộ sưu tập thực vật:{' '}
                <strong className="text-emerald-300">
                  {discoveredBotanicals}/{BOTANICAL_ITEM_IDS.length}
                </strong>{' '}
                · Cá hồ:{' '}
                <strong className="text-sky-300">
                  {discoveredFish}/{LAKE_FISH_ITEM_IDS.length}
                </strong>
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
            onClick={() => setTab('FORAGE')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'FORAGE'
                ? 'bg-emerald-400 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Hái thảo mộc
          </button>
          <button
            type="button"
            onClick={() => setTab('FISH')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'FISH' ? 'bg-sky-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Hồ câu cá {!bridgeRepaired ? '🔒' : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('CODEX')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'CODEX'
                ? 'bg-amber-400 text-stone-950'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            Sổ tay Luna ({discoveredBotanicals + discoveredFish}/
            {BOTANICAL_ITEM_IDS.length + LAKE_FISH_ITEM_IDS.length})
          </button>
        </div>

        {lastForestFind && lastFoundDef && Date.now() - lastForestFind.at < 20_000 && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-emerald-400/45 bg-emerald-950/55 px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2.5">
              <ItemIcon itemId={lastForestFind.itemId} size="sm" />
              <span className="text-emerald-100">
                Vừa {lastForestFind.kind === 'FISH' ? 'câu được' : 'hái được'}{' '}
                <strong className="text-amber-200">{lastFoundDef.name}</strong> (+
                {lastForestFind.xpGained} XP)
              </span>
            </div>
            {lastForestFind.isNewDiscovery && (
              <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold text-stone-950">
                Khám phá mới!
              </span>
            )}
          </div>
        )}

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'FORAGE' && (
            <div className="space-y-3">
              {!forestUnlocked ? (
                <div className="rounded-2xl border border-amber-300/35 bg-amber-950/40 p-5 text-center">
                  <div className="text-sm font-bold text-amber-200">
                    Khu rừng phía Đông chưa mở lối
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Đạt <strong>Cấp 5</strong> hoặc hoàn thành chuỗi nhiệm vụ{' '}
                    <strong>Chapter 2 (Q015)</strong> để cùng Luna bước vào khu rừng thu thập thảo
                    mộc bản địa!
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {forest.spots.map((spot) => {
                      const remaining = formatCountdown(spot.readyAt, nowMs);
                      const ready = remaining === 0;
                      return (
                        <div
                          key={spot.spotIndex}
                          className={`flex flex-col justify-between rounded-2xl border p-4 ${
                            ready
                              ? 'border-emerald-400/55 bg-emerald-950/35'
                              : 'border-stone-700/80 bg-stone-800/75'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-teal-300">
                                Điểm #{spot.spotIndex + 1}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  ready
                                    ? 'bg-emerald-400/20 text-emerald-300'
                                    : 'bg-stone-700 text-stone-300'
                                }`}
                              >
                                {ready ? 'Sẵn sàng' : `${remaining}s`}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-sm font-bold text-amber-50">{spot.name}</h3>
                            <p className="mt-1 text-[11px] text-stone-400">
                              Có thể tìm thấy Nấm hương rừng, Dương xỉ bạc, Thảo mộc ánh vàng hoặc
                              Lan ánh trăng quý hiếm.
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!ready || forestBusy}
                            onClick={() => void forageSpot(spot.spotIndex)}
                            className="mt-4 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 py-2 text-xs font-bold text-stone-950 shadow transition hover:brightness-105 disabled:opacity-40"
                          >
                            {ready ? 'Hái thảo mộc' : `Hồi sinh sau ${remaining}s`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl border border-stone-700/80 bg-stone-950/55 p-3.5">
                    <div className="text-xs font-semibold text-teal-200">
                      Thực vật bản địa có trong rừng:
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {GAME_DATA.forageables.map((entry) => {
                        const def = ITEMS_BY_ID.get(entry.itemId);
                        const rarity = RARITY_BADGE[entry.rarity];
                        const owned = ownedMap.get(entry.itemId) ?? 0;
                        return (
                          <div
                            key={entry.itemId}
                            className="rounded-xl border border-stone-800 bg-stone-900/85 p-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <ItemIcon itemId={entry.itemId} size="sm" />
                              <span className="truncate font-semibold text-amber-100">
                                {def?.name ?? entry.itemId}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[10px]">
                              <span className={`rounded px-1.5 py-0.5 font-semibold ${rarity.cls}`}>
                                {rarity.label}
                              </span>
                              <span className="text-stone-400">Kho: ×{owned}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'FISH' && (
            <div className="space-y-3">
              {!bridgeRepaired ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-sky-400/35 bg-sky-950/35 p-5 text-center sm:flex-row sm:text-left">
                  <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/30 bg-stone-950/60 p-2">
                    <img
                      src="/assets/sprites/forest-bridge.png"
                      alt="Cây cầu gỗ phía Đông"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-bold text-sky-200">
                      Cần sửa Cây cầu gỗ phía Đông
                    </h3>
                    <p className="mt-1 text-xs text-stone-300">
                      Hồ rừng ẩn mình ngay sau con suối phía Đông. Hãy khôi phục{' '}
                      <strong>Cây cầu gỗ phía Đông</strong> (yêu cầu Lv.4, 260G, 8 Gỗ, 5 Đá) để mở
                      lối ra bờ hồ và bắt đầu câu cá!
                    </p>
                    <button
                      type="button"
                      onClick={() => openModal('BUILDINGS')}
                      className="mt-3 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 shadow hover:bg-amber-300"
                    >
                      Mở bảng Công trình để sửa cầu
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-sky-400/45 bg-gradient-to-br from-sky-950/70 to-teal-950/50 p-5 sm:flex-row">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                        Bờ hồ trong lành
                      </div>
                      <h3 className="mt-1 text-lg font-bold text-amber-50">
                        Thả cần câu cá tại Hồ rừng
                      </h3>
                      <p className="mt-1 text-xs text-stone-300">
                        Mặt hồ êm đềm phản chiếu tán thông. Mỗi lượt thả cần hồi trong 12 giây —
                        cá câu được có thể bán lấy vàng cao, giao đơn hàng hoặc tặng cư dân!
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={fishRemainingSec > 0 || forestBusy}
                      onClick={() => void fishAtLake()}
                      className="w-full shrink-0 rounded-2xl bg-gradient-to-r from-sky-400 to-cyan-300 px-6 py-3 text-sm font-bold text-stone-950 shadow-lg transition hover:brightness-105 disabled:opacity-45 sm:w-auto"
                    >
                      {forestBusy
                        ? 'Đang kéo cần...'
                        : fishRemainingSec > 0
                          ? `Chờ cá cắn câu (${fishRemainingSec}s)`
                          : 'Thả cần ngay!'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {GAME_DATA.fish.map((entry) => {
                      const def = ITEMS_BY_ID.get(entry.itemId);
                      const rarity = RARITY_BADGE[entry.rarity];
                      const discovered = discoveredSet.has(entry.itemId);
                      const owned = ownedMap.get(entry.itemId) ?? 0;
                      return (
                        <div
                          key={entry.itemId}
                          className="flex items-center justify-between rounded-2xl border border-stone-700/80 bg-stone-800/75 p-3.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <ItemIcon itemId={entry.itemId} size="md" mystery={!discovered} />
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-bold text-amber-50">
                                  {discovered ? (def?.name ?? entry.itemId) : 'Loài cá bí ẩn ???'}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${rarity.cls}`}
                                >
                                  {rarity.label}
                                </span>
                              </div>
                              <div className="text-[11px] text-stone-400">
                                Kích thước: {entry.sizeRangeCm[0]}–{entry.sizeRangeCm[1]} cm · +
                                {entry.xpReward} XP
                                {discovered && def?.sellPrice ? ` · Bán ${def.sellPrice}G` : ''}
                              </div>
                            </div>
                          </div>
                          <span className="rounded-lg bg-stone-900 px-2 py-1 font-mono text-xs text-sky-300">
                            ×{owned}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'CODEX' && (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-300">
                    Bộ sưu tập Thực vật bản địa (Hoàn thành Q020 cần 4/6)
                  </span>
                  <span className="font-mono text-amber-200">
                    {discoveredBotanicals}/{BOTANICAL_ITEM_IDS.length}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {BOTANICAL_ITEM_IDS.map((itemId) => {
                    const def = ITEMS_BY_ID.get(itemId);
                    const forageInfo = FORAGEABLES_BY_ID.get(itemId);
                    const discovered = discoveredSet.has(itemId);
                    return (
                      <div
                        key={itemId}
                        className={`rounded-2xl border p-3.5 ${
                          discovered
                            ? 'border-emerald-400/45 bg-emerald-950/30'
                            : 'border-stone-800 bg-stone-950/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <ItemIcon itemId={itemId} size="md" mystery={!discovered} />
                            <div>
                              <div className="text-sm font-bold text-amber-50">
                                {discovered ? (def?.name ?? itemId) : 'Mẫu thực vật chưa rõ ???'}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {forageInfo
                                  ? forageInfo.habitat
                                  : 'Trồng giống bản địa từ Quầy Mia (Lv.6–7)'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              discovered
                                ? 'bg-emerald-400/20 text-emerald-300'
                                : 'bg-stone-800 text-stone-400'
                            }`}
                          >
                            {discovered ? 'Đã ghi sổ' : 'Chưa tìm thấy'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-sky-300">Sinh vật Hồ rừng phía Đông</span>
                  <span className="font-mono text-amber-200">
                    {discoveredFish}/{LAKE_FISH_ITEM_IDS.length}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {LAKE_FISH_ITEM_IDS.map((itemId) => {
                    const def = ITEMS_BY_ID.get(itemId);
                    const fishInfo = FISH_BY_ID.get(itemId);
                    const discovered = discoveredSet.has(itemId);
                    return (
                      <div
                        key={itemId}
                        className={`rounded-2xl border p-3.5 ${
                          discovered
                            ? 'border-sky-400/45 bg-sky-950/30'
                            : 'border-stone-800 bg-stone-950/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <ItemIcon itemId={itemId} size="md" mystery={!discovered} />
                            <div>
                              <div className="text-sm font-bold text-amber-50">
                                {discovered ? (def?.name ?? itemId) : 'Loài cá chưa rõ ???'}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {fishInfo
                                  ? `Hồ rừng phía Đông · ${fishInfo.sizeRangeCm[0]}–${fishInfo.sizeRangeCm[1]} cm`
                                  : 'Hồ rừng phía Đông'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              discovered
                                ? 'bg-sky-400/20 text-sky-300'
                                : 'bg-stone-800 text-stone-400'
                            }`}
                          >
                            {discovered ? 'Đã câu' : 'Chưa tìm thấy'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
