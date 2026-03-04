-- ============================================
-- TABLA: UserSessions
-- Propósito: Guardar todas las sesiones activas del usuario
-- ============================================

CREATE TABLE UserSessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  
  -- Información del Dispositivo
  device_id TEXT NOT NULL,
  device_name TEXT,
  os TEXT,
  browser TEXT,
  
  -- Ubicación e IP
  ip_address TEXT,
  location TEXT,
  
  -- Timestamps
  last_active TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Estado
  is_active BOOLEAN DEFAULT true,
  
  -- Índices para optimizar búsquedas
  UNIQUE(user_id, device_id)
);

CREATE INDEX idx_user_sessions_user_id ON UserSessions(user_id);
CREATE INDEX idx_user_sessions_is_active ON UserSessions(is_active);
CREATE INDEX idx_user_sessions_created_at ON UserSessions(created_at DESC);

-- ============================================
-- EXPLICACIÓN DE CAMPOS:
-- ============================================
-- id: ID único de la sesión
-- user_id: ID del usuario (FK a tabla User)
-- device_id: ID único del dispositivo (ej: uuid del Expo)
-- device_name: Nombre del dispositivo (ej: "Samsung Galaxy S23")
-- os: Sistema operativo (ej: "Android 14", "iOS 17", "macOS 14")
-- browser: Navegador/App (ej: "React Native", "Chrome")
-- ip_address: Dirección IP (obtenida de API externa)
-- location: Ubicación aproximada (ej: "Bogotá, Colombia")
-- last_active: Última actividad de esta sesión
-- created_at: Cuándo se creó la sesión
-- is_active: Si la sesión está activa o cerrada

-- ============================================
-- DATOS QUE SE GUARDAN EN CADA LOGIN:
-- ============================================
-- ✅ user_id: Del auth.getUser()
-- ✅ device_id: De expo-device Constants.installationId
-- ✅ device_name: De expo-device Constants.deviceName
-- ✅ os: De Platform.OS + OS.version
-- ✅ browser: "React Native" (siempre en esta app)
-- ⚠️ ip_address: Requiere API externa (ipify)
-- ⚠️ location: Requiere geolocalización + servicio reverso
-- ✅ last_active: now()
-- ✅ created_at: now()
-- ✅ is_active: true
