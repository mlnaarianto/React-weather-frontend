// src/lib/api.ts
import axios, {
  isAxiosError,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

// ---------- Tipe & helper user ----------
export interface User {
  id: string;
  username: string;
  name: string;
  role: string;
  email?: string;
  avatar?: string; // URL absolut
  must_change_password?: boolean;
  permissions?: string[];
}

const USER_EVENT = 'auth:user-updated';

export function resolvePhotoUrl(p?: string | null): string | undefined {
  if (!p) return undefined;
  return p.startsWith('http') ? p : `${API_URL}${p}`;
}

export function getStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function saveUser(user: User) {
  localStorage.setItem('user', JSON.stringify(user));
  window.dispatchEvent(new CustomEvent(USER_EVENT, { detail: user }));
}

export function onUserUpdated(cb: (u: User | null) => void) {
  const handler = () => cb(getStoredUser());
  window.addEventListener(USER_EVENT, handler);
  return () => window.removeEventListener(USER_EVENT, handler);
}

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.dispatchEvent(new CustomEvent(USER_EVENT));
}

export function saveSession(d: any) {
  localStorage.setItem('token', d.token);
  const prev = getStoredUser();
  saveUser({
    ...(prev?.id === d.id ? prev : {}),
    id: d.id,
    username: d.username,
    name: d.name,
    role: d.role,
    avatar: resolvePhotoUrl(d.photo_url),
    must_change_password: d.must_change_password,
    // Jika respons tidak membawa permissions (login/refresh), pertahankan yang lama.
    permissions: d.permissions ?? (prev?.id === d.id ? prev?.permissions : undefined),
  });
}

// ---------- Helper pesan error ----------
// Backend membungkus respons di field `data` (lihat helpers.Response*),
// jadi pesan error bisa ada di `data.data.error` atau di `data.error`.
export function getErrorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    const d = err.response?.data as any;
    return (
      d?.data?.error ||
      d?.data?.message ||
      d?.error ||
      d?.message ||
      `${fallback} (HTTP ${err.response?.status ?? 'tanpa respons'})`
    );
  }
  return fallback;
}

// ---------- Axios instance ----------
export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshPromise: Promise<string> | null = null;

function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_URL}/refresh`, null, { withCredentials: true })
      .then((res) => {
        saveSession(res.data.data);
        return res.data.data.token as string;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

// Endpoint yang TIDAK boleh memicu auto-refresh saat menerima 401.
// '/profile/password' dimasukkan agar "password lama salah" tidak
// dianggap token kedaluwarsa (yang akan memutar refresh token & logout).
const NO_REFRESH_PATHS = ['/login', '/refresh', '/logout', '/profile/password'];

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as RetryConfig | undefined;
    const url = original?.url ?? '';
    const skipRefresh = NO_REFRESH_PATHS.some((p) => url.includes(p));

    if (error.response?.status === 401 && original && !original._retry && !skipRefresh) {
      original._retry = true;
      try {
        const newToken = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        clearSession();
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  },
);

// ---------- Endpoint auth & profil ----------

export async function fetchMe(): Promise<User> {
  const res = await api.get('/api/me');
  const d = res.data.data || res.data; // backend membungkus di 'data'

  const prev = getStoredUser();
  const user: User = {
    id: d.id,
    username: d.username,
    name: d.name,
    email: d.email,
    role: d.role,
    avatar: resolvePhotoUrl(d.photo_url),
    must_change_password: d.must_change_password,
    permissions: d.permissions ?? prev?.permissions,
  };
  saveUser(user);
  return user;
}

export async function uploadProfilePhoto(file: File): Promise<User> {
  const form = new FormData();
  form.append('photo', file);
  await api.post('/api/profile/photo', form);
  return fetchMe();
}

export async function deleteProfilePhoto(): Promise<User> {
  await api.delete('/api/profile/photo');
  return fetchMe();
}

// =========================================================================
// GANTI PASSWORD
// Parameter disesuaikan dengan struct Go: ChangePasswordInput
// =========================================================================
export async function changePassword(input: {
  current_password: string;
  new_password: string;
  confirm_password: string;
}) {
  // Panggil endpoint sesuai routes.go (PUT /api/profile/password)
  await api.put('/api/profile/password', input);
  
  // Karena backend Go memanggil RevokeAllByUser dan clearRefreshCookie,
  // token kita saat ini sudah tidak valid. Kita harus membersihkan sesi
  // di frontend dan mengarahkan user ke halaman login.
  clearSession();
  window.location.href = '/login';
}

export async function logout() {
  try {
    await api.post('/logout');
  } catch {
    // tetap bersihkan sisi client
  }
  clearSession();
  window.location.href = '/login';
}