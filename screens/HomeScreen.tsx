import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Linking,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { BannerCarousel } from '../components/BannerCarousel';
import OsmLeafletMap, { OsmLeafletMarker } from '../components/OsmLeafletMap';
import { useBanners } from '../lib/hooks/useBanners';
import {
  categoryNamesMatch,
  getPrimaryCategoryName,
  toCategoryNames,
} from '../lib/homeCategories';
import { getHomeLatitude, getHomeLongitude } from '../lib/homeRecord';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { fetchHomeReviews } from '../lib/mobileApi';
import { Home, PublishStatus, User } from '../types';

interface HomeScreenProps {
  navigation?: any;
  route?: any;
}

interface PropertyCategory {
  id: string | number;
  name: string;
  icon?: string | null;
}

interface SearchModalRegion {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

interface HomeWithCoordinates {
  home: Home;
  latitude: number;
  longitude: number;
}

type SearchStep = 1 | 2 | 3;

const MEDIO1_TYPES = ['MEDIO1'] as const;
const MEDIO2_TYPES = ['MEDIO2'] as const;
const WEEK_DAYS = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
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
  String(value ?? '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

const DEFAULT_VENEZUELA_REGION: SearchModalRegion = {
  latitude: 8.2,
  longitude: -66.6,
  latitudeDelta: 8,
  longitudeDelta: 8,
};

const CATEGORY_ICON_ALIASES: Record<string, string> = {
  home: 'home',
  apartment: 'apartment',
  bed: 'bed',
  cabin: 'cabin',
  glamping: 'camping',
  'country-house': 'home-work',
  countryhouse: 'home-work',
  'full-house': 'house',
  fullhouse: 'house',
  'tiny-house': 'cottage',
  tinyhouse: 'cottage',
  beach: 'beach-access',
  luxury: 'auto-awesome',
  view: 'visibility',
  star: 'star',
};

const MATERIAL_ICON_GLYPH_MAP =
  ((MaterialIcons as unknown as { glyphMap?: Record<string, number> }).glyphMap as
    | Record<string, number>
    | undefined) || {};

const normalizeCategoryIconKey = (value?: string | null) =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-');

const resolveCategoryIconName = (value?: string | null) => {
  const normalizedKey = normalizeCategoryIconKey(value);
  if (!normalizedKey) return 'category';

  const alias = CATEGORY_ICON_ALIASES[normalizedKey] || normalizedKey;
  if (Object.prototype.hasOwnProperty.call(MATERIAL_ICON_GLYPH_MAP, alias)) {
    return alias;
  }

  return 'category';
};

const toCoordinateNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

const toRadians = (value: number) => (value * Math.PI) / 180;

const distanceInKm = (
  fromLatitude: number,
  fromLongitude: number,
  toLatitude: number,
  toLongitude: number
) => {
  const earthRadiusKm = 6371;
  const deltaLat = toRadians(toLatitude - fromLatitude);
  const deltaLng = toRadians(toLongitude - fromLongitude);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(toRadians(fromLatitude)) *
      Math.cos(toRadians(toLatitude)) *
      Math.sin(deltaLng / 2) *
      Math.sin(deltaLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
};

const getFallbackOffsetByIndex = (index: number) => {
  const pattern = [
    { lat: 0, lng: 0 },
    { lat: 0.06, lng: 0.04 },
    { lat: -0.05, lng: 0.05 },
    { lat: 0.04, lng: -0.06 },
    { lat: -0.06, lng: -0.03 },
    { lat: 0.08, lng: -0.01 },
    { lat: -0.02, lng: 0.08 },
  ];

  return pattern[index % pattern.length];
};

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const formatDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const formatSearchDate = (date: Date | null) => {
  if (!date) return 'Seleccionar';

  return date.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const calculateNights = (startDate: Date | null, endDate: Date | null) => {
  if (!startDate || !endDate) return 0;

  const start = startOfDay(startDate).getTime();
  const end = startOfDay(endDate).getTime();

  if (end <= start) return 0;
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
};

const deltaToZoom = (delta: number) => {
  const safeDelta = Math.max(delta, 0.0001);
  const estimated = Math.round(Math.log2(360 / safeDelta));
  return Math.min(18, Math.max(4, estimated));
};

const STATE_METADATA: Record<
  string,
  { label: string; latitude: number; longitude: number }
> = {
  AM: { label: 'Amazonas', latitude: 5.6605, longitude: -67.5836 },
  AN: { label: 'Anzoategui', latitude: 10.1333, longitude: -64.6833 },
  AP: { label: 'Apure', latitude: 7.894, longitude: -67.4725 },
  AR: { label: 'Aragua', latitude: 10.2469, longitude: -67.5958 },
  BA: { label: 'Barinas', latitude: 8.6226, longitude: -70.2075 },
  BO: { label: 'Bolivar', latitude: 8.1222, longitude: -63.5497 },
  CA: { label: 'Carabobo', latitude: 10.162, longitude: -68.0077 },
  CC: { label: 'Caracas', latitude: 10.488, longitude: -66.879 },
  CO: { label: 'Cojedes', latitude: 9.6222, longitude: -68.835 },
  DA: { label: 'Delta Amacuro', latitude: 8.8833, longitude: -61.8333 },
  FA: { label: 'Falcon', latitude: 11.4045, longitude: -69.6734 },
  GU: { label: 'Guarico', latitude: 9.9037, longitude: -67.3543 },
  LA: { label: 'Lara', latitude: 10.0678, longitude: -69.3467 },
  ME: { label: 'Merida', latitude: 8.5897, longitude: -71.1449 },
  MI: { label: 'Miranda', latitude: 10.276, longitude: -66.605 },
  MO: { label: 'Monagas', latitude: 9.7489, longitude: -63.1767 },
  NE: { label: 'Nueva Esparta', latitude: 11.0289, longitude: -63.8628 },
  PO: { label: 'Portuguesa', latitude: 9.5545, longitude: -69.1956 },
  SU: { label: 'Sucre', latitude: 10.456, longitude: -64.1675 },
  TA: { label: 'Tachira', latitude: 7.7669, longitude: -72.225 },
  TR: { label: 'Trujillo', latitude: 9.37, longitude: -70.4347 },
  VA: { label: 'La Guaira', latitude: 10.6003, longitude: -66.9336 },
  YA: { label: 'Yaracuy', latitude: 10.3399, longitude: -68.7447 },
  ZU: { label: 'Zulia', latitude: 10.6317, longitude: -71.6406 },
};

const STATE_LABEL_TO_CODE = Object.entries(STATE_METADATA).reduce(
  (acc, [code, meta]) => {
    acc[normalizeCountryCode(meta.label)] = code;
    return acc;
  },
  {} as Record<string, string>
);

const STATE_ALIASES: Record<string, string> = {
  'DISTRITO CAPITAL': 'CC',
};

const toStateKey = (value?: string | null) => {
  const token = normalizeCountryCode(value);
  if (!token) return '';

  if (STATE_METADATA[token]) return token;
  if (STATE_ALIASES[token]) return STATE_ALIASES[token];
  if (STATE_LABEL_TO_CODE[token]) return STATE_LABEL_TO_CODE[token];

  return token;
};

const toTitleCase = (value: string) =>
  value
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');


const getStateLabel = (value?: string | null) => {
  const key = toStateKey(value);
  if (!key) return '';

  return STATE_METADATA[key]?.label || toTitleCase(key.replace(/[_-]+/g, ' '));
};

export default function HomeScreen({ navigation, route }: HomeScreenProps) {
  const [categories, setCategories] = useState<PropertyCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [homes, setHomes] = useState<Home[]>([]);
  const [homesLoadError, setHomesLoadError] = useState<string | null>(null);
  const [loadingHomes, setLoadingHomes] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [homeRatings, setHomeRatings] = useState<Record<string, number>>({});
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [searchStep, setSearchStep] = useState<SearchStep>(1);

  const [selectedStateFilter, setSelectedStateFilter] = useState<string | null>(null);
  const [nearMeEnabled, setNearMeEnabled] = useState(false);
  const [selectedStartDate, setSelectedStartDate] = useState<Date | null>(null);
  const [selectedEndDate, setSelectedEndDate] = useState<Date | null>(null);
  const [selectedGuestsCount, setSelectedGuestsCount] = useState(1);
  const [selectedRoomsCount, setSelectedRoomsCount] = useState(1);
  const [selectedBathroomsCount, setSelectedBathroomsCount] = useState(1);

  const [draftStateFilter, setDraftStateFilter] = useState<string | null>(null);
  const [draftNearMeEnabled, setDraftNearMeEnabled] = useState(false);
  const [draftStartDate, setDraftStartDate] = useState<Date | null>(null);
  const [draftEndDate, setDraftEndDate] = useState<Date | null>(null);
  const [draftGuestsCount, setDraftGuestsCount] = useState(1);
  const [draftRoomsCount, setDraftRoomsCount] = useState(1);
  const [draftBathroomsCount, setDraftBathroomsCount] = useState(1);
  const [calendarMonth, setCalendarMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [selectedMapPreviewHomeId, setSelectedMapPreviewHomeId] = useState<string | null>(null);
  const bcvRate = useBcvRate();

  const resetHomeToken = route?.params?.resetHomeToken;
  const openSearchToken = route?.params?.openSearchToken;

  const openSearchModalFromCurrentFilters = () => {
    setSearchStep(1);
    setDraftStateFilter(selectedStateFilter);
    setDraftNearMeEnabled(nearMeEnabled);
    setDraftStartDate(selectedStartDate);
    setDraftEndDate(selectedEndDate);
    setDraftGuestsCount(selectedGuestsCount);
    setDraftRoomsCount(selectedRoomsCount);
    setDraftBathroomsCount(selectedBathroomsCount);

    if (selectedStartDate) {
      setCalendarMonth(new Date(selectedStartDate.getFullYear(), selectedStartDate.getMonth(), 1));
    } else {
      const now = new Date();
      setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    }

    setSearchModalVisible(true);
  };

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
    loadCategories();
  }, []);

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
    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadFavorites();
      loadRatingsForHomes(homes);
    }
  }, [currentUser]);

  useEffect(() => {
    if (homes.length > 0) {
      loadRatingsForHomes(homes);
    }
  }, [homes]);

  useEffect(() => {
    loadHomes(selectedCategory);
  }, [selectedCategory]);

  const loadCurrentUser = async () => {
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user?.id) {
        return;
      }

      const { data: userProfile, error } = await supabase
        .from('User')
        .select('*')
        .eq('id', authData.user.id)
        .maybeSingle();

      if (error) {
        console.warn('Error cargando usuario actual en Home:', error);
        return;
      }

      if (userProfile) {
        setCurrentUser(userProfile as User);
      }
    } catch (error) {
      console.warn('Error inesperado cargando usuario actual en Home:', error);
    }
  };

  const loadFavorites = async () => {
    if (!currentUser) return;
    try {
      const { data, error } = await supabase
        .from('Favorite')
        .select('homeId')
        .eq('userId', currentUser.id);

      if (!error && data) {
        setFavoriteIds(new Set(data.map((f: any) => f.homeId).filter(Boolean)));
      }
    } catch (error) {
      console.warn('Error cargando favoritos:', error);
    }
  };

  const loadRatingsForHomes = async (homesData: Home[]) => {
    const ratings: Record<string, number> = {};
    for (const home of homesData) {
      try {
        const stats = await fetchHomeReviews(home.id);
        if (stats.reviewCount > 0) {
          ratings[home.id] = stats.avgRating;
        }
      } catch (error) {
        // Silenciosos los errores
      }
    }
    setHomeRatings(ratings);
  };

  const handleToggleFavorite = async (homeId: string, e: any) => {
    e?.stopPropagation?.();
    
    if (!currentUser) {
      Alert.alert('Inicia sesión', 'Debes iniciar sesión para agregar favoritos');
      return;
    }

    const isFavorite = favoriteIds.has(homeId);

    try {
      if (isFavorite) {
        await supabase
          .from('Favorite')
          .delete()
          .eq('homeId', homeId)
          .eq('userId', currentUser.id);
        setFavoriteIds(prev => {
          const newSet = new Set(prev);
          newSet.delete(homeId);
          return newSet;
        });
      } else {
        const generateUuid = () =>
          'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
            const random = Math.floor(Math.random() * 16);
            const value = char === 'x' ? random : (random & 0x3) | 0x8;
            return value.toString(16);
          });
        
        await supabase
          .from('Favorite')
          .insert({ id: generateUuid(), homeId, userId: currentUser.id });
        setFavoriteIds(prev => new Set([...prev, homeId]));
      }
    } catch (error) {
      console.error('Error toggleando favorito:', error);
      Alert.alert('Error', 'No se pudo actualizar el favorito');
    }
  };

  const buildHomesQuery = () =>
    supabase
      .from('Home')
      .select('*')
      .in('publishStatus', [PublishStatus.APPROVED])
      .eq('addedCategory', true)
      .eq('addedLocation', true)
      .eq('addedDescription', true)
      .order('createdAt', { ascending: false });

  const filterHomesBySelectedCategory = (homesData: Home[], category: string): Home[] =>
    homesData.filter((home) => categoryNamesMatch(home.categoryName, category));

  const buildCategoryOptionsFromHomes = (homesData: Home[]): PropertyCategory[] => {
    const categoryByKey = new Map<string, string>();

    homesData.forEach((home) => {
      toCategoryNames(home.categoryName).forEach((categoryName) => {
        const trimmed = categoryName.trim();
        if (!trimmed) return;

        const normalizedKey = trimmed.toLowerCase();
        if (!categoryByKey.has(normalizedKey)) {
          categoryByKey.set(normalizedKey, trimmed);
        }
      });
    });

    return Array.from(categoryByKey.entries())
      .map(([key, name]) => ({
        id: `home-${key}`,
        name,
        icon: null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  };

  const handleHomesLoadError = (error: unknown) => {
    const errorCode = String((error as any)?.code || '');
    const errorMessage = String((error as any)?.message || '').toLowerCase();

    const isPublicPermissionError =
      errorCode === '42501' &&
      (errorMessage.includes('schema public') ||
        errorMessage.includes('permission denied for table') ||
        errorMessage.includes('permission denied for relation'));

    if (isPublicPermissionError) {
      setHomesLoadError(
        'Faltan permisos en Supabase para el esquema public. Ejecuta el script fix-public-schema-permissions.sql en SQL Editor.'
      );
      console.error('Error cargando propiedades en Home (permisos public):', error);
      return;
    }

    setHomesLoadError('No se pudieron cargar los alojamientos. Intenta de nuevo en unos segundos.');
    console.error('Error cargando propiedades en Home:', error);
  };

  const loadHomes = async (category: string | null = selectedCategory) => {
    setLoadingHomes(true);
    setHomesLoadError(null);

    try {
      if (category) {
        const { data: arrayFilteredHomes, error: arrayFilterError } = await buildHomesQuery().contains(
          'categoryName',
          [category]
        );

        if (!arrayFilterError && (arrayFilteredHomes || []).length > 0) {
          setHomes((arrayFilteredHomes || []) as Home[]);
          return;
        }

        if (arrayFilterError) {
          if (String((arrayFilterError as any)?.code || '') === '42501') {
            handleHomesLoadError(arrayFilterError);
            setHomes([]);
            return;
          }

          console.warn(
            'Filtro por arreglo categoryName falló. Intentando filtro legado:',
            arrayFilterError
          );
        }

        const { data: legacyFilteredHomes, error: legacyFilterError } = await buildHomesQuery().eq(
          'categoryName',
          category
        );

        if (!legacyFilterError && (legacyFilteredHomes || []).length > 0) {
          setHomes((legacyFilteredHomes || []) as Home[]);
          return;
        }

        if (legacyFilterError) {
          if (String((legacyFilterError as any)?.code || '') === '42501') {
            handleHomesLoadError(legacyFilterError);
            setHomes([]);
            return;
          }

          console.warn(
            'Filtro legado por categoryName falló. Intentando fallback local:',
            legacyFilterError
          );
        }

        const { data: allHomesData, error: allHomesError } = await buildHomesQuery();
        if (allHomesError) {
          handleHomesLoadError(allHomesError);
          setHomes([]);
          return;
        }

        const locallyFilteredHomes = filterHomesBySelectedCategory(
          (allHomesData || []) as Home[],
          category
        );

        setHomes(locallyFilteredHomes);
        return;
      }

      const { data: homesData, error: homesError } = await buildHomesQuery();

      if (homesError) {
        handleHomesLoadError(homesError);
        setHomes([]);
        return;
      }

      setHomes((homesData || []) as Home[]);
    } catch (error) {
      handleHomesLoadError(error);
      setHomes([]);
    } finally {
      setLoadingHomes(false);
    }
  };

  const loadCategories = async () => {
    try {
      const { data, error } = await supabase
        .from('property_types')
        .select('id, name, icon')
        .order('name', { ascending: true });

      if (error) {
        console.error('Error cargando categorías:', error);

        const { data: fallbackHomesData, error: fallbackHomesError } = await buildHomesQuery();

        if (!fallbackHomesError) {
          const fallbackCategories = buildCategoryOptionsFromHomes((fallbackHomesData || []) as Home[]);

          if (fallbackCategories.length > 0) {
            console.warn(
              'Usando categorias derivadas de Home por falta de acceso a property_types.'
            );
            setCategories(fallbackCategories);
            return;
          }
        } else {
          console.warn('Fallback de categorías desde Home falló:', fallbackHomesError);
        }

        setCategories([]);
        return;
      }

      setCategories((data || []) as PropertyCategory[]);
    } catch (error) {
      console.error('Error inesperado cargando categorías:', error);
      setCategories([]);
    }
  };

  const resetHomeToMain = () => {
    setSearchModalVisible(false);
    setSearchStep(1);
    setSelectedMapPreviewHomeId(null);

    setSelectedCategory(null);

    setSelectedStateFilter(null);
    setNearMeEnabled(false);
    setSelectedStartDate(null);
    setSelectedEndDate(null);
    setSelectedGuestsCount(1);
    setSelectedRoomsCount(1);
    setSelectedBathroomsCount(1);

    setDraftStateFilter(null);
    setDraftNearMeEnabled(false);
    setDraftStartDate(null);
    setDraftEndDate(null);
    setDraftGuestsCount(1);
    setDraftRoomsCount(1);
    setDraftBathroomsCount(1);

    setUserLocation(null);
  };

  useEffect(() => {
    if (!resetHomeToken) return;
    resetHomeToMain();
    loadHomes(null);
  }, [resetHomeToken]);

  useEffect(() => {
    if (!openSearchToken) return;
    openSearchModalFromCurrentFilters();
  }, [openSearchToken]);

  useFocusEffect(
    useCallback(() => {
      loadCurrentUser();
      loadHomes(selectedCategory);
    }, [selectedCategory])
  );

  const canOpenDetail = true;

  const displayName = useMemo(() => {
    const firstName = currentUser?.firstName?.trim();
    if (firstName) {
      return firstName;
    }

    const emailPrefix = currentUser?.email?.split('@')[0]?.trim();
    return emailPrefix || 'Usuario';
  }, [currentUser]);

  const homesWithCoordinates = useMemo(() => {
    return homes
      .map((home) => {
        const latitude = getHomeLatitude(home);
        const longitude = getHomeLongitude(home);

        if (latitude === null || longitude === null) {
          return null;
        }

        return { home, latitude, longitude } as HomeWithCoordinates;
      })
      .filter((item): item is HomeWithCoordinates => item !== null);
  }, [homes]);

  const statesWithHomes = useMemo(() => {
    const groupedByState = new Map<string, number>();

    homes.forEach((home) => {
      const code = toStateKey(home.country);
      if (!code) return;

      groupedByState.set(code, (groupedByState.get(code) || 0) + 1);
    });

    return Array.from(groupedByState.entries())
      .map(([code, count]) => ({
        code,
        count,
        label: getStateLabel(code),
      }))
      .sort((a, b) => {
        if (a.code === 'CC') return -1;
        if (b.code === 'CC') return 1;
        return a.label.localeCompare(b.label, 'es');
      });
  }, [homes]);

  const hasActiveSearch =
    selectedStateFilter !== null ||
    nearMeEnabled ||
    selectedGuestsCount > 1 ||
    selectedRoomsCount > 1 ||
    selectedBathroomsCount > 1;

  const filteredHomes = useMemo(() => {
    let result = homes;

    if (selectedStateFilter) {
      result = result.filter(
        (home) => toStateKey(home.country) === selectedStateFilter
      );
    }

    result = result.filter((home) => {
      const homeGuests = toCoordinateNumber(home.guests) ?? 1;
      const homeRooms = toCoordinateNumber(home.bedrooms) ?? 1;
      const homeBathrooms = toCoordinateNumber(home.bathrooms) ?? 1;

      return (
        homeGuests >= selectedGuestsCount &&
        homeRooms >= selectedRoomsCount &&
        homeBathrooms >= selectedBathroomsCount
      );
    });

    if (nearMeEnabled && userLocation) {
      result = [...result].sort((homeA, homeB) => {
        const latA = getHomeLatitude(homeA);
        const lngA = getHomeLongitude(homeA);
        const latB = getHomeLatitude(homeB);
        const lngB = getHomeLongitude(homeB);

        const distanceA =
          latA !== null && lngA !== null
            ? distanceInKm(userLocation.latitude, userLocation.longitude, latA, lngA)
            : Number.POSITIVE_INFINITY;

        const distanceB =
          latB !== null && lngB !== null
            ? distanceInKm(userLocation.latitude, userLocation.longitude, latB, lngB)
            : Number.POSITIVE_INFINITY;

        return distanceA - distanceB;
      });
    }

    return result;
  }, [
    homes,
    nearMeEnabled,
    selectedBathroomsCount,
    selectedGuestsCount,
    selectedRoomsCount,
    selectedStateFilter,
    userLocation,
  ]);

  const filteredHomesForMap = useMemo(() => {
    return filteredHomes
      .map((home, index) => {
        const latitude = getHomeLatitude(home);
        const longitude = getHomeLongitude(home);

        if (latitude !== null && longitude !== null) {
          return { home, latitude, longitude };
        }

        const stateCode = toStateKey(home.country);
        const stateCoordinates = STATE_METADATA[stateCode];
        if (!stateCoordinates) return null;

        const offset = getFallbackOffsetByIndex(index);

        return {
          home,
          latitude: stateCoordinates.latitude + offset.lat,
          longitude: stateCoordinates.longitude + offset.lng,
        };
      })
      .filter(
        (pin): pin is { home: Home; latitude: number; longitude: number } => pin !== null
      );
  }, [filteredHomes]);

  const selectedMapPreviewHome = useMemo(() => {
    if (!selectedMapPreviewHomeId) return null;

    return (
      filteredHomesForMap.find((item) => item.home.id === selectedMapPreviewHomeId)?.home ||
      null
    );
  }, [filteredHomesForMap, selectedMapPreviewHomeId]);

  useEffect(() => {
    if (!selectedMapPreviewHomeId) return;

    const existsInMap = filteredHomesForMap.some(
      (item) => item.home.id === selectedMapPreviewHomeId
    );

    if (!existsInMap) {
      setSelectedMapPreviewHomeId(null);
    }
  }, [filteredHomesForMap, selectedMapPreviewHomeId]);

  const searchResultsMapRegion = useMemo<SearchModalRegion>(() => {
    if (nearMeEnabled && userLocation) {
      return {
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        latitudeDelta: 0.9,
        longitudeDelta: 0.9,
      };
    }

    if (selectedStateFilter && STATE_METADATA[selectedStateFilter]) {
      return {
        latitude: STATE_METADATA[selectedStateFilter].latitude,
        longitude: STATE_METADATA[selectedStateFilter].longitude,
        latitudeDelta: 1.3,
        longitudeDelta: 1.3,
      };
    }

    if (filteredHomesForMap.length === 0) {
      return DEFAULT_VENEZUELA_REGION;
    }

    const latitudes = filteredHomesForMap.map((item) => item.latitude);
    const longitudes = filteredHomesForMap.map((item) => item.longitude);

    const minLat = Math.min(...latitudes);
    const maxLat = Math.max(...latitudes);
    const minLng = Math.min(...longitudes);
    const maxLng = Math.max(...longitudes);

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;

    const latitudeDelta = Math.max((maxLat - minLat) * 1.5, 0.35);
    const longitudeDelta = Math.max((maxLng - minLng) * 1.5, 0.35);

    return {
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta,
      longitudeDelta,
    };
  }, [filteredHomesForMap, nearMeEnabled, selectedStateFilter, userLocation]);

  const searchResultsMapMarkers = useMemo<OsmLeafletMarker[]>(() => {
    return filteredHomesForMap.map(({ home, latitude, longitude }) => ({
      id: home.id,
      latitude,
      longitude,
      label: `€${Math.round(Number(home.price || 0))}`,
      variant: 'chip',
    }));
  }, [filteredHomesForMap]);

  const searchResultsMapZoom = useMemo(
    () => deltaToZoom(searchResultsMapRegion.latitudeDelta),
    [searchResultsMapRegion.latitudeDelta]
  );

  const searchTriggerLabel = useMemo(() => {
    if (nearMeEnabled) {
      return 'Cerca de mí';
    }

    if (selectedStateFilter) {
      return `Buscar en ${getStateLabel(selectedStateFilter)}`;
    }

    return 'Buscar destino, ciudad...';
  }, [nearMeEnabled, selectedStateFilter]);

  const canContinueFromStep1 = draftStateFilter !== null || draftNearMeEnabled;
  const selectedNights = useMemo(
    () => calculateNights(draftStartDate, draftEndDate),
    [draftEndDate, draftStartDate]
  );
  const canContinueFromStep2 = selectedNights > 0;

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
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
  }, [calendarMonth]);

  const isDatePast = (date: Date) => startOfDay(date) < startOfDay(new Date());

  const isInDraftRange = (date: Date) => {
    if (!draftStartDate || !draftEndDate) return false;

    const target = startOfDay(date).getTime();
    return (
      target >= startOfDay(draftStartDate).getTime() &&
      target <= startOfDay(draftEndDate).getTime()
    );
  };

  const onSelectDraftDate = (date: Date) => {
    const selected = startOfDay(date);

    if (isDatePast(selected)) return;

    if (!draftStartDate || (draftStartDate && draftEndDate)) {
      setDraftStartDate(selected);
      setDraftEndDate(null);
      return;
    }

    if (selected <= draftStartDate) {
      setDraftStartDate(selected);
      setDraftEndDate(null);
      return;
    }

    setDraftEndDate(selected);
  };

  const homesByRegion = useMemo(() => {
    const byRegion: Record<RegionSectionKey, Home[]> = {
      centro: [],
      oriente: [],
      occidente: [],
    };
    const otherHomes: Home[] = [];

    homes.forEach((home) => {
      const code = toStateKey(home.country);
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
  }, [homes]);

  const getCategoryBadgeColor = (categoryName: string | null | undefined) => {
    const category = categoryName?.toUpperCase() || '';
    if (category.includes('CASA')) return '#3b82f6';
    if (category.includes('APARTAMENTO')) return '#ef4444';
    if (category.includes('CABAÑA') || category.includes('CABANA')) return '#10b981';
    return '#8b5cf6';
  };

  const handleOpenHome = (homeId: string) => {
    const params = { homeId };

    if (navigateToRoute('HomeDetail', params)) {
      return;
    }

    if (navigateToNestedRoute('Propiedades', 'HomeDetail', params)) {
      return;
    }

    if (navigateToNestedRoute('Buscar', 'HomeDetail', params)) {
      return;
    }

    if (navigateToNestedRoute('Favoritos', 'HomeDetail', params)) {
      return;
    }

    Alert.alert(
      'No se pudo abrir la propiedad',
      'No encontramos una ruta de detalle disponible en esta sección.'
    );
  };

  const handleSearchMapMarkerPress = (homeId: string) => {
    setSelectedMapPreviewHomeId(homeId);
  };

  const handleSearchMapPress = () => {
    setSelectedMapPreviewHomeId(null);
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

  const navigateToRoute = (routeName: string, params?: Record<string, unknown>) => {
    let currentNavigation = navigation;

    while (currentNavigation) {
      const routeNames = currentNavigation.getState?.()?.routeNames ?? [];
      if (routeNames.includes(routeName)) {
        currentNavigation.navigate(routeName, params);
        return true;
      }

      currentNavigation = currentNavigation.getParent?.();
    }

    return false;
  };

  const navigateToNestedRoute = (
    parentRouteName: string,
    nestedRouteName: string,
    params?: Record<string, unknown>
  ) => {
    let currentNavigation = navigation;

    while (currentNavigation) {
      const routeNames = currentNavigation.getState?.()?.routeNames ?? [];
      if (routeNames.includes(parentRouteName)) {
        currentNavigation.navigate(parentRouteName, {
          screen: nestedRouteName,
          params,
        });
        return true;
      }

      currentNavigation = currentNavigation.getParent?.();
    }

    return false;
  };

  const handleLanguagePress = () => {
    Alert.alert('Idioma', 'El selector de idioma se homologará con la versión web en un siguiente paso.');
  };

  const handleOpenUserMenu = () => {
    navigateToRoute('Perfil');
  };

  const handleOpenSearchModal = () => {
    openSearchModalFromCurrentFilters();
  };

  const handleCloseSearchModal = () => {
    setSearchStep(1);
    setSearchModalVisible(false);
  };

  const handleSelectStateFilter = (stateCode: string) => {
    setDraftStateFilter(stateCode);
    setDraftNearMeEnabled(false);
  };

  const clearSearchFilters = () => {
    setSelectedMapPreviewHomeId(null);
    setSelectedStateFilter(null);
    setNearMeEnabled(false);
    setSelectedStartDate(null);
    setSelectedEndDate(null);
    setSelectedGuestsCount(1);
    setSelectedRoomsCount(1);
    setSelectedBathroomsCount(1);

    setDraftStateFilter(null);
    setDraftNearMeEnabled(false);
    setDraftStartDate(null);
    setDraftEndDate(null);
    setDraftGuestsCount(1);
    setDraftRoomsCount(1);
    setDraftBathroomsCount(1);
  };

  const handleUseNearMe = async () => {
    setIsLocatingUser(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Permiso requerido',
          'Activa el permiso de ubicación para usar la búsqueda cerca de ti.'
        );
        return;
      }

      const currentPosition = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coordinates = {
        latitude: currentPosition.coords.latitude,
        longitude: currentPosition.coords.longitude,
      };

      setUserLocation(coordinates);
      setDraftNearMeEnabled(true);
      setDraftStateFilter(null);
    } catch (error) {
      console.warn('No se pudo obtener ubicación actual:', error);
      Alert.alert(
        'No pudimos obtener tu ubicación',
        'Inténtalo de nuevo en unos segundos.'
      );
    } finally {
      setIsLocatingUser(false);
    }
  };

  const handleGoToStep2 = () => {
    if (!canContinueFromStep1) {
      Alert.alert('Selecciona una ubicación', 'Debes elegir un estado o usar Cerca de mí.');
      return;
    }

    setSearchStep(2);
  };

  const handleGoToStep3 = () => {
    if (!canContinueFromStep2) {
      Alert.alert(
        'Selecciona fechas',
        'Debes escoger fecha de entrada y salida para continuar.'
      );
      return;
    }

    setSearchStep(3);
  };

  const handleApplySearch = () => {
    if (!canContinueFromStep1) {
      Alert.alert('Selecciona una ubicación', 'Debes elegir un estado o usar Cerca de mí.');
      setSearchStep(1);
      return;
    }

    if (!canContinueFromStep2) {
      Alert.alert(
        'Selecciona fechas',
        'Debes escoger fecha de entrada y salida para completar la búsqueda.'
      );
      setSearchStep(2);
      return;
    }

    setSelectedStateFilter(draftStateFilter);
    setNearMeEnabled(draftNearMeEnabled);
    setSelectedStartDate(draftStartDate);
    setSelectedEndDate(draftEndDate);
    setSelectedGuestsCount(draftGuestsCount);
    setSelectedRoomsCount(draftRoomsCount);
    setSelectedBathroomsCount(draftBathroomsCount);
    setSelectedMapPreviewHomeId(null);

    setSearchStep(1);
    setSearchModalVisible(false);
  };

  const changeDraftCounter = (
    type: 'guests' | 'rooms' | 'bathrooms',
    operation: 'inc' | 'dec'
  ) => {
    const delta = operation === 'inc' ? 1 : -1;

    if (type === 'guests') {
      setDraftGuestsCount((prev) => Math.max(1, prev + delta));
      return;
    }

    if (type === 'rooms') {
      setDraftRoomsCount((prev) => Math.max(1, prev + delta));
      return;
    }

    setDraftBathroomsCount((prev) => Math.max(1, prev + delta));
  };

  const renderHomeCard = (home: Home, layout: 'vertical' | 'horizontal' = 'vertical') => {
    const isHorizontal = layout === 'horizontal';
    const imageUrl = getPublicImageUrl(home.photo);
    const hasError = imageErrors[home.id] || false;
    const primaryCategoryName = getPrimaryCategoryName(home.categoryName);
    const isFavorite = favoriteIds.has(home.id);
    const rating = homeRatings[home.id];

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

          <TouchableOpacity
            style={styles.favoriteBadge}
            onPress={(e) => handleToggleFavorite(home.id, e)}
            activeOpacity={0.7}
          >
            <Feather
              name="heart"
              size={16}
              color={isFavorite ? '#ef4444' : '#111827'}
              fill={isFavorite ? '#ef4444' : 'transparent'}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.homeInfo}>
          <View style={styles.titleRow}>
            <Text style={styles.homeTitle} numberOfLines={2}>
              {home.title || 'Sin título'}
            </Text>
            {rating !== undefined && (
              <View style={styles.ratingBadge}>
                <Feather name="star" size={12} color="#fbbf24" />
                <Text style={styles.ratingText}>{rating.toFixed(1)}</Text>
              </View>
            )}
          </View>

          <Text style={styles.locationText} numberOfLines={1}>
            {getStateLabel(home.country) || 'Sin estado'}
            {home.municipality ? `, ${home.municipality}` : ''}
          </Text>

          <Text style={styles.detailsText}>
            {home.guests || '0'} huéspedes · {home.bedrooms || '0'} hab.
          </Text>

          <View style={styles.priceRow}>
            <View>
              <Text style={styles.price}>€{home.price || 0}</Text>
              {formatBsFromEuro(Number(home.price || 0), bcvRate) ? (
                <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  Tasa BCV: {formatBsFromEuro(Number(home.price || 0), bcvRate)}
                </Text>
              ) : null}
              <Text style={styles.priceLabel}> / noche por persona</Text>
            </View>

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

  const emptyHomesMessage = hasActiveSearch
    ? 'No encontramos alojamientos para esta selección'
    : 'No hay propiedades disponibles';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.topBar}>
            <View style={styles.brandSection}>
              <Image
                source={require('../assets/z.webp')}
                style={styles.brandIcon}
                resizeMode="contain"
              />
              <Text style={styles.greetingText} numberOfLines={1}>
                Hola, {displayName}
              </Text>
            </View>

            <View style={styles.headerActions}>

              <TouchableOpacity
                style={styles.userButton}
                activeOpacity={0.88}
                onPress={handleOpenUserMenu}
              >
                {currentUser?.profileImage ? (
                  <Image source={{ uri: getPublicImageUrl(currentUser.profileImage) || currentUser.profileImage }} style={styles.userAvatarImage} />
                ) : (
                  <Feather name="user" size={20} color="#475569" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.searchBox}>
            <Feather name="search" size={20} color="#64748b" />

            <TouchableOpacity
              style={styles.searchInputButton}
              activeOpacity={0.82}
              onPress={handleOpenSearchModal}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.searchInputText,
                  !hasActiveSearch && styles.searchInputPlaceholder,
                ]}
              >
                {searchTriggerLabel}
              </Text>
            </TouchableOpacity>

            {hasActiveSearch ? (
              <TouchableOpacity
                style={styles.searchResetButton}
                activeOpacity={0.8}
                onPress={clearSearchFilters}
              >
                <Feather name="x-circle" size={20} color="#94a3b8" />
              </TouchableOpacity>
            ) : (
              <Feather name="chevron-right" size={18} color="#94a3b8" />
            )}
          </View>

          <BannerCarousel />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoryFilter}
            contentContainerStyle={styles.categoryFilterContent}
          >
            <TouchableOpacity
              style={styles.categoryChip}
              onPress={() => setSelectedCategory(null)}
            >
              <Feather
                name="grid"
                size={22}
                color={selectedCategory === null ? '#ea580c' : '#64748b'}
              />
              <Text
                style={[
                  styles.categoryChipLabel,
                  selectedCategory === null && styles.categoryChipLabelActive,
                ]}
              >
                Todos
              </Text>
            </TouchableOpacity>

            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.name;
              const iconName = resolveCategoryIconName(cat.icon);

              return (
                <TouchableOpacity
                  key={String(cat.id)}
                  style={styles.categoryChip}
                  onPress={() => setSelectedCategory(cat.name)}
                >
                  <MaterialIcons
                    name={iconName as any}
                    size={22}
                    color={isSelected ? '#ea580c' : '#64748b'}
                  />
                  <Text
                    style={[
                      styles.categoryChipLabel,
                      isSelected && styles.categoryChipLabelActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {hasActiveSearch ? 'Resultados de búsqueda' : 'Alojamientos por región'}
            </Text>
            {hasActiveSearch ? (
              <Text style={styles.sectionSubtitle}>
                {filteredHomes.length} {filteredHomes.length === 1 ? 'resultado' : 'resultados'}
              </Text>
            ) : null}
          </View>

          {homesLoadError ? (
            <View style={styles.homesErrorBox}>
              <Feather name="alert-triangle" size={18} color="#b45309" />
              <View style={styles.homesErrorContent}>
                <Text style={styles.homesErrorTitle}>Error de carga de propiedades</Text>
                <Text style={styles.homesErrorText}>{homesLoadError}</Text>
              </View>
            </View>
          ) : null}

          {loadingHomes ? (
            <View style={styles.loadingHomesContainer}>
              <ActivityIndicator size="large" color="#ea580c" />
            </View>
          ) : hasActiveSearch ? (
            filteredHomes.length === 0 ? (
              <View style={styles.emptyState}>
                <Feather name="search" size={40} color="#cbd5e1" />
                <Text style={styles.emptyText}>{emptyHomesMessage}</Text>
              </View>
            ) : (
              <>
                <View style={styles.searchResultsMapContainer}>
                  <OsmLeafletMap
                    style={styles.searchResultsMap}
                    center={{
                      latitude: searchResultsMapRegion.latitude,
                      longitude: searchResultsMapRegion.longitude,
                    }}
                    zoom={searchResultsMapZoom}
                    markers={searchResultsMapMarkers}
                    onMarkerPress={handleSearchMapMarkerPress}
                    onMapPress={handleSearchMapPress}
                  />

                  {selectedMapPreviewHome ? (
                    <TouchableOpacity
                      style={styles.searchResultsPreviewCard}
                      activeOpacity={0.92}
                      onPress={() => handleOpenHome(selectedMapPreviewHome.id)}
                    >
                      {getPublicImageUrl(selectedMapPreviewHome.photo) ? (
                        <Image
                          source={{ uri: getPublicImageUrl(selectedMapPreviewHome.photo) || undefined }}
                          style={styles.searchResultsPreviewImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.searchResultsPreviewImage,
                            styles.searchResultsPreviewImagePlaceholder,
                          ]}
                        >
                          <Feather name="home" size={18} color="#94a3b8" />
                        </View>
                      )}

                      <View style={styles.searchResultsPreviewBody}>
                        <Text style={styles.searchResultsPreviewTitle} numberOfLines={1}>
                          {selectedMapPreviewHome.title || 'Sin titulo'}
                        </Text>
                        <Text style={styles.searchResultsPreviewLocation} numberOfLines={1}>
                          {getStateLabel(selectedMapPreviewHome.country) || 'Sin estado'}
                          {selectedMapPreviewHome.municipality
                            ? `, ${selectedMapPreviewHome.municipality}`
                            : ''}
                        </Text>
                        <View>
                          <Text style={styles.searchResultsPreviewPrice}>
                            €{Math.round(Number(selectedMapPreviewHome.price || 0))} / noche
                          </Text>
                          {formatBsFromEuro(Number(selectedMapPreviewHome.price || 0), bcvRate) ? (
                            <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                              Tasa BCV: {formatBsFromEuro(Number(selectedMapPreviewHome.price || 0), bcvRate)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {filteredHomes.map((home) => renderHomeCard(home, 'vertical'))}
              </>
            )
          ) : homes.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="home" size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>{emptyHomesMessage}</Text>
            </View>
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

      <Modal
        visible={searchModalVisible}
        transparent
        animationType="slide"
        onRequestClose={handleCloseSearchModal}
      >
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalCard}>
            <View style={styles.searchModalHeader}>
              <View style={styles.searchModalHeaderTextWrap}>
                <Text style={styles.searchModalTitle}>
                  {searchStep === 1
                    ? 'Selecciona un estado'
                    : searchStep === 2
                      ? 'Selecciona fechas'
                      : 'Define tu capacidad'}
                </Text>
                <Text style={styles.searchModalSubtitle}>
                  {searchStep === 1
                    ? 'Por favor selecciona un estado de Venezuela que desees visitar'
                    : searchStep === 2
                      ? 'Elige fecha de entrada y fecha de salida para tu viaje'
                      : 'Indica huespedes, habitaciones y banos para filtrar resultados'}
                </Text>
                <Text style={styles.searchModalStep}>Paso {searchStep} de 3</Text>
              </View>

              <TouchableOpacity
                style={styles.searchModalCloseButton}
                activeOpacity={0.85}
                onPress={handleCloseSearchModal}
              >
                <Feather name="x" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            {searchStep === 1 ? (
              <>
                <View style={styles.searchModalSelectorBox}>
                  <Text style={styles.searchModalSelectorText}>
                    {draftStateFilter
                      ? getStateLabel(draftStateFilter)
                      : draftNearMeEnabled
                        ? 'Cerca de mi'
                        : 'Selecciona un estado'}
                  </Text>
                  <Feather name="chevron-down" size={18} color="#94a3b8" />
                </View>

                <TouchableOpacity
                  style={[
                    styles.searchModalNearMeButton,
                    draftNearMeEnabled && styles.searchModalNearMeButtonActive,
                  ]}
                  activeOpacity={0.86}
                  onPress={handleUseNearMe}
                  disabled={isLocatingUser}
                >
                  {isLocatingUser ? (
                    <ActivityIndicator size="small" color="#ea580c" />
                  ) : (
                    <Feather name="navigation" size={17} color="#ea580c" />
                  )}
                  <Text style={styles.searchModalNearMeLabel}>Cerca de mi</Text>
                </TouchableOpacity>

                <Text style={styles.searchModalSectionTitle}>Estados con alojamientos</Text>

                <ScrollView
                  style={styles.searchModalStateList}
                  contentContainerStyle={styles.searchModalStateListContent}
                  showsVerticalScrollIndicator={false}
                >
                  {statesWithHomes.length === 0 ? (
                    <Text style={styles.searchModalEmptyStatesText}>
                      Aun no hay estados con alojamientos disponibles.
                    </Text>
                  ) : (
                    statesWithHomes.map((state) => {
                      const isSelected = !draftNearMeEnabled && draftStateFilter === state.code;

                      return (
                        <TouchableOpacity
                          key={state.code}
                          style={[
                            styles.searchModalStateItem,
                            isSelected && styles.searchModalStateItemActive,
                          ]}
                          activeOpacity={0.86}
                          onPress={() => handleSelectStateFilter(state.code)}
                        >
                          <Text
                            style={[
                              styles.searchModalStateItemLabel,
                              isSelected && styles.searchModalStateItemLabelActive,
                            ]}
                          >
                            {state.label}
                          </Text>
                          <Text
                            style={[
                              styles.searchModalStateItemCount,
                              isSelected && styles.searchModalStateItemCountActive,
                            ]}
                          >
                            {state.count}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  )}
                </ScrollView>

                <Text style={styles.searchModalHintText}>
                  El mapa con pines se mostrara en los resultados al finalizar la busqueda.
                </Text>

                <View style={styles.searchModalFooterRight}>
                  <TouchableOpacity
                    style={[
                      styles.searchModalPrimaryButton,
                      !canContinueFromStep1 && styles.searchModalPrimaryButtonDisabled,
                    ]}
                    onPress={handleGoToStep2}
                    disabled={!canContinueFromStep1}
                  >
                    <Text style={styles.searchModalPrimaryButtonText}>Siguiente</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}

            {searchStep === 2 ? (
              <>
                <View style={styles.searchModalDateSummaryRow}>
                  <View style={styles.searchModalDateSummaryBox}>
                    <Text style={styles.searchModalDateSummaryLabel}>Entrada</Text>
                    <Text style={styles.searchModalDateSummaryValue}>
                      {formatSearchDate(draftStartDate)}
                    </Text>
                  </View>

                  <View style={styles.searchModalDateSummaryBox}>
                    <Text style={styles.searchModalDateSummaryLabel}>Salida</Text>
                    <Text style={styles.searchModalDateSummaryValue}>
                      {formatSearchDate(draftEndDate)}
                    </Text>
                  </View>
                </View>

                <View style={styles.searchModalCalendarCard}>
                  <View style={styles.searchModalCalendarHeader}>
                    <TouchableOpacity
                      style={styles.searchModalCalendarArrow}
                      onPress={() =>
                        setCalendarMonth(
                          new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                        )
                      }
                    >
                      <Feather name="chevron-left" size={18} color="#1e293b" />
                    </TouchableOpacity>

                    <Text style={styles.searchModalCalendarMonthText}>
                      {MONTH_NAMES[calendarMonth.getMonth()]} {calendarMonth.getFullYear()}
                    </Text>

                    <TouchableOpacity
                      style={styles.searchModalCalendarArrow}
                      onPress={() =>
                        setCalendarMonth(
                          new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                        )
                      }
                    >
                      <Feather name="chevron-right" size={18} color="#1e293b" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.searchModalWeekRow}>
                    {WEEK_DAYS.map((dayName) => (
                      <Text key={dayName} style={styles.searchModalWeekText}>
                        {dayName}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.searchModalCalendarGrid}>
                    {calendarDays.map((day, index) => {
                      if (!day) {
                        return <View key={`day-empty-${index}`} style={styles.searchModalCalendarDayCell} />;
                      }

                      const dayKey = formatDateKey(day);
                      const isSelectedStart =
                        !!draftStartDate && formatDateKey(draftStartDate) === dayKey;
                      const isSelectedEnd =
                        !!draftEndDate && formatDateKey(draftEndDate) === dayKey;
                      const isSelectedRange = isInDraftRange(day);
                      const isPast = isDatePast(day);

                      return (
                        <TouchableOpacity
                          key={dayKey}
                          style={[
                            styles.searchModalCalendarDayCell,
                            isSelectedRange && styles.searchModalCalendarDayInRange,
                            (isSelectedStart || isSelectedEnd) &&
                              styles.searchModalCalendarDayEdge,
                          ]}
                          onPress={() => onSelectDraftDate(day)}
                          disabled={isPast}
                        >
                          <Text
                            style={[
                              styles.searchModalCalendarDayText,
                              isPast && styles.searchModalCalendarDayTextDisabled,
                              (isSelectedStart || isSelectedEnd) &&
                                styles.searchModalCalendarDayTextEdge,
                            ]}
                          >
                            {day.getDate()}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                <Text style={styles.searchModalNightsText}>
                  {selectedNights > 0
                    ? `${selectedNights} ${selectedNights === 1 ? 'noche' : 'noches'} seleccionadas`
                    : 'Selecciona entrada y salida'}
                </Text>

                <View style={styles.searchModalFooterBetween}>
                  <TouchableOpacity
                    style={styles.searchModalSecondaryButton}
                    onPress={() => setSearchStep(1)}
                  >
                    <Text style={styles.searchModalSecondaryButtonText}>Atras</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.searchModalPrimaryButton,
                      !canContinueFromStep2 && styles.searchModalPrimaryButtonDisabled,
                    ]}
                    onPress={handleGoToStep3}
                    disabled={!canContinueFromStep2}
                  >
                    <Text style={styles.searchModalPrimaryButtonText}>Siguiente</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}

            {searchStep === 3 ? (
              <>
                <View style={styles.searchModalCapacityCard}>
                  <View style={styles.searchModalCapacityRow}>
                    <View>
                      <Text style={styles.searchModalCapacityTitle}>Huespedes</Text>
                      <Text style={styles.searchModalCapacityHint}>Cuantas personas viajan</Text>
                    </View>

                    <View style={styles.searchModalCounterControl}>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('guests', 'dec')}
                      >
                        <Feather name="minus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                      <Text style={styles.searchModalCounterValue}>{draftGuestsCount}</Text>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('guests', 'inc')}
                      >
                        <Feather name="plus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.searchModalCapacityDivider} />

                  <View style={styles.searchModalCapacityRow}>
                    <View>
                      <Text style={styles.searchModalCapacityTitle}>Habitaciones</Text>
                      <Text style={styles.searchModalCapacityHint}>Cantidad minima requerida</Text>
                    </View>

                    <View style={styles.searchModalCounterControl}>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('rooms', 'dec')}
                      >
                        <Feather name="minus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                      <Text style={styles.searchModalCounterValue}>{draftRoomsCount}</Text>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('rooms', 'inc')}
                      >
                        <Feather name="plus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <View style={styles.searchModalCapacityDivider} />

                  <View style={styles.searchModalCapacityRow}>
                    <View>
                      <Text style={styles.searchModalCapacityTitle}>Banos</Text>
                      <Text style={styles.searchModalCapacityHint}>Cantidad minima requerida</Text>
                    </View>

                    <View style={styles.searchModalCounterControl}>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('bathrooms', 'dec')}
                      >
                        <Feather name="minus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                      <Text style={styles.searchModalCounterValue}>{draftBathroomsCount}</Text>
                      <TouchableOpacity
                        style={styles.searchModalCounterButton}
                        onPress={() => changeDraftCounter('bathrooms', 'inc')}
                      >
                        <Feather name="plus" size={18} color="#1e293b" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>

                <View style={styles.searchModalSummaryCard}>
                  <Text style={styles.searchModalSummaryText}>
                    {draftNearMeEnabled
                      ? 'Cerca de mi'
                      : draftStateFilter
                        ? getStateLabel(draftStateFilter)
                        : 'Sin estado'}{' '}
                    · {formatSearchDate(draftStartDate)} - {formatSearchDate(draftEndDate)}
                  </Text>
                </View>

                <View style={styles.searchModalFooterBetween}>
                  <TouchableOpacity
                    style={styles.searchModalSecondaryButton}
                    onPress={() => setSearchStep(2)}
                  >
                    <Text style={styles.searchModalSecondaryButtonText}>Atras</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.searchModalPrimaryButton}
                    onPress={handleApplySearch}
                  >
                    <Text style={styles.searchModalPrimaryButtonText}>Buscar</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  brandSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  brandIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    marginRight: 12,
  },
  greetingText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  languageButton: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  languageButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  userButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 22,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#d7dee8',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInputButton: {
    flex: 1,
    marginLeft: 12,
    paddingVertical: 0,
    minHeight: 24,
    justifyContent: 'center',
  },
  searchInputText: {
    fontSize: 16,
    color: '#0f172a',
  },
  searchInputPlaceholder: {
    color: '#64748b',
  },
  searchResetButton: {
    marginLeft: 10,
  },
  categoryFilter: {
    marginBottom: 12,
  },
  categoryFilterContent: {
    alignItems: 'center',
    paddingRight: 10,
  },
  categoryChip: {
    alignItems: 'center',
    marginRight: 16,
  },
  categoryChipLabel: {
    marginTop: 4,
    fontSize: 13,
    color: '#64748b',
  },
  categoryChipLabelActive: {
    color: '#ea580c',
    fontWeight: '600',
  },
  searchModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 20,
  },
  searchModalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    maxHeight: '94%',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  searchModalHeaderTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  searchModalTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  searchModalSubtitle: {
    fontSize: 20,
    lineHeight: 28,
    color: '#475569',
  },
  searchModalStep: {
    marginTop: 8,
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: '600',
  },
  searchModalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchModalSelectorBox: {
    height: 50,
    borderWidth: 1,
    borderColor: '#d9e2ec',
    borderRadius: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  searchModalSelectorText: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '500',
  },
  searchModalNearMeButton: {
    borderWidth: 1,
    borderColor: '#f6d7c4',
    backgroundColor: '#fff7f2',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  searchModalNearMeButtonActive: {
    backgroundColor: '#ffede1',
    borderColor: '#f59e6e',
  },
  searchModalNearMeLabel: {
    color: '#c2410c',
    fontSize: 16,
    fontWeight: '600',
  },
  searchModalSectionTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
  },
  searchModalStateList: {
    maxHeight: 180,
    marginBottom: 12,
  },
  searchModalStateListContent: {
    paddingBottom: 4,
  },
  searchModalEmptyStatesText: {
    fontSize: 14,
    color: '#64748b',
    paddingVertical: 8,
  },
  searchModalStateItem: {
    paddingVertical: 10,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
  },
  searchModalStateItemActive: {
    backgroundColor: '#f1f5f9',
  },
  searchModalStateItemLabel: {
    fontSize: 17,
    color: '#111827',
  },
  searchModalStateItemLabelActive: {
    color: '#ea580c',
    fontWeight: '700',
  },
  searchModalStateItemCount: {
    minWidth: 24,
    textAlign: 'right',
    fontSize: 13,
    color: '#64748b',
  },
  searchModalStateItemCountActive: {
    color: '#c2410c',
    fontWeight: '700',
  },
  searchModalHintText: {
    marginTop: 8,
    marginBottom: 4,
    fontSize: 13,
    color: '#64748b',
  },
  searchModalMapContainer: {
    borderWidth: 1,
    borderColor: '#d7dee8',
    borderRadius: 14,
    overflow: 'hidden',
    height: 250,
  },
  searchModalMap: {
    width: '100%',
    height: '100%',
  },
  searchModalMapMarker: {
    minWidth: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#ea580c',
    borderWidth: 1.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  searchModalMapMarkerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  searchModalCurrentPositionMarker: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#2563eb',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  searchModalFooterRight: {
    marginTop: 12,
    alignItems: 'flex-end',
  },
  searchModalFooterBetween: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  searchModalPrimaryButton: {
    minWidth: 120,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#f97316',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  searchModalPrimaryButtonDisabled: {
    opacity: 0.45,
  },
  searchModalPrimaryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  searchModalSecondaryButton: {
    minWidth: 110,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbe4ee',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  searchModalSecondaryButtonText: {
    color: '#334155',
    fontSize: 15,
    fontWeight: '600',
  },
  searchModalDateSummaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  searchModalDateSummaryBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#ffffff',
  },
  searchModalDateSummaryLabel: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 4,
  },
  searchModalDateSummaryValue: {
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  searchModalCalendarCard: {
    borderWidth: 1,
    borderColor: '#dbe4ee',
    borderRadius: 12,
    padding: 10,
    backgroundColor: '#ffffff',
  },
  searchModalCalendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  searchModalCalendarArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchModalCalendarMonthText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  searchModalWeekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  searchModalWeekText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  searchModalCalendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  searchModalCalendarDayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  searchModalCalendarDayInRange: {
    backgroundColor: '#ffedd5',
  },
  searchModalCalendarDayEdge: {
    backgroundColor: '#f97316',
  },
  searchModalCalendarDayText: {
    fontSize: 13,
    color: '#1e293b',
    fontWeight: '500',
  },
  searchModalCalendarDayTextDisabled: {
    color: '#cbd5e1',
  },
  searchModalCalendarDayTextEdge: {
    color: '#ffffff',
    fontWeight: '700',
  },
  searchModalNightsText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748b',
  },
  searchModalCapacityCard: {
    borderWidth: 1,
    borderColor: '#dbe4ee',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
  },
  searchModalCapacityRow: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchModalCapacityDivider: {
    borderTopWidth: 1,
    borderTopColor: '#eef2f7',
  },
  searchModalCapacityTitle: {
    fontSize: 16,
    color: '#0f172a',
    fontWeight: '700',
  },
  searchModalCapacityHint: {
    marginTop: 2,
    fontSize: 12,
    color: '#64748b',
  },
  searchModalCounterControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchModalCounterButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  searchModalCounterValue: {
    minWidth: 26,
    textAlign: 'center',
    fontSize: 17,
    color: '#0f172a',
    fontWeight: '700',
  },
  searchModalSummaryCard: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#f8fafc',
  },
  searchModalSummaryText: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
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
  sectionSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
  },
  homesErrorBox: {
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#f5d19a',
    backgroundColor: '#fff7ed',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  homesErrorContent: {
    flex: 1,
  },
  homesErrorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9a3412',
  },
  homesErrorText: {
    marginTop: 2,
    fontSize: 12,
    color: '#7c2d12',
    lineHeight: 17,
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
  loadingHomesContainer: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  searchResultsMapContainer: {
    height: 260,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#dbe4ee',
    marginBottom: 14,
    backgroundColor: '#f8fafc',
  },
  searchResultsMap: {
    width: '100%',
    height: '100%',
  },
  searchResultsPreviewCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    backgroundColor: '#ffffff',
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  searchResultsPreviewImage: {
    width: 78,
    height: 62,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  searchResultsPreviewImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchResultsPreviewBody: {
    flex: 1,
    marginLeft: 10,
  },
  searchResultsPreviewTitle: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
  },
  searchResultsPreviewLocation: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 2,
  },
  searchResultsPreviewPrice: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  searchResultsMarkerBubble: {
    minWidth: 54,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  searchResultsMarkerText: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '700',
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  homeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#fffbeb',
    gap: 4,
    minWidth: 40,
    justifyContent: 'center',
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400e',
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
});
