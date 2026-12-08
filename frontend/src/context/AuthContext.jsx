import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, clearTokens, setTokens } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    const access = localStorage.getItem("dmv_access");
    if (!access) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await apiRequest("/auth/profile/");
      setUser(profile);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const login = async (email, password) => {
    const data = await apiRequest("/auth/login/", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await apiRequest("/auth/register/", {
      method: "POST",
      body: payload,
      auth: false,
    });
    setTokens(data.access, data.refresh);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    const refresh = localStorage.getItem("dmv_refresh");
    try {
      await apiRequest("/auth/logout/", { method: "POST", body: { refresh } });
    } catch {
      // Ignore network errors on logout
    }
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, refreshProfile: loadProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
