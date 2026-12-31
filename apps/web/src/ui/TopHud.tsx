import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { computeLevelProgress, FeatureKey } from '@happy-valley/shared';
import { LEVELS } from '@happy-valley/game-data';
import { fetchApiHealth } from '../api/health';
import { soundFx } from '../game/sound';
import { useGameStore } from '../store/useGameStore';

export function TopHud() {
  const player = useGameStore((s) => s.player);
  const canAutoFarm = useGameStore((s) => s.enabledFeatures.includes(FeatureKey.AUTO_FARM));
  const autoFarmEnabled = useGameStore((s) => s.autoFarmEnabled);
  const autoFarmBusy = useGameStore((s) => s.autoFarmBusy);
  const toggleAutoFarm = useGameStore((s) => s.toggleAutoFarm);
  const openModal = useGameStore((s) => s.openModal);
  const [muted, setMuted] = useState(() => soundFx.isMuted());

  const xp = player?.xp ?? 0;
  const gold = player?.gold ?? 0;
  const levelInfo = computeLevelProgress(xp, LEVELS);
  const xpPercent =
    levelInfo.xpRequiredForNext && levelInfo.xpRequiredForNext > 0
      ? Math.min(100, Math.round((levelInfo.xpInLevel / levelInfo.xpRequiredForNext) * 100))
      : 100;

  const healthQuery = useQuery({
    queryKey: ['api-health'],
    queryFn: fetchApiHealth,
    refetchInterval: 15_000,
    retry: 1,
  });

  const statusLabel = healthQuery.isLoading
    ? 'Đang kết nối...'
    : healthQuery.isError
      ? 'Ngoại tuyến'
      : healthQuery.data?.database.connected
        ? 'Trực tuyến'
        : 'Đang đồng bộ...';

  const statusDotClass = healthQuery.isError
    ? 'bg-rose-400'
    : healthQuery.data?.database.connected
      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
      : 'bg-amber-400 animate-pulse';

  const statusTone = healthQuery.isError
    ? 'border-rose-400/50 bg-rose-950/80 text-rose-200'
    : healthQuery.data?.database.connected
      ? 'border-emerald-400/45 bg-emerald-950/80 text-emerald-200'
      : 'border-amber-400/50 bg-amber-950/80 text-amber-200';

  const handleToggleSound = () => {
    setMuted(soundFx.toggleMuted());
  };

  return (
    <header className="pointer-events-none fixed top-3 right-3 left-3 z-20 flex flex-wrap items-start justify-between gap-3">
      <div className="pointer-events-auto flex items-center gap-3.5 rounded-2xl border border-amber-200/35 bg-stone-900/85 px-3.5 py-2 shadow-lg backdrop-blur">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-amber-300/40 bg-gradient-to-b from-amber-200/20 to-emerald-900/50 p-0.5">
          <img
            src="/assets/sprites/player-farmer.png"
            alt="Player"
            className="h-full w-full object-contain"
          />
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-wide text-amber-300">
              Happy Valley
            </span>
            <span className="rounded-full bg-emerald-600/30 px-2 py-0.5 text-xs font-medium text-emerald-200">
              Lv.{player?.level ?? levelInfo.level}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-stone-300">
            <span>{player?.username ?? 'Khách'}</span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-stone-700">
              <div
                className="h-full rounded-full bg-lime-400 transition-all"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
            <span className="text-[11px] text-stone-400">{xp} XP</span>
          </div>
        </div>

        <div className="h-8 w-px bg-stone-700" />

        <div className="pr-1 text-right">
          <div className="text-[11px] uppercase tracking-wider text-stone-400">Vàng</div>
          <div className="text-lg font-bold text-amber-300">{gold}G</div>
        </div>
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        {canAutoFarm && (
          <div className="flex items-center overflow-hidden rounded-full border border-amber-300/45 bg-stone-900/85 shadow backdrop-blur">
            <button
              type="button"
              onClick={toggleAutoFarm}
              title="Bật/tắt Auto-Cày thông minh"
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition ${
                autoFarmEnabled
                  ? 'bg-lime-400/95 text-stone-950 hover:bg-lime-300'
                  : 'text-amber-200 hover:bg-stone-800'
              }`}
            >
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  autoFarmEnabled
                    ? autoFarmBusy
                      ? 'bg-emerald-950 animate-ping'
                      : 'bg-emerald-900 animate-pulse'
                    : 'bg-amber-300'
                }`}
              />
              <span>{autoFarmEnabled ? '⚡ Auto: BẬT' : '⚡ Auto-Cày'}</span>
            </button>
            <button
              type="button"
              onClick={() => openModal('AUTO_FARM')}
              title="Cài đặt chiến lược & nhật ký Auto-Cày"
              aria-label="Cài đặt Auto-Cày"
              className="border-l border-amber-300/30 px-2.5 py-1.5 text-xs text-amber-200 transition hover:bg-stone-800"
            >
              ⚙
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleToggleSound}
          title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-300/35 bg-stone-900/85 text-sm text-amber-200 shadow backdrop-blur transition hover:bg-stone-800"
        >
          {muted ? '🔇' : '🔊'}
        </button>

        {player && (
          <button
            type="button"
            onClick={() => openModal('ACCOUNT')}
            title={player.isGuest ? 'Liên kết tài khoản' : (player.email ?? player.username)}
            className="rounded-full border border-amber-300/40 bg-stone-900/85 px-3 py-1.5 text-xs font-semibold text-amber-200 shadow backdrop-blur transition hover:bg-stone-800"
          >
            {player.isGuest ? 'Khách · Lưu tài khoản' : player.username}
          </button>
        )}

        <div
          title={
            healthQuery.data?.database.connected
              ? 'Máy chủ và dữ liệu đang hoạt động ổn định'
              : statusLabel
          }
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow backdrop-blur ${statusTone}`}
        >
          <span className={`inline-block h-2 w-2 rounded-full ${statusDotClass}`} />
          <span>{statusLabel}</span>
        </div>
      </div>
    </header>
  );
}
