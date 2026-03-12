import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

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

const fallbackSupabaseUrl = 'https://hxdhkbiwhrroeffxyxfz.supabase.co';
const fallbackSupabaseAnonKey = 'sb_publishable_mPB3WjuwW1MjByo9U3MWWg_9GGkwctw';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  manifestExtra?.EXPO_PUBLIC_SUPABASE_URL ||
  appJsonExtra?.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  fallbackSupabaseUrl;

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  manifestExtra?.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  appJsonExtra?.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_PUBLIC ||
  fallbackSupabaseAnonKey;

const normalizedSupabaseUrl = supabaseUrl.trim();
const normalizedSupabaseAnonKey = supabaseAnonKey.trim();

const hasSupabaseConfig = !!normalizedSupabaseUrl && !!normalizedSupabaseAnonKey;

if (!hasSupabaseConfig) {
  console.error(
    'Configuración de Supabase faltante. Define EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en .env y reinicia Expo con: npx expo start --clear',
    {
      hasExpoConfig: !!constantsAny?.expoConfig,
      hasManifest: !!constantsAny?.manifest,
      hasManifest2: !!constantsAny?.manifest2,
      hasManifestExtra: !!manifestExtra,
    }
  );
}

const safeSupabaseUrl = normalizedSupabaseUrl || 'https://example.supabase.co';
const safeSupabaseAnonKey = normalizedSupabaseAnonKey || 'public-anon-key-placeholder';

export const resolvedSupabaseUrl = safeSupabaseUrl;

const trackedFetch: typeof fetch = async (input, init) => {
  const requestUrl =
    typeof input === 'string'
      ? input
      : input instanceof Request
      ? input.url
      : input instanceof URL
      ? input.href
      : undefined;
  try {
    return await fetch(input as any, init);
  } catch (error) {
    console.error('Network request failed for URL:', requestUrl, error);
    throw error;
  }
};

export const appFetch = trackedFetch;

export const supabase = createClient(safeSupabaseUrl, safeSupabaseAnonKey, {
  global: {
    fetch: trackedFetch,
  },
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // Nombre de clave de almacenamiento personalizado para evitar conflictos
    storageKey: 'xerkka-auth-token',
  },
});

export async function checkSupabaseConnectivity(timeoutMs = 8000): Promise<{
  ok: boolean;
  status?: number;
  error?: string;
}> {
  if (!hasSupabaseConfig) {
    return { ok: false, error: 'missing_config' };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${normalizedSupabaseUrl}/auth/v1/health`, {
      method: 'GET',
      headers: {
        apikey: normalizedSupabaseAnonKey,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, status: response.status, error: `http_${response.status}` };
    }

    return { ok: true, status: response.status };
  } catch (error: any) {
    return { ok: false, error: error?.message || 'network_error' };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Limpia todas las claves de sesión de Supabase del almacenamiento
 * Útil cuando hay tokens corruptos o sesiones inválidas
 */
export async function clearSupabaseSession() {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const supabaseKeys = keys.filter(key => 
      key.includes('supabase') || 
      key.includes('sb-') ||
      key.includes('auth-token') ||
      key.includes('xerkka-auth-token')
    );
    
    if (supabaseKeys.length > 0) {
      await AsyncStorage.multiRemove(supabaseKeys);
      console.log('✅ Sesión de Supabase limpiada correctamente');
    }
  } catch (error) {
    console.error('Error al limpiar sesión de Supabase:', error);
  }
}

export const getPublicImageUrl = (photoPath?: string | null): string | null => {
  if (!photoPath) return null;

  if (photoPath.startsWith('http://') || photoPath.startsWith('https://')) {
    return photoPath;
  }

  if (!supabaseUrl) return null;

  const normalizedPath = photoPath.replace(/^\/+/, '').replace(/^images\//, '');
  return `${supabaseUrl}/storage/v1/object/public/images/${normalizedPath}`;
};

/**
 * Actualiza el estado de un pago y registra la acción en AuditLog
 * @param paymentId ID del pago
 * @param status CONFIRMED o REJECTED
 * @param userId ID del usuario que realiza la acción
 * @returns error si ocurre, null si todo ok
 */
export async function updatePaymentStatus(
  paymentId: string,
  status: 'CONFIRMED' | 'REJECTED',
  userId: string
) {
  const now = new Date().toISOString();
  let updateObj: any = { status };
  if (status === 'CONFIRMED') {
    updateObj.confirmedAt = now;
  }

  const { error: paymentError } = await supabase
    .from('Payment')
    .update(updateObj)
    .eq('id', paymentId);

  if (paymentError) return paymentError;

  // Registrar en AuditLog
  const { error: auditError } = await supabase
    .from('AuditLog')
    .insert([
      {
        action: `PAYMENT_${status}`,
        userId,
        details: { paymentId },
        createdAt: now,
      },
    ]);

  if (auditError) return auditError;
  return null;
}
