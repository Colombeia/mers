import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { appFetch, supabase } from './supabase';

const RATE_CACHE_MS = 30 * 1000;

let cachedBcvRate: number | null = null;
let cachedBcvRateAt = 0;
let pendingRatePromise: Promise<number | null> | null = null;

export interface BcvRateInfo {
  bcvRate: number | null;
  bcvRateDate?: string | null;
  source?: string;
}

const moneyFormatter = new Intl.NumberFormat('es-VE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const getApiBaseUrl = () => {
  try {
    const extra = require('../app.json')?.expo?.extra || {};
    const rawUrl =
      process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      process.env.EXPO_PUBLIC_API_URL?.trim() ||
      extra.EXPO_PUBLIC_API_BASE_URL?.trim() ||
      extra.EXPO_PUBLIC_API_URL?.trim() ||
      '';

    return rawUrl.replace(/\/+$/, '');
  } catch {
    return '';
  }
};

const getConfiguredBcvRate = (): number => {
  try {
    const extra = require('../app.json')?.expo?.extra || {};
    return parseBcvRateValue(
      process.env.EXPO_PUBLIC_BCV_RATE?.trim() || extra.EXPO_PUBLIC_BCV_RATE?.trim() || ''
    );
  } catch {
    return 0;
  }
};

export const parseBcvRateValue = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  const rawText = String(value ?? '').trim();
  if (!rawText) return 0;

  const compact = rawText.replace(/\s+/g, '');
  const hasComma = compact.includes(',');
  const hasDot = compact.includes('.');

  let normalized = compact;
  if (hasComma && hasDot) {
    normalized = compact.lastIndexOf(',') > compact.lastIndexOf('.')
      ? compact.replace(/\./g, '').replace(',', '.')
      : compact.replace(/,/g, '');
  } else if (hasComma) {
    normalized = compact.replace(',', '.');
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const extractBcvRateFromPayload = (payload: any): BcvRateInfo => {
  const candidates = [
    { rate: payload?.bcvRate, date: payload?.bcvRateDate },
    { rate: payload?.rate, date: payload?.effectiveDate },
    { rate: payload?.tasa, date: payload?.fecha },
    { rate: payload?.exchangeRate, date: payload?.exchangeRateDate },
    { rate: payload?.euroRate, date: payload?.euroRateDate },
    { rate: payload?.bcvProximaRate, date: payload?.bcvProximaRateDate },
    { rate: payload?.data?.bcvRate, date: payload?.data?.bcvRateDate },
    { rate: payload?.data?.rate, date: payload?.data?.effectiveDate },
    { rate: payload?.data?.tasa, date: payload?.data?.fecha },
    { rate: payload?.tasasAnteriores?.[0]?.tasa, date: payload?.tasasAnteriores?.[0]?.fecha },
  ];

  for (const candidate of candidates) {
    const parsed = parseBcvRateValue(candidate.rate);
    if (parsed > 0) {
      return {
        bcvRate: parsed,
        bcvRateDate: candidate.date || null,
      };
    }
  }

  return {
    bcvRate: 0,
    bcvRateDate: null,
  };
};

export const fetchCurrentBcvRateInfo = async (options?: { force?: boolean }): Promise<BcvRateInfo> => {
  const now = Date.now();
  const forceRefresh = options?.force === true;

  if (!forceRefresh && cachedBcvRate !== null && now - cachedBcvRateAt < RATE_CACHE_MS) {
    return {
      bcvRate: cachedBcvRate,
      bcvRateDate: null,
      source: 'cache',
    };
  }

  if (pendingRatePromise) {
    const pendingRate = await pendingRatePromise;
    return {
      bcvRate: pendingRate,
      bcvRateDate: null,
      source: 'pending',
    };
  }

  pendingRatePromise = (async () => {
    const { data: platformRows, error: platformError } = await supabase
      .from('PlatformConfig')
      .select('bcvRate,bcvRateDate,bcvProximaRate,bcvProximaRateDate')
      .order('bcvRateDate', { ascending: false, nullsFirst: false })
      .limit(1);

    if (!platformError) {
      const platformConfig = Array.isArray(platformRows) ? platformRows[0] : platformRows;
      const platformRateInfo = extractBcvRateFromPayload(platformConfig);

      if ((platformRateInfo.bcvRate || 0) > 0) {
        cachedBcvRate = platformRateInfo.bcvRate;
        cachedBcvRateAt = Date.now();
        return platformRateInfo.bcvRate;
      }
    } else {
      console.warn('No se pudo obtener la tasa BCV desde PlatformConfig.', platformError);
    }

    const { data: historyRows, error: historyError } = await supabase
      .from('BcvRateHistory')
      .select('rate,effectiveDate')
      .order('effectiveDate', { ascending: false, nullsFirst: false })
      .limit(1);

    if (!historyError) {
      const historyEntry = Array.isArray(historyRows) ? historyRows[0] : historyRows;
      const historyRateInfo = extractBcvRateFromPayload(historyEntry);

      if ((historyRateInfo.bcvRate || 0) > 0) {
        cachedBcvRate = historyRateInfo.bcvRate;
        cachedBcvRateAt = Date.now();
        return historyRateInfo.bcvRate;
      }
    }

    const apiBaseUrl = getApiBaseUrl();

    if (apiBaseUrl) {
      try {
        const response = await appFetch(`${apiBaseUrl}/api/admin/settings/bcv-rate`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });

        const rawText = await response.text();
        const payload = rawText ? JSON.parse(rawText) : null;
        const apiRateInfo = extractBcvRateFromPayload(payload);

        if (response.ok && (apiRateInfo.bcvRate || 0) > 0) {
          cachedBcvRate = apiRateInfo.bcvRate;
          cachedBcvRateAt = Date.now();
          return apiRateInfo.bcvRate;
        }
      } catch (error) {
        console.warn('No se pudo leer la tasa BCV desde el backend web.', error);
      }
    }

    const configuredRate = getConfiguredBcvRate();
    if (configuredRate > 0) {
      cachedBcvRate = configuredRate;
      cachedBcvRateAt = Date.now();
      return configuredRate;
    }

    return null;
  })();

  try {
    const bcvRate = await pendingRatePromise;
    return {
      bcvRate,
      bcvRateDate: null,
      source: 'resolved',
    };
  } finally {
    pendingRatePromise = null;
  }
};

export const fetchCurrentBcvRate = async (options?: { force?: boolean }): Promise<number | null> => {
  const info = await fetchCurrentBcvRateInfo(options);
  return info.bcvRate;
};

export const useBcvRate = () => {
  const [bcvRate, setBcvRate] = useState<number | null>(cachedBcvRate);

  useEffect(() => {
    let isMounted = true;

    const refreshRate = async (force = false) => {
      try {
        const rate = await fetchCurrentBcvRate({ force });
        if (isMounted) {
          setBcvRate(rate);
        }
      } catch {
        if (isMounted) {
          setBcvRate(null);
        }
      }
    };

    refreshRate(true);

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshRate(true);
      }
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return bcvRate;
};

export const formatEuroAmount = (value: number) => `€${moneyFormatter.format(Number(value || 0))}`;

export const formatBsFromEuro = (value: number, bcvRate?: number | null): string | null => {
  if (!bcvRate || !Number.isFinite(bcvRate) || bcvRate <= 0) {
    return null;
  }

  const amountBs = Number(value || 0) * bcvRate;
  return `Bs. ${moneyFormatter.format(amountBs)}`;
};
