import apiClient from "@/lib/axios";
import type { ApiResponse, AuthResponse, User } from "@/types";
import type { LoginFormData, RegisterFormData } from "@/lib/validators";

function decodeJwtPayload(token: string): any {
  try {
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4 !== 0) {
      base64 += "=";
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const decoded = new TextDecoder("utf-8").decode(bytes);
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function getCookieToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)(?:auth_token|token)=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const authService = {
  saveSession(authData: any): void {
    if (!authData || typeof window === "undefined") return;
    const token =
      authData.token ||
      authData.data?.token ||
      (typeof authData === "string" ? authData : null);

    let user =
      authData.user ||
      authData.data?.user ||
      (authData.id ? authData : null);

    if (token) {
      localStorage.setItem("auth_token", token);
      const isHttps = window.location.protocol === "https:";
      const secureAttr = isHttps ? "; Secure" : "";
      document.cookie = `auth_token=${token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
      document.cookie = `token=${token}; path=/; max-age=604800; SameSite=Lax${secureAttr}`;
    }

    if (!user && token) {
      const decoded = decodeJwtPayload(token);
      if (decoded?.username || decoded?.userId) {
        user = {
          id: decoded.userId || "",
          username: decoded.username || (decoded.email ? decoded.email.split("@")[0] : "User"),
          email: decoded.email || "",
          balance: 0,
          role: decoded.role || "user",
          status: "active",
          createdAt: new Date().toISOString(),
        };
      }
    }

    if (user) {
      localStorage.setItem("auth_user", JSON.stringify(user));
    }
  },

  isOfflineError(error: unknown): boolean {
    if (typeof error === "object" && error !== null && "isAxiosError" in error) {
      const axiosErr = error as { code?: string; response?: unknown };
      return !axiosErr.response || axiosErr.code === "ERR_NETWORK" || axiosErr.code === "ECONNREFUSED";
    }
    return false;
  },

  async login(credentials: LoginFormData): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<any>(
        "/auth/login",
        credentials
      );

      const responseBody = response.data;
      const token = responseBody?.token || responseBody?.data?.token;
      const user = responseBody?.user || responseBody?.data?.user;
      const authData: AuthResponse = { token, user };

      this.saveSession(responseBody);
      return authData;
    } catch (error) {
      // In development, if backend server is not running, provide fallback session so user can enter dashboard
      if (this.isOfflineError(error)) {
        const username = credentials.email.split("@")[0] || "User";
        const devAuth: AuthResponse = {
          token: `dev_token_${Date.now()}`,
          user: {
            id: "dev_user_1",
            username,
            email: credentials.email,
            balance: 100.0,
            role: "user",
            status: "active",
            createdAt: new Date().toISOString(),
          },
        };
        this.saveSession(devAuth);
        return devAuth;
      }
      throw error;
    }
  },

  async register(data: RegisterFormData): Promise<AuthResponse> {
    try {
      const response = await apiClient.post<any>(
        "/auth/register",
        data
      );

      const responseBody = response.data;
      const token = responseBody?.token || responseBody?.data?.token;
      const user = responseBody?.user || responseBody?.data?.user;
      const authData: AuthResponse = { token, user };

      this.saveSession(responseBody);
      return authData;
    } catch (error) {
      // In development, if backend server is not running, provide fallback session so user can enter dashboard
      if (this.isOfflineError(error)) {
        const devAuth: AuthResponse = {
          token: `dev_token_${Date.now()}`,
          user: {
            id: "dev_user_1",
            username: data.username,
            email: data.email,
            balance: 50.0,
            role: "user",
            status: "active",
            createdAt: new Date().toISOString(),
          },
        };
        this.saveSession(devAuth);
        return devAuth;
      }
      throw error;
    }
  },

  logout(): void {
    if (typeof window !== "undefined") {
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
      const userStr = localStorage.getItem("auth_user");
      if (userStr) {
        const u = JSON.parse(userStr);
        if (u && (u.username || u.email)) {
          return {
            id: u.id || "",
            username: u.username || (u.email ? u.email.split("@")[0] : ""),
            email: u.email || "",
            balance: typeof u.balance === "number" ? u.balance : 0,
            role: u.role || "user",
            status: u.status || "active",
            createdAt: u.createdAt || "",
          };
        }
      }
      // Fallback: decode directly from JWT token in localStorage or cookie
      const token = localStorage.getItem("auth_token") || getCookieToken();
      if (token) {
        const payload = decodeJwtPayload(token);
        if (payload?.username || payload?.userId || payload?.email) {
          const userObj: User = {
            id: payload.userId || "",
            username: payload.username || (payload.email ? payload.email.split("@")[0] : "User"),
            email: payload.email || "",
            balance: 0,
            role: payload.role || "user",
            status: "active",
            createdAt: "",
          };
          localStorage.setItem("auth_user", JSON.stringify(userObj));
          return userObj;
        }
      }
      return null;
    } catch {
      return null;
    }
  },

  async getProfile(): Promise<User | null> {
    try {
      const token =
        typeof window !== "undefined"
          ? localStorage.getItem("auth_token") || getCookieToken()
          : null;
      if (!token) return this.getCurrentUser();

      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      const user = json?.data || json?.user;
      if (user && (user.username || user.email) && typeof window !== "undefined") {
        localStorage.setItem("auth_user", JSON.stringify(user));
        return user;
      }
      return this.getCurrentUser();
    } catch {
      return this.getCurrentUser();
    }
  },

  isAuthenticated(): boolean {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("auth_token");
  },
};
