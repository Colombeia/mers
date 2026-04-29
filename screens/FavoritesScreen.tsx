import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Dimensions,
  FlatList,
  Alert,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { formatBsFromEuro, useBcvRate } from '../lib/currency';
import { Home } from '../types';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 24) / 2;

interface FavoritesScreenProps {
  navigation: any;
}

export default function FavoritesScreen({ navigation }: FavoritesScreenProps) {
  const [favorites, setFavorites] = useState<Home[]>([]);
  const [loading, setLoading] = useState(true);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const bcvRate = useBcvRate();

  useEffect(() => {
    loadFavorites();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadFavorites();
    }, [])
  );

  const loadFavorites = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      
      if (!userData?.user?.id) {
        setLoading(false);
        return;
      }

      const { data: favoritesData, error } = await supabase
        .from('Favorite')
        .select('homeId')
        .eq('userId', userData.user.id);

      if (error) {
        console.error('Error cargando favoritos:', error);
        Alert.alert('Error', 'No se pudieron cargar los favoritos');
        return;
      }

      const homeIds = (favoritesData || [])
        .map((favorite: { homeId: string | null }) => favorite.homeId)
        .filter((homeId): homeId is string => !!homeId);

      if (homeIds.length === 0) {
        setFavorites([]);
        return;
      }

      const { data: homesData, error: homesError } = await supabase
        .from('Home')
        .select('*')
        .in('id', homeIds);

      if (homesError) {
        console.error('Error cargando propiedades favoritas:', homesError);
        Alert.alert('Error', 'No se pudieron cargar los detalles de favoritos');
        return;
      }

      const homesById = new Map((homesData || []).map((home) => [home.id, home]));
      const orderedHomes = homeIds
        .map((homeId) => homesById.get(homeId))
        .filter((home): home is Home => !!home);

      setFavorites(orderedHomes);
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Hubo un problema al cargar los favoritos');
    } finally {
      setLoading(false);
    }
  };

  const handleImageError = (homeId: string) => {
    setImageErrors((prev) => ({ ...prev, [homeId]: true }));
  };

  const renderFavoriteCard = ({ item }: { item: Home }) => {
    const imageUrl = getPublicImageUrl(item.photo);
    const hasImageError = imageErrors[item.id];

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('HomeDetail', { homeId: item.id })}
      >
        <View style={styles.imageContainer}>
          {imageUrl && !hasImageError ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              resizeMode="cover"
              onError={() => handleImageError(item.id)}
            />
          ) : (
            <View style={[styles.image, styles.placeholderImage]}>
              <Feather name="home" size={40} color="#cbd5e1" />
            </View>
          )}
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2}>
            {item.title || 'Sin título'}
          </Text>
          <Text style={styles.location} numberOfLines={1}>
            {item.municipality || 'Ubicación'}, {item.stateCode || 'Estado'}
          </Text>
          <Text style={styles.price}>€{item.price?.toFixed(2) || '0.00'}</Text>
          {formatBsFromEuro(Number(item.price || 0), bcvRate) ? (
            <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
              Tasa BCV: {formatBsFromEuro(Number(item.price || 0), bcvRate)}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return <AnimatedSplash />;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.headerTitle}>Mis Favoritos</Text>
        <Text style={styles.headerSubtitle}>Hola, Panel de Favoritos</Text>
      </View>

      {favorites.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Feather name="heart" size={60} color="#cbd5e1" />
          <Text style={styles.emptyText}>No tienes propiedades marcadas como favoritas</Text>
          <Text style={styles.emptySubtext}>
            Marca el corazón en las propiedades que te gusten para verlas aquí
          </Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          renderItem={renderFavoriteCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          scrollEnabled={true}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  logo: {
    width: 150,
    height: 75,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#ea580c',
    marginTop: 4,
    fontWeight: '500',
  },
  columnWrapper: {
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
    gap: 16,
  },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    height: 200,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholderImage: {
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    padding: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
  },
  location: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 8,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ea580c',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 20,
  },
});
