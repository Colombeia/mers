import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  AdminMenuScreen,
  AdminUsuariosScreen,
  AdminPropiedadesScreen,
  AdminAprobacionesScreen,
  AdminPagosScreen,
  AdminConfiguracionScreen,
  AdminInformesScreen,
  AdminServiciosScreen,
} from './index';

const Stack = createNativeStackNavigator();

/**
 * AdminNavigator - Stack de navegación para el panel administrativo
 */
export function AdminNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#f8fafc' },
      }}
    >
      <Stack.Screen
        name="AdminMenu"
        component={AdminMenuScreen}
        options={{ title: 'Panel Administrativo' }}
      />

      <Stack.Screen
        name="AdminUsuarios"
        component={AdminUsuariosScreen}
        options={{ title: 'Usuarios' }}
      />

      <Stack.Screen
        name="AdminPropiedades"
        component={AdminPropiedadesScreen}
        options={{ title: 'Propiedades' }}
      />

      <Stack.Screen
        name="AdminAprobaciones"
        component={AdminAprobacionesScreen}
        options={{ title: 'Aprobaciones' }}
      />

      <Stack.Screen
        name="AdminPagos"
        component={AdminPagosScreen}
        options={{ title: 'Pagos' }}
      />

      <Stack.Screen
        name="AdminConfiguracion"
        component={AdminConfiguracionScreen}
        options={{ title: 'Configuración' }}
      />

      <Stack.Screen
        name="AdminInformes"
        component={AdminInformesScreen}
        options={{ title: 'Informes' }}
      />

      <Stack.Screen
        name="AdminServicios"
        component={AdminServiciosScreen}
        options={{ title: 'Servicios y Banners' }}
      />

      <Stack.Screen
        name="AdminCategorias"
        component={require('./AdminCategoriasScreen').default}
        options={{ title: 'Categorías' }}
      />
    </Stack.Navigator>
  );
}

export default AdminNavigator;
