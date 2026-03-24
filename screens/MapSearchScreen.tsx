import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT } from 'react-native-maps';
import { useFocusEffect } from '@react-navigation/native';
import { getHomeLatitude, getHomeLongitude } from '../lib/homeRecord';
import { supabase, getPublicImageUrl } from '../lib/supabase';
import { Home } from '../types';

type MapSearchScreenProps = {
  navigation: any;
};

export default function MapSearchScreen({ navigation }: MapSearchScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedHome, setSelectedHome] = useState<Home | null>(null);

  const handleMapPress = (event: any) => {
    if (event?.nativeEvent?.action === 'marker-press') {
      return;
    }

    setSelectedHome(null);
  };

  const handleMarkerPress = (home: Home, event: any) => {
    event?.stopPropagation?.();

    setSelectedHome((current) => {
      if (current?.id === home.id) {
        return null;
      }

      return home;
    });
  };

  const handleOpenSelectedDetail = () => {
    if (!selectedHome) return;

    navigation.navigate('HomeDetail', { homeId: selectedHome.id });
  };

  const fetchHomes = async () => {
    setLoading(true);
    setLoadError(null);

    try {
      const { data, error } = await supabase
        .from('Home')
        .select('*')
        .eq('publishStatus', 'APPROVED')
        .eq('addedCategory', true)
        .eq('addedLocation', true)
        .eq('addedDescription', true);

      if (error) {
        setHomes([]);
        setLoadError('No se pudieron cargar las propiedades del mapa.');
        return;
      }

      setHomes((data || []) as Home[]);
    } catch {
      setHomes([]);
      setLoadError('No se pudieron cargar las propiedades del mapa.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHomes();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      fetchHomes();
    }, [])
  );

  const homesWithCoordinates = homes.filter(
    (home) =>
      home.addedLocation &&
      getHomeLatitude(home) !== null &&
      getHomeLongitude(home) !== null
  );

  // Fallback para centrar el mapa
  const initialRegion = {
    latitude:
      homes.length && homes[0].addedLocation ? (getHomeLatitude(homes[0]) ?? 10.488) : 10.488,
    longitude:
      homes.length && homes[0].addedLocation ? (getHomeLongitude(homes[0]) ?? -66.879) : -66.879,
    latitudeDelta: 0.2,
    longitudeDelta: 0.2,
  };

  return (
    <View style={{ flex: 1 }}>
      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} size="large" color="#ea580c" />
      ) : (
        <MapView
          style={{ flex: 1 }}
          initialRegion={initialRegion}
          provider={PROVIDER_DEFAULT}
          mapType="standard"
          onPress={handleMapPress}
        >
          {homesWithCoordinates.map((home) => (
              <Marker
                key={home.id}
                coordinate={{
                  latitude: getHomeLatitude(home)!,
                  longitude: getHomeLongitude(home)!,
                }}
                onPress={(event) => handleMarkerPress(home, event)}
                tracksViewChanges={false}
              >
                <View style={styles.customMarker}>
                  <Text style={styles.customMarkerText}>${home.price || 0}</Text>
                </View>
              </Marker>
            ))}
        </MapView>
      )}

      {!loading && loadError ? (
        <View pointerEvents="none" style={styles.infoOverlay}>
          <Text style={styles.infoText}>{loadError}</Text>
        </View>
      ) : null}

      {!loading && !loadError && homesWithCoordinates.length === 0 ? (
        <View pointerEvents="none" style={styles.infoOverlay}>
          <Text style={styles.infoText}>No hay propiedades con ubicación para mostrar en el mapa.</Text>
        </View>
      ) : null}

      {selectedHome ? (
        <View pointerEvents="box-none" style={styles.previewOverlay}>
          <TouchableOpacity
            style={styles.previewCard}
            activeOpacity={0.92}
            onPress={handleOpenSelectedDetail}
          >
            {getPublicImageUrl(selectedHome.photo) ? (
              <Image
                source={{ uri: getPublicImageUrl(selectedHome.photo) || undefined }}
                style={styles.previewImage}
                resizeMode="cover"
              />
            ) : (
              <View style={[styles.previewImage, styles.previewImagePlaceholder]}>
                <Text style={styles.previewImagePlaceholderText}>Sin imagen</Text>
              </View>
            )}

            <View style={styles.previewBody}>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selectedHome.title || 'Sin titulo'}
              </Text>
              {selectedHome.rating ? (
                <Text style={styles.previewRating}>★ {selectedHome.rating}</Text>
              ) : null}
              <Text style={styles.previewDescription} numberOfLines={2}>
                {selectedHome.description || 'Sin descripcion'}
              </Text>
              <View style={styles.previewFooter}>
                <Text style={styles.previewPrice}>${Math.round(Number(selectedHome.price || 0))} / noche</Text>
                <View style={styles.previewDetailBadge}>
                  <Text style={styles.previewDetailBadgeText}>Ver detalles</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  infoOverlay: {
    position: 'absolute',
    top: 14,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  infoText: {
    color: '#ffffff',
    fontSize: 12,
    textAlign: 'center',
  },
  previewOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingBottom: 16,
  },
  previewCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#dbe4ee',
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 6,
  },
  previewImage: {
    width: 92,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  previewImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImagePlaceholderText: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  previewBody: {
    flex: 1,
    marginLeft: 10,
  },
  previewTitle: {
    color: '#0f172a',
    fontSize: 14,
    fontWeight: '700',
  },
  previewRating: {
    fontSize: 12,
    color: '#ea580c',
    marginTop: 2,
  },
  previewDescription: {
    color: '#64748b',
    fontSize: 12,
    marginTop: 3,
  },
  previewFooter: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewPrice: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '700',
  },
  previewDetailBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#ea580c',
  },
  previewDetailBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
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
