import { useGameStore } from '../store/useGameStore';

export function ToastBanner() {
  const toast = useGameStore((s) => s.toast);
  const dismissToast = useGameStore((s) => s.dismissToast);

  if (!toast) return null;

  const toneClasses =
    toast.tone === 'success'
      ? 'border-emerald-300/60 bg-emerald-950/95 text-emerald-100'
      : toast.tone === 'error'
        ? 'border-rose-400/60 bg-rose-950/95 text-rose-100'
        : 'border-amber-300/60 bg-stone-900/95 text-amber-100';

  return (
    <div className="pointer-events-none fixed top-20 left-1/2 z-40 -translate-x-1/2">
      <button
        type="button"
        onClick={dismissToast}
        className={`pointer-events-auto rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur transition ${toneClasses}`}
      >
        {toast.text}
      </button>
    </div>
  );
}
