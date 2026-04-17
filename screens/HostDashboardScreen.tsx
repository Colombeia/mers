import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { AnimatedSplash } from '../components';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { User, Home, Reservation } from '../types';

interface HostDashboardScreenProps {
  navigation: any;
}

export default function HostDashboardScreen({ navigation }: HostDashboardScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [homes, setHomes] = useState<Home[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [loading, setLoading] = useState(true);
  const bcvRate = useBcvRate();

  useFocusEffect(
    useCallback(() => {
      loadHostData();
    }, [])
  );

  const loadHostData = async () => {
    try {
      setLoading(true);
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        // Cargar datos del usuario
        const { data: userProfile, error: userError } = await supabase
          .from('User')
          .select('*')
          .eq('id', userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
        }

        // Cargar todas las propiedades del anfitrión, incluidas pendientes o recien actualizadas.
        const { data: homesData, error: homesError } = await supabase
          .from('Home')
          .select('*')
          .eq('userId', userData.user.id)
          .order('createdAt', { ascending: false });

        if (homesError) {
          console.error('Error cargando propiedades:', homesError);
          setHomes([]);
        } else if (homesData) {
          setHomes(homesData);
        }

        // Cargar reservaciones de las propiedades
        const homeIds = homesData?.map(h => h.id) || [];
        if (homeIds.length > 0) {
          const { data: reservationsData, error: reservationsError } = await supabase
            .from('Reservation')
            .select('*')
            .in('homeId', homeIds)
            .order('startDate', { ascending: false });

          if (reservationsError) {
            console.error('Error cargando reservaciones:', reservationsError);
            setReservations([]);
          } else if (reservationsData) {
            setReservations(reservationsData);
            // Calcular ingresos totales
            const revenue = reservationsData.reduce((sum, r) => sum + (r.totalAmount || 0), 0);
            setTotalRevenue(revenue);
          }
        } else {
          setReservations([]);
          setTotalRevenue(0);
        }
      }
    } catch (error) {
      console.error('Error al cargar datos del anfitrión:', error);
      setHomes([]);
      setReservations([]);
      setTotalRevenue(0);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <AnimatedSplash />;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/z.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <TouchableOpacity
          style={styles.profileShortcut}
          onPress={() => navigation.navigate('ProfileFromDashboard')}
        >
          <Feather name="user" size={16} color="#1e293b" />
          <Text style={styles.profileShortcutText}>Ir a Perfil</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Mi Dashboard de Anfitrión</Text>
        <Text style={styles.subtitle}>Hola, Panel de Anfitrión</Text>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Mis Propiedades</Text>
          <Text style={styles.cardValue}>{homes.length}</Text>
          <Text style={styles.cardLabel}>Total creadas</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Reservas Totales</Text>
          <Text style={styles.cardValue}>{reservations.length}</Text>
          <Text style={styles.cardLabel}>Todas las reservaciones</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Ingresos Totales</Text>
        <Text style={styles.cardValue}>€{totalRevenue.toFixed(2)}</Text>
        {formatBsFromEuro(totalRevenue, bcvRate) ? (
          <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            Tasa BCV: {formatBsFromEuro(totalRevenue, bcvRate)}
          </Text>
        ) : null}
        <Text style={styles.cardLabel}>Ingresos generados</Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Mis Propiedades</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => navigation.navigate('CreateProperty' as never)}
          >
            <Feather name="plus" size={18} color="#ffffff" />
            <Text style={styles.addButtonText}>Agregar</Text>
          </TouchableOpacity>
        </View>
        {homes.length === 0 ? (
          <Text style={styles.emptyText}>Sin propiedades publicadas</Text>
        ) : (
          homes.map((home) => (
            <View key={home.id} style={styles.listItem}>
              <Text style={styles.itemTitle}>{home.title || 'Sin título'}</Text>
              <Text style={styles.itemText}>Ubicación: {home.municipality}</Text>
              <Text style={styles.itemText}>Precio: €{home.price}</Text>
              {formatBsFromEuro(Number(home.price || 0), bcvRate) ? (
                <Text style={[styles.itemText, { fontSize: 12, color: '#64748b' }]}>
                  Tasa BCV: {formatBsFromEuro(Number(home.price || 0), bcvRate)}
                </Text>
              ) : null}
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reservas Pendientes</Text>
        {reservations.filter(r => r.status === 'PENDING').length === 0 ? (
          <Text style={styles.emptyText}>Sin reservas pendientes</Text>
        ) : (
          reservations
            .filter(r => r.status === 'PENDING')
            .map((reservation) => (
              <View key={reservation.id} style={styles.listItem}>
                <Text style={styles.itemTitle}>Reserva: {reservation.id.substring(0, 8)}</Text>
                <Text style={styles.itemText}>Huésped: {reservation.userId?.substring(0, 8)}</Text>
                <Text style={styles.itemText}>Fechas: {reservation.startDate} - {reservation.endDate}</Text>
                <Text style={styles.itemText}>Noches: {reservation.nights}</Text>
              </View>
            ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#34C759',
    padding: 20,
    paddingTop: 30,
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logo: {
    width: 150,
    height: 75,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#e0e0e0',
  },
  profileShortcut: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 10,
  },
  profileShortcutText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 15,
    gap: 15,
  },
  card: {
    backgroundColor: '#fff',
    flex: 1,
    padding: 15,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  cardValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#34C759',
    marginVertical: 8,
  },
  cardLabel: {
    fontSize: 12,
    color: '#666',
  },
  section: {
    backgroundColor: '#fff',
    margin: 15,
    padding: 20,
    borderRadius: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  addButton: {
    backgroundColor: '#ea580c',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ffffff',
  },
  listItem: {
    paddingVertical: 12,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  itemText: {
    fontSize: 13,
    color: '#666',
    marginVertical: 2,
  },
  emptyText: {
    color: '#999',
    fontStyle: 'italic',
  },
});
