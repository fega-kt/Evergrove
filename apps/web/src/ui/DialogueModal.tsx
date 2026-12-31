import { useState } from 'react';
import { CHARACTERS_BY_ID, GAME_DATA } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

const NPC_PORTRAITS: Record<string, string> = {
  henry: '/assets/sprites/npc-henry.png',
  mia: '/assets/sprites/npc-mia.png',
};

export function DialogueModal() {
  const npcId = useGameStore((s) => s.activeDialogueNpcId);
  const closeDialogue = useGameStore((s) => s.closeDialogue);
  const [lineIndex, setLineIndex] = useState(0);

  if (!npcId) return null;

  const character = CHARACTERS_BY_ID.get(npcId);
  const dialogue = GAME_DATA.dialogues.find((d) => d.npcId === npcId);
  if (!character || !dialogue) return null;

  const portraitSrc = NPC_PORTRAITS[npcId];
  const currentLine = dialogue.lines[lineIndex] ?? dialogue.lines[0];
  const isLastLine = lineIndex >= dialogue.lines.length - 1;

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
      <div className="flex w-full max-w-2xl items-end gap-4 rounded-3xl border-2 border-amber-300/60 bg-stone-900/95 p-5 shadow-2xl backdrop-blur">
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
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: character.accentHex }}
              />
              <span className="text-base font-bold text-amber-200">{character.name}</span>
              <span className="truncate text-xs text-stone-400">— {character.role}</span>
            </div>
            <span className="shrink-0 text-xs text-stone-400">
              {lineIndex + 1}/{dialogue.lines.length}
            </span>
          </div>

          <p className="mt-2.5 min-h-14 text-sm leading-relaxed text-amber-50">
            {currentLine}
          </p>

          <div className="mt-3 flex items-center justify-end">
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
    </div>
  );
}
