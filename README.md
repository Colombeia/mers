# xerkka-mobile

App mobile de Xerkka construida con Expo (React Native) y conectada a la misma base de datos Supabase que la web.

## Configuracion

1. Instala dependencias:
   ```bash
   npm install
   ```

2. Crea un archivo .env basado en .env.example y completa las variables:
   - EXPO_PUBLIC_SUPABASE_URL
   - EXPO_PUBLIC_SUPABASE_ANON_KEY

3. Ejecuta la app:
   ```bash
   npm run start
   ```

## Esquema compartido (Supabase)

Estas tablas son compartidas entre web y mobile:

- User: usuarios y roles
- Home: propiedades publicadas
- Reservation: reservas de propiedades
- Payment: pagos asociados a reservas
- Review: reseñas y calificaciones
- Favorite: propiedades favoritas
- AmenityCategory: categorias de amenidades
- Amenity: amenidades
- HomeAmenity: relacion propiedad-amenidad
- NotificationPreferences: preferencias de notificaciones
- AuditLog: auditoria de acciones
- Message: mensajes entre usuarios

## Tipos

Los tipos del esquema (sin importaciones de Prisma) estan en types.ts.

Nota: Reemplaza los valores de .env con las credenciales reales de Supabase.
