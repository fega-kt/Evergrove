import { useEffect } from 'react';
import { FeatureKey } from '@happy-valley/shared';
import { PhaserGame } from './game/PhaserGame';
import { useGameStore } from './store/useGameStore';
import { TopHud } from './ui/TopHud';
import { QuestTracker } from './ui/QuestTracker';
import { QuestLogModal } from './ui/QuestLogModal';
import { BuildingModal } from './ui/BuildingModal';
import { LivestockModal } from './ui/LivestockModal';
import { ForestModal } from './ui/ForestModal';
import { MountainModal } from './ui/MountainModal';
import { FestivalModal } from './ui/FestivalModal';
import { AutoFarmModal } from './ui/AutoFarmModal';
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
  const autoFarmEnabled = useGameStore((s) => s.autoFarmEnabled);
  const canAutoFarm = useGameStore((s) => s.enabledFeatures.includes(FeatureKey.AUTO_FARM));
  const autoFarmIntervalSec = useGameStore((s) => s.autoFarmConfig.intervalSec);
  const runAutoFarmCycle = useGameStore((s) => s.runAutoFarmCycle);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  useEffect(() => {
    if (!autoFarmEnabled || !canAutoFarm) return;
    const ms = Math.max(3, autoFarmIntervalSec) * 1000;
    const id = window.setInterval(() => {
      void runAutoFarmCycle();
    }, ms);
    return () => window.clearInterval(id);
  }, [autoFarmEnabled, canAutoFarm, autoFarmIntervalSec, runAutoFarmCycle]);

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
      <ForestModal />
      <MountainModal />
      <FestivalModal />
      <AutoFarmModal />
      <QuestLogModal />
      <BuildingModal />
      <WelcomeAuthModal />
      <BottomToolbar />
    </main>
  );
}
