// ============================================
// GUÍA: Implementar Sesiones Activas en Web
// ============================================

// 1. Crear archivo: lib/sessions.js o lib/sessions.ts (en tu app web)
// 2. Copiar este código adaptado para navegadores:

import { supabase } from './supabase'; // Tu cliente de Supabase

const DEVICE_ID_KEY = 'xerkka_device_id';

// Obtener o crear device_id persistente en localStorage
const getPersistentDeviceId = () => {
  let savedDeviceId = localStorage.getItem(DEVICE_ID_KEY);
  if (savedDeviceId) {
    return savedDeviceId;
  }

  const generatedDeviceId = `device-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 11)}`;

  localStorage.setItem(DEVICE_ID_KEY, generatedDeviceId);
  return generatedDeviceId;
};

// Obtener información del navegador
const getDeviceInfo = () => {
  const deviceId = getPersistentDeviceId();
  
  // Detectar navegador
  const userAgent = navigator.userAgent;
  let browser = 'Unknown Browser';
  
  if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) {
    browser = 'Chrome';
  } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
    browser = 'Safari';
  } else if (userAgent.includes('Firefox')) {
    browser = 'Firefox';
  } else if (userAgent.includes('Edg')) {
    browser = 'Edge';
  } else if (userAgent.includes('OPR') || userAgent.includes('Opera')) {
    browser = 'Opera';
  }

  // Detectar sistema operativo
  let os = 'Unknown OS';
  if (userAgent.includes('Windows NT 10.0')) {
    os = 'Windows 10/11';
  } else if (userAgent.includes('Windows NT')) {
    os = 'Windows';
  } else if (userAgent.includes('Mac OS X')) {
    const match = userAgent.match(/Mac OS X ([0-9_]+)/);
    os = match ? `macOS ${match[1].replace(/_/g, '.')}` : 'macOS';
  } else if (userAgent.includes('Linux')) {
    os = 'Linux';
  } else if (userAgent.includes('Android')) {
    os = 'Android';
  } else if (userAgent.includes('iOS') || userAgent.includes('iPhone') || userAgent.includes('iPad')) {
    os = 'iOS';
  }

  // Nombre del dispositivo (más genérico en web)
  const deviceName = `${browser} en ${os}`;

  return {
    deviceId,
    deviceName,
    os,
    browser,
  };
};

// Obtener IP pública
const getPublicIP = async () => {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    
    const data = await response.json();
    return data.ip || null;
  } catch (error) {
    console.warn('Could not fetch public IP:', error);
    return null;
  }
};

// Obtener ubicación desde IP
const getLocationFromIP = async (ip) => {
  if (!ip) return null;
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    
    const response = await fetch(`https://ipapi.co/${ip}/json/`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      console.warn('Location API returned non-JSON');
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
    console.warn('Could not fetch location:', error);
    return null;
  }
};

// ============================================
// FUNCIÓN PRINCIPAL: Crear sesión (llamar después del login)
// ============================================
export async function createUserSession() {
  try {
    // Obtener usuario autenticado
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) {
      console.error('No authenticated user found');
      return false;
    }

    const userId = userData.user.id;
    const { deviceId, deviceName, os, browser } = getDeviceInfo();

    // Obtener IP y ubicación (en paralelo)
    const ipAddress = await getPublicIP();
    const location = await getLocationFromIP(ipAddress);

    // Insertar/actualizar sesión en BD
    const { error } = await supabase.from('usersessions').upsert({
      user_id: userId,
      device_id: deviceId,
      device_name: deviceName,
      os: os,
      browser: browser,
      ip_address: ipAddress,
      location: location,
      last_active: new Date().toISOString(),
      created_at: new Date().toISOString(),
      is_active: true,
    }, {
      onConflict: 'user_id,device_id'
    });

    if (error) {
      console.error('Error creating session:', error);
      return false;
    }

    console.log('✅ Web session created successfully');
    return true;
  } catch (error) {
    console.error('Error in createUserSession:', error);
    return false;
  }
}

// ============================================
// 3. EN TU ARCHIVO DE LOGIN (ej: LoginPage.jsx)
// ============================================

// Importar la función:
// import { createUserSession } from './lib/sessions';

// Después del login exitoso:
/*
const handleLogin = async (email, password) => {
  try {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) throw error;
    
    // ✅ AGREGAR ESTA LÍNEA:
    await createUserSession();
    
    // Redirigir al dashboard...
  } catch (error) {
    console.error('Login error:', error);
  }
};
*/

// ============================================
// 4. FUNCIONES ADICIONALES (opcional)
// ============================================

// Obtener todas las sesiones del usuario
export async function getUserSessions() {
  try {
    const { data: userData } = await supabase.auth.getUser();
    if (!userData?.user?.id) return [];

    const { data, error } = await supabase
      .from('usersessions')
      .select('*')
      .eq('user_id', userData.user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching sessions:', error);
      return [];
    }

    return data || [];
  } catch (error) {
    console.error('Error in getUserSessions:', error);
    return [];
  }
}

// Cerrar una sesión específica
export async function deleteUserSession(sessionId) {
  try {
    const { error } = await supabase
      .from('usersessions')
      .update({ is_active: false })
      .eq('id', sessionId);

    if (error) {
      console.error('Error deleting session:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error in deleteUserSession:', error);
    return false;
  }
}

// ============================================
// RESUMEN:
// ============================================
// 1. Crea lib/sessions.js en tu app web
// 2. Copia todo el código de arriba
// 3. En tu LoginPage/LoginScreen, después del signInWithPassword exitoso:
//    await createUserSession();
// 4. Listo! Las sesiones web se guardarán en la misma tabla que mobile
