/**
 * Servicio API móvil para Retiros del Host.
 * Fuente de verdad: backend web de producción (/api/host/withdrawals).
 */
import { appFetch, supabase } from './supabase';
import Constants from 'expo-constants';
import {
  CreateWithdrawalPayload,
  HostWithdrawalsResponse,
  WithdrawalCurrency,
  WithdrawalMethod,
  WithdrawalRequest,
  WithdrawalStatus,
  WalletBalance,
} from '../types';

const ALLOWED_METHODS_BY_CURRENCY: Record<WithdrawalCurrency, WithdrawalMethod[]> = {
  [WithdrawalCurrency.USD]: [WithdrawalMethod.ZELLE, WithdrawalMethod.TRANSFERENCIA],
  [WithdrawalCurrency.VES]: [WithdrawalMethod.PAGO_MOVIL, WithdrawalMethod.TRANSFERENCIA],
};

const EMPTY_WALLET: WalletBalance = {
  totalEarned: 0,
  totalFee: 0,
  netEarned: 0,
  availableToWithdraw: 0,
  totalWithdrawn: 0,
  pendingRelease: 0,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const toCurrency = (v: unknown): WithdrawalCurrency => {
  const value = String(v || '').toUpperCase();
  return value === WithdrawalCurrency.VES ? WithdrawalCurrency.VES : WithdrawalCurrency.USD;
};

const toMethod = (v: unknown): WithdrawalMethod => {
  const value = String(v || '').toUpperCase();
  if (value === WithdrawalMethod.ZELLE) return WithdrawalMethod.ZELLE;
  if (value === WithdrawalMethod.PAGO_MOVIL) return WithdrawalMethod.PAGO_MOVIL;
  return WithdrawalMethod.TRANSFERENCIA;
};

const toStatus = (v: unknown): WithdrawalStatus => {
  const value = String(v || '').toUpperCase();
  if (value === WithdrawalStatus.PROCESSING) return WithdrawalStatus.PROCESSING;
  if (value === WithdrawalStatus.COMPLETED) return WithdrawalStatus.COMPLETED;
  if (value === WithdrawalStatus.REJECTED) return WithdrawalStatus.REJECTED;
  return WithdrawalStatus.PENDING;
};

const getApiBaseUrl = (): string => {
  const constantsAny = Constants as any;
  const manifestExtra =
    constantsAny?.expoConfig?.extra ||
    constantsAny?.manifest?.extra ||
    constantsAny?.manifest2?.extra ||
    constantsAny?.manifest2?.expoClient?.extra ||
    {};

  const appJsonExtra = (() => {
    try {
      return require('../app.json')?.expo?.extra || {};
    } catch {
      return {};
    }
  })();

  const raw =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    '';
  return raw.replace(/\/+$/, '');
};

const getAccessToken = async (): Promise<string> => {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error('No se pudo obtener la sesión para consultar retiros.');
  }

  const token = session?.access_token?.trim();
  if (token) {
    const { data: tokenUser, error: tokenError } = await supabase.auth.getUser(token);
    if (!tokenError && tokenUser?.user?.id) {
      return token;
    }
  }

  const { data: refreshedData, error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  const refreshedToken = refreshedData.session?.access_token?.trim();
  if (!refreshedToken) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  return refreshedToken;
};

const parseWallet = (raw: unknown): WalletBalance => {
  if (!isRecord(raw)) return { ...EMPTY_WALLET };
  return {
    totalEarned: toNum(raw.totalEarned),
    totalFee: toNum(raw.totalFee),
    netEarned: toNum(raw.netEarned),
    availableToWithdraw: toNum(raw.availableToWithdraw),
    totalWithdrawn: toNum(raw.totalWithdrawn),
    pendingRelease: toNum(raw.pendingRelease),
  };
};

const parseWithdrawal = (raw: unknown, idx: number): WithdrawalRequest => {
  if (!isRecord(raw)) {
    return {
      id: `wr-${idx}`,
      hostId: '',
      amount: 0,
      currency: WithdrawalCurrency.USD,
      status: WithdrawalStatus.PENDING,
      paymentMethod: WithdrawalMethod.TRANSFERENCIA,
      paymentDetails: {},
      adminNotes: null,
      processedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  const paymentDetails = isRecord(raw.paymentDetails)
    ? Object.fromEntries(Object.entries(raw.paymentDetails).map(([k, v]) => [k, String(v ?? '')]))
    : {};

  const derivedCurrency = toCurrency(paymentDetails.currency || raw.currency);

  return {
    id: String(raw.id ?? `wr-${idx}`),
    hostId: String(raw.hostId ?? ''),
    amount: toNum(raw.amount),
    // En producción puede venir derivada desde paymentDetails.currency
    currency: derivedCurrency,
    status: toStatus(raw.status),
    paymentMethod: toMethod(raw.paymentMethod),
    paymentDetails,
    adminNotes: raw.adminNotes ? String(raw.adminNotes) : null,
    processedAt: raw.processedAt ? String(raw.processedAt) : null,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
};

const extractResponseRoot = (payload: unknown): Record<string, unknown> => {
  if (!isRecord(payload)) return {};
  if (isRecord(payload.data)) return payload.data;
  if (isRecord(payload.result)) return payload.result;
  return payload;
};

// ─── Fallback directo a Supabase (cuando backend rechaza Bearer) ──────────────

const getHostWithdrawalsFallback = async (): Promise<HostWithdrawalsResponse> => {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user?.id) throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  const userId = user.id;

  const { data: wrRows, error: wrError } = await supabase
    .from('WithdrawalRequest')
    .select('*')
    .eq('hostId', userId)
    .order('createdAt', { ascending: false });
  if (wrError) throw new Error('Error al cargar retiros: ' + wrError.message);

  const withdrawals = (wrRows || []).map((r: unknown, i: number) => parseWithdrawal(r, i));

  // Intentar usar la vista de resumen (misma lógica de backend desktop)
  const { data: summaryRows } = await supabase
    .from('HostWalletSummary')
    .select('currency,totalEarned,totalWithdrawn,pendingRelease')
    .eq('hostId', userId);

  if (summaryRows && summaryRows.length > 0) {
    const summaryByCurrency = new Map<string, Record<string, unknown>>();
    for (const row of summaryRows as Array<Record<string, unknown>>) {
      const currency = String(row.currency ?? '').toUpperCase();
      if (currency) summaryByCurrency.set(currency, row);
    }

    const walletFromSummary = (currency: WithdrawalCurrency): WalletBalance => {
      const row = summaryByCurrency.get(currency);
      const totalEarned = toNum(row?.totalEarned);
      const totalFee = 0;
      const totalWithdrawn = toNum(row?.totalWithdrawn);
      const pendingRelease = toNum(row?.pendingRelease);
      const netEarned = totalEarned - totalFee;
      const availableToWithdraw = Math.max(0, netEarned - totalWithdrawn - pendingRelease);

      return {
        totalEarned,
        totalFee,
        netEarned,
        availableToWithdraw,
        totalWithdrawn,
        pendingRelease,
      };
    };

    const usdWallet = walletFromSummary(WithdrawalCurrency.USD);
    const vesWallet = walletFromSummary(WithdrawalCurrency.VES);

    return {
      wallets: {
        USD: usdWallet,
        VES: vesWallet,
      },
      availableToWithdraw: toNum(usdWallet.availableToWithdraw) + toNum(vesWallet.availableToWithdraw),
      totalEarned: toNum(usdWallet.totalEarned) + toNum(vesWallet.totalEarned),
      totalFee: toNum(usdWallet.totalFee) + toNum(vesWallet.totalFee),
      netEarned: toNum(usdWallet.netEarned) + toNum(vesWallet.netEarned),
      totalWithdrawn: toNum(usdWallet.totalWithdrawn) + toNum(vesWallet.totalWithdrawn),
      withdrawals,
    };
  }

  const withdrawalTotals = (currency: WithdrawalCurrency) => {
    const cw = withdrawals.filter((w) => w.currency === currency);
    return {
      totalWithdrawn: cw
        .filter((w) => w.status === WithdrawalStatus.COMPLETED)
        .reduce((s, w) => s + w.amount, 0),
      pendingRelease: cw
        .filter((w) => w.status === WithdrawalStatus.PENDING || w.status === WithdrawalStatus.PROCESSING)
        .reduce((s, w) => s + w.amount, 0),
    };
  };

  let usdEarned = 0, vesEarned = 0, usdFee = 0, vesFee = 0;
  try {
    const { data: homes } = await supabase.from('Home').select('id').eq('userId', userId);
    if (homes && homes.length > 0) {
      const homeIds = (homes as Array<{ id: string }>).map((h) => h.id);
      const { data: reservations } = await supabase
        .from('Reservation').select('id').in('homeId', homeIds).eq('status', 'COMPLETED');
      if (reservations && reservations.length > 0) {
        const resIds = (reservations as Array<{ id: string }>).map((r) => r.id);
        const { data: payments } = await supabase
          .from('Payment').select('amount, serviceFee, paymentDetails')
          .in('reservationId', resIds).eq('status', 'CONFIRMED');
        if (payments) {
          for (const p of payments as Array<{ amount: unknown; serviceFee: unknown; paymentDetails: unknown }>) {
            const amt = toNum(p.amount);
            const fee = toNum(p.serviceFee);
            const details = isRecord(p.paymentDetails) ? p.paymentDetails : {};
            const payCurrency = String(details.currency ?? '').toUpperCase();
            if (payCurrency === 'VES') {
              vesEarned += amt; vesFee += fee;
            } else {
              usdEarned += amt; usdFee += fee;
            }
          }
        }
      }
    }
  } catch (error) {
    console.warn('[Withdrawals] fallback earnings query failed:', error);
  }

  const buildWallet = (currency: WithdrawalCurrency, totalEarned: number, totalFee: number): WalletBalance => {
    const { totalWithdrawn, pendingRelease } = withdrawalTotals(currency);
    const netEarned = totalEarned - totalFee;
    const availableToWithdraw = Math.max(0, netEarned - totalWithdrawn - pendingRelease);
    return { totalEarned, totalFee, netEarned, availableToWithdraw, totalWithdrawn, pendingRelease };
  };

  return {
    wallets: {
      USD: buildWallet(WithdrawalCurrency.USD, usdEarned, usdFee),
      VES: buildWallet(WithdrawalCurrency.VES, vesEarned, vesFee),
    },
    availableToWithdraw:
      buildWallet(WithdrawalCurrency.USD, usdEarned, usdFee).availableToWithdraw +
      buildWallet(WithdrawalCurrency.VES, vesEarned, vesFee).availableToWithdraw,
    totalEarned: usdEarned + vesEarned,
    totalFee: usdFee + vesFee,
    netEarned: (usdEarned - usdFee) + (vesEarned - vesFee),
    totalWithdrawn:
      buildWallet(WithdrawalCurrency.USD, usdEarned, usdFee).totalWithdrawn +
      buildWallet(WithdrawalCurrency.VES, vesEarned, vesFee).totalWithdrawn,
    withdrawals,
  };
};

const createWithdrawalRequestFallback = async (payload: CreateWithdrawalPayload): Promise<WithdrawalRequest> => {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user?.id) throw new Error('Sesión expirada. Inicia sesión nuevamente.');

  const { data, error } = await supabase
    .from('WithdrawalRequest')
    .insert({
      hostId: user.id,
      amount: payload.amount,
      currency: payload.currency,
      paymentMethod: payload.paymentMethod,
      paymentDetails: payload.paymentDetails,
      status: WithdrawalStatus.PENDING,
    })
    .select()
    .single();

  if (error) throw new Error('Error al registrar solicitud de retiro: ' + error.message);
  return parseWithdrawal(data, 0);
};

const requestHostWithdrawals = async (
  apiBaseUrl: string,
  token: string,
  scheme: 'bearer' | 'Bearer'
) => {
  return appFetch(`${apiBaseUrl}/api/host/withdrawals`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `${scheme} ${token}`,
    },
  });
};

export const getHostWithdrawals = async (): Promise<HostWithdrawalsResponse> => {
  const apiBaseUrl = getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL.');
  }

  const token = await getAccessToken();

  let response = await requestHostWithdrawals(apiBaseUrl, token, 'Bearer');
  if (response.status === 401) {
    response = await requestHostWithdrawals(apiBaseUrl, token, 'bearer');
  }

  if (response.status === 401 || response.status === 403) {
    return getHostWithdrawalsFallback();
  }

  const rawText = await response.text();
  let payload: unknown = null;
  try {
    payload = rawText ? JSON.parse(rawText) : null;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    let message = `Error al obtener retiros (HTTP ${response.status}).`;
    if (isRecord(payload) && typeof payload.message === 'string' && payload.message.trim()) {
      message = payload.message;
    }
    throw new Error(message);
  }

  const root = extractResponseRoot(payload);
  const walletsRoot = isRecord(root.wallets) ? root.wallets : {};
  const withdrawalsRaw = Array.isArray(root.withdrawals) ? root.withdrawals : [];

  return {
    wallets: {
      USD: parseWallet(walletsRoot.USD),
      VES: parseWallet(walletsRoot.VES),
    },
    availableToWithdraw: toNum(root.availableToWithdraw),
    totalEarned: toNum(root.totalEarned),
    totalFee: toNum(root.totalFee),
    netEarned: toNum(root.netEarned),
    totalWithdrawn: toNum(root.totalWithdrawn),
    withdrawals: withdrawalsRaw.map(parseWithdrawal),
  };
};

export const createWithdrawalRequest = async (
  payload: CreateWithdrawalPayload
): Promise<WithdrawalRequest> => {
  if (!payload.amount || payload.amount <= 0) {
    throw new Error('El monto debe ser mayor a 0.');
  }

  const allowedMethods = ALLOWED_METHODS_BY_CURRENCY[payload.currency];
  if (!allowedMethods.includes(payload.paymentMethod)) {
    throw new Error(
      `Método de pago no permitido para ${payload.currency}. Usa: ${allowedMethods.join(', ')}.`
    );
  }

  const apiBaseUrl = getApiBaseUrl();
  if (!apiBaseUrl) {
    throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL.');
  }

  const token = await getAccessToken();

  let response = await appFetch(`${apiBaseUrl}/api/host/withdrawals`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 401) {
    response = await appFetch(`${apiBaseUrl}/api/host/withdrawals`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  }

  if (response.status === 401 || response.status === 403) {
    return createWithdrawalRequestFallback(payload);
  }

  const rawText = await response.text();
  let result: unknown = null;
  try {
    result = rawText ? JSON.parse(rawText) : null;
  } catch {
    result = null;
  }

  if (!response.ok) {
    let message = `Error al crear retiro (HTTP ${response.status}).`;
    if (isRecord(result) && typeof result.message === 'string' && result.message.trim()) {
      message = result.message;
    }
    throw new Error(message);
  }

  const root = extractResponseRoot(result);
  const rawWithdrawal = root.withdrawal ?? root.item ?? result;
  return parseWithdrawal(rawWithdrawal, 0);
};

// ─── Helpers de UI ────────────────────────────────────────────────────────────

export const getWithdrawalStatusLabel = (status: WithdrawalStatus): string => {
  switch (status) {
    case WithdrawalStatus.PENDING:
    case WithdrawalStatus.PROCESSING:
      return 'Pendiente';
    case WithdrawalStatus.COMPLETED:
      return 'Aprobado';
    case WithdrawalStatus.REJECTED:
      return 'Cancelado';
    default:
      return status;
  }
};

export const getWithdrawalStatusColor = (status: WithdrawalStatus): string => {
  switch (status) {
    case WithdrawalStatus.PENDING:
    case WithdrawalStatus.PROCESSING:
      return '#f59e0b';
    case WithdrawalStatus.COMPLETED:
      return '#22c55e';
    case WithdrawalStatus.REJECTED:
      return '#ef4444';
    default:
      return '#94a3b8';
  }
};

export const getMethodsForCurrency = (currency: WithdrawalCurrency): WithdrawalMethod[] =>
  ALLOWED_METHODS_BY_CURRENCY[currency];

export const formatCurrencyAmount = (amount: number, currency: WithdrawalCurrency): string => {
  const formatted = amount.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === WithdrawalCurrency.USD ? `€${formatted}` : `Bs. ${formatted}`;
};
