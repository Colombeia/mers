import { supabase } from './supabase';

// ─────────────────────────────────────────────────────────────────────────────
// Tipos
// ─────────────────────────────────────────────────────────────────────────────
export interface TwoFactorStatus {
  enabled: boolean;
}

export interface TwoFactorResult {
  ok: boolean;
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Verificar estado 2FA del usuario actual
// ─────────────────────────────────────────────────────────────────────────────
export async function getTwoFactorStatus(): Promise<TwoFactorStatus> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { enabled: false };

  const { data, error } = await supabase
    .from('User')
    .select('two_factor_enabled')
    .eq('id', user.id)
    .maybeSingle();

  if (error || !data) return { enabled: false };
  return { enabled: !!data.two_factor_enabled };
}

// ─────────────────────────────────────────────────────────────────────────────
// Activar o desactivar 2FA
// ─────────────────────────────────────────────────────────────────────────────
export async function setTwoFactorEnabled(enabled: boolean): Promise<TwoFactorResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'No hay sesión activa' };

  const { error } = await supabase
    .from('User')
    .update({ two_factor_enabled: enabled })
    .eq('id', user.id);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Enviar código 2FA por email (llama a la Edge Function)
// ─────────────────────────────────────────────────────────────────────────────
export async function sendTwoFactorCode(): Promise<TwoFactorResult> {
  const { data, error } = await supabase.functions.invoke('send-2fa-code');

  if (error) {
    return { ok: false, error: error.message || 'No se pudo enviar el código' };
  }

  if (data?.error) {
    return { ok: false, error: data.error };
  }

  return { ok: true };
}

// ─────────────────────────────────────────────────────────────────────────────
// Verificar código 2FA ingresado por el usuario
// ─────────────────────────────────────────────────────────────────────────────
export async function verifyTwoFactorCode(code: string): Promise<TwoFactorResult> {
  const trimmedCode = code.trim();
  if (!/^\d{6}$/.test(trimmedCode)) {
    return { ok: false, error: 'El código debe tener 6 dígitos' };
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'No hay sesión activa' };

  // Hashear el código ingresado
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest('SHA-256', encoder.encode(trimmedCode));
  const hashArray = Array.from(new Uint8Array(buffer));
  const codeHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  // Buscar código válido: mismo hash, no usado, no expirado
  const now = new Date().toISOString();
  const { data: codeRow, error: fetchError } = await supabase
    .from('two_factor_codes')
    .select('id, expires_at, used')
    .eq('user_id', user.id)
    .eq('code_hash', codeHash)
    .eq('used', false)
    .gt('expires_at', now)
    .maybeSingle();

  if (fetchError) {
    return { ok: false, error: 'Error al verificar el código' };
  }

  if (!codeRow) {
    return { ok: false, error: 'Código incorrecto o expirado' };
  }

  // Marcar el código como usado
  await supabase
    .from('two_factor_codes')
    .update({ used: true })
    .eq('id', codeRow.id);

  return { ok: true };
}
