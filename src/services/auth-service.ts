import apiClient from "@/lib/axios";
import type { AuthResponse, User } from "@/types";
import type { LoginFormData, RegisterFormData } from "@/lib/validators";

function sanitizeClientUser(user: any): User | null {
  if (!user || (!user.username && !user.email)) return null;
  return {
    id: user.id || "",
    username: user.username || (user.email ? user.email.split("@")[0] : ""),
    email: user.email || "",
    balance: typeof user.balance === "number" ? user.balance : 0,
    status: user.status || "active",
    createdAt: user.createdAt || "",
  };
}

export const authService = {
  saveSession(authData: any): void {
    if (!authData || typeof window === "undefined") return;
    localStorage.removeItem("auth_token");

    const rawUser =
      authData.user ||
      authData.data?.user ||
      (authData.id ? authData : null);

    const safeUser = sanitizeClientUser(rawUser);
    if (safeUser) {
      localStorage.setItem("auth_user", JSON.stringify(safeUser));
    }
  },

  async login(credentials: LoginFormData): Promise<AuthResponse> {
    const response = await apiClient.post<any>("/auth/login", credentials);
    const responseBody = response.data;
    const user = sanitizeClientUser(responseBody?.user || responseBody?.data?.user);
    this.saveSession(responseBody);
    return { user: user as User };
  },

  async register(data: RegisterFormData): Promise<AuthResponse> {
    const response = await apiClient.post<any>("/auth/register", data);
    const responseBody = response.data;
    const user = sanitizeClientUser(responseBody?.user || responseBody?.data?.user);
    this.saveSession(responseBody);
    return { user: user as User };
  },

  async logout(): Promise<void> {
    if (typeof window !== "undefined") {
      try {
        await fetch("/api/auth/logout", { method: "POST" });
      } catch {}
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
      document.cookie = "auth_token=; path=/; max-age=0; SameSite=Lax";
      document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
      window.location.href = "/login";
    }
  },

  getCurrentUser(): User | null {
    if (typeof window === "undefined") return null;
    try {
      localStorage.removeItem("auth_token");
      const userStr = localStorage.getItem("auth_user");
      if (userStr) {
        const u = JSON.parse(userStr);
        return sanitizeClientUser(u);
      }
      return null;
    } catch {
      return null;
    }
  },

  async getProfile(): Promise<User | null> {
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "same-origin",
      });
      if (res.status === 401 || res.status === 403) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("auth_user");
          localStorage.removeItem("auth_token");
        }
        return null;
      }
      const json = await res.json();
      const safeUser = sanitizeClientUser(json?.data || json?.user);
      if (safeUser && typeof window !== "undefined") {
        localStorage.setItem("auth_user", JSON.stringify(safeUser));
        return safeUser;
      }
      return this.getCurrentUser();
    } catch {
      return this.getCurrentUser();
    }
  },

  isAuthenticated(): boolean {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("auth_user");
  },
};
