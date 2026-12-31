import { useEffect } from 'react';
import {
  FeatureKey,
  type AutoFarmActionCategory,
  type AutoFarmCropStrategy,
  type AutoFarmModulesConfigDto,
} from '@happy-valley/shared';
import { GAME_DATA } from '@happy-valley/game-data';
import { useGameStore } from '../store/useGameStore';

const STRATEGIES: { id: AutoFarmCropStrategy; label: string; desc: string }[] = [
  {
    id: 'QUEST_FIRST',
    label: 'Ưu tiên Nhiệm vụ',
    desc: 'Tự chia ô đúng các cây Quest đang thiếu, ô dư trồng cây lãi cao nhất.',
  },
  {
    id: 'MAX_PROFIT',
    label: 'Tối ưu Vàng/phút',
    desc: 'Chọn giống cây đã mở cho lợi nhuận mỗi phút cao nhất.',
  },
  {
    id: 'MAX_XP',
    label: 'Tối ưu XP/phút',
    desc: 'Chọn giống cây cày kinh nghiệm lên cấp nhanh nhất.',
  },
  {
    id: 'FEED_ANIMALS',
    label: 'Ưu tiên Chuồng trại',
    desc: 'Giữ đủ Lúa mì (Gà) & Cà rốt (Bò) rồi mới trồng cây lãi cao.',
  },
  {
    id: 'FIXED',
    label: 'Cố định 1 giống',
    desc: 'Luôn gieo đúng 1 loại cây bạn chọn bên dưới.',
  },
];

const MODULE_ITEMS: { key: keyof AutoFarmModulesConfigDto; label: string }[] = [
  { key: 'farm', label: 'Nông trại (dọn/gieo/thu)' },
  { key: 'livestock', label: 'Chăn nuôi (thu & cho ăn)' },
  { key: 'buyAnimals', label: 'Tự mua vật nuôi (Gà & Bò)' },
  { key: 'forest', label: 'Rừng & Hồ câu cá' },
  { key: 'mountain', label: 'Đào mỏ phía Bắc' },
  { key: 'orders', label: 'Giao đơn hàng Mia' },
  { key: 'craft', label: 'Chế tác theo Quest' },
  { key: 'upgrades', label: 'Sửa công trình & Nâng cấp' },
  { key: 'socialQuests', label: 'Nói chuyện & Tặng quà Quest' },
  { key: 'claimRewards', label: 'Nhận Quest / Ngày / Thành tựu' },
];

const CATEGORY_STYLE: Record<AutoFarmActionCategory, string> = {
  FARM: 'bg-lime-400/20 text-lime-200',
  SHOP: 'bg-amber-400/20 text-amber-200',
  LIVESTOCK: 'bg-yellow-400/20 text-yellow-200',
  FOREST: 'bg-teal-400/20 text-teal-200',
  MINE: 'bg-orange-400/20 text-orange-200',
  CRAFT: 'bg-emerald-400/20 text-emerald-200',
  ORDER: 'bg-sky-400/20 text-sky-200',
  QUEST: 'bg-fuchsia-400/20 text-fuchsia-200',
  UPGRADE: 'bg-indigo-400/25 text-indigo-200',
  SOCIAL: 'bg-rose-400/25 text-rose-200',
};

const GOLD_RESERVE_PRESETS = [0, 100, 300, 500, 1000] as const;
const KEEP_STOCK_PRESETS = [0, 3, 5, 10] as const;
const INTERVAL_PRESETS: readonly (3 | 5 | 10)[] = [3, 5, 10];

export function AutoFarmModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const canAutoFarm = useGameStore((s) => s.enabledFeatures.includes(FeatureKey.AUTO_FARM));
  const autoFarmEnabled = useGameStore((s) => s.autoFarmEnabled);
  const autoFarmBusy = useGameStore((s) => s.autoFarmBusy);
  const config = useGameStore((s) => s.autoFarmConfig);
  const configBusy = useGameStore((s) => s.autoFarmConfigBusy);
  const logs = useGameStore((s) => s.autoFarmLogs);
  const sessionGold = useGameStore((s) => s.autoFarmSessionGold);
  const sessionXp = useGameStore((s) => s.autoFarmSessionXp);
  const nextDueSec = useGameStore((s) => s.autoFarmNextDueSec);
  const closeModal = useGameStore((s) => s.closeModal);
  const toggleAutoFarm = useGameStore((s) => s.toggleAutoFarm);
  const runAutoFarmCycle = useGameStore((s) => s.runAutoFarmCycle);
  const loadAutoFarmConfig = useGameStore((s) => s.loadAutoFarmConfig);
  const updateAutoFarmConfig = useGameStore((s) => s.updateAutoFarmConfig);
  const resetAutoFarmLogs = useGameStore((s) => s.resetAutoFarmLogs);

  useEffect(() => {
    if (activeModal === 'AUTO_FARM' && canAutoFarm) {
      void loadAutoFarmConfig();
    }
  }, [activeModal, canAutoFarm, loadAutoFarmConfig]);

  if (activeModal !== 'AUTO_FARM' || !player || !canAutoFarm) return null;

  const toggleModule = (key: keyof AutoFarmModulesConfigDto) => {
    void updateAutoFarmConfig({
      enabledModules: {
        ...config.enabledModules,
        [key]: !config.enabledModules[key],
      },
    });
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-3xl border-2 border-lime-300/50 bg-stone-900/95 p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-lime-200">
              ⚡ Bảng điều khiển Auto-Cày thông minh
            </h2>
            <p className="text-xs text-stone-400">
              Cấu hình được lưu riêng theo tài khoản trong MongoDB (`player_features`)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={autoFarmBusy}
              onClick={() => void runAutoFarmCycle(true)}
              className="rounded-xl border border-amber-300/45 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/30 disabled:opacity-45"
            >
              {autoFarmBusy ? 'Đang chạy...' : 'Chạy ngay 1 lượt'}
            </button>
            <button
              type="button"
              onClick={toggleAutoFarm}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold shadow transition ${
                autoFarmEnabled
                  ? 'bg-lime-400 text-stone-950 hover:bg-lime-300'
                  : 'bg-stone-700 text-stone-100 hover:bg-stone-600'
              }`}
            >
              {autoFarmEnabled ? 'Đang BẬT · Tắt' : 'Đang TẮT · Bật ngay'}
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-stone-700"
            >
              Đóng
            </button>
          </div>
        </div>

        {/* Live Session Summary */}
        <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl border border-stone-700/80 bg-stone-950/65 p-3 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">
              Vàng phiên này
            </div>
            <div
              className={`mt-0.5 font-mono text-sm font-bold ${
                sessionGold >= 0 ? 'text-amber-300' : 'text-rose-300'
              }`}
            >
              {sessionGold >= 0 ? `+${sessionGold}G` : `${sessionGold}G`}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">
              XP phiên này
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-lime-300">
              +{sessionXp} XP
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-stone-400">
              Trạng thái chờ
            </div>
            <div className="mt-0.5 text-xs font-semibold text-teal-200">
              {autoFarmBusy
                ? 'Đang xử lý chu kỳ...'
                : nextDueSec
                  ? `Mốc kế tiếp sau ~${nextDueSec}s`
                  : 'Sẵn sàng'}
            </div>
          </div>
        </div>

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
          {/* 1. Crop Strategy */}
          <section className="rounded-2xl border border-stone-700/80 bg-stone-800/60 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                1. Chiến lược gieo hạt
              </h3>
              {configBusy && <span className="text-[11px] text-stone-400">Đang lưu...</span>}
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {STRATEGIES.map((s) => {
                const active = config.cropStrategy === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void updateAutoFarmConfig({ cropStrategy: s.id })}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-lime-300 bg-lime-400/15 text-lime-100'
                        : 'border-stone-700 bg-stone-900/70 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    <div className="text-xs font-bold">{s.label}</div>
                    <div className="mt-0.5 text-[11px] text-stone-400">{s.desc}</div>
                  </button>
                );
              })}
            </div>

            {config.cropStrategy === 'FIXED' && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-700/70 pt-2.5">
                <span className="text-xs text-stone-400">Giống cố định:</span>
                {GAME_DATA.crops.map((crop) => {
                  const locked = player.level < crop.unlockLevel;
                  const active = config.fixedCropId === crop.id;
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      disabled={locked}
                      onClick={() => void updateAutoFarmConfig({ fixedCropId: crop.id })}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        locked
                          ? 'cursor-not-allowed bg-stone-900 text-stone-600'
                          : active
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-stone-900 text-stone-200 hover:bg-stone-700'
                      }`}
                    >
                      {crop.name} {locked ? `(Lv.${crop.unlockLevel})` : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Module Toggles */}
          <section className="rounded-2xl border border-stone-700/80 bg-stone-800/60 p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              2. Phân hệ tự động
            </h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {MODULE_ITEMS.map((m) => {
                const enabled = config.enabledModules[m.key];
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggleModule(m.key)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      enabled
                        ? 'border-emerald-400/55 bg-emerald-950/45 text-emerald-100'
                        : 'border-stone-700 bg-stone-900/70 text-stone-400 hover:bg-stone-800'
                    }`}
                  >
                    <span>{m.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        enabled
                          ? 'bg-emerald-400 text-stone-950'
                          : 'bg-stone-700 text-stone-300'
                      }`}
                    >
                      {enabled ? 'BẬT' : 'TẮT'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Economy & Speed Controls */}
          <section className="rounded-2xl border border-stone-700/80 bg-stone-800/60 p-3.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              3. Quản lý kinh tế &amp; tốc độ
            </h3>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => void updateAutoFarmConfig({ autoBuySeeds: !config.autoBuySeeds })}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                  config.autoBuySeeds
                    ? 'border-amber-300/55 bg-amber-950/40 text-amber-100'
                    : 'border-stone-700 bg-stone-900/70 text-stone-400'
                }`}
              >
                <span>Tự mua hạt giống</span>
                <span className="font-bold">{config.autoBuySeeds ? 'BẬT' : 'TẮT'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updateAutoFarmConfig({ autoSellSurplus: !config.autoSellSurplus })
                }
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                  config.autoSellSurplus
                    ? 'border-amber-300/55 bg-amber-950/40 text-amber-100'
                    : 'border-stone-700 bg-stone-900/70 text-stone-400'
                }`}
              >
                <span>Tự bán hàng dư</span>
                <span className="font-bold">{config.autoSellSurplus ? 'BẬT' : 'TẮT'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  void updateAutoFarmConfig({
                    autoRefreshStuckOrders: !config.autoRefreshStuckOrders,
                  })
                }
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold ${
                  config.autoRefreshStuckOrders
                    ? 'border-sky-300/55 bg-sky-950/40 text-sky-100'
                    : 'border-stone-700 bg-stone-900/70 text-stone-400'
                }`}
              >
                <span>Tự đổi đơn khó</span>
                <span className="font-bold">
                  {config.autoRefreshStuckOrders ? 'BẬT' : 'TẮT'}
                </span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="text-[11px] text-stone-300">Giữ tối thiểu Vàng:</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {GOLD_RESERVE_PRESETS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => void updateAutoFarmConfig({ minGoldReserve: v })}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                        config.minGoldReserve === v
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-stone-900 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {v}G
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-stone-300">Giữ tồn kho mỗi món:</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {KEEP_STOCK_PRESETS.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => void updateAutoFarmConfig({ keepStockPerItem: v })}
                      className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                        config.keepStockPerItem === v
                          ? 'bg-emerald-400 text-stone-950'
                          : 'bg-stone-900 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      ×{v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-stone-300">Nhịp kiểm tra:</div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {INTERVAL_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => void updateAutoFarmConfig({ intervalSec: sec })}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        config.intervalSec === sec
                          ? 'bg-lime-400 text-stone-950'
                          : 'bg-stone-900 text-stone-300 hover:bg-stone-700'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 4. Live Activity Log */}
          <section className="rounded-2xl border border-stone-700/80 bg-stone-950/65 p-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-200">
                Nhật ký hoạt động ({logs.length})
              </h3>
              {logs.length > 0 && (
                <button
                  type="button"
                  onClick={resetAutoFarmLogs}
                  className="text-[11px] text-stone-400 hover:text-stone-200"
                >
                  Xóa nhật ký
                </button>
              )}
            </div>
            {logs.length === 0 ? (
              <div className="mt-2 py-4 text-center text-xs text-stone-500">
                Chưa có hoạt động nào trong phiên này. Bấm &quot;Chạy ngay 1 lượt&quot; hoặc bật
                Auto-Cày để bắt đầu!
              </div>
            ) : (
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto pr-1 text-xs">
                {logs.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-stone-900/80 px-2.5 py-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${CATEGORY_STYLE[item.category]}`}
                      >
                        {item.category}
                      </span>
                      <span className="text-stone-100">{item.message}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-stone-500">
                      {item.timeText}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
