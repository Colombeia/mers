import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  '';

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  Constants.expoConfig?.extra?.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_PUBLIC ||
  '';

const hasSupabaseConfig = !!supabaseUrl && !!supabaseAnonKey;

if (!hasSupabaseConfig) {
  console.error(
    'Configuración de Supabase faltante. Define EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY en .env y reinicia Expo con: npx expo start --clear'
  );
}

const safeSupabaseUrl = supabaseUrl || 'https://example.supabase.co';
const safeSupabaseAnonKey = supabaseAnonKey || 'public-anon-key-placeholder';

export const supabase = createClient(safeSupabaseUrl, safeSupabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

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
