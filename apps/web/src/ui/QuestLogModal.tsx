import { useState } from 'react';
import { makeObjectiveKey, QuestStatus } from '@happy-valley/shared';
import {
  CHARACTERS_BY_ID,
  GAME_DATA,
  ITEMS_BY_ID,
  QUESTS_BY_ID,
} from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

export function QuestLogModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const quests = useGameStore((s) => s.quests);
  const questBusyId = useGameStore((s) => s.questBusyId);
  const closeModal = useGameStore((s) => s.closeModal);
  const claimQuest = useGameStore((s) => s.claimQuest);
  const [tab, setTab] = useState<'ACTIVE' | 'DONE'>('ACTIVE');

  if (activeModal !== 'QUESTS') return null;

  const claimedCount = quests.filter((q) => q.status === QuestStatus.CLAIMED).length;
  const totalCount = GAME_DATA.quests.length;
  const pct = Math.round((claimedCount / Math.max(1, totalCount)) * 100);

  const visible = quests.filter((q) =>
    tab === 'ACTIVE'
      ? q.status === QuestStatus.ACTIVE || q.status === QuestStatus.COMPLETED
      : q.status === QuestStatus.CLAIMED,
  );

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[84vh] w-full max-w-2xl flex-col rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-amber-200">Nhật ký nhiệm vụ Happy Valley</h2>
            <p className="text-xs text-stone-400">
              Chapter 1 – Chapter 5 ({claimedCount}/{totalCount} nhiệm vụ hoàn thành)
            </p>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl bg-stone-800 px-3.5 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
          >
            Đóng
          </button>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-stone-800 p-1">
          <button
            type="button"
            onClick={() => setTab('ACTIVE')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'ACTIVE' ? 'bg-amber-400 text-stone-950' : 'text-stone-300'
            }`}
          >
            Đang thực hiện ({quests.length - claimedCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('DONE')}
            className={`rounded-xl py-1.5 text-xs font-bold transition ${
              tab === 'DONE' ? 'bg-emerald-400 text-stone-950' : 'text-stone-300'
            }`}
          >
            Đã nhận thưởng ({claimedCount})
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {visible.length === 0 ? (
            <div className="rounded-2xl border border-stone-800 bg-stone-950/50 py-10 text-center text-xs text-stone-400">
              {tab === 'ACTIVE'
                ? 'Chúc mừng! Bạn đã hoàn tất toàn bộ 5 Chapter cốt truyện Happy Valley!'
                : 'Chưa có nhiệm vụ nào được nhận thưởng.'}
            </div>
          ) : (
            visible.map((q) => {
              const def = QUESTS_BY_ID.get(q.questId);
              if (!def) return null;
              const giver = CHARACTERS_BY_ID.get(def.giverNpcId);
              const isCompleted = q.status === QuestStatus.COMPLETED;

              return (
                <div
                  key={q.questId}
                  className={`rounded-2xl border p-4 ${
                    isCompleted
                      ? 'border-emerald-400/60 bg-emerald-950/40'
                      : 'border-stone-700/80 bg-stone-800/75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-amber-100">
                          {def.code} – {def.title}
                        </span>
                        <span className="rounded bg-stone-900 px-2 py-0.5 text-[10px] text-stone-300">
                          {giver?.name ?? def.giverNpcId}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-300">{def.description}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        q.status === QuestStatus.CLAIMED
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : isCompleted
                            ? 'bg-lime-400 text-stone-950'
                            : 'bg-amber-400/20 text-amber-200'
                      }`}
                    >
                      {q.status === QuestStatus.CLAIMED
                        ? 'Đã xong'
                        : isCompleted
                          ? 'Chờ nhận thưởng'
                          : 'Đang làm'}
                    </span>
                  </div>

                  <ul className="mt-3 space-y-1.5 text-xs">
                    {def.objectives.map((obj, idx) => {
                      const key = makeObjectiveKey(obj.type, obj.targetId);
                      const current = Math.min(obj.quantity, q.progress[key] ?? 0);
                      const done = current >= obj.quantity || q.status === QuestStatus.CLAIMED;
                      return (
                        <li
                          key={idx}
                          className="flex items-center justify-between rounded-lg bg-stone-900/80 px-3 py-1.5"
                        >
                          <span className={done ? 'text-emerald-300 line-through' : 'text-stone-200'}>
                            {obj.label}
                          </span>
                          <span className="font-mono text-amber-300">
                            {done ? obj.quantity : current}/{obj.quantity}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-700/70 pt-2.5 text-[11px] text-stone-300">
                    <div>
                      Thưởng:{' '}
                      <strong className="text-amber-300">{def.rewards.gold}G</strong> ·{' '}
                      <strong className="text-lime-300">{def.rewards.exp} XP</strong>
                      {def.rewards.items.map((item) => (
                        <span key={item.itemId} className="ml-1.5 text-emerald-200">
                          +{item.quantity} {ITEMS_BY_ID.get(item.itemId)?.name ?? item.itemId}
                        </span>
                      ))}
                    </div>

                    {isCompleted && (
                      <button
                        type="button"
                        disabled={Boolean(questBusyId)}
                        onClick={() => void claimQuest(q.questId)}
                        className="rounded-xl bg-emerald-400 px-4 py-1.5 text-xs font-bold text-stone-950 hover:bg-emerald-300 disabled:opacity-50"
                      >
                        {questBusyId === q.questId ? 'Đang nhận...' : 'Nhận thưởng'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
