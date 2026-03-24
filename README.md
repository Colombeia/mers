# zerkka-mobile

App mobile de Zerkka construida con Expo (React Native) y conectada a la misma base de datos Supabase que la web.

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

## Homologacion despues de migraciones Prisma

Si en mobile aparece cualquiera de estos errores:

- `42501 permission denied for schema public`
- `PGRST205 Could not find the table public.usersessions in the schema cache`

1. Abre Supabase SQL Editor.
2. Ejecuta el script `fix-public-schema-permissions.sql` de este repositorio.
3. Reinicia Expo con cache limpia:

```bash
npx expo start --clear
```

4. Cierra sesion e inicia sesion nuevamente para recrear la sesion activa del dispositivo.

Opcional: ejecuta `verify-mobile-db-compat.sql` para validar User, UserRole, usersessions y privilegios.
