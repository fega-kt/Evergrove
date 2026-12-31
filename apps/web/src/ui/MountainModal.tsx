import { useEffect, useState } from 'react';
import {
  GAME_DATA,
  ITEMS_BY_ID,
  TOOL_TIERS_BY_TIER,
} from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

type MountainTab = 'MINE' | 'FORGE' | 'CRAFT';

function formatCountdown(readyAt: string | null, nowMs: number): number {
  if (!readyAt) return 0;
  const diff = Date.parse(readyAt) - nowMs;
  return diff > 0 ? Math.ceil(diff / 1000) : 0;
}

export function MountainModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const mountain = useGameStore((s) => s.mountain);
  const inventory = useGameStore((s) => s.inventory);
  const serverTimeOffsetMs = useGameStore((s) => s.serverTimeOffsetMs);
  const mountainBusy = useGameStore((s) => s.mountainBusy);
  const closeModal = useGameStore((s) => s.closeModal);
  const openModal = useGameStore((s) => s.openModal);
  const mineNode = useGameStore((s) => s.mineNode);
  const craftRecipe = useGameStore((s) => s.craftRecipe);
  const upgradeTool = useGameStore((s) => s.upgradeTool);

  const [tab, setTab] = useState<MountainTab>('MINE');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (activeModal !== 'MOUNTAIN') return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [activeModal]);

  if (activeModal !== 'MOUNTAIN' || !player) return null;

  void tick;
  const nowMs = Date.now() + serverTimeOffsetMs;
  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.quantity]));
  const mountainUnlocked =
    Boolean(player.worldState.mountainUnlocked) ||
    Boolean(player.worldState.forgeRestored) ||
    player.level >= 6;
  const forgeRestored = Boolean(player.worldState.forgeRestored);

  const currentTier = TOOL_TIERS_BY_TIER.get(player.toolTier ?? 1) ?? GAME_DATA.toolTiers[0];
  const nextTier = TOOL_TIERS_BY_TIER.get((player.toolTier ?? 1) + 1) ?? null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-orange-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-orange-300/40 bg-orange-950/60 p-1">
              <img
                src="/assets/sprites/blacksmith-forge.png"
                alt="Lò rèn Jack"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-orange-200">
                Vùng núi phía Bắc &amp; Lò rèn Jack
              </h2>
              <p className="text-xs text-stone-300">
                Chapter 4 · Nông cụ hiện tại:{' '}
                <strong className="text-amber-300">{currentTier.name}</strong>
                {currentTier.growthSpeedBonusPct > 0 &&
                  ` (Cây lớn nhanh +${currentTier.growthSpeedBonusPct}%, x2 thu hoạch ${currentTier.doubleHarvestChancePct}%)`}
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
            onClick={() => setTab('MINE')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'MINE' ? 'bg-amber-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Khai thác mỏ
          </button>
          <button
            type="button"
            onClick={() => setTab('FORGE')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'FORGE' ? 'bg-orange-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Nâng cấp công cụ
          </button>
          <button
            type="button"
            onClick={() => setTab('CRAFT')}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === 'CRAFT' ? 'bg-emerald-400 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            Xưởng chế tác ({GAME_DATA.recipes.length})
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {tab === 'MINE' && (
            <div className="space-y-3">
              {!mountainUnlocked ? (
                <div className="rounded-2xl border border-amber-300/35 bg-amber-950/40 p-5 text-center">
                  <div className="text-sm font-bold text-amber-200">
                    Đường lên Vùng núi phía Bắc chưa mở
                  </div>
                  <p className="mt-1.5 text-xs text-stone-300">
                    Đạt <strong>Cấp 6</strong> hoặc hoàn thành Chapter 3 để lên Mỏ phía Bắc khai
                    thác Quặng đồng, Quặng sắt, Quặng bạc và Pha lê núi Bắc!
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {mountain.nodes.map((node) => {
                      const remaining = formatCountdown(node.readyAt, nowMs);
                      const ready = remaining === 0;
                      return (
                        <div
                          key={node.nodeIndex}
                          className={`flex flex-col justify-between rounded-2xl border p-4 ${
                            ready
                              ? 'border-amber-400/55 bg-amber-950/35'
                              : 'border-stone-700/80 bg-stone-800/75'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-orange-300">
                                Mạch #{node.nodeIndex + 1}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  ready
                                    ? 'bg-amber-400/20 text-amber-300'
                                    : 'bg-stone-700 text-stone-300'
                                }`}
                              >
                                {ready ? 'Sẵn sàng' : `${remaining}s`}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-sm font-bold text-amber-50">{node.name}</h3>
                            <p className="mt-1 text-[11px] text-stone-400">
                              Khai thác Quặng đồng, Quặng sắt, Quặng bạc và Pha lê núi Bắc quý hiếm.
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={!ready || mountainBusy}
                            onClick={() => void mineNode(node.nodeIndex)}
                            className="mt-4 w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 py-2 text-xs font-bold text-stone-950 shadow transition hover:brightness-105 disabled:opacity-40"
                          >
                            {ready ? 'Đào khoáng sản' : `Hồi sau ${remaining}s`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {GAME_DATA.ores.map((ore) => {
                      const def = ITEMS_BY_ID.get(ore.itemId);
                      const owned = ownedMap.get(ore.itemId) ?? 0;
                      return (
                        <div
                          key={ore.itemId}
                          className="rounded-xl border border-stone-800 bg-stone-950/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <ItemIcon itemId={ore.itemId} size="sm" />
                            <span className="truncate font-semibold text-amber-100">
                              {def?.name ?? ore.itemId}
                            </span>
                          </div>
                          <div className="mt-1 flex justify-between text-[10px] text-stone-400">
                            <span>Bán {def?.sellPrice ?? 0}G</span>
                            <span>Kho: ×{owned}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'FORGE' && (
            <div className="space-y-4">
              {!forgeRestored ? (
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-orange-400/35 bg-orange-950/30 p-5 text-center sm:flex-row sm:text-left">
                  <img
                    src="/assets/sprites/blacksmith-forge.png"
                    alt="Lò rèn Jack"
                    className="h-24 w-24 shrink-0 object-contain"
                  />
                  <div className="flex-1">
                    <h3 className="text-base font-bold text-orange-200">
                      Cần khôi phục Lò rèn của Jack
                    </h3>
                    <p className="mt-1 text-xs text-stone-300">
                      Sửa Lò rèn của Jack (Lv.6, 380G, 8 Gỗ, 8 Đá) để rèn Nông cụ Đồng / Bạc Pha Lê
                      và mở toàn bộ công thức lò rèn!
                    </p>
                    <button
                      type="button"
                      onClick={() => openModal('BUILDINGS')}
                      className="mt-3 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 shadow hover:bg-amber-300"
                    >
                      Mở bảng Công trình
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {GAME_DATA.toolTiers.map((tier) => {
                    const isOwned = (player.toolTier ?? 1) >= tier.tier;
                    const isNext = nextTier?.tier === tier.tier;
                    const canAfford =
                      isNext &&
                      player.gold >= tier.costGold &&
                      tier.costItems.every((c) => (ownedMap.get(c.itemId) ?? 0) >= c.quantity);

                    return (
                      <div
                        key={tier.tier}
                        className={`flex flex-col justify-between rounded-2xl border p-4 ${
                          isOwned
                            ? 'border-emerald-400/50 bg-emerald-950/30'
                            : isNext
                              ? 'border-orange-400/60 bg-orange-950/30'
                              : 'border-stone-800 bg-stone-900/60 opacity-70'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-amber-300">
                              Cấp {tier.tier}
                            </span>
                            <span className="rounded-full bg-stone-800 px-2 py-0.5 text-[10px] font-semibold text-stone-200">
                              {isOwned ? 'Đang dùng' : isNext ? 'Có thể rèn' : 'Chưa mở'}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-sm font-bold text-amber-50">{tier.name}</h3>
                          <p className="mt-1 text-[11px] text-stone-300">{tier.description}</p>

                          {!isOwned && (
                            <div className="mt-3 space-y-1 text-[11px]">
                              <div
                                className={
                                  player.gold >= tier.costGold
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                                }
                              >
                                Vàng: {player.gold}/{tier.costGold}G
                              </div>
                              {tier.costItems.map((c) => {
                                const owned = ownedMap.get(c.itemId) ?? 0;
                                const name = ITEMS_BY_ID.get(c.itemId)?.name ?? c.itemId;
                                return (
                                  <div
                                    key={c.itemId}
                                    className={
                                      owned >= c.quantity ? 'text-emerald-300' : 'text-rose-300'
                                    }
                                  >
                                    {name}: {owned}/{c.quantity}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {isNext && (
                          <button
                            type="button"
                            disabled={!canAfford || mountainBusy}
                            onClick={() => void upgradeTool()}
                            className="mt-4 w-full rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 py-2 text-xs font-bold text-stone-950 shadow hover:brightness-105 disabled:opacity-40"
                          >
                            {canAfford ? `Rèn ${tier.name}` : 'Chưa đủ vật liệu'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'CRAFT' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {GAME_DATA.recipes.map((recipe) => {
                const outDef = ITEMS_BY_ID.get(recipe.outputItemId);
                const levelOk = player.level >= recipe.requiredLevel;
                const forgeOk = !recipe.requiresForge || forgeRestored;
                const ingredientsOk = recipe.ingredients.every(
                  (ing) => (ownedMap.get(ing.itemId) ?? 0) >= ing.quantity,
                );
                const canCraft = levelOk && forgeOk && ingredientsOk;

                return (
                  <div
                    key={recipe.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 ${
                      canCraft
                        ? 'border-emerald-400/55 bg-emerald-950/30'
                        : 'border-stone-700/80 bg-stone-800/75'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ItemIcon itemId={recipe.outputItemId} size="md" />
                          <div>
                            <div className="text-sm font-bold text-amber-50">{recipe.name}</div>
                            <div className="text-[11px] text-amber-300">
                              Bán {outDef?.sellPrice ?? 0}G · +{recipe.xpReward} XP
                            </div>
                          </div>
                        </div>
                        <span className="rounded bg-stone-900 px-2 py-0.5 text-[10px] text-stone-300">
                          Lv.{recipe.requiredLevel}
                          {recipe.requiresForge ? ' · Lò rèn' : ''}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-stone-300">{recipe.description}</p>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        {recipe.ingredients.map((ing) => {
                          const owned = ownedMap.get(ing.itemId) ?? 0;
                          const name = ITEMS_BY_ID.get(ing.itemId)?.name ?? ing.itemId;
                          return (
                            <span
                              key={ing.itemId}
                              className={`rounded-lg px-2 py-0.5 font-medium ${
                                owned >= ing.quantity
                                  ? 'bg-emerald-950/80 text-emerald-200'
                                  : 'bg-rose-950/80 text-rose-200'
                              }`}
                            >
                              {name}: {owned}/{ing.quantity}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canCraft || mountainBusy}
                      onClick={() => void craftRecipe(recipe.id)}
                      className="mt-3 w-full rounded-xl bg-gradient-to-r from-emerald-400 to-lime-400 py-2 text-xs font-bold text-stone-950 shadow hover:brightness-105 disabled:opacity-40"
                    >
                      {!forgeOk
                        ? 'Cần sửa Lò rèn Jack'
                        : !levelOk
                          ? `Yêu cầu Lv.${recipe.requiredLevel}`
                          : canCraft
                            ? `Chế tác ${recipe.name}`
                            : 'Chưa đủ nguyên liệu'}
                    </button>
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
