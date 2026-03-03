# Admin Dashboard Screens

Este directorio contiene todas las pantallas del panel administrativo para super admin.

## Pantallas Incluidas

### 1. AdminMenuScreen
Pantalla principal del panel administrativo con menú de navegación a todas las secciones.
- Muestra estadísticas rápidas (usuarios, propiedades, reservas, ingresos)
- Grid de menú para acceder a todas las secciones
- Alerta de pendientes
- Botón de cerrar sesión

### 2. AdminDashboardScreen
Panel de control principal con KPIs y análitica.
- Tarjetas de estadísticas (usuarios, propiedades, reservas, ingresos)
- Feed de actividad reciente
- Acciones rápidas (enviar notificación, generar reporte, modo mantenimiento)
- Sección de análitica

### 3. AdminUsuariosScreen
Gestión y listado de usuarios.
- Búsqueda y filtrado de usuarios
- Tarjetas de usuario con rol y estado
- Estadísticas (total, activos, hosts)
- Menú de acciones por usuario

### 4. AdminPropiedadesScreen
Gestión de propiedades listadas.
- Búsqueda y filtrado de propiedades
- Tarjetas con imagen, ubicación y precio
- Filtros por estado (aprobada, pendiente, rechazada)
- Estadísticas de propiedades

### 5. AdminAprobacionesScreen
Flujo de aprobación de propiedades pendientes.
- Lista de propiedades pendientes de aprobación
- Botones para aprobar/rechazar (con confirmación)
- Previsualización de propiedades
- Notificación de cantidad pendiente

### 6. AdminPagosScreen
Gestión de transacciones de pago.
- Lista de pagos con método y estado
- Filtrado por estado (confirmado, pendiente, rechazado)
- Detalles de reserva y huésped
- Estadísticas de pagos confirmados y pendientes

### 7. AdminConfiguracionScreen
Configuración de la plataforma.
- Información general de la plataforma
- Configuración de comisiones
- Ajustes de seguridad
- Backups y mantenimiento
- Configuración de notificaciones

### 8. AdminInformesScreen
Generación y descarga de reportes.
- Generador de reportes (usuarios, ingresos, reservas, general)
- Historial de reportes anteriores
- Descarga en formato PDF/Excel
- Estadísticas de reportes generados

### 9. AdminServiciosScreen
Gestión de servicios adicionales y banners.
- Lista de servicios con precio y estado
- Formulario para agregar servicios
- Gestión de banners promocionales
- Modal para crear/editar banners

## Cómo Integrar en Navegación

### Opción 1: Stack Navigator Separado
```typescript
import { AdminMenuScreen, AdminDashboardScreen, ... } from './screens/admin';

const AdminStack = () => (
  <Stack.Navigator>
    <Stack.Screen name="AdminMenu" component={AdminMenuScreen} options={{ headerShown: false }} />
    <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ headerShown: false }} />
    <Stack.Screen name="AdminUsuarios" component={AdminUsuariosScreen} options={{ headerShown: false }} />
    {/* ... resto de pantallas */}
  </Stack.Navigator>
);
```

### Opción 2: Tab Navigator
```typescript
<Tab.Screen 
  name="Admin" 
  component={AdminMenuScreen}
  options={{
    tabBarLabel: 'Admin',
    tabBarIcon: ({ color }) => <Feather name="settings" color={color} size={24} />,
  }}
/>
```

### Opción 3: Acceso Directo
```typescript
// En la pantalla de login o perfil
if (usuarioEsAdmin) {
  navigation.navigate('AdminMenu');
}
```

## Estructura de Datos

Todas las pantallas utilizan interfaces TypeScript definidas en `types/admin.ts`:

- `AdminDashboardStats` - Estadísticas del dashboard
- `AdminUser` - Modelo de usuario
- `AdminPropiedad` - Modelo de propiedad
- `AdminReserva` - Modelo de reserva
- `AdminPago` - Modelo de pago
- `AdminBanner` - Modelo de banner
- `AdminServicio` - Modelo de servicio
- `AdminReport` - Modelo de reporte

## Características Principales

✅ Diseño consistente con patrón de cards
✅ Colores por sección para fácil distinción
✅ Búsqueda y filtrado en listas
✅ Estados visibles con badges de color
✅ Modales para crear/editar elementos
✅ Alertas para confirmación de acciones
✅ Responsive para dispositivos móviles
✅ Mock data para desarrollo
✅ TypeScript con tipos completos

## Próximos Pasos

- [ ] Conectar con API/Supabase para datos reales
- [ ] Implementar autenticación de admin
- [ ] Agregar validaciones en formularios
- [ ] Implementar búsqueda en tiempo real
- [ ] Agregar paginación en listas largas
- [ ] Implementar exportación de datos
- [ ] Agregar gráficos en analytics
- [ ] Implementar notificaciones push de admin

## Exportación Centralizada

Para importar todas las pantallas:

```typescript
import {
  AdminMenuScreen,
  AdminDashboardScreen,
  AdminUsuariosScreen,
  AdminPropiedadesScreen,
  AdminAprobacionesScreen,
  AdminPagosScreen,
  AdminConfiguracionScreen,
  AdminInformesScreen,
  AdminServiciosScreen,
} from '@/screens/admin';
```
