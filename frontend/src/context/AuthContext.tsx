import { createContext, ReactNode, useCallback, useEffect, useState } from "react";
import { ACCESS_TOKEN_KEY, getStoredToken } from "../services/api";
import { authService, LoginResult } from "../services/authService";
import { User } from "../types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<LoginResult>;
  verify2FALogin: (challengeToken: string, otpCode: string, rememberMe?: boolean) => Promise<User>;
  register: (payload: {
    email: string;
    full_name?: string;
    username?: string;
    first_name?: string;
    last_name?: string;
    password: string;
    password_confirm: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setUser: (user: User | null) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const applyUserTheme = (profile: User | null) => {
    if (profile?.theme_preference === "dark" || profile?.theme_preference === "light") {
      try {
        localStorage.setItem("dmv_theme", profile.theme_preference);
      } catch {
        // ignore
      }
      if (profile.theme_preference === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }
  };

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken(ACCESS_TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await authService.getProfile();
      setUser(profile);
      applyUserTheme(profile);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email: string, password: string, rememberMe = true): Promise<LoginResult> => {
    const res = await authService.login(email, password, rememberMe);
    if (res.user) {
      setUser(res.user);
      applyUserTheme(res.user);
    }
    return res;
  };

  const verify2FALogin = async (challengeToken: string, otpCode: string, rememberMe = true): Promise<User> => {
    const res = await authService.verify2FALogin(challengeToken, otpCode, rememberMe);
    setUser(res.user);
    applyUserTheme(res.user);
    return res.user;
  };

  const register = async (payload: {
    email: string;
    full_name?: string;
    username?: string;
    first_name?: string;
    last_name?: string;
    password: string;
    password_confirm: string;
  }) => {
    const res = await authService.register(payload);
    setUser(res.user);
    applyUserTheme(res.user);
    return res.user;
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, verify2FALogin, register, logout, refreshProfile, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}
