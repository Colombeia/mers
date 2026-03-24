import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { Home, Reservation, ReservationStatus } from '../types';

const statusMeta: Record<ReservationStatus, { label: string; color: string; bg: string }> = {
  [ReservationStatus.PENDING]: { label: 'Pendiente', color: '#b45309', bg: '#fffbeb' },
  [ReservationStatus.CONFIRMED]: { label: 'Confirmada', color: '#166534', bg: '#f0fdf4' },
  [ReservationStatus.CANCELLED]: { label: 'Cancelada', color: '#b91c1c', bg: '#fef2f2' },
  [ReservationStatus.COMPLETED]: { label: 'Completada', color: '#1e3a8a', bg: '#eff6ff' },
};

const formatDateRange = (start: string, end: string) => {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const formatter = new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${formatter.format(startDate)} - ${formatter.format(endDate)}`;
};

const formatMoney = (value: number) => `$${value.toFixed(2)}`;

interface ReservationWithHome extends Reservation {
  home?: Home | null;
}

interface ReservationsScreenProps {
  navigation: any;
}

export default function ReservationsScreen({ navigation }: ReservationsScreenProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reservations, setReservations] = useState<ReservationWithHome[]>([]);

  const loadReservations = React.useCallback(async () => {
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;

      const userId = authData?.user?.id;
      if (!userId) {
        setReservations([]);
        return;
      }

      const { data: reservationRows, error: reservationError } = await supabase
        .from('Reservation')
        .select('*')
        .eq('userId', userId)
        .order('createdAt', { ascending: false });

      if (reservationError) throw reservationError;

      const rows = (reservationRows || []) as Reservation[];
      const homeIds = Array.from(new Set(rows.map((row) => row.homeId).filter(Boolean))) as string[];

      let homesById: Record<string, Home> = {};
      if (homeIds.length > 0) {
        const { data: homesData, error: homesError } = await supabase
          .from('Home')
          .select('*')
          .in('id', homeIds);

        if (homesError) throw homesError;

        homesById = (homesData || []).reduce<Record<string, Home>>((acc, home) => {
          acc[home.id] = home as Home;
          return acc;
        }, {});
      }

      const merged = rows.map((row) => ({
        ...row,
        home: row.homeId ? homesById[row.homeId] || null : null,
      }));

      setReservations(merged);
    } catch (error) {
      console.error('Error cargando reservas:', error);
      setReservations([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReservations();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadReservations();
    }, [loadReservations])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadReservations();
  };

  const getImageUrl = (path?: string | null) => getPublicImageUrl(path);

  const pendingCount = useMemo(
    () => reservations.filter((row) => row.status === ReservationStatus.PENDING).length,
    [reservations]
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#ea580c" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
      </View>
      <Text style={styles.title}>Mis Reservas</Text>
      <Text style={styles.subtitle}>Hola, Panel de Reservas</Text>

      {reservations.length === 0 ? (
        <View style={styles.emptyCard}>
          <Feather name="calendar" size={36} color="#94a3b8" />
          <Text style={styles.emptyTitle}>No tienes reservas aún</Text>
          <Text style={styles.emptyText}>Cuando reserves una propiedad aparecerá aquí.</Text>
        </View>
      ) : (
        reservations.map((reservation) => {
          const meta = statusMeta[reservation.status as ReservationStatus] || statusMeta.PENDING;
          const image = getImageUrl(reservation.home?.photo);
          return (
            <TouchableOpacity
              key={reservation.id}
              style={styles.card}
              activeOpacity={0.9}
              onPress={() => (navigation as any).navigate('ReservationDetail', { reservationId: reservation.id })}
            >
              {image ? <Image source={{ uri: image }} style={styles.cardImage} /> : null}

              <View style={styles.cardBody}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>{reservation.home?.title || 'Propiedad'}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}> 
                    <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                </View>

                <View style={styles.row}>
                  <Feather name="map-pin" size={14} color="#64748b" />
                  <Text style={styles.rowText}>
                    {reservation.home?.municipality || 'Ubicación'}, {reservation.home?.country || 'País'}
                  </Text>
                </View>

                <View style={styles.row}>
                  <Feather name="calendar" size={14} color="#64748b" />
                  <Text style={styles.rowText}>{formatDateRange(reservation.startDate, reservation.endDate)}</Text>
                </View>

                <View style={styles.footerRow}>
                  <Text style={styles.nightsText}>{reservation.nights} noches</Text>
                  <Text style={styles.totalText}>{formatMoney(reservation.totalAmount || 0)}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  logoContainer: {
    alignItems: 'center',
  },
  logo: {
    width: 150,
    height: 75,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 14,
    color: '#64748b',
  },
  emptyCard: {
    marginTop: 24,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0f172a',
  },
  emptyText: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    marginBottom: 14,
  },
  cardImage: {
    width: '100%',
    height: 170,
  },
  cardBody: {
    padding: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  rowText: {
    fontSize: 14,
    color: '#475569',
  },
  footerRow: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nightsText: {
    fontSize: 14,
    color: '#64748b',
  },
  totalText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ea580c',
  },
});
