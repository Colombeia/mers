import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const SCREEN_WIDTH = Dimensions.get('window').width;
import { AnimatedSplash } from '../components';
import { fetchHomeReviews, HomeReviewStats, ReviewWithUser } from '../lib/mobileApi';
import { Feather } from '@expo/vector-icons';
import { getStateNameByCode } from '../constants/venezuelaLocations';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { Home, PublishStatus, Reservation, ReservationStatus, UserRole } from '../types';

interface HomeDetailScreenProps {
  route: any;
  navigation: any;
}

const WEEK_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const formatDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (date: Date, days: number) => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

const calculateNights = (startDate: Date | null, endDate: Date | null) => {
  if (!startDate || !endDate) return 0;
  const start = startOfDay(startDate).getTime();
  const end = startOfDay(endDate).getTime();
  if (end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
};

const formatMoney = (value: number) => `€${value.toFixed(2)}`;

const generateUuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });

export default function HomeDetailScreen({ route, navigation }: HomeDetailScreenProps) {
  const { homeId } = route.params;
  const [home, setHome] = useState<Home | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);
  const [guests, setGuests] = useState(1);
  const [reviewStats, setReviewStats] = useState<HomeReviewStats | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const photoFlatListRef = useRef<FlatList>(null);
  const bcvRate = useBcvRate();

  const [currentMonth, setCurrentMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedStartDate, setSelectedStartDate] = useState<Date | null>(null);
  const [selectedEndDate, setSelectedEndDate] = useState<Date | null>(null);
  const [occupiedDateKeys, setOccupiedDateKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadHomeDetail();
  }, [homeId]);

  const loadHomeDetail = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const [{ data: homeData, error: homeError }, { data: reservationData, error: reservationError }] =
        await Promise.all([
          supabase.from('Home').select('*').eq('id', homeId).single(),
          supabase
            .from('Reservation')
            .select('startDate,endDate,status')
            .eq('homeId', homeId)
            .in('status', [ReservationStatus.PENDING, ReservationStatus.CONFIRMED]),
        ]);

      if (homeError) throw homeError;
      if (reservationError) throw reservationError;

      if (homeData) {
        const isApproved = homeData.publishStatus === PublishStatus.APPROVED;
        let canViewUnpublished = false;

        if (user?.id) {
          const isOwner = homeData.userId === user.id;

          const { data: userProfile } = await supabase
            .from('User')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();

          const isAdmin =
            userProfile?.role === UserRole.ADMIN || userProfile?.role === UserRole.SUPERADMIN;

          canViewUnpublished = isOwner || isAdmin;
        }

        if (!isApproved && !canViewUnpublished) {
          Alert.alert('No disponible', 'Esta propiedad no está publicada.');
          navigation.goBack();
          return;
        }

        setHome(homeData);
      }

      // Verificar si es favorito
      if (user) {
        const { data: favoriteData } = await supabase
          .from('Favorite')
          .select('id')
          .eq('homeId', homeId)
          .eq('userId', user.id)
          .maybeSingle();
        
        if (favoriteData) {
          setIsFavorite(true);
        }
      }

      const blockedDays = new Set<string>();
      (reservationData || []).forEach((reservation: Pick<Reservation, 'startDate' | 'endDate'>) => {
        const start = startOfDay(new Date(reservation.startDate));
        const end = startOfDay(new Date(reservation.endDate));

        for (let current = new Date(start); current <= end; current = addDays(current, 1)) {
          blockedDays.add(formatDateKey(current));
        }
      });

      setOccupiedDateKeys(blockedDays);

      // Cargar reseñas en paralelo (no bloquea si falla)
      fetchHomeReviews(homeId)
        .then(setReviewStats)
        .catch((err) => console.warn('[HomeDetail] Error cargando reseñas:', err));
    } catch (error) {
      console.error('Error cargando detalle:', error);
      Alert.alert('Error', 'No se pudo cargar la propiedad');
    } finally {
      setLoading(false);
    }
  };

  const isDateOccupied = (date: Date) => occupiedDateKeys.has(formatDateKey(date));

  const isDatePast = (date: Date) => startOfDay(date) < startOfDay(new Date());

  const isInSelectedRange = (date: Date) => {
    if (!selectedStartDate || !selectedEndDate) return false;
    const target = startOfDay(date).getTime();
    return (
      target >= startOfDay(selectedStartDate).getTime() &&
      target <= startOfDay(selectedEndDate).getTime()
    );
  };

  const hasBlockedDatesBetween = (startDate: Date, endDate: Date) => {
    for (let current = addDays(startDate, 1); current <= endDate; current = addDays(current, 1)) {
      if (isDateOccupied(current)) {
        return true;
      }
    }
    return false;
  };

  const onSelectDate = (date: Date) => {
    const selected = startOfDay(date);

    if (isDatePast(selected) || isDateOccupied(selected)) {
      return;
    }

    if (!selectedStartDate || (selectedStartDate && selectedEndDate)) {
      setSelectedStartDate(selected);
      setSelectedEndDate(null);
      return;
    }

    if (selected <= selectedStartDate) {
      setSelectedStartDate(selected);
      setSelectedEndDate(null);
      return;
    }

    if (hasBlockedDatesBetween(selectedStartDate, selected)) {
      Alert.alert('Rango no disponible', 'Hay fechas ocupadas dentro del rango seleccionado.');
      return;
    }

    setSelectedEndDate(selected);
  };

  const nights = calculateNights(selectedStartDate, selectedEndDate);
  const pricePerNight = Number(home?.price || 0);
  const subtotal = pricePerNight * nights * guests;
  const total = subtotal;

  const canReserve = !!selectedStartDate && !!selectedEndDate && nights > 0;
  const stateLabel = getStateNameByCode(String(home?.stateCode || '').trim()) || home?.stateCode || 'Estado';

  const onPressReserve = async () => {
    if (!home?.id) return;

    if (!canReserve || !selectedStartDate || !selectedEndDate) {
      Alert.alert('Fechas requeridas', 'Selecciona un rango de fechas válido para reservar.');
      return;
    }

    navigation.navigate('Checkout', {
      home,
      startDate: selectedStartDate.toISOString(),
      endDate: selectedEndDate.toISOString(),
      guests,
      nights,
      subtotal,
      totalAmount: total,
    });
  };

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);

    const leadingEmptyDays = firstOfMonth.getDay();
    const totalMonthDays = lastOfMonth.getDate();

    const days: Array<Date | null> = [];

    for (let i = 0; i < leadingEmptyDays; i += 1) {
      days.push(null);
    }

    for (let day = 1; day <= totalMonthDays; day += 1) {
      days.push(new Date(year, month, day));
    }

    while (days.length % 7 !== 0) {
      days.push(null);
    }

    return days;
  }, [currentMonth]);

  const handleFavorite = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user || !home) {
        Alert.alert('Error', 'Debes iniciar sesión para marcar favoritos');
        return;
      }

      if (isFavorite) {
        // Eliminar favorito
        const { error } = await supabase
          .from('Favorite')
          .delete()
          .eq('homeId', home.id)
          .eq('userId', user.id);

        if (error) {
          console.error('Error detallado al eliminar favorito:', error.message, error.details);
          Alert.alert('Error', `No se pudo eliminar el favorito: ${error.message}`);
          return;
        }

        setIsFavorite(false);
      } else {
        const favoriteId = generateUuid();
        console.log('Guardando favorito con:', { id: favoriteId, homeId: home.id, userId: user.id });
        
        const { error, data } = await supabase
          .from('Favorite')
          .insert({
            id: favoriteId,
            homeId: home.id,
            userId: user.id,
          });

        if (error) {
          console.error('Error detallado al guardar favorito:', error.message, error.details, error);
          Alert.alert('Error', `No se pudo guardar el favorito: ${error.message}`);
          return;
        }

        console.log('Favorito guardado:', data);
        setIsFavorite(true);
      }
    } catch (error: any) {
      console.error('Error en handleFavorite:', error);
      Alert.alert('Error', `Hubo un problema: ${error.message || 'Intenta de nuevo'}`);
    }
  };

  const handleShare = async () => {
    if (!home) return;
    
    try {
      const message = `Mira esta propiedad en Zerkka!\n\n${home.title}\n${home.description}\n\n€${home.price} por noche\n\n${home.municipality}, ${stateLabel}`;
      
      await Share.share({
        message,
        title: home.title ?? undefined,
      });
    } catch (error) {
      console.error('Error al compartir:', error);
      Alert.alert('Error', 'No se pudo compartir la propiedad');
    }
  };

  if (loading) return <AnimatedSplash />;

  if (!home) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Propiedad no encontrada</Text>
      </View>
    );
  }

  const allPhotos = useMemo(() => {
    if (home?.photos && home.photos.length > 0) return home.photos;
    if (home?.photo) return [home.photo];
    return [];
  }, [home]);

  const handlePhotoPrev = () => {
    if (allPhotos.length <= 1) return;
    const newIndex = currentPhotoIndex === 0 ? allPhotos.length - 1 : currentPhotoIndex - 1;
    setCurrentPhotoIndex(newIndex);
    photoFlatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
  };

  const handlePhotoNext = () => {
    if (allPhotos.length <= 1) return;
    const newIndex = currentPhotoIndex === allPhotos.length - 1 ? 0 : currentPhotoIndex + 1;
    setCurrentPhotoIndex(newIndex);
    photoFlatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
  };

  const imageUrl = getPublicImageUrl(home?.photo);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.imageContainer}>
          {allPhotos.length > 0 ? (
            <FlatList
              ref={photoFlatListRef}
              data={allPhotos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, index) => `${item}-${index}`}
              onMomentumScrollEnd={(e) => {
                const newIndex = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
                setCurrentPhotoIndex(newIndex);
              }}
              renderItem={({ item }) => {
                const url = getPublicImageUrl(item);
                return (
                  <Image
                    source={{ uri: url ?? undefined }}
                    style={styles.mainImage}
                    resizeMode="cover"
                  />
                );
              }}
              style={{ width: SCREEN_WIDTH }}
            />
          ) : (
            <View style={[styles.mainImage, styles.placeholderImage]}>
              <Feather name="home" size={60} color="#cbd5e1" />
            </View>
          )}

          {allPhotos.length > 1 && (
            <>
              <TouchableOpacity style={styles.photoPrevButton} onPress={handlePhotoPrev}>
                <Feather name="chevron-left" size={24} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoNextButton} onPress={handlePhotoNext}>
                <Feather name="chevron-right" size={24} color="#fff" />
              </TouchableOpacity>
              <View style={styles.photoCounter}>
                <Text style={styles.photoCounterText}>
                  {currentPhotoIndex + 1}/{allPhotos.length}
                </Text>
              </View>
              <View style={styles.dotContainer}>
                {allPhotos.map((_, idx) => (
                  <View
                    key={idx}
                    style={[styles.dot, idx === currentPhotoIndex && styles.dotActive]}
                  />
                ))}
              </View>
            </>
          )}

          <View style={styles.imageOverlay}>
            <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()}>
              <Feather name="arrow-left" size={24} color="#1e293b" />
            </TouchableOpacity>

            <View style={styles.rightButtons}>
              <TouchableOpacity style={styles.iconButton} onPress={handleShare}>
                <Feather name="share-2" size={20} color="#1e293b" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconButton} onPress={handleFavorite}>
                <Feather
                  name="heart"
                  size={20}
                  color={isFavorite ? '#ef4444' : '#1e293b'}
                  fill={isFavorite ? '#ef4444' : 'transparent'}
                />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.headerSection}>
            <Text style={styles.title}>{home.title || 'Sin título'}</Text>
            <View style={styles.ratingContainer}>
              <Feather name="star" size={16} color="#fbbf24" />
              <Text style={styles.ratingText}>
                {reviewStats && reviewStats.reviewCount > 0
                  ? reviewStats.avgRating.toFixed(1)
                  : '—'}
              </Text>
              <Text style={styles.reviewsText}>
                {reviewStats ? `${reviewStats.reviewCount} reseñas` : 'Sin reseñas'}
              </Text>
            </View>
          </View>

          <View style={styles.locationContainer}>
            <Feather name="map-pin" size={16} color="#64748b" />
            <Text style={styles.locationText}>
              {home.municipality || 'Ubicación'}, {stateLabel}
            </Text>
          </View>

          <View style={styles.detailsContainer}>
            <View style={styles.detailItem}>
              <Feather name="users" size={18} color="#64748b" />
              <Text style={styles.detailText}>{home.guests || '0'} huéspedes</Text>
            </View>
            <View style={styles.detailItem}>
              <Feather name="home" size={18} color="#64748b" />
              <Text style={styles.detailText}>{home.bedrooms || '0'} hab.</Text>
            </View>
            <View style={styles.detailItem}>
              <Feather name="droplet" size={18} color="#64748b" />
              <Text style={styles.detailText}>{home.bathrooms || '0'} baños</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Descripción</Text>
            <Text style={styles.description}>{home.description || 'Sin descripción disponible.'}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Datos de contacto</Text>
            <View style={styles.contactCard}>
              <Text style={styles.contactRow}>Dirección: {home.exactAddress || 'No especificada'}</Text>
              <Text style={styles.contactRow}>Ingreso: {home.checkInTime || 'No especificado'}</Text>
              <Text style={styles.contactRow}>Salida: {home.checkOutTime || 'No especificado'}</Text>
              <Text style={styles.contactRow}>Teléfono: {home.contactNumber || 'No especificado'}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Lo que ofrece este lugar</Text>
            <View style={styles.amenitiesGrid}>
              <View style={styles.amenityItem}>
                <Feather name="wifi" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>WiFi</Text>
              </View>
              <View style={styles.amenityItem}>
                <Feather name="droplet" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>Piscina</Text>
              </View>
              <View style={styles.amenityItem}>
                <Feather name="wind" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>Aire acondicionado</Text>
              </View>
              <View style={styles.amenityItem}>
                <Feather name="coffee" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>Cocina equipada</Text>
              </View>
              <View style={styles.amenityItem}>
                <Feather name="square" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>Estacionamiento</Text>
              </View>
              <View style={styles.amenityItem}>
                <Feather name="tv" size={20} color="#1e293b" />
                <Text style={styles.amenityText}>TV</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Disponibilidad</Text>

            <View style={styles.calendarCard}>
              <View style={styles.calendarHeader}>
                <TouchableOpacity
                  onPress={() =>
                    setCurrentMonth(
                      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
                    )
                  }
                  style={styles.calendarArrow}
                >
                  <Feather name="chevron-left" size={20} color="#1e293b" />
                </TouchableOpacity>

                <Text style={styles.calendarMonthText}>
                  {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
                </Text>

                <TouchableOpacity
                  onPress={() =>
                    setCurrentMonth(
                      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
                    )
                  }
                  style={styles.calendarArrow}
                >
                  <Feather name="chevron-right" size={20} color="#1e293b" />
                </TouchableOpacity>
              </View>

              <View style={styles.weekDayRow}>
                {WEEK_DAYS.map((day) => (
                  <Text key={day} style={styles.weekDayText}>
                    {day}
                  </Text>
                ))}
              </View>

              <View style={styles.calendarGrid}>
                {calendarDays.map((day, index) => {
                  if (!day) {
                    return <View key={`empty-${index}`} style={styles.calendarDayCell} />;
                  }

                  const dayKey = formatDateKey(day);
                  const isSelectedStart =
                    !!selectedStartDate && formatDateKey(selectedStartDate) === dayKey;
                  const isSelectedEnd =
                    !!selectedEndDate && formatDateKey(selectedEndDate) === dayKey;
                  const isSelectedRange = isInSelectedRange(day);
                  const occupied = isDateOccupied(day);
                  const past = isDatePast(day);
                  const disabled = occupied || past;

                  return (
                    <TouchableOpacity
                      key={dayKey}
                      style={[
                        styles.calendarDayCell,
                        isSelectedRange && styles.selectedRangeDay,
                        (isSelectedStart || isSelectedEnd) && styles.selectedEdgeDay,
                        occupied && styles.occupiedDay,
                      ]}
                      onPress={() => onSelectDate(day)}
                      disabled={disabled}
                    >
                      <Text
                        style={[
                          styles.calendarDayText,
                          disabled && styles.disabledDayText,
                          (isSelectedStart || isSelectedEnd) && styles.selectedEdgeDayText,
                        ]}
                      >
                        {day.getDate()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.legendOccupied]} />
                  <Text style={styles.legendText}>Ocupado</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.legendAvailable]} />
                  <Text style={styles.legendText}>Disponible</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, styles.legendSelected]} />
                  <Text style={styles.legendText}>Seleccionado</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Huéspedes</Text>
            <View style={styles.guestSelector}>
              <TouchableOpacity
                style={styles.guestButton}
                onPress={() => setGuests(Math.max(1, guests - 1))}
              >
                <Feather name="minus" size={20} color="#1e293b" />
              </TouchableOpacity>
              <Text style={styles.guestCount}>{guests}</Text>
              <TouchableOpacity style={styles.guestButton} onPress={() => setGuests(guests + 1)}>
                <Feather name="plus" size={20} color="#1e293b" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Noches</Text>
              <Text style={styles.summaryValue}>{nights}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.summaryValue}>{formatMoney(subtotal)}</Text>
                {formatBsFromEuro(subtotal, bcvRate) ? (
                  <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    Tasa BCV: {formatBsFromEuro(subtotal, bcvRate)}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotalLabel}>Total</Text>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.summaryTotalValue}>{formatMoney(total)}</Text>
                {formatBsFromEuro(total, bcvRate) ? (
                  <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                    Tasa BCV: {formatBsFromEuro(total, bcvRate)}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {/* Reseñas */}
          {reviewStats && reviewStats.reviewCount > 0 && (
            <>
              <View style={styles.divider} />
              <View style={styles.section}>
                <View style={styles.reviewsHeader}>
                  <Text style={styles.sectionTitle}>Reseñas</Text>
                  <View style={styles.reviewsAvgBadge}>
                    <Feather name="star" size={14} color="#fbbf24" />
                    <Text style={styles.reviewsAvgText}>
                      {reviewStats.avgRating.toFixed(1)} · {reviewStats.reviewCount}
                    </Text>
                  </View>
                </View>

                {/* Barra de distribución */}
                {([5, 4, 3, 2, 1] as const).map((star) => {
                  const count = reviewStats.distribution[star] || 0;
                  const pct = reviewStats.reviewCount > 0 ? count / reviewStats.reviewCount : 0;
                  return (
                    <View key={star} style={styles.distRow}>
                      <Text style={styles.distLabel}>{star}</Text>
                      <Feather name="star" size={11} color="#fbbf24" style={{ marginRight: 6 }} />
                      <View style={styles.distBarBg}>
                        <View style={[styles.distBarFill, { width: `${Math.round(pct * 100)}%` as any }]} />
                      </View>
                      <Text style={styles.distCount}>{count}</Text>
                    </View>
                  );
                })}

                {/* Lista de reseñas */}
                {reviewStats.reviews.map((review: ReviewWithUser) => (
                  <View key={review.id} style={styles.reviewCard}>
                    <View style={styles.reviewTopRow}>
                      <View style={styles.reviewAvatar}>
                        <Text style={styles.reviewAvatarText}>
                          {(review.user?.firstName?.[0] || '?').toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.reviewAuthor}>
                          {review.user?.firstName || 'Huésped'} {review.user?.lastName?.[0] || ''}.
                        </Text>
                        <Text style={styles.reviewDate}>
                          {new Date(review.createdAt).toLocaleDateString('es-VE', { month: 'short', year: 'numeric' })}
                        </Text>
                      </View>
                      <View style={styles.reviewStars}>
                        {([1, 2, 3, 4, 5] as const).map((s) => (
                          <Feather key={s} name="star" size={12}
                            color={s <= review.rating ? '#fbbf24' : '#e2e8f0'} />
                        ))}
                      </View>
                    </View>
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                    {review.hostReply && (
                      <View style={styles.hostReplyBox}>
                        <Text style={styles.hostReplyLabel}>Respuesta del anfitrión</Text>
                        <Text style={styles.hostReplyText}>{review.hostReply}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </>
          )}

          <View style={{ height: 100 }} />
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <View>
          <Text style={styles.price}>{formatMoney(pricePerNight)}</Text>
          {formatBsFromEuro(pricePerNight, bcvRate) ? (
            <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
              Tasa BCV: {formatBsFromEuro(pricePerNight, bcvRate)}
            </Text>
          ) : null}
          <Text style={styles.priceLabel}>/ noche</Text>
        </View>
        <TouchableOpacity
          style={[styles.reserveButton, !canReserve && styles.reserveButtonDisabled]}
          onPress={onPressReserve}
          disabled={!canReserve}
        >
          <Text style={styles.reserveButtonText}>Reservar</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  errorText: {
    fontSize: 16,
    color: '#64748b',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 300,
    overflow: 'hidden',
  },
  mainImage: {
    width: SCREEN_WIDTH,
    height: 300,
  },
  placeholderImage: {
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoPrevButton: {
    position: 'absolute',
    left: 12,
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoNextButton: {
    position: 'absolute',
    right: 12,
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoCounter: {
    position: 'absolute',
    top: 12,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  photoCounterText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  dotContainer: {
    position: 'absolute',
    bottom: 12,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dotActive: {
    backgroundColor: '#fff',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  imageOverlay: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rightButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  content: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: -24,
    paddingTop: 24,
    paddingHorizontal: 20,
  },
  headerSection: {
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  reviewsText: {
    fontSize: 14,
    color: '#64748b',
    marginLeft: 4,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  locationText: {
    fontSize: 14,
    color: '#64748b',
  },
  detailsContainer: {
    flexDirection: 'row',
    gap: 24,
    marginBottom: 20,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailText: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: '#e2e8f0',
    marginVertical: 20,
  },
  section: {
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
  },
  description: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
  },
  contactCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    backgroundColor: '#f8fafc',
  },
  contactRow: {
    fontSize: 14,
    color: '#334155',
  },
  amenitiesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  amenityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '45%',
    marginBottom: 12,
  },
  amenityText: {
    fontSize: 14,
    color: '#1e293b',
  },
  calendarCard: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 12,
    backgroundColor: '#ffffff',
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  calendarArrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  calendarMonthText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
  },
  weekDayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  weekDayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDayCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 999,
  },
  calendarDayText: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '500',
  },
  disabledDayText: {
    color: '#cbd5e1',
    textDecorationLine: 'line-through',
  },
  occupiedDay: {
    backgroundColor: '#f1f5f9',
  },
  selectedRangeDay: {
    backgroundColor: '#ffedd5',
  },
  selectedEdgeDay: {
    backgroundColor: '#ea580c',
  },
  selectedEdgeDayText: {
    color: '#ffffff',
    fontWeight: '700',
    textDecorationLine: 'none',
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendOccupied: {
    backgroundColor: '#d1d5db',
  },
  legendAvailable: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
  },
  legendSelected: {
    backgroundColor: '#f97316',
  },
  legendText: {
    fontSize: 12,
    color: '#64748b',
  },
  guestSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 12,
  },
  guestButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  guestCount: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
    minWidth: 40,
    textAlign: 'center',
  },
  summaryCard: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 14,
    backgroundColor: '#ffffff',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  summaryValue: {
    fontSize: 14,
    color: '#1e293b',
    fontWeight: '600',
  },
  summaryDivider: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    marginVertical: 8,
  },
  // ─── Reseñas ───────────────────────────────────────────────
  reviewsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  reviewsAvgBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewsAvgText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  distLabel: {
    fontSize: 12,
    color: '#64748b',
    width: 12,
    textAlign: 'right',
    marginRight: 4,
  },
  distBarBg: {
    flex: 1,
    height: 6,
    backgroundColor: '#e2e8f0',
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: 6,
  },
  distBarFill: {
    height: 6,
    backgroundColor: '#fbbf24',
    borderRadius: 3,
  },
  distCount: {
    fontSize: 11,
    color: '#64748b',
    width: 20,
    textAlign: 'right',
  },
  reviewCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  reviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ea580c',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewAvatarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  reviewAuthor: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  reviewDate: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  reviewStars: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewComment: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  hostReplyBox: {
    backgroundColor: '#fff7ed',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#ea580c',
  },
  hostReplyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ea580c',
    marginBottom: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  hostReplyText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  summaryTotalLabel: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '700',
  },
  summaryTotalValue: {
    fontSize: 18,
    color: '#ea580c',
    fontWeight: '800',
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 5,
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  priceLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  reserveButton: {
    backgroundColor: '#ea580c',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: '#ea580c',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    minWidth: 140,
    alignItems: 'center',
  },
  reserveButtonDisabled: {
    opacity: 0.55,
  },
  reserveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
