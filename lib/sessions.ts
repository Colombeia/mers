import { appFetch, supabase } from './supabase';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface UserSession {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string | null;
  os: string | null;
  browser: string;
  ip_address: string | null;
  location: string | null;
  last_active: string;
  created_at: string;
  is_active: boolean;
}

const DEVICE_ID_KEY = 'xerkka_device_id';

const isRecoverableSessionInfraError = (error: any): boolean => {
  const code = String(error?.code || '').toUpperCase();
  const message = String(error?.message || '').toLowerCase();
  const details = String(error?.details || '').toLowerCase();

  const referencesUserSessions =
    message.includes('usersessions') || details.includes('usersessions');

  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    (code === '42501' &&
      (message.includes('schema public') ||
        referencesUserSessions ||
        message.includes('permission denied for table')))
  );
};

const warnSessionInfraUnavailable = (context: string, error: any) => {
  console.warn(`${context}: infraestructura de sesiones no disponible`, {
    code: error?.code,
    message: error?.message,
    hint: error?.hint,
  });
};

const getPersistentDeviceId = async (): Promise<string> => {
  const savedDeviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (savedDeviceId) {
    return savedDeviceId;
  }

  const generatedDeviceId = `device-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 11)}`;

  await AsyncStorage.setItem(DEVICE_ID_KEY, generatedDeviceId);
  return generatedDeviceId;
};

/**
 * Obtiene información del dispositivo actual
 */
const getDeviceInfo = async () => {
  try {
    const deviceName = Device.deviceName || 'Unknown Device';
    const osVersion = Device.osVersion || 'Unknown';
    const deviceOs = Platform.OS;
    const os = `${deviceOs.charAt(0).toUpperCase() + deviceOs.slice(1)} ${osVersion}`;
    const deviceId = await getPersistentDeviceId();

    return {
      deviceId,
      deviceName,
      os,
    };
  } catch (error) {
    console.error('Error getting device info:', error);
    return {
      deviceId: `device-${Date.now()}`,
      deviceName: 'Unknown Device',
      os: Platform.OS,
    };
  }
};

/**
 * Obtiene la IP pública (usando ipify.org)
 */
const getPublicIP = async () => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 segundos timeout
    
    const response = await appFetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    
    const data = await response.json();
    return data.ip || null;
  } catch (error) {
    console.warn('Could not fetch public IP (non-critical):', error);
    return null;
  }
};

/**
 * Obtiene la ubicación aproximada basada en IP (usando ipapi.co)
 */
const getLocationFromIP = async (ip: string | null) => {
  if (!ip) return null;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 segundos timeout
    
    const response = await appFetch(`https://ipapi.co/${ip}/json/`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    
    // Validar que la respuesta sea JSON válido
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      console.warn('Location API returned non-JSON response');
      return null;
    }
    
    if (!response.ok) {
      console.warn('Location API error:', response.status);
      return null;
    }
    
    const data = await response.json();
    const location = `${data.city || ''}, ${data.country_name || ''}`.trim();
    return location || null;
  } catch (error) {
    console.warn('Could not fetch location (non-critical):', error);
    return null;
  }
};

/**
 * Crea una nueva sesión de usuario en la BD
 * Se llama después del login exitoso
 */
export async function createUserSession(): Promise<boolean> {
  try {
    // Obtener usuario autenticado
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      console.error('No authenticated user found');
      return false;
    }

    const userId = userData.user.id;

    // Obtener información del dispositivo
    const { deviceId, deviceName, os } = await getDeviceInfo();

    // Obtener IP pública
    const ipAddress = await getPublicIP();

    // Obtener ubicación desde IP
    const location = await getLocationFromIP(ipAddress);

    // Insertar/actualizar sesión en BD
    const { error } = await supabase.from('usersessions').upsert({
      user_id: userId,
      device_id: deviceId,
      device_name: deviceName,
      os: os,
      browser: 'React Native',
      ip_address: ipAddress,
      location: location,
      last_active: new Date().toISOString(),
      created_at: new Date().toISOString(),
      is_active: true,
    }, {
      onConflict: 'user_id,device_id'
    });

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('createUserSession', error);
        // No bloquea login: las sesiones activas pueden habilitarse despues del fix SQL.
        return true;
      }

      console.error('Error creating session:', error);
      return false;
    }

    console.log('✅ Session created successfully');
    return true;
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('createUserSession.catch', error);
      return true;
    }

    console.error('Error in createUserSession:', error);
    return false;
  }
}

/**
 * Obtiene todas las sesiones activas del usuario
 */
export async function getUserSessions(): Promise<UserSession[]> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      console.error('No authenticated user found');
      return [];
    }

    const { data, error } = await supabase
      .from('usersessions')
      .select('*')
      .eq('user_id', userData.user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('getUserSessions', error);
        return [];
      }

      console.error('Error fetching sessions:', error);
      return [];
    }

    return (data || []) as UserSession[];
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('getUserSessions.catch', error);
      return [];
    }

    console.error('Error in getUserSessions:', error);
    return [];
  }
}

/**
 * Obtiene la sesión actual (dispositivo en el que estamos ahora)
 */
export async function getCurrentSession(): Promise<UserSession | null> {
  try {
    const { deviceId } = await getDeviceInfo();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) return null;

    const { data, error } = await supabase
      .from('usersessions')
      .select('*')
      .eq('user_id', userData.user.id)
      .eq('device_id', deviceId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('getCurrentSession', error);
        return null;
      }

      console.error('Error fetching current session:', error);
      return null;
    }

    return (data || null) as UserSession | null;
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('getCurrentSession.catch', error);
      return null;
    }

    console.error('Error in getCurrentSession:', error);
    return null;
  }
}

/**
 * Cierra una sesión (marca como inactiva)
 */
export async function deleteUserSession(sessionId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('usersessions')
      .update({ is_active: false })
      .eq('id', sessionId);

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('deleteUserSession', error);
        return false;
      }

      console.error('Error deleting session:', error);
      return false;
    }

    console.log('✅ Session closed successfully');
    return true;
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('deleteUserSession.catch', error);
      return false;
    }

    console.error('Error in deleteUserSession:', error);
    return false;
  }
}

/**
 * Cierra todas las sesiones excepto la actual
 */
export async function deleteAllOtherSessions(): Promise<boolean> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) return false;

    const currentSession = await getCurrentSession();
    let currentSessionId = currentSession?.id || null;

    if (!currentSessionId) {
      const sessions = await getUserSessions();
      currentSessionId = sessions.length > 0 ? sessions[0].id : null;
    }

    if (!currentSessionId) {
      console.error('No active sessions found to keep');
      return false;
    }

    const { error } = await supabase
      .from('usersessions')
      .update({ is_active: false })
      .eq('user_id', userData.user.id)
      .neq('id', currentSessionId);

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('deleteAllOtherSessions', error);
        return false;
      }

      console.error('Error deleting other sessions:', error);
      return false;
    }

    console.log('✅ All other sessions closed');
    return true;
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('deleteAllOtherSessions.catch', error);
      return false;
    }

    console.error('Error in deleteAllOtherSessions:', error);
    return false;
  }
}

/**
 * Actualiza el timestamp de última actividad (opcional, para sesiones que duran mucho)
 */
export async function updateSessionActivity(sessionId: string): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('usersessions')
      .update({ last_active: new Date().toISOString() })
      .eq('id', sessionId);

    if (error) {
      if (isRecoverableSessionInfraError(error)) {
        warnSessionInfraUnavailable('updateSessionActivity', error);
        return false;
      }

      console.error('Error updating session activity:', error);
      return false;
    }

    return true;
  } catch (error) {
    if (isRecoverableSessionInfraError(error)) {
      warnSessionInfraUnavailable('updateSessionActivity.catch', error);
      return false;
    }

    console.error('Error in updateSessionActivity:', error);
    return false;
  }
}
