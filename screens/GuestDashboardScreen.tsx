import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { getPrimaryCategoryName } from '../lib/homeCategories';
import { fetchReservationReviewIds } from '../lib/mobileApi';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { User, Home, Favorite, Reservation, ReservationStatus, PublishStatus } from '../types';

const { width } = Dimensions.get('window');
const CARD_WIDTH = width - 32;

interface GuestDashboardScreenProps {
  navigation: any;
}

export default function GuestDashboardScreen({ navigation }: GuestDashboardScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [homes, setHomes] = useState<Home[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [pendingReviews, setPendingReviews] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const bcvRate = useBcvRate();

  useEffect(() => {
    loadGuestData();
  }, []);

  const loadGuestData = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        // Cargar datos del usuario
        const { data: userProfile } = await supabase
          .from('User')
          .select('*')
          .eq('id', userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
        }

        // Cargar favoritos
        const { data: favoritesData } = await supabase
          .from('Favorite')
          .select('*')
          .eq('userId', userData.user.id);

        if (favoritesData) {
          setFavorites(favoritesData);
        }

        // Cargar reservaciones
        const { data: reservationsData } = await supabase
          .from('Reservation')
          .select('*')
          .eq('userId', userData.user.id);

        if (reservationsData) {
          setReservations(reservationsData);

          // Detectar reservas COMPLETED sin reseña
          const completedRows = (reservationsData as Reservation[]).filter(
            (r) => r.status === ReservationStatus.COMPLETED
          );
          if (completedRows.length > 0) {
            fetchReservationReviewIds(completedRows.map((r) => r.id))
              .then((reviewedSet) => {
                setPendingReviews(completedRows.filter((r) => !reviewedSet.has(r.id)));
              })
              .catch(() => {});
          }
        }
      }

      // Cargar propiedades destacadas
      const { data: homesData, error: homesError } = await supabase
        .from('Home')
        .select('*')
        .eq('publishStatus', PublishStatus.APPROVED)
        .eq('addedCategory', true)
        .eq('addedLocation', true)
        .eq('addedDescription', true)
        .limit(10)
        .order('createdAt', { ascending: false });

      if (homesError) {
        console.error('Error cargando propiedades:', homesError);
      }

      if (homesData) {
        setHomes(homesData);
      }
    } catch (error) {
      console.error('Error al cargar datos del huésped:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <AnimatedSplash />;

  const getCategoryBadgeColor = (categoryName: string | null | undefined) => {
    const category = categoryName?.toUpperCase() || '';
    if (category.includes('CASA')) return '#3b82f6';
    if (category.includes('APARTAMENTO')) return '#ef4444';
    if (category.includes('CABAÑA') || category.includes('CABANA')) return '#10b981';
    return '#8b5cf6';
  };

  const renderHomeCard = (home: Home) => {
    const imageUrl = getPublicImageUrl(home.photo);
    const hasError = imageErrors[home.id] || false;
    const primaryCategoryName = getPrimaryCategoryName(home.categoryName);

    return (
      <TouchableOpacity
        key={home.id}
        style={styles.homeCard}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('HomeDetail', { homeId: home.id })}
      >
        {/* Imagen */}
        <View style={styles.imageContainer}>
          {imageUrl && !hasError ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.homeImage}
              resizeMode="cover"
              onError={(error) => {
                console.error(`Error cargando imagen:`, error.nativeEvent.error);
                setImageErrors(prev => ({ ...prev, [home.id]: true }));
              }}
            />
          ) : (
            <View style={[styles.homeImage, styles.placeholderImage]}>
              <Feather name="home" size={40} color="#cbd5e1" />
              {hasError && (
                <Text style={styles.imageErrorText}>Error al cargar</Text>
              )}
              {!imageUrl && (
                <Text style={styles.imageErrorText}>Sin imagen</Text>
              )}
            </View>
          )}
        
        {/* Badge de categoría */}
        {primaryCategoryName && (
          <View
            style={[
              styles.categoryBadge,
              { backgroundColor: getCategoryBadgeColor(primaryCategoryName) },
            ]}
          >
            <Text style={styles.categoryText}>{primaryCategoryName.toUpperCase()}</Text>
          </View>
        )}

        {/* Rating */}
        <View style={styles.ratingBadge}>
          <Feather name="star" size={12} color="#fbbf24" />
          <Text style={styles.ratingText}>4.8 (24)</Text>
        </View>
      </View>

      {/* Información */}
      <View style={styles.homeInfo}>
        <Text style={styles.homeTitle} numberOfLines={2}>
          {home.title || 'Sin título'}
        </Text>

        <View style={styles.locationRow}>
          <Feather name="map-pin" size={14} color="#64748b" />
          <Text style={styles.locationText} numberOfLines={1}>
            {home.municipality || 'Sin ubicación'}{home.stateCode ? `, ${home.stateCode}` : ''}
          </Text>
        </View>

        <View style={styles.detailsRow}>
          <View style={styles.detailItem}>
            <Feather name="users" size={14} color="#64748b" />
            <Text style={styles.detailText}>{home.guests || '0'} huéspedes</Text>
          </View>
          <View style={styles.detailItem}>
            <Feather name="home" size={14} color="#64748b" />
            <Text style={styles.detailText}>{home.bedrooms || '0'} hab.</Text>
          </View>
        </View>

        <View style={styles.priceRow}>
          <View>
            <Text style={styles.price}>€{home.price || 0}</Text>
            {formatBsFromEuro(Number(home.price || 0), bcvRate) ? (
              <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                Tasa BCV: {formatBsFromEuro(Number(home.price || 0), bcvRate)}
              </Text>
            ) : null}
            <Text style={styles.priceLabel}>/ noche</Text>
          </View>
          <View style={styles.detailsButton}>
            <Text style={styles.detailsButtonText}>Ver detalles</Text>
            <Feather name="arrow-right" size={16} color="#ffffff" />
          </View>
        </View>
      </View>
    </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header con estadísticas rápidas */}
      <View style={styles.header}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <View style={styles.headerTopRow}>
          <Text style={styles.welcomeText}>¡Hola, Panel de Invitado!</Text>
          <TouchableOpacity
            style={styles.profileShortcut}
            onPress={() => navigation.navigate('ProfileFromDashboard')}
          >
            <Feather name="user" size={16} color="#1e293b" />
            <Text style={styles.profileShortcutText}>Perfil</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.subtitle}>Encuentra tu próximo destino</Text>
      </View>

      {/* Banner reseñas pendientes */}
      {pendingReviews.length > 0 && (
        <TouchableOpacity
          style={styles.reviewBanner}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Reservas')}
        >
          <Feather name="star" size={22} color="#f59e0b" style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.reviewBannerTitle}>¡Cuéntanos cómo te fue!</Text>
            <Text style={styles.reviewBannerSubtitle}>
              Tu opinión ayuda a otros viajeros y es muy importante para los anfitriones.
            </Text>
            <View style={styles.reviewBannerPills}>
              {pendingReviews.slice(0, 2).map((r) => (
                <View key={r.id} style={styles.reviewBannerPill}>
                  <Feather name="star" size={11} color="#ea580c" />
                  <Text style={styles.reviewBannerPillText} numberOfLines={1}>
                    {(r as any).home?.title || 'Propiedad'}
                  </Text>
                </View>
              ))}
              {pendingReviews.length > 2 && (
                <View style={styles.reviewBannerPill}>
                  <Text style={styles.reviewBannerPillText}>+{pendingReviews.length - 2} más</Text>
                </View>
              )}
            </View>
          </View>
        </TouchableOpacity>
      )}

      <View style={styles.statsContainer}>

        <View style={styles.statCard}>
          <View style={styles.statIconContainer}>
            <Feather name="calendar" size={20} color="#ea580c" />
          </View>
          <Text style={styles.statValue}>{reservations.length}</Text>
          <Text style={styles.statLabel}>Reservas</Text>
        </View>

        <View style={styles.statCard}>
          <View style={styles.statIconContainer}>
            <Feather name="heart" size={20} color="#ef4444" />
          </View>
          <Text style={styles.statValue}>{favorites.length}</Text>
          <Text style={styles.statLabel}>Favoritos</Text>
        </View>
      </View>

      {/* Alojamientos destacados */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Alojamientos destacados</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>Ver todos</Text>
          </TouchableOpacity>
        </View>

        {homes.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="home" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No hay propiedades disponibles</Text>
          </View>
        ) : (
          homes.map((home) => renderHomeCard(home))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logo: {
    width: 150,
    height: 75,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  profileShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  profileShortcutText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  welcomeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
    backgroundColor: '#ffffff',
  },
  reviewBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fff7ed',
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    padding: 14,
  },
  reviewBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#c2410c',
    marginBottom: 3,
  },
  reviewBannerSubtitle: {
    fontSize: 12,
    color: '#92400e',
    lineHeight: 17,
    marginBottom: 8,
  },
  reviewBannerPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reviewBannerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ffedd5',
    borderWidth: 1,
    borderColor: '#fed7aa',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 160,
  },
  reviewBannerPillText: {
    fontSize: 12,
    color: '#ea580c',
    fontWeight: '600',
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fef2f2',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  section: {
    paddingTop: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  seeAllText: {
    fontSize: 14,
    color: '#ea580c',
    fontWeight: '600',
  },
  homeCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 200,
  },
  homeImage: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageErrorText: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 8,
  },
  categoryBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  categoryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  ratingBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
  },
  homeInfo: {
    padding: 16,
  },
  homeTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 4,
  },
  locationText: {
    fontSize: 14,
    color: '#64748b',
    flex: 1,
  },
  detailsRow: {
    flexDirection: 'row',
    marginBottom: 16,
    gap: 16,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailText: {
    fontSize: 14,
    color: '#64748b',
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ea580c',
  },
  priceLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  detailsButton: {
    backgroundColor: '#ea580c',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  detailsButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 16,
  },
});
