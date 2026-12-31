import { useEffect } from 'react';
import { PhaserGame } from './game/PhaserGame';
import { useGameStore } from './store/useGameStore';
import { TopHud } from './ui/TopHud';
import { QuestTracker } from './ui/QuestTracker';
import { QuestLogModal } from './ui/QuestLogModal';
import { BuildingModal } from './ui/BuildingModal';
import { LivestockModal } from './ui/LivestockModal';
import { OrdersModal } from './ui/OrdersModal';
import { PlotInspector } from './ui/PlotInspector';
import { DialogueModal } from './ui/DialogueModal';
import { BottomToolbar } from './ui/BottomToolbar';
import { InventoryModal } from './ui/InventoryModal';
import { ShopModal } from './ui/ShopModal';
import { WelcomeAuthModal } from './ui/WelcomeAuthModal';
import { ToastBanner } from './ui/ToastBanner';

export function App() {
  const bootstrapSession = useGameStore((s) => s.bootstrapSession);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  return (
    <main className="relative h-full w-full overflow-hidden">
      <PhaserGame />
      <TopHud />
      <ToastBanner />
      <QuestTracker />
      <PlotInspector />
      <DialogueModal />
      <InventoryModal />
      <ShopModal />
      <OrdersModal />
      <LivestockModal />
      <QuestLogModal />
      <BuildingModal />
      <WelcomeAuthModal />
      <BottomToolbar />
    </main>
  );
}
