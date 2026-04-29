import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { Home, PublishStatus } from '../types';

interface HostPropertiesScreenProps {
  navigation: any;
}

export default function HostPropertiesScreen({ navigation }: HostPropertiesScreenProps) {
  const [homes, setHomes] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const bcvRate = useBcvRate();

  const loadHostProperties = async () => {
    try {
      setLoading(true);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.id) {
        setHomes([]);
        return;
      }

      const { data, error } = await supabase
        .from('Home')
        .select('*')
        .eq('userId', user.id)
        .order('createdAt', { ascending: false });

      if (error) {
        console.error('Error cargando propiedades del anfitrión:', error);
        setHomes([]);
        return;
      }

      setHomes(data || []);
    } catch (error) {
      console.error('Error inesperado cargando propiedades:', error);
      setHomes([]);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadHostProperties();
    }, [])
  );

  const handleCreateProperty = () => {
    navigation.navigate('CreateProperty');
  };

  if (loading) return <AnimatedSplash />;

  return (
    <ScrollView style={styles.container}>
      {/* Logo */}
      <View style={styles.logoContainer}>
        <Image
          source={require('../assets/zercalogo.webp')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
      <View style={styles.content}>
      <Text style={styles.title}>Mis Propiedades</Text>
      <Text style={styles.subtitle}>Hola, Gestor de Propiedades</Text>

      {homes.length === 0 ? (
        <View style={styles.emptyCard}>
          <Feather name="home" size={34} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Aún no tienes propiedades creadas</Text>
          <Text style={styles.emptyText}>Cuando crees o publiques una propiedad, aparecerá aquí.</Text>
          <TouchableOpacity style={styles.createButton} onPress={handleCreateProperty}>
            <Feather name="plus" size={16} color="#ffffff" />
            <Text style={styles.createButtonText}>Crear propiedad</Text>
          </TouchableOpacity>
        </View>
      ) : (
        homes.map((home) => {
          const imageUrl = getPublicImageUrl(home.photo);

          return (
            <TouchableOpacity
              key={home.id}
              style={styles.card}
              onPress={() => navigation.navigate('CreateProperty', { homeId: home.id })}
            >
              {imageUrl ? (
                <Image source={{ uri: imageUrl }} style={styles.image} resizeMode="cover" />
              ) : (
                <View style={[styles.image, styles.imagePlaceholder]}>
                  <Feather name="image" size={24} color="#94a3b8" />
                </View>
              )}

              <View style={styles.cardBody}>
                <Text style={styles.homeTitle} numberOfLines={1}>
                  {home.title || 'Sin título'}
                </Text>
                <Text style={styles.homeMeta} numberOfLines={1}>
                  {home.municipality || 'Sin ubicación'}{home.stateCode ? `, ${home.stateCode}` : ''}
                </Text>
                <View style={styles.rowBottom}>
                  <View>
                    <Text style={styles.price}>€{home.price || 0} / noche</Text>
                    {formatBsFromEuro(Number(home.price || 0), bcvRate) ? (
                      <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                        Tasa BCV: {formatBsFromEuro(Number(home.price || 0), bcvRate)}
                      </Text>
                    ) : null}
                  </View>
                  <Feather name="chevron-right" size={18} color="#94a3b8" />
                </View>
              </View>
            </TouchableOpacity>
          );
        })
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
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  logoContainer: {
    alignItems: 'center',
    paddingVertical: 12,
    backgroundColor: '#fff',
  },
  logo: {
    width: 150,
    height: 75,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 16,
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    alignItems: 'center',
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 10,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  createButton: {
    marginTop: 14,
    backgroundColor: '#ea580c',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  createButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 140,
    backgroundColor: '#f1f5f9',
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: {
    padding: 12,
  },
  homeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  homeMeta: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 10,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ea580c',
  },
});
