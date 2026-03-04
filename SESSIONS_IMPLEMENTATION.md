📱 GUÍA: IMPLEMENTACIÓN DE SESIONES ACTIVAS REALES
================================================

## 1️⃣ TABLA CREADA EN SUPABASE: UserSessions

Campos que se guardan en cada login:
┌──────────────────┬─────────────────────────────────┬──────────────────┐
│ Campo            │ Ejemplo                         │ Origen           │
├──────────────────┼─────────────────────────────────┼──────────────────┤
│ id               │ 550e8400-e29b-41d4...          │ UUID auto        │
│ user_id          │ 123e456b-e89d-41d4...          │ Auth.getUser()   │
│ device_id        │ a1b2c3d4-e5f6-g7h8...          │ expo-device      │
│ device_name      │ "Samsung Galaxy S23"            │ expo-device      │
│ os               │ "Android 14"                    │ Platform.OS      │
│ browser          │ "React Native"                  │ Fijo             │
│ ip_address       │ "192.168.1.45"                  │ ipify API (*)    │
│ location         │ "Bogotá, Colombia"              │ IP Geolocation   │
│ last_active      │ 2026-03-04 14:32:15 UTC        │ now()            │
│ created_at       │ 2026-03-04 10:15:00 UTC        │ now()            │
│ is_active        │ true / false                    │ Boolean          │
└──────────────────┴─────────────────────────────────┴──────────────────┘

(*) IP y Location requieren solicitarlas. Se implementan con valores mock inicialmente.


## 2️⃣ PASOS DE IMPLEMENTACIÓN

✅ Ya Hecho:
  - Pantalla ActiveSessionsScreen.tsx (con datos mock)
  - Pantallas ChangePasswordScreen y TwoFactorScreen
  - Rutas en ProfileStack

📝 Falta Hacer:

  A) Ejecutar SQL en Supabase:
     - Ir a: SQL Editor → New Query
     - Copiar contenido de DATABASE_SCHEMA.sql
     - Ejecutar

  B) Instalar expo-device:
     npm install expo-device

  C) Crear archivo: lib/sessions.ts
     - Función: createUserSession() (al login)
     - Función: getUserSessions() (cargar lista)
     - Función: deleteUserSession() (cerrar sesión)

  D) Modificar LoginScreen.tsx:
     - Importar createUserSession()
     - Llamar después de signInWithPassword exitoso

  E) Modificar ActiveSessionsScreen.tsx:
     - Reemplazar datos mock con datos reales
     - Cargar con getUserSessions()
     - Implementar deleteUserSession() para cerrar


## 3️⃣ FLUJO DE DATOS

LOGIN:
  1. Usuario entra email/password
  2. SignInWithPassword() en Supabase Auth
  3. ✅ Autenticado → createUserSession()
     - Obtiene auth.user.id
     - Extrae info del dispositivo (expo-device)
     - Inserta en tabla UserSessions
  4. App.tsx redirige a HomeScreen

PERFIL → PRIVACIDAD → SESIONES ACTIVAS:
  1. Carga ActiveSessionsScreen
  2. useEffect → getUserSessions(user_id)
  3. Query a UserSessions WHERE user_id = X AND is_active = true
  4. Muestra lista de sesiones activas

CERRAR SESIÓN:
  1. Usuario toca botón "Cerrar Sesión" en dispositivo
  2. deleteUserSession(session_id)
  3. UPDATE UserSessions SET is_active = false WHERE id = session_id
  4. Lista se refresca


## 4️⃣ DATOS QUE NO SE PUEDEN OBTENER FÁCILMENTE EN REACT NATIVE

⚠️ IP Address:
  - No se puede obtener directamente en React Native
  - Solución: Usar API pública como ipify.org
  - Implementación: fetch('https://api.ipify.org?format=json')

⚠️ Location (Geolocalización):
  - Se obtiene de la IP mediante servicio reverso
  - O usar expo-location para GPS (requiere permisos)
  - Simplificar: Guardar solo país/ciudad de IP

⚠️ Browser:
  - En React Native siempre es "React Native"
  - No hay navegador real


## 5️⃣ PRÓXIMAS PANTALLAS

Una vez implemente sesiones reales:

✅ Cambiar Contraseña → Supabase auth.updateUser()
✅ 2FA → Mock (Supabase no tiene 2FA nativo)
✅ Sesiones Activas → REAL (esta es)
⏳ Ayuda y Soporte → WhatsApp (esperando URL)
