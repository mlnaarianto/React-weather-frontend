import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext'; // sesuaikan path jika berbeda

interface SidebarProps {
  // Opsional: kalau tidak diisi, pakai logout() dari AuthContext
  // (panggil POST /logout, hapus cookie refresh_token, bersihkan localStorage).
  onLogout?: () => void;
}

interface MenuItem {
  to: string;
  icon: string;
  label: string;
  // Sesuai RequirePermission di backend. Kosong = cukup login.
  // Menu tampil kalau user punya SALAH SATU permission ini.
  anyOf?: string[];
}

const MENU: MenuItem[] = [
  // GET /api/admin/dashboard-stats -> view-weather
  { to: '/dashboard', icon: '🏠', label: 'Dashboard', anyOf: ['view-weather'] },

  // /api/admin/stations -> manage-stations
  { to: '/stations', icon: '📍', label: 'Kelola Kecamatan/lokasi', anyOf: ['manage-stations'] },

  // GET /api/admin/weather-predictions -> cukup login (filter di controller)
  { to: '/weather-predictions', icon: '📈', label: 'Data Prediksi AI' },

  // GET /api/admin/rbac -> view-weather
  { to: '/rbac', icon: '🛡️', label: 'Kelola RBAC', anyOf: ['view-weather'] },

  {
    to: '/roles-permissions',
    icon: '🔐',
    label: 'Role & Permission',
    anyOf: ['manage-roles', 'manage-role-permissions', 'manage-user-roles'],
  },
];

// Menu yang selalu menempel di paling bawah sidebar.
// Backend: GET /api/users, POST /api/users, POST /api/users/:id/reset-password
// Ketiganya butuh permission "manage-users".
const BOTTOM_MENU: MenuItem[] = [
  {
    to: '/users',
    icon: '👥',
    label: 'Kelola User',
    anyOf: ['manage-users'],
  },
];

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${
    isActive
      ? 'bg-cyan-50 font-semibold text-cyan-700 shadow-[inset_0_0_0_1px_rgba(6,182,212,.2)] dark:bg-cyan-500/10 dark:text-cyan-300 dark:shadow-[inset_0_0_0_1px_rgba(34,211,238,.18)]'
      : 'text-slate-600 hover:bg-slate-100 hover:text-cyan-700 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
  }`;

// SVG ikon per path — MENU array tetap tidak diubah
const ICONS: Record<string, ReactNode> = {
  '/admin/dashboard': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
  ),
  '/admin/stations': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
      <path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  '/admin/weather-predictions': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 17l6-6 4 4 8-8" />
      <path d="M14 7h7v7" />
    </svg>
  ),
  '/admin/rbac': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l8 4v5c0 4.5-3.4 8.4-8 9-4.6-.6-8-4.5-8-9V7l8-4z" />
    </svg>
  ),
  '/admin/roles-permissions': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 118 0v4" />
    </svg>
  ),
  // Ikon grup user untuk menu Kelola User
  '/admin/users': (
    <svg className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  ),
};

export default function Sidebar({ onLogout }: SidebarProps) {
  // User + permission disinkronkan otomatis oleh AuthContext (dari /api/me)
  const { user, logout: authLogout } = useAuth();
  const permissions = user?.permissions ?? null;

  // User wajib ganti password dulu? Kalau ya, sembunyikan semua menu.
  const mustChangePassword = user?.must_change_password === true;

  // Kalau permission belum tersedia (mis. backend belum mengirim), tampilkan semua menu;
  // backend tetap menolak (403) lewat RequirePermission.
  const filterMenu = (items: MenuItem[]) => {
    if (mustChangePassword) return [];
    return items.filter(
      (m) => !m.anyOf || !permissions || m.anyOf.some((p) => permissions.includes(p)),
    );
  };

  const visibleMenu = filterMenu(MENU);
  const visibleBottomMenu = filterMenu(BOTTOM_MENU);

  const handleLogout = () => (onLogout ? onLogout() : void authLogout());

  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white text-slate-700 transition-colors duration-300 dark:border-slate-800 dark:bg-[#0b1220] dark:text-slate-200">
      {/* Label navigasi (mirip Blade) */}
      <div className="px-4 pb-2 pt-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
          navigasi
        </p>
      </div>

      {/* ===== Kondisi wajib ganti password: hanya tampilkan info + logout ===== */}
      {mustChangePassword ? (
        <div className="flex flex-1 flex-col px-4 pb-4 pt-2">
          <div className="flex-1" />
          <div
            role="alert"
            className="relative mb-3 overflow-hidden rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/5 dark:text-amber-200"
          >
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-500/60 to-transparent" />
            <p className="m-0 flex items-start gap-2">
              <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>
                Menu dikunci sementara. Selesaikan <strong>ganti password</strong> dulu untuk membuka akses.
              </span>
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Menu Navigasi */}
          <ul className="flex flex-col gap-1 px-2">
            {visibleMenu.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className={linkClass}>
                  {({ isActive }) => (
                    <>
                      {/* Aksen kiri (hanya aktif) */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-cyan-500 transition-opacity dark:bg-cyan-400 ${
                          isActive ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      {ICONS[item.to] ?? (
                        <span className="h-5 w-5 shrink-0 text-center">{item.icon}</span>
                      )}
                      <span className="truncate">{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>

          {/* ===== Grup bawah: menu bawah + footer, dibungkus mt-auto ===== */}
          <div className="mt-auto">
            {/* Menu bawah (Kelola User) — menempel di atas footer */}
            {visibleBottomMenu.length > 0 && (
              <ul className="flex flex-col gap-1 px-2 pb-3">
                {visibleBottomMenu.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} className={linkClass}>
                      {({ isActive }) => (
                        <>
                          <span
                            aria-hidden="true"
                            className={`absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-cyan-500 transition-opacity dark:bg-cyan-400 ${
                              isActive ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                          {ICONS[item.to] ?? (
                            <span className="h-5 w-5 shrink-0 text-center">{item.icon}</span>
                          )}
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}

            {/* Footer Sidebar */}
            <div className="border-t border-slate-200 p-4 dark:border-slate-800">
              {user && (
                <div className="mb-3 px-1">
                  <p className="m-0 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {user.name ?? user.username}
                  </p>
                  {user.role && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {user.role}
                    </span>
                  )}
                </div>
              )}

              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-red-50 hover:text-red-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-red-500/10 dark:hover:text-red-400"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Keluar
              </button>

              {/* Status bawah (mirip Blade) */}
              <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 dark:text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  </span>
                  online
                </span>
                <span>v2.0</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ===== Footer Sidebar (khusus mode wajib ganti password) ===== */}
      {mustChangePassword && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          {user && (
            <div className="mb-3 px-1">
              <p className="m-0 truncate text-xs font-semibold text-slate-700 dark:text-slate-200">
                {user.name ?? user.username}
              </p>
              {user.role && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {user.role}
                </span>
              )}
            </div>
          )}

          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-red-50 hover:text-red-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-red-500/10 dark:hover:text-red-400"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Keluar
          </button>

          <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 dark:text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              </span>
              online
            </span>
            <span>v2.0</span>
          </div>
        </div>
      )}
    </aside>
  );
}