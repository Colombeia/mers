import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { Home, Payment, PaymentStatus, Reservation, ReservationStatus } from '../types';

interface ReservationDetailScreenProps {
  route: any;
  navigation: any;
}

const formatMoney = (value: number) => `€${value.toFixed(2)}`;

const formatDate = (date: string) => {
  const value = new Date(date);
  return new Intl.DateTimeFormat('es-VE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(value);
};

const statusMeta: Record<ReservationStatus, { label: string; color: string; bg: string }> = {
  [ReservationStatus.PENDING]: { label: 'Pendiente', color: '#b45309', bg: '#fffbeb' },
  [ReservationStatus.CONFIRMED]: { label: 'Confirmado', color: '#166534', bg: '#f0fdf4' },
  [ReservationStatus.CANCELLED]: { label: 'Cancelada', color: '#b91c1c', bg: '#fef2f2' },
  [ReservationStatus.COMPLETED]: { label: 'Completada', color: '#1e3a8a', bg: '#eff6ff' },
};

const paymentStatusMeta: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: 'Pendiente',
  [PaymentStatus.CONFIRMED]: 'Confirmado',
  [PaymentStatus.REJECTED]: 'Rechazado',
  [PaymentStatus.CANCELLED]: 'Cancelado',
};

export default function ReservationDetailScreen({ route, navigation }: ReservationDetailScreenProps) {
  const { reservationId } = route.params;
  const bcvRate = useBcvRate();

  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [home, setHome] = useState<Home | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);

  const loadDetail = async () => {
    try {
      const { data: reservationData, error: reservationError } = await supabase
        .from('Reservation')
        .select('*')
        .eq('id', reservationId)
        .single();

      if (reservationError) throw reservationError;

      const currentReservation = reservationData as Reservation;
      setReservation(currentReservation);

      const [homeRes, paymentRes] = await Promise.all([
        currentReservation.homeId
          ? supabase.from('Home').select('*').eq('id', currentReservation.homeId).single()
          : Promise.resolve({ data: null, error: null }),
        supabase.from('Payment').select('*').eq('reservationId', reservationId).maybeSingle(),
      ]);

      if (homeRes.error) throw homeRes.error;
      if (paymentRes.error) throw paymentRes.error;

      setHome((homeRes.data as Home) || null);
      setPayment((paymentRes.data as Payment) || null);
    } catch (error) {
      console.error('Error cargando detalle de reserva:', error);
      Alert.alert('Error', 'No se pudo cargar el detalle de la reserva.');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [reservationId]);

  const getImageUrl = (path?: string | null) => getPublicImageUrl(path);

  const canCancel = useMemo(() => {
    if (!reservation) return false;
    return (
      reservation.status === ReservationStatus.PENDING ||
      reservation.status === ReservationStatus.CONFIRMED
    );
  }, [reservation]);

  const onCancelReservation = () => {
    Alert.alert('Cancelar reserva', '¿Seguro que deseas cancelar esta reserva?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            setCancelling(true);

            const { error: reservationError } = await supabase
              .from('Reservation')
              .update({ status: ReservationStatus.CANCELLED })
              .eq('id', reservationId);

            if (reservationError) throw reservationError;

            if (payment?.id) {
              const { error: paymentError } = await supabase
                .from('Payment')
                .update({ status: PaymentStatus.CANCELLED })
                .eq('id', payment.id);

              if (paymentError) throw paymentError;
            }

            Alert.alert('Reserva cancelada', 'La reserva fue cancelada exitosamente.', [
              {
                text: 'OK',
                onPress: () => {
                  navigation.goBack();
                },
              },
            ]);
          } catch (error: any) {
            console.error('Error cancelando reserva:', error);
            Alert.alert('Error', error?.message || 'No se pudo cancelar la reserva');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  if (loading) return <AnimatedSplash />;

  if (!reservation) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>No se encontró la reserva</Text>
      </View>
    );
  }

  const meta = statusMeta[reservation.status as ReservationStatus] || statusMeta.PENDING;
  const imageUrl = getImageUrl(home?.photo);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={18} color="#0f172a" />
          <Text style={styles.backText}>Volver</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Detalle de Reserva</Text>

        <View style={styles.card}>
          {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.image} /> : null}
          <Text style={styles.homeTitle}>{home?.title || 'Propiedad'}</Text>

          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}> 
            <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Ingreso</Text>
            <Text style={styles.value}>{formatDate(reservation.startDate)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Salida</Text>
            <Text style={styles.value}>{formatDate(reservation.endDate)}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Noches</Text>
            <Text style={styles.value}>{reservation.nights}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Total reserva</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.totalValue}>{formatMoney(reservation.totalAmount || 0)}</Text>
              {formatBsFromEuro(Number(reservation.totalAmount || 0), bcvRate) ? (
                <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Tasa BCV: {formatBsFromEuro(Number(reservation.totalAmount || 0), bcvRate)}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {payment ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Pago</Text>
            <View style={styles.row}>
              <Text style={styles.label}>Método</Text>
              <Text style={styles.value}>{payment.paymentMethod}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Estado</Text>
              <Text style={styles.value}>{paymentStatusMeta[payment.status] || payment.status}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Total</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.value}>{formatMoney(payment.subtotal || 0)}</Text>
                {formatBsFromEuro(Number(payment.subtotal || 0), bcvRate) ? (
                  <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                    Tasa BCV: {formatBsFromEuro(Number(payment.subtotal || 0), bcvRate)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        {canCancel ? (
          <TouchableOpacity
            style={[styles.cancelButton, cancelling && styles.cancelButtonDisabled]}
            onPress={onCancelReservation}
            disabled={cancelling}
          >
            {cancelling ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.cancelButtonText}>Cancelar reserva</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>Esta reserva no se puede cancelar por su estado actual.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 28,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  errorText: {
    fontSize: 16,
    color: '#64748b',
  },
  backButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  backText: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    marginBottom: 12,
  },
  image: {
    width: '100%',
    height: 180,
    borderRadius: 10,
    marginBottom: 10,
  },
  homeTitle: {
    fontSize: 20,
    color: '#0f172a',
    fontWeight: '700',
    marginBottom: 8,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 18,
    color: '#0f172a',
    fontWeight: '700',
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 10,
  },
  label: {
    fontSize: 14,
    color: '#64748b',
  },
  value: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 16,
    color: '#ea580c',
    fontWeight: '800',
  },
  cancelButton: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  cancelButtonDisabled: {
    opacity: 0.65,
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  infoBox: {
    marginTop: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    padding: 12,
  },
  infoText: {
    color: '#334155',
    fontSize: 14,
  },
});
