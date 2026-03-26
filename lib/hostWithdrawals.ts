/**
 * Servicio API móvil para Retiros de Anfitrión.
 * Endpoints: GET /api/host/withdrawals, POST /api/host/withdrawals
 */
import { supabase } from './supabase';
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
  availableToWithdraw: 0,
  totalWithdrawn: 0,
  pendingRelease: 0,
};

const EMPTY_RESPONSE: HostWithdrawalsResponse = {
  wallets: { USD: { ...EMPTY_WALLET }, VES: { ...EMPTY_WALLET } },
  withdrawals: [],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const getApiBaseUrl = (): string => {
  const raw =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    '';
  return raw.replace(/\/+$/, '');
};

const getAccessToken = async (): Promise<string> => {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error('No se pudo obtener la sesión.');
  const token = data.session?.access_token?.trim();
  if (!token) throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  return token;
};

const parseNumber = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const parseWallet = (raw: unknown): WalletBalance => {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_WALLET };
  const r = raw as Record<string, unknown>;
  return {
    availableToWithdraw: parseNumber(r.availableToWithdraw),
    totalWithdrawn: parseNumber(r.totalWithdrawn),
    pendingRelease: parseNumber(r.pendingRelease ?? 0),
  };
};

const parseWithdrawal = (raw: unknown, idx: number): WithdrawalRequest => {
  if (!raw || typeof raw !== 'object') {
    return {
      id: `wr-${idx}`,
      hostId: '',
      amount: 0,
      currency: WithdrawalCurrency.USD,
      status: WithdrawalStatus.PENDING,
      paymentMethod: WithdrawalMethod.TRANSFERENCIA,
      paymentDetails: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  const r = raw as Record<string, unknown>;
  return {
    id: String(r.id ?? `wr-${idx}`),
    hostId: String(r.hostId ?? ''),
    amount: parseNumber(r.amount),
    currency: (r.currency as WithdrawalCurrency) ?? WithdrawalCurrency.USD,
    status: (r.status as WithdrawalStatus) ?? WithdrawalStatus.PENDING,
    paymentMethod: (r.paymentMethod as WithdrawalMethod) ?? WithdrawalMethod.TRANSFERENCIA,
    paymentDetails:
      r.paymentDetails && typeof r.paymentDetails === 'object'
        ? (r.paymentDetails as Record<string, string>)
        : {},
    adminNotes: r.adminNotes ? String(r.adminNotes) : null,
    processedAt: r.processedAt ? String(r.processedAt) : null,
    createdAt: String(r.createdAt ?? new Date().toISOString()),
    updatedAt: String(r.updatedAt ?? new Date().toISOString()),
  };
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Obtiene resumen de wallets + historial de retiros del host autenticado.
 */
export const getHostWithdrawals = async (): Promise<HostWithdrawalsResponse> => {
  const apiBaseUrl = getApiBaseUrl();
  if (!apiBaseUrl) throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL.');

  const token = await getAccessToken();

  const res = await fetch(`${apiBaseUrl}/api/host/withdrawals`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });

  const text = await res.text();
  let payload: unknown = null;
  try { payload = JSON.parse(text); } catch { /* keep null */ }

  if (!res.ok) {
    const msg =
      (payload && typeof payload === 'object' && 'message' in payload
        ? String((payload as Record<string, unknown>).message)
        : null) ||
      `Error al obtener retiros (HTTP ${res.status}).`;
    throw new Error(msg);
  }

  if (!payload || typeof payload !== 'object') return EMPTY_RESPONSE;

  const p = payload as Record<string, unknown>;

  const walletsRaw = p.wallets as Record<string, unknown> | undefined;
  const wallets = {
    USD: parseWallet(walletsRaw?.USD),
    VES: parseWallet(walletsRaw?.VES),
  };

  const withdrawalsRaw = Array.isArray(p.withdrawals) ? p.withdrawals : [];
  const withdrawals: WithdrawalRequest[] = withdrawalsRaw.map(parseWithdrawal);

  return { wallets, withdrawals };
};

/**
 * Crea una nueva solicitud de retiro para el host autenticado.
 */
export const createWithdrawalRequest = async (
  payload: CreateWithdrawalPayload
): Promise<WithdrawalRequest> => {
  const apiBaseUrl = getApiBaseUrl();
  if (!apiBaseUrl) throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL.');

  // Validaciones de cliente
  if (!payload.amount || payload.amount <= 0) {
    throw new Error('El monto debe ser mayor a 0.');
  }
  const allowed = ALLOWED_METHODS_BY_CURRENCY[payload.currency];
  if (!allowed.includes(payload.paymentMethod)) {
    throw new Error(
      `Método de pago no permitido para ${payload.currency}. Usa: ${allowed.join(', ')}.`
    );
  }

  const token = await getAccessToken();

  const res = await fetch(`${apiBaseUrl}/api/host/withdrawals`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  let result: unknown = null;
  try { result = JSON.parse(text); } catch { /* keep null */ }

  if (!res.ok) {
    const p2 = result as Record<string, unknown> | null;
    const msg =
      (p2?.message ? String(p2.message) : null) ||
      `Error al crear retiro (HTTP ${res.status}).`;
    throw new Error(msg);
  }

  const data = (result as Record<string, unknown>)?.withdrawal ?? result;
  return parseWithdrawal(data, 0);
};

// ─── Helpers de UI ────────────────────────────────────────────────────────────

/** Mapea status de BD a label legible para el usuario final */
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
  return currency === WithdrawalCurrency.USD ? `$${formatted}` : `Bs. ${formatted}`;
};
