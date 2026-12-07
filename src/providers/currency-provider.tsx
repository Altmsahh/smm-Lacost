"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export type Currency = "USD" | "EGP";
export type RateSource = "binance_p2p" | "er_api" | "fallback";

interface CurrencyContextValue {
  currency: Currency;
  usdToEgpRate: number;
  rateSource: RateSource;
  lastUpdated: string | null;
  loading: boolean;
  symbol: string;
  setCurrency: (c: Currency) => void;
  toggleCurrency: () => void;
  refreshRate: () => Promise<void>;
  formatAmount: (usdAmount: number, decimals?: number) => string;
  convertFromUsd: (usdAmount: number) => number;
  convertToUsd: (egpAmount: number) => number;
}

const CurrencyContext = createContext<CurrencyContextValue | undefined>(undefined);

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>("USD");
  const [usdToEgpRate, setUsdToEgpRate] = useState<number>(55.0);
  const [rateSource, setRateSource] = useState<RateSource>("binance_p2p");
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchRate = useCallback(async (forceRefresh = false) => {
    try {
      const res = await fetch(
        forceRefresh ? "/api/currency/rates?refresh=1" : "/api/currency/rates"
      );
      const data = await res.json();
      if (data.success && typeof data.rate === "number") {
        setUsdToEgpRate(data.rate);
        if (
          data.source === "binance_p2p" ||
          data.source === "er_api" ||
          data.source === "fallback"
        ) {
          setRateSource(data.source);
        }
        if (typeof data.lastUpdated === "string") {
          setLastUpdated(data.lastUpdated);
        }
      }
    } catch (err) {
      console.error("Failed to fetch live currency rate:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshRate = useCallback(async () => {
    setLoading(true);
    await fetchRate(true);
  }, [fetchRate]);

  // Load saved currency from localStorage on mount & keep daily Binance USDT/EGP rate fresh
  useEffect(() => {
    try {
      const saved = localStorage.getItem("preferred_currency") as Currency | null;
      if (saved === "USD" || saved === "EGP") {
        setCurrencyState(saved);
      }
    } catch {
      // ignore
    }

    fetchRate(false);
    const interval = setInterval(() => {
      fetchRate(false);
    }, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchRate]);

  const setCurrency = useCallback((c: Currency) => {
    setCurrencyState(c);
    try {
      localStorage.setItem("preferred_currency", c);
    } catch {
      // ignore
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrencyState((prev) => {
      const next = prev === "USD" ? "EGP" : "USD";
      try {
        localStorage.setItem("preferred_currency", next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const convertFromUsd = useCallback(
    (usdAmount: number) => {
      return usdAmount * usdToEgpRate;
    },
    [usdToEgpRate]
  );

  const convertToUsd = useCallback(
    (egpAmount: number) => {
      return egpAmount / (usdToEgpRate || 1);
    },
    [usdToEgpRate]
  );

  const formatAmount = useCallback(
    (usdAmount: number, decimals: number = 2): string => {
      const amount = Number(usdAmount) || 0;
      if (currency === "USD") {
        return `$${amount.toFixed(decimals)}`;
      }
      const egpVal = amount * usdToEgpRate;
      return `${egpVal.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })} ج.م`;
    },
    [currency, usdToEgpRate]
  );

  const symbol = currency === "USD" ? "$" : "ج.م";

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        usdToEgpRate,
        rateSource,
        lastUpdated,
        loading,
        symbol,
        setCurrency,
        toggleCurrency,
        refreshRate,
        formatAmount,
        convertFromUsd,
        convertToUsd,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrency must be used within a <CurrencyProvider>");
  }
  return context;
}

