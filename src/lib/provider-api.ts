import axios, { type AxiosRequestConfig } from "axios";
import { resolveAndPinProviderHost } from "@/lib/ssrf-guard";
import { decryptProviderApiKey } from "@/lib/secret-crypto";

export interface RemoteService {
  service: number | string;
  name: string;
  category: string;
  rate: number | string;
  min: number | string;
  max: number | string;
  type?: string;
  desc?: string;
  description?: string;
  dripfeed?: boolean;
  refill?: boolean;
  cancel?: boolean;
}

export interface RemoteBalanceResponse {
  balance?: string | number;
  currency?: string;
  error?: string;
}

const DEFAULT_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Lacost-SMM-Panel/1.0",
};

export class SMMProviderClient {
  private url: string;
  private apiKey: string;
  private username?: string;

  constructor(url: string, apiKey: string, username?: string) {
    this.url = url.trim();
    this.apiKey = decryptProviderApiKey(apiKey).trim();
    this.username = username?.trim();
  }

  private buildParams(action: string, extra: Record<string, string | number> = {}) {
    const params: Record<string, string | number> = {
      key: this.apiKey,
      action,
      ...extra,
    };
    if (this.username) {
      params.username = this.username;
    }
    return params;
  }

  private buildFormBody(params: Record<string, string | number>): URLSearchParams {
    const formData = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => formData.append(k, String(v)));
    return formData;
  }

  /**
   * Executes an outbound provider request with fresh DNS resolution, private-IP blocking,
   * socket IP pinning (anti-DNS-rebinding), HTTPS enforcement, and disabled redirects.
   */
  private async safeRequest<T = unknown>(
    config: Omit<AxiosRequestConfig, "url" | "httpsAgent" | "maxRedirects">
  ): Promise<T> {
    const { parsedUrl, httpsAgent } = await resolveAndPinProviderHost(this.url);
    try {
      const response = await axios.request<T>({
        ...config,
        url: parsedUrl.toString(),
        httpsAgent,
        maxRedirects: 0,
        maxContentLength: 10 * 1024 * 1024, // 10 MB limit to prevent OOM DoS
        maxBodyLength: 10 * 1024 * 1024,
        headers: {
          ...DEFAULT_HEADERS,
          ...config.headers,
        },
      });
      return response.data;
    } finally {
      httpsAgent.destroy();
    }
  }

  async getBalance(): Promise<{ balance: number; currency: string }> {
    const formData = this.buildFormBody(this.buildParams("balance"));
    const data = await this.safeRequest<RemoteBalanceResponse>({
      method: "POST",
      data: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });

    if (typeof data === "object" && data !== null) {
      if (data.error) {
        throw new Error(data.error);
      }
      const rawBalance = parseFloat(String(data.balance ?? "0"));
      return {
        balance: isNaN(rawBalance) ? 0 : rawBalance,
        currency: data.currency || "USD",
      };
    }

    throw new Error("Invalid response format from provider");
  }

  async getServices(): Promise<RemoteService[]> {
    const params = this.buildParams("services");
    const formData = this.buildFormBody(params);

    let rawData: unknown = null;

    // 1. Try POST with form-urlencoded (Standard for 95% of SMM panels)
    try {
      rawData = await this.safeRequest({
        method: "POST",
        data: formData,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        timeout: 30000,
      });
    } catch (formError) {
      // 2. Fallback: Try POST with JSON (never fall back to GET query params to avoid leaking API keys in URLs/logs)
      try {
        rawData = await this.safeRequest({
          method: "POST",
          data: params,
          headers: { "Content-Type": "application/json" },
          timeout: 30000,
        });
      } catch {
        throw formError;
      }
    }

    if (typeof rawData === "string") {
      try {
        rawData = JSON.parse(rawData);
      } catch {
        throw new Error("Provider returned non-JSON response");
      }
    }

    if (Array.isArray(rawData)) {
      return rawData.map((item: Record<string, unknown>) => ({
        service: (item.service || item.id || item.service_id) as number | string,
        name: (item.name || item.service_name || "Service") as string,
        category: (item.category || item.category_name || "General") as string,
        rate: (item.rate || item.price || 0) as number | string,
        min: (item.min || item.min_order || 1) as number | string,
        max: (item.max || item.max_order || 100000) as number | string,
        type: (item.type || "default") as string,
        desc: (item.desc || item.description || item.details || "") as string,
        dripfeed: Boolean(item.dripfeed),
        refill: Boolean(item.refill),
        cancel: Boolean(item.cancel),
      }));
    }

    if (rawData && typeof rawData === "object" && (rawData as { error?: string }).error) {
      throw new Error((rawData as { error: string }).error);
    }

    throw new Error("Invalid services data returned from provider");
  }

  async createOrder(data: {
    service: number | string;
    link: string;
    quantity: number;
    runs?: number;
    interval?: number;
  }): Promise<{ order: number }> {
    const formData = this.buildFormBody(
      this.buildParams("add", {
        service: data.service,
        link: data.link,
        quantity: data.quantity,
        ...(data.runs ? { runs: data.runs } : {}),
        ...(data.interval ? { interval: data.interval } : {}),
      })
    );

    const resData = await this.safeRequest<{ order?: number | string; error?: string }>({
      method: "POST",
      data: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 30000,
    });

    if (resData && typeof resData === "object") {
      if (resData.error) {
        throw new Error(resData.error);
      }
      if (resData.order) {
        return { order: Number(resData.order) };
      }
    }
    throw new Error("Invalid order response from provider");
  }

  async getOrderStatus(orderId: number | string): Promise<{
    charge?: string;
    start_count?: string;
    status?: string;
    remains?: string;
    currency?: string;
  }> {
    const formData = this.buildFormBody(
      this.buildParams("status", { order: orderId })
    );
    return this.safeRequest({
      method: "POST",
      data: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });
  }

  async requestRefill(
    orderId: number | string
  ): Promise<{ refill?: number | string; error?: string }> {
    const formData = this.buildFormBody(
      this.buildParams("refill", { order: orderId })
    );
    return this.safeRequest({
      method: "POST",
      data: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });
  }

  async requestCancel(
    orderId: number | string
  ): Promise<{ cancel?: number | string | boolean; error?: string }> {
    const formData = this.buildFormBody(
      this.buildParams("cancel", { orders: String(orderId) })
    );
    return this.safeRequest({
      method: "POST",
      data: formData,
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });
  }
}