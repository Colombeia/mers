import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, Modal, TouchableOpacity, Image, ActivityIndicator, Platform } from 'react-native';
import MapView, { Marker, UrlTile, PROVIDER_DEFAULT } from 'react-native-maps';
import { supabase, getPublicImageUrl } from '../lib/supabase';
import { Home } from '../types';

type MapSearchScreenProps = {
  navigation: any;
};

export default function MapSearchScreen({ navigation }: MapSearchScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedHome, setSelectedHome] = useState<Home | null>(null);

  useEffect(() => {
    const fetchHomes = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('Home')
        .select('*')
        .eq('publishStatus', 'APPROVED')
        .eq('addedCategory', true)
        .eq('addedLocation', true)
        .eq('addedDescription', true);
      if (error) {
        setHomes([]);
      } else {
        setHomes(data || []);
      }
      setLoading(false);
    };
    fetchHomes();
  }, []);

  // Fallback para centrar el mapa
  const initialRegion = {
    latitude: homes.length && homes[0].addedLocation && typeof homes[0].lat === 'number' ? homes[0].lat! : 10.488,
    longitude: homes.length && homes[0].addedLocation && typeof homes[0].lng === 'number' ? homes[0].lng! : -66.879,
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
          mapType={Platform.OS === 'android' ? 'none' : 'standard'}
        >
          {/* Carto tile CDN para evitar bloqueos 403 de tile.openstreetmap.org */}
          <UrlTile
            urlTemplate="https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png"
            maximumZ={19}
            flipY={false}
          />
          {homes
            .filter((home) => home.addedLocation && typeof home.lat === 'number' && typeof home.lng === 'number')
            .map((home) => (
              <Marker
                key={home.id}
                coordinate={{ latitude: home.lat!, longitude: home.lng! }}
                onPress={() => setSelectedHome(home)}
                tracksViewChanges={false}
              >
                <View style={styles.customMarker}>
                  <Text style={styles.customMarkerText}>${home.price || 0}</Text>
                </View>
              </Marker>
            ))}
        </MapView>
      )}

      {/* Popup de detalles */}
      <Modal
        visible={!!selectedHome}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedHome(null)}
      >
        <View style={styles.popupOverlay}>
          <View style={styles.popupCard}>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedHome(null)}>
              <Text style={{ fontSize: 18 }}>×</Text>
            </TouchableOpacity>
            {selectedHome && (
              <>
                <Image source={{ uri: getPublicImageUrl(selectedHome.photo) || undefined }} style={styles.popupImage} />
                <Text style={styles.popupTitle}>{selectedHome.title}</Text>
                {/* Si rating existe, mostrarlo dentro de <Text> */}
                {selectedHome.rating && (
                  <Text style={styles.popupRating}>★ {selectedHome.rating}</Text>
                )}
                <Text style={styles.popupDesc}>{selectedHome.description}</Text>
                <TouchableOpacity style={styles.detailsBtn} onPress={() => navigation.navigate('HomeDetail', { id: selectedHome.id })}>
                  <Text style={styles.detailsBtnText}>Ver Detalles</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  popupOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  popupCard: {
    width: 320,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 2,
  },
  popupImage: {
    width: 280,
    height: 120,
    borderRadius: 8,
    marginBottom: 8,
  },
  popupTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    color: '#222',
  },
  popupRating: {
    fontSize: 16,
    color: '#ea580c',
    marginBottom: 4,
  },
  popupDesc: {
    fontSize: 14,
    color: '#555',
    marginBottom: 12,
    textAlign: 'center',
  },
  detailsBtn: {
    backgroundColor: '#ea580c',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 24,
    marginTop: 8,
  },
  detailsBtnText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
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
