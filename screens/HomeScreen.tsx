import React, { useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BannerCarousel } from '../components/BannerCarousel';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { Home, PublishStatus } from '../types';

interface HomeScreenProps {
  navigation?: any;
  route?: any;
}

type SearchStep = 0 | 1 | 2;

const STEP_LABELS = ['Dónde', 'Cuándo', 'Quién'];

export default function HomeScreen({ navigation, route }: HomeScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [loadingHomes, setLoadingHomes] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchStep, setSearchStep] = useState<SearchStep>(0);
  const [locationQuery, setLocationQuery] = useState('');

  const [searchLocation, setSearchLocation] = useState('');
  const [checkInDate, setCheckInDate] = useState<Date | null>(null);
  const [checkOutDate, setCheckOutDate] = useState<Date | null>(null);
  const [guests, setGuests] = useState(1);
  const [bedrooms, setBedrooms] = useState(0);
  const [bathrooms, setBathrooms] = useState(0);
  const [unavailableHomeIds, setUnavailableHomeIds] = useState<Set<string>>(new Set());
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  useEffect(() => {
    loadHomes();
  }, []);

  const loadHomes = async () => {
    try {
      const { data: homesData, error: homesError } = await supabase
        .from('Home')
        .select('*')
        .eq('publishStatus', PublishStatus.APPROVED)
        .eq('addedCategory', true)
        .eq('addedLocation', true)
        .eq('addedDescription', true)
        .order('createdAt', { ascending: false });

      if (homesError) {
        console.error('Error cargando propiedades en Home:', homesError);
        setHomes([]);
        return;
      }

      setHomes(homesData || []);
    } catch (error) {
      console.error('Error inesperado cargando propiedades en Home:', error);
      setHomes([]);
    } finally {
      setLoadingHomes(false);
    }
  };

  const canOpenDetail =
    navigation?.getState?.()?.routeNames?.includes('HomeDetail') || false;

  const locationOptions = useMemo(() => {
    const values = homes
      .map((home) => [home.municipality, home.country].filter(Boolean).join(', '))
      .filter(Boolean);
    return Array.from(new Set(values));
  }, [homes]);

  const filteredLocationOptions = useMemo(() => {
    if (!locationQuery.trim()) return locationOptions;
    return locationOptions.filter((location) =>
      location.toLowerCase().includes(locationQuery.toLowerCase())
    );
  }, [locationOptions, locationQuery]);

  const dateOptions = useMemo(() => {
    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);

    return Array.from({ length: 45 }, (_, index) => {
      const nextDate = new Date(baseDate);
      nextDate.setDate(baseDate.getDate() + index);
      return nextDate;
    });
  }, []);

  const checkoutOptions = useMemo(() => {
    if (!checkInDate) return dateOptions;
    return dateOptions.filter((option) => option >= checkInDate);
  }, [dateOptions, checkInDate]);

  useEffect(() => {
    const loadUnavailableHomes = async () => {
      if (!checkInDate || !checkOutDate) {
        setUnavailableHomeIds(new Set());
        return;
      }

      setLoadingAvailability(true);

      try {
        const start = new Date(checkInDate);
        start.setHours(0, 0, 0, 0);

        const end = new Date(checkOutDate);
        end.setHours(23, 59, 59, 999);

        const { data, error } = await supabase
          .from('Reservation')
          .select('homeId')
          .in('status', ['PENDING', 'CONFIRMED'])
          .lte('startDate', end.toISOString())
          .gte('endDate', start.toISOString());

        if (error) {
          console.error('Error cargando disponibilidad:', error);
          setUnavailableHomeIds(new Set());
          return;
        }

        const ids = new Set<string>(
          (data || [])
            .map((row: { homeId?: string | null }) => row.homeId)
            .filter((homeId): homeId is string => Boolean(homeId))
        );

        setUnavailableHomeIds(ids);
      } catch (error) {
        console.error('Error validando disponibilidad:', error);
        setUnavailableHomeIds(new Set());
      } finally {
        setLoadingAvailability(false);
      }
    };

    loadUnavailableHomes();
  }, [checkInDate, checkOutDate]);

  const toCount = (value?: string | null) => {
    const parsed = Number(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const filteredHomes = useMemo(() => {
    const normalizedLocation = searchLocation.trim().toLowerCase();

    return homes.filter((home) => {
      if (normalizedLocation) {
        const locationValue = [home.municipality, home.country, home.exactAddress]
          .filter(Boolean)
          .join(', ')
          .toLowerCase();

        if (!locationValue.includes(normalizedLocation)) {
          return false;
        }
      }

      const homeGuests = toCount(home.guests);
      const homeBedrooms = toCount(home.bedrooms);
      const homeBathrooms = toCount(home.bathrooms);

      if (guests > 1 && homeGuests < guests) {
        return false;
      }

      if (bedrooms > 0 && homeBedrooms < bedrooms) {
        return false;
      }

      if (bathrooms > 0 && homeBathrooms < bathrooms) {
        return false;
      }

      if (checkInDate && checkOutDate && unavailableHomeIds.has(home.id)) {
        return false;
      }

      return true;
    });
  }, [
    homes,
    searchLocation,
    guests,
    bedrooms,
    bathrooms,
    checkInDate,
    checkOutDate,
    unavailableHomeIds,
  ]);

  const isPrimaryButtonDisabled = useMemo(() => {
    if (searchStep === 0) return !searchLocation.trim();
    if (searchStep === 1) {
      return !checkInDate || !checkOutDate || checkOutDate < checkInDate;
    }
    return false;
  }, [searchStep, searchLocation, checkInDate, checkOutDate]);

  const formatDate = (date: Date | null) => {
    if (!date) return 'Sin fecha';
    return date.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
    });
  };

  const openSearchFlow = () => {
    setSearchStep(0);
    setShowSearchModal(true);
  };

  const closeSearchFlow = () => {
    setShowSearchModal(false);
    setLocationQuery('');
  };

  useFocusEffect(
    React.useCallback(() => {
      if (route?.params?.openSearchOnMount) {
        setSearchStep(0);
        setShowSearchModal(true);
      }
    }, [route?.params?.openSearchOnMount])
  );

  const clearSearchFilters = () => {
    setSearchLocation('');
    setCheckInDate(null);
    setCheckOutDate(null);
    setGuests(1);
    setBedrooms(0);
    setBathrooms(0);
    setLocationQuery('');
    setUnavailableHomeIds(new Set());
    setSearchStep(0);
  };

  const goBackStep = () => {
    if (searchStep === 0) {
      closeSearchFlow();
      return;
    }

    setSearchStep((prev) => (prev - 1) as SearchStep);
  };

  const goNextStep = () => {
    if (searchStep === 2) {
      closeSearchFlow();
      return;
    }

    setSearchStep((prev) => (prev + 1) as SearchStep);
  };

  const selectCheckInDate = (date: Date) => {
    setCheckInDate(date);
    if (checkOutDate && date > checkOutDate) {
      setCheckOutDate(null);
    }
  };

  const applyQuickRange = (type: 'today' | 'tomorrow' | 'weekend') => {
    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);

    if (type === 'today') {
      const checkOut = new Date(baseDate);
      checkOut.setDate(baseDate.getDate() + 1);
      setCheckInDate(baseDate);
      setCheckOutDate(checkOut);
      return;
    }

    if (type === 'tomorrow') {
      const checkIn = new Date(baseDate);
      checkIn.setDate(baseDate.getDate() + 1);
      const checkOut = new Date(checkIn);
      checkOut.setDate(checkIn.getDate() + 1);
      setCheckInDate(checkIn);
      setCheckOutDate(checkOut);
      return;
    }

    const saturday = new Date(baseDate);
    const dayOfWeek = saturday.getDay();
    const diffToSaturday = (6 - dayOfWeek + 7) % 7;
    saturday.setDate(baseDate.getDate() + diffToSaturday);
    const sunday = new Date(saturday);
    sunday.setDate(saturday.getDate() + 1);
    setCheckInDate(saturday);
    setCheckOutDate(sunday);
  };

  const adjustCounter = (
    value: number,
    setter: React.Dispatch<React.SetStateAction<number>>,
    direction: 'minus' | 'plus',
    min: number,
    max: number
  ) => {
    if (direction === 'minus') {
      setter(Math.max(min, value - 1));
      return;
    }

    setter(Math.min(max, value + 1));
  };

  const getCategoryBadgeColor = (categoryName: string | null | undefined) => {
    const category = categoryName?.toUpperCase() || '';
    if (category.includes('CASA')) return '#3b82f6';
    if (category.includes('APARTAMENTO')) return '#ef4444';
    if (category.includes('CABAÑA') || category.includes('CABANA')) return '#10b981';
    return '#8b5cf6';
  };

  const handleOpenHome = (homeId: string) => {
    if (!canOpenDetail) return;
    navigation.navigate('HomeDetail', { homeId });
  };

  const renderHomeCard = (home: Home) => {
    const imageUrl = getPublicImageUrl(home.photo);
    const hasError = imageErrors[home.id] || false;

    return (
      <TouchableOpacity
        key={home.id}
        style={styles.homeCard}
        activeOpacity={0.92}
        onPress={() => handleOpenHome(home.id)}
        disabled={!canOpenDetail}
      >
        <View style={styles.imageContainer}>
          {imageUrl && !hasError ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.homeImage}
              resizeMode="cover"
              onError={() => {
                setImageErrors((prev) => ({ ...prev, [home.id]: true }));
              }}
            />
          ) : (
            <View style={[styles.homeImage, styles.placeholderImage]}>
              <Feather name="home" size={40} color="#cbd5e1" />
              <Text style={styles.imageErrorText}>
                {hasError ? 'Error al cargar' : 'Sin imagen'}
              </Text>
            </View>
          )}

          {home.categoryName && (
            <View
              style={[
                styles.categoryBadge,
                { backgroundColor: getCategoryBadgeColor(home.categoryName) },
              ]}
            >
              <Text style={styles.categoryText}>{home.categoryName.toUpperCase()}</Text>
            </View>
          )}

          <View style={styles.favoriteBadge}>
            <Feather name="heart" size={16} color="#111827" />
          </View>
        </View>

        <View style={styles.homeInfo}>
          <Text style={styles.homeTitle} numberOfLines={2}>
            {home.title || 'Sin título'}
          </Text>

          <Text style={styles.locationText} numberOfLines={1}>
            {home.country || 'Sin país'}
            {home.municipality ? `, ${home.municipality}` : ''}
          </Text>

          <Text style={styles.detailsText}>
            {home.guests || '0'} huéspedes · {home.bedrooms || '0'} hab.
          </Text>

          <View style={styles.priceRow}>
            <Text style={styles.price}>${home.price || 0}</Text>
            <Text style={styles.priceLabel}> / noche por persona</Text>

            <TouchableOpacity
              style={[styles.detailsButton, !canOpenDetail && styles.detailsButtonDisabled]}
              onPress={() => handleOpenHome(home.id)}
              disabled={!canOpenDetail}
            >
              <Text style={styles.detailsButtonText}>Ver detalles</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderCounterRow = (
    label: string,
    value: number,
    onMinus: () => void,
    onPlus: () => void
  ) => {
    return (
      <View style={styles.counterRow}>
        <Text style={styles.counterLabel}>{label}</Text>

        <View style={styles.counterActions}>
          <TouchableOpacity style={styles.counterButton} onPress={onMinus}>
            <Feather name="minus" size={16} color="#334155" />
          </TouchableOpacity>

          <Text style={styles.counterValue}>{value}</Text>

          <TouchableOpacity style={styles.counterButton} onPress={onPlus}>
            <Feather name="plus" size={16} color="#334155" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderSearchStepContent = () => {
    if (searchStep === 0) {
      return (
        <View>
          <Text style={styles.stepTitle}>¿Dónde?</Text>

          <View style={styles.locationInputWrapper}>
            <Feather name="search" size={16} color="#94a3b8" />
            <TextInput
              style={styles.locationInput}
              placeholder="Busca destino"
              placeholderTextColor="#94a3b8"
              value={locationQuery}
              onChangeText={setLocationQuery}
            />
          </View>

          <ScrollView style={styles.locationList} keyboardShouldPersistTaps="handled">
            {filteredLocationOptions.map((location) => {
              const isSelected = searchLocation === location;
              return (
                <TouchableOpacity
                  key={location}
                  style={[styles.locationItem, isSelected && styles.locationItemSelected]}
                  onPress={() => setSearchLocation(location)}
                >
                  <Text style={[styles.locationItemText, isSelected && styles.locationItemTextSelected]}>
                    {location}
                  </Text>
                  {isSelected && <Feather name="check" size={16} color="#ea580c" />}
                </TouchableOpacity>
              );
            })}

            {filteredLocationOptions.length === 0 && (
              <Text style={styles.emptyLocationsText}>No hay ubicaciones para mostrar</Text>
            )}
          </ScrollView>
        </View>
      );
    }

    if (searchStep === 1) {
      return (
        <View>
          <Text style={styles.stepTitle}>¿Cuándo?</Text>

          <View style={styles.quickRangeRow}>
            <TouchableOpacity
              style={styles.quickRangeChip}
              onPress={() => applyQuickRange('today')}
            >
              <Text style={styles.quickRangeTitle}>Hoy</Text>
              <Text style={styles.quickRangeSubtitle}>{formatDate(new Date())}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickRangeChip}
              onPress={() => applyQuickRange('tomorrow')}
            >
              <Text style={styles.quickRangeTitle}>Mañana</Text>
              <Text style={styles.quickRangeSubtitle}>
                {formatDate(new Date(Date.now() + 24 * 60 * 60 * 1000))}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.quickRangeChip, styles.quickRangeChipWide]}
              onPress={() => applyQuickRange('weekend')}
            >
              <Text style={styles.quickRangeTitle}>Este fin de semana</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.dateSection}>
            <Text style={styles.dateSectionTitle}>Entrada</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {dateOptions.map((dateOption) => {
                const selected = checkInDate?.toDateString() === dateOption.toDateString();

                return (
                  <TouchableOpacity
                    key={`in-${dateOption.toISOString()}`}
                    style={[styles.dateChip, selected && styles.dateChipSelected]}
                    onPress={() => selectCheckInDate(dateOption)}
                  >
                    <Text style={[styles.dateChipText, selected && styles.dateChipTextSelected]}>
                      {formatDate(dateOption)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.dateSection}>
            <Text style={styles.dateSectionTitle}>Salida</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {checkoutOptions.map((dateOption) => {
                const selected = checkOutDate?.toDateString() === dateOption.toDateString();

                return (
                  <TouchableOpacity
                    key={`out-${dateOption.toISOString()}`}
                    style={[styles.dateChip, selected && styles.dateChipSelected]}
                    onPress={() => setCheckOutDate(dateOption)}
                  >
                    <Text style={[styles.dateChipText, selected && styles.dateChipTextSelected]}>
                      {formatDate(dateOption)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Seleccionado</Text>
            <Text style={styles.summaryValue}>
              {formatDate(checkInDate)} - {formatDate(checkOutDate)}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View>
        <Text style={styles.stepTitle}>¿Quién?</Text>

        <View style={styles.whoCard}>
          {renderCounterRow(
            'Personas',
            guests,
            () => adjustCounter(guests, setGuests, 'minus', 1, 20),
            () => adjustCounter(guests, setGuests, 'plus', 1, 20)
          )}

          {renderCounterRow(
            'Habitaciones',
            bedrooms,
            () => adjustCounter(bedrooms, setBedrooms, 'minus', 0, 20),
            () => adjustCounter(bedrooms, setBedrooms, 'plus', 0, 20)
          )}

          {renderCounterRow(
            'Baños',
            bathrooms,
            () => adjustCounter(bathrooms, setBathrooms, 'minus', 0, 20),
            () => adjustCounter(bathrooms, setBathrooms, 'plus', 0, 20)
          )}
        </View>
      </View>
    );
  };

  const hasSearchValues =
    !!searchLocation || !!checkInDate || !!checkOutDate || guests > 1 || bedrooms > 0 || bathrooms > 0;

  const searchTriggerText = hasSearchValues
    ? `${searchLocation || 'Destino'} · ${formatDate(checkInDate)} - ${formatDate(checkOutDate)}`
    : 'Empieza tu búsqueda';

  return (
    <>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../assets/zercalogo.webp')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        </View>
        <View style={styles.content}>
          <Text style={styles.title}>Bienvenido a Zerkka</Text>
          <Text style={styles.subtitle}>Descubre espacios únicos para hospedarte</Text>

          <TouchableOpacity
            style={styles.searchPlaceholder}
            activeOpacity={0.9}
            onPress={openSearchFlow}
          >
            <Feather name="search" size={18} color="#334155" />
            <Text style={[styles.searchPlaceholderText, hasSearchValues && styles.searchPlaceholderTextFilled]}>
              {searchTriggerText}
            </Text>
          </TouchableOpacity>

          <BannerCarousel />

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {hasSearchValues ? `Resultados (${filteredHomes.length})` : 'Alojamientos destacados'}
            </Text>
          </View>

          {loadingAvailability && checkInDate && checkOutDate && (
            <Text style={styles.filterInfoText}>Validando disponibilidad...</Text>
          )}

          {loadingHomes ? (
            <View style={styles.loadingHomesContainer}>
              <ActivityIndicator size="large" color="#ea580c" />
            </View>
          ) : filteredHomes.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="home" size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>
                {hasSearchValues
                  ? 'No hay propiedades que coincidan con tu búsqueda'
                  : 'No hay propiedades disponibles'}
              </Text>
            </View>
          ) : (
            filteredHomes.map((home) => renderHomeCard(home))
          )}
        </View>
      </ScrollView>

      <Modal
        visible={showSearchModal}
        animationType="slide"
        onRequestClose={closeSearchFlow}
      >
        <View style={styles.searchFlowContainer}>
          <View style={styles.searchFlowHeader}>
            <TouchableOpacity onPress={closeSearchFlow}>
              <Feather name="x" size={24} color="#1e293b" />
            </TouchableOpacity>
            <Text style={styles.searchFlowTitle}>Empieza tu búsqueda</Text>
            {hasSearchValues ? (
              <TouchableOpacity style={styles.headerClearButton} onPress={clearSearchFilters}>
                <Text style={styles.headerClearText}>Limpiar</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.headerSpacer} />
            )}
          </View>

          <View style={styles.stepTabsRow}>
            {STEP_LABELS.map((label, index) => {
              const isActive = searchStep === index;
              return (
                <TouchableOpacity
                  key={label}
                  style={[styles.stepTab, isActive && styles.stepTabActive]}
                  onPress={() => setSearchStep(index as SearchStep)}
                >
                  <Text style={[styles.stepTabText, isActive && styles.stepTabTextActive]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView
            style={styles.stepContent}
            contentContainerStyle={styles.stepContentContainer}
            keyboardShouldPersistTaps="handled"
          >
            {renderSearchStepContent()}
          </ScrollView>

          <View style={styles.searchFlowFooter}>
            <View style={styles.footerButtonsRow}>
              <TouchableOpacity style={styles.secondaryButton} onPress={goBackStep}>
                <Text style={styles.secondaryButtonText}>{searchStep === 0 ? 'Cerrar' : 'Atrás'}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  isPrimaryButtonDisabled && styles.primaryButtonDisabled,
                ]}
                onPress={goNextStep}
                disabled={isPrimaryButtonDisabled}
              >
                <Text style={styles.primaryButtonText}>
                  {searchStep === 2 ? 'Buscar' : 'Siguiente'}
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.clearFiltersButton} onPress={clearSearchFilters}>
              <Text style={styles.clearFiltersText}>Limpiar filtros</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    paddingTop: 16,
    paddingBottom: 16,
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
  },
  logo: {
    width: 150,
    height: 75,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748B',
    marginBottom: 16,
  },
  searchPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginBottom: 16,
  },
  searchPlaceholderText: {
    marginLeft: 10,
    fontSize: 16,
    color: '#64748b',
    flex: 1,
  },
  searchPlaceholderTextFilled: {
    color: '#0f172a',
  },
  sectionHeader: {
    marginTop: 10,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  filterInfoText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 10,
  },
  loadingHomesContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  homeCard: {
    backgroundColor: '#ffffff',
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 220,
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
    borderRadius: 999,
  },
  categoryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  favoriteBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  homeInfo: {
    padding: 14,
  },
  homeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  locationText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  detailsText: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 10,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  price: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#ea580c',
  },
  priceLabel: {
    fontSize: 14,
    color: '#334155',
    marginRight: 'auto',
  },
  detailsButton: {
    backgroundColor: '#e7f0ff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  detailsButtonDisabled: {
    opacity: 0.5,
  },
  detailsButtonText: {
    color: '#0a47ff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 36,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 10,
  },
  searchFlowContainer: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  searchFlowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  searchFlowTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  headerSpacer: {
    width: 24,
    height: 24,
  },
  headerClearButton: {
    minWidth: 56,
    alignItems: 'flex-end',
  },
  headerClearText: {
    fontSize: 14,
    color: '#111827',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  stepTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 8,
  },
  stepTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  stepTabActive: {
    borderBottomColor: '#0f172a',
  },
  stepTabText: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  stepTabTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  stepContent: {
    flex: 1,
  },
  stepContentContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  stepTitle: {
    fontSize: 38,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 16,
  },
  locationInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  locationInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#0f172a',
    paddingVertical: 0,
  },
  locationList: {
    marginTop: 14,
    maxHeight: 340,
  },
  locationItem: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationItemSelected: {
    borderColor: '#fb923c',
    backgroundColor: '#fff7ed',
  },
  locationItemText: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '500',
    flex: 1,
    marginRight: 8,
  },
  locationItemTextSelected: {
    color: '#9a3412',
    fontWeight: '700',
  },
  emptyLocationsText: {
    textAlign: 'center',
    color: '#94a3b8',
    marginTop: 16,
    fontSize: 14,
  },
  quickRangeRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  quickRangeChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginRight: 10,
    minWidth: 86,
  },
  quickRangeChipWide: {
    minWidth: 150,
    marginRight: 0,
  },
  quickRangeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  quickRangeSubtitle: {
    marginTop: 2,
    fontSize: 12,
    color: '#6b7280',
  },
  dateSection: {
    marginTop: 8,
  },
  dateSectionTitle: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '700',
    marginBottom: 8,
  },
  dateChip: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  dateChipSelected: {
    borderColor: '#ea580c',
    backgroundColor: '#fff7ed',
  },
  dateChipText: {
    color: '#111827',
    fontWeight: '500',
    fontSize: 13,
  },
  dateChipTextSelected: {
    color: '#9a3412',
    fontWeight: '700',
  },
  summaryCard: {
    marginTop: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '700',
  },
  whoCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  counterRow: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterLabel: {
    fontSize: 17,
    color: '#0f172a',
    fontWeight: '500',
  },
  counterActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  counterButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  counterValue: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 18,
    color: '#0f172a',
    fontWeight: '600',
    marginHorizontal: 10,
  },
  searchFlowFooter: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
  },
  footerButtonsRow: {
    flexDirection: 'row',
  },
  secondaryButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  secondaryButtonText: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '600',
  },
  primaryButton: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '700',
  },
  clearFiltersButton: {
    alignSelf: 'center',
    marginTop: 10,
    paddingVertical: 6,
  },
  clearFiltersText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
