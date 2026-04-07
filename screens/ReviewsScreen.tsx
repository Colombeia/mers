import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { AnimatedSplash } from '../components';
import { useAppMode } from '../lib/AppModeContext';
import {
  fetchHostReviews,
  fetchUserReviews,
  replyReview,
  ReviewWithUser,
} from '../lib/mobileApi';
import { getPublicImageUrl } from '../lib/supabase';
import { UserRole } from '../types';

interface ReviewsScreenProps {
  navigation?: any;
}

export default function ReviewsScreen({ navigation }: ReviewsScreenProps) {
  const { viewMode, userRole } = useAppMode();
  const isHost = viewMode === 'host' && userRole === UserRole.HOST;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reviews, setReviews] = useState<ReviewWithUser[]>([]);

  // Reply state (host only)
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const data = isHost ? await fetchHostReviews() : await fetchUserReviews();
      setReviews(data);
    } catch (err) {
      console.error('[ReviewsScreen] loadReviews:', err);
      setReviews([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isHost]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadReviews();
    }, [loadReviews])
  );

  const handleReply = async (reviewId: string) => {
    const trimmed = replyText.trim();
    if (trimmed.length < 3) {
      Alert.alert('Respuesta muy corta', 'Escribe al menos 3 caracteres.');
      return;
    }
    setSubmittingReply(true);
    try {
      const updated = await replyReview(reviewId, trimmed);
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, hostReply: updated.hostReply, hostReplyAt: updated.hostReplyAt } : r))
      );
      setReplyingId(null);
      setReplyText('');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'No se pudo guardar la respuesta.');
    } finally {
      setSubmittingReply(false);
    }
  };

  if (loading) return <AnimatedSplash />;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadReviews(); }} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation?.goBack()}>
          <Feather name="arrow-left" size={24} color="#1e293b" />
        </TouchableOpacity>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <View style={{ width: 40 }} />
      </View>

      <Text style={styles.title}>{isHost ? 'Reseñas recibidas' : 'Mis reseñas'}</Text>
      <Text style={styles.subtitle}>
        {isHost
          ? 'Opiniones de huéspedes sobre tus propiedades'
          : 'Reseñas que has escrito sobre tus estadías'}
      </Text>

      {reviews.length === 0 ? (
        <View style={styles.emptyCard}>
          <Feather name="star" size={36} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Sin reseñas aún</Text>
          <Text style={styles.emptyText}>
            {isHost
              ? 'Cuando tus huéspedes califiquen sus estadías aparecerán aquí.'
              : 'Cuando completes una reserva podrás dejar tu reseña.'}
          </Text>
        </View>
      ) : (
        reviews.map((review) => {
          const homePhotoUrl = review.home?.photo ? getPublicImageUrl(review.home.photo) : null;
          const isReplying = replyingId === review.id;
          return (
            <View key={review.id} style={styles.card}>
              {/* Propiedad */}
              {homePhotoUrl ? (
                <Image source={{ uri: homePhotoUrl }} style={styles.cardImage} />
              ) : null}
              {review.home?.title && (
                <View style={styles.propertyRow}>
                  <Feather name="home" size={13} color="#64748b" />
                  <Text style={styles.propertyTitle}>{review.home.title}</Text>
                </View>
              )}

              {/* Autor (host view) / Calificación (guest view) */}
              <View style={styles.reviewTopRow}>
                {isHost && (
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>
                      {(review.user?.firstName?.[0] || '?').toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  {isHost && (
                    <Text style={styles.authorName}>
                      {review.user?.firstName || 'Huésped'} {review.user?.lastName?.[0] || ''}.
                    </Text>
                  )}
                  <Text style={styles.reviewDate}>
                    {new Date(review.createdAt).toLocaleDateString('es-VE', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                {/* Estrellas */}
                <View style={styles.starsRow}>
                  {([1, 2, 3, 4, 5] as const).map((s) => (
                    <Feather
                      key={s}
                      name="star"
                      size={14}
                      color={s <= review.rating ? '#fbbf24' : '#e2e8f0'}
                    />
                  ))}
                </View>
              </View>

              <Text style={styles.commentText}>{review.comment}</Text>

              {/* Respuesta del anfitrión (si existe) */}
              {review.hostReply && !isReplying && (
                <View style={styles.replyBox}>
                  <Text style={styles.replyLabel}>Respuesta del anfitrión</Text>
                  <Text style={styles.replyText}>{review.hostReply}</Text>
                  {isHost && (
                    <TouchableOpacity
                      onPress={() => {
                        setReplyText(review.hostReply || '');
                        setReplyingId(review.id);
                      }}
                    >
                      <Text style={styles.editReplyLink}>Editar respuesta</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Botón responder (host) */}
              {isHost && !review.hostReply && !isReplying && (
                <TouchableOpacity
                  style={styles.replyBtn}
                  onPress={() => { setReplyText(''); setReplyingId(review.id); }}
                >
                  <Feather name="message-square" size={14} color="#ea580c" />
                  <Text style={styles.replyBtnText}>Responder</Text>
                </TouchableOpacity>
              )}

              {/* Formulario de respuesta */}
              {isHost && isReplying && (
                <View style={styles.replyForm}>
                  <TextInput
                    style={styles.replyInput}
                    value={replyText}
                    onChangeText={setReplyText}
                    placeholder="Escribe tu respuesta..."
                    placeholderTextColor="#94a3b8"
                    multiline
                    numberOfLines={3}
                    maxLength={1000}
                  />
                  <View style={styles.replyFormActions}>
                    <TouchableOpacity
                      style={styles.replyCancelBtn}
                      onPress={() => { setReplyingId(null); setReplyText(''); }}
                      disabled={submittingReply}
                    >
                      <Text style={styles.replyCancelText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.replySendBtn, submittingReply && { opacity: 0.6 }]}
                      onPress={() => handleReply(review.id)}
                      disabled={submittingReply}
                    >
                      {submittingReply ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text style={styles.replySendText}>Publicar</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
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
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    marginHorizontal: -16,
    marginBottom: 12,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  logoContainer: {
    alignItems: 'center',
  },
  logo: {
    width: 150,
    height: 75,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 16,
  },
  emptyCard: {
    marginTop: 24,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 24,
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
    marginBottom: 16,
  },
  cardImage: {
    width: '100%',
    height: 150,
  },
  propertyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  propertyTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  reviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#ea580c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  authorName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  reviewDate: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  commentText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  replyBox: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#fff7ed',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#ea580c',
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ea580c',
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  replyText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
    marginBottom: 4,
  },
  editReplyLink: {
    fontSize: 12,
    color: '#ea580c',
    fontWeight: '600',
    marginTop: 4,
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 14,
    marginBottom: 14,
    alignSelf: 'flex-start',
  },
  replyBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ea580c',
  },
  replyForm: {
    marginHorizontal: 14,
    marginBottom: 14,
  },
  replyInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: '#0f172a',
    minHeight: 80,
    textAlignVertical: 'top',
  },
  replyFormActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    justifyContent: 'flex-end',
  },
  replyCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  replyCancelText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  replySendBtn: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    backgroundColor: '#ea580c',
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  replySendText: {
    fontSize: 13,
    color: '#fff',
    fontWeight: '700',
  },
});
