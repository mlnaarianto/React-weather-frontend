import { useEffect, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { api } from '../lib/api';

// ID dari Golang bisa berupa string atau array of bytes (UUID)
type RawId = string | number[];

interface RoleItem {
  id?: RawId;
  ID?: RawId;
  name: string;
  description?: string;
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

type Notice = { type: 'success' | 'error'; text: string } | null;

export default function RolesPage() {
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Buat role
  const [newRoleName, setNewRoleName] = useState('');
  const [creating, setCreating] = useState(false);

  // Rename role
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [editingName, setEditingName] = useState('');
  const [updating, setUpdating] = useState(false);

  // Hapus role
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [notice, setNotice] = useState<Notice>(null);

  const fetchRoles = async () => {
    setLoadError('');
    try {
      const response = await api.get('/api/rbac');
      const resData = response.data?.data?.data || response.data?.data || response.data;
      setRoles(resData.roles || []);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Gagal mengambil data role.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  /* ============ Create role ============ */
  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (creating) return;

    const trimmed = newRoleName.trim();
    if (!trimmed) {
      setNotice({ type: 'error', text: 'Nama role tidak boleh kosong.' });
      return;
    }

    setCreating(true);
    setNotice(null);
    try {
      await api.post('/api/roles', { name: trimmed });
      setNotice({ type: 'success', text: `Role "${trimmed}" berhasil dibuat.` });
      setNewRoleName('');
      await fetchRoles();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Gagal membuat role.') });
    } finally {
      setCreating(false);
    }
  };

  /* ============ Rename role ============ */
  const handleOpenRename = (role: RoleItem) => {
    setNotice(null);
    setEditingRole(role);
    setEditingName(role.name);
  };

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingRole || updating) return;

    const trimmed = editingName.trim();
    if (!trimmed) {
      setNotice({ type: 'error', text: 'Nama role tidak boleh kosong.' });
      return;
    }
    if (trimmed === editingRole.name) {
      setEditingRole(null);
      return;
    }

    setUpdating(true);
    setNotice(null);
    try {
      await api.put(`/api/roles/${getId(editingRole)}`, { name: trimmed });
      setNotice({ type: 'success', text: `Role berhasil diubah menjadi "${trimmed}".` });
      setEditingRole(null);
      await fetchRoles();
    } catch (err) {
      setNotice({ type: 'error', text: getErrorMessage(err, 'Gagal mengubah role.') });
    } finally {
      setUpdating(false);
    }
  };

  /* ============ Delete role ============ */
  const handleDelete = async (role: RoleItem) => {
    const roleId = getId(role);
    if (!roleId) return;
    if (!window.confirm(`Hapus role "${role.name}"? Aksi ini tidak bisa dibatalkan.`)) return;

    setDeletingId(roleId);
    setNotice(null);
    try {
      await api.delete(`/api/roles/${roleId}`);
      setNotice({ type: 'success', text: `Role "${role.name}" berhasil dihapus.` });
      if (editingRole && getId(editingRole) === roleId) setEditingRole(null);
      await fetchRoles();
    } catch (err) {
      setNotice({
        type: 'error',
        text: getErrorMessage(err, 'Gagal menghapus role. Role mungkin masih dipakai user.'),
      });
    } finally {
      setDeletingId(null);
    }
  };

  /* ============ Header reusable ============ */
  const Header = (
    <div>
      <div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/5 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:border-cyan-400/25 dark:bg-cyan-400/5 dark:text-cyan-300">
        <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-60" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-500" />
        </span>
        rbac · roles
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
        Kelola{' '}
        <span className="bg-gradient-to-r from-cyan-600 via-cyan-500 to-amber-500 bg-clip-text text-transparent dark:from-cyan-300 dark:via-cyan-400 dark:to-amber-300">
          Role
        </span>
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Buat, ubah nama, dan hapus role. Untuk mengatur permission role, buka halaman Permissions.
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
          <span className="font-medium">Memuat data role...</span>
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
                  fetchRoles();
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

      {/* ============ Form buat role baru ============ */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0b1220]">
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-cyan-500/10 text-cyan-600 ring-1 ring-cyan-500/25 dark:bg-cyan-400/10 dark:text-cyan-300 dark:ring-cyan-400/25">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="1.9" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Buat Role Baru</h3>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
                role tanpa permission tidak memberi akses apa pun
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleCreate} className="p-6">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="contoh: operator, viewer, editor"
              maxLength={100}
              disabled={creating}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-900/40"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:from-blue-700 hover:to-cyan-700 hover:shadow-blue-600/35 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none dark:from-cyan-500 dark:to-indigo-500 dark:shadow-cyan-500/20 dark:hover:from-cyan-600 dark:hover:to-indigo-600"
            >
              {creating ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
                    <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                  </svg>
                  Membuat...
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth="2.2" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  Buat Role
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ============ Tabel role ============ */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0b1220]">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/40">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Daftar Role</h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">
            {roles.length} role
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500 dark:border-slate-800 dark:bg-slate-900/20 dark:text-slate-400">
                <th className="px-6 py-3">Nama Role</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm text-slate-700 dark:divide-slate-800 dark:text-slate-300">
              {roles.length > 0 ? (
                roles.map((role, index) => {
                  const roleId = getId(role) || String(index);
                  return (
                    <tr
                      key={roleId}
                      className="transition-colors hover:bg-slate-50/50 dark:hover:bg-white/[0.02]"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-amber-500 to-rose-500 text-[11px] font-bold text-white">
                            {role.name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {role.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenRename(role)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-cyan-400/50 hover:text-cyan-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:border-cyan-400/40 dark:hover:text-cyan-300"
                          >
                            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(role)}
                            disabled={deletingId === roleId}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/5 dark:text-rose-300 dark:hover:bg-rose-500/15"
                          >
                            {deletingId === roleId ? (
                              <>
                                <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
                                  <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                                </svg>
                                Menghapus...
                              </>
                            ) : (
                              <>
                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                Hapus
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={2} className="px-6 py-10 text-center text-slate-400 italic dark:text-slate-500">
                    Belum ada role. Buat role baru di form di atas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ============ Form rename role ============ */}
      {editingRole && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0b1220]">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/40">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Rename Role{' '}
              <span className="bg-gradient-to-r from-cyan-600 to-amber-500 bg-clip-text text-transparent dark:from-cyan-300 dark:to-amber-300">
                {editingRole.name}
              </span>
            </h3>
          </div>
          <form onSubmit={handleRename} className="p-6">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={editingName}
                onChange={(e) => setEditingName(e.target.value)}
                maxLength={100}
                disabled={updating}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-100 dark:disabled:bg-slate-900/40"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRole(null)}
                  disabled={updating}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:bg-slate-800/60"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition-all hover:from-blue-700 hover:to-cyan-700 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none dark:from-cyan-500 dark:to-indigo-500 dark:shadow-cyan-500/20 dark:hover:from-cyan-600 dark:hover:to-indigo-600"
                >
                  {updating ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}