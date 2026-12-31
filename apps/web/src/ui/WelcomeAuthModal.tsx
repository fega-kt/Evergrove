import { useState, type FormEvent } from 'react';
import { useGameStore } from '../store/useGameStore';

export function WelcomeAuthModal() {
  const authStatus = useGameStore((s) => s.authStatus);
  const activeModal = useGameStore((s) => s.activeModal);
  const player = useGameStore((s) => s.player);
  const authBusy = useGameStore((s) => s.authBusy);
  const authError = useGameStore((s) => s.authError);
  const startAsGuest = useGameStore((s) => s.startAsGuest);
  const loginWithEmail = useGameStore((s) => s.loginWithEmail);
  const registerWithEmail = useGameStore((s) => s.registerWithEmail);
  const linkGuestAccount = useGameStore((s) => s.linkGuestAccount);
  const logout = useGameStore((s) => s.logout);
  const closeModal = useGameStore((s) => s.closeModal);
  const clearAuthError = useGameStore((s) => s.clearAuthError);

  const [tab, setTab] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (authStatus === 'loading') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/60 backdrop-blur-sm">
        <div className="rounded-2xl border border-amber-300/40 bg-stone-900/95 px-6 py-4 text-sm font-medium text-amber-200 shadow-2xl">
          Đang tải trang trại Happy Valley...
        </div>
      </div>
    );
  }

  const isAccountOverlay = authStatus === 'authenticated' && activeModal === 'ACCOUNT';
  const isWelcomeScreen = authStatus === 'unauthenticated';
  if (!isWelcomeScreen && !isAccountOverlay) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isAccountOverlay) {
      await linkGuestAccount(email, password, username || undefined);
      return;
    }
    if (tab === 'LOGIN') {
      await loginWithEmail(email, password);
    } else {
      await registerWithEmail(username, email, password);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border-2 border-amber-300/50 bg-stone-900/95 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/sprites/player-farmer.png"
              alt="Happy Valley"
              className="h-14 w-12 object-contain drop-shadow"
            />
            <div>
              <h1 className="text-xl font-bold text-amber-300">Happy Valley</h1>
              <p className="text-xs text-stone-300">
                {isAccountOverlay
                  ? 'Quản lý tài khoản & đồng bộ đa thiết bị'
                  : 'Khôi phục trang trại cũ & đánh thức thung lũng'}
              </p>
            </div>
          </div>

          {isAccountOverlay && (
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg px-2.5 py-1 text-xs text-stone-400 hover:bg-stone-800 hover:text-stone-100"
            >
              Đóng
            </button>
          )}
        </div>

        {isAccountOverlay && player && !player.isGuest ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/40 p-4 text-xs text-emerald-100">
              <div className="font-bold text-emerald-300">Tài khoản đã được đồng bộ</div>
              <div className="mt-1">Tên nông dân: <strong>{player.username}</strong></div>
              <div>Email: <strong>{player.email}</strong></div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="w-full rounded-xl border border-rose-400/50 bg-rose-950/70 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-900/70"
            >
              Đăng xuất / Chuyển tài khoản
            </button>
          </div>
        ) : (
          <>
            {isWelcomeScreen && (
              <div className="mt-5">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void startAsGuest()}
                  className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-lime-400 py-3 text-sm font-bold text-stone-950 shadow-lg transition hover:brightness-105 disabled:opacity-60"
                >
                  {authBusy ? 'Đang khởi tạo trang trại...' : 'Chơi ngay (Không cần đăng ký)'}
                </button>
                <div className="my-4 flex items-center gap-3 text-[11px] text-stone-400">
                  <div className="h-px flex-1 bg-stone-700" />
                  <span>hoặc dùng tài khoản đồng bộ</span>
                  <div className="h-px flex-1 bg-stone-700" />
                </div>

                <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-stone-800 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('LOGIN');
                      clearAuthError();
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      tab === 'LOGIN'
                        ? 'bg-amber-400 text-stone-950'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('REGISTER');
                      clearAuthError();
                    }}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                      tab === 'REGISTER'
                        ? 'bg-amber-400 text-stone-950'
                        : 'text-stone-300 hover:text-white'
                    }`}
                  >
                    Đăng ký mới
                  </button>
                </div>
              </div>
            )}

            {isAccountOverlay && (
              <div className="mt-4 rounded-xl border border-amber-300/30 bg-amber-950/40 p-3 text-xs text-amber-100">
                Bạn đang chơi chế độ <strong>Khách ({player?.username})</strong>. Gắn email và mật khẩu để giữ toàn bộ tiến trình khi đổi thiết bị.
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 space-y-3">
              {(isAccountOverlay || tab === 'REGISTER') && (
                <div>
                  <label className="mb-1 block text-xs text-stone-300">
                    Tên nông dân {isAccountOverlay ? '(tuỳ chọn đổi tên)' : ''}
                  </label>
                  <input
                    type="text"
                    required={!isAccountOverlay}
                    minLength={2}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={player?.username ?? 'VD: MinhNongDan'}
                    className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3 py-2 text-sm text-amber-50 outline-none focus:border-amber-400"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-stone-300">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3 py-2 text-sm text-amber-50 outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-stone-300">Mật khẩu (tối thiểu 6 ký tự)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-700 bg-stone-800 px-3 py-2 text-sm text-amber-50 outline-none focus:border-amber-400"
                />
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-400/50 bg-rose-950/80 px-3 py-2 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-stone-950 transition hover:bg-amber-300 disabled:opacity-60"
              >
                {authBusy
                  ? 'Đang xử lý...'
                  : isAccountOverlay
                    ? 'Lưu tài khoản vĩnh viễn'
                    : tab === 'LOGIN'
                      ? 'Đăng nhập & Tải trang trại'
                      : 'Đăng ký & Bắt đầu chơi'}
              </button>
            </form>

            {isAccountOverlay && (
              <button
                type="button"
                onClick={logout}
                className="mt-3 w-full rounded-xl border border-stone-700 py-2 text-xs text-stone-400 transition hover:bg-stone-800 hover:text-stone-200"
              >
                Đăng xuất khỏi phiên khách
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
