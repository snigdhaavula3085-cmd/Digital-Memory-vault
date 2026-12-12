import { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LoadingSpinner } from "./components/common/LoadingSpinner";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { useAuth } from "./hooks/useAuth";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { AddMemoryPage } from "./pages/AddMemoryPage";
import { AISearchPage } from "./pages/AISearchPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CalendarPage } from "./pages/CalendarPage";
import { CollectionsPage } from "./pages/CollectionsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FavoritesPage } from "./pages/FavoritesPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { MemoryDetailsPage } from "./pages/MemoryDetailsPage";
import { MemoryTimelinePage } from "./pages/MemoryTimelinePage";
import { MyMemoriesPage } from "./pages/MyMemoriesPage";
import { OnThisDayPage } from "./pages/OnThisDayPage";
import { RegisterPage } from "./pages/RegisterPage";
import { RemindersPage } from "./pages/RemindersPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SharedMemoryPage } from "./pages/SharedMemoryPage";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-lavender-50 dark:bg-navy-950">
        <LoadingSpinner label="Unlocking your Digital Memory Vault..." />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/shared/:token" element={<SharedMemoryPage />} />

              {/* Authenticated Vault Routes */}
              <Route
                element={
                  <RequireAuth>
                    <DashboardLayout />
                  </RequireAuth>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/add-memory" element={<AddMemoryPage />} />
                <Route path="/memories" element={<MyMemoriesPage />} />
                <Route path="/memories/:id" element={<MemoryDetailsPage />} />
                <Route path="/timeline" element={<MemoryTimelinePage />} />
                <Route path="/on-this-day" element={<OnThisDayPage />} />
                <Route path="/ai-search" element={<AISearchPage />} />
                <Route path="/collections" element={<CollectionsPage />} />
                <Route path="/favorites" element={<FavoritesPage />} />
                <Route path="/reminders" element={<RemindersPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
