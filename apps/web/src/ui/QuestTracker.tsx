import { makeObjectiveKey, QuestStatus } from '@happy-valley/shared';
import { CHAPTERS_BY_ID, GAME_DATA, QUESTS_BY_ID } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

export function QuestTracker() {
  const quests = useGameStore((s) => s.quests);
  const questBusyId = useGameStore((s) => s.questBusyId);
  const claimQuest = useGameStore((s) => s.claimQuest);
  const openModal = useGameStore((s) => s.openModal);

  const claimedCount = quests.filter((q) => q.status === QuestStatus.CLAIMED).length;
  const totalChapterQuests = GAME_DATA.quests.length;

  const prioritized = [...quests]
    .filter((q) => q.status === QuestStatus.COMPLETED || q.status === QuestStatus.ACTIVE)
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === QuestStatus.COMPLETED ? -1 : 1;
      }
      const aStory = QUESTS_BY_ID.get(a.questId)?.questType === 'STORY' ? 0 : 1;
      const bStory = QUESTS_BY_ID.get(b.questId)?.questType === 'STORY' ? 0 : 1;
      return aStory - bStory;
    })
    .slice(0, 2);

  const activeChapterId = prioritized[0]?.chapterId ?? 'chapter_05';
  const chapter = CHAPTERS_BY_ID.get(activeChapterId) ?? CHAPTERS_BY_ID.get('chapter_01');
  if (!chapter) return null;

  return (
    <aside className="pointer-events-auto fixed top-16 right-3 z-20 w-76 rounded-2xl border border-amber-200/30 bg-stone-900/88 p-3.5 shadow-lg backdrop-blur">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
          Ch.{chapter.order} · {chapter.title}
        </span>
        <button
          type="button"
          onClick={() => openModal('QUESTS')}
          className="rounded-lg bg-stone-800 px-2 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-stone-700"
        >
          Nhật ký ({claimedCount}/{totalChapterQuests})
        </button>
      </div>

      {prioritized.length === 0 ? (
        <div className="mt-2.5 rounded-xl border border-emerald-400/30 bg-emerald-950/50 p-3 text-xs text-emerald-100">
          Chúc mừng Huyền thoại Happy Valley! Bạn đã hoàn thành trọn bộ 5 Chapter — tiếp tục làm
          Nhiệm vụ ngày &amp; săn Thành tựu trong mục Lễ hội nhé!
        </div>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          {prioritized.map((q) => {
            const def = QUESTS_BY_ID.get(q.questId);
            if (!def) return null;
            const isCompleted = q.status === QuestStatus.COMPLETED;
            const isBusy = questBusyId === q.questId;

            return (
              <div
                key={q.questId}
                className={`rounded-xl border p-2.5 ${
                  isCompleted
                    ? 'border-emerald-400/60 bg-emerald-950/50'
                    : 'border-stone-700/80 bg-stone-800/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-50">
                    {def.code} – {def.title}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      def.questType === 'STORY'
                        ? 'bg-amber-400/20 text-amber-300'
                        : 'bg-sky-400/20 text-sky-300'
                    }`}
                  >
                    {def.questType === 'STORY' ? 'Chính' : 'Phụ'}
                  </span>
                </div>

                <ul className="mt-2 space-y-1 text-[11px] text-stone-200">
                  {def.objectives.map((obj, idx) => {
                    const key = makeObjectiveKey(obj.type, obj.targetId);
                    const current = Math.min(obj.quantity, q.progress[key] ?? 0);
                    const done = current >= obj.quantity;
                    return (
                      <li
                        key={idx}
                        className="flex items-center justify-between gap-2 rounded-md bg-stone-900/70 px-2 py-1"
                      >
                        <span className={done ? 'text-emerald-300 line-through' : ''}>
                          {obj.label}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            done ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {current}/{obj.quantity}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {isCompleted ? (
                  <button
                    type="button"
                    disabled={Boolean(questBusyId)}
                    onClick={() => void claimQuest(q.questId)}
                    className="mt-2 w-full rounded-lg bg-gradient-to-r from-emerald-400 to-lime-400 py-1.5 text-xs font-bold text-stone-950 shadow transition hover:brightness-105 disabled:opacity-50"
                  >
                    {isBusy
                      ? 'Đang nhận thưởng...'
                      : `Nhận thưởng (+${def.rewards.gold}G, +${def.rewards.exp} XP)`}
                  </button>
                ) : (
                  <div className="mt-1.5 text-[10px] text-stone-400">
                    Thưởng: {def.rewards.gold}G · {def.rewards.exp} XP
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
