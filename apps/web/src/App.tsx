import { PhaserGame } from './game/PhaserGame';
import { TopHud } from './ui/TopHud';
import { QuestTracker } from './ui/QuestTracker';
import { PlotInspector } from './ui/PlotInspector';
import { DialogueModal } from './ui/DialogueModal';
import { BottomToolbar } from './ui/BottomToolbar';

export function App() {
  return (
    <main className="relative h-full w-full overflow-hidden">
      <PhaserGame />
      <TopHud />
      <QuestTracker />
      <PlotInspector />
      <DialogueModal />
      <BottomToolbar />
    </main>
  );
}
