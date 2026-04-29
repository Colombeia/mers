import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { createReview, fetchReservationReviewIds } from '../lib/mobileApi';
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

const formatMoney = (value: number) => `€${value.toFixed(2)}`;

interface ReservationWithHome extends Reservation {
  home?: Home | null;
}

interface ReservationsScreenProps {
  navigation: any;
}

interface ReviewModal {
  visible: boolean;
  reservationId: string;
  homeTitle: string;
}

export default function ReservationsScreen({ navigation }: ReservationsScreenProps) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reservations, setReservations] = useState<ReservationWithHome[]>([]);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());
  const [reviewModal, setReviewModal] = useState<ReviewModal | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const bcvRate = useBcvRate();
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'activas' | 'completadas'>('activas');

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

      // Cargar qué reservas COMPLETED ya tienen reseña
      const completedIds = rows
        .filter((r) => r.status === ReservationStatus.COMPLETED)
        .map((r) => r.id);
      if (completedIds.length > 0) {
        fetchReservationReviewIds(completedIds)
          .then(setReviewedIds)
          .catch((err) => console.warn('[Reservations] reviewedIds:', err));
      }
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

  const filteredReservations = useMemo(() => {
    if (activeTab === 'completadas') {
      return reservations.filter((r) => r.status === ReservationStatus.COMPLETED || r.status === ReservationStatus.CANCELLED);
    }
    return reservations.filter((r) => r.status === ReservationStatus.PENDING || r.status === ReservationStatus.CONFIRMED);
  }, [reservations, activeTab]);

  if (loading) return <AnimatedSplash />;

  return (
    <>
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

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'activas' && styles.tabActive]}
          onPress={() => setActiveTab('activas')}
        >
          <Text style={[styles.tabText, activeTab === 'activas' && styles.tabTextActive]}>Activas</Text>
          {reservations.filter(r => r.status === ReservationStatus.PENDING || r.status === ReservationStatus.CONFIRMED).length > 0 && (
            <View style={[styles.tabBadge, activeTab === 'activas' && styles.tabBadgeActive]}>
              <Text style={[styles.tabBadgeText, activeTab === 'activas' && styles.tabBadgeTextActive]}>
                {reservations.filter(r => r.status === ReservationStatus.PENDING || r.status === ReservationStatus.CONFIRMED).length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'completadas' && styles.tabActive]}
          onPress={() => setActiveTab('completadas')}
        >
          <Text style={[styles.tabText, activeTab === 'completadas' && styles.tabTextActive]}>Historial</Text>
          {reservations.filter(r => r.status === ReservationStatus.COMPLETED || r.status === ReservationStatus.CANCELLED).length > 0 && (
            <View style={[styles.tabBadge, activeTab === 'completadas' && styles.tabBadgeActive]}>
              <Text style={[styles.tabBadgeText, activeTab === 'completadas' && styles.tabBadgeTextActive]}>
                {reservations.filter(r => r.status === ReservationStatus.COMPLETED || r.status === ReservationStatus.CANCELLED).length}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {filteredReservations.length === 0 ? (
        <View style={styles.emptyCard}>
          <Feather name="calendar" size={36} color="#94a3b8" />
          <Text style={styles.emptyTitle}>
            {activeTab === 'activas' ? 'No tienes reservas activas' : 'Sin historial aún'}
          </Text>
          <Text style={styles.emptyText}>
            {activeTab === 'activas' ? 'Cuando reserves una propiedad aparecerá aquí.' : 'Las reservas completadas y canceladas aparecen aquí.'}
          </Text>
        </View>
      ) : (
        filteredReservations.map((reservation) => {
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
                    {reservation.home?.municipality || 'Ubicación'}, {reservation.home?.stateCode || 'Estado'}
                  </Text>
                </View>

                <View style={styles.row}>
                  <Feather name="calendar" size={14} color="#64748b" />
                  <Text style={styles.rowText}>{formatDateRange(reservation.startDate, reservation.endDate)}</Text>
                </View>

                <View style={styles.footerRow}>
                  <Text style={styles.nightsText}>{reservation.nights} noches</Text>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.totalText}>{formatMoney(reservation.totalAmount || 0)}</Text>
                    {formatBsFromEuro(Number(reservation.totalAmount || 0), bcvRate) ? (
                      <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        Tasa BCV: {formatBsFromEuro(Number(reservation.totalAmount || 0), bcvRate)}
                      </Text>
                    ) : null}
                  </View>
                </View>

                {String(reservation.status).toUpperCase() === 'COMPLETED' &&
                  !reviewedIds.has(reservation.id) && (
                    <TouchableOpacity
                      style={styles.reviewBtn}
                      onPress={() => {
                        setReviewRating(5);
                        setReviewComment('');
                        setReviewModal({
                          visible: true,
                          reservationId: reservation.id,
                          homeTitle: reservation.home?.title || 'Propiedad',
                        });
                      }}
                    >
                      <Feather name="star" size={14} color="#fff" />
                      <Text style={styles.reviewBtnText}>Dejar reseña</Text>
                    </TouchableOpacity>
                  )}
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>

    {/* Modal de reseña */}
    <Modal
      visible={!!reviewModal?.visible}
      animationType="slide"
      transparent
      onRequestClose={() => setReviewModal(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalBox}>
          <Text style={styles.modalTitle}>Calificar estadía</Text>
          {reviewModal && (
            <Text style={styles.modalSubtitle}>{reviewModal.homeTitle}</Text>
          )}

          {/* Estrellas */}
          <View style={styles.starRow}>
            {([1, 2, 3, 4, 5] as const).map((star) => (
              <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                <Feather
                  name="star"
                  size={32}
                  color={star <= reviewRating ? '#fbbf24' : '#e2e8f0'}
                  style={{ marginHorizontal: 4 }}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Comentario */}
          <TextInput
            style={styles.commentInput}
            placeholder="Comparte tu experiencia (mínimo 10 caracteres)"
            placeholderTextColor="#94a3b8"
            multiline
            numberOfLines={4}
            maxLength={2000}
            value={reviewComment}
            onChangeText={setReviewComment}
          />
          <Text style={styles.charCount}>{reviewComment.length} / 2000</Text>

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setReviewModal(null)}
              disabled={submitting}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
              disabled={submitting || reviewComment.trim().length < 10}
              onPress={async () => {
                if (!reviewModal) return;
                setSubmitting(true);
                try {
                  await createReview({
                    reservationId: reviewModal.reservationId,
                    rating: reviewRating,
                    comment: reviewComment.trim(),
                  });
                  setReviewedIds((prev) => new Set([...prev, reviewModal.reservationId]));
                  setReviewModal(null);
                  Alert.alert('¡Gracias!', 'Tu reseña fue publicada.');
                } catch (err: any) {
                  const msg = err?.message || 'No se pudo enviar la reseña.';
                  if (msg.toLowerCase().includes('ya')) {
                    // Reserva ya reseñada
                    setReviewedIds((prev) => new Set([...prev, reviewModal.reservationId]));
                    setReviewModal(null);
                  } else {
                    Alert.alert('Error', msg);
                  }
                } finally {
                  setSubmitting(false);
                }
              }}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitBtnText}>Publicar reseña</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
    </>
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
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    gap: 6,
  },
  tabActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabTextActive: {
    color: '#ea580c',
  },
  tabBadge: {
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  tabBadgeActive: {
    backgroundColor: '#fff7ed',
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
  },
  tabBadgeTextActive: {
    color: '#ea580c',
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
  reviewBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingVertical: 10,
  },
  reviewBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  // ─── Modal ───────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    paddingBottom: 36,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 18,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#0f172a',
    minHeight: 100,
    textAlignVertical: 'top',
  },
  charCount: {
    textAlign: 'right',
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 4,
    marginBottom: 18,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748b',
  },
  submitBtn: {
    flex: 2,
    backgroundColor: '#ea580c',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
});
