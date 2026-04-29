import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, Image,
  StyleSheet,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { useFocusEffect } from '@react-navigation/native';
import OsmLeafletMap, { OsmLeafletMarker } from '../components/OsmLeafletMap';
import { getHomeLatitude, getHomeLongitude } from '../lib/homeRecord';
import { supabase, getPublicImageUrl } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { Home } from '../types';

//  Constantes 

const DEFAULT_REGION = { latitude: 8.2, longitude: -66.6, latitudeDelta: 8, longitudeDelta: 8 };

const STATE_METADATA: Record<string, { label: string; latitude: number; longitude: number }> = {
  AM: { label: 'Amazonas',       latitude:  5.6605, longitude: -67.5836 },
  AN: { label: 'Anzoategui',     latitude: 10.1333, longitude: -64.6833 },
  AP: { label: 'Apure',          latitude:  7.894,  longitude: -67.4725 },
  AR: { label: 'Aragua',         latitude: 10.2469, longitude: -67.5958 },
  BA: { label: 'Barinas',        latitude:  8.6226, longitude: -70.2075 },
  BO: { label: 'Bolivar',        latitude:  8.1222, longitude: -63.5497 },
  CA: { label: 'Carabobo',       latitude: 10.162,  longitude: -68.0077 },
  CC: { label: 'Caracas',        latitude: 10.488,  longitude: -66.879  },
  CO: { label: 'Cojedes',        latitude:  9.6222, longitude: -68.835  },
  DA: { label: 'Delta Amacuro',  latitude:  8.8833, longitude: -61.8333 },
  FA: { label: 'Falcon',         latitude: 11.4045, longitude: -69.6734 },
  GU: { label: 'Guarico',        latitude:  9.9037, longitude: -67.3543 },
  LA: { label: 'Lara',           latitude: 10.0678, longitude: -69.3467 },
  ME: { label: 'Merida',         latitude:  8.5897, longitude: -71.1449 },
  MI: { label: 'Miranda',        latitude: 10.276,  longitude: -66.605  },
  MO: { label: 'Monagas',        latitude:  9.7489, longitude: -63.1767 },
  NE: { label: 'Nueva Esparta',  latitude: 11.0289, longitude: -63.8628 },
  PO: { label: 'Portuguesa',     latitude:  9.5545, longitude: -69.1956 },
  SU: { label: 'Sucre',          latitude: 10.456,  longitude: -64.1675 },
  TA: { label: 'Tachira',        latitude:  7.7669, longitude: -72.225  },
  TR: { label: 'Trujillo',       latitude:  9.37,   longitude: -70.4347 },
  VA: { label: 'La Guaira',      latitude: 10.6003, longitude: -66.9336 },
  YA: { label: 'Yaracuy',        latitude: 10.3399, longitude: -68.7447 },
  ZU: { label: 'Zulia',          latitude: 10.6317, longitude: -71.6406 },
};

const normalizeCC = (v?: string | null) =>
  String(v ?? '').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

const STATE_LABEL_TO_CODE = Object.entries(STATE_METADATA).reduce(
  (acc, [code, meta]) => { acc[normalizeCC(meta.label)] = code; return acc; },
  {} as Record<string, string>
);

const STATE_ALIASES: Record<string, string> = { 'DISTRITO CAPITAL': 'CC' };

const toStateKey = (v?: string | null) => {
  const t = normalizeCC(v);
  if (!t) return '';
  if (STATE_METADATA[t]) return t;
  if (STATE_ALIASES[t]) return STATE_ALIASES[t];
  if (STATE_LABEL_TO_CODE[t]) return STATE_LABEL_TO_CODE[t];
  return t;
};

const getStateLabel = (v?: string | null) => {
  const k = toStateKey(v);
  if (!k) return '';
  return STATE_METADATA[k]?.label || k;
};

const OFFSETS = [
  { lat: 0, lng: 0 }, { lat: 0.06, lng: 0.04 }, { lat: -0.05, lng: 0.05 },
  { lat: 0.04, lng: -0.06 }, { lat: -0.06, lng: -0.03 }, { lat: 0.08, lng: -0.01 },
  { lat: -0.02, lng: 0.08 },
];

const deltaToZoom = (delta: number) => {
  const safe = Math.max(delta, 0.0001);
  return Math.min(18, Math.max(4, Math.round(Math.log2(360 / safe))));
};

type Pin = { home: Home; latitude: number; longitude: number };

const buildPins = (homes: Home[]): Pin[] =>
  homes.map((home, i): Pin | null => {
    const lat = getHomeLatitude(home);
    const lng = getHomeLongitude(home);
    if (lat !== null && lng !== null) return { home, latitude: lat, longitude: lng };
    const meta = STATE_METADATA[toStateKey(home.stateCode)];
    if (!meta) return null;
    const o = OFFSETS[i % OFFSETS.length];
    return { home, latitude: meta.latitude + o.lat, longitude: meta.longitude + o.lng };
  }).filter((p): p is Pin => p !== null);

//  Componente 

type MapSearchScreenProps = { navigation: any };

export default function MapSearchScreen({ navigation }: MapSearchScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [pins, setPins] = useState<Pin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const bcvRate = useBcvRate();

  //  Fetch 

  const fetchHomes = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('Home')
        .select('*')
        .eq('publishStatus', 'APPROVED');
      if (error) { setLoadError('No se pudieron cargar las propiedades.'); return; }
      const loaded = (data || []) as Home[];
      setHomes(loaded);
      setPins(buildPins(loaded));
    } catch {
      setLoadError('No se pudieron cargar las propiedades.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHomes(); }, []);
  useFocusEffect(React.useCallback(() => { fetchHomes(); }, []));

  //  Derivados 

  const selectedHome = useMemo(
    () => pins.find((p) => p.home.id === selectedId)?.home ?? null,
    [pins, selectedId]
  );

  const mapCenter = useMemo(() => {
    if (pins.length === 0) return { latitude: DEFAULT_REGION.latitude, longitude: DEFAULT_REGION.longitude };
    const lats = pins.map((p) => p.latitude);
    const lngs = pins.map((p) => p.longitude);
    return {
      latitude:  (Math.min(...lats) + Math.max(...lats)) / 2,
      longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    };
  }, [pins]);

  const mapZoom = useMemo(() => {
    if (pins.length === 0) return deltaToZoom(DEFAULT_REGION.latitudeDelta);
    const lats = pins.map((p) => p.latitude);
    const lngs = pins.map((p) => p.longitude);
    const delta = Math.max((Math.max(...lats) - Math.min(...lats)) * 1.5, 0.35);
    return deltaToZoom(delta);
  }, [pins]);

  const markers = useMemo<OsmLeafletMarker[]>(
    () =>
      pins.map(({ home, latitude, longitude }) => ({
        id: home.id,
        latitude,
        longitude,
        label: `€${Math.round(Number(home.price || 0))}`,
        variant: 'chip',
      })),
    [pins]
  );

  //  Render 

  if (loading) return <AnimatedSplash />;

  return (
    <View style={styles.container}>
      {loadError ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{loadError}</Text>
        </View>
      ) : pins.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No hay propiedades publicadas.</Text>
        </View>
      ) : (
        <OsmLeafletMap
          style={styles.map}
          center={mapCenter}
          zoom={mapZoom}
          markers={markers}
          onMarkerPress={(id) => setSelectedId((prev) => (prev === id ? null : id))}
          onMapPress={() => setSelectedId(null)}
        />
      )}

      {selectedHome ? (
        <TouchableOpacity
          style={styles.previewCard}
          activeOpacity={0.92}
          onPress={() => navigation.navigate('HomeDetail', { homeId: selectedHome.id })}
        >
          {getPublicImageUrl(selectedHome.photo) ? (
            <Image
              source={{ uri: getPublicImageUrl(selectedHome.photo) || undefined }}
              style={styles.previewImage}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.previewImage, styles.previewImagePh]} />
          )}
          <View style={styles.previewBody}>
            <Text style={styles.previewTitle} numberOfLines={1}>
              {selectedHome.title || 'Sin titulo'}
            </Text>
            <Text style={styles.previewLocation} numberOfLines={1}>
              {getStateLabel(selectedHome.stateCode) || 'Sin estado'}
              {selectedHome.municipality ? `, ${selectedHome.municipality}` : ''}
            </Text>
            <View>
              <Text style={styles.previewPrice}>
                €{Math.round(Number(selectedHome.price || 0))} / noche
              </Text>
              {formatBsFromEuro(Number(selectedHome.price || 0), bcvRate) ? (
                <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                  Tasa BCV: {formatBsFromEuro(Number(selectedHome.price || 0), bcvRate)}
                </Text>
              ) : null}
            </View>
          </View>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

//  Estilos 

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  map:       { flex: 1 },
  errorText: { color: '#ef4444', fontSize: 14, textAlign: 'center' },
  emptyText: { color: '#64748b', fontSize: 14, textAlign: 'center' },
  previewCard: {
    position: 'absolute', left: 12, right: 12, bottom: 20,
    backgroundColor: '#fff', borderRadius: 14, padding: 10,
    borderWidth: 1, borderColor: '#dbe4ee',
    flexDirection: 'row', alignItems: 'center',
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 6, elevation: 6,
  },
  previewImage:   { width: 92, height: 72, borderRadius: 10, backgroundColor: '#e2e8f0' },
  previewImagePh: { justifyContent: 'center', alignItems: 'center' },
  previewBody:    { flex: 1, marginLeft: 10 },
  previewTitle:   { color: '#0f172a', fontSize: 14, fontWeight: '700' },
  previewLocation:{ color: '#64748b', fontSize: 12, marginTop: 2 },
  previewPrice:   { color: '#ea580c', fontSize: 13, fontWeight: '700', marginTop: 6 },
});
