import { User } from "../types";
import { api, clearStoredTokens, getStoredToken, REFRESH_TOKEN_KEY, setStoredTokens } from "./api";

export interface AuthResponse {
  user: User;
  access: string;
  refresh: string;
  requires_2fa?: boolean;
  challenge_token?: string;
}

export interface LoginResult {
  requires_2fa?: boolean;
  challenge_token?: string;
  user?: User;
}

export const authService = {
  async login(email: string, password: string, rememberMe = true): Promise<LoginResult> {
    const { data } = await api.post<AuthResponse>("/auth/login/", { email, password });
    if (data.requires_2fa) {
      return { requires_2fa: true, challenge_token: data.challenge_token };
    }
    setStoredTokens(data.access, data.refresh, rememberMe);
    return { user: data.user };
  },

  async verify2FALogin(challenge_token: string, otp_code: string, rememberMe = true): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>("/auth/2fa/login/", { challenge_token, otp_code });
    setStoredTokens(data.access, data.refresh, rememberMe);
    return data;
  },

  async register(payload: {
    email: string;
    full_name?: string;
    username?: string;
    first_name?: string;
    last_name?: string;
    password: string;
    password_confirm: string;
  }): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>("/auth/register/", payload);
    setStoredTokens(data.access, data.refresh, true);
    return data;
  },

  async logout(): Promise<void> {
    const refresh = getStoredToken(REFRESH_TOKEN_KEY);
    try {
      if (refresh) {
        await api.post("/auth/logout/", { refresh });
      }
    } finally {
      clearStoredTokens();
    }
  },

  async getProfile(): Promise<User> {
    const { data } = await api.get<User>("/auth/profile/");
    return data;
  },

  async updateProfile(payload: Partial<User> | FormData): Promise<User> {
    const isForm = payload instanceof FormData;
    const { data } = await api.patch<User>("/auth/profile/", payload, {
      headers: isForm ? { "Content-Type": "multipart/form-data" } : undefined,
    });
    return data;
  },

  async setup2FA(): Promise<{ secret: string; otpauth_uri: string }> {
    const { data } = await api.post<{ secret: string; otpauth_uri: string }>("/auth/2fa/setup/");
    return data;
  },

  async verify2FASetup(otp_code: string): Promise<{ detail: string; two_factor_enabled: boolean }> {
    const { data } = await api.post<{ detail: string; two_factor_enabled: boolean }>("/auth/2fa/verify-setup/", {
      otp_code,
    });
    return data;
  },

  async disable2FA(password: string): Promise<{ detail: string; two_factor_enabled: boolean }> {
    const { data } = await api.post<{ detail: string; two_factor_enabled: boolean }>("/auth/2fa/disable/", {
      password,
    });
    return data;
  },

  async changePassword(current_password: string, new_password: string): Promise<{ detail: string }> {
    const { data } = await api.post<{ detail: string }>("/auth/change-password/", {
      current_password,
      new_password,
    });
    return data;
  },

  async requestPasswordReset(email: string): Promise<{ detail: string; dev_reset_token?: string }> {
    const { data } = await api.post<{ detail: string; dev_reset_token?: string }>("/auth/password-reset/", {
      email,
    });
    return data;
  },

  async confirmPasswordReset(token: string, new_password: string): Promise<{ detail: string }> {
    const { data } = await api.post<{ detail: string }>("/auth/password-reset/confirm/", {
      token,
      new_password,
    });
    return data;
  },

  async listAdminUsers(): Promise<User[]> {
    const { data } = await api.get("/auth/admin/users/");
    return data.results || data;
  },

  async updateAdminUser(id: number, payload: { role?: string; is_active?: boolean }): Promise<User> {
    const { data } = await api.patch<User>(`/auth/admin/users/${id}/`, payload);
    return data;
  },
};
