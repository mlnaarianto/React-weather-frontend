// src/App.tsx
import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';

// Context
import { useAuth } from './context/AuthContext';

// Pages
import LoginPage from './pages/LoginPage';
import AppLayout from './components/AppLayout';
import DashboardPage from './pages/DashboardPage';
import StationsPage from './pages/StationsPage';
import WeatherPredictionsPage from './pages/WeatherPredictionsPage';
import RbacPage from './pages/RbacPage';
import RolesPermissionsPage from './pages/RolesPermissionsPage';
import ProfilePage from './pages/ProfilePage';
import UsersPage from './pages/UsersPage';
import ChangePasswordPage from './pages/ChangePasswordPage';

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const { user } = useAuth();

  useEffect(() => {
    const handleStorageChange = () => {
      setToken(localStorage.getItem('token'));
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // 1. Guard untuk memastikan user sudah login
  const ProtectedRoute = ({ children }: { children: ReactNode }) => {
    if (!token) {
      return <Navigate to="/login" replace />;
    }
    return children;
  };

  // 2. Guard untuk memaksa ganti password
  const RequirePasswordChanged = () => {
    if (user?.must_change_password) {
      return <Navigate to="/change-password" replace />;
    }
    return <Outlet />;
  };

  return (
    <BrowserRouter>
      <Routes>
        {/* RUTE PUBLIK */}
        <Route path="/" element={<Navigate to="/public/weather" replace />} />
        <Route path="/login" element={token ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
        <Route
          path="/public/weather"
          element={
            <div className="p-4 md:p-8 bg-slate-50 min-h-screen">
              <WeatherPredictionsPage />
            </div>
          }
        />

        {/* RUTE TERPROTEKSI (Butuh Login) */}
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>

          {/* Halaman ganti password (bisa diakses saat terkunci) */}
          <Route path="/change-password" element={<ChangePasswordPage />} />

          {/* Rute yang dikunci sampai ganti password */}
          <Route element={<RequirePasswordChanged />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/stations" element={<StationsPage />} />
            <Route path="/weather-predictions" element={<WeatherPredictionsPage />} />
            <Route path="/rbac" element={<RbacPage />} />
            <Route path="/roles-permissions" element={<RolesPermissionsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/public/weather" replace />} />
      </Routes>
    </BrowserRouter>
  );
}