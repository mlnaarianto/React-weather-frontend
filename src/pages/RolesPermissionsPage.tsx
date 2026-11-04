import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../lib/api';

// ID dari Golang bisa berupa string atau array of bytes (UUID)
type RawId = string | number[];

interface PermissionItem {
  id?: RawId;
  ID?: RawId;
  name: string;
}

interface RoleItem {
  id?: RawId;
  ID?: RawId;
  name: string;
  permissions?: PermissionItem[];
}

const formatSafeId = (id: RawId | undefined): string => {
  if (Array.isArray(id) && id.length === 16) {
    const hex = id.map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return String(id ?? '');
};

const getId = (item: { id?: RawId; ID?: RawId }) => formatSafeId(item.id ?? item.ID);

function getErrorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response?.status === 403) return 'Kamu tidak punya izin untuk aksi ini.';
    const d = err.response?.data;
    return d?.error || d?.message || fallback;
  }
  return fallback;
}

// Kategorisasi permission untuk tampilan yang lebih ramah pengguna.
// Urutan dicek: station → weather → role → user.
function categorizePermission(name: string): string {
  if (name.includes('station')) return 'Stations';
  if (name.includes('weather')) return 'Weather Predictions';
  if (name.includes('role')) return 'Roles';
  if (name.includes('user')) return 'Users';
  return 'Other';
}

const CATEGORY_ICON: Record<string, string> = {
  Stations: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z',
  'Weather Predictions': 'M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z',
  Roles: 'M12 3l8 4v5c0 4.5-3.4 8.4-8 9-4.6-.6-8-4.5-8-9V7l8-4z',
  Users: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  Other: 'M5 12h14M12 5v14',
};

type Notice = { type: 'success' | 'error'; text: string } | null;

export default function PermissionsPage() {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [allPermissions, setAllPermissions] = useState<PermissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Role yang sedang dipilih (null = belum pilih)
  const [selectedRole, setSelectedRole] = useState<RoleItem | null>(null);

  // Permission yang sedang dicentang (state lokal, belum disimpan)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Baseline permission milik role saat dipilih (untuk deteksi perubahan)
  const [baselineIds, setBaselineIds] = useState<string[]>([]);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  // Pencarian permission
  const [search, setSearch] = useState('');

  const fetchData = async () => {
    setLoadError('');
    try {
      const response = await api.get('/api/rbac');
      const resData = response.data?.data?.data || response.data?.data || response.data;
      const fetchedRoles: RoleItem[] = resData.roles || [];
      setRoles(fetchedRoles);
      setAllPermissions(resData.permissions || []);

      // Kalau role yang dipilih sebelumnya masih ada, refresh datanya (agar
      // baseline & permissionCount update), tapi jangan reset pilihan user.
      setSelectedRole((prev) => {
        if (!prev) return prev;
        const prevId = getId(prev);
        const fresh = fetchedRoles.find((r) => getId(r) === prevId);
        return fresh ?? null;
      });
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Gagal mengambil data permission.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* ============ Pilih role ============ */
  const handleSelectRole = (role: RoleItem) => {
    setNotice(null);
    setSearch('');
    setSelectedRole(role);
    const initial = (role.permissions ?? []).map(getId);
    setSelectedIds(initial);
    setBaselineIds(initial);
  };

  /* ============ Toggle permission ============ */
  const togglePermission = (permId: string) => {
    setSelectedIds((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId],
    );
  };

  /* ============ Toggle satu kategori (select all / clear all) ============ */
  const toggleCategory = (categoryPerms: PermissionItem[], checked: boolean) => {
    const ids = categoryPerms.map(getId);
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    } else {
      const idSet = new Set(ids);
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    }
  };

  /* ============ Simpan ============ */
  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRole || saving) return;

    setSaving(true);
    setNotice(null);
    try {
      await api.put(`/api/roles/${getId(selectedRole)}/permissions`, {
        permission_ids: selectedIds,
      });
      setNotice({
        type: 'success',
        text: `Permission role "${selectedRole.name}" berhasil disimpan.`,
      });
      // Refresh data; role aktif akan otomatis diperbarui oleh fetchData.
      await fetchData();
      // Setelah fetch, reset baseline ke state yang baru tersimpan.
      setBaselineIds(selectedIds);
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Gagal menyimpan permission.') });
    } finally {
      setSaving(false);
    }
  };

  /* ============ Derived: grouping permission ============ */
  const groupedPermissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? allPermissions.filter((p) => p.name.toLowerCase().includes(q))
      : allPermissions;

    const groups: Record<string, PermissionItem[]> = {};
    for (const perm of filtered) {
      const cat = categorizePermission(perm.name);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(perm);
    }
    // Sort kategori alfabetis
    const sortedKeys = Object.keys(groups).sort((a, b) => a.localeCompare(b));
    return sortedKeys.map((key) => ({
      category: key,
      permissions: groups[key].sort((a, b) => a.name.localeCompare(b.name)),
    }));
  }, [allPermissions, search]);

  const hasChanges = useMemo(() => {
    if (selectedIds.length !== baselineIds.length) return true;
    const set = new Set(baselineIds);
    return selectedIds.some((id) => !set.has(id));
  }, [selectedIds, baselineIds]);

  /* ============ Header ============ */
  const Header = (
    <div>
      <div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/5 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:border-cyan-400/25 dark:bg-cyan-400/5 dark:text-cyan-300">
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-500" />
        </span>
        rbac · permissions
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
        Kelola{' '}
        <span className="bg-gradient-to-r from-cyan-600 via-cyan-500 to-amber-500 bg-clip-text text-transparent dark:from-cyan-300 dark:via-cyan-400 dark:to-amber-300">
          Permission
        </span>
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Pilih role di kiri, lalu centang permission yang ingin diberikan.
      </p>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {Header}
        <div className="h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0b1220] dark:text-slate-400">
          <svg className="h-4 w-4 animate-spin text-cyan-500" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
            <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <span className="font-medium">Memuat data permission...</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-6">
        {Header}
        <div className="h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
        <div
          role="alert"
          className="relative overflow-hidden rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/5 dark:text-rose-300"
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-500/60 to-transparent" />
          <div className="flex items-start gap-2.5">
            <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="flex-1">
              <p className="font-medium leading-relaxed">{loadError}</p>
              <button
                onClick={() => {
                  setLoading(true);
                  fetchData();
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm ring-1 ring-rose-200 transition-colors hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-rose-500/20"
              >
                Coba lagi
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {Header}

      <div className="h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />

      {notice && (
        <div
          className={`relative overflow-hidden rounded-xl border p-3.5 text-xs font-medium ${
            notice.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/5 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/5 dark:text-rose-300'
          }`}
        >
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
              notice.type === 'success' ? 'via-emerald-500/60' : 'via-rose-500/60'
            }`}
          />
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0">
                {notice.type === 'success' ? (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0 3.75h.008v.008H12v-.008zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                )}
              </span>
              <span className="leading-relaxed">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="shrink-0 text-current opacity-60 hover:opacity-100"
              aria-label="Tutup notifikasi"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth="2.4" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* ============ Layout 2 kolom ============ */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        {/* -------- Sidebar: daftar role -------- */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0b1220]">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/40">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Pilih Role</h3>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
              {roles.length}
            </span>
          </div>

          <ul className="max-h-[520px] overflow-y-auto p-2">
            {roles.length === 0 ? (
              <li className="px-3 py-6 text-center text-xs italic text-slate-400 dark:text-slate-500">
                Belum ada role. Buat role dulu di halaman Roles.
              </li>
            ) : (
              roles.map((role, index) => {
                const roleId = getId(role) || String(index);
                const isActive = selectedRole && getId(selectedRole) === roleId;
                const permCount = role.permissions?.length ?? 0;
                return (
                  <li key={roleId}>
                    <button
                      type="button"
                      onClick={() => handleSelectRole(role)}
                      className={`mb-1 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                        isActive
                          ? 'bg-cyan-500/10 text-cyan-700 ring-1 ring-cyan-500/30 dark:bg-cyan-400/10 dark:text-cyan-300 dark:ring-cyan-400/30'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[10px] font-bold text-white ${
                            isActive
                              ? 'bg-gradient-to-br from-cyan-500 to-indigo-500'
                              : 'bg-gradient-to-br from-slate-400 to-slate-500'
                          }`}
                        >
                          {role.name.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate font-medium">{role.name}</span>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          isActive
                            ? 'bg-cyan-500/20 text-cyan-800 dark:bg-cyan-400/20 dark:text-cyan-200'
                            : 'bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300'
                        }`}
                      >
                        {permCount}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        {/* -------- Panel kanan: permission editor -------- */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0b1220]">
          {!selectedRole ? (
            // Empty state: belum pilih role
            <div className="flex h-full min-h-[400px] flex-col items-center justify-center gap-3 p-8 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cyan-500/10 text-cyan-600 ring-1 ring-cyan-500/25 dark:bg-cyan-400/10 dark:text-cyan-300 dark:ring-cyan-400/25">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </span>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Pilih role di panel kiri
              </p>
              <p className="max-w-sm text-xs text-slate-500 dark:text-slate-400">
                Setelah role dipilih, kamu bisa mencentang permission yang ingin diberikan ke role tersebut.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSave} className="flex h-full flex-col">
              {/* Header panel */}
              <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-amber-500 to-rose-500 text-[11px] font-bold text-white">
                      {selectedRole.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        Permission untuk{' '}
                        <span className="bg-gradient-to-r from-cyan-600 to-amber-500 bg-clip-text text-transparent dark:from-cyan-300 dark:to-amber-300">
                          {selectedRole.name}
                        </span>
                      </h3>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                        {selectedIds.length} dari {allPermissions.length} permission dipilih
                      </p>
                    </div>
                  </div>

                  {/* Search */}
                  <div className="relative">
                    <svg
                      className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth="2"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
                    </svg>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari permission..."
                      className="w-48 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
                    />
                  </div>
                </div>
              </div>

              {/* Daftar permission per kategori */}
              <div className="flex-1 space-y-4 overflow-y-auto p-6">
                {groupedPermissions.length === 0 ? (
                  <p className="py-8 text-center text-sm italic text-slate-400 dark:text-slate-500">
                    {search ? 'Tidak ada permission yang cocok dengan pencarian.' : 'Belum ada permission di sistem.'}
                  </p>
                ) : (
                  groupedPermissions.map((group) => {
                    const allChecked = group.permissions.every((p) => selectedIds.includes(getId(p)));
                    const someChecked = group.permissions.some((p) => selectedIds.includes(getId(p)));
                    return (
                      <div
                        key={group.category}
                        className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800"
                      >
                        {/* Category header */}
                        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/40">
                          <div className="flex items-center gap-2">
                            <span className="grid h-6 w-6 place-items-center rounded-md bg-cyan-500/10 text-cyan-600 dark:bg-cyan-400/10 dark:text-cyan-300">
                              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d={CATEGORY_ICON[group.category] ?? CATEGORY_ICON.Other} />
                              </svg>
                            </span>
                            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              {group.category}
                            </p>
                            <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
                              {group.permissions.filter((p) => selectedIds.includes(getId(p))).length}/{group.permissions.length}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCategory(group.permissions, !allChecked)}
                            className="rounded-md px-2 py-1 text-[11px] font-semibold text-cyan-700 transition-colors hover:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-400/10"
                          >
                            {allChecked ? 'Hapus semua' : someChecked ? 'Pilih semua' : 'Pilih semua'}
                          </button>
                        </div>

                        {/* Permission items */}
                        <div className="grid gap-1.5 p-3 sm:grid-cols-2">
                          {group.permissions.map((perm) => {
                            const permId = getId(perm);
                            const checked = selectedIds.includes(permId);
                            return (
                              <label
                                key={permId}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                                  checked
                                    ? 'border-cyan-500/40 bg-cyan-50/70 text-cyan-900 dark:border-cyan-400/40 dark:bg-cyan-500/10 dark:text-cyan-100'
                                    : 'border-slate-200 text-slate-700 hover:border-cyan-400/30 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-cyan-400/30 dark:hover:bg-white/[0.02]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(permId)}
                                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500 dark:border-slate-600 dark:bg-slate-800"
                                />
                                <span className="truncate font-mono font-medium">{perm.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer / actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/60 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {hasChanges ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                      Ada perubahan belum disimpan
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Semua perubahan tersimpan
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedIds(baselineIds);
                      setNotice(null);
                    }}
                    disabled={saving || !hasChanges}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:bg-slate-800/60"
                  >
                    Reset
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !hasChanges}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:from-blue-700 hover:to-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none dark:from-cyan-500 dark:to-indigo-500 dark:shadow-cyan-500/20 dark:hover:from-cyan-600 dark:hover:to-indigo-600"
                  >
                    {saving ? (
                      <>
                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
                          <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                        </svg>
                        Menyimpan...
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        Simpan
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}