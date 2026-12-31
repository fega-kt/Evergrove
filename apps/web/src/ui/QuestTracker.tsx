import { CHAPTERS_BY_ID, QUESTS_BY_ID } from '@happy-valley/game-data';

export function QuestTracker() {
  const chapter = CHAPTERS_BY_ID.get('chapter_01');
  const starterQuest = QUESTS_BY_ID.get('quest_001');
  if (!chapter || !starterQuest) return null;

  return (
    <aside className="pointer-events-auto fixed top-16 right-3 z-20 w-72 rounded-2xl border border-amber-200/30 bg-stone-900/85 p-3.5 shadow-lg backdrop-blur">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
        <span>Chapter {chapter.order} · {chapter.title}</span>
        <span>{starterQuest.code}</span>
      </div>
      <h2 className="mt-1 text-sm font-bold text-amber-50">{starterQuest.title}</h2>
      <p className="mt-0.5 text-xs leading-relaxed text-stone-300">
        {starterQuest.description}
      </p>

      <ul className="mt-2.5 space-y-1.5 text-xs text-stone-200">
        {starterQuest.objectives.map((obj, idx) => (
          <li
            key={idx}
            className="flex items-center justify-between rounded-lg bg-stone-800/80 px-2.5 py-1.5"
          >
            <span>{obj.label}</span>
            <span className="font-mono text-[11px] text-amber-300">0/{obj.quantity}</span>
          </li>
        ))}
      </ul>

      <div className="mt-2.5 flex items-center justify-between border-t border-stone-700/80 pt-2 text-[11px] text-stone-400">
        <span>Thưởng: {starterQuest.rewards.gold}G · {starterQuest.rewards.exp} XP</span>
        <span className="text-emerald-300">Data-driven</span>
      </div>
    </aside>
  );
}
