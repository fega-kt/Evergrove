import { useEffect, useState } from 'react';
import { QuestStatus } from '@happy-valley/shared';
import { CHARACTERS_BY_ID, ITEMS_BY_ID, QUESTS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';
import { ItemIcon } from './ItemIcon';

const NPC_PORTRAITS: Record<string, string> = {
  henry: '/assets/sprites/npc-henry.png',
  mia: '/assets/sprites/npc-mia.png',
  jack: '/assets/sprites/npc-jack.png',
  luna: '/assets/sprites/npc-luna.png',
};

export function DialogueModal() {
  const activeDialogue = useGameStore((s) => s.activeDialogue);
  const player = useGameStore((s) => s.player);
  const inventory = useGameStore((s) => s.inventory);
  const quests = useGameStore((s) => s.quests);
  const relationships = useGameStore((s) => s.relationships);
  const questBusyId = useGameStore((s) => s.questBusyId);
  const giftBusy = useGameStore((s) => s.giftBusy);
  const closeDialogue = useGameStore((s) => s.closeDialogue);
  const openModal = useGameStore((s) => s.openModal);
  const claimQuest = useGameStore((s) => s.claimQuest);
  const giftNpc = useGameStore((s) => s.giftNpc);

  const [lineIndex, setLineIndex] = useState(0);
  const [showGiftTray, setShowGiftTray] = useState(false);

  useEffect(() => {
    setLineIndex(0);
    setShowGiftTray(false);
  }, [activeDialogue?.dialogueId, activeDialogue?.npcId]);

  if (!activeDialogue) return null;

  const character = CHARACTERS_BY_ID.get(activeDialogue.npcId);
  if (!character) return null;

  const portraitSrc = NPC_PORTRAITS[activeDialogue.npcId];
  const currentLine = activeDialogue.lines[lineIndex] ?? activeDialogue.lines[0];
  const isLastLine = lineIndex >= activeDialogue.lines.length - 1;

  const relation = relationships.find((r) => r.npcId === activeDialogue.npcId);
  const heartLevel = relation?.level ?? 1;
  const heartTitle = relation?.title ?? 'Quen biết';
  const heartPoints = relation?.points ?? 0;

  const claimableFromNpc = quests.find(
    (q) =>
      q.status === QuestStatus.COMPLETED &&
      QUESTS_BY_ID.get(q.questId)?.giverNpcId === activeDialogue.npcId,
  );
  const claimableDef = claimableFromNpc ? QUESTS_BY_ID.get(claimableFromNpc.questId) : null;

  const giftableItems = inventory
    .map((entry) => ({ ...entry, def: ITEMS_BY_ID.get(entry.itemId) }))
    .filter(
      (entry) =>
        entry.quantity > 0 &&
        entry.def &&
        (entry.def.category === 'CROP' ||
          entry.def.category === 'ANIMAL_PRODUCT' ||
          entry.def.category === 'FORAGE' ||
          entry.def.category === 'FISH' ||
          entry.def.category === 'CRAFTED'),
    );

  const handleNext = () => {
    if (isLastLine) {
      setLineIndex(0);
      closeDialogue();
    } else {
      setLineIndex((i) => i + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/35 p-4 pb-8">
      <div className="flex w-full max-w-2xl flex-col gap-3 rounded-3xl border-2 border-amber-300/60 bg-stone-900/95 p-5 shadow-2xl backdrop-blur">
        <div className="flex items-end gap-4">
          {portraitSrc && (
            <div className="hidden h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-200/30 bg-gradient-to-b from-amber-100/15 to-emerald-950/60 p-1.5 sm:flex">
              <img
                src={portraitSrc}
                alt={character.name}
                className="h-full w-full object-contain drop-shadow-md"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ backgroundColor: character.accentHex }}
                />
                <span className="text-base font-bold text-amber-200">{character.name}</span>
                <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-200">
                  {'♥'.repeat(heartLevel)} {heartTitle} ({heartPoints}đ)
                </span>
              </div>
              <span className="shrink-0 text-xs text-stone-400">
                {lineIndex + 1}/{activeDialogue.lines.length}
              </span>
            </div>

            <p className="mt-2.5 min-h-14 text-sm leading-relaxed text-amber-50">
              {currentLine}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowGiftTray((v) => !v)}
                className="rounded-xl border border-rose-300/40 bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/30"
              >
                {showGiftTray ? 'Ẩn quà tặng' : 'Tặng quà ♥'}
              </button>

              {claimableFromNpc && claimableDef && (
                <button
                  type="button"
                  disabled={Boolean(questBusyId)}
                  onClick={() => void claimQuest(claimableFromNpc.questId)}
                  className="rounded-xl bg-lime-400 px-4 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-lime-300 disabled:opacity-50"
                >
                  Nhận thưởng {claimableDef.code}
                </button>
              )}

              {activeDialogue.npcId === 'mia' && (
                <>
                  <button
                    type="button"
                    onClick={() => openModal('ORDERS')}
                    className="rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-sky-300"
                  >
                    Bảng đơn hàng
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('SHOP')}
                    className="rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-emerald-300"
                  >
                    Quầy Mia
                  </button>
                </>
              )}

              {activeDialogue.npcId === 'henry' && !player?.worldState.houseRepaired && (
                <button
                  type="button"
                  onClick={() => openModal('BUILDINGS')}
                  className="rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-sky-300"
                >
                  Xem sửa nhà
                </button>
              )}

              {activeDialogue.npcId === 'luna' && (
                <button
                  type="button"
                  onClick={() => openModal('FOREST')}
                  className="rounded-xl bg-teal-400 px-3.5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-teal-300"
                >
                  Khu rừng &amp; Hồ cá
                </button>
              )}

              {activeDialogue.npcId === 'jack' && (
                <button
                  type="button"
                  onClick={() => openModal('MOUNTAIN')}
                  className="rounded-xl bg-orange-400 px-3.5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-orange-300"
                >
                  Lò rèn &amp; Mỏ
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-stone-950 shadow transition hover:bg-amber-300"
              >
                {isLastLine ? 'Đóng hội thoại' : 'Tiếp tục'}
              </button>
            </div>
          </div>
        </div>

        {showGiftTray && (
          <div className="rounded-2xl border border-rose-300/30 bg-stone-950/75 p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-rose-200">
              <span>Chọn nông sản / thảo mộc / cá / trứng sữa để tặng {character.name}:</span>
              <span className="text-[11px] text-stone-400">Món yêu thích +25đ · Thường +12đ</span>
            </div>
            {giftableItems.length === 0 ? (
              <div className="text-xs text-stone-400">
                Bạn chưa có nông sản hoặc trứng/sữa nào trong kho để tặng.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {giftableItems.map(({ itemId, quantity, def }) => (
                  <button
                    key={itemId}
                    type="button"
                    disabled={giftBusy}
                    onClick={() => void giftNpc(activeDialogue.npcId, itemId)}
                    className="flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-2.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:border-rose-300 hover:bg-stone-700 disabled:opacity-40"
                  >
                    <ItemIcon itemId={itemId} size="xs" />
                    <span>
                      {def?.name ?? itemId} (×{quantity})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
