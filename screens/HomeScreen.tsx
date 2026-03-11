import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BannerCarousel } from '../components/BannerCarousel';
import { useBanners } from '../lib/hooks/useBanners';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { Home, PublishStatus } from '../types';

interface HomeScreenProps {
  navigation?: any;
}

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
  CC: { label: 'Distrito Capital', latitude: 10.488, longitude: -66.879 },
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


const getStateLabel = (value?: string | null) => {
  const code = normalizeCountryCode(value);
  if (!code) return '';
  return STATE_METADATA[code]?.label || code;
};

export default function HomeScreen({ navigation }: HomeScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [loadingHomes, setLoadingHomes] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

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

  const homesByRegion = useMemo(() => {
    const byRegion: Record<RegionSectionKey, Home[]> = {
      centro: [],
      oriente: [],
      occidente: [],
    };
    const otherHomes: Home[] = [];

    homes.forEach((home) => {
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
  }, [homes]);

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
            {getStateLabel(home.country) || 'Sin estado'}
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

  return (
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

        <BannerCarousel />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Alojamientos por región</Text>
        </View>

        {loadingHomes ? (
          <View style={styles.loadingHomesContainer}>
            <ActivityIndicator size="large" color="#ea580c" />
          </View>
        ) : homes.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="home" size={40} color="#cbd5e1" />
            <Text style={styles.emptyText}>No hay propiedades disponibles</Text>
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
});
