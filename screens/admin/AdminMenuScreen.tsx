import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

const AdminMenuScreen = ({ navigation }: any) => {
    // Solo reservas confirmadas (todas)
    const [totalReservas, setTotalReservas] = React.useState<number>(0);
    // Ingresos confirmados
    const [ingresos, setIngresos] = React.useState<number>(0);

    React.useEffect(() => {
      const fetchTotalReservas = async () => {
        const { count } = await supabase
          .from('Reservation')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'CONFIRMED');
        if (typeof count === 'number') setTotalReservas(count);
      };
      const fetchIngresos = async () => {
        const { data } = await supabase
          .from('Payment')
          .select('amount')
          .eq('status', 'CONFIRMED');
        if (Array.isArray(data)) {
          const total = data.reduce((sum, pago) => sum + (pago.amount || 0), 0);
          setIngresos(total);
        }
      };
      fetchTotalReservas();
      fetchIngresos();
    }, []);
  const menuItems = [
    {
      id: '2',
      nombre: 'Usuarios',
      icono: 'users',
      descripcion: 'Gestión de usuarios',
      color: '#06b6d4',
      screen: 'AdminUsuarios',
    },
    {
      id: '3',
      nombre: 'Propiedades',
      icono: 'home',
      descripcion: 'Gestión de propiedades',
      color: '#8b5cf6',
      screen: 'AdminPropiedades',
    },
    {
      id: '4',
      nombre: 'Aprobaciones',
      icono: 'check-circle',
      descripcion: 'Aprobar propiedades',
      color: '#10b981',
      screen: 'AdminAprobaciones',
    },
    {
      id: '5',
      nombre: 'Pagos',
      icono: 'dollar-sign',
      descripcion: 'Gestión de pagos',
      color: '#f59e0b',
      screen: 'AdminPagos',
    },
    {
      id: '6',
      nombre: 'Servicios',
      icono: 'package',
      descripcion: 'Servicios y banners',
      color: '#ec4899',
      screen: 'AdminServicios',
    },
    {
      id: '7',
      nombre: 'Informes',
      icono: 'bar-chart-2',
      descripcion: 'Reportes y análisis',
      color: '#14b8a6',
      screen: 'AdminInformes',
    },
    {
      id: '8',
      nombre: 'Configuración',
      icono: 'settings',
      descripcion: 'Ajustes generales',
      color: '#6366f1',
      screen: 'AdminConfiguracion',
    },
    {
      id: '9',
      nombre: 'Categorías',
      icono: 'grid',
      descripcion: 'Gestión de categorías',
      color: '#a21caf',
      screen: 'AdminCategorias',
    },
  ];



  const handleNavigate = (screen: string) => {
    if (navigation && navigation.navigate) {
      navigation.navigate(screen);
    } else {
      Alert.alert('Navegación', `Navegando a ${screen}`);
    }
  };

  const MenuItem = ({ item }: any) => (
    <TouchableOpacity
      style={styles.menuItem}
      onPress={() => handleNavigate(item.screen)}
      activeOpacity={0.7}
    >
      <View style={[styles.menuIcon, { backgroundColor: `${item.color}20` }]}> 
        <Feather name={item.icono} size={28} color={item.color} />
      </View>
      <View style={styles.menuContent}>
        <Text style={styles.menuName}>{item.nombre}</Text>
        <Text style={styles.menuDescription}>{item.descripcion}</Text>
      </View>
      <Feather name="arrow-right" size={20} color="#cbd5e1" />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>Panel Administrativo</Text>
        <Text style={styles.subtitle}>Hola, Super Admin</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.quickStats}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{`€${ingresos}`}</Text>
              <Text style={styles.statLabel}>Ingresos</Text>
            </View>
                    <View style={styles.statCard}>
                      <Text style={styles.statNumber}>{totalReservas}</Text>
                      <Text style={styles.statLabel}>Reservas</Text>
                    </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{'11'}</Text>
            <Text style={styles.statLabel}>Usuarios</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{'8'}</Text>
            <Text style={styles.statLabel}>Propiedades</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Menú principal</Text>
          {menuItems.map((item) => (
            <MenuItem key={item.id} item={item} />
          ))}
        </View>

        <View style={styles.alertBox}>
          <View style={[styles.alertIcon, { backgroundColor: '#fef3c720' }]}>
            <Feather name="alert-circle" size={20} color="#f59e0b" />
          </View>
          <View style={styles.alertContent}>
            <Text style={styles.alertTitle}>6 Pendientes</Text>
            <Text style={styles.alertDescription}>Hay 6 propiedades pendientes de aprobación</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.logoutBtn}>
          <Feather name="log-out" size={18} color="#ffffff" />
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  logo: {
    width: 150,
    height: 75,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  quickStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  menuItem: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuContent: {
    flex: 1,
  },
  menuName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  menuDescription: {
    fontSize: 12,
    color: '#94a3b8',
  },
  alertBox: {
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    gap: 12,
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alertContent: {
    flex: 1,
    justifyContent: 'center',
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400e',
    marginBottom: 2,
  },
  alertDescription: {
    fontSize: 12,
    color: '#b45309',
  },
  logoutBtn: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 30,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
});

export default AdminMenuScreen;
