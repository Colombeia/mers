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
  Linking,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import { BannerCarousel } from '../components/BannerCarousel';
import { useBanners } from '../lib/hooks/useBanners';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { Home, PublishStatus } from '../types';

interface HomeScreenProps {
  navigation?: any;
  route?: any;
}

type SearchStep = 0 | 1 | 2;

const STEP_LABELS = ['Dónde', 'Cuándo', 'Quién'];
const MEDIO1_TYPES = ['MEDIO1'] as const;
const MEDIO2_TYPES = ['MEDIO2'] as const;

const REGION_SECTIONS = [
  {
    key: 'centro',
    title: 'Región Centro',
    codes: ['CC', 'MI', 'AR', 'CA', 'VA', 'CO', 'GU'],
  },
  {
    key: 'oriente',
    title: 'Región Oriente',
    codes: ['AN', 'SU', 'MO', 'NE', 'BO', 'DA', 'AM'],
  },
  {
    key: 'occidente',
    title: 'Región Occidente',
    codes: ['ZU', 'TA', 'ME', 'TR', 'LA', 'YA', 'PO', 'BA', 'AP', 'FA'],
  },
] as const;

type RegionSectionKey = (typeof REGION_SECTIONS)[number]['key'];

const REGION_CODE_TO_SECTION: Record<string, RegionSectionKey> = REGION_SECTIONS.reduce(
  (acc, section) => {
    section.codes.forEach((code) => {
      acc[code] = section.key;
    });
    return acc;
  },
  {} as Record<string, RegionSectionKey>
);

const normalizeCountryCode = (value?: string | null) =>
  String(value ?? '').trim().toUpperCase();

const EARTH_RADIUS_KM = 6371;
const NEARBY_RADIUS_KM = 50;

const toRadians = (value: number) => (value * Math.PI) / 180;

const calculateDistanceInKm = (
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
) => {
  const dLat = toRadians(toLat - fromLat);
  const dLng = toRadians(toLng - fromLng);
  const lat1 = toRadians(fromLat);
  const lat2 = toRadians(toLat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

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
  const [useNearbySearch, setUseNearbySearch] = useState(false);
  const [requestingNearbyLocation, setRequestingNearbyLocation] = useState(false);
  const [nearbyLocationError, setNearbyLocationError] = useState('');
  const [showMapModal, setShowMapModal] = useState(false);
  const [userCoordinates, setUserCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const { banners: medio1Banners } = useBanners(MEDIO1_TYPES);
  const { banners: medio2Banners } = useBanners(MEDIO2_TYPES);
  const [middleBannerAspectRatios, setMiddleBannerAspectRatios] = useState<Record<string, number>>({});

  const middleBanners = useMemo(() => {
    const uniqueById = new Map<string, (typeof medio1Banners)[number]>();

    [...medio1Banners, ...medio2Banners].forEach((banner) => {
      if (!uniqueById.has(banner.id)) {
        uniqueById.set(banner.id, banner);
      }
    });

    return Array.from(uniqueById.values());
  }, [medio1Banners, medio2Banners]);

  useEffect(() => {
    middleBanners.forEach((banner) => {
      if (!banner.imageUrl) return;

      Image.getSize(
        banner.imageUrl,
        (width, height) => {
          if (!width || !height) return;

          const ratio = width / height;
          setMiddleBannerAspectRatios((prev) => {
            if (prev[banner.id]) return prev;
            return { ...prev, [banner.id]: ratio };
          });
        },
        () => {
          setMiddleBannerAspectRatios((prev) => {
            if (prev[banner.id]) return prev;
            return { ...prev, [banner.id]: 5.2 };
          });
        }
      );
    });
  }, [middleBanners]);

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

  const requestNearbyLocation = async () => {
    setRequestingNearbyLocation(true);
    setNearbyLocationError('');

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        setUseNearbySearch(false);
        setUserCoordinates(null);
        setNearbyLocationError('Debes habilitar permiso de ubicación para usar Cerca de Mi.');
        return;
      }

      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setUserCoordinates({
        latitude: currentPosition.coords.latitude,
        longitude: currentPosition.coords.longitude,
      });
      setUseNearbySearch(true);
      setSearchLocation('');
      setLocationQuery('');
    } catch (error) {
      console.error('Error obteniendo ubicación cercana:', error);
      setUseNearbySearch(false);
      setUserCoordinates(null);
      setNearbyLocationError('No pudimos detectar tu ubicación actual. Intenta de nuevo.');
    } finally {
      setRequestingNearbyLocation(false);
    }
  };

  const filteredHomes = useMemo(() => {
    const normalizedLocation = searchLocation.trim().toLowerCase();

    const homesByDistance =
      useNearbySearch && userCoordinates
        ? homes
            .map((home) => {
              if (typeof home.lat !== 'number' || typeof home.lng !== 'number') {
                return null;
              }

              return {
                home,
                distanceKm: calculateDistanceInKm(
                  userCoordinates.latitude,
                  userCoordinates.longitude,
                  home.lat,
                  home.lng
                ),
              };
            })
            .filter(
              (
                entry
              ): entry is {
                home: Home;
                distanceKm: number;
              } => Boolean(entry)
            )
            .sort((a, b) => a.distanceKm - b.distanceKm)
        : [];

    const nearbyHomes = homesByDistance
      .filter((entry) => entry.distanceKm <= NEARBY_RADIUS_KM)
      .map((entry) => entry.home);

    const fallbackNearestHomes = homesByDistance.slice(0, 9).map((entry) => entry.home);

    const baseHomes = useNearbySearch
      ? nearbyHomes.length > 0
        ? nearbyHomes
        : fallbackNearestHomes
      : homes;

    return baseHomes.filter((home) => {
      if (!useNearbySearch && normalizedLocation) {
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
    useNearbySearch,
    userCoordinates,
    searchLocation,
    guests,
    bedrooms,
    bathrooms,
    checkInDate,
    checkOutDate,
    unavailableHomeIds,
  ]);

  const homesByRegion = useMemo(() => {
    const byRegion: Record<RegionSectionKey, Home[]> = {
      centro: [],
      oriente: [],
      occidente: [],
    };
    const otherHomes: Home[] = [];

    filteredHomes.forEach((home) => {
      const code = normalizeCountryCode(home.country);
      const regionKey = REGION_CODE_TO_SECTION[code];

      if (regionKey) {
        if (byRegion[regionKey].length < 9) {
          byRegion[regionKey].push(home);
        }
        return;
      }

      if (otherHomes.length < 9) {
        otherHomes.push(home);
      }
    });

    return { byRegion, otherHomes };
  }, [filteredHomes]);

  const isPrimaryButtonDisabled = useMemo(() => {
    if (searchStep === 0) return !searchLocation.trim() && !useNearbySearch;
    if (searchStep === 1) {
      return !checkInDate || !checkOutDate || checkOutDate < checkInDate;
    }
    return false;
  }, [searchStep, searchLocation, useNearbySearch, checkInDate, checkOutDate]);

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
    setUseNearbySearch(false);
    setNearbyLocationError('');
    setUserCoordinates(null);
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

  const normalizeExternalUrl = (rawUrl: string): string | null => {
    const trimmed = rawUrl?.trim().replace(/^['\"]|['\"]$/g, '');
    if (!trimmed) return null;

    const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed);
    const withScheme = hasScheme ? trimmed : `https://${trimmed}`;

    try {
      return encodeURI(withScheme);
    } catch {
      return withScheme;
    }
  };

  const handleOpenBannerUrl = async (rawUrl: string) => {
    const normalizedUrl = normalizeExternalUrl(rawUrl);
    if (!normalizedUrl) return;

    try {
      const canOpen = await Linking.canOpenURL(normalizedUrl);
      if (!canOpen) {
        console.warn('URL no soportada para banner:', normalizedUrl);
        return;
      }

      await Linking.openURL(normalizedUrl);
    } catch (error) {
      console.warn('Error abriendo URL de banner:', error);
    }
  };

  const renderHomeCard = (home: Home, layout: 'vertical' | 'horizontal' = 'vertical') => {
    const isHorizontal = layout === 'horizontal';
    const imageUrl = getPublicImageUrl(home.photo);
    const hasError = imageErrors[home.id] || false;

    return (
      <TouchableOpacity
        key={home.id}
        style={[
          styles.homeCard,
          isHorizontal ? styles.homeCardHorizontal : styles.homeCardVertical,
        ]}
        activeOpacity={0.92}
        onPress={() => handleOpenHome(home.id)}
        disabled={!canOpenDetail}
      >
        <View
          style={[
            styles.imageContainer,
            isHorizontal ? styles.imageContainerHorizontal : styles.imageContainerVertical,
          ]}
        >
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

  const renderMiddleBanner = (banner: (typeof medio1Banners)[number] | null) => {
    if (!banner) return null;

    const hasUrl = !!banner.url?.trim();
    const aspectRatio = middleBannerAspectRatios[banner.id] || 5.2;

    return (
      <TouchableOpacity
        key={banner.id}
        style={styles.middleBannerTouchable}
        activeOpacity={0.9}
        onPress={() => {
          if (hasUrl) {
            handleOpenBannerUrl(banner.url);
          }
        }}
        disabled={!hasUrl}
      >
        <Image
          source={{ uri: banner.imageUrl }}
          style={[styles.middleBannerImage, { aspectRatio }]}
          resizeMode="contain"
        />
      </TouchableOpacity>
    );
  };

  const renderRegionSection = (title: string, regionHomes: Home[]) => {
    if (regionHomes.length === 0) return null;

    return (
      <View key={title} style={styles.regionSection}>
        <View style={styles.regionHeader}>
          <Text style={styles.regionTitle}>{title}</Text>
          <Feather name="chevron-right" size={24} color="#0f172a" />
        </View>

        <View style={styles.regionListWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.regionListContent}
          >
            {regionHomes.map((home) => renderHomeCard(home, 'horizontal'))}
          </ScrollView>

          <View pointerEvents="none" style={styles.regionListArrowHint}>
            <Feather name="chevron-right" size={18} color="#475569" />
          </View>
        </View>
      </View>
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

          <TouchableOpacity
            style={[
              styles.nearbyButton,
              useNearbySearch && styles.nearbyButtonActive,
              requestingNearbyLocation && styles.nearbyButtonDisabled,
            ]}
            onPress={requestNearbyLocation}
            disabled={requestingNearbyLocation}
          >
            <Feather
              name={requestingNearbyLocation ? 'loader' : 'navigation'}
              size={16}
              color={useNearbySearch ? '#9a3412' : '#334155'}
            />
            <Text style={[styles.nearbyButtonText, useNearbySearch && styles.nearbyButtonTextActive]}>
              {requestingNearbyLocation ? 'Detectando ubicación...' : 'Cerca de Mi'}
            </Text>
            {useNearbySearch && !requestingNearbyLocation && (
              <Feather name="check" size={16} color="#ea580c" />
            )}
          </TouchableOpacity>

          {nearbyLocationError ? (
            <Text style={styles.nearbyErrorText}>{nearbyLocationError}</Text>
          ) : useNearbySearch ? (
            <Text style={styles.nearbyHelperText}>
              Mostrando alojamientos cercanos detectados por GPS.
            </Text>
          ) : null}

          <ScrollView style={styles.locationList} keyboardShouldPersistTaps="handled">
            {filteredLocationOptions.map((location) => {
              const isSelected = !useNearbySearch && searchLocation === location;
              return (
                <TouchableOpacity
                  key={location}
                  style={[styles.locationItem, isSelected && styles.locationItemSelected]}
                  onPress={() => {
                    setUseNearbySearch(false);
                    setNearbyLocationError('');
                    setSearchLocation(location);
                  }}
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
    useNearbySearch ||
    !!searchLocation ||
    !!checkInDate ||
    !!checkOutDate ||
    guests > 1 ||
    bedrooms > 0 ||
    bathrooms > 0;

  const searchTriggerText = hasSearchValues
    ? `${useNearbySearch ? 'Cerca de Mi' : searchLocation || 'Destino'} · ${formatDate(checkInDate)} - ${formatDate(checkOutDate)}`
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
              {hasSearchValues ? `Resultados (${filteredHomes.length})` : 'Alojamientos por región'}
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
          ) : hasSearchValues ? (
            <>
              {filteredHomes.map((home) => renderHomeCard(home, 'vertical'))}
            </>
          ) : (
            <>
              {renderRegionSection('Región Centro', homesByRegion.byRegion.centro)}
              {renderMiddleBanner(medio1Banners[0] ?? null)}

              {renderRegionSection('Región Oriente', homesByRegion.byRegion.oriente)}
              {renderMiddleBanner(medio2Banners[0] ?? null)}

              {renderRegionSection('Región Occidente', homesByRegion.byRegion.occidente)}
              {renderRegionSection('Otras Regiones', homesByRegion.otherHomes)}
            </>
          )}
        </View>
      </ScrollView>

      {/* Botón flotante "Mapa" estilo Airbnb — solo cuando hay resultados de búsqueda */}
      {hasSearchValues && filteredHomes.length > 0 && (
        <TouchableOpacity
          style={styles.floatingMapButton}
          activeOpacity={0.85}
          onPress={() => setShowMapModal(true)}
        >
          <Text style={styles.floatingMapButtonText}>Mapa</Text>
          <Feather name="map" size={16} color="#ffffff" />
        </TouchableOpacity>
      )}

      {/* Modal fullscreen de mapa con resultados filtrados */}
      <Modal
        visible={showMapModal}
        animationType="slide"
        onRequestClose={() => setShowMapModal(false)}
      >
        <View style={styles.mapModalContainer}>
          <View style={styles.mapModalHeader}>
            <TouchableOpacity onPress={() => setShowMapModal(false)}>
              <Feather name="x" size={24} color="#1e293b" />
            </TouchableOpacity>
            <Text style={styles.mapModalTitle}>{filteredHomes.length} alojamientos</Text>
            <View style={{ width: 24 }} />
          </View>
          <MapView
            style={{ flex: 1 }}
            provider={PROVIDER_DEFAULT}
            mapType={Platform.OS === 'android' ? 'none' : 'standard'}
            initialRegion={{
              latitude: filteredHomes.find((h) => typeof h.lat === 'number')?.lat ?? 10.488,
              longitude: filteredHomes.find((h) => typeof h.lng === 'number')?.lng ?? -66.879,
              latitudeDelta: 1.2,
              longitudeDelta: 1.2,
            }}
          >
            <UrlTile
              urlTemplate="https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"
              maximumZ={19}
              flipY={false}
            />
            {filteredHomes
              .filter((h) => typeof h.lat === 'number' && typeof h.lng === 'number')
              .map((home) => (
                <Marker
                  key={home.id}
                  coordinate={{ latitude: home.lat!, longitude: home.lng! }}
                  onPress={() => handleOpenHome(home.id)}
                  tracksViewChanges={false}
                >
                  <View style={styles.customMarker}>
                    <Text style={styles.customMarkerText}>${home.price || 0}</Text>
                  </View>
                </Marker>
              ))}
          </MapView>
        </View>
      </Modal>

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
  regionSection: {
    marginBottom: 20,
  },
  regionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  regionTitle: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
    color: '#111827',
  },
  regionListWrapper: {
    position: 'relative',
  },
  regionListContent: {
    paddingRight: 20,
  },
  regionListArrowHint: {
    position: 'absolute',
    right: 0,
    top: '45%',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  middleBannerTouchable: {
    width: '100%',
    alignSelf: 'stretch',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 24,
  },
  middleBannerImage: {
    width: '100%',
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
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  homeCardVertical: {
    marginBottom: 16,
  },
  homeCardHorizontal: {
    width: 280,
    marginRight: 12,
    marginBottom: 4,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
  },
  imageContainerVertical: {
    height: 220,
  },
  imageContainerHorizontal: {
    height: 170,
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
    fontSize: 20,
    lineHeight: 28,
    fontWeight: '700',
    color: '#111827',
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
  nearbyButton: {
    marginTop: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nearbyButtonActive: {
    borderColor: '#fdba74',
    backgroundColor: '#fff7ed',
  },
  nearbyButtonDisabled: {
    opacity: 0.7,
  },
  nearbyButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
    flex: 1,
  },
  nearbyButtonTextActive: {
    color: '#9a3412',
  },
  nearbyHelperText: {
    marginTop: 8,
    marginBottom: 2,
    fontSize: 13,
    color: '#475569',
  },
  nearbyErrorText: {
    marginTop: 8,
    marginBottom: 2,
    fontSize: 13,
    color: '#dc2626',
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
  floatingMapButton: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  floatingMapButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  mapModalContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  mapModalHeader: {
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
  mapModalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  customMarker: {
    backgroundColor: '#ea580c',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 5,
  },
  customMarkerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
