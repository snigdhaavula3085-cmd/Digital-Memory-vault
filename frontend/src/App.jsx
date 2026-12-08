import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { apiRequest } from "./api/client";
import Layout from "./components/Layout";
import MemoryDetailModal from "./components/MemoryDetailModal";
import ShareModal from "./components/ShareModal";
import UploadMemoryModal from "./components/UploadMemoryModal";
import { AuthProvider, useAuth } from "./context/AuthContext";
import CollectionsPage from "./pages/CollectionsPage";
import DashboardPage from "./pages/DashboardPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import RemindersPage from "./pages/RemindersPage";
import RewindPage from "./pages/RewindPage";
import SettingsPage from "./pages/SettingsPage";
import SharedMemoryPage from "./pages/SharedMemoryPage";
import TimelinePage from "./pages/TimelinePage";
import VaultPage from "./pages/VaultPage";

function ProtectedShell() {
  const { user, loading } = useAuth();
  const [collections, setCollections] = useState([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [activeMemory, setActiveMemory] = useState(null);
  const [shareMemory, setShareMemory] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadCollections = useCallback(() => {
    if (!user) return;
    apiRequest("/collections/")
      .then((res) => setCollections(res.results || res || []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadCollections();
  }, [loadCollections, refreshKey]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Unlocking Digital Memory Vault...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <>
      <Routes>
        <Route element={<Layout onOpenUpload={() => setUploadOpen(true)} />}>
          <Route
            path="/"
            element={
              <DashboardPage
                onOpenMemory={setActiveMemory}
                onShareMemory={setShareMemory}
                refreshKey={refreshKey}
              />
            }
          />
          <Route
            path="/vault"
            element={
              <VaultPage
                collections={collections}
                onOpenMemory={setActiveMemory}
                onShareMemory={setShareMemory}
                refreshKey={refreshKey}
              />
            }
          />
          <Route
            path="/rewind"
            element={
              <RewindPage
                onOpenMemory={setActiveMemory}
                onShareMemory={setShareMemory}
                refreshKey={refreshKey}
              />
            }
          />
          <Route
            path="/timeline"
            element={
              <TimelinePage
                onOpenMemory={setActiveMemory}
                onShareMemory={setShareMemory}
                refreshKey={refreshKey}
              />
            }
          />
          <Route
            path="/collections"
            element={<CollectionsPage collections={collections} onRefresh={loadCollections} />}
          />
          <Route path="/reminders" element={<RemindersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>

      <UploadMemoryModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        collections={collections}
        onCreated={bumpRefresh}
      />

      <MemoryDetailModal
        memory={activeMemory}
        onClose={() => setActiveMemory(null)}
        onUpdated={(updated) => {
          setActiveMemory(updated);
          bumpRefresh();
        }}
        onShare={(mem) => {
          setActiveMemory(null);
          setShareMemory(mem);
        }}
      />

      <ShareModal memory={shareMemory} onClose={() => setShareMemory(null)} />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/shared/:token" element={<SharedMemoryPage />} />
          <Route path="/*" element={<ProtectedShell />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
